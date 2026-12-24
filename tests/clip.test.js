// Ma carrière en vidéo : le montage écrit d'après la carrière, et le fichier MP4 assemblé à la main.
const test = require("node:test"), assert = require("node:assert");
const { createGame } = require("../tools/moteur.js");

// une carrière posée à la main : saisons [club, âge, buts, clean sheets], trophées [nom, année]
function partie(o = {}) {
  const g = createGame({ seed: 3 });
  g.run(`newPlayer({name:"Test Bot",country:"FR",pos:${JSON.stringify(o.pos || "ATT")},trait:"tech",origin:"quartier",ent:Object.keys(ENTOURAGES)[0],life:Object.keys(LIFESTYLES)[0],hard:false});
    p.seasons = ${JSON.stringify(o.saisons || [])}.map(([club,age,goals,clean],i)=>({y:(2026+i)+"-"+(27+i),age,club,cc:"FR",apps:30,goals,assists:3,clean:clean||0,rating:"7.00",rank:3,lvl:70,tr:0}));
    p.trophies = ${JSON.stringify(o.trophees || [])}.map(([t,y])=>({t,y})); p.album = ${JSON.stringify(o.album || [])}; p.retired = ${!!o.fini};`);
  return { g, plan: JSON.parse(g.run("JSON.stringify(clipPlan())")) };
}
const une = k => ({ k, h: k.toUpperCase(), s: "", img: "tribunes", date: "2030" });

test("le clip montre la première, la plus belle et la dernière saison, avec le vrai total de buts", () => {
  const { plan } = partie({ fini: true, saisons: [["FC Varennes", 17, 0], ["FC Varennes", 18, 4], ["US Lunelle", 19, 31], ["US Lunelle", 20, 12], ["AC Sorgues", 21, 9]] });
  const b = plan.scenes.filter(s => s.k === "but");
  assert.deepStrictEqual(b.map(s => [s.cap, s.club, s.n, s.from, s.sum]), [
    ["Mes premiers buts", "FC Varennes", 4, 0, 4], ["Ma plus belle saison", "US Lunelle", 31, 4, 35], ["Mes derniers buts", "AC Sorgues", 9, 47, 56]]);
  assert.strictEqual(plan.scenes[0].n, 56);
});

test("chaque coupe tombe sur un temps de la musique et le clip tient en vingt secondes", () => {
  const pleine = partie({ fini: true, saisons: [["FC Varennes", 18, 4], ["US Lunelle", 19, 31], ["AC Sorgues", 21, 9]], album: ["Formation", "Transfert", "Premier trophée", "Ballon d'Étoile 2034"].map(une), trophees: [["Ballon d'Étoile 2034", 2034]] }).plan;
  assert.strictEqual(pleine.total, 20);
  let at = 0; for (const s of pleine.scenes) { assert.strictEqual(s.at, at); assert.strictEqual(s.at * 2 % 1, 0); at += s.d; }
  assert.deepStrictEqual(pleine.scenes.find(s => s.k === "unes").unes.map(u => u.k), ["Transfert", "Premier trophée", "Ballon d'Étoile 2034"]);
});

test("un gardien montre ses clean sheets ; sans but ni trophée, le clip ne ment pas", () => {
  const gb = partie({ pos: "GB", saisons: [["FC Varennes", 18, 0, 1], ["FC Varennes", 19, 0, 14]] }).plan.scenes.filter(s => s.k === "but");
  assert.deepStrictEqual(gb.map(s => [s.cap, s.unit, s.gb]), [["Mon premier clean sheet", "clean sheet", true], ["Ma plus belle saison", "clean sheet", true]]);
  const rien = partie({ pos: "DEF", saisons: [["FC Varennes", 18, 0]] }).plan;
  assert.ok(!rien.scenes.some(s => s.k === "but"));
  assert.strictEqual(rien.scenes.find(s => s.k === "matchs").n, 30);
  assert.deepStrictEqual(rien.scenes.find(s => s.k === "trophees").cups, []);
  assert.strictEqual(rien.scenes.at(-1).title, null, "pas de titre de carrière avant la retraite");
});

test("les trophées sont groupés, les plus grands d'abord", () => {
  const { plan } = partie({ saisons: [["FC Varennes", 18, 1]], trophees: [["Champion – Division Hexa", 2030], ["Coupe des Champions", 2031], ["Champion – Division Hexa", 2032], ["Ballon d'Étoile 2033", 2033], ["Ballon d'Étoile 2034", 2034]] });
  assert.deepStrictEqual(plan.scenes.find(s => s.k === "trophees").cups.map(c => [c.n, c.c]), [["Ballon d'Étoile", 2], ["Coupe des Champions", 1], ["Champion – Division Hexa", 2]]);
});

test("le MP4 : l'index pointe exactement sur les images et le son", () => {
  const { g } = partie();
  const f = Buffer.from(g.run(`(()=>{ const s = (n,dur,v)=>Array.from({length:n},(_,i)=>({data:new Uint8Array(5+i%3).fill(v+i%50),dur,cts:i*dur,key:i%60===0}));
    return Array.from(Mp4.build([{kind:"video",scale:30000,w:1080,h:1920,samples:s(90,1000,1),desc:new Uint8Array([1,2,3])},{kind:"audio",codec:"mp4a.40.2",scale:48000,rate:48000,bitrate:128000,samples:s(140,1024,100),desc:new Uint8Array([17,144])}])); })()`));
  const boites = []; for (let o = 0; o < f.length; o += f.readUInt32BE(o)) boites.push(f.toString("latin1", o + 4, o + 8));
  assert.deepStrictEqual(boites, ["ftyp", "moov", "mdat"]);
  // le premier paquet de chaque piste commence par sa première image
  const debut = []; for (let o = f.indexOf("stco"); o > 0; o = f.indexOf("stco", o + 4)) debut.push(f[f.readUInt32BE(o + 12)]);
  assert.deepStrictEqual(debut, [1, 100]);
});
