// Le potentiel se gagne : le centre, les choix et les matchs déplacent le potentiel (progres.js)
const test = require("node:test"), assert = require("node:assert");
const { createGame } = require("../tools/moteur");
const NEW = `newPlayer({name:"A",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"parent",life:"pro"});`;

test("un bon choix fait progresser, un mauvais freine, l'argent ne compte pas", () => {
  const g = createGame({ seed: 1 }); g.run(NEW);
  const r = g.run(`(()=>{ const os = [{fx:{form:8,trust:6}},{fx:{form:-8,money:500}}];
    const a = elanChoice(os,os[0].fx), up = p.elan.c; const b = elanChoice(os,os[1].fx);
    return {a:a.v,b:b.v,up,end:p.elan.c,cash:elanChoice([{fx:{money:900}},{fx:{rep:9}}],{money:900})}; })()`);
  assert.ok(r.a > 0 && r.up > 0); assert.ok(r.b < 0); assert.ok(Math.abs(r.end) < 1e-9); assert.equal(r.cash, null);
});
test("choisir une réponse d'un événement fait bouger l'élan", () => {
  const g = createGame({ seed: 2 }); g.run(NEW);
  const n = g.run(`(()=>{ let n = 0; ui.quick = true; for(const e of EVENTS.filter(e=>!e.seedOnly&&e.ch.every(c=>!c.cond&&!c.risk&&!c.mini)).slice(0,40)){ p.elan = newElan(); p.curEv = e.id; p.phase = "event"; p.evIdx = 0; choose(0); if(p.elan.c) n++; } return n; })()`);
  assert.ok(n > 15, `${n} événements sur 40 pèsent`);
});
test("au bilan, l'élan change le potentiel avant 29 ans, puis le déclin", () => {
  const g = createGame({ seed: 3 }); g.run(NEW);
  const r = g.run(`(()=>{ const go = (age,c)=>{ p.age = age; p.pot = 80; p.lvl = 60; p.elan = {c,m:0}; const e = elanSeason(); return [p.pot,e.g,p.elan.c]; }; return [go(20,12),go(20,-12),go(32,12),go(32,-12)]; })()`);
  assert.ok(r[0][0] > 80 && r[1][0] < 80, "jeune : le potentiel bouge");
  assert.ok(r[2][0] === 80 && r[2][1] > 0 && r[3][1] < 0, "vétéran : c'est le déclin qui bouge");
  assert.ok(r.every(x => x[2] === 0), "l'élan repart de zéro");
});
test("réussir un geste difficile rapporte plus qu'un geste sûr", () => {
  const g = createGame({ seed: 4 }); g.run(NEW);
  const [hard, easy] = g.run(`(()=>{ p.elan = newElan(); elanMatch(true,.3); const a = p.elan.m; p.elan = newElan(); elanMatch(true,.9); return [a,p.elan.m]; })()`);
  assert.ok(hard > easy && easy > 0);
});
test("une bonne sortie du centre donne plus de potentiel qu'un renvoi", () => {
  const g = createGame({ seed: 5 }); g.run(`startCentre("1")`);
  const [a, b] = g.run(`(()=>{ const c = p.centre; p.pot = 80; Object.assign(c,{conf:75,perf:5,out:"signe"}); const a = centrePot(c); Object.assign(c,{conf:30,perf:0,out:"renvoye"}); return [a,centrePot(c)]; })()`);
  assert.ok(a >= 4 && b <= -4, `${a} / ${b}`);
});
test("une ancienne sauvegarde sans élan continue de jouer", () => {
  const g = createGame({ seed: 6 }); g.run(NEW);
  assert.equal(g.run(`delete p.elan; elanMatch(true,.5); delete p.elan; const e0 = elanSeason(); p.pot===p.pot&&e0.d`), 0);
});
