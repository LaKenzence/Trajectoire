// Trajectoire · Langues : le jeu en français (langue de référence), en anglais, et d'autres à venir, sans build
/* Principe : le texte français du jeu sert de clé. Chaque langue a ses dictionnaires (js/langues/xx.js, xx-recit.js)
   qui associent un texte français à sa traduction ; ce qui manque retombe proprement sur le français.
   - t(texte, params) traduit une chaîne dans le code (dessins sur canvas, titres de fenêtre…) ;
   - tout ce qui s'affiche dans la page (écrans, fenêtres, attributs title, aria-label, placeholder, alt) est traduit
     au vol, avant d'être peint : le code des écrans continue d'écrire en français.
   Clés à trous : {0}, {1}… valent n'importe quel texte (traduit à son tour s'il est connu) ;
   {au:0}, {du:0}, {de:0}, {le:0}, {Le:0}, {en:0} valent un nom précédé de son article français (« au Racing »,
   « de l'Olympique », « d'Arthur », « la France »…) et ne gardent que le nom, pour que la traduction place le sien.
   Une valeur peut aussi être une fonction (les trous en arguments), pour un pluriel ou un accord.
   Ajouter une langue : une ligne dans LANGUES, un fichier js/langues/xx.js chargé dans trajectoire.html, des dico("xx",{…}).
   `node tools/i18n.js rapport` mesure ce qui reste à traduire, `node tools/i18n.js extraire <fichier>` le liste. */
const LANGUES = {fr:"Français", en:"English"};
const LANG_CLE = "trajectoire_langue";
// la langue gardée, sinon celle du navigateur ; une langue non prise en charge passe à l'anglais, sauf hors navigateur
let LANG = (()=>{
  try{ const s = localStorage.getItem(LANG_CLE); if(s&&LANGUES[s]) return s; }catch(e){}
  try{
    const nav = typeof navigator!=="undefined"?((navigator.languages&&navigator.languages[0])||navigator.language||""):"";
    const c = String(nav).slice(0,2).toLowerCase();
    if(!c) return "fr";
    return LANGUES[c]?c:"en";
  }catch(e){ return "fr"; }
})();
// les rangs : « 1er », « 2e » ; en anglais « 1st », « 2nd », « 3rd », « 11th »
const ordEn = n=>{ const v = Math.abs(+n)||0; return n+(v%100>10&&v%100<14?"th":["th","st","nd","rd"][v%10]||"th"); };
const ordFin = n=>LANG==="en"?ordEn(n).slice(String(n).length):+n===1?"er":"e";
const ordHtml = n=>`${n}<sup class="no-tr">${ordFin(n)}</sup>`;
const DICOS = {};     // langue → {exact, bas (sans casse): Map, pats: [], parMot: Map, libres: []}
let trCache = new Map();
const I18N_MANQUES = new Map();   // textes affichés sans traduction (console : i18nManques())

// une clé comparable : espaces normalisés, apostrophes droites, sans l'emoji ou le symbole de tête
const trNorm = s=>String(s).replace(/[   ]/g," ").replace(/[’]/g,"'").replace(/\s+/g," ").trim();
// devant le texte : emoji, symbole, numéro de liste, ou minute de match (« 60' »)
const TR_TETE = /^(?:[^\p{L}\p{N}«"“(¿¡{]|\p{N}+\.(?=\s)|\p{N}+'\s)+/u;
const TR_QUEUE = /(?:\s*(?:→|›|➜|»|:|!|\?|\.|…|,|;|\)|"|”|·))+$/u;
const trEsc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const TR_ART = {
  au:"(?:[Aa]u |[Àà] l'|[Àà] la |[Àà] |[Aa]ux )", du:"(?:[Dd]u |[Dd]e l'|[Dd]e la |[Dd]es |[Dd]e |[Dd]')",
  de:"(?:[Dd]e |[Dd]')", le:"(?:[Ll]e |[Ll]a |[Ll]'|[Ll]es )", Le:"(?:[Ll]e |[Ll]a |[Ll]'|[Ll]es )", en:"(?:[Ee]n |[Aa]u |[Aa]ux )"
};
// {n:0} : un nombre seulement (« 12 », « 6,49 », « 2026-2027 », « 1,5 M€ », « 12 k »), pour les clés courtes
// comme « {n:0}e » ou « {n:0} buts » qui, avec un trou libre, avaleraient n'importe quelle phrase
const TR_NUM = "([−+-]?\\d[\\d\\s.,:/-]*(?:\\s?(?:[kM]€|M|k))?)";
const TR_TROU = /\{(?:(au|du|de|le|Le|en|n):)?(\d+)\}/g;
const trMots = s=>(s.toLowerCase().match(/\p{L}{3,}/gu)||[]);

// ajoute des entrées au dictionnaire d'une langue (plusieurs appels possibles, par écran ou par lot de récits)
function dicoAjoute(lang, entrees){
  const D = DICOS[lang] ||(DICOS[lang] = {exact:new Map(), bas:new Map(), pats:[], parMot:new Map(), libres:[]});
  for(const k0 in entrees){
    const v = entrees[k0], k = trNorm(k0).replace(TR_TETE,"");
    if(!k) continue;
    if(!/\{(?:\w+:)?\d+\}/.test(k)){ D.exact.set(k,v); D.bas.set(k.toLowerCase(),{k,v}); continue; }
    // « {0}, le vétéran, t'a à l'œil » : à l'écran, le nom est souvent dans sa propre balise (<b>Diallo</b>) et le texte
    // commence à la virgule ; la suite est donc aussi une clé à part entière
    const suite = k.match(/^\{0\}([\s,:]+)([^{}]+)$/);
    if(suite&&typeof v==="string"&&v.startsWith("{0}")){
      const s = suite[2].replace(TR_TETE,""), sv = v.slice(3).replace(/^[\s,:]+/,"");
      if(s&&!D.exact.has(s)){ D.exact.set(s,sv); D.bas.set(s.toLowerCase(),{k:s,v:sv}); }
    }
    // peu de texte fixe autour d'un trou libre (« Rester {0} ») : le trou ne vaut qu'un nom court, pas une phrase entière
    const court = k.replace(TR_TROU,"").replace(/[^\p{L}]/gu,"").length<9, libre = court?"([^.!?…]{1,80}?)":"(.+?)";
    let src = "^", last = 0, n = 0;
    const lit = [];
    for(const m of k.matchAll(TR_TROU)){
      const part = k.slice(last,m.index); lit.push(part);
      src += trEsc(part)+(m[1]==="n"?TR_NUM:(m[1]?TR_ART[m[1]]:"")+libre); last = m.index+m[0].length; n++;
    }
    lit.push(k.slice(last)); src += trEsc(k.slice(last))+"$";
    const litTxt = lit.join(" "), ids = [...k.matchAll(TR_TROU)].map(m=>+m[2]);
    // un trou typé ({au:0}, {n:0}) est plus précis qu'un trou libre : « Face {au:0} » passe avant « Face {0} »
    const types = [...k.matchAll(TR_TROU)].filter(m=>m[1]).length;
    const pat = {re:new RegExp(src,"su"), v, ids, poids:litTxt.replace(/\s/g,"").length+types*3};
    D.pats.push(pat);
    const mots = trMots(litTxt).sort((a,b)=>b.length-a.length);
    if(mots.length){ const w = mots[0]; if(!D.parMot.has(w)) D.parMot.set(w,[]); D.parMot.get(w).push(pat); }
    else { pat.libre = true; D.libres.push(pat); }
  }
  trCache = new Map();
}
function dico(lang, entrees){
  dicoAjoute(lang, entrees);
  // chaque phrase d'une clé de plusieurs phrases devient aussi une clé : à l'écran, une balise (<b>, <br>, une citation
  // dans son propre paragraphe) coupe souvent le texte en morceaux. Seulement si la traduction a autant de phrases
  const D = DICOS[lang], plus = {};
  for(const k0 in entrees){
    const v = entrees[k0];
    if(typeof v!=="string") continue;
    const ks = trPhrases(trNorm(k0)), vs = trPhrases(v);
    if(ks.length<2||ks.length!==vs.length) continue;
    ks.forEach((k,i)=>{
      const kk = k.replace(TR_TETE,"").replace(TR_QUEUE,""), vv = vs[i].replace(TR_QUEUE,"");
      const ids = s=>[...s.matchAll(/\{(?:\w+:)?(\d+)\}/g)].map(m=>m[1]).sort().join();
      const ik = ids(kk), iv = ids(vv);
      const lettres = kk.replace(/\{(?:\w+:)?\d+\}/g,"").replace(/[^\p{L}]/gu,"").length;
      if(lettres>=4&&ik===iv&&!D.exact.has(kk)&&!(kk in entrees)) plus[kk] = vv;
    });
  }
  dicoAjoute(lang, plus);
}
// les phrases d'un paragraphe ; une citation fermée (« … revenir. ») et un emoji en tête de phrase comptent
const TR_FIN = "(?<=[.!?…](?: ?»)?) (?=\\p{Lu}|«|…|\\p{Extended_Pictographic})";
const trPhrases = s=>s.split(new RegExp(TR_FIN,"u"));
const trPlusieurs = s=>new RegExp(TR_FIN,"u").test(s);

// remplit les trous d'une traduction
function trRemplir(v, args){
  if(typeof v==="function") return String(v(...args));
  return String(v).replace(/\{(\w+)\}/g,(m,k)=>args[k]!==undefined?args[k]:m);
}
// nombres à l'anglaise : « 6,49 » → « 6.49 », « 1,5 M€ » → « €1.5M », « 12 000 » → « 12,000 »
function trNombres(s){
  return s.replace(/(−|-)?(\d+(?:[.,]\d+)?)[\s  ]?(M|k)€/g,(m,sg,n,u)=>(sg||"")+"€"+n.replace(",",".")+u)
    .replace(/(\d),(\d)/g,"$1.$2").replace(/(\d)[  ](\d{3})(?!\d)/g,"$1,$2").replace(/(\d)[\s\u00A0\u202F]+%/g,"$1%");
}
// ponctuation à l'anglaise : pas d'espace avant « : ; ! ? », guillemets droits doubles
function trTypo(s){
  return s.replace(/«[\s  ]*/g,"“").replace(/[\s  ]*»/g,"”").replace(/[\s  ]+([:;!?])(?=\s|$|[”)])/g,"$1");
}

// traduit un texte complet (déjà rempli) ; renvoie le texte tel quel s'il n'est pas connu
function tr(s, prof){
  if(LANG==="fr"||s==null) return s;
  s = String(s);
  if(!/\p{L}/u.test(s)) return LANG==="en"?trNombres(s):s;
  const hit = trCache.get(s);
  if(hit!==undefined) return hit;
  const D = DICOS[LANG];
  let out = s;
  if(D){
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
    const r = trCoeur(D, trNorm(s), prof||0);
    if(r!==null) out = lead+r+trail;
    else if(!prof) trManque(s);
  }
  if(LANG==="en") out = trTypo(trNombres(out));
  if(trCache.size>20000) trCache = new Map();
  trCache.set(s,out);
  return out;
}
function trCoeur(D, k, prof){
  const tete = (k.match(TR_TETE)||[""])[0];
  let c = k.slice(tete.length);
  if(!c) return null;
  // « 2043 · Garde sa place face à… » : chaque morceau à part, quand tous sont connus (sinon une clé à trou libre avale le tout)
  let r = null;
  if(c.includes(" · ")&&!D.exact.has(c)){
    const ys = c.split(" · ").map(x=>/\p{L}/u.test(x)?trCoeur(D, x, prof+1):x);
    if(ys.every(y=>y!==null)) r = ys.join(" · ");
  }
  if(r===null) r = trCherche(D, c, prof);
  if(r===null){
    // sans la ponctuation finale (« Rival : » → « Rival » + « : »), qu'on remet ensuite
    const q = c.match(TR_QUEUE);
    if(q&&q[0].length<c.length){ const r2 = trCherche(D, c.slice(0,-q[0].length), prof); if(r2!==null) r = r2+q[0].replace(/^\s+(?=[:;!?])/,""); }
  }
  if(r===null&&c.includes(" · ")){
    // « 12 saisons · voir le bilan » : chaque morceau à part
    // (à l'intérieur d'un trou, tous les morceaux doivent être connus)
    const parts = c.split(" · "), ys = parts.map(x=>trCoeur(D, x, prof+1)), outs = ys.map((y,i)=>y===null?parts[i]:y);
    if(prof?ys.every(y=>y!==null):outs.some((y,i)=>y!==parts[i])) r = outs.join(" · ");
  }
  if(r===null&&/^«.+»$/su.test(c)){
    // entre guillemets (« Le Mercenaire ») : on traduit l'intérieur
    const y = trCoeur(D, c.slice(1,-1).trim(), prof+1);
    if(y!==null) r = "« "+y+" »";
  }
  if(r===null&&prof<3&&trPlusieurs(c)){
    // plusieurs phrases mises bout à bout (« Caviar ! Ton attaquant part seul… Et c'est au fond ! ») : on découpe en
    // phrases, puis on regroupe les plus longs morceaux connus ; seulement si tout est connu (pas de texte à moitié traduit)
    const parts = trPhrases(c), outs = [];
    for(let i = 0; i<parts.length;){
      let j = parts.length, y = null;
      for(; j>i; j--){ y = trPhrase(D, parts.slice(i,j).join(" "), prof+1); if(y!==null) break; }
      if(y===null){ outs.length = 0; outs.push(null); break; }
      outs.push(y); i = j;
    }
    if(parts.length>1&&outs.length&&outs.every(y=>y!==null)) r = outs.join(" ");
  }
  return r===null?null:tete+r;
}
// une phrase (ou quelques phrases qui forment une clé) : clé exacte ou à trous, sans nouveau découpage
function trPhrase(D, k, prof){
  const tete = (k.match(TR_TETE)||[""])[0], c = k.slice(tete.length);
  if(!c) return null;
  let r = trCherche(D, c, prof);
  if(r===null){ const q = c.match(TR_QUEUE); if(q&&q[0].length<c.length){ const r2 = trCherche(D, c.slice(0,-q[0].length), prof); if(r2!==null) r = r2+q[0].replace(/^\s+(?=[:;!?])/,""); } }
  return r===null?null:tete+r;
}
function trCherche(D, c, prof){
  let v = D.exact.get(c), casse = false;
  // sans tenir compte de la casse, seulement si seule la première lettre change (« jouer » pour « Jouer », pas « Arrêté » pour « ARRÊTÉ »)
  if(v===undefined){ const b = D.bas.get(c.toLowerCase()); if(b&&b.k.slice(1)===c.slice(1)){ v = b.v; casse = true; } }
  // tout en majuscules (bandeaux, textes de canvas : « ALLEZ PORT-MARÉE ») : traduit puis remis en majuscules
  if(v===undefined&&/\p{Lu}{2}/u.test(c)&&c===c.toUpperCase()&&prof<3){
    const b = D.bas.get(c.toLowerCase());
    if(b) return (typeof b.v==="function"?String(b.v()):String(b.v)).toUpperCase();
    const low = c.toLowerCase(), r = trCoeur(D, low.charAt(0).toUpperCase()+low.slice(1), prof+1);
    if(r!==null) return r.toUpperCase();
  }
  if(v!==undefined){
    // trouvée sans tenir compte de la casse : la traduction suit la majuscule (ou non) du texte affiché
    let o = typeof v==="function"?String(v()):String(v);
    if(casse&&o) o = (c[0]!==c[0].toLowerCase()?o[0].toUpperCase():o[0].toLowerCase())+o.slice(1);
    return o;
  }
  if(prof>3) return null;
  const cands = [], vus = new Set();
  for(const w of new Set(trMots(c))){ const l = D.parMot.get(w); if(l) for(const x of l) if(!vus.has(x)){ vus.add(x); cands.push(x); } }
  cands.push(...D.libres);
  cands.sort((a,b)=>b.poids-a.poids);
  for(const pt of cands){
    const m = c.match(pt.re);
    if(!m) continue;
    const args = [];
    // une clé sans mot fixe (« {0} : {n:1} ») ne vaut que si tous ses morceaux de texte sont eux-mêmes connus
    let ok = true;
    pt.ids.forEach((id,i)=>{ const g = m[i+1]; const y = trCoeur(D, g, prof+1); if(y===null&&(pt.libre&&/\p{L}{2}/u.test(g)||trPlusieurs(g))) ok = false; args[id] = y===null?g:y; });
    if(!ok) continue;
    return trRemplir(pt.v, args);
  }
  return null;
}
const TR_FR = /[àâçéèêëîïôûùüÿœ]|\b(?:le|la|les|des|du|un|une|et|est|ton|ta|tes|pour|avec|dans|sur|pas|aux|je|tu|il|nous|vous|cette|qui|que|mon|ma|mes|ses|son|sa|ce|ne|plus)\b/i;
function trManque(s){
  const k = trNorm(s);
  if(k.length<2||(!TR_FR.test(k)&&!globalThis.I18N_TOUT)) return;
  I18N_MANQUES.set(k,(I18N_MANQUES.get(k)||0)+1);
}
// pour vérifier une langue : les textes vus à l'écran sans traduction, les plus fréquents d'abord
function i18nManques(){ return [...I18N_MANQUES].sort((a,b)=>b[1]-a[1]).map(x=>x[0]); }

// la fonction du code : t("Jouer"), t("{0} buts", [n]), t("Bonjour {nom}", {nom})
function t(s, params){
  let out = LANG==="fr"?s:tr(s);
  if(params) out = trRemplir(out, Array.isArray(params)||typeof params!=="object"?[].concat(params):params);
  return out;
}
// sur un écran tactile, « Espace ou clic » devient « touche l'écran » (le texte est d'abord traduit)
function touchTxt(s){
  const out = t(s);
  if(typeof matchMedia!=="function"||!matchMedia("(pointer: coarse)").matches) return out;
  return out.replace(/Espace ou clic/g,"touche l'écran").replace(/clique (là )?où/g,"touche $1où").replace(/clique \(ou Espace\)/g,"touche").replace(/trois clics \(ou Espace\)/gi,m=>m[0]==="T"?"Trois touches":"trois touches")
    .replace(/Space or click/g,"tap the screen").replace(/\bclick (where|wherever)/g,"tap $1").replace(/click \(or Space\)/g,"tap").replace(/three clicks \(or Space\)/gi,m=>m[0]==="T"?"Three taps":"three taps");
}
function setLang(l){
  if(!LANGUES[l]) return;
  LANG = l; trCache = new Map();
  try{ localStorage.setItem(LANG_CLE,l); }catch(e){}
  if(typeof document!=="undefined"&&document.documentElement) document.documentElement.lang = l;
}

/* ============ Traduction de ce qui s'affiche ============ */
const TR_ATTRS = ["title","placeholder","aria-label","alt"];
const TR_SAUF = "script,style,textarea,input,.no-tr";
function trTexte(n){
  const par = n.parentElement, v = n.nodeValue;
  if(!v||!par||!/\p{L}/u.test(v)||par.closest(TR_SAUF)) return;
  const o = tr(v);
  if(o!==v) n.nodeValue = o;
}
function trAttrs(el){
  for(const a of TR_ATTRS){ const v = el.getAttribute(a); if(v&&/\p{L}/u.test(v)){ const o = tr(v); if(o!==v) el.setAttribute(a,o); } }
}
function trArbre(root){
  if(LANG==="fr"||!root) return;
  if(root.nodeType===3) return trTexte(root);
  if(root.nodeType!==1||root.closest(TR_SAUF)) return;
  trAttrs(root);
  const w = document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  for(let n = w.nextNode(); n; n = w.nextNode()) n.nodeType===3?trTexte(n):trAttrs(n);
}
// créé avant les autres observateurs (habillage.js) : la traduction passe avant le découpage des emojis
if(typeof MutationObserver!=="undefined"&&typeof document!=="undefined"&&document.body){
  document.documentElement.lang = LANG;
  const obs = new MutationObserver(list=>{
    if(LANG==="fr") return;
    for(const r of list){
      if(r.type==="childList") r.addedNodes.forEach(trArbre);
      else if(r.type==="characterData") trTexte(r.target);
      else if(r.type==="attributes") trAttrs(r.target);
    }
    obs.takeRecords();
  });
  obs.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:TR_ATTRS});
}
// les textes dessinés sur canvas (mini-jeux, textures du stade 3D, cartes à partager) passent eux aussi par le dictionnaire
function i18n(s){ return tr(s); }
// dans une carrière de la relève, les gens du centre ont changé de nom (releve.js, chargé plus tard)
const nomsJour = s=>typeof relNoms==="function"&&typeof relR!=="undefined"?relNoms(s):s;
if(typeof CanvasRenderingContext2D!=="undefined"){
  const P = CanvasRenderingContext2D.prototype;
  for(const m of ["fillText","strokeText","measureText"]){
    const f = P[m];
    P[m] = function(txt, ...a){ return f.call(this, typeof txt!=="string"?txt:nomsJour(LANG==="fr"?txt:tr(txt)), ...a); };
  }
}
