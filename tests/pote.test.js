// La carrière d'un pote qui croise la tienne : le lien, les scènes, les matchs, le bilan et la fin.
const test = require("node:test");
const assert = require("node:assert");
const { createGame } = require("../tools/moteur");
const { playCareer } = require("../tools/simulateur");

const NEW = (name, pos = "ATT") => `newPlayer({name:${JSON.stringify(name)},country:"FR",pos:"${pos}",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`;
// une vraie carrière jouée par le bot, et son code
function carriere(seed, pos) {
  let code = null;
  const r = playCareer(seed, { pos, fin: g => { code = g.run("poteCode(p)"); } });
  assert.strictEqual(r.issues.length, 0, JSON.stringify(r.issues));
  assert.ok(code, "un code");
  return code;
}
const CODES = { ATT: carriere(3, "ATT"), GB: carriere(4, "GB"), DEF: carriere(9, "DEF") };

test("une carrière tient dans un lien et se relit à l'identique", () => {
  const g = createGame({ seed: 1 });
  g.run(NEW("Zoé O'Brien-Çelik 2"));
  g.run(`p.club = {...CLUBS[12]}; p.caps = 41; p.retired = "x";
    p.seasons = [18,19].map((a,i)=>({y:(2028+i)+"-"+(29+i),age:a,club:CLUBS[12+i*30].name,cc:CLUBS[12+i*30].country,apps:30+i,goals:11+i,assists:4,clean:0,rating:"7",rank:1,lvl:70+i,tr:0}));
    p.trophies = [{t:"Champion – Liga Solar",y:2029},{t:"Ballon d'Étoile 2030",y:2030},{t:"Révélation de l'année 2030",y:2030},{t:"Meilleur buteur – X",y:2030}];`);
  const code = g.run("poteCode(p)"), C = JSON.parse(g.run(`JSON.stringify(poteLit(${JSON.stringify(code)}))`));
  assert.strictEqual(C.name, "Zoé O'Brien-Çelik 2");
  assert.deepStrictEqual([C.country, C.pos, C.fin, C.age0, C.caps], ["FR", "ATT", true, 18, 41]);
  assert.deepStrictEqual(C.s.map(x => x.slice(1)), [[70, 11, 4, 30, 1], [71, 12, 4, 31, 32 + 64 + 128]]);
  assert.strictEqual(g.run(`poteClub(${JSON.stringify(C.s[1][0])}).name===CLUBS[42].name`), true);
  // le lien, le message entier collé, et rien d'abîmé
  assert.ok(g.run(`!!poteLit("Fais entrer ma carrière ! "+poteLien(p)+" à toi")`));
  assert.ok(CODES.ATT.length < 500, `lien trop long : ${CODES.ATT.length}`);
  for (const bad of ["", "coucou", code.slice(0, -5), code.replace("ES2", "ES3"), "1" + code]) assert.strictEqual(g.run(`poteLit(${JSON.stringify(bad)})`), null, bad);
});

test("un nom piégé ne peut pas glisser de HTML", () => {
  const g = createGame({ seed: 1 });
  assert.doesNotMatch(g.run(`poteNom('<img src=x onerror="alert(1)">')`), /[<>"=()&]/);
  const evil = g.run(`(()=>{ const c = ${JSON.stringify(CODES.ATT)}.split(".")[0]+"."+toB64('<b onclick="x">Z').replace(/=+$/,"").replace(/[+]/g,"-").replace(/[/]/g,"_"); return c+"."+poteSomme(c); })()`);
  assert.doesNotMatch(g.run(`poteLit(${JSON.stringify(evil)}).name`), /[<>"]/);
});

for (const role of ["rival", "mate"]) for (const [k, code] of Object.entries(CODES))
  test(`carrières entières avec un pote (${role}, ${k})`, () => {
    let scenes = 0, matchs = 0;
    for (let s = 0; s < 5; s++) {
      const r = playCareer(8000 + s, {
        launch: `(()=>{ potePorte = poteNeuf(poteLit(${JSON.stringify(code)}),"${role}"); ${NEW("Croise Test", ["GB", "ATT", "DEF", "MIL"][s % 4])} })()`,
        fin: g => {
          scenes += g.run("Object.keys(p.pote.seen).length"); matchs += g.run("p.pote.h2h.w+p.pote.h2h.d+p.pote.h2h.l");
          g.run("p.filmSeen = true; ui.tab = {when:tabWhen('end'),k:'palmares'}; endScreen(); careerFilmFrames()");
          assert.match(g.lastRender(), /Vos deux carrières/);
          assert.doesNotMatch(g.lastRender().replace(/<[^>]+>/g, " "), /undefined|NaN/);
        },
      });
      assert.strictEqual(r.issues.length, 0, JSON.stringify(r.issues));
    }
    assert.ok(scenes >= 10, `${scenes} scènes sur 5 carrières`);
    if (role === "rival") assert.ok(matchs >= 5, `${matchs} face-à-face`);
  });

test("un titre qu'il avait gagné et que tu gagnes à sa place est un titre pris", () => {
  const g = createGame({ seed: 6 });
  g.run(NEW("Voleur Test"));
  g.run(`p.age = 24; p.club = {...CLUBS[0]}; p.pote = {...poteNeuf(POTE_VIDE,"rival"),age0:20,s:Array(8).fill(["FR1",85,20,9,34,1+4+32])};`);
  const L = `{tr:["Champion – Division Hexa","Ballon d'Étoile 2030"],goals:10,assists:3,clean:0,apps:30,full:[{n:p.club.name}],star:true}`;
  const r = JSON.parse(g.run(`JSON.stringify(poteSeason(${L},{top:[{me:true}]}))`));
  assert.deepStrictEqual(r.pris, ["Champion – Division Hexa", "Ballon d'Étoile"]);
  assert.deepStrictEqual(r.tr, ["Coupe des Champions"]);
  // à tes côtés, le même titre se partage
  g.run(`p.pote.role = "mate"; p.pote.avec = null; p.pote.pari = {y:p.year,x:1};`);
  const e = JSON.parse(g.run(`JSON.stringify(poteSeason(${L},{top:[{me:true}]}))`));
  assert.deepStrictEqual([e.ens, e.pari.res, e.here], [["Champion – Division Hexa"], "l", true]);
});

test("débuts, retraite et carrière pas finie : le pote suit ton âge", () => {
  const g = createGame({ seed: 7 });
  g.run(NEW("Age Test"));
  g.run(`p.pote = {...poteNeuf(POTE_VIDE,"rival"),age0:19,s:Array(5).fill(["FR1",80,10,5,30,0])};`);
  assert.strictEqual(g.run("p.age = 17; poteNow()"), null);
  assert.match(g.run("poteCard()"), /dans 2 ans/);
  assert.ok(g.run("p.age = 21; poteNow().d[1]===80"));
  assert.strictEqual(g.run("p.age = 28; JSON.stringify(poteNow().d)===JSON.stringify(poteNow().d)"), true);
  assert.strictEqual(g.run("p.age = 39; poteNow()"), null);
  assert.strictEqual(g.run("p.pote.fin = true; p.age = 24; poteNow()"), null);
  assert.match(g.run("poteCard()"), /Retraite prise/);
});

test("écrans : invitation, entrée dans une carrière en cours, mise à jour, nouvelle carrière, retrait", () => {
  const g = createGame({ seed: 8 }), clean = () => assert.doesNotMatch(g.lastRender().replace(/<[^>]+>/g, " "), /undefined|NaN/);
  g.run("poteScreen()"); clean();
  assert.match(g.lastRender(), /Joue au moins une saison/);
  g.run(`slot = "1"; ${NEW("Hôte Test")} poteInvite(poteLit(${JSON.stringify(CODES.ATT)}))`); clean();
  assert.match(g.lastRender(), /Une nouvelle carrière/);
  g.run(`poteInvite(poteVu.C,"mate"); poteEntre("1");`);
  assert.strictEqual(g.run("p.pote.role+p.name"), "mateHôte Test");
  g.run(`p.pote.aff = 33; save(); poteInvite(poteLit(${JSON.stringify(CODES.ATT)}))`);
  assert.match(g.lastRender(), /Mettre à jour/);
  g.run(`poteEntre("1")`);
  assert.strictEqual(g.run("p.pote.role+p.pote.aff"), "mate33");
  g.run(`poteInvite(poteLit(${JSON.stringify(CODES.GB)})); poteEntre("2",true)`);
  assert.strictEqual(g.run("!!p.centre&&p.pote.role"), "rival");
  // choisir la création détaillée garde le pote
  g.run(`cfClassic(); ${NEW("Détail Test")}`);
  assert.strictEqual(g.run("p.pote&&p.pote.role"), "rival");
  assert.strictEqual(g.run("potePorte"), null);
  g.run(`save(); poteScreen(); poteRetire({dataset:{sure:"1"}},"2")`); clean();
  assert.strictEqual(g.run(`loadSlot("2").pote`), undefined);
});

test("la carrière d'un pote passé par la deuxième division voyage dans le lien, même après des montées", () => {
  const g = createGame({ seed: 5 });
  const r = JSON.parse(g.run(`(()=>{ newPlayer({name:"Deux Divisions",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    const d2 = DIV2.filter(c=>c.country==="FR"), d1 = CLUBS.find(c=>c.country==="FR"&&c.name!==p.club.name);
    p.divs = {[d2[3].orig||d2[3].name]:1,[d1.orig||d1.name]:2}; applyWorld();
    p.seasons = [d2[3].name,d2[9].name,d1.name].map((club,i)=>({y:(2026+i)+"-"+(27+i),age:18+i,club,cc:"FR",apps:30,goals:9,assists:3,clean:0,rating:"7.00",rank:3,lvl:70,tr:0}));
    const C = poteLit(poteCode(p)); if(!C) return "null";
    const buts = club=>{ p.pote = poteNeuf(C,"rival"); p.age = 20; p.club = {...club}; const sc = []; poteButeurs(sc,[]); return sc.length; };
    return JSON.stringify({lus:C.s.map(x=>poteClub(x[0]).name),voulus:p.seasons.map(s=>s.club),d2:buts(d2[0]),d1:buts(d2[3])}); })()`));
  assert.deepStrictEqual(r.lus, r.voulus);
  assert.strictEqual(r.d2, 1, "son club est descendu : on se croise en deuxième division");
  assert.strictEqual(r.d1, 0, "et plus en première");
});
