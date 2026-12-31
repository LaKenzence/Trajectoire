// Les lieux : photo et son de chaque histoire (lieux.js)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const { createGame, ROOT } = require("../tools/moteur");
test("chaque lieu a sa photo, chaque histoire placée existe et n'a qu'un lieu", () => {
  const g = createGame({ seed: 1 });
  const L = g.run("Object.values(LIEUX)"), ids = L.flatMap(x => x[1].split(" "));
  for (const [img] of L) assert.ok(fs.existsSync(path.join(ROOT, "img", img + ".webp")), img);
  assert.equal(new Set(ids).size, ids.length, "une histoire a deux lieux");
  const known = new Set(g.run("EVENTS.map(e=>e.id)"));
  assert.deepEqual(ids.filter(i => !known.has(i)), []);
});
test("chaque photo sonore existe et mène à un son connu", () => {
  const g = createGame({ seed: 1 });
  for (const [img, k] of Object.entries(g.run("DECOR_IMG"))) {
    assert.ok(fs.existsSync(path.join(ROOT, "img", img + ".webp")), img);
    assert.ok(g.run(`!!DECORS[${JSON.stringify(k)}]`), k);
  }
  assert.equal(g.run(`decorOf('url("img/gare-pluie.webp")')`), "pluie");
  assert.equal(g.run(`decorOf("")`), null);
});
test("l'écran d'une histoire montre sa photo et replie ce qui l'entoure", () => {
  const g = createGame({ seed: 2 });
  g.run(`newPlayer({name:"A",country:"FR",pos:"ATT",trait:"tech",origin:"quartier",ent:"parent",life:"pro"}); p.phase = "event"; p.curEv = "insomnie"; route();`);
  const h = g.renders.find(x => x.includes("event-card"));
  assert.match(h, /img\/internat-nuit\.webp/);
  assert.match(h, /Impossible de dormir/);
  assert.match(h, /class="autour"/);
});
