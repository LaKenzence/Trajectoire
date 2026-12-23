// Trajectoire · Les autres gestes joués en direct : tacle, sortie aérienne, têtes, passe, transversale
// Chaque geste donne ses règles (create, step, act) et sa mise en scène (bodies, camera, overlay) ; action.js s'occupe de
// tout le reste (écran, commandes, ralenti). Comme dans action.js : des mètres et des secondes, un but à z = 0, la caméra
// regarde vers lui, x va de gauche à droite. Les règles ne dessinent rien : on peut les simuler.
// w.steer / w.steerZ : la direction voulue (−1 à 1, vers le but = −1) ; act(w, point, relâché) : le bouton d'action.
const Gestes = (() => {
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), smooth = u => { u = cl(u, 0, 1); return u * u * (3 - 2 * u); };
  const ev = (w, n, d) => w.events.push({ n, ...d });
  const RATE = .8333 / .54, STILL = 1.1;
  function finish(w, ok, why) { if (w.res) return; w.phase = "over"; w.res = { success: ok, why, goal: null, at: w.t }; ev(w, ok ? "gagne" : "perdu", { why }); }
  // s : ton niveau ; v : ce que te laisse l'adversaire ; e : le duel entre les deux
  const base = (o, x) => ({ kind: o.kind, finish: false, t: 0, phase: "run", steer: 0, steerZ: 0, events: [], res: null, shot: null, defs: [], beaten: 0,
    s: cl(o.skill ?? .5, 0, 1), v: Foe.ease(o), e: Foe.even(o), pr: cl(o.pressure || 0, 0, 1), ball: { x: 0, y: .11, z: 0 }, ...x });
  // avance un corps vers la vitesse voulue
  function drive(m, vx, vz, dt, k = 9) { m.vx += (vx - m.vx) * Math.min(1, dt * k); m.vz += (vz - m.vz) * Math.min(1, dt * k); m.x += m.vx * dt; m.z += m.vz * dt; }
  function goTo(m, x, z, v, dt) { const dx = x - m.x, dz = z - m.z, l = Math.hypot(dx, dz) || 1, k = v * Math.min(1, l / .8); drive(m, dx / l * k, dz / l * k, dt); return l; }
  const body = (x, z, o) => ({ x, z, vx: 0, vz: 0, ...o });
  // un joueur qui court (ou attend) dans le sens de sa vitesse
  function runner(m, T, face, ph = 0) {
    const sp = Math.hypot(m.vx, m.vz);
    return sp > STILL ? { x: m.x, z: m.z, ry: Math.atan2(m.vx, m.vz), tilt: .08, anim: "sprint", time: T * RATE * cl(sp / 6, .6, 1.15) + ph, loop: true }
      : { x: m.x, z: m.z, ry: face, anim: "attente", time: T + ph, loop: true, fade: 180 };
  }
  const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const YOU = { c: "#ffd84a", o: .75, r: 1 };

  /* ---------- le tacle : tu rattrapes l'attaquant qui file vers ton but ---------- */
  const tacle = {
    button: "Tacler", start: "Rattrape-le !",
    help: { touch: "Il file vers ton but. Glisse le doigt pour te placer à côté de lui, jamais dans son dos, puis tacle quand l'anneau devient vert.", keys: "Il file vers ton but. ← → (ou la souris) pour te placer à côté de lui, jamais dans son dos, puis Espace ou clic quand l'anneau devient vert." },
    cast: [{ id: "me", team: "us", you: true }, { id: "att", team: "them", number: 9 }, { id: "gk", team: "us", gk: true, number: 1 }],
    create(o) {
      const x = rnd(-3, 3), side = Math.random() < .5 ? -1 : 1;
      const w = base(o, { att: body(x, 32, { tx: x, next: .7, vz: -5 }), me: body(x + side * .3, 36.2, { vz: -5, st: "run", at: 0 }), tries: 0 });
      w.reach = .5 + w.s * .22 - w.pr * .06; w.vMe = 7 + w.s * .7; w.vAtt = 5.5 + w.pr * .35 + (w.s - w.v) * .5; return w;
    },
    // l'angle de la glissade : vers l'endroit où sera le ballon
    angle(w) { const m = w.me, T = .24; return cl(Math.atan2(w.ball.x + w.att.vx * T - m.x, -(w.ball.z + w.att.vz * T - m.z)), -1.15, 1.15); },
    // la bonne position : la glissade, déroulée d'avance, touche le ballon avant ses jambes
    good(w) {
      const m = w.me, a = w.att; if (m.st !== "run") return false;
      const an = tacle.angle(w), dx = Math.sin(an), dz = -Math.cos(an); let x = m.x, z = m.z;
      for (let t = .02; t <= .46; t += .02) {
        const v = lerp(9.6, 6, t / .5) * .02; x += dx * v; z += dz * v;
        const fx = x + dx * .85, fz = z + dz * .85, ax = a.x + a.vx * t, az = a.z + a.vz * t;
        if (Math.hypot(fx - w.ball.x - a.vx * t, fz - w.ball.z - a.vz * t) < w.reach * .9) return true;
        if (Math.hypot(fx - ax, fz - az) < .4 || Math.hypot(x - ax, z - az) < .42) return false;
      }
      return false;
    },
    act(w) {
      const m = w.me; if (w.res || m.st !== "run") return;
      const a = tacle.angle(w);
      m.st = "slide"; m.at = 0; m.dx = Math.sin(a); m.dz = -Math.cos(a); m.ry = Math.atan2(m.dx, m.dz); w.tries++; ev(w, "glisse");
    },
    step(w, dt) {
      const m = w.me, a = w.att; w.t += dt;
      if (w.res) { a.vx *= 1 - 2 * dt; a.vz *= 1 - (w.res.success ? 2.5 : .4) * dt; a.x += a.vx * dt; a.z += a.vz * dt;
        if (m.st === "slide") { m.at += dt; const v = 8.5 * Math.max(0, 1 - m.at / .7); m.x += m.dx * v * dt; m.z += m.dz * v * dt; }
        const b = w.loose; if (b) { b.vx *= 1 - .9 * dt; b.vz *= 1 - .9 * dt; w.ball.x += b.vx * dt; w.ball.z += b.vz * dt; w.ball.y = Math.max(.11, w.ball.y + b.vy * dt); b.vy -= 9 * dt; }
        else w.ball = { x: a.x, y: .11, z: a.z - .8 };
        return; }
      // il change de couloir par à-coups ; chaque crochet le ralentit un peu
      a.next -= dt; if (a.next < 0) { a.next = rnd(.85, 1.35); a.tx = cl(a.x + (a.x > 4 ? -1 : a.x < -4 ? 1 : Math.random() < .5 ? -1 : 1) * rnd(1.8, 3.6), -7, 7); a.slow = .3; }
      a.slow = Math.max(0, (a.slow || 0) - dt);
      drive(a, cl((a.tx - a.x) * 3, -3.4, 3.4), -w.vAtt * (a.slow > 0 ? .72 : 1), dt, 7);
      w.ball = { x: a.x + a.vx * .09, y: .11, z: a.z - .55 - .4 * Math.abs(Math.sin(w.t * Math.PI / .54)) };
      if (m.st === "run") {
        // lancé à fond, il se cale à sa hauteur une fois revenu
        const dz = m.z - a.z, v = dz > .9 ? w.vMe : dz > .2 ? lerp(w.vAtt, w.vMe, .4) : w.vAtt * .96;
        drive(m, w.steer * 4.6, -v, dt, 9); m.x = cl(m.x, -10, 10);
        const gap = m.x - a.x; if (Math.hypot(gap, dz) < .5) m.x += Math.sign(gap || 1) * dt * 1.5;
      } else if (m.st === "slide") {
        m.at += dt; const v = lerp(9.6, 6, m.at / .5); m.x += m.dx * v * dt; m.z += m.dz * v * dt; m.vx = m.vz = 0;
        const fx = m.x + m.dx * .85, fz = m.z + m.dz * .85;
        if (Math.hypot(fx - w.ball.x, fz - w.ball.z) < w.reach) { w.loose = { vx: m.dx * 9 + (m.x > a.x ? -3 : 3), vz: -1 + m.dz * 2, vy: 2.6 }; return finish(w, true, "TACLE PARFAIT !"); }
        if (Math.hypot(fx - a.x, fz - a.z) < .38 || Math.hypot(m.x - a.x, m.z - a.z) < .4) { w.foul = true; return finish(w, false, "FAUTE !"); }
        if (m.at > .5) { if (w.tries > 1) return finish(w, false, "IL T'EFFACE"); m.st = "up"; m.at = 0; ev(w, "rate"); }
      } else { m.at += dt; if (m.at > .55) { m.st = "run"; m.vz = -4; } }
      if (a.z < 8.5) { const s = a.x > 0 ? -1 : 1; w.loose = { vx: s * 9, vz: -22, vy: 3.2 }; w.fired = w.t; finish(w, false, "TROP TARD : IL FRAPPE !"); }
    },
    bodies(w, T, e) {
      const m = w.me, a = w.att, A = {};
      if (m.st === "slide") A.me = m.at < 1.3 ? { x: m.x, z: m.z, ry: m.ry, anim: "tacle_glisse", time: Math.min(.32 + m.at * 1.05, 1.7), fade: 60 } : { x: m.x, z: m.z, ry: m.ry, anim: "relevement", time: Math.min(m.at - 1.3, 1.6), fade: 160 };
      else if (m.st === "up") A.me = { x: m.x, z: m.z, ry: Math.PI, anim: "relevement", time: .7 + m.at * 1.6, fade: 100 };
      else A.me = runner(w.res ? { ...m, vx: 0, vz: 0 } : m, T, Math.PI);
      if (!w.res) A.me.ring = YOU;
      A.att = w.res && (w.foul || w.res.success) ? { x: a.x, z: a.z, ry: Math.PI, anim: "chute", time: Math.min(e, 1.4), fade: 60 } : w.fired != null ? { x: a.x, z: a.z, ry: Math.PI, anim: "frappe_course", time: Math.min(.42 + T - w.fired, 1.2), fade: 60 } : runner(a, T, Math.PI, .2);
      if (!w.res) { const g = tacle.good(w), behind = Math.abs(m.x - a.x) < .6 && m.z - a.z < 3.5; A.att.ring = { c: g ? "#4df08c" : behind ? "#ff4d3d" : "#ffffff", o: g ? 1 : .55, r: g ? 1.45 + .12 * Math.sin(T * 14) : 1.25 }; }
      A.gk = { x: cl(a.x * .3, -1.4, 1.4), z: 1, ry: 0, anim: "gb_attente", time: T, loop: true };
      return A;
    },
    camera(w, tall) { const m = w.me, a = w.att, z = Math.max(m.z, a.z + 1); return { p: [lerp(m.x, a.x, .3), tall ? 3.3 : 2.9, z + (tall ? 5.6 : 6)], l: [lerp(m.x, a.x, .6), .5, z - 7], fov: tall ? 60 : 50 }; }
  };

  /* ---------- le centre : lire la trajectoire, se placer dessous, sauter au bon moment ---------- */
  // LEAP : le temps entre l'appui et le sommet du saut
  const LEAP = .3;
  function crossCreate(o) {
    const k = o.kind, s = Math.random() < .5 ? -1 : 1, gb = k === "aerien", up = k === "tete";
    const w = base(o, { phase: "wait", side: s, from: { x: s * rnd(17, 20), z: up ? 1.5 : rnd(8, 13) }, to: gb ? { x: rnd(-3.6, 3.6), z: rnd(3.2, 5.6) } : { x: rnd(-4, 4), z: up ? rnd(5.5, 8) : rnd(5.5, 9) }, jumpAt: null, jumps: 0, mark: 0 });
    w.at = .7; w.T = rnd(2, 2.35) - w.pr * .15; w.hc = gb ? 2.55 : 2.2;
    const c = lerp(w.e, w.v, .4); w.win = .062 + c * .12 - w.pr * .02; w.R = .72 + c * .5 - w.pr * .1; w.v = (gb ? 4.7 : 5.2) + w.s * .8;
    const a = rnd(-.9, .9) + (up ? 0 : Math.PI), d = rnd(4.2, 5.4);
    w.me = gb ? body(0, .9, {}) : body(cl(w.to.x + Math.sin(a) * d, -8, 8), Math.max(1.6, w.to.z + Math.cos(a) * d), {});
    w.att = body(w.to.x - s * rnd(2.5, 4), w.to.z + (up ? -1.5 : rnd(2.5, 4)), {});
    w.gk = { x: up ? (Math.random() < .5 ? -1 : 1) * 1.25 : 0 }; w.kick = { ...w.from };
    w.ball = { x: w.from.x, y: .11, z: w.from.z }; w.look = 0; return w;
  }
  function crossAct(w) {
    const T0 = w.at + w.T; if (w.res || w.jumpAt != null && w.t - w.jumpAt < .75) return;
    w.jumpAt = w.t; w.jumps++; w.err = w.t + LEAP - T0; ev(w, "saut");
    if (w.err < -w.win * 2) ev(w, "tot");
  }
  function crossStep(w, dt) {
    const m = w.me, a = w.att, k = w.kind, hit = w.at + w.T; w.t += dt;
    const air = w.jumpAt != null && w.t - w.jumpAt < .62;
    if (w.steer) { w.look = Math.sign(w.steer); w.lookAt = w.t; }
    if (!w.res) {
      if (w.t >= w.at && w.phase === "wait") { w.phase = "run"; ev(w, "centre"); }
      if (w.phase === "run") { const l = Math.hypot(w.steer, w.steerZ) || 1, v = air ? 0 : w.v * Math.min(1, l); drive(m, w.steer / l * v, w.steerZ / l * v, dt, air ? 3 : 10); m.x = cl(m.x, -10, 10); m.z = cl(m.z, .5, 15);
        const want = { x: w.to.x + .85 * w.side, z: w.to.z + (k === "tete" ? -.35 : .2) }, left = hit - w.t; if (left < 1.5) goTo(a, want.x, want.z, 5.4, dt); }
      // une aide légère : tout près du point de chute, tes appuis t'y amènent
      const d = Math.hypot(m.x - w.to.x, m.z - w.to.z); if (d < w.R && !air) { m.x += (w.to.x - m.x) * dt * 2.2; m.z += (w.to.z - m.z) * dt * 2.2; }
      const u = cl((w.t - w.at) / w.T, 0, 1);
      w.ball = { x: lerp(w.from.x, w.to.x, u), y: lerp(.11, w.hc, u) + Math.sin(Math.PI * u) * 4.2, z: lerp(w.from.z, w.to.z, u) };
      if (w.t >= hit) {
        const e = w.jumpAt != null && w.t - w.jumpAt < .7 ? Math.abs(w.err) : 9, clean = e < w.win && d < w.R, near = e < w.win * 1.7 && d < w.R * 1.5;
        w.hitT = w.t; w.clean = clean; w.near = near; const P = { ...w.ball };
        const go = (x, y, z, T) => { w.out = { p: P, x, y, z, T }; };
        if (k === "aerien") {
          if (clean) { w.held = true; finish(w, true, "CAPTÉ !"); } else if (near) { go(-w.side * 9, .11, 15, .9); finish(w, true, "BOXÉ DES POINGS !"); }
        } else if (k === "tete_def") {
          if (clean) { go(rnd(-7, 7), .11, 26, 1.1); finish(w, true, "DÉGAGÉ !"); } else if (near) { go(-w.side * 14, .11, 6, .9); finish(w, true, "DÉVIÉ DE JUSTESSE !"); }
        } else if (clean || near) {
          const free = -Math.sign(w.gk.x), dir = w.lookAt != null && w.t - w.lookAt < .6 ? w.look : free * (Math.random() < .6 ? 1 : -1);
          w.dir = dir; const x = dir * rnd(2.3, 3.1), good = clean && (dir === free || Math.random() < .35);
          go(good ? x : dir * 1.6, good ? rnd(.4, 1.7) : 1, good ? -.6 : .8, .42); w.save = !good; ev(w, "frappe");
          finish(w, good, good ? "BUT DE LA TÊTE !" : "ARRÊTÉ PAR LE GARDIEN");
        }
        if (!w.res) { w.lost = true; if (k === "tete") { go(w.side * 10, .11, 18, 1); } else go(cl(-w.side * 2.4, -3, 3), .8, -.6, .45);
          finish(w, false, d > w.R * 1.5 ? "MAL PLACÉ" : w.jumpAt == null ? "TROP TARD" : w.err < 0 ? "SAUT TROP TÔT" : "TROP TARD"); }
      }
      return;
    }
    m.vx *= 1 - 5 * dt; m.vz *= 1 - 5 * dt;
    // battu, il s'écarte : la fin du geste est pour toi
    if (w.t - w.hitT > .5) goTo(a, w.to.x + w.side * 5, w.to.z + (k === "tete" ? -1 : 4), 3, dt);
    const q = w.t - w.hitT;
    if (w.held) { const y = q < .5 ? lerp(w.hc, 1.15, smooth(q / .5)) : 1.15; w.ball = { x: lerp(w.ball.x, m.x, .2), y, z: lerp(w.ball.z, m.z + .36, .2) }; }
    else if (w.out) { const o = w.out, u = q / o.T; if (u < 1) w.ball = { x: lerp(o.p.x, o.x, u), y: Math.max(.11, lerp(o.p.y, o.y, u) + Math.sin(Math.PI * u) * (o.T > .6 ? 2.6 : 0)), z: lerp(o.p.z, o.z, u) }; else w.ball.y = Math.max(.11, w.ball.y - 4 * dt); }
  }
  function crossBodies(w, T, e) {
    const m = w.me, a = w.att, k = w.kind, A = {}, hit = w.at + w.T, gb = k === "aerien", j = w.jumpAt != null ? T - w.jumpAt : 9;
    const look = Math.atan2(w.ball.x - m.x, w.ball.z - m.z), toGoal = Math.atan2(-m.x, -m.z);
    if (j < 1 && gb) A.me = { x: m.x, z: m.z, y: Math.sin(Math.PI * cl(j / .6, 0, 1)) * .35, ry: cl(look, -1, 1), anim: "gb_arret_haut", time: .35 + j * 1.55, fade: 70 };
    else if (j < .85) A.me = { x: m.x, z: m.z, ry: k === "tete" ? toGoal : cl(look, -.9, .9), anim: "tete_saut", time: .1 + j, fade: 60 };
    else { A.me = runner(m, T, look); if (gb && A.me.anim === "attente") A.me.anim = "gb_attente"; }
    if (w.held && e > .5) Object.assign(A.me, { ry: 0, anim: "gb_attente", time: T, loop: true });
    if (!w.res) A.me.ring = YOU;
    // le vis-à-vis saute aussi
    const aj = T - hit + .36;
    A.att = aj > 0 && aj < .9 ? { x: a.x, z: a.z, ry: k === "tete" ? 0 : Math.PI, anim: "tete_saut", time: .04 + aj, fade: 60 } : runner(a, T, facing(a, w.ball), .3);
    // le centreur
    const kt = T - w.at + .42; A.wing = { x: w.kick.x + w.side * .3, z: w.kick.z + .5, ry: facing(w.kick, w.to), anim: kt > 0 && kt < 1.2 ? "frappe_course" : "attente", time: kt > 0 && kt < 1.2 ? kt : T, loop: !(kt > 0 && kt < 1.2), fade: 90 };
    // le gardien qui n'est pas toi
    if (!gb) { A.gk = { x: w.gk.x, z: 1, ry: 0, anim: "gb_attente", time: T, loop: true };
      if (w.out && w.out.z < 2 && k === "tete") { const x = w.save ? w.out.x : w.gk.x + Math.sign(w.out.x - w.gk.x) * 1.5, sd = x - w.gk.x; A.gk.dive = { name: Math.abs(sd) < .8 ? "gb_arret" : sd > 0 ? "gb_plongeon_g" : "gb_plongeon_d", x, y: 1, u: (T - w.hitT) / .4, after: T - w.hitT - .4 }; } }
    return A;
  }
  function crossCamera(w, tall) {
    const m = w.me, c = w.to, late = smooth((w.t - w.at) / w.T), fx = lerp(m.x, c.x, .5) + (tall ? 0 : (w.ball.x - m.x) * .16 * (1 - late)), far = Math.max(m.z, c.z);
    return { p: [fx * .8, tall ? 5.4 : 4.6, far + (tall ? 10 : 9)], l: [fx, 1.1, Math.min(m.z, c.z) - 1.5], fov: tall ? 58 : 46 };
  }
  // le cercle de chute, et l'anneau qui se referme dessus : vert, c'est le moment de sauter
  function crossOverlay(w, c, P) {
    if (w.t < w.at || w.res) return;
    const left = w.at + w.T - LEAP - w.t, on = Math.abs(left) < w.win, col = on ? "#4df08c" : "#ffd84a";
    const ring = (r, lw, st) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = P(w.to.x + Math.cos(a) * r, .04, w.to.z + Math.sin(a) * r); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.lineWidth = lw; c.strokeStyle = st; c.stroke(); };
    ring(w.R, 7, "rgba(6,20,12,.45)"); ring(w.R, 4, col); c.fillStyle = on ? "rgba(77,240,140,.35)" : "rgba(255,216,74,.16)"; c.fill();
    if (left > 0) ring(w.R + left * 1.7, 5, on ? "#4df08c" : "rgba(255,255,255,.85)");
    if (w.kind === "tete") { const s = -Math.sign(w.gk.x), a = P(s * 2.5, 1.2, 0), k = .55 + .45 * Math.sin(w.t * 9); c.beginPath(); c.arc(a.x, a.y, 15, 0, 7); c.lineWidth = 5; c.strokeStyle = `rgba(77,240,140,${k})`; c.stroke(); }
  }
  const cross = (x) => ({ free: true, front: true, button: "Sauter", start: "Lis la trajectoire…", create: crossCreate, act: crossAct, step: crossStep, bodies: crossBodies, camera: crossCamera, overlay: crossOverlay, ...x });
  const aerien = cross({
    cast: [{ id: "me", team: "us", you: true, gk: true }, { id: "att", team: "them", number: 9 }, { id: "wing", team: "them", number: 7 }],
    help: { touch: "Le ballon arrive dans ta surface. Glisse le doigt pour courir jusqu'au cercle, puis saute quand l'anneau devient vert.", keys: "Le ballon arrive dans ta surface. Flèches (ou souris) pour courir jusqu'au cercle, puis Espace ou clic quand l'anneau devient vert." }
  });
  const teteDef = cross({
    cast: [{ id: "me", team: "us", you: true }, { id: "att", team: "them", number: 9 }, { id: "wing", team: "them", number: 7 }, { id: "gk", team: "us", gk: true, number: 1 }],
    help: { touch: "Centre dans ta surface. Glisse le doigt pour courir jusqu'au cercle, puis saute quand l'anneau devient vert, avant leur attaquant.", keys: "Centre dans ta surface. Flèches (ou souris) pour courir jusqu'au cercle, puis Espace ou clic quand l'anneau devient vert." }
  });
  const tete = cross({
    front: false,
    cast: [{ id: "me", team: "us", you: true }, { id: "att", team: "them", number: 4 }, { id: "wing", team: "us", number: 7 }, { id: "gk", team: "them", gk: true, number: 1 }],
    help: { touch: "Corner pour ton équipe. Glisse le doigt pour courir jusqu'au cercle, saute quand l'anneau devient vert, puis pousse du côté libre du but.", keys: "Corner pour ton équipe. Flèches (ou souris) pour courir jusqu'au cercle, puis Espace ou clic quand l'anneau devient vert, puis ← ou → vers le côté libre du but." }
  });

  /* ---------- la passe : balle au pied, deux coéquipiers qui s'offrent, des lignes qui s'ouvrent et se ferment ---------- */
  const BALLV = 19;
  const passe = {
    button: "Faire la passe", noReplay: true, start: "Cherche la ligne verte !",
    help: { touch: "Glisse le doigt pour te décaler et ouvrir l'angle. Quand la ligne vers un coéquipier est verte, touche-le (ou le bouton). Le pressing arrive vite.", keys: "← → (ou la souris) pour te décaler et ouvrir l'angle. Quand la ligne vers un coéquipier est verte, clique dessus (ou Espace). Le pressing arrive vite." },
    cast: [{ id: "me", team: "us", you: true }, { id: "m0", team: "us", number: 7 }, { id: "m1", team: "us", number: 9 }, { id: "d0", team: "them", number: 6 }, { id: "d1", team: "them", number: 4 }, { id: "d2", team: "them", number: 5 }, { id: "gk", team: "them", gk: true, number: 1 }],
    create(o) {
      const w = base(o, { me: body(rnd(-1.5, 1.5), 36, { vz: -3 }), mates: [body(-6.5, 26, { ph: rnd(0, 6) }), body(6, 24, { ph: rnd(0, 6) })], bx: 0 });
      w.foes = [body(rnd(-2, 2), 27.5, {}), body(-3.4, 30, { ph: rnd(-.5, .5), sp: rnd(1.6, 2.1) }), body(3.2, 29.5, { ph: Math.PI + rnd(-.5, .5), sp: rnd(1.6, 2.1) })];
      w.reach = lerp(1.2, .95, w.v) + w.pr * .1; w.press = 2.5 + w.pr * .5 - w.v * .4; w.lanes = [false, false]; return w;
    },
    // où le coéquipier recevra le ballon, et le défenseur qui peut couper la ligne
    lane(w, i) {
      const b = w.ball, q = w.mates[i], T = Math.hypot(q.x - b.x, q.z - b.z) / BALLV, x = q.x + q.vx * T, z = q.z + q.vz * T - .3, l = Math.hypot(x - b.x, z - b.z) || 1; let cut = null;
      w.foes.forEach((d, j) => { const u = cl(((d.x - b.x) * (x - b.x) + (d.z - b.z) * (z - b.z)) / (l * l), 0, 1); if (u < .04) return; const px = b.x + (x - b.x) * u, pz = b.z + (z - b.z) * u, t = l * u / BALLV;
        if (Math.hypot(d.x + d.vx * t * .6 - px, d.z + d.vz * t * .6 - pz) < w.reach && (!cut || u < cut.u)) cut = { j, u, x: px, z: pz }; });
      return { x, z, T: l / BALLV, cut };
    },
    act(w, at) {
      if (w.res || w.pass) return;
      let i = w.lanes[0] === w.lanes[1] ? (w.steer < 0 ? 0 : w.steer > 0 ? 1 : 0) : w.lanes[0] ? 0 : 1;
      if (at && at.x != null) { const d = w.mates.map(q => Math.hypot(q.x - at.x, q.z - at.z)); if (Math.min(...d) < 4) i = d[0] < d[1] ? 0 : 1; }
      const L = passe.lane(w, i);
      w.pass = { ...L, i, t: 0, from: { ...w.ball }, end: L.cut ? L.cut.u : 1 }; ev(w, "frappe");
    },
    step(w, dt) {
      const m = w.me; w.t += dt;
      const slow = w.res ? .15 : w.pass ? .6 : 1;
      if (w.res) { m.vx *= 1 - 4 * dt; m.vz *= 1 - 4 * dt; }
      drive(m, w.steer * 4.4 * slow, -2.9 * slow, dt, 8); m.x = cl(m.x, -9, 9);
      w.mates.forEach((q, i) => { const s = i ? 1 : -1, tx = s * 6.6 + Math.sin(w.t * 1.15 + q.ph) * 2.4, tz = Math.max(13.5, m.z - 10 - 1.6 * Math.sin(w.t * .9 + q.ph * 2)); if (w.pass && w.pass.i === i) goTo(q, w.pass.x, w.pass.z - (w.res ? .8 : 0), 5, dt); else goTo(q, tx, tz, 5, dt); });
      w.foes.forEach((d, j) => {
        if (!j) { const l = Math.hypot(m.x - d.x, m.z - d.z); goTo(d, m.x, m.z, w.res || w.pass ? 0 : l > 7 ? 1.8 : w.press, dt); return; }
        // les deux autres coupent les lignes, mais n'y sont jamais longtemps
        const q = w.mates[j - 1], u = .52, dx = q.x - m.x, dz = q.z - m.z, l = Math.hypot(dx, dz) || 1, o = Math.sin(w.t * d.sp + d.ph) * lerp(1.75, 2.1, w.v);
        if (w.pass && w.pass.cut && w.pass.cut.j === j) goTo(d, w.pass.cut.x, w.pass.cut.z, 6, dt); else goTo(d, m.x + dx * u - dz / l * o, m.z + dz * u + dx / l * o, 5.2, dt);
      });
      if (!w.pass) {
        w.bx += ((m.vx || 0) * .075 - w.bx) * Math.min(1, dt * 14);
        w.ball = { x: m.x + .1 + w.bx, y: .11, z: m.z - .55 - .25 * Math.abs(Math.sin(w.t * Math.PI / .6)) };
        w.lanes = [0, 1].map(i => !passe.lane(w, i).cut);
        if (Math.hypot(w.foes[0].x - m.x, w.foes[0].z - m.z) < .95) finish(w, false, "PRESSING : BALLON PERDU");
        return;
      }
      const p = w.pass; p.t += dt; const u = Math.min(p.end, p.t / p.T);
      if (!w.res) { w.ball = { x: lerp(p.from.x, p.x, u), y: .11 + Math.sin(Math.PI * u) * .25, z: lerp(p.from.z, p.z, u) }; if (u >= p.end) { if (p.cut) finish(w, false, "INTERCEPTÉ"); else finish(w, true, "PASSE PARFAITE !"); } }
      else { const q = p.cut ? w.foes[p.cut.j] : w.mates[p.i]; w.ball = { x: lerp(w.ball.x, q.x, .15), y: .11, z: lerp(w.ball.z, q.z - (p.cut ? -.6 : .7), .15) }; }
    },
    bodies(w, T, e) {
      const A = {}, p = w.pass, k = p ? p.t + .4 : 0;
      A.me = p && k < 1.15 ? { x: w.me.x, z: w.me.z, ry: facing(w.me, p), anim: "frappe", time: Math.min(.55, .2 + p.t), fade: 60 } : runner(w.res ? { ...w.me, vx: 0, vz: 0 } : w.me, T, Math.PI);
      if (!w.res) A.me.ring = YOU;
      w.mates.forEach((q, i) => { const a = A["m" + i] = runner(q, T, facing(q, w.me), i); if (!p) a.ring = { c: w.lanes[i] ? "#4df08c" : "#ffffff", o: w.lanes[i] ? 1 : .5, r: 1.2 }; });
      w.foes.forEach((d, j) => { A["d" + j] = runner(d, T, facing(d, w.ball), j * .3); });
      if (w.res && e > .5) { const q = A["m" + p?.i]; if (w.res.success && q) Object.assign(q, { anim: "attente", loop: true, cheer: true, ry: 0 }); }
      A.gk = { x: cl(w.ball.x * .12, -1, 1), z: 1, ry: 0, anim: "gb_attente", time: T, loop: true };
      return A;
    },
    camera(w, tall) { const m = w.me, p = w.pass;
      // la passe partie, la caméra file avec elle vers celui qui la reçoit
      if (p) { const u = smooth((p.t - .05) / 1), q = p.cut ? w.foes[p.cut.j] : w.mates[p.i]; return { p: [lerp(m.x * .8, q.x * .82, u), lerp(tall ? 5.2 : 4.2, 2.6, u), lerp(m.z + 6.6, q.z + 7, u)], l: [lerp(m.x * .45, q.x, u), lerp(.3, 1, u), lerp(m.z - 8, q.z, u)], fov: lerp(tall ? 66 : 52, tall ? 56 : 44, u) }; }
      return { p: [m.x * .8, tall ? 5.2 : 4.2, m.z + (tall ? 7.6 : 6.6)], l: [m.x * .45, .3, m.z - 8], fov: tall ? 66 : 52 }; },
    overlay(w, c, P) {
      if (w.res || w.pass) return;
      [0, 1].forEach(i => { const L = passe.lane(w, i), on = !L.cut, a = P(w.ball.x, .05, w.ball.z), b = P(L.x, .05, L.z); c.lineCap = "round"; c.setLineDash(on ? [] : [4, 14]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = on ? 11 : 5; c.strokeStyle = on ? "rgba(77,240,140,.75)" : "rgba(255,110,95,.6)"; c.stroke(); c.setLineDash([]); });
    }
  };

  /* ---------- la transversale : maintenir pour allonger, lâcher quand le ballon tombera dans la course de l'ailier ---------- */
  const transversale = {
    button: "Maintenir", noReplay: true, start: "Maintiens, puis lâche dans sa course !", hold: true,
    help: { touch: "Ton ailier file de l'autre côté. Maintiens le doigt pour allonger la passe, lâche quand le cercle devient vert dans sa course. Le pressing arrive vite.", keys: "Ton ailier file de l'autre côté. Maintiens Espace (ou le clic) pour allonger la passe, lâche quand le cercle devient vert dans sa course. Le pressing arrive vite." },
    cast: [{ id: "me", team: "us", you: true }, { id: "m0", team: "us", number: 7 }, { id: "d0", team: "them", number: 8 }, { id: "d1", team: "them", number: 3 }, { id: "gk", team: "them", gk: true, number: 1 }],
    create(o) {
      const s = Math.random() < .5 ? -1 : 1, w = base(o, { side: s, me: body(-s * 11, 40, {}), wing: body(s * 11, 31, { vz: -3 }), press: body(-s * 5, 29, {}), back: body(s * 9, 23, {}), pow: null });
      w.fly = 1.55; w.tol = 1.7 + w.e * 1.7 - w.pr * .5; w.vp = 2.3 + w.pr * .4 - w.v * .3; w.rate = 1 / (1.5 + w.s * .35); return w;
    },
    // le point de rendez-vous : là où sera l'ailier à la retombée ; la puissance donne la longueur sur cette ligne
    drop(w) { const q = w.wing, x = q.x, z = Math.max(9, q.z - 4.3 * w.fly), dx = x - w.ball.x, dz = z - w.ball.z, d = Math.hypot(dx, dz), L = lerp(9, 42, cl(w.pow ?? 0, 0, 1)); return { x: w.ball.x + dx / d * L, z: w.ball.z + dz / d * L, off: L - d, tx: x, tz: z, d }; },
    act(w, at, release) {
      if (w.res || w.pass) return;
      if (!release) { if (w.pow == null) w.pow = 0; return; }
      if (w.pow == null) return;
      if (w.pow < .08) { w.pow = null; return; }
      const p = transversale.drop(w); w.pass = { ...p, t: 0, from: { ...w.ball }, ok: Math.abs(p.off) < w.tol }; ev(w, "frappe");
    },
    step(w, dt) {
      w.t += dt; const m = w.me, q = w.wing, p = w.pass;
      if (w.pow != null && !p) w.pow = Math.min(1, w.pow + dt * w.rate);
      if (p && p.t > .5) goTo(q, p.ok ? p.x : p.tx, p.ok ? p.z - (w.res ? .8 : 0) : p.tz, 6, dt); else drive(q, 0, q.z > 12 ? -4.3 : -1, dt);
      drive(m, 0, w.pow == null && !p ? -1.2 : 0, dt);
      if (!p) { goTo(w.press, m.x, m.z, w.vp + 1.2, dt); w.ball = { x: m.x + .1, y: .11, z: m.z - .6 }; if (Math.hypot(w.press.x - m.x, w.press.z - m.z) < 1) finish(w, false, "PRESSING : BALLON PERDU"); }
      else goTo(w.press, m.x, m.z, w.res ? 0 : 1, dt);
      goTo(w.back, p && !p.ok && p.off < 0 ? p.x : q.x - w.side * 1.8, p && !p.ok && p.off < 0 ? p.z : q.z - 2.6, 5.2, dt);
      if (p) {
        p.t += dt; const u = p.t / w.fly;
        if (u < 1) w.ball = { x: lerp(p.from.x, p.x, u), y: .11 + Math.sin(Math.PI * u) * 7.5, z: lerp(p.from.z, p.z, u) };
        else { if (!w.res) finish(w, p.ok, p.ok ? "TRANSVERSALE PARFAITE !" : p.off < 0 ? "TROP COURTE : INTERCEPTÉE" : "TROP LONGUE : EN TOUCHE");
          const g = p.ok ? q : p.off < 0 ? w.back : null, k = Math.min(1, dt * 6); if (g) w.ball = { x: lerp(w.ball.x, g.x, k), y: .11, z: lerp(w.ball.z, g.z - .7, k) }; else { w.ball = { x: w.ball.x + w.side * 7 * dt, y: .11 + Math.abs(Math.sin((p.t - w.fly) * 5)) * .6 * Math.max(0, 1 - (p.t - w.fly)), z: w.ball.z - 3 * dt }; } }
      }
    },
    bodies(w, T, e) {
      const p = w.pass, m = w.me, A = {}, ry = facing(m, p || transversale.drop(w));
      A.me = p && p.t < 1 ? { x: m.x, z: m.z, ry, anim: "frappe_course", time: .4 + p.t, fade: 60 } : { x: m.x, z: m.z, ry, tilt: w.pow != null && !p ? -.12 * w.pow : 0, anim: "attente", time: T, loop: true, fade: 200 };
      if (!w.res) A.me.ring = YOU;
      A.m0 = runner(w.wing, T, facing(w.wing, m)); if (!w.res) A.m0.ring = { c: "#ffffff", o: .7, r: 1.2 };
      if (w.res && w.res.success && e > .5) Object.assign(A.m0, { anim: "attente", loop: true, cheer: true, ry: facing(w.wing, m) });
      A.d0 = runner(w.press, T, facing(w.press, m), .2); A.d1 = runner(w.back, T, facing(w.back, w.ball), .4);
      A.gk = { x: 0, z: 1, ry: 0, anim: "gb_attente", time: T, loop: true };
      return A;
    },
    camera(w, tall) {
      const m = w.me, q = w.wing, dx = q.x - m.x, dz = q.z - m.z - 4, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      if (w.pass && w.pass.t > .25) { const b = w.ball, u = smooth((w.pass.t - .25) / 1.1); return { p: [lerp(m.x - ux * 6, w.pass.tx - ux * 13, u), lerp(3.6, 4.6, u), lerp(m.z - uz * 6, w.pass.tz - uz * 13 + 2, u)], l: [lerp(b.x, w.pass.tx, u), Math.max(.6, b.y * .6), lerp(b.z, w.pass.tz, u)], fov: tall ? 58 : 46 }; }
      return { p: [m.x - ux * 6 - uz * 1.1, tall ? 4.4 : 3.8, m.z - uz * 6 + ux * 1.1], l: [m.x + ux * 14, .3, m.z + uz * 14], fov: tall ? 52 : 38 };
    },
    overlay(w, c, P) {
      if (w.res || w.pass) return;
      const p = transversale.drop(w), on = w.pow != null && Math.abs(p.off) < w.tol, col = on ? "#4df08c" : w.pow == null ? "rgba(255,255,255,.7)" : "#ffd84a";
      const ring = (x, z, r, lw, st, fill) => { c.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832, q = P(x + Math.cos(a) * r, .04, z + Math.sin(a) * r); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = lw; c.strokeStyle = st; c.stroke(); };
      // sa course, puis le rendez-vous
      const a = P(w.wing.x, .05, w.wing.z), b = P(p.tx, .05, p.tz); c.setLineDash([6, 10]); c.lineWidth = 4; c.strokeStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
      ring(p.tx, p.tz, w.tol, 3, "rgba(255,255,255,.75)");
      if (w.pow != null) {
        ring(p.x, p.z, 1.3, 6, col, on ? "rgba(77,240,140,.45)" : "rgba(255,216,74,.35)");
        c.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 24, q = P(lerp(w.ball.x, p.x, u), .1 + Math.sin(Math.PI * u) * 5.5 * cl(w.pow * 1.3, 0, 1), lerp(w.ball.z, p.z, u)); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }
        c.setLineDash([3, 14]); c.lineCap = "round"; c.lineWidth = 6; c.strokeStyle = col; c.stroke(); c.setLineDash([]);
      }
    }
  };
  return { tacle, aerien, tete, tete_def: teteDef, passe, transversale };
})();
