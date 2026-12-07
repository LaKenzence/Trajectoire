// Outil des langues : trouve dans les scripts du jeu les textes français affichés et mesure ce qui est traduit.
// Usage : node tools/i18n.js rapport [langue]                 → part traduite, fichier par fichier
//         node tools/i18n.js extraire <fichier…> [--langue en] [--tout]  → clés encore sans traduction (ou toutes)
// Les textes sont lus avec l'analyseur de TypeScript : chaînes, gabarits `…${x}…` (les trous deviennent {0}, {1}…,
// les articles des aides de grammaire {au:0}, {du:0}…), coupés aux balises HTML et aux « · » comme à l'écran.
const ts = require("typescript"), fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const { scriptList } = require("./moteur.js");

const AIDES = { auC: "au", oppA: "au", tAu: "au", duC: "du", tDu: "du", deN: "de", leC: "le", tLe: "le", LeC: "Le" };
const BALISE = /<\/?[a-zA-Z][^>]*>/g;
const ENTITES = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&rsquo;": "'" };
const TETE = /^(?:[^\p{L}\p{N}«"“(¿¡{]|\p{N}+\.(?=\s))+/u;
const QUEUE = /(?:\s*(?:→|›|➜|»|:|!|\?|\.|…|,|;|\)|"|”|·))+$/u;
const norm = s => String(s).replace(/[   ]/g, " ").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

// un texte pour un humain, pas un identifiant, une classe CSS ou un sélecteur
function estTexte(s) {
  const nu = s.replace(/\{(?:\w+:)?\d+\}/g, "").trim();
  if (!/\p{L}{2,}/u.test(nu)) return false;
  if (/^[\w$.#-]+$/.test(nu) && !/[À-ÿ]/.test(nu) && !/^[A-ZÀ-Ý][a-zà-ÿ]{2,}$/.test(nu)) return false;
  if (/\w\(|\(['"{]|^\w+\[|^app |^[\w-]+[.#][\w-]/.test(nu)) return false;
  if (/[{};=]|\bpx\b|^[\w-]+:\S|=>|\(\)|var\(--|https?:|\.(png|jpe?g|webp|svg|json|js)\b|^#[0-9a-f]{3,8}\b|rgba?\(/i.test(nu)) return false;
  return true;
}

// découpe un texte rempli comme le navigateur le fera en nœuds de texte, puis en morceaux autour des « · »
function morceaux(txt, out) {
  // gabarits du centre de formation : {par} (« ta mère »…), {Pr} (« Elle »…) deviennent des trous ; {e} (accord) se décline
  if (/\{e\}/.test(txt)) { morceaux(txt.replace(/\{e\}/g, ""), out); txt = txt.replace(/\{e\}/g, "e"); }
  txt = txt.replace(/\{(par|Par|mpar|pr|Pr|appel|moi)\}/g, "{0}");
  for (const m of txt.matchAll(/\b(?:title|placeholder|aria-label|alt)="([^"]*)"/g)) pousse(m[1], out);
  const nu = txt.replace(BALISE, "\u0000").replace(/&\w+;|&#\d+;/g, e => ENTITES[e] || " ");
  for (const run of nu.split("\u0000")) pousse(run, out);
}
function pousse(run, out) {
  let k = norm(run);
  if (!k) return;
  k = k.replace(TETE, "");
  for (const part of k.split(" · ")) {
    let c = norm(part).replace(TETE, "").replace(QUEUE, "");
    let i = 0;
    const r = c.replace(/\{(?:(\w+):)?\d+\}/g, (m, a) => `{${a ? a + ":" : ""}${i++}}`);
    if (r && estTexte(r)) out.add(r);
  }
}

// trous d'un gabarit : texte libre, nom avec article, ou balisage (coupe le texte)
function trou(expr, src) {
  const txt = expr.getText(src);
  if (/<\/?[a-z]/i.test(txt) || /\b(ic|flag|crest|esc\(.*\)\.join|avatarSvg|miniAvatar|lookSvg|badge|chip|svg\w*)\(/.test(txt) || /\.join\(/.test(txt) || /\bHtml\b|html\(|Html\(/.test(txt)) return { type: "balise" };
  if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)) {
    const f = expr.expression.text;
    if (AIDES[f]) return { type: "aide", art: AIDES[f] };
    if (f === "pays") {
      const m = expr.arguments[1] && ts.isStringLiteral(expr.arguments[1]) ? expr.arguments[1].text : "le";
      return { type: "aide", art: { le: "le", de: "du", en: "en" }[m] || "le" };
    }
  }
  if (ts.isConditionalExpression(expr)) {
    const lit = e => (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) ? e.text : null;
    const a = lit(expr.whenTrue), b = lit(expr.whenFalse);
    if (a !== null && b !== null && !/[<>]/.test(a + b)) return { type: "variantes", vals: [a, b] };
  }
  if (ts.isParenthesizedExpression(expr)) return trou(expr.expression, src);
  // esc(auC(x)) : l'échappement ne change pas le texte
  if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === "esc" && expr.arguments.length === 1) return trou(expr.arguments[0], src);
  return { type: "libre" };
}

// toutes les formes d'un gabarit (les petites alternatives « s pourraient » / « pourrait » écrites en entier)
function formes(parts, src) {
  let res = [""], n = 0;
  for (const pt of parts) {
    if (typeof pt === "string") { res = res.map(r => r + pt); continue; }
    const tr = trou(pt, src);
    if (tr.type === "balise") res = res.map(r => r + "<b>");
    else if (tr.type === "aide") { const k = `{${tr.art}:${n++}}`; res = res.map(r => r + k); }
    else if (tr.type === "variantes" && res.length <= 4) res = res.flatMap(r => tr.vals.map(v => r + v));
    else { const k = `{${n++}}`; res = res.map(r => r + k); }
  }
  return res;
}

function extraireFichier(rel) {
  const file = path.join(ROOT, rel), src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const out = new Set();
  const plat = e => {
    // "a" + x + "b" : une seule phrase
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) return [...plat(e.left), ...plat(e.right)];
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return [e.text];
    if (ts.isTemplateExpression(e)) return gab(e);
    return [e];
  };
  const gab = e => { const r = [e.head.text]; for (const s of e.templateSpans) r.push(s.expression, s.literal.text); return r; };
  const aTexte = parts => parts.some(x => typeof x === "string" && /\p{L}{2,}/u.test(x));
  (function visite(node) {
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && !(ts.isBinaryExpression(node.parent) && node.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
      const parts = plat(node);
      if (parts.some(x => typeof x === "string") && parts.some(x => typeof x !== "string") && aTexte(parts)) for (const f of formes(parts, sf)) morceaux(f, out);
    } else if (ts.isTemplateExpression(node)) {
      const parts = gab(node);
      if (aTexte(parts)) for (const f of formes(parts, sf)) morceaux(f, out);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const par = node.parent;
      const cle = (ts.isPropertyAssignment(par) && par.name === node) || ts.isElementAccessExpression(par) && par.argumentExpression === node;
      const comp = ts.isBinaryExpression(par) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(par.operatorToken.kind);
      if (!cle && !comp && /\p{L}{2,}/u.test(node.text)) morceaux(node.text, out);
    }
    ts.forEachChild(node, visite);
  })(sf);
  return [...out];
}

// le moteur de traduction du jeu, chargé hors navigateur, langue forcée
function moteur(lang) {
  const ctx = { console, localStorage: { getItem: () => lang, setItem() {} }, navigator: {} };
  vm.createContext(ctx);
  for (const s of scriptList().filter(s => /noyau\/langue\.js|langues\//.test(s))) vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), ctx, { filename: s });
  vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
  return ctx;
}
// une clé est traduite si un exemple rempli (noms et nombres au hasard) ressort changé
function traduite(ctx, k) {
  let i = 0;
  const ex = k.replace(/\{(?:(\w+):)?\d+\}/g, (m, art) => { i++; const n = "Zorbex" + i; return art === "au" ? "au " + n : art === "du" ? "du " + n : art === "de" ? "de " + n : art === "le" ? "le " + n : art === "Le" ? "Le " + n : art === "en" ? "en " + n : String(10 + i); });
  return ctx.tr(ex) !== ctx.trTypo(ctx.trNombres(ex));
}
const fichiersJeu = () => scriptList().filter(s => !/langue/.test(s));

const [cmd, ...args] = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
if (cmd === "rapport") {
  const lang = args[0] || "en", ctx = moteur(lang);
  let T = 0, N = 0;
  const lignes = [];
  for (const f of fichiersJeu()) {
    const ks = extraireFichier(f), ok = ks.filter(k => traduite(ctx, k)).length;
    T += ks.length; N += ok;
    lignes.push([f, ok, ks.length]);
  }
  for (const [f, ok, n] of lignes) console.log(`${f.padEnd(34)} ${String(ok).padStart(5)} / ${String(n).padEnd(5)} ${n ? Math.round(ok / n * 100) : 100} %`);
  console.log(`${"TOTAL".padEnd(34)} ${String(N).padStart(5)} / ${String(T).padEnd(5)} ${Math.round(N / T * 100)} %`);
} else if (cmd === "extraire") {
  const lang = opt("--langue", "en"), tout = args.includes("--tout"), ctx = moteur(lang);
  const vus = new Set();
  for (const f of args.filter(a => a !== "--tout")) {
    const ks = extraireFichier(f.replace(/\\/g, "/")).filter(k => !vus.has(k) && (tout || !traduite(ctx, k)));
    ks.forEach(k => vus.add(k));
    if (ks.length) console.log(`// ${f}\n` + ks.map(k => JSON.stringify(k)).join("\n"));
  }
} else if (cmd === "manques") {
  // des carrières jouées par le bot (dont une passe par le centre de formation) : chaque texte affiché, traduit
  // comme dans le navigateur ; ce qui ressort encore en français est listé, du plus fréquent au plus rare
  const { playCareer } = require("./simulateur.js");
  const lang = opt("--langue", "en"), n = +(args[0] || 6), ctx = moteur(lang);
  // --tout : aussi les textes courts sans accent ni mot français évident (« nouveau », « Score »…), noms propres compris
  if (args.includes("--tout")) ctx.I18N_TOUT = true;
  const CENTRE = `startCentre('1'); ui.quick = true;
  for(let n=0;n<200&&CF_BEATS[p.centre.i]&&CF_BEATS[p.centre.i].k!=="fin";n++){ const c = p.centre, b = CF_BEATS[c.i];
    if(b.k==="essai") cfEssai(RI(0,1)); else if(b.k==="nom") cfName(true); else if(b.k==="proche") cfPickPar(pick(Object.keys(CF_PARENTS)));
    else if(b.k==="poste") cfPickPoste(pick(Object.keys(CF_POSTE)));
    else if(b.k==="match"){ if(!c.m) cfMatchStart(b); const m = c.m; if(m.done) cfMatchEnd(); else if(b.acts[m.a]==="dil") cfDil(RI(0,1)); else cfPlay(RI(0,1)); }
    else cfChoose(RI(0,b.ch(c).length-1)); }
  cfToCareer()`;
  const ecran = h => {
    const txt = h.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/\b(?:title|placeholder|aria-label|alt)="([^"]*)"/g, "\u0000$1\u0000")
      .replace(/<[^>]*>/g, "\u0000").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
    for (const run of txt.split("\u0000")) if (/\p{L}/u.test(run)) ctx.tr(run);
  };
  for (let i = 0; i < n; i++) playCareer(9000 + i, { ecran, ...(i % 3 === 0 ? { launch: CENTRE } : {}) });
  const m = vm.runInContext("i18nManques().map(k=>[k,I18N_MANQUES.get(k)])", ctx);
  const lim = +(opt("--max", 0)) || m.length;
  console.log(`${m.length} textes affichés sans traduction (${n} carrières)`);
  for (const [k, c] of m.slice(0, lim)) console.log(String(c).padStart(4), JSON.stringify(k));
} else {
  console.log("Usage : node tools/i18n.js rapport [langue] | extraire <fichier…> [--langue en] [--tout]");
}
