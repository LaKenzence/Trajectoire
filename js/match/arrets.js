// Trajectoire · Les coups de pied arrêtés joués en direct : penalty et coup franc, au tir ou dans les cages
// Même contrat que gestes.js : des règles (create, step), des commandes (pointer, key, held) et une mise en scène (bodies,
// camera, overlay) ; action.js s'occupe du reste. En mètres et en secondes, le but à z = 0, le tireur vient des z positifs.
// Tir : on vise, on maintient pour lancer l'élan et doser la puissance, on lâche pour frapper, puis on pousse à gauche ou à
// droite pendant le vol pour donner de l'effet. Le gardien lit la visée avec un temps de retard, et part parfois trop tôt.
// Arrêt : on se décale sur la ligne pendant l'élan, on lit les appuis du tireur, puis on plonge là où va le ballon.
const Arrets = (() => {
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), smooth = u => { u = cl(u, 0, 1); return u * u * (3 - 2 * u); };
  const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, flip = () => Math.random() < .5 ? -1 : 1;
  const GW = 3.66, GH = 2.44, G = 9.8, KICK = .42, RUNUP = 3.2, WALL_H = 1.86, RATE = .8333 / .54;
  // la jauge : au-dessus de HOT, le ballon s'envole ; au-dessous de SOFT et au centre, c'est la panenka
  const SOFT = .24, HOT = .86;
  const YOU = { c: "#ffd84a", o: .75, r: 1 };
  const ev = (w, n, d) => w.events.push({ n, ...d });

  // ---------- la mise en place ----------
  // o.auto : ni le tireur ni le gardien n'est à toi (les tirs des autres pendant une séance)
  function setup(o, fk, dive) {
    const s = cl(o.skill ?? .5, 0, 1), pr = cl(o.pressure || 0, 0, 1), side = flip(), spot = fk ? { x: side * rnd(1.6, 5), z: rnd(20, 23) } : { x: 0, z: 11 };
    const th = Math.atan2(-spot.x, -spot.z), fx = Math.sin(th), fz = Math.cos(th);
    /** @type {any} */ const w = { kind: o.kind, fk, dive, auto: !!o.auto, finish: false, t: 0, phase: "aim", steer: 0, steerZ: 0, defs: [], beaten: 0, events: [], res: null, shot: null, s, v0: Foe.ease(o), pr, side, spot, th,
      // le pied d'appui au moment de la frappe, et le départ de l'élan, un pas sur le côté
      foot: { x: spot.x - fx * .75 + fz * .1, z: spot.z - fz * .75 - fx * .1 }, back: { x: -fx * RUNUP + fz * .8, z: -fz * RUNUP - fx * .8 },
      ball: { x: spot.x, y: .11, z: spot.z }, run: 0, aim: { x: 0, y: .9 }, pow: null, bend: 0, curl: 0, v: null, hero: o.ids?.hero || "me", ids: { sh: o.ids?.sh || (dive ? "sh" : "me"), gk: o.ids?.gk || (dive ? "me" : "gk") }, number: o.number,
      gk: { x: 0, x0: 0, vx: 0, lean: 0, dive: null }, read: { x: 0, y: .9 }, early: null, wall: [], jump: 0, quick: !!o.quick };
    if (fk) {
      // le mur couvre le poteau le plus proche ; plus le coup franc est axial, plus il est fourni ; le gardien garde l'autre côté
      const n = Math.abs(spot.x) < 2.6 ? 5 : Math.abs(spot.x) < 3.8 ? 4 : 3, u = 9.15 / Math.hypot(spot.x, spot.z), cx = lerp(spot.x, side * 1.9, u), z = spot.z * (1 - u);
      w.wall = Array.from({ length: n }, (_, i) => ({ x: cx + (i - (n - 1) / 2) * .54, z })); w.jump = Math.random() < .55 ? .42 : 0; w.gk.x = w.gk.x0 = -side * .75;
      w.aim.x = -side * 1.2;
    }
    w.me = dive || o.auto ? w.gk : w.foot; w.me.z ??= .35; w.gk.z = .35;
    return w;
  }
  const shooterAt = w => { const u = 1 - smooth(w.run) * .999; return { x: w.foot.x + w.back.x * u, z: w.foot.z + w.back.z * u }; };
  const flightTime = (w, p) => w.fk ? Math.hypot(w.spot.x, w.spot.z) / lerp(15, 28, p) : lerp(.95, .42, p);
  const chip = w => !w.fk && w.pow < SOFT && Math.abs(w.aim.x) < 1.3;

  // ---------- le ballon ----------
  // T : le temps de vol jusqu'au but ; curl : l'accélération latérale (m/s²) ; la pesanteur fait l'arrondi
  function launch(w, x, y, T, curl) {
    const b = w.ball; w.phase = "flight"; w.kickT = w.t; w.T = T; w.curl = curl;
    w.v = { x: (x - b.x) / T - curl * T / 2, y: (y - .11) / T + G * T / 2, z: -b.z / T }; w.to = { x, y };
    ev(w, "part");
  }
  // où le ballon passera la ligne si rien ne change
  function landing(w) { const b = w.ball, T = b.z / -w.v.z; return { x: b.x + w.v.x * T + w.curl * T * T / 2, y: Math.max(.11, b.y + w.v.y * T - G * T * T / 2), T }; }
  const wallTop = w => { const q = w.t - w.kickT - .08; return WALL_H + (q > 0 && q < .7 ? Math.sin(Math.PI * q / .7) * w.jump : 0); };
  function hitsWall(w, x, y, top) { return w.wall.length && x > w.wall[0].x - .34 && x < w.wall[w.wall.length - 1].x + .34 && y < top; }

  // ---------- le gardien ----------
  // un plongeon : les mains vont de leur place au point (x, y) ; lat : l'envergure maximale, v : la vitesse
  function plunge(w, x, y, lat, v) {
    const g = w.gk, tx = cl(x, g.x - lat, g.x + lat), d = Math.abs(tx - g.x);
    g.dive = { from: g.x, x: cl(tx, -GW - .2, GW + .2), y: cl(y, .15, 2.35), at: w.t, dur: .13 + d / v };
  }
  // ce que son corps et ses bras couvrent au moment où le ballon passe
  function covers(w, x, y, extra) {
    const g = w.gk, d = g.dive; if (!d) return Math.abs(x - g.x) < .42 + extra && y < 2.1;
    const e = smooth((w.t - d.at) / d.dur), hx = lerp(d.from, d.x, e), sd = Math.sign(d.x - d.from) || 1, bx = lerp(d.from, d.x - sd * Math.min(1.25, Math.abs(d.x - d.from)), e), a = Math.min(hx, bx) - .3, b = Math.max(hx, bx) + .3;
    const dx = Math.max(0, a - x, x - b), dy = Math.max(0, Math.abs(y - lerp(1, d.y, e)) - .5); return Math.hypot(dx, dy) < .06 + extra;
  }
  function keeperThinks(w, dt) {
    const g = w.gk, s = w.v0;
    if (w.phase === "aim") { g.x = g.x0 + Math.sin(w.t * 1.9) * .22; return; }
    if (w.phase === "run" || w.phase === "wind") {
      // il suit ta visée avec du retard : changer d'avis au dernier moment le trompe
      const k = 1 - Math.exp(-dt * lerp(4.2, 2.6, s)); w.read.x += (w.aim.x - w.read.x) * k; w.read.y += (w.aim.y - w.read.y) * k;
      if (w.fk) return;
      if (w.early == null) w.early = Math.random() < .2 + s * .16 ? { at: rnd(.4, .62), side: 0 } : { at: 9, side: 0 };
      if (!w.early.side && w.pow > w.early.at) { w.early.side = Math.abs(w.read.x) > .5 && Math.random() < .7 ? Math.sign(w.read.x) : flip(); ev(w, "part_tot"); }
      if (w.early.side) { g.lean = lerp(g.lean, w.early.side, Math.min(1, dt * 9)); g.x += w.early.side * 1.5 * dt; }
      else g.x += (cl(w.read.x * .12, -.35, .35) - g.x) * Math.min(1, dt * 4);
      return;
    }
    if (w.phase !== "flight" || g.dive) return;
    const q = w.t - w.kickT;
    if (w.fk) {
      // il attend de voir le ballon sortir du mur, puis va là où il semble aller : l'effet donné ensuite le prend à revers
      if (q < lerp(.36, .46, s) + (w.fkLate ?? (w.fkLate = rnd(-.04, .09)))) return;
      const p = landing(w); plunge(w, p.x + bell() * .3, p.y + bell() * .25, 2.35, lerp(4.1, 3.5, s)); return;
    }
    if (w.plan == null) {
      const e = w.early?.side, right = Math.random() < lerp(.62, .44, s) || w.T > .72 && !w.chip, z = Math.random();
      w.plan = e ? { at: 0, x: e * 2.3, y: rnd(.5, 1.3) } : right ? { at: rnd(.02, .12), x: null } : { at: rnd(-.02, .08), x: z < .14 ? 0 : flip() * rnd(1.7, 2.5), y: rnd(.4, 1.6) };
      if (w.chip && right && !e) w.plan = { at: .5, x: 0, y: 1.5 };
    }
    if (q >= w.plan.at) { const p = w.plan.x == null ? landing(w) : w.plan; plunge(w, p.x + (w.plan.x == null ? bell() * .4 : 0), p.y, 2.5, lerp(5.6, 5, w.v0)); }
  }

  // ---------- la frappe ----------
  function release(w) {
    if (w.phase !== "run") return;
    // un simple appui, trop bref : il se replace, rien n'est joué
    if (w.pow < .07) { w.phase = "aim"; w.pow = null; w.run = 0; return; }
    w.phase = "wind"; w.run0 = w.run; w.windT = 0; w.wind = .2 + (1 - w.run) * .42; w.chip = chip(w); ev(w, "arme");
  }
  function press(w) { if (w.phase !== "aim" || w.dive || w.auto) return; w.phase = "run"; w.pow = 0; w.read = { x: 0, y: .9 }; ev(w, "elan"); }
  function strike(w) {
    const p = w.pow, err = (lerp(.34, .08, w.s) + w.pr * .16 + Math.max(0, p - .78) * 1.5) * (w.fk ? 1.15 : 1);
    if (w.chip) return launch(w, w.aim.x * .5 + bell() * .2, 1.45 + bell() * .25, 1.05, 0);
    launch(w, w.aim.x + bell() * err, Math.max(.12, w.aim.y + bell() * err * .7 + Math.max(0, p - HOT) * 7), flightTime(w, p), 0);
  }
  // le tireur que tu ne joues pas : un côté préféré, des appuis qui le trahissent (ou une feinte), parfois un raté
  function cpuPlan(w, o) {
    const sd = Math.random() < .62 ? (o.pref || flip()) : flip(), corner = Math.random() < .64;
    let x = corner ? sd * rnd(2.3, 3.35) : rnd(-2, 2), y = rnd(.2, 2.1);
    const miss = Math.random() < .09; if (miss) { if (Math.random() < .5) y = GH + rnd(.1, .7); else x = sd * (GW + rnd(-.03, .7)); }
    w.plan2 = { x, y, T: rnd(.53, .65) + w.v0 * .11, curl: 0 };
    const fast = lerp(1, 1.16, w.v0);
    if (w.fk) for (let i = 0; i < 14; i++) {
      // il cherche une trajectoire qui passe le mur ; une fois sur dix, il ne la trouve pas
      const far = Math.random() < .55, tx = miss ? x : (far ? -w.side : w.side) * rnd(2.1, 3.4), T = rnd(.7, .9), curl = flip() * rnd(1, 6), u = 9.15 / Math.hypot(w.spot.x, w.spot.z), t = u * T;
      w.plan2 = { x: tx, y, T: T * fast, curl }; const T2 = T * fast, t2 = u * T2, wx = w.spot.x + ((tx - w.spot.x) / T2 - curl * T2 / 2) * t2 + curl * t2 * t2 / 2, wy = .11 + ((y - .11) / T2 + G * T2 / 2) * t2 - G * t2 * t2 / 2;
      if (!hitsWall(w, wx, wy, WALL_H + .5) || Math.random() < .1) break;
    }
    const real = Math.abs(w.plan2.x) < .7 || w.fk ? 0 : Math.sign(w.plan2.x); w.tell = Math.random() < .28 - w.v0 * .14 ? -real : real; w.wait = rnd(.7, 1.1); w.runT = 1.15;
  }

  // ---------- le déroulé ----------
  const WHY = { goal: "BUT !", saved: "ARRÊTÉ PAR LE GARDIEN", post: "LE POTEAU !", bar: "LA BARRE !", over: "AU-DESSUS !", wide: "À CÔTÉ !", wall: "DANS LE MUR !" };
  function finish(w, out) {
    if (w.res) return;
    const scored = out === "goal", mine = w.dive || w.auto ? !scored : scored;
    w.out3 = out; w.hitT = w.t; w.p = { ...w.ball }; w.phase = "over";
    w.res = { success: mine, goal: scored, out, at: w.t, why: w.dive || w.auto ? { ...WHY, goal: "BUT ENCAISSÉ", saved: "ARRÊT !", post: "SAUVÉ PAR LE POTEAU !", bar: "SAUVÉ PAR LA BARRE !" }[out] : w.chip && scored ? "PANENKA !" : WHY[out] };
    ev(w, out); ev(w, mine ? "gagne" : "perdu", { why: w.res.why });
  }
  function step(w, dt) {
    w.t += dt; const b = w.ball, g = w.gk;
    if (w.dive || w.auto) {
      // l'élan de l'adversaire
      if (w.phase === "aim" && w.t > w.wait) { w.phase = "run"; w.runAt = w.t; ev(w, "elan"); }
      if (w.phase === "run") { w.run = cl((w.t - w.runAt) / w.runT, 0, 1); if (w.run >= 1) shootAtYou(w); }
      if (w.dive) { if (!g.dive && !w.res) { g.vx += (cl(w.steer, -1, 1) * (w.phase === "flight" ? 2.4 : 1.7) - g.vx) * Math.min(1, dt * 10); g.x = cl(g.x + g.vx * dt, g.x0 - 1.1, g.x0 + 1.1); } }
      else if (w.phase === "flight" && !g.dive) { w.plan ??= Math.random() < (w.fk ? .5 : .34); if (w.t - w.kickT > (w.fk ? .4 : .06)) { const p = w.plan ? landing(w) : { x: flip() * rnd(1.2, 2.4), y: rnd(.5, 1.5) }; plunge(w, p.x, p.y, 2.5, 6); } }
      else if (w.phase !== "flight" && !w.res) g.x = g.x0 + Math.sin(w.t * 1.9) * .2;
    } else {
      if (w.phase === "run") { w.pow = Math.min(1, w.pow + dt / (1.05 + w.s * .3)); w.run = w.pow * .72; if (w.pow >= 1) release(w); }
      else if (w.phase === "wind") { w.windT += dt; w.run = lerp(w.run0, 1, cl(w.windT / w.wind, 0, 1)); if (w.windT >= w.wind) strike(w); }
      keeperThinks(w, dt);
    }
    if (w.phase === "flight") {
      // l'effet donné en plein vol ; sur un penalty, trop court pour beaucoup dévier
      if (!w.dive && !w.auto && !w.chip) { const A = (w.fk ? 6.2 + w.s * 2.2 : 3.4) * w.bend; w.curl += (A - w.curl) * Math.min(1, dt * 14); }
      const z0 = b.z; w.v.x += w.curl * dt; w.v.y -= G * dt; b.x += w.v.x * dt; b.y += w.v.y * dt; b.z += w.v.z * dt;
      if (b.y < .11) { b.y = .11; w.v.y = Math.abs(w.v.y) * .45; }
      if (w.wall.length && z0 > w.wall[0].z && b.z <= w.wall[0].z && hitsWall(w, b.x, b.y, wallTop(w))) return finish(w, "wall");
      if (z0 > .35 && b.z <= .35 && Math.abs(b.x) < GW + .1 && b.y < GH + .1 && covers(w, b.x, b.y, w.dive ? .02 + w.s * .06 : 0)) return finish(w, "saved");
      if (b.z <= 0) {
        const ax = Math.abs(b.x), inside = ax < GW - .05 && b.y < GH - .05;
        finish(w, inside ? "goal" : ax < GW + .13 && b.y < GH + .05 ? "post" : ax < GW && b.y < GH + .15 ? "bar" : b.y >= GH ? "over" : "wide");
      }
      return;
    }
    if (!w.res) return;
    // après l'impact : au fond du filet, repoussé, ou parti derrière
    const q = w.t - w.hitT, p = w.p, o = w.res.out, sx = Math.sign(p.x - g.x) || 1, fall = (y, up) => Math.max(.11, y + up * q - 4.9 * q * q);
    if (o === "goal") w.ball = { x: p.x + w.v.x * Math.min(q, .08), y: fall(p.y, 0), z: -Math.min(1.25, q * 14) + Math.max(0, Math.min(.4, q - .15)) };
    else if (o === "over" || o === "wide") w.ball = { x: p.x + w.v.x * q * .8, y: fall(p.y, o === "over" ? 2 : 0), z: -Math.min(q * 18, 4.7) };
    else if (o === "saved") w.ball = { x: p.x + sx * 3.4 * Math.min(q, 1.2), y: fall(p.y, 1.6), z: p.z + 3 * Math.min(q, 1.2) };
    else if (o === "wall") w.ball = { x: p.x + w.side * 2.5 * Math.min(q, 1.2), y: fall(p.y, 2.4), z: p.z + 4 * Math.min(q, 1.2) };
    else w.ball = { x: p.x - Math.sign(p.x || 1) * (o === "post" ? 2.4 : .3) * Math.min(q, 1.1), y: fall(p.y, .6), z: p.z + 8 * Math.min(q, 1.1) };
  }
  function shootAtYou(w) {
    const p = w.plan2, g = w.gk, d = g.dive;
    // parti trop tôt : un bon tireur te voit et change de côté ; décalé sur ta ligne, tu laisses un côté plus grand
    if (!w.fk) { const seen = d ? Math.sign(d.x - d.from) : Math.abs(g.x) > .55 ? Math.sign(g.x) : 0; if (seen && Math.sign(p.x) === seen && Math.random() < (d ? .75 : .45)) p.x = -seen * rnd(1.8, 3.2); }
    launch(w, p.x, p.y, p.T, p.curl);
  }
  // ton plongeon : là où tu montres, aussi loin que tes jambes te portent
  function leap(w, x, y) { if (!w.dive || w.gk.dive || w.res || w.phase === "aim") return; plunge(w, x, y, w.fk ? 2.35 : 2.7, (w.fk ? 4.2 : 5.1) + w.s * .8); w.gk.vx = 0; ev(w, "saut"); }

  // ---------- les corps ----------
  function shooterBody(w, T, e) {
    const q = shooterAt(w), since = w.kickT == null ? -1 : T - w.kickT, face = w.th;
    if (since >= 0) return since > .75 ? { x: w.foot.x, z: w.foot.z, ry: face, anim: "attente", time: T, loop: true, fade: 220 } : { x: w.foot.x, z: w.foot.z, ry: face, anim: "frappe_course", time: KICK + since, fade: 60 };
    const left = w.phase === "wind" ? w.wind - w.windT : w.phase === "run" && w.runT ? w.runT - (w.t - w.runAt) : 9;
    if (left < .2) return { x: q.x, z: q.z, ry: face, lean: w.tell ? w.tell * .1 : 0, anim: "frappe_course", time: KICK - left, fade: 80 };
    if (w.phase === "run" || w.phase === "wind") return { x: q.x, z: q.z, ry: face - .22 * (1 - w.run), lean: (w.tell || 0) * .2 * smooth((w.run - .45) / .3), tilt: .08, anim: "sprint", time: T * RATE * .82, loop: true };
    return { x: q.x, z: q.z, ry: face, anim: "attente", time: T, loop: true };
  }
  function keeperBody(w, T, e) {
    const g = w.gk, d = g.dive, z = .35;
    if (!d) return Math.abs(g.vx) > .5 || g.lean ? { x: g.x, z, ry: 0, lean: -g.lean * .2, anim: (g.vx || g.lean) > 0 ? "gb_pas_g" : "gb_pas_d", time: T * 1.2, loop: true } : { x: g.x, z, ry: 0, anim: "gb_attente", time: T, loop: true };
    const side = d.x - d.from, over = w.res && w.res.out !== "goal" && e > .8, sd = Math.sign(side);
    if (over) return { x: d.x - sd * Math.min(1.1, Math.abs(side)), z, ry: 0, anim: "attente", time: T, loop: true, fade: 260, cheer: w.res.out === "saved" };
    return { x: d.from, z, ry: 0, anim: "gb_attente", time: T, loop: true, dive: { name: Math.abs(side) > .8 ? (side > 0 ? "gb_plongeon_g" : "gb_plongeon_d") : d.y > 1.7 ? "gb_arret_haut" : d.y > .55 ? "gb_arret" : "gb_ramasse", x: d.x, y: d.y, u: (T - d.at) / d.dur, after: T - d.at - d.dur } };
  }
  const CROWD = [[-5.2, 8.6], [-1.6, 9.8], [2.4, 9.2], [5.8, 8.2]];
  function bodies(w, T, e) {
    const A = {}, sh = A[w.ids.sh] = shooterBody(w, T, e), gk = A[w.ids.gk] = keeperBody(w, T, e);
    if (w.number != null) sh.num = w.number;
    if (w.res && e > .8) { if (w.res.goal) sh.cheer = true; else if (sh.anim === "attente") sh.despair = cl((e - .8) / .3, 0, 1); }
    if (!w.res && !w.auto) (w.dive ? gk : sh).ring = w.phase === "flight" && !w.dive ? null : YOU;
    if (w.fk) {
      const q = w.kickT == null ? -1 : w.t - w.kickT - .08, up = q > 0 && q < .7 ? Math.sin(Math.PI * q / .7) * w.jump : 0;
      w.wall.forEach((p, i) => { A["w" + i] = { x: p.x, z: p.z, y: up, ry: Math.atan2(w.spot.x - p.x, w.spot.z - p.z), anim: "attente", time: T + i * 1.7, loop: true }; });
      CROWD.forEach(([x, z], i) => { A["x" + i] = { x: x + w.side * -1.2, z, ry: Math.atan2(w.spot.x - x, w.spot.z - z), anim: "attente", time: T + i * 1.1, loop: true, cheer: w.res && e > .6 && w.res.goal && i % 2 === 0 }; });
    }
    return A;
  }

  // ---------- la caméra ----------
  // derrière le ballon ; à la frappe elle part avec lui, et arrive près du but en même temps que lui
  function camera(w, tall) {
    const s = w.spot, bz = w.ball.z, fk = w.fk, back = fk ? tall ? 9.5 : 12.5 : tall ? 7.6 : 10, x = s.x + w.back.x * .16 - Math.sin(w.th) * back + (tall ? w.dive ? .5 : .1 : .75), z = s.z + back;
    const c = { p: [x, fk ? 3.2 : 2.5, z], l: [s.x * .2, fk ? .6 : .55, 0], fov: tall ? fk ? 40 : 50 : fk ? 23 : 27 };
    if (w.kickT == null) { if (w.phase === "run" || w.phase === "wind") c.fov -= 2 * smooth(w.pow ?? w.run); return c; }
    const b = w.res ? w.p : w.ball, u = smooth(cl(1 - bz / s.z, 0, 1)), v = w.res ? 1 : u, far = w.res?.out === "wall" ? .3 : v;
    // par-dessus le tireur et le mur, jamais au travers
    const over = Math.sin(Math.PI * cl(far * 1.05, 0, 1)) * (fk ? 1.5 : tall ? 1.1 : .5);
    return { p: [lerp(x, b.x * .45, far), lerp(c.p[1], 2.1, far) + over, lerp(z, tall ? 9.5 : 8, far)], l: [lerp(c.l[0], b.x * .75, v), lerp(c.l[1], cl(b.y * .7, .8, 1.5), v), 0], fov: lerp(c.fov, tall ? 58 : 42, far) };
  }
  // le ralenti : d'abord au ras de la pelouse, sur les talons du ballon, puis derrière les filets
  function replay(w, r, v, tall) {
    const cut = w.kickT + (w.hitT - w.kickT) * .5, b = v.ball, sd = w.p.x > 0 ? -1 : 1;
    if (r.t < cut) return { p: [w.spot.x + sd * 2.6, .6, b.z + (tall ? 5 : 4)], l: [b.x, b.y * .8 + .3, b.z - 1.5], fov: tall ? 56 : 40 };
    return { p: [sd * 2.3, 3.7, -4.4], l: [b.x * .6, .9, 1.5], fov: tall ? 66 : 48 };
  }

  // ---------- les commandes ----------
  const low = a => { a.x = cl(a.x, -5, 5); a.y = cl(a.y, .15, 3.1); return a; };
  function kickPointer(w, type, e, q, V) {
    const mouse = e.pointerType === "mouse", P = w.ptr;
    if (type === "down") {
      if (w.phase === "flight") { w.ptr = { x: q.x, id: e.pointerId }; return; }
      if (mouse) w.aim = low(V.onGoal(q.x, q.y)); else w.ptr = { x: q.x, y: q.y, id: e.pointerId };
      press(w);
    } else if (type === "move") {
      if (w.phase === "flight") { const x0 = mouse ? w.bend0 ?? (w.bend0 = q.x) : P ? P.x : q.x; w.bend = cl((q.x - x0) / 80, -1, 1); return; }
      if (w.phase === "wind") { w.bend0 = q.x; return; }
      if (mouse) { if (w.phase === "aim" || w.phase === "run") w.aim = low(V.onGoal(q.x, q.y)); return; }
      // au doigt, le viseur suit le geste où que le pouce soit posé, un peu plus vite que lui
      if (P && w.phase === "run") { const m = 1.7 / Math.max(8, V.project(1, 1, 0).x - V.project(0, 1, 0).x); w.aim = low({ x: w.aim.x + (q.x - P.x) * m, y: w.aim.y - (q.y - P.y) * m }); P.x = q.x; P.y = q.y; }
    } else { w.bend0 = q ? q.x : null; if (w.phase === "flight") { if (!mouse) w.bend = 0; } else release(w); w.ptr = null; }
  }
  function kickKey(w, code, on) { if (code === "Space" || code === "Enter") on ? press(w) : release(w); }
  function kickHeld(w, x, y, dt, used) {
    if (w.phase === "flight") { if (x || used) w.bend = x; }
    else if ((x || y) && (w.phase === "aim" || w.phase === "run")) w.aim = low({ x: w.aim.x + x * 4.2 * dt, y: w.aim.y + y * 2.4 * dt });
  }
  function divePointer(w, type, e, q, V) {
    const mouse = e.pointerType === "mouse", P = w.ptr, there = () => { const g = V.onGoal(q.x, q.y); leap(w, g.x, g.y); };
    if (type === "down") { if (mouse || w.phase === "flight") return there(); w.ptr = { x: q.x, y: q.y, x0: q.x, y0: q.y, far: 0, at: e.timeStamp }; }
    else if (type === "move") {
      if (mouse) { w.want = cl(V.onGoal(q.x, q.y).x, -1.1, 1.1); return; }
      if (!P) return;
      const dx = q.x - P.x, dy = q.y - P.y; P.far = Math.max(P.far, Math.hypot(q.x - P.x0, q.y - P.y0));
      // le ballon est parti, le doigt déjà posé : un geste vif lance le plongeon
      if (w.phase === "flight") { if (P.fl == null) { P.fl = P.lx ?? P.x; P.fy = P.ly ?? P.y; } if (Math.hypot(q.x - P.fl, q.y - P.fy) > 42) leap(w, w.gk.x + Math.sign(q.x - P.fl) * (Math.abs(q.x - P.fl) > 16 ? 2.6 : 0), cl(1 + (P.fy - q.y) / 60, .3, 2.2)); return; }
      P.lx = q.x; P.ly = q.y; w.steer = cl((q.x - P.x0) / 70, -1, 1);
    } else { if (P && !mouse) { w.steer = 0; if (q && P.far < 14 && e.timeStamp - P.at < 350) there(); } w.ptr = null; }
  }
  const DIRS = { ArrowLeft: -1, ArrowRight: 1 };
  function diveKey(w, code, on, keys) {
    if (!on) return;
    if (code === "Space" || code === "Enter") { const x = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); return leap(w, w.gk.x + x * 2.6, keys.ArrowUp ? 1.9 : .8); }
    if (w.phase === "flight") leap(w, w.gk.x + (DIRS[code] || 0) * 2.6, keys.ArrowUp || code === "ArrowUp" ? 1.9 : code === "ArrowDown" ? .2 : .9);
  }
  function diveHeld(w, x, y, dt) { if (x) { w.want = null; w.steer = x; } else if (w.want != null) { const d = w.want - w.gk.x; w.steer = Math.abs(d) < .06 ? 0 : cl(d * 4, -1, 1); } else if (!w.ptr) w.steer = 0; }

  // ---------- ce qui se dessine par-dessus ----------
  function overlay(w, c, P) {
    if (w.res || w.auto) return;
    const ring = (p, r, lw, st) => { c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.lineWidth = lw; c.strokeStyle = st; c.stroke(); };
    if (w.dive) {
      // l'anneau montre où va le ballon, une fois qu'on a pu le lire ; il se referme jusqu'à son arrivée
      if (w.phase !== "flight" || w.gk.dive || w.t - w.kickT < w.T * lerp(.34, .2, w.s)) return;
      // (l'effet, lui, ne se lit pas : à toi de l'anticiper)
      const L = landing(w), p = P(L.x - w.curl * L.T * L.T / 2, L.y, .2); ring(p, 20 + L.T * 90, 9, "rgba(6,8,20,.4)"); ring(p, 20 + L.T * 90, 5, "#ffd84a"); c.fillStyle = "rgba(255,216,74,.5)"; c.beginPath(); c.arc(p.x, p.y, 9, 0, 7); c.fill(); return;
    }
    c.lineCap = "round"; c.lineJoin = "round";
    if (w.phase === "flight") {
      if (w.chip) return;
      // où le ballon passera, et les deux flèches de l'effet
      const L = landing(w), p = P(L.x, L.y, 0), b = P(w.ball.x, w.ball.y, w.ball.z), ok = Math.abs(L.x) < GW && L.y < GH; ring(p, 15, 8, "rgba(6,8,20,.45)"); ring(p, 15, 4, ok ? "#4df08c" : "#ff6b5c");
      if (w.fk || w.t - w.kickT < .25) for (const s of [-1, 1]) { const x = b.x + s * 52, on = Math.sign(w.bend) === s ? Math.abs(w.bend) : 0; c.beginPath(); c.moveTo(x - s * 7, b.y - 13); c.lineTo(x + s * 9, b.y); c.lineTo(x - s * 7, b.y + 13); c.lineWidth = 12; c.strokeStyle = "rgba(6,8,20,.45)"; c.stroke(); c.lineWidth = 7; c.strokeStyle = on ? "#4df08c" : "rgba(255,255,255,.8)"; c.stroke(); }
      return;
    }
    const m = P(w.aim.x, w.aim.y, 0), p = w.pow ?? 0, col = p > HOT ? "#ff5a4a" : p > .45 ? "#4df08c" : "#ffd84a", ok = Math.abs(w.aim.x) < GW && w.aim.y < GH;
    if (w.fk) {
      // le départ de la trajectoire, pour voir si elle passe le mur
      const T = flightTime(w, w.pow == null ? .55 : Math.max(.1, p)), s = w.spot; c.beginPath();
      for (let i = 0; i <= 22; i++) { const u = i / 22 * .72, q = P(lerp(s.x, w.aim.x, u), .11 + (w.aim.y - .11) * u + G * T * T / 2 * u * (1 - u), s.z * (1 - u)); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }
      c.setLineDash([2, 13]); c.lineWidth = 6; c.strokeStyle = "rgba(255,255,255,.8)"; c.stroke(); c.setLineDash([]);
    }
    ring(m, 24, 13, "rgba(6,8,20,.5)"); ring(m, 24, 6, "rgba(255,255,255,.35)"); c.fillStyle = ok ? "#ffffff" : "#ff6b5c"; c.beginPath(); c.arc(m.x, m.y, 5, 0, 7); c.fill();
    // la puissance se remplit autour du viseur ; le trait rouge marque la limite
    const a0 = -Math.PI / 2, lim = a0 + HOT * Math.PI * 2; c.beginPath(); c.arc(m.x, m.y, 24, lim, a0 + Math.PI * 2); c.lineWidth = 6; c.lineCap = "butt"; c.strokeStyle = "rgba(255,90,74,.8)"; c.stroke();
    if (p > 0) { c.beginPath(); c.arc(m.x, m.y, 24, a0, a0 + p * Math.PI * 2); c.lineWidth = 9; c.strokeStyle = col; c.stroke(); }
  }

  // le temps ralentit pendant le vol, et encore dans les derniers mètres
  function tempo(w) {
    if (w.phase !== "flight") return 1;
    const u = 1 - w.ball.z / w.spot.z;
    return w.auto ? .8 : w.dive ? lerp(.68, .56, w.s) : u > .74 ? .36 : w.fk ? .58 : .62;
  }

  const net = w => w.res?.goal ? { x: w.p.x, y: w.p.y, k: Math.max(0, 1 - (w.t - w.hitT) * .9) } : null;
  const EXTRA = us => [...Array.from({ length: 5 }, (_, i) => ({ id: "w" + i, team: us, number: 3 + i * 2, flat: true })), ...CROWD.map((_, i) => ({ id: "x" + i, team: i % 2 ? (us === "them" ? "them" : "us") : us === "them" ? "us" : "them", number: 6 + i * 3, flat: true }))];
  const shared = { step, bodies, overlay, tempo, camera, net, replay, set: true };
  const shot = fk => ({ ...shared, pointer: kickPointer, key: kickKey, held: kickHeld, create: o => setup(o, fk, false),
    start: fk ? "Vise, puis maintiens pour t'élancer" : "Vise un coin, puis maintiens pour t'élancer",
    cast: [{ id: "me", team: "us", you: true }, { id: "gk", team: "them", gk: true, number: 1 }, ...(fk ? EXTRA("them") : [])] });
  const stop = fk => ({ ...shared, front: true, pointer: divePointer, key: diveKey, held: diveHeld, create: o => { const w = setup(o, fk, !o.auto); cpuPlan(w, o); return w; },
    start: "Regarde ses appuis…",
    cast: [{ id: "me", team: "us", you: true, gk: true, number: 1 }, { id: "sh", team: "them", number: fk ? 10 : 9 }, ...(fk ? EXTRA("us") : [])] });
  const helpPen = { touch: "Garde le doigt appuyé : ton joueur s'élance et la jauge monte. Glisse pour viser, lâche pour frapper. Si le gardien part trop tôt, vise de l'autre côté. Un tout petit élan au centre, et c'est la panenka.", keys: "Vise à la souris et maintiens le clic : ton joueur s'élance et la jauge monte. Lâche pour frapper. Au clavier : flèches et Espace. Si le gardien part trop tôt, vise de l'autre côté. Un tout petit élan au centre, et c'est la panenka." };
  const helpFk = { touch: "Garde le doigt appuyé pour doser, glisse pour viser, lâche pour frapper. Pendant le vol, glisse à gauche ou à droite : le ballon prend de l'effet. Doucement, il passe au-dessus du mur ; fort, il faut le contourner.", keys: "Vise à la souris, maintiens le clic pour doser, lâche pour frapper (ou flèches et Espace). Pendant le vol, ← → ou la souris donnent de l'effet. Doucement, il passe au-dessus du mur ; fort, il faut le contourner." };
  const helpSave = { touch: "Glisse pour te décaler sur ta ligne. Ses appuis trahissent son côté, sauf quand il feinte. Dès qu'il frappe, touche l'endroit où va le ballon.", keys: "← → (ou la souris) pour te décaler sur ta ligne. Ses appuis trahissent son côté, sauf quand il feinte. Dès qu'il frappe, clique là où va le ballon, ou ← ↑ →." };
  const helpFkSave = { touch: "Glisse pour te décaler sur ta ligne. Le ballon passe au-dessus ou autour du mur, avec de l'effet. Attends de le voir, puis touche l'endroit où il va.", keys: "← → (ou la souris) pour te décaler sur ta ligne. Le ballon passe au-dessus ou autour du mur, avec de l'effet. Attends de le voir, puis clique là où il va, ou ← ↑ →." };
  return { shoot: { ...shot(false), help: helpPen }, fk: { ...shot(true), help: helpFk }, save: { ...stop(false), help: helpSave }, fksave: { ...stop(true), help: helpFkSave } };
})();
