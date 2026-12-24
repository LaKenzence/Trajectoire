// La ligue entre potes côté jeu, avec un faux service : le vrai (serveur/ligue.sql) se vérifie avec serveur/ligue-test.sql.
const test = require("node:test"), assert = require("node:assert");
const { createGame } = require("../tools/moteur.js");

function ligueGame(reponse) {
  const g = createGame({ seed: 1 }), appels = [];
  Object.assign(g.ctx, {
    AbortController, crypto: globalThis.crypto,
    fetch: async (url, o) => {
      const fn = url.split("/").pop(), args = JSON.parse(o.body); appels.push({ fn, args });
      const { status = 200, body } = reponse(fn, args) || {};
      return { ok: status < 400, status, text: async () => (body === undefined ? "" : JSON.stringify(body)) };
    },
  });
  g.run(`LIGUE.url = "https://exemple.test"; LIGUE.cle = "publique";`);
  return { g, appels, json: code => JSON.parse(g.run(`JSON.stringify(${code})`)) };
}
const membre = (id, nom, pts, sf, plus = {}) => ({ id, nom, pts, sf, titres: 0, jours: {}, moi: false, chef: false, ...plus });
const ligue = (g, plus = {}) => ({
  code: "ABC234", nom: "Les Boss", lundi: g.run("ligueLundi()"), chef: true, champion: null,
  membres: [membre(1, "Karim", 9, 1), membre(2, "Kenzo", 9, 1, { moi: true }), membre(3, "<b>Sam</b>", 9, 0)], ...plus,
});

test("la ligue reste cachée tant que le service n'est pas réglé, ou sur claude.ai", () => {
  const g = createGame({ seed: 1 });
  g.run(`LIGUE.url = ""; home()`);
  assert.doesNotMatch(g.lastRender(), /ligueCard/);
  const { g: h } = ligueGame(() => ({ body: { ligues: [] } }));
  h.run("home()"); assert.match(h.lastRender(), /Ligue entre potes/);
  h.run(`window.claude = {use:async()=>null}; home()`); assert.doesNotMatch(h.lastRender(), /ligueCard/);
});

test("la semaine de la ligue va du lundi au dimanche", () => {
  const g = createGame({ seed: 1 });
  assert.deepStrictEqual(JSON.parse(g.run(`JSON.stringify(["2026-12-21","2026-12-24","2026-12-27","2026-12-28","2027-01-01"].map(d=>ligueLundi(d)))`)),
    ["2026-12-21", "2026-12-21", "2026-12-21", "2026-12-28", "2026-12-28"]);
  assert.strictEqual(g.run(`ligueJours("2026-12-28").join()`), "2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03");
});

test("seules les journées finies partent, une seule fois, et repartent après une coupure", async () => {
  let coupe = true, l;
  const { g, appels, json } = ligueGame(() => (coupe ? { status: 500, body: {} } : { body: { ligues: [l] } }));
  l = ligue(g);
  g.run(`ligueCle(); { const k = n=>new Date(cinqDayMs(today())-n*864e5).toISOString().slice(0,10);
    for(let i=0;i<5;i++){ cinqRecord(k(9),true); cinqRecord(k(1),i>0); } cinqRecord(today(),true); }`);
  assert.strictEqual(await g.run("ligueSync()"), false);
  coupe = false;
  assert.strictEqual(await g.run("ligueSync()"), true);
  assert.deepStrictEqual(Object.values(appels[1].args.p_scores), ["01111"], "ni la journée en cours, ni une trop ancienne");
  await g.run("ligueSync()");
  assert.deepStrictEqual(appels[2].args.p_scores, {});
  assert.match(appels[0].args.p_cle, /^[0-9a-f]{32}$/);
  assert.strictEqual(new Set(appels.map(a => a.args.p_cle)).size, 1);
  assert.strictEqual(json("ligueLoad().ligues")[0].nom, "Les Boss");
});

test("le classement partage les places à égalité, échappe les pseudos et annonce le champion", async () => {
  let l;
  const { g } = ligueGame(() => ({ body: { ligues: [l] } }));
  l = ligue(g, { champion: { lundi: "2026-12-14", pts: 20, moi: false, noms: ["Karim"] } });
  g.run("ligueCle()"); await g.run("ligueSync()");
  assert.strictEqual(g.run("{ const l = ligueLoad().ligues[0]; l.membres.map(m=>ligueRang(l,m)).join() }"), "1,1,3");
  g.run("ligueDessine()");
  const html = g.lastRender();
  assert.match(html, /Champion de la semaine dernière/);
  assert.match(html, /&lt;b&gt;Sam/); assert.doesNotMatch(html, /<b>Sam/);
  assert.match(g.run("ligueTexte(ligueLoad().ligues[0])"), /1\. Karim · 9 pts\n1\. Kenzo · 9 pts\n3\. /);
  // le classement gardé d'une semaine passée ne s'affiche pas comme celui de cette semaine
  g.run(`{ const s = ligueLoad(); s.ligues[0].lundi = "2026-01-05"; ligueSave(s); ligueDessine(); }`);
  assert.match(g.lastRender(), /tout le monde repart à zéro/); assert.doesNotMatch(g.lastRender(), /lg-table/);
});

test("une erreur du service arrive au joueur avec son message, sinon c'est le réseau", async () => {
  const { g } = ligueGame(fn => (fn === "ligue_rejoindre" ? { status: 400, body: { message: "ligue_pleine" } } : { status: 404, body: { message: "autre" } }));
  await assert.rejects(g.run(`ligueApi("ligue_rejoindre",{})`), /ligue_pleine/);
  await assert.rejects(g.run(`ligueApi("ligue_apercu",{})`), /reseau/);
});

test("importer une sauvegarde d'avant la ligue garde la place du joueur ; un code qui a sa propre clé la reprend", () => {
  const { g } = ligueGame(() => ({ body: { ligues: [] } }));
  g.run(`localStorage.setItem("trajectoire_slot","2")`);
  const avant = g.run("exportCode()"), cle = g.run("ligueCle()"), avec = g.run("exportCode()");
  g.ctx.avant = avant; g.ctx.avec = avec;
  assert.ok(g.run("importCode(avant).ok"));
  assert.strictEqual(g.run("ligueLoad().cle"), cle);
  g.run(`localStorage.removeItem("trajectoire_ligue"); ligueCle()`);
  assert.ok(g.run("importCode(avec).ok"));
  assert.strictEqual(g.run("ligueLoad().cle"), cle);
});

test("un joueur retiré d'une ligue est prévenu jusqu'à ce qu'il l'ait lu ; celui qui part de lui-même ne l'est pas", async () => {
  let l;
  const { g, json } = ligueGame(fn => (fn === "ligue_sync" ? { body: { ligues: l } } : { status: 204 }));
  l = [ligue(g), ligue(g, { code: "XYZ789", nom: "Les Autres" })];
  g.run("ligueCle()"); await g.run("ligueSync()");
  assert.deepStrictEqual(json("ligueLoad().sorti"), []);
  l = [l[1]]; await g.run("ligueSync()"); await g.run("ligueSync()");
  assert.deepStrictEqual(json("ligueLoad().sorti"), ["Les Boss"]);
  g.run("home()"); assert.match(g.lastRender(), /t'a retiré de cette ligue/);
  g.run("ligueSortiVu(); home()"); assert.doesNotMatch(g.lastRender(), /t'a retiré/);
  l = [];
  await g.run(`ligueSort({dataset:{sure:"1"},disabled:false,closest:()=>null,parentElement:{querySelector:()=>null}},"XYZ789")`);
  assert.deepStrictEqual(json("[ligueLoad().ligues,ligueLoad().sorti]"), [[], []]);
});
