// Tests des deux divisions, de la liste de la sélection et du club racheté (suites.js, divisions.js, liste.js, proprio.js).
const test = require("node:test");
const assert = require("node:assert");
const { createGame } = require("../tools/moteur");

const PRO = `newPlayer({name:"Div Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
  p.centre = null; p.age = 27; p.lvl = 74; p.contract = 3; p.salary = 900; p.caps = 12; ui.quick = true;
  p.club = {...CLUBS.find(c=>c.name==="FC Varennes")}; p.race = newRace(); ensureCoach(); ensureQuals();`;
const joue = `(()=>{ let n = 0; while(p.phase==="suite"&&n++<30){ if(p.suite.fin) suiteEnd(); else suiteChoose(pick(suiteOpts()).i); } return n; })()`;
const propre = g => { for (const h of g.renders) assert.doesNotMatch(h.replace(/<[^>]+>/g, " "), /undefined|NaN|\[object|\bnull\b/); };
const compte = (g, pays, div) => g.run(`divClubs("${pays}",${div}).length`);

test("deux divisions : le dernier descend, le premier monte, et chaque division garde dix clubs", () => {
  const g = createGame({ seed: 400 });
  assert.strictEqual(g.run("new Set(allClubs().map(c=>c.name)).size"), 320, "aucun nom de club en double");
  g.run(PRO);
  // dernier : la descente, puis une saison dont tous les adversaires sont en deuxième division
  g.run(`divVerdict([...divClubs("FR",1).map(c=>c.name).filter(n=>n!==p.club.name),p.club.name]); p.phase = "season"; p.last = {};`);
  assert.strictEqual(g.run("p.divEv.k"), "descente");
  g.run("seasonNext()"); assert.strictEqual(g.run("p.suite.id"), "descente");
  // une reprise au milieu de la suite revient au même endroit
  g.run("suiteChoose(0); save(); p = null; resume(slot); ui.quick = true;");
  assert.strictEqual(g.run("p.suite.id+p.suite.i"), "descente1");
  g.run("suiteChoose(0); suiteChoose(0); suiteEnd();");
  assert.strictEqual(g.run("p.phase"), "offseason");
  assert.strictEqual(g.run("divOf(p.club.name)"), 2);
  assert.strictEqual(g.run("p.salary"), 603, "la baisse de salaire est signée");
  assert.strictEqual(compte(g, "FR", 1), 10); assert.strictEqual(compte(g, "FR", 2), 10);
  assert.strictEqual(g.run("newRace().teams.length+':'+newRace().teams.every(t=>divOf(t.n)===2)"), "10:true");
  assert.match(g.run("clubObjective(80).t"), /deux premiers/);
  assert.strictEqual(g.run("cdcQualified()"), false);
  assert.match(g.run("leagueOf(p.club)"), / 2$/);
  // la remontée tient la promesse faite sur le parking
  g.run(`p.divSim = []; divVerdict([p.club.name,...divClubs("FR",2).map(c=>c.name).filter(n=>n!==p.club.name)]); p.phase = "season"; seasonNext();`);
  assert.strictEqual(g.run("p.suite.id"), "montee");
  g.run(joue);
  assert.strictEqual(g.run("divOf(p.club.name)"), 1);
  assert.ok(g.run("p.moments.some(m=>/Tient parole/.test(m))"));
  assert.strictEqual(compte(g, "FR", 1), 10);
  propre(g);
  // une autre carrière repart du monde d'origine
  g.run(`newPlayer({name:"Neuf",country:"FR",pos:"GB",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`);
  assert.strictEqual(g.run("CLUBS.length+':'+CLUBS.some(c=>c.d2)"), "160:false");
  // le défi du jour et les défis entre amis n'ont pas de deuxième division
  g.run(`p.daily = "2026-01-01"; divVerdict(divClubs("FR",1).map(c=>c.name));`);
  assert.strictEqual(g.run("p.divEv"), null);
});

test("le barrage : gagné ou perdu, pour chaque poste, dans les deux sens, il décide de la division", () => {
  let gagnes = 0, perdus = 0;
  for (const pos of ["GB", "DEF", "MIL", "ATT"]) for (let k = 0; k < 6; k++) {
    const g = createGame({ seed: 420 + k + pos.length * 10 }), top = k % 2 === 0;
    g.run(PRO + `p.pos = "${pos}"; ${top ? "" : `p.divs = {[origOf(p.club.name)]:2,"SC Montarde":1}; { const x = DIV2.find(c=>c.country==="FR").name; p.divs[x] = 1; }`} applyWorld();
      globalThis.__o = divClubs("FR",${top ? 1 : 2}).map(c=>c.name).filter(n=>n!==p.club.name); __o.splice(${top ? 8 : 1},0,p.club.name);
      p.last = {}; divVerdict(__o); p.phase = "season"; seasonNext();`);
    assert.strictEqual(g.run("p.suite.id"), "barrage");
    g.run(joue);
    const win = g.run("p.moments.some(m=>/Gagne le barrage/.test(m))");
    win ? gagnes++ : perdus++;
    assert.strictEqual(g.run("divOf(p.club.name)"), win ? 1 : 2, `${pos} ${k}`);
    propre(g);
  }
  assert.ok(gagnes >= 4 && perdus >= 4, `${gagnes} gagnés, ${perdus} perdus`);
});

test("la liste : vingt-trois noms, le tien seulement si tu es pris, et l'appel de dernière minute ouvre le tournoi", () => {
  for (const [pris, reserve] of [[true, false], [false, false], [false, true]]) {
    const g = createGame({ seed: 440 + pris * 2 + reserve });
    g.run(PRO + `p.phase = "season"; p.last = {}; p.tourney = ${pris ? 'newTourney("Coupe Continentale",2028)' : "null"};
      p.liste = {tourn:"Coupe Continentale",y:2028,in:${pris},other:"Oscar Vidal",reserve:${reserve},first:false,seen:false};`);
    const noms = JSON.parse(g.run("JSON.stringify(listeNoms(p.liste).flatMap(x=>x.l))"));
    assert.strictEqual(new Set(noms).size, 23);
    assert.strictEqual(noms.includes("Div Test"), pris);
    assert.strictEqual(noms.includes("Oscar Vidal"), !pris);
    assert.match(g.run("seasonNextLabel()"), /liste/);
    g.run("seasonNext(); suiteChoose(0); suiteChoose(0); suiteChoose(1);");
    if (reserve) g.run("suiteChoose(0)");
    g.run("suiteEnd()");
    assert.strictEqual(g.run("p.phase"), pris || reserve ? "tournoi" : "offseason");
    if (reserve) assert.strictEqual(g.run("p.tourney.role"), "remplaçant");
    propre(g);
  }
  // le sélectionneur change après chaque Championnat du Monde
  const g = createGame({ seed: 449 }); g.run(PRO);
  assert.notStrictEqual(g.run("natCoach().n"), g.run("p.year += 4; natCoach().n"));
});

test("le président : racheter son premier club, décider l'été, le voir changer de division, le revendre", () => {
  const g = createGame({ seed: 460 });
  g.run(PRO + `p.clubsHist = ["US Lunelle","FC Varennes"]; p.phase = "offseason"; p.offers = []; p.money = 1000;`);
  assert.strictEqual(g.run("ownTab()"), "", "trop cher : rien ne s'affiche");
  g.run("p.money = 60000; globalThis.__prix = clubPrice(firstClub()); offseasonScreen();");
  assert.match(g.lastRender(), /Le racheter seul/);
  g.run("ownBuy(1); suiteChoose(1); suiteEnd();");
  assert.strictEqual(g.run("p.own||null"), null, "on peut reposer le stylo");
  g.run("ownBuy(1); suiteChoose(0);" + joue);
  assert.strictEqual(g.run("p.own.club"), "US Lunelle");
  assert.strictEqual(g.run("Math.round(p.money)"), 60000 - g.run("__prix"));
  const force = g.run("ownClub().str"), argent = g.run("p.money");
  g.run("ownAct('recrue'); ownAct('recrue');");
  assert.ok(g.run("ownClub().str") > force && g.run("p.money") < argent);
  assert.strictEqual(g.run("p.own.actY"), g.run("p.year"));
  // vingt saisons : les comptes ne passent jamais sous zéro et les divisions restent pleines
  for (let i = 0; i < 20; i++) { g.run(`p.divSim = []; p.divEv = null; divVerdict(divOrder(leagueClubs(p.club))); ownSeasonCard(ownYear()); divClose(); p.year++; p.money = Math.min(p.money,3000);`); assert.ok(g.run("p.money") >= 0); }
  assert.strictEqual(compte(g, "FR", 1), 10); assert.strictEqual(compte(g, "FR", 2), 10);
  assert.strictEqual(g.run("p.own.hist.length"), 20);
  for (const id of g.run("OWN_SCENES.map(s=>s.id).join()").split(",")) assert.doesNotMatch(g.run(`(()=>{ const e = EVENTS.find(x=>x.id==="${id}"); return e.txt()+e.ch.map(c=>c.t+(c.why||c.risk.good.txt+c.risk.bad.txt)).join(); })()`), /undefined|NaN/);
  assert.strictEqual(g.run("AFTER.proprio.ok()+':'+AFTER.boss.ok()"), "true:false");
  g.run("ownSell({dataset:{sure:'1'}})");
  assert.strictEqual(g.run("p.own"), null);
  assert.strictEqual(g.run("ownOpen()"), false, "vendu, c'est vendu");
  propre(g);
});
