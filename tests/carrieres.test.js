// Tests de bout en bout : des carrières entières jouées par un bot dans le moteur sans navigateur.
// Lancer : npm test
const test = require("node:test");
const assert = require("node:assert");
const { createGame } = require("../tools/moteur");
const { simulate, playCareer } = require("../tools/simulateur");

const report = issues => issues.map(i => `[graine ${i.seed}] ${i.kind} : ${i.detail}`).join("\n");

test("les scripts du jeu se chargent et affichent l'accueil", () => {
  const g = createGame();
  assert.match(g.lastRender(), /Trajectoire/);
});

test("60 carrières complètes : aucun plantage, aucun affichage cassé, jauges dans leurs bornes", () => {
  const results = simulate(60);
  const issues = results.flatMap(r => r.issues);
  assert.strictEqual(issues.length, 0, report(issues));
  for (const r of results) assert.ok(r.stats && r.stats.seasons >= 1, `graine ${r.seed} : carrière vide`);
});

test("chaque défi de départ se joue jusqu'au bout", () => {
  const g = createGame();
  const defis = g.run("typeof DEFIS!=='undefined'?Object.keys(DEFIS):[]");
  assert.ok(defis.length >= 3, "au moins trois défis de départ");
  for (const defi of defis)
    for (let s = 0; s < 4; s++) {
      const r = playCareer(1000 + s * 7, { defi });
      assert.strictEqual(r.issues.length, 0, `${defi} : ${report(r.issues)}`);
      assert.strictEqual(r.stats.defi, defi);
    }
});

test("les tournois internationaux se jouent l'été, de la phase de groupes à la finale", () => {
  const results = simulate(40, { seed0: 300 });
  const played = results.reduce((a, r) => a + (r.stats?.tourneys || 0), 0);
  assert.ok(played >= 10, `seulement ${played} tournoi(s) joué(s) sur 40 carrières`);
  // un tournoi forcé : on doit pouvoir aller au bout et revenir à l'intersaison
  const g = createGame({ seed: 11 });
  g.run(`newPlayer({name:"Sel Test",country:"BR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    p.lvl = 85; p.tourney = newTourney("Championnat du Monde", p.year+1); p.phase = "season"; p.last = {}; startTourney(); tourneyAuto();`);
  assert.strictEqual(g.run("p.tourney.done"), true);
  assert.match(g.lastRender(), /Passer à l'intersaison/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("la conférence de presse pose des questions complètes, y compris sur une déclaration passée", () => {
  const g = createGame({ seed: 21 });
  g.run(`newPlayer({name:"Conf Test",country:"IT",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.confLast = {t:"Qu'il vienne me le dire en face.",y:p.year-1};`);
  for (const res of ["w", "d", "l"]) {
    const qs = g.run(`JSON.stringify(confQuestions({title:"Derby",score:"1-1",res:"${res}",myG:1,myA:0,tab:"",mr:"7.0"}))`);
    assert.doesNotMatch(qs, /undefined|NaN/);
    assert.strictEqual(JSON.parse(qs).length, 3);
  }
});

test("le défi du jour donne le même départ à tout le monde", () => {
  const start = seed => {
    const g = createGame({ seed });
    g.run("startDaily(); if(p.phase==='goal'){ p.goalOpts = p.goalOpts||goalOptions(); setGoal(0); } eventScreen();");
    return g.run("JSON.stringify({name:p.name,pos:p.pos,club:p.club.name,lvl:p.lvl,pot:p.pot,ev:p.curEv})");
  };
  assert.strictEqual(start(1), start(99));
});

test("une sauvegarde de l'ancienne version se reprend et se met à niveau", () => {
  const g = createGame({ seed: 9 });
  g.run(`newPlayer({name:"Ancien Format",country:"ES",pos:"DEF",trait:"lead",origin:"fils",ent:"ami",life:"fete"});
    delete p.agent; delete p.vie; delete p.pens; delete p.defi; p.flags.agent = true; p.flags.couple = true; save(); p = null; resume(slot);`);
  assert.strictEqual(g.run("JSON.stringify([p.agent, p.vie.couple, p.vie.kids, typeof p.pens.tir])"), JSON.stringify(["requin", "relation", 0, "number"]));
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("l'export de sauvegarde se réimporte à l'identique", () => {
  const g = createGame({ seed: 5 });
  g.run(`newPlayer({name:"Export Test",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); save();`);
  const code = g.run("exportCode()");
  const before = g.run("localStorage.getItem(slotKey(slot))");
  g.run("for(const k of saveKeys()) localStorage.removeItem(k)");
  assert.strictEqual(g.run("localStorage.getItem(slotKey(slot))"), null);
  const res = g.run(`importCode(${JSON.stringify(code)})`);
  assert.ok(res.ok, res.error);
  assert.strictEqual(g.run("localStorage.getItem(slotKey(slot))"), before);
  assert.strictEqual(g.run(`importCode("pas un code").ok`), false);
});

test("le défi entre amis : un même code donne le même départ, et un code invalide est refusé", () => {
  const start = seed => {
    const g = createGame({ seed });
    g.run(`friendStart("K7P2QX"); if(p.phase==='goal'){ p.goalOpts = p.goalOpts||goalOptions(); setGoal(0); } eventScreen();`);
    return g.run("JSON.stringify({name:p.name,pos:p.pos,club:p.club.name,lvl:p.lvl,pot:p.pot,ev:p.curEv,look:p.look,friend:p.friend})");
  };
  assert.strictEqual(start(3), start(77));
  const g = createGame();
  assert.strictEqual(g.run(`FRIEND_RE.test("AMI-K7P2QX")`), true);
  assert.strictEqual(g.run(`FRIEND_RE.test("AMI-123")`), false);
});

test("l'éditeur de noms renomme un club, garde ses couleurs et met à jour une carrière en cours", () => {
  const g = createGame({ seed: 4 });
  g.run(`newPlayer({name:"Nom Test",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); save();`);
  const orig = g.run("p.club.orig||p.club.name"), colors = g.run("JSON.stringify(clubColors(p.club).a)");
  g.run(`localStorage.setItem("trajectoire_noms", JSON.stringify({clubs:{[${JSON.stringify(orig)}]:"Mon Club <b>"},leagues:{}})); p = null;`);
  g.run(`applyNames(); const N = loadNames(); N.clubs[${JSON.stringify(orig)}] = cleanName(N.clubs[${JSON.stringify(orig)}]); localStorage.setItem("trajectoire_noms", JSON.stringify(N)); applyNames(); resume(slot);`);
  assert.strictEqual(g.run("p.club.name"), "Mon Club b");
  assert.strictEqual(g.run("JSON.stringify(clubColors(p.club).a)"), colors);
  g.run("namesScreen()");
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("le centre d'entraînement s'affiche et les mini-jeux joués sont comptés (jamais les simulations)", () => {
  const g = createGame();
  g.run("trainingScreen()");
  assert.match(g.lastRender(), /Entraînement/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
  g.run(`recordMini("dribble", true); recordMini("dribble", false); recordMini("inconnu", true);`);
  assert.strictEqual(g.run("JSON.stringify(loadMiniStats())"), JSON.stringify({ dribble: { n: 2, ok: 1 } }));
});

test("médailles d'entraînement : il faut la série entière, une médaille haute vaut les plus basses, les records restent", () => {
  const g = createGame(), j = e => JSON.parse(g.run(`JSON.stringify(${e})`));
  assert.deepStrictEqual(j(`recordStreak("dribble", 0, 2)`), { medal: 0, record: false });
  assert.deepStrictEqual(j(`recordStreak("dribble", 0, 3)`), { medal: 1, record: true });
  assert.deepStrictEqual(j(`recordStreak("dribble", 0, 1)`), { medal: 0, record: false }, "une série plus courte ne change rien");
  assert.deepStrictEqual(j(`recordStreak("fk", 2, 2)`), { medal: 3, record: false }, "deux coups francs suffisent");
  assert.deepStrictEqual(j(`[medalOf("dribble"), medalOf("fk"), medalOf("tete")]`), [{ m: 1, b: [3, 0, 0] }, { m: 3, b: [0, 0, 2] }, { m: 0, b: [0, 0, 0] }]);
  assert.strictEqual(g.run("medalDone().n"), 4);
  assert.strictEqual(g.run("!!loadHof().ach.complet"), false);
  g.run(`Object.keys(MINIS).forEach(k => recordStreak(k, 2, 3))`);
  assert.strictEqual(g.run("loadHof().ach.complet && loadHof().ach.or5"), true, "les succès tombent tout de suite");
  g.run("trainingScreen()");
  assert.match(g.lastRender(), /<b>39<\/b>\/39/);
});

test("le niveau de l'adversaire monte avec la force de l'équipe d'en face", () => {
  const g = createGame({ seed: 3 });
  g.run(`newPlayer({name:"Niveau Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`);
  const l = JSON.parse(g.run(`JSON.stringify((p.centre = null, p.hard = false, [40, 55, 70, 85, 99].map(str => Foe.of({ str }))))`));
  l.forEach((v, i) => { assert.ok(v >= 0 && v <= 1); if (i) assert.ok(v > l[i - 1], `${v} après ${l[i - 1]}`); });
  assert.strictEqual(g.run(`p.hard = true; Foe.of({ str: 70 }) > ${l[2]}`), true);
  assert.strictEqual(g.run(`Foe.ease({ skill: .3 })`), 0.3, "sans adversaire connu, il est à ton niveau");
});

test("le mercato d'hiver et la rééducation apparaissent au fil des carrières", () => {
  let winter = 0, rehab = 0;
  for (let s = 500; s < 530; s++) {
    const g = createGame({ seed: s });
    g.run(require("fs").readFileSync(require("path").join(__dirname, "..", "tools", "simulateur.js"), "utf8").split("String.raw`")[1].split("`;\n")[0]);
    g.run(`newPlayer({name:"Hiver Test",country:"PT",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); route();`);
    for (let i = 0; i < 3000; i++) {
      const st = g.run("__step()");
      if (st === "hiver") winter++;
      if (st === "rééducation") rehab++;
      if (st === "fin") break;
    }
  }
  assert.ok(winter >= 3, `mercato d'hiver vu ${winter} fois`);
  assert.ok(rehab >= 3, `rééducation vue ${rehab} fois`);
});

test("le match clé varie : dialogues entre les actions, contexte du score, actions de chaque poste", () => {
  const g = createGame({ seed: 41 });
  g.run(`newPlayer({name:"Dial Test",country:"FR",pos:"DEF",trait:"lead",origin:"quartier",ent:"ami",life:"pro"}); p.phase = "match"; setupMatch();`);
  for (const pos of ["GB", "DEF", "MIL", "ATT"]) assert.ok(g.run(`p.pos="${pos}"; matchActions().length`) >= 10, `${pos} : trop peu d'actions`);
  g.run(`p.pos="DEF"; p.match.talk = "arbitre"; matchScreen();`);
  assert.match(g.lastRender(), /faute imaginaire/);
  g.run("matchTalk(2)");
  assert.strictEqual(g.run("p.match.talk"), null);
  assert.match(g.lastRender(), /💬/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
  // chaque dialogue s'affiche sans trou quelle que soit la situation
  for (const id of g.run("MATCH_TALKS.map(t=>t.id)")) {
    g.run(`p.rival = p.rival||{name:"Riv Al"}; p.rel = p.rel||{}; p.rel.mate = "Momo"; p.protege = p.protege||{name:"Petit Gars",age:20,lvl:70,pot:85,club:p.club.name}; p.match.weather = "pluie"; p.match.talk = "${id}"; matchScreen();`);
    assert.doesNotMatch(g.lastRender(), /undefined|NaN/, id);
  }
});

test("les réseaux : bad buzz avec réponses dans le fil, rumeurs de mercato, adieux en fin de carrière", () => {
  const g = createGame({ seed: 42 });
  g.run(`newPlayer({name:"Soc Test",country:"ES",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.rep = 50;`);
  // le bad buzz n'est pas systématique : plusieurs mauvais matchs finissent par le déclencher
  g.run(`for(let i=0;i<10&&!phone().feed.some(x=>x.replies);i++) socialAfterMatch({title:"Derby",score:"0-3",res:"l",myG:0,myA:0,tab:"",mr:"5.1"},"derby")`);
  const f = g.run("JSON.stringify(phone().feed.find(x=>x.replies))");
  assert.ok(f, "un message de détracteur auquel répondre");
  g.run(`feedReply(phone().feed.find(x=>x.replies).id,0)`);
  assert.match(g.lastRender(), /En tendance/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
  g.run(`phoneRumors([{club:CLUBS[0],years:3,salary:900,loan:false}])`);
  assert.match(g.run("phone().feed[0].txt+phone().feed[1].txt"), /MERCATO|Viens chez nous/);
  g.run(`p.flags.adieu = true; p.retired = "test"; afterScreen();`);
  assert.match(g.lastRender(), /jubilé/i);
  assert.match(g.run("phone().feed.map(x=>x.txt).join(' ')"), /raccroche les crampons/);
});

test("matchs de saison, prolongation des finales et appels urgents", () => {
  const g = createGame({ seed: 51 });
  g.run(`newPlayer({name:"Ord Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.lvl = p.club.str; p.phase = "event"; p.evIdx = 1; startOrdinary(); route();`);
  assert.match(g.lastRender(), /Match de saison/);
  g.run("if(p.match.talk) matchTalk(0); matchPick(0); matchNext();");
  assert.strictEqual(g.run("p.phase"), "event");
  assert.strictEqual(g.run("p.ordinaires.length"), 1);
  // finale à égalité : prolongation avant les tirs au but
  g.run(`ui.quick = true; p.phase = "match"; setupMatch(); p.match.type = "final"; p.match.us = 1; p.match.them = 1; p.match.step = 4; p.match.simDone = false; p.match.extraUsed = true; p.match.mins[4] = 93; p.match.step = 5;
    { const sg = simGap; simGap = ()=>{}; finishMatch(); simGap = sg; }`);
  assert.strictEqual(g.run("p.match.et"), true);
  g.run("ui.quick = false; p.match.talk = 'crampes'; matchScreen();");
  assert.match(g.lastRender(), /crampe/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
  // chaque appel urgent s'affiche et se répond
  for (const id of g.run("URGENTS.map(u=>u.id)")) {
    g.run(`p.match = null; p.phase = "offseason"; p.offers = []; p.contract = 2; p.retired = null; p.rival = p.rival||{name:"Riv Al",club:{...CLUBS[0]},retired:false,lvl:80};
      phone().trend = {tag:"#Test",good:false,y:p.year};
      { const u = URGENTS.find(x=>x.id==="${id}"); p.urgent = {id:u.id,d:u.data()}; if(!p.urgent.d.club&&/club|rival/.test(u.id)) p.urgent.d.club = {...CLUBS[0]}; }`);
    g.run("urgentScreen()");
    assert.doesNotMatch(g.lastRender(), /undefined|NaN/, id);
    g.run("urgentAnswer(urgentOpts().length-1)");
    assert.strictEqual(g.run("p.urgent"), null, id);
  }
});

test("le protégé grandit, le live pose ses questions, la frise et les succès suivent", () => {
  const g = createGame({ seed: 52 });
  g.run(`newPlayer({name:"Pro Test",country:"BR",pos:"MIL",trait:"lead",origin:"quartier",ent:"ami",life:"pro"}); p.age = 31; p.rep = 40; applyFx({protege:true,flag:"temoin"});`);
  assert.ok(g.run("!!p.protege.name"));
  const qs = g.run("JSON.stringify(liveQuestions())");
  assert.strictEqual(JSON.parse(qs).length, 3);
  assert.doesNotMatch(qs, /undefined|NaN/);
  g.run(`setTrend({tag:"#ProClash",good:true}); setTrend({tag:"#ProOut",good:false});`);
  assert.strictEqual(g.run("p.flags.clash"), true);
  g.run(`p.seasons = [{y:"2026-27",age:31,club:p.club.name,cc:p.club.country,apps:30,goals:3,assists:5,clean:0,rating:"7.00",rank:3,lvl:p.lvl,tr:0}]; p.retired = "test"; p.after = {k:"calme",n:"Profiter",t:"…"}; endScreen();`);
  assert.match(g.lastRender(), /Tes années sur les réseaux/);
  assert.match(g.lastRender(), /#ProOut/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("compétitions : classement complet, buteurs, tirage de la Coupe des Champions, cérémonie du Ballon d'Étoile", () => {
  const g = createGame({ seed: 61 });
  g.run(`newPlayer({name:"Comp Test",country:"ES",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    p.club = {...CLUBS.find(c=>c.name==="Real Castelar")}; p.lvl = 88; p.rep = 70;
    p.seasons = [{y:"2025-26",age:20,club:p.club.name,cc:p.club.country,apps:30,goals:20,assists:8,clean:0,rating:"7.40",rank:1,lvl:88,tr:1}];
    startSeason();`);
  assert.strictEqual(g.run("p.phase"), "tirage");
  assert.match(g.lastRender(), /Tirage au sort/);
  assert.strictEqual(g.run("p.cdc.group.length"), 3);
  g.run("tirageDone(); setGoal(0); p.evIdx = 3; p.phase = 'match'; p.tmp.match = null; simSeason(); seasonScreen();");
  // la cérémonie s’ouvre par-dessus le bilan : on lit le bilan lui-même
  const h = g.renders.filter(x=>/Bilan de la saison/.test(x)).at(-1);
  assert.match(h, /Classement/);
  assert.match(h, /Meilleurs buteurs/);
  assert.match(h, /Coupe des Champions/);
  assert.doesNotMatch(h, /undefined|NaN/);
  assert.strictEqual(g.run("p.last.full.length"), 10);
  assert.ok(g.run("p.last.full.every((x,i,a)=>i===0||a[i-1].pts>=x.pts)"), "points décroissants");
  // la cérémonie liste les nommés et le vainqueur
  g.run(`p.last.ballon = {top:[{n:"A B",c:"FR",club:"X",s:1},{n:p.name,c:p.country,club:p.club.name,me:true,s:0},{n:"C D",c:"BR",club:"Y",s:0},{n:"E F",c:"IT",club:"Z",s:0},{n:"G H",c:"EN",club:"W",s:0}],myRank:2,year:2027}; ceremonyOpen();`);
  assert.match(g.lastRender(), /attribué à/);
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("suites des appels urgents et protégé en adversaire", () => {
  const g = createGame({ seed: 62 });
  g.run(`newPlayer({name:"Suite Test",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.rep = 40; p.phase = "event";
    p.urgent = {id:"boulette",d:{}}; urgentAnswer(2);`);
  assert.ok(g.run("p.urgentSeeds.some(x=>x.id==='bouletteSuite')"));
  g.run("p.year += 1; maybeUrgent('saison');");
  assert.strictEqual(g.run("p.urgent.id"), "bouletteSuite");
  g.run("urgentScreen();");
  assert.match(g.lastRender(), /vidéo complète/);
  g.run("urgentAnswer(0)");
  // le protégé joue dans un autre club du championnat : il finit par être en face
  g.run(`applyFx({protege:true}); p.protege.club = CLUBS.find(c=>c.country===p.club.country&&c.name!==p.club.name).name; p.protege.age = 20;
    let k = 0; do { p.match = null; p.phase = "event"; p.evIdx = 1; startOrdinary(); } while(!p.match.protege && ++k < 40);`);
  assert.strictEqual(g.run("p.match.protege"), true);
  g.run("route();");
  assert.match(g.lastRender(), /ancien protégé/);
  g.run("if(p.match.talk) matchTalk(0); matchPick(0); matchNext();");
  assert.ok(g.run("!!p.protegeH2H"));
});

test("carnet des histoires : la mémoire passe d'une carrière à l'autre et le carnet s'affiche", () => {
  const results = simulate(6, { seed0: 700 });
  assert.strictEqual(results.flatMap(r => r.issues).length, 0, report(results.flatMap(r => r.issues)));
  const later = results.slice(1).map(r => r.stats.dejaVu);
  assert.ok(later.every(v => v != null && v < .6), `trop de déjà-vu d'une carrière à l'autre : ${later.join(", ")}`);
  const g = createGame({ seed: 5 });
  g.run(`newPlayer({name:"Carnet Test",country:"FR",pos:"GB",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`);
  // une histoire jamais vécue pèse plus qu'une histoire sortie à la carrière d'avant, sauf au défi du jour
  const w = g.run(`(()=>{ const e = EVENTS.find(x=>x.id==="gbButeur"), n = novelty(e);
    VUS[e.id] = {n:1,t:"x",y:2026,k:careerNo()-1}; const old = novelty(e); p.daily = "2026-01-01"; const d = novelty(e); p.daily = null;
    return [n,old,d]; })()`);
  assert.ok(w[0] > w[1] && w[2] === 1, `poids inattendus : ${w}`);
  g.run("carnetScreen()");
  assert.match(g.lastRender(), /Carnet des histoires/);
  assert.doesNotMatch(g.lastRender().replace(/<[^>]+>/g, " "), /undefined|NaN/);
  assert.match(g.lastRender(), /Un match retour qu.on croyait perdu/);
});

test("chaque emoji du code a son icône (sinon il disparaît à l'affichage et laisse une case vide)", () => {
  const fs = require("fs"), path = require("path");
  const g = createGame();
  const keys = new Set(g.run("Object.keys(EMOJI_IC)"));
  const re = /(?:[\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*)/gu;
  const miss = [];
  const walk = d => fs.readdirSync(d).forEach(f => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) return walk(p);
    if (!p.endsWith(".js")) return;
    fs.readFileSync(p, "utf8").split("\n").forEach((l, i) => {
      for (const [k] of l.matchAll(re)) {
        if (/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(k)) continue;
        if (!keys.has(k) && !keys.has(k.replace(/[️\u{1F3FB}-\u{1F3FF}]/gu, ""))) miss.push(`${k} ${path.basename(p)}:${i + 1}`);
      }
    });
  });
  walk(path.join(__dirname, "..", "js"));
  assert.deepStrictEqual(miss, []);
});

test("chaque point de départ et les nouveaux défis se jouent jusqu'au bout ; l'Exilé ne joue jamais au pays", () => {
  const g = createGame();
  const starts = g.run("Object.keys(DEPARTS)");
  for (const start of starts) {
    const r = playCareer(7000 + start.length, { start });
    assert.strictEqual(r.issues.length, 0, `${start} : ${report(r.issues)}`);
  }
  for (let s = 0; s < 3; s++) {
    const r = playCareer(7100 + s, { defi: "exil" });
    assert.strictEqual(r.issues.length, 0, report(r.issues));
  }
  const e = createGame({ seed: 7 });
  e.run(`newPlayer({name:"Exil Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro",defi:"exil"});`);
  assert.notStrictEqual(e.run("p.club.country"), "FR");
  assert.ok(e.run("p.last = {apps:30}; p.lvl = 80; p.rep = 60; p.flags.forceDepart = true; Array.from({length:20},()=>makeOffers()).flat().every(o=>o.club.country!=='FR')"), "une offre vient du pays de l'Exilé");
  // tant qu'aucune carrière n'est finie, les départs avancés restent verrouillés
  assert.match(e.run("createStep(0),document.querySelector('#app').innerHTML"), /À débloquer : Termine une carrière/);
});

test("mode Histoire et défi de la semaine : jusqu'au dernier chapitre et au score", () => {
  for (let s = 0; s < 2; s++) {
    const r = playCareer(7200 + s, { launch: "startStory()" });
    assert.strictEqual(r.issues.length, 0, report(r.issues));
    assert.strictEqual(r.stats.story, 5, "l'histoire n'arrive pas au chapitre final");
  }
  const w = playCareer(7300, { launch: "startWeekly()" });
  assert.strictEqual(w.issues.length, 0, report(w.issues));
  assert.ok(w.stats.weekly, "le défi de la semaine n'a pas d'objectif");
});

test("monde vivant : clubs qui bougent, réputation par club, titre de carrière et unes", () => {
  const g = createGame({ seed: 21 });
  g.run(`newPlayer({name:"Monde Test",country:"ES",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`);
  const moved = g.run("(()=>{ for(let i=0;i<6;i++) worldShift(); return CLUBS.filter(c=>c.str!==c.base).length; })()");
  assert.ok(moved > 0, "aucun club n'a bougé");
  // la force du monde survit à une sauvegarde
  assert.ok(g.run("(()=>{ const n = CLUBS.find(c=>c.str!==c.base).name, v = CLUBS.find(c=>c.name===n).str; save(); applyWorld(); p = load(); migrate(); return CLUBS.find(c=>c.name===n).str===v; })()"));
  g.run(`clubSeason(p.club,0,"6.1"); clubLeave(p.club,{country:"ES"},true); p.club = {...CLUBS.find(c=>c.name!==p.club.name)};`);
  assert.ok(g.run("formerClubs().length===1&&formerClubs()[0].rep<0"), "partir sous contrat chez un rival du pays doit fâcher les supporters");
  g.run(`p.retired = "Test"; p.moments.push(p.year+" · Remontada historique après un 4-0 à l'aller");`);
  const html = g.run("titleCard()+unesCard()");
  assert.match(html, /Titre de carrière/);
  assert.match(html, /Remontada historique/);
});

test("championnat cohérent : classement final, calendrier et classement provisoire racontent la même saison", () => {
  for (const [seed, country, lvl] of [[71, "ES", 45], [72, "EN", 92], [73, "SN", 70], [74, "FR", 60], [75, "DE", 99]]) {
    const g = createGame({ seed });
    g.run(`newPlayer({name:"Table Test",country:${JSON.stringify(country)},pos:"GB",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.lvl = ${lvl};
      p.goalOpts = p.goalOpts||goalOptions(); setGoal(0); var __mid = raceTable(28); p.evIdx = 3; p.phase = 'match'; p.tmp.match = null; simSeason();`);
    const full = g.run("p.last.full"), cal = g.run("p.last.cal"), me = g.run("p.last.full.find(x=>x.n===p.club.name)"), mid = g.run("__mid");
    assert.strictEqual(full.length, 10);
    full.forEach((x, i) => {
      assert.strictEqual(x.w * 3 + x.d, x.pts, `${x.n} : victoires et nuls ne redonnent pas les points`);
      assert.strictEqual(x.w + x.d + x.l, 36, `${x.n} : pas 36 matchs`);
      assert.ok(x.w >= 0 && x.d >= 0 && x.l >= 1, `${x.n} : bilan impossible ${x.w}-${x.d}-${x.l}`);
      if (i) {
        const a = full[i - 1];
        assert.ok(a.pts > x.pts || (a.pts === x.pts && a.gf - a.ga > x.gf - x.ga), `le ${i}e (${a.pts} pts) doit devancer le ${i + 1}e (${x.pts} pts)`);
      }
    });
    assert.ok(full[0].pts > full[1].pts, "le champion est seul en tête");
    assert.strictEqual(g.run("p.last.rank"), me.pos);
    // le calendrier du bilan reprend la ligne du club
    assert.strictEqual(cal.days.length, 36);
    assert.strictEqual(cal.pts, me.pts);
    assert.strictEqual(cal.days.filter(d => d.r === "w").length, me.w);
    assert.strictEqual(cal.days.filter(d => d.on).length, Math.min(36, g.run("p.last.apps")));
    assert.ok(cal.days.every(d => !(d.g && d.r === "l")), "un clean sheet un soir de défaite");
    // à la 28e journée, personne n'est déjà au-delà de ce que le classement final permet, ni à la traîne de façon absurde
    for (const r of mid) assert.ok(r.pts >= 10 && r.pts <= 72, `${r.n} : ${r.pts} points après 28 journées`);
  }
});

test("match clé : la finale de coupe se mérite, la mi-temps précède la consigne, le bandeau garde la bonne saison", () => {
  const g = createGame({ seed: 81 });
  g.run(`newPlayer({name:"Coupe Test",country:"ES",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`);
  const ch = g.run("CLUBS.filter(c=>c.country==='ES').sort((a,b)=>b.str-a.str).map(c=>cupFinalChance(c))");
  assert.ok(ch[0] >= .25 && ch[9] <= .05, "un grand y va souvent, un petit presque jamais");
  assert.ok(ch.every((x, i) => i === 0 || x <= ch[i - 1]), "les chances baissent avec le rang");
  // le journal du match : la mi-temps s'inscrit avant la consigne
  g.run("p.goalOpts = p.goalOpts||goalOptions(); setGoal(0); p.evIdx = 3; p.phase = 'match'; setupMatch(); const m = p.match; m.step = 1; m.pending = 'x'; matchNext();");
  assert.strictEqual(g.run("p.match.awaitTactic"), true);
  g.run("setTactic('att')");
  const log = g.run("p.match.log.map(String)");
  const iHalf = log.findIndex(l => /Mi-temps/.test(l)), iTac = log.findIndex(l => /Consigne/.test(l));
  assert.ok(iHalf >= 0 && iHalf < iTac, "mi-temps avant la consigne : " + log.join(" | "));
  assert.strictEqual(log.filter(l => /Mi-temps :/.test(l)).length, 1);
  // pendant le bilan de la première saison, le bandeau dit encore « Saison 1 »
  g.run("p.match = null; p.tmp.match = null; simSeason(); p.phase = 'season'; seasonScreen();");
  assert.match(g.run("hud()"), /Saison 1 ·/);
  g.run("toOffseason()");
  if (g.run("!p.retired")) assert.match(g.run("hud()"), /Saison 2 ·/);
});

// joue le centre de formation jusqu'au bout en choisissant au hasard ; renvoie la fin et les écrans vus
function playCentre(seed) {
  const g = createGame({ seed });
  g.run("startCentre(); ui.quick = true;");
  for (let n = 0; n < 200; n++) {
    const k = g.run("(()=>{ const c = p.centre, b = CF_BEATS[c.i]; return b?b.k:'fin'; })()");
    if (k === "fin") break;
    g.run(`(()=>{ const c = p.centre, b = CF_BEATS[c.i];
      if(b.k==="essai") return cfEssai(RI(0,1));
      if(b.k==="nom") return cfName(chance(.5));
      if(b.k==="proche") return cfPickPar(pick(Object.keys(CF_PARENTS)));
      if(b.k==="poste") return cfPickPoste(pick(Object.keys(CF_POSTE)));
      if(b.k==="match"){ const m = c.m; if(m.done) return cfMatchEnd(); if(b.acts[m.a]==="dil") return cfDil(RI(0,1)); return cfPlay(RI(0,1)); }
      return cfChoose(RI(0,b.ch(c).length-1));
    })()`);
  }
  g.run("ui.quick = false; route(); cfFilmSkip();");
  return { g, out: g.run("p.centre.out"), i: g.run("p.centre.i"), n: g.run("CF_BEATS.length") };
}

test("le centre de formation se joue jusqu'au film, sans texte cassé, et ses fins varient", () => {
  const outs = {};
  for (let s = 1; s <= 60; s++) {
    const { g, out, i, n } = playCentre(900 + s);
    assert.ok(out && g.run(`!!CF_ENDS[${JSON.stringify(out)}]`), `graine ${900 + s} : pas de fin (${out})`);
    assert.strictEqual(i, n - 1, `graine ${900 + s} : la partie s'arrête avant la fin`);
    outs[out] = (outs[out] || 0) + 1;
    for (const h of g.renders) {
      const t = h.replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(t, /\b(undefined|NaN|null)\b|\[object|\{(par|Par|pr|Pr|e|appel|moi)\}/, `graine ${900 + s} : ${t.match(/.{0,60}(undefined|NaN|null|\[object|\{\w+\}).{0,40}/)?.[0]}`);
    }
    assert.match(g.lastRender(), /Aujourd'hui/);
    assert.match(g.lastRender(), /Fins découvertes/);
  }
  assert.ok(Object.keys(outs).length >= 5, "au moins cinq fins différentes sur 60 parties : " + JSON.stringify(outs));
  // la reprise d'une partie en cours retombe au même endroit
  const g = createGame({ seed: 3 });
  g.run("startCentre(); ui.quick = true; cfEssai(0); cfChoose(0); cfName(true); cfPickPar('gm');");
  g.run("const k = p.centre.i; p = null; resume(slot); globalThis.__k = k;");
  assert.strictEqual(g.run("p.centre.i"), g.run("__k"));
  assert.match(g.lastRender(), /tu joues où/);
  // la carrière classique n'est pas touchée : l'accueil propose le centre, et une carrière normale démarre comme avant
  g.run("home(); newCareer('2')");
  assert.match(g.lastRender(), /Le jour de l'essai/);
  assert.strictEqual(g.run("slot"), "2");
});

// le centre joué au hasard jusqu'au bout, puis la carrière qui continue (lancement pour le simulateur)
const CENTRE_PUIS_CARRIERE = `startCentre('1'); ui.quick = true;
  for(let n=0;n<200&&CF_BEATS[p.centre.i]&&CF_BEATS[p.centre.i].k!=="fin";n++){ const c = p.centre, b = CF_BEATS[c.i];
    if(b.k==="essai") cfEssai(RI(0,1)); else if(b.k==="nom") cfName(true); else if(b.k==="proche") cfPickPar(pick(Object.keys(CF_PARENTS)));
    else if(b.k==="poste") cfPickPoste(pick(Object.keys(CF_POSTE)));
    else if(b.k==="match"){ if(!c.m) cfMatchStart(b); const m = c.m; if(m.done) cfMatchEnd(); else if(b.acts[m.a]==="dil") cfDil(RI(0,1)); else cfPlay(RI(0,1)); }
    else cfChoose(RI(0,b.ch(c).length-1)); }
  cfToCareer()`;

test("après le centre, la carrière continue avec Sacha en rival, et les gens du centre reviennent", () => {
  const seen = new Set();
  for (let s = 0; s < 16; s++) {
    const r = playCareer(1500 + s, { launch: CENTRE_PUIS_CARRIERE });
    assert.strictEqual(r.issues.length, 0, report(r.issues));
    assert.ok(r.stats && r.stats.seasons >= 1, `graine ${1500 + s} : carrière vide`);
    r.stats.ids.filter(id => /^cf/.test(id)).forEach(id => seen.add(id));
  }
  assert.ok(seen.size >= 4, "au moins quatre retours de personnages différents sur 16 carrières : " + [...seen].join(", "));
  // juste après le centre : même joueur, même âge, Sacha en rival, et la carrière démarre normalement
  const g = createGame({ seed: 77 });
  g.run(CENTRE_PUIS_CARRIERE);
  assert.strictEqual(g.run("p.centre"), undefined);
  assert.strictEqual(g.run("p.rival.name"), "Sacha Lenoir");
  assert.strictEqual(g.run("p.phase"), "goal");
  assert.ok(g.run("p.age>=17&&p.age<=18"));
  assert.ok(g.run("p.name!=='Inconnu'"));
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("centre rejouable : une scène tirée par saison, inédite d'abord, et les anciennes parties se reprennent", () => {
  const g = createGame({ seed: 5 });
  const pools = [];
  for (let k = 0; k < 3; k++) {
    g.run("startCentre('1'); ui.quick = true;");
    const pool = g.run("p.centre.pool");
    assert.strictEqual(pool.length, 3, "une scène par saison");
    pools.push(pool);
    g.run("p.centre.pool.forEach(cfVu)");
  }
  // trois parties de suite : jamais deux fois la même scène tant qu'il en reste d'inédites
  const s1 = pools.map(x => x[0]);
  assert.strictEqual(new Set(s1).size, 3, "saison 1 : " + s1.join(", "));
  // une partie du premier prototype (sans tirage) reprend à la même étape
  g.run(`startCentre('2'); const c = p.centre; delete c.v; delete c.pool; c.i = 12; save(); p = null; resume('2');`);
  assert.strictEqual(g.run("CF_BEATS[p.centre.i].id"), "agent");
  assert.ok(g.run("p.centre.pool.includes('depanne')"));
  assert.doesNotMatch(g.lastRender(), /undefined|NaN/);
});

test("à la retraite, le film de la carrière passe avant le bilan, avec les gens du centre", () => {
  const g = createGame({ seed: 88 });
  g.run(CENTRE_PUIS_CARRIERE);
  g.run(`p.seasons = [{y:"2028-29",age:18,club:p.club.name,cc:"FR",apps:30,goals:9,assists:3,clean:0,rating:"7.00",rank:3,lvl:70,tr:1}];
    p.moments.push("2031 · Ballon d'Étoile !"); p.retired = "test"; p.after = {k:"calme",n:"Profiter",t:"…"}; ui.quick = false; route();`);
  // d'abord l'épilogue : un dimanche de pluie, un nom dans le carnet
  assert.match(g.lastRender(), /Quarante gamins, trois places/);
  g.run("for(let n=0;n<4;n++) cfEpiChoose(0)");
  assert.strictEqual(g.run("p.cf.epi.done"), true);
  const film = g.lastRender();
  assert.match(film, /Le film de ta carrière/);
  assert.match(film, /Sacha/);
  assert.doesNotMatch(film.replace(/<[^>]+>/g, " "), /undefined|NaN|\{(par|Par|e|pr)\}/);
  // la fin du film ouvre le bilan, et le bilan propose de le revoir
  g.run("filmEnd()");
  assert.match(g.lastRender(), /Bilan de carrière/);
  assert.match(g.lastRender(), /Revoir le film de ta carrière/);
  assert.strictEqual(g.run("p.filmSeen"), true);
});

test("chapitres : la percée et le sommet ont un verdict, la dernière danse amène son offre, le bilan les raconte", () => {
  const g = createGame({ seed: 91 });
  g.run(`newPlayer({name:"Chap Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    p.goalOpts = goalOptions(); goalScreen();`);
  assert.match(g.lastRender(), /Chapitre 1 · La percée/);
  // 23 ans : sans saison pleine, la percée est manquée ; avec, elle est réussie
  g.run(`p.age = 23; p.seasons = [{y:"2030-31",age:21,club:p.club.name,cc:"FR",apps:12,goals:2,assists:1,clean:0,rating:"6.40",rank:5,lvl:70,tr:0}]; globalThis.__t = chapterCheck();`);
  assert.strictEqual(g.run("p.acts.percee"), "ko");
  assert.match(g.run("__t"), /manqué/);
  g.run(`p.acts = {}; p.club = {...CLUBS.find(c=>c.name==="Olympique Valmont")}; p.seasons[0] = {...p.seasons[0],club:"Olympique Valmont",apps:33,rating:"7.10"}; chapterCheck();`);
  assert.strictEqual(g.run("p.acts.percee"), "ok");
  // 30 ans : une Coupe des Champions à 27 ans valide le sommet
  g.run(`p.age = 30; p.trophies = [{t:"Coupe des Champions",y:p.year-3}]; chapterCheck();`);
  assert.strictEqual(g.run("p.acts.sommet"), "ok");
  assert.ok(g.run("p.moments.some(m=>/Au sommet : Coupe des Champions/.test(m))"));
  // la dernière danse « revenir aux racines » fait venir une offre du premier club
  g.run(`p.clubsHist = ["Stade Saint-Aubrac","Olympique Valmont"]; p.flags.danseRacines = true; globalThis.__o = []; chapterOffers(__o);`);
  assert.strictEqual(g.run("p.flags.danse"), "racines");
  assert.strictEqual(g.run("__o[0]&&__o[0].club.name"), "Stade Saint-Aubrac");
  const card = g.run("chaptersCard()");
  assert.match(card, /Tes chapitres/);
  assert.doesNotMatch(card, /undefined|NaN/);
});

test("rythme : la saison décisive d'un chapitre a un moment de plus, et chaque conseil ne s'affiche qu'une fois", () => {
  const g = createGame({ seed: 93 });
  g.run(`newPlayer({name:"Rythme Test",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    p.age = 22; p.seasons = [{y:"2031-32",age:21,club:p.club.name,cc:"FR",apps:10,goals:1,assists:1,clean:0,rating:"6.20",rank:6,lvl:60,tr:0}]; startSeason();`);
  assert.strictEqual(g.run("p.evCount"), 4);
  assert.match(g.run("seasonSteps()"), /Moment 4/);
  assert.match(g.run("chapterLine()"), /Dernière chance/);
  g.run("p.age = 25; startSeason();");
  assert.strictEqual(g.run("p.evCount"), g.run("p.calm") ? 2 : 3);
  // un conseil vu ne revient pas, même sans avoir cliqué sur « Compris »
  g.run("tipsSeen = {}");
  assert.match(g.run("tip('goal')"), /objectif personnel/);
  assert.strictEqual(g.run("tip('goal')"), "");
});

test("vestiaire vivant : les coéquipiers durent, se souviennent, partent et reviennent en face ; le dirigeant se souvient", () => {
  const g = createGame({ seed: 97 });
  g.run(`newPlayer({name:"Vestiaire Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.centre = null; p.age = 21;`);
  const roles = JSON.parse(g.run("JSON.stringify(crew().map(x=>x.role))"));
  assert.deepStrictEqual(roles, ["capitaine", "pote", "mentor"]);
  // un choix laisse une trace chez le coéquipier, et le texte qui suit s'en souvient
  g.run(`applyFx({crew:{role:"capitaine",aff:10,mem:{repas:"oui"}}})`);
  assert.strictEqual(g.run("crewGet('capitaine').mem.repas"), "oui");
  g.run("crewGet('capitaine').age = 33; p.age = 23;");
  assert.strictEqual(g.run("EVENTS.find(e=>e.id==='eqBrassard').cond()"), true);
  assert.match(g.run("EVENTS.find(e=>e.id==='eqBrassard').txt()"), /dîner/);
  // le texte se relit sans planter une fois le brassard pris (le capitaine devient le vétéran)
  g.run("applyFx({flag:'cap',crew:{role:'capitaine',aff:8,mem:{adieu:'brassard'}}})");
  assert.ok(g.run("EVENTS.find(e=>e.id==='eqBrassard').txt()").length > 20);
  // en changeant de club, le groupe reste là-bas ; un ancien coéquipier en face est annoncé et a son dialogue
  const old = g.run("p.club.name");
  g.run(`p.club = {...CLUBS.find(c=>c.country===p.club.country&&c.name!==p.club.name)}; p.rel = newRel(); crew();`);
  assert.ok(JSON.parse(g.run("JSON.stringify(p.crew.gone.map(x=>x.club))")).every(c => c === old));
  g.run(`p.phase = "match"; setupMatch(); p.match.opp = {...CLUBS.find(c=>c.name===${JSON.stringify(old)})}; p.match.log = []; crewMatchSetup(p.match);`);
  assert.ok(g.run("!!p.match.exMate"));
  assert.strictEqual(g.run("pickTalk(p.match)"), "c_exmate");
  // retour dans l'ancien club (fin de prêt) : ceux qui y sont restés sont là, et la scène des retrouvailles les nomme
  const capName = g.run("p.crew.gone.find(x=>x.role==='mentor'||x.role==='capitaine').n");
  g.run(`p.match = null; p.club = {...CLUBS.find(c=>c.name===${JSON.stringify(old)})}; crew();`);
  assert.ok(JSON.parse(g.run("JSON.stringify(crew().map(x=>x.n))")).includes(capName));
  assert.strictEqual(g.run("EVENTS.find(e=>e.id==='eqRetrouvailles').cond()"), true);
  assert.match(g.run("EVENTS.find(e=>e.id==='eqRetrouvailles').txt()"), new RegExp(capName));
  g.run("applyFx({moral:5,crewBack:6})");
  assert.strictEqual(g.run("EVENTS.find(e=>e.id==='eqRetrouvailles').cond()"), false);
  // le film de carrière garde l'homme du vestiaire
  assert.match(g.run("crewFilmFrame()||''"), /Le vestiaire/);
  // le dirigeant : un refus est retenu, et il le rappelle à la négociation suivante
  g.run(`bossRemember("refused","Olympique Valmont","Stade X"); p.year += 2;`);
  assert.match(g.run(`bossLine("Olympique Valmont","open")`), /préféré Stade X/);
  assert.match(g.run(`bossSay("Olympique Valmont","sign")`), /cf-say/);
  // la panoplie : sans succès, seul l'équipement de base est porté
  assert.strictEqual(g.run("gear().boots.id"), "noir");
});

test("rythme de carrière : grandes saisons et saisons de transition, qui passent vite et se jouent en détail sur demande", () => {
  const g = createGame({ seed: 101 });
  g.run(`newPlayer({name:"Rythme Bis",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.centre = null; p.age = 25;
    p.seasons = [{y:"2030-31",age:24,club:p.club.name,cc:"FR",apps:30,goals:4,assists:6,clean:0,rating:"6.90",rank:8,lvl:70,tr:0}];
    p.rival = null; p.caps = 0; p.bigRun = 1; p.calmRun = 0; startSeason();`);
  // rien de décisif : saison de transition, deux moments, pas de match de championnat
  assert.strictEqual(g.run("p.calm"), true);
  assert.strictEqual(g.run("p.evCount"), 2);
  g.run("goalScreen()"); assert.match(g.lastRender(), /Saison de transition/);
  // elle va jusqu'au bilan sans jouer le match clé à l'écran
  g.run("setGoal(0); choose(0); if(p.phase==='hiver'){ p.winter=null; p.phase='event'; } if(p.phase==='event') choose(0);");
  // un match à enjeu (course au titre, finale) reste joué en détail même dans une saison calme : on le simule ici
  if (g.run("p.phase") === "match") { assert.strictEqual(g.run("bigMatch(p.match)"), true); g.run("calmMatch()"); }
  assert.strictEqual(g.run("p.phase"), "season");
  assert.strictEqual(g.run("!!p.last.calm"), true);
  // après un match joué, le récit « ta saison en 5 cartes » peut s'ouvrir par-dessus le bilan : on lit les deux derniers rendus
  g.run("seasonScreen()"); assert.match(g.renders.slice(-2).join(""), /Saison de transition/);
  // trois saisons de transition d'affilée n'existent pas
  g.run("p.calmRun = 2; p.seasons.push({...p.seasons[0],club:p.club.name}); startSeason();");
  assert.strictEqual(g.run("p.calm"), false);
  // on peut toujours vivre une saison de transition en détail
  g.run("p.calmRun = 0; p.bigRun = 1; startSeason();");
  if (g.run("p.calm")) { g.run("playFullSeason()"); assert.strictEqual(g.run("p.evCount"), 3); assert.strictEqual(g.run("p.calm"), false); }
  // un nouveau club fait toujours une grande saison, avec ses intrigues
  g.run(`p.club = {...CLUBS.find(c=>c.country===p.club.country&&c.name!==p.club.name)}; p.bigRun = 5; startSeason();`);
  assert.strictEqual(g.run("p.calm"), false);
  assert.match(g.run("paceCard()"), /Grande saison/);
});

test("après le centre : les deux premières saisons pro ont leurs scènes écrites, quelle que soit la fin", () => {
  for (const out of ["signe", "valmont", "bas", "double", "exil", "renvoye", "prix"]) {
    const g = createGame({ seed: 31 });
    g.run(`startCentre("1"); ui.quick = true; p.name = "Léo Fil"; const c = p.centre; c.out = "${out}"; c.mem = {nino:"mot",appel:"promesse"}; c.sacha = 1; c.par = "gm"; c.i = CF_BEATS.length; cfToCareer();`);
    const seen = [];
    for (let s = 0; s < 3; s++) {
      g.run(`if(p.phase==="goal"){ p.goalOpts = goalOptions(); setGoal(0); }`);
      for (let k = 0; k < 8 && g.run("p.phase") === "event"; k++) {
        // un choix avec mini-jeu attend une promesse, que cette boucle synchrone ne peut pas attendre : on prend un choix sans
        seen.push(g.run(`(()=>{ if(!p.curEv){ const e = drawEvent(); p.curEv = e.id; ui.seenThisSeason = (ui.seenThisSeason||[]).concat(e.id); } const e = EVENTS.find(x=>x.id===p.curEv), t = evText(e)+e.ch.map(c=>c.t+(c.why||"")).join(); if(/undefined|NaN|\{par\}|\{mpar\}/.test(t)) throw new Error("texte cassé "+e.id+" : "+t.slice(0,200)); choose(Math.max(0,e.ch.findIndex(c=>!c.mini&&(!c.cond||c.cond())))); return e.id; })()`));
        g.run(`if(p.phase==="hiver"){ p.winter=null; p.phase="event"; } if(p.phase==="ordinaire") p.phase="event";`);
      }
      g.run(`(()=>{ let n=0; while(p.phase!=="goal"&&!p.retired&&n++<50){ if(p.phase==="match") calmMatch(); else if(p.phase==="season") toOffseason(); else if(p.phase==="offseason"||p.phase==="summer") stay(); else if(p.phase==="ordinaire") p.phase="event"; else if(p.phase==="tirage") tirageDone(); else if(p.phase==="event"){ if(!p.curEv){ p.curEv = drawEvent().id; } choose(0); } else break; } })()`);
    }
    for (const id of ["cfCasier", "cfNinoLettre", "cfVasseurAppel"]) assert.ok(seen.includes(id), `${out} : ${id} absent (${seen.join(" ")})`);
    assert.ok(seen.indexOf("cfCasier") < seen.indexOf("cfNinoLettre"), `${out} : ordre du fil`);
  }
});

// un joueur sorti du centre, à la saison pro voulue, avec les souvenirs voulus
const apresCentre = (mem, { pos = "ATT", sacha = 0, out = "signe", saison = 0, used = {}, seed = 41 } = {}) => {
  const g = createGame({ seed });
  g.run(`startCentre("1"); ui.quick = true; p.name = "Léo Suite"; p.pos = "${pos}"; { const c = p.centre; c.out = "${out}"; c.mem = ${JSON.stringify(mem)}; c.sacha = ${sacha}; c.par = "gm"; c.i = CF_BEATS.length; } cfToCareer();
    for(let i=0;i<${saison};i++) p.seasons.push({y:(2028+i)+"-"+(29+i),age:18+i,club:p.club.name,cc:"FR",apps:30,goals:5,assists:3,clean:0,rating:"7.00",rank:3,lvl:70,tr:0});
    p.age = 18+${saison}; p.phase = "event"; p.evCount = 3; p.seeds = []; p.used = ${JSON.stringify(used)}; ui.seenThisSeason = [];`);
  return g;
};

test("la suite du centre : Sacha revient entre les saisons 4 et 8, et le penalty rejoué dépend de celui de dix-huit ans", () => {
  const vues = (mem, o) => {
    const g = apresCentre(mem, { ...o, saison: 3 }), ids = [];
    for (let s = 3; s <= 8; s++) {
      g.run("p.evIdx = 0; ui.seenThisSeason = [];");
      for (let k = 0; k < 2; k++) {
        const id = g.run(`p.evIdx = ${k}; (()=>{ const e = cfArcNext(); if(!e) return ""; const vis = e.ch.filter(c=>!c.cond||c.cond()); if(vis.length<2) throw new Error("choix manquants : "+e.id);
          const t = evText(e)+vis.map(c=>c.t+(c.why||"")+(c.risk?c.risk.good.txt+c.risk.bad.txt:"")).join(); if(/undefined|NaN|\\{\\w+\\}/.test(t)) throw new Error("texte cassé "+e.id+" : "+t);
          ui.seenThisSeason.push(e.id); p.curEv = e.id; ui.quick = true; const i = e.ch.indexOf(vis[0]); applyFx(e.ch[i].risk?e.ch[i].risk.good:e.ch[i].fx); p.used[e.id] = 1; return e.id; })()`);
        if (id) ids.push(id);
      }
      g.run("p.seasons.push({...p.seasons.at(-1)}); p.age++;");
    }
    return ids;
  };
  const tout = { dil: "sacha", nino: "mot", ferri: "cafe", genou: "cache", offre: "refuse", reseaux: "rit", casier: "garde", nuit: "porte", couvre: "ment" };
  for (const pos of ["ATT", "GB"]) {
    const ids = vues(tout, { pos });
    for (const id of ["cfSachaMer", "cfSachaTemoin", "cfVasseurPart", "cfSachaPenalty", "cfGenou", "cfValmontRappel", "cfVideo", "cfPorte", "cfFerriCafe", "cfNinoPro"]) assert.ok(ids.includes(id), `${pos} : ${id} absent (${ids.join(" ")})`);
    assert.ok(ids.indexOf("cfVasseurPart") < ids.indexOf("cfSachaPenalty"));
  }
  // sans les souvenirs correspondants, ces suites n'arrivent pas
  assert.ok(!vues({}, { out: "valmont" }).some(id => ["cfGenou", "cfValmontRappel", "cfVideo", "cfPorte"].includes(id)));
  // le ballon laissé à dix-huit ans revient ; gardé, il ne revient pas, sauf si l'amitié a tout rattrapé
  const choix = (mem, sacha, pos) => apresCentre(mem, { sacha, pos, saison: 7, used: { cfVasseurPart: 1 } })
    .run("(()=>{ const e = cfArcNext(); return e.id+' : '+e.ch.filter(c=>c.cond()).map(c=>c.t).join(' | '); })()");
  assert.match(choix({ dil: "sacha" }, 0, "ATT"), /cfSachaPenalty.*Prendre le ballon/);
  assert.match(choix({ dil: "sacha" }, 0, "GB"), /prendre sa place dans les buts/);
  assert.match(choix({ dil: "moi" }, 0, "ATT"), /Lui souffler/);
  assert.match(choix({ dil: "moi" }, 3, "ATT"), /Prendre le ballon/);
});

test("Valmont tient parole : dire oui au rappel amène l'offre l'été suivant, une seule fois", () => {
  const g = apresCentre({ offre: "vasseur" }, { saison: 4 });
  g.run(`p.flags.cfValmont = true; globalThis.__o = []; cfOffers(__o); cfOffers(__o);`);
  assert.strictEqual(g.run("__o.length"), 1);
  assert.strictEqual(g.run("__o[0].club.name"), "Olympique Valmont");
});

test("le carnet de Vasseur parle du penalty de l'essai, pas de celui du match du contrat", () => {
  const ligne = (essai, penOk) => apresCentre({ essai, penOk }).run(`CF_EVENTS.find(e=>e.id==="cfCarnet").ch[0].why`);
  assert.match(ligne("but", false), /Il a pris le ballon sans demander/);
  assert.match(ligne("rate", true), /Il a raté/);
  assert.match(ligne("laisse", true), /Il a laissé le ballon à un autre/);
});

test("l'épilogue suit toutes les vies d'après, survit à une reprise et ne se joue qu'une fois", () => {
  for (const [mem, used, sacha] of [[{ essai: "rate", carnet: "lu", nino: "mot" }, { cfCarnet: 1, cfParapluie: 1 }, 2], [{ essai: "laisse" }, {}, 0], [{ essai: "but", carnet: "donne", nino: "oubli" }, { cfCarnet: 1 }, -2]]) {
    for (let kid = 0; kid < 3; kid++) {
      const g = apresCentre(mem, { saison: 5, used, sacha });
      g.run(`ui.quick = false; p.retired = "test"; chooseAfter("calme");`);
      assert.match(g.lastRender(), /Quarante gamins, trois places/);
      g.run(`cfEpiChoose(1); cfEpiChoose(${kid}); globalThis.__n = p.cf.epi.nom; p = null; resume(slot);`);
      assert.strictEqual(g.run("p.cf.epi.nom"), g.run("__n"));
      assert.match(g.lastRender(), /Ton nom/);
      g.run("cfEpiChoose(2); cfEpiChoose(0);");
      assert.match(g.lastRender(), /Le film de ta carrière/);
      g.run("filmEnd()");
      assert.match(g.lastRender(), /Bilan de carrière/);
      assert.ok(g.run("p.moments.some(m=>/un nom de plus dans le carnet/.test(m))"));
      for (const h of g.renders) assert.doesNotMatch(h.replace(/<[^>]+>/g, " "), /undefined|NaN|\{\w+\}/);
    }
  }
  // une carrière sans le centre va droit au bilan
  const g = createGame({ seed: 8 });
  g.run(`newPlayer({name:"Sans Centre",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.retired = "test"; chooseAfter("calme");`);
  assert.match(g.lastRender(), /Bilan de carrière/);
});

test("bilan de saison et été en onglets : rien ne se perd, l'été rappelle ce qui reste à choisir et garde l'onglet ouvert", () => {
  const g = createGame({ seed: 62 });
  g.run(`newPlayer({name:"Onglet Test",country:"ES",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});
    p.club = {...CLUBS.find(c=>c.name==="Real Castelar")}; p.lvl = 80; p.contract = 3; ui.quick = true; startSeason(); if(p.phase==="tirage") tirageDone(); setGoal(0);
    p.phase = "season"; p.tmp.match = null; p.match = null; simSeason(); p.last.storySeen = p.last.ballonSeen = true; seasonScreen();`);
  const s = g.lastRender();
  const ouverts = h => [...h.matchAll(/id="pane-\w+-(\w+)"[^>]*?( hidden)?>/g)].filter(m => !m[2]).map(m => m[1]);
  assert.deepStrictEqual(ouverts(s), ["resume"]);
  for (const t of [/id="pane-season-classement"/, /id="pane-season-matchs"/, /id="pane-season-monde"/, /Objectif du club/, /Meilleurs buteurs/, /Passer à l'intersaison/]) assert.match(s, t);
  g.run(`toOffseason(); p.urgent = null; p.retired = null; p.contract = 2; p.tp = 9; p.summer = null; offseasonScreen();`);
  const ete = g.lastRender();
  assert.deepStrictEqual(ouverts(ete), ["contrat"]);
  assert.match(ete, /À choisir avant de signer ou de rester/);
  // un choix d'été fait dans son onglet : l'onglet reste ouvert et le rappel ne parle plus que du talent
  g.run(`tabGo("summer","ete"); summerChoose("repos");`);
  assert.deepStrictEqual(ouverts(g.lastRender()), ["ete"]);
  assert.match(g.lastRender(), /class="todo".*Un talent/); assert.doesNotMatch(g.lastRender(), /class="todo"[^\n]*Ton été/);
  // plus rien à choisir : plus de rappel ; l'été suivant repart sur le contrat
  g.run("p.tp = 0; offseasonScreen();"); assert.doesNotMatch(g.lastRender(), /class="todo"/);
  g.run("p.year++; offseasonScreen();"); assert.deepStrictEqual(ouverts(g.lastRender()), ["contrat"]);
});

test("un mini-jeu interrompu par un rechargement compte comme manqué, au même endroit seulement", () => {
  const g = createGame({ seed: 5 });
  g.run(`newPlayer({name:"Verrou Test",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.phase = "event"; p.evIdx = 1; p.curEv = "coach"; miniLockStart("shoot");`);
  assert.strictEqual(g.run("miniInterrupted('shoot')"), true);
  assert.strictEqual(g.run("!!p.miniLock"), false);
  // ailleurs dans la saison, la note ne pénalise pas un autre mini-jeu
  g.run(`miniLockStart("shoot"); p.evIdx = 2;`);
  assert.strictEqual(g.run("miniInterrupted('shoot')"), false);
});

test("les 5 du jour : même programme pour tous, un seul essai, série de jours et succès", () => {
  const a = createGame({ seed: 1 }), b = createGame({ seed: 99 });
  const plan = g => g.run(`JSON.stringify(["2026-12-22","2026-12-23","2027-03-01"].map(d=>{ const P = cinqPlan(d); return [P.kinds,P.us.name,P.them.name,P.weather]; }))`);
  assert.strictEqual(plan(a), plan(b), "le tirage ne dépend que de la date");
  // sur un an : que des mini-jeux connus, jamais un club contre lui-même, et tous les gestes sortent
  const year = JSON.parse(a.run(`JSON.stringify(Array.from({length:365},(_,i)=>{ const P = cinqPlan(new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10)); return {k:P.kinds,same:P.us.name===P.them.name}; }))`));
  const known = new Set(a.run("Object.keys(MINIS)"));
  assert.ok(year.every(x => x.k.length === 5 && x.k.every(k => known.has(k)) && !x.same));
  assert.strictEqual(new Set(year.flatMap(x => x.k)).size, known.size - 1, "tous les gestes sauf la séance de tirs au but");
  assert.ok(new Set(year.map(x => x.k.join())).size > 40, "les programmes varient");
  // sept jours de suite, dont un sans-faute ; un sixième geste le même jour est ignoré
  a.run(`for(let j=1;j<=7;j++) for(let i=0;i<6;i++) cinqRecord("2027-01-0"+j, j===3||i<2);`);
  const s = JSON.parse(a.run("JSON.stringify(cinqLoad())"));
  assert.deepStrictEqual([s.streak, s.best, s.n, s.perfect], [7, 7, 7, 1]);
  assert.deepStrictEqual(s.dist, [0, 0, 6, 0, 0, 1]);
  assert.ok(a.run("loadHof().ach.cinq&&loadHof().ach.serie7"));
  // un jour manqué : la série repart de un, la meilleure reste
  a.run(`for(let i=0;i<5;i++) cinqRecord("2027-01-09",true);`);
  assert.deepStrictEqual(JSON.parse(a.run("JSON.stringify([cinqLoad().streak,cinqLoad().best,cinqStreak(cinqLoad(),'2027-01-12')])")), [1, 7, 0]);
  // écrans et texte à partager
  a.run(`for(let i=0;i<5;i++) cinqRecord(today(),i!==2); cinqScreen();`);
  assert.match(a.lastRender(), /Homme du match/);
  assert.match(a.run("cinqText(today())"), /🟩🟩🟥🟩🟩 4\/5/);
  a.run("home()");
  assert.match(a.lastRender(), /cinq-card done/);
});

test("un geste des 5 du jour quitté en route compte comme manqué", async () => {
  const g = createGame({ seed: 3 });
  g.run(`{ const s = cinqLoad(); s.days[today()] = {r:[true],lock:1}; cinqSave(s); }`);
  await g.run("cinqPlay(today())");
  assert.deepStrictEqual(JSON.parse(g.run("JSON.stringify(cinqLoad().days[today()])")), { r: [true, false] });
  assert.match(g.lastRender(), /quittée pendant le geste/);
});

test("l'action jouée en direct récompense le bon geste : sans rien faire on perd, en jouant bien on marque souvent", () => {
  const g = createGame({ seed: 5 });
  const rate = (kind, good) => g.run(`(()=>{
    let ok = 0; const N = 300;
    for(let i=0;i<N;i++){
      const w = World.create({kind:"${kind}",skill:.55,pressure:.15}); let dodge = null, shot = null;
      while(!w.res&&w.t<20){
        for(const e of w.events.splice(0)){
          if(e.n==="annonce"&&${good}) dodge = {t:w.t+w.tell-.02,d:-w.defs[e.i].lean};
          if(e.n==="tire"&&"${kind}"==="dribble"||e.n==="efface"&&"${kind}"==="frappe") shot = w.t+.3;
        }
        if(dodge&&w.t>=dodge.t){ World.crochet(w,dodge.d); dodge = null; }
        if(shot&&w.t>=shot&&!w.shot) World.shoot(w,(w.me.x>0?-1:1)*2.8,1);
        World.step(w,1/60);
      }
      if(!w.res) throw new Error("action sans fin : "+w.phase);
      if([w.me.x,w.ball.x,w.ball.y,w.ball.z].some(v=>!Number.isFinite(v))) throw new Error("position invalide");
      if(w.res.success) ok++;
    }
    return ok/N; })()`);
  for (const k of ["dribble", "frappe"]) {
    assert.strictEqual(rate(k, false), 0, `${k} : gagné sans rien faire`);
    const r = rate(k, true);
    assert.ok(r > .5, `${k} bien joué : ${r}`);
  }
});

test("le concurrent : il arrive, la place se gagne ou se perd, le banc suit, et il ne disparaît pas de l'histoire", () => {
  const g = createGame({ seed: 131 });
  g.run(`newPlayer({name:"Place Test",country:"FR",pos:"MIL",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.centre = null; p.age = 24; ui.quick = false;
    p.seasons = [{y:"2030-31",age:23,club:p.club.name,cc:"FR",apps:30,goals:4,assists:6,clean:0,rating:"6.90",rank:8,lvl:70,tr:0}];`);
  // chaque caractère, chaque situation : aucune scène ne plante, tous les choix se jouent, le texte se relit après
  for (const kind of ["bosseur", "fier", "blagueur", "muet", "releve"]) for (const pos of ["MIL", "GB"]) for (const aff of [-30, 0, 30]) {
    g.run(`p.pos = "${pos}"; concNew("${kind}",${aff === 0}); p.conc.aff = ${aff}; p.conc.adv = 40; p.conc.seasons = 2;`);
    const bad = g.run(`CONC_SCENES.filter(s=>s.when(p.conc)).flatMap(s=>{ p.curEv = s.id; eventScreen();
      return s.ch.flatMap(c=>{ if(c.cond&&!c.cond()) return []; const out = []; for(const r of c.risk?[c.risk.good,c.risk.bad]:[c.fx]) applyFx(r); out.push(c.why||c.risk.good.txt+c.risk.bad.txt, typeof c.t==="string"?c.t:c.t(), evText(s)); p.conc.aff = ${aff}; return out; }); }).filter(t=>!t||/undefined|NaN|\\[object/.test(t))`);
    assert.strictEqual(bad.length, 0, kind + pos + aff);
  }
  assert.doesNotMatch(g.renders.join("").replace(/<[^>]+>/g, " "), /undefined|NaN/);
  // première scène de la saison : son arrivée ; l'écran montre où en est la bataille
  g.run(`p.pos = "MIL"; p.phase = "event"; p.evIdx = 0; p.evCount = 3; p.curEv = null; ui.seenThisSeason = []; concNew("fier"); eventScreen();`);
  assert.strictEqual(g.run("p.curEv"), "concArrivee");
  const a0 = g.run("p.conc.adv");
  g.run("choose(1)");
  // le choix rapporte 7 points ; à l'écran suivant, l'autre a travaillé aussi
  assert.ok(g.run("p.conc.adv") > a0 && g.run("p.conc.adv") <= a0 + 7);
  g.run("p.phase = 'event'; p.match = null; p.urgent = null; eventScreen()");
  assert.match(g.lastRender(), /conc-bar/);
  // il a pris l'avantage : tu commences le match clé sur le banc ; tu l'as repris : c'est lui
  g.run(`p.lvl = p.club.str; p.conc.adv = 20; setupMatch();`);
  if (g.run("p.match.type") !== "monde") { assert.strictEqual(g.run("p.match.step"), 2); assert.match(g.run("p.match.log.join(' ')"), /c'est écrit/); }
  g.run(`p.conc.adv = 80; setupMatch();`);
  assert.strictEqual(g.run("p.match.step"), 0);
  // la place pèse sur le temps de jeu, et le bilan rend un verdict
  assert.ok(g.run("concPlay()") > 0);
  for (const [adv, res] of [[85, "toi"], [15, "lui"]]) {
    g.run(`concNew("muet"); p.conc.adv = ${adv}; globalThis.__v = concVerdict({rating:"6.70",apps:${res === "toi" ? 30 : 12},starts:10});`);
    assert.strictEqual(g.run("__v.res"), res);
    assert.doesNotMatch(g.run("concSeasonCard({conc:__v,apps:20})"), /undefined|NaN/);
  }
  // en changeant de club, il reste là-bas et peut se retrouver en face
  g.run(`p.concGone = []; concNew("blagueur"); p.conc.seen = {concArrivee:1}; globalThis.__n = p.conc.n; globalThis.__old = p.club; p.club = {...CLUBS.find(c=>c.country===p.club.country&&c.name!==p.club.name)}; p.year++; concYear();`);
  assert.strictEqual(g.run("p.concGone[0].n"), g.run("__n"));
  g.run(`globalThis.__m = {type:"derby",opp:__old,log:[],mins:[1],step:0}; concMatchSetup(__m);`);
  assert.match(g.run("__m.log.join(' ')"), /En face, à ton poste/);
  assert.match(g.run("concFilmFrame()"), /La place/);
  // passé trente-deux ans, c'est un gamin du centre, une seule fois
  g.run("p.conc = null; p.age = 32; concYear();");
  assert.strictEqual(g.run("p.conc.kind"), "releve");
  assert.ok(g.run("p.conc.age") <= 19);
  // rien de tout ça dans le défi du jour
  g.run("p.daily = '2026-01-01'; p.conc = null; p.concReleve = 0; concYear();");
  assert.strictEqual(g.run("p.conc"), null);
});

test("le match d'adieu : pour chaque poste et chaque fin, il se joue une fois, survit à une reprise, et peut se refuser", () => {
  const fins = ["Retraite choisie", "Plus aucun club ne s'est manifesté", "Retraite à 41 ans : le corps a dit stop", "Fin de l'aventure au Stade Test : le club ne te prolonge pas"];
  const prep = (g, pos, fin, centre) => g.run((centre ? CENTRE_PUIS_CARRIERE : `newPlayer({name:"Adieu Test",country:"FR",pos:"${pos}",trait:"tech",origin:"quartier",ent:"ami",life:"pro"});`) + `
    p.centre = null; p.pos = "${pos}"; p.age = 36; ui.quick = false; minisMode = "aucun";
    p.seasons = Array.from({length:12},(_,i)=>({y:(2030+i)+"-31",age:24+i,club:p.club.name,cc:"FR",apps:30,goals:4,assists:6,clean:0,rating:"6.90",rank:8,lvl:70,tr:0}));
    crew(); p.crew.list.forEach(x=>x.aff = 20); concNew("releve"); p.conc.seen = {concReleve:1}; p.retired = ${JSON.stringify(fin)};`);
  let seed = 140;
  for (const pos of ["GB", "DEF", "MIL", "ATT"]) for (let k = 0; k < 4; k++) {
    const g = createGame({ seed: seed++ });
    prep(g, pos, fins[k], k % 2 === 0);
    g.run("route()");
    assert.match(g.lastRender(), /Ton dernier match/);
    g.run("adieuNext(ADIEU_STEPS[0].ch[0],true)");
    // une reprise en plein match revient au même endroit
    g.run("adieuNext(ADIEU_STEPS[1].ch[2],true); save(); p = null; resume(slot);");
    assert.strictEqual(g.run("p.adieu.i"), 2);
    for (let n = 0; n < 12 && !g.run("p.adieu.done"); n++) g.run(`(()=>{ const S = ADIEU_STEPS[p.adieu.i], c = S.ch[${k}%S.ch.length]; adieuNext(c,${(k + n) % 2 === 0}); })()`);
    assert.strictEqual(g.run("p.adieu.done"), true);
    assert.match(g.lastRender(), /Et maintenant/);
    assert.ok(g.run("p.moments.some(m=>/Match d'adieu/.test(m))"));
    assert.match(g.run("adieuFilmFrame()"), /Le dernier ballon/);
    for (const h of g.renders) assert.doesNotMatch(h.replace(/<[^>]+>/g, " "), /undefined|NaN|\[object|\{\w+\}/);
    assert.strictEqual(g.run("adieuDue()"), false);
  }
  // le refuser mène droit à la suite ; un genou brisé, une carrière courte ou un défi du jour n'y ont pas droit
  const g = createGame({ seed: 199 });
  prep(g, "ATT", fins[0], false);
  g.run("route(); adieuNext(ADIEU_STEPS[0].ch[1],true);");
  assert.match(g.lastRender(), /Et maintenant/);
  assert.strictEqual(g.run("adieuFilmFrame()"), null);
  for (const [set, ok] of [["", true], ["p.retired = 'Blessure au genou';", false], ["p.age = 24;", false], ["p.daily = '2026-01-01';", false]]) {
    prep(g, "ATT", fins[0], false); g.run(`p.adieu = null; p.endLogged = false; ${set}`);
    assert.strictEqual(g.run("adieuDue()"), ok, set);
  }
});

// la relève : la carrière du gamin dont le nom est écrit dans le carnet, avec l'ancien joueur dans la tribune
test("la relève : le gamin du carnet, ton ancien joueur au bord du terrain", () => {
  const vus = { sept: "but", quatorze: "rate", vingtdeux: "laisse" };
  for(const [i, kid] of Object.keys(vus).entries()){
    const g = apresCentre({ essai: "rate", nuit: "porte", genou: "cache", poste: "oui", offre: "refuse", nino: "mot" }, { sacha: [2, 0, -2][i], seed: 60 + i });
    g.run(`p.name = "Hugo Aubert"; p.retired = "x"; p.after = {id:"calme",n:"x",t:"x"};`);
    assert.strictEqual(g.run("relBtn()"), "", "pas de relève avant l'épilogue");
    g.run(`p.cf.epi = {i:3,nom:"Malik Sow",kid:"${kid}",mot:"Bon.",vu:"gens",done:true}; globalThis.__an = p.year+10; endScreen();`);
    assert.ok(g.lastRender().includes("startReleve()"), "le bouton est au bilan");
    g.run("startReleve(); ui.quick = true;");
    assert.strictEqual(g.run("p.name+p.age+p.year"), "Malik Sow16" + g.run("__an"));
    assert.ok(g.lastRender().includes("Hugo Aubert") && !g.lastRender().includes("Créer mon joueur"));
    g.run("relTire(); p = null; resume(slot); ui.quick = true;"); // on peut quitter au milieu de l'essai
    g.run("relEssaiChoose(0)");
    assert.strictEqual(g.run("p.centre.mem.essai"), vus[kid], "l'essai est celui de l'épilogue");
    assert.strictEqual(g.run("CF_BEATS[p.centre.i].id"), "nom");
    g.run("relNom(); cfPickPar('mere'); cfPickPoste('ATT');");
    assert.strictEqual(g.run("CF_BEATS[p.centre.i].id"), "nino");
    // chaque ligne ajoutée au centre s'affiche sans trou
    for(const id of ["s1", "genou", "v1", "offre", "v2", "v3"]){ const t = g.run(`relPlus("${id}",p.centre)`); assert.ok(t.length > 20 && !/undefined|null|NaN/.test(t), id); }
    g.run("{ const c = p.centre; c.out = 'signe'; c.i = CF_BEATS.length; } cfToCareer();");
    assert.strictEqual(g.run("p.year"), g.run("__an") + g.run("p.age") - 16);
    assert.strictEqual(g.run("p.rival.name"), "Camille Morvan");
    // les récits gardent leurs noms d'origine ; l'affichage met les nouveaux
    assert.strictEqual(g.run(`relNoms("Le carnet de Vasseur, « R. V. », Sacha, Nino et Dario Ferri. Ferreira.")`), "Le carnet d'Aubert, « H. A. », Camille, Malo et Marco Pellegrin. Ferreira.");
    assert.ok(g.run("relNoms(relVrai('Rémi Vasseur'))").replace(/\u2060/g, "") === "Rémi Vasseur", "l'ancien nom reste lisible");
    for(let n = 0; n < 12; n++) g.run(`p.seasons.push({y:"x",age:${18 + n},club:p.club.name,cc:"FR",apps:1,goals:0,assists:0,clean:0,rating:"6.00",rank:3,lvl:70,tr:0})`);
    g.run("p.age = 30;");
    assert.ok(!g.run(`!!EVENTS.find(e=>e.id==="cfCarnet").cond()`), "ton ancien joueur ne meurt pas à la place de Vasseur");
    for(const id of ["relUne", "relAncien", "relCarnets"]){
      const t = g.run(`(()=>{ const e = EVENTS.find(e=>e.id==="${id}"); if(!e.cond()) return ""; return e.txt()+e.ch.map(c=>c.t+c.why).join(); })()`);
      assert.ok(t.length > 100 && !/undefined|null|NaN/.test(t), id);
    }
    // et le gamin aura lui aussi son gamin
    g.run(`p.retired = "x"; p.after = {id:"calme"}; p.cf.epi = {i:3,nom:"Oscar Vidal",kid:"sept",mot:"Bon.",vu:"carnet",done:true}; startReleve();`);
    assert.strictEqual(g.run("p.centre.releve.gen+p.centre.releve.maitre+p.centre.releve.nom"), "2Hugo AubertMalik Sow");
    g.run("cfRestart()");
    assert.strictEqual(g.run("p.name"), "Oscar Vidal");
  }
  // une carrière ordinaire ne change pas
  const g = createGame({ seed: 70 }); g.run("startCentre('1')");
  assert.strictEqual(g.run("relNoms('Vasseur et Sacha')"), "Vasseur et Sacha");
  assert.strictEqual(g.run("p.year"), 2026);
});

test("textes : l'élision devant un nom, les rangs dans les deux langues, et l'égalité du match d'adieu racontée", () => {
  const g = createGame({ seed: 81 });
  g.run(`newPlayer({name:"Arthur Diallo",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"ami",life:"pro"}); p.age = 34; p.retired = "x"; adieuStart(); p.adieu.next.n = "Elias Romano";`);
  const but = g.run(`p.adieu.i = 5; ADIEU_STEPS[5].enter(); ADIEU_STEPS[5].ch[1].go(true); p.adieu.log.join("|")`);
  assert.strictEqual(but, "⚽ 74' But de ton équipe.|🔴 78' But des anciens.|⚽ 88' But d'Elias Romano !");
  assert.strictEqual(g.run("p.adieu.s.join('-')"), "2-1");
  assert.strictEqual(g.run("[1,2,11].map(n=>n+ordFin(n)).join()"), "1er,2e,11e");
  g.run(`LANG = "en"; trCache.clear();`);
  assert.strictEqual(g.run("[1,2,3,4,11,12,21].map(n=>n+ordFin(n)).join()"), "1st,2nd,3rd,4th,11th,12th,21st");
  assert.strictEqual(g.run(`t("2043 · Garde sa place face à Oscar Traoré")`), "2043 · Keeps his place ahead of Oscar Traoré");
});
