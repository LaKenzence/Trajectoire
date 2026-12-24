// Trajectoire · L'action jouée en direct : tu diriges ton joueur balle au pied, tu crochètes, tu frappes
// Remplace, quand la 3D est là, le dribble et la frappe de loin de duel.js (qui restent en repli, en 2D).
// Tout est en mètres et en secondes : le but adverse est à z = 0, tu pars de z ≈ 34 et tu cours vers lui ; x va de gauche
// (négatif) à droite. `World` contient les règles, sans aucun dessin (on peut donc les simuler) ; `Action` fait le reste.
// Les autres gestes (tacle, sortie, têtes, passe, transversale) ont leurs règles dans gestes.js, les coups de pied arrêtés
// dans arrets.js ; tous passent par le même écran.
// Action.play({kind, skill, pressure, finish, …}) renvoie une promesse {success, goal, skipped}.
const ACTION_KINDS = ["dribble", "frappe", ...Object.keys(Gestes), ...Object.keys(Arrets), "shootout"];
const World = (() => {
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const GW = 3.66, GH = 2.44, RUN = 6, STEER = 4.4, BURST = 7, BURST_T = .27, WIDE = 8;
  function create(o) {
    const s = cl(o.skill ?? .5, 0, 1), v = Foe.ease(o), pr = cl(o.pressure || 0, 0, 1), shotOnly = o.kind === "frappe";
    const w = {
      kind: o.kind, finish: shotOnly || o.finish !== false, t: 0, phase: "run", // run, shoot, flight, over
      me: { x: rnd(-1.5, 1.5), z: shotOnly ? 31 : 35, vx: 0, side: 0, burst: 0, cool: 0, dir: 0, bx: 0 }, steer: 0,
      // le temps d'annonce d'un défenseur (il s'abaisse avant de se jeter) et son allonge dépendent de son niveau, ta précision du tien
      tell: lerp(.36, .6, v) - pr * .07, reach: lerp(.92, .46, v) + pr * .06, track: lerp(3.7, 2.7, v) + pr * .4,
      aimErr: lerp(.62, .16, s) + pr * .22, keep: lerp(1.12, .86, v) + pr * .06,
      defs: (shotOnly ? [22.5, 15.5] : [26, 18]).map((z, i) => ({ x: rnd(-2.5, 2.5) * (i ? 1 : .6), z, st: "wait", at: 0, vx: 0, vz: 0, tx: 0, tz: 0 })),
      gk: { x: 0, z: .7, dive: null }, ball: { x: 0, y: .11, z: 0 }, shot: null, beaten: 0, events: [], res: null, shootT: 0
    };
    return w;
  }
  const ev = (w, n, d) => w.events.push({ n, ...d });
  // le crochet : une poussée de deux mètres sur le côté ; il faut un instant avant le suivant
  function crochet(w, dir) {
    const m = w.me;
    if ((w.phase !== "run" && w.phase !== "shoot") || m.cool > 0 || !dir) return false;
    m.burst = BURST_T; m.cool = .62; m.dir = Math.sign(dir); ev(w, "crochet", { dir: m.dir });
    return true;
  }
  // la frappe : x, y du point visé sur le plan du but ; le pied tremble selon ton niveau et la pression du moment
  function shoot(w, x, y) {
    if (w.shot || (w.phase !== "run" && w.phase !== "shoot") || !w.finish) return false;
    const m = w.me, d = Math.hypot(m.z, x - m.x), near = w.defs.some(q => q.st !== "down" && Math.hypot(q.x - m.x, q.z - m.z) < 1.8);
    const err = w.aimErr * (.55 + d / 26) * (near ? 1.35 : 1), g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const tx = x + g() * err, ty = Math.max(.12, y + g() * err * .55), T = .13 + d / (d > 17 ? 27 : 23);
    const from = { x: m.x + .1, z: m.z - .75 };
    /** @type {any} */ const sh = w.shot = { x: tx, y: ty, aim: { x, y }, from, T, t: 0, hit: false, wind: .17, out: null, d };
    // un défenseur debout devant toi, dans l'axe du ballon, contre une frappe basse
    for (const q of w.defs) {
      if (q.st === "down" || q.z > from.z - .3 || q.z < from.z - 5.5) continue;
      const u = (from.z - q.z) / from.z, bx = lerp(from.x, tx, u), by = ty * u + Math.sin(Math.PI * u) * d * .035;
      if (Math.abs(bx - q.x) < .5 && by < 1.85) { sh.out = "contre"; sh.cut = u; }
    }
    const inside = Math.abs(tx) < GW - .06 && ty < GH - .06, post = !inside && Math.abs(tx) < GW + .14 && ty < GH + .16;
    if (!sh.out) {
      if (post) sh.out = "poteau"; else if (!inside) sh.out = ty >= GH ? "dessus" : "cote";
      else {
        // le gardien : il couvre d'autant plus de but que le ballon met de temps à arriver
        const cover = (.8 + Math.max(0, T - .24) * 2) * w.keep, gx = Math.abs(tx - w.gk.x), gy = Math.max(0, ty - 1.25) * 1.05;
        sh.out = Math.hypot(gx, gy) < cover ? "arret" : "but";
      }
    }
    w.gk.dive = { x: sh.out === "but" ? w.gk.x + Math.sign(tx - w.gk.x || 1) * Math.min(Math.abs(tx - w.gk.x) - .45, 2.6) : cl(tx, -GW - .3, GW + .3), y: Math.min(ty, 2.3), at: w.t + sh.wind + Math.min(.22, T * .4) };
    w.phase = "flight"; ev(w, "frappe");
    return true;
  }
  function finish(w, ok, why, goal) { if (w.res) return; w.phase = "over"; w.res = { success: ok, why, goal: goal ?? null, at: w.t }; ev(w, ok ? "gagne" : "perdu", { why }); }

  function step(w, dt) {
    w.t += dt;
    const m = w.me, run = w.phase === "run" || w.phase === "shoot";
    if (run) {
      m.cool = Math.max(0, m.cool - dt);
      const want = w.steer * STEER; m.vx += (want - m.vx) * Math.min(1, dt * 9);
      let vx = m.vx;
      if (m.burst > 0) { vx = m.dir * BURST + m.vx * .2; m.burst -= dt; if (m.burst <= 0) m.vx = m.dir * 1.2; }
      const x0 = m.x; m.x = cl(m.x + vx * dt, -WIDE, WIDE); m.side = (m.x - x0) / dt;
      const sp = RUN * (m.burst > 0 ? .82 : w.phase === "shoot" ? .82 : 1) * (w.kind === "frappe" ? .8 : 1);
      m.z -= sp * dt;
      // le ballon part devant à chaque touche et précède le crochet
      const touch = .55 + .42 * Math.abs(Math.sin(w.t * Math.PI / .54));
      m.bx += (m.side * .075 - m.bx) * Math.min(1, dt * 14);
      w.ball = { x: m.x + .1 + m.bx, y: .11, z: m.z - touch };
    }
    // ---- les défenseurs ----
    w.defs.forEach((d, i) => {
      if (d.st === "down") { d.at += dt; d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= 1 - 3 * dt; d.vz *= 1 - 3 * dt; return; }
      if (!run) { d.vx = d.vz = 0; if (d.st === "lunge") { d.at += dt; if (d.at > .5) d.st = "down", d.at = 0; } return; }
      const dz = m.z - d.z;
      if (d.st === "wait") {
        const lead = i === w.beaten, tx = cl(lead ? m.x + m.vx * .45 : m.x * .75, -7.8, 7.8), v = w.track * (lead ? 1.15 : .9);
        const nvx = cl((tx - d.x) * 4, -v, v); d.vx += (nvx - d.vx) * Math.min(1, dt * 7);
        // il vient à ta rencontre, puis recule en face de toi avant de se jeter
        const nvz = !lead ? 0 : dz > 8 ? 1.6 : dz > 5 ? .4 : -2.4; d.vz += (nvz - d.vz) * Math.min(1, dt * 6);
        d.x += d.vx * dt; d.z += d.vz * dt;
        if (dz < 5.1 && dz > -.2) { if (Math.abs(m.x - d.x) < 3.4) {
          // il penche d'un côté (celui où tu vas, sinon au hasard) : le passage est de l'autre
          d.st = "tell"; d.at = 0; d.lean = m.x > WIDE - 2.6 ? 1 : m.x < 2.6 - WIDE ? -1 : Math.abs(m.vx) > 1 ? Math.sign(m.vx) : Math.random() < .5 ? -1 : 1; ev(w, "annonce", { i });
        } }
        if (dz <= -.2) { d.st = "down"; d.late = true; d.at = 0; d.vz = -2; w.beaten++; ev(w, "efface", { i }); }
      } else if (d.st === "tell") {
        d.at += dt; const v = w.track * .6; d.x += cl((m.x - d.x) * 4, -v, v) * dt; d.z -= 2 * dt;
        if (d.at >= w.tell) {
          // il se jette là où ta course t'emmène ; un crochet, lui, ne se devine pas
          d.st = "lunge"; d.at = 0; d.tx = m.x + m.vx * .2 + d.lean * .3; d.tz = m.z - RUN * .24;
          const l = Math.hypot(d.tx - d.x, d.tz - d.z) || 1, sp = cl(l / .24, 3, 6); d.vx = (d.tx - d.x) / l * sp; d.vz = (d.tz - d.z) / l * sp; ev(w, "jette", { i });
        }
      } else if (d.st === "lunge") {
        // un crochet du côté où il penchait : il te suit
        if (m.burst > 0 && m.dir === d.lean) d.vx += (cl((m.x + m.dir * .5 - d.x) * 9, -9, 9) - d.vx) * Math.min(1, dt * 22);
        d.at += dt; d.x += d.vx * dt; d.z += d.vz * dt;
        if (Math.hypot(d.x - m.x, (d.z - m.z) * .8) < w.reach || Math.hypot(d.x - w.ball.x, d.z - w.ball.z) < w.reach * .5) { w.by = i; return finish(w, false, "TACLÉ !", false); }
        if (d.at > .42) { d.st = "down"; d.at = 0; w.beaten++; ev(w, "efface", { i, beau: true }); }
      }
    });
    if (w.phase === "run") {
      const done = w.kind === "dribble" && w.beaten >= w.defs.length;
      if (done && !w.finish) return finish(w, true, "IL EST PASSÉ !");
      if (w.finish && (done && m.z < 17 || w.kind === "frappe" && m.z < 28)) { w.phase = "shoot"; w.shootT = 0; ev(w, "tire"); }
    } else if (w.phase === "shoot") {
      w.shootT += dt;
      if (m.z < (w.kind === "frappe" ? 11 : 5.2)) finish(w, false, w.kind === "frappe" ? "TROP PRÈS : REPRIS" : "LE GARDIEN SORT !", false);
    }
    // le gardien se place sur l'axe du ballon, un peu avancé quand tu approches
    if (!w.gk.dive) { const k = cl((22 - m.z) / 22, 0, 1); w.gk.z = lerp(.6, 1.9, k); w.gk.x += (cl(m.x * .16, -1.1, 1.1) - w.gk.x) * Math.min(1, dt * 4); }
    if (w.shot) {
      const s = w.shot; s.t += dt;
      if (s.t < s.wind) { m.z -= 2.5 * dt; w.ball = { x: lerp(w.ball.x, s.from.x, .3), y: .11, z: lerp(w.ball.z, s.from.z, .3) }; s.from = { x: w.ball.x, z: w.ball.z }; return; }
      const u = (s.t - s.wind) / s.T, end = s.out === "contre" ? s.cut : s.out === "arret" ? 1 - w.gk.z / Math.max(3, s.from.z) : 1;
      const at = q => ({ x: lerp(s.from.x, s.x, q) + Math.sin(Math.PI * q) * (s.x - s.from.x > 0 ? -1 : 1) * Math.min(.5, s.d * .018), y: lerp(.11, s.y, q) + Math.sin(Math.PI * q) * s.d * .035, z: s.from.z * (1 - q) });
      if (u < end) w.ball = at(u);
      else {
        if (!s.hit) {
          s.hit = true; s.hitT = w.t; s.p = at(end); ev(w, s.out);
          if (s.out === "but") finish(w, true, "BUT !", true);
          else if (s.out === "cote" || s.out === "dessus") finish(w, false, s.out === "cote" ? "À CÔTÉ !" : "AU-DESSUS !", false);
          else finish(w, false, { contre: "CONTRÉ !", arret: "ARRÊTÉ PAR LE GARDIEN", poteau: "LE POTEAU !" }[s.out], false);
        }
        // après l'impact : au fond du filet, renvoyé, ou parti derrière
        const q = w.t - s.hitT, fall = y => Math.max(.11, y - 4.9 * q * q);
        if (s.out === "but") w.ball = { x: s.p.x, y: fall(s.p.y), z: -Math.min(1.25, q * 14) + Math.max(0, Math.min(.4, q - .15)) };
        else if (s.out === "cote" || s.out === "dessus") w.ball = { x: s.p.x + (s.x - s.from.x) / s.T * q * .8, y: Math.max(.11, s.p.y + (s.out === "dessus" ? 2 : 0) * q - 4 * q * q), z: -Math.min(q * 18, 4.7) };
        else { const k = s.out === "contre" ? 5 : s.out === "poteau" ? 9 : 4, sx = Math.sign(s.p.x || 1); w.ball = { x: s.p.x + sx * (s.out === "poteau" ? -1 : 1) * 3 * Math.min(q, 1.1), y: fall(s.p.y + 1.2 * q), z: s.p.z + k * Math.min(q, 1.1) }; }
      }
    }
  }
  return { create, step, crochet, shoot, GW, GH };
})();

/* === Le jeu : la scène, les commandes, la caméra et la mise en scène === */
const Action = (() => {
  const W = 800, reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = u => { u = cl(u, 0, 1); return u * u * (3 - 2 * u); };
  const snd = n => { if (typeof sfx === "function") sfx(n); };
  const touch = () => matchMedia("(pointer: coarse)").matches;
  const HELP = {
    touch: { dribble: "Glisse le doigt à gauche ou à droite pour te diriger. Quand un défenseur se baisse, attends la flèche verte et glisse vite de ce côté. Puis glisse vers le but pour frapper.", frappe: "Glisse à gauche ou à droite pour te démarquer. Glisse vers le but pour viser, lâche pour frapper. Vise loin du gardien." },
    keys: { dribble: "← → pour te diriger. Quand un défenseur se baisse, attends la flèche verte et appuie de ce côté. Puis clique dans le but pour frapper.", frappe: "← → pour te démarquer. Clique dans le but pour frapper, loin du gardien." }
  };
  // le côté laissé libre par le défenseur s'ouvre juste avant qu'il ne se jette
  // la course : un tour de jambes toutes les 0,54 s, et une touche de balle par foulée
  const RATE = .8333 / .54;
  const OPEN = .24, KICK = .42, AIM_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  /** @type {any} */ let D = null;

  const can = kind => ACTION_KINDS.includes(kind) && !reduceMotion && typeof Stade3D !== "undefined" && Stade3D.ok();
  // la 3D se charge encore, mais on peut l'attendre : la consigne montrée doit être celle du jeu en direct
  const hoped = kind => ACTION_KINDS.includes(kind) && !reduceMotion && typeof Stade3D !== "undefined" && !Stade3D.off();
  // attend la fin du chargement, avec un mot à l'écran si cela dure ; au bout de 8 s, tant pis, on joue en 2D
  function ready() {
    let el = null;
    const tm = setTimeout(() => { el = document.createElement("div"); el.className = "act-load"; el.setAttribute("role", "status"); el.textContent = "Les projecteurs s'allument…"; document.body.appendChild(el); }, 250);
    return Stade3D.whenReady(8000).then(ok => { clearTimeout(tm); if (el) el.remove(); return ok; });
  }
  const rules = kind => Gestes[kind] || Arrets[kind] || null;
  // opts.series : une séance de plusieurs tirs sur la même scène (penalty.js) : { cast, first(), ask(el, go), next(res), finale(el, end), result(), skip() }
  function play(opts) {
    return new Promise(resolve => {
      if (D) close();
      const S = opts.series, o = S ? { ...opts, ...S.first() } : opts, g = rules(o.kind), w = (g || World).create(o);
      D = { opts, resolve, w, g, mouse: null, ptrs: 0, state: "intro", now: performance.now(), st: 0, end: 0, scale: 1, rec: [], keys: {}, aim: null, ptr: null, dirs: {}, shake: 0, cam: null, best: null };
      build(); D.raf = requestAnimationFrame(frame);
    });
  }

  function build() {
    const o = D.opts, el = D.el = document.createElement("div"), q = s => /** @type {any} */ (el.querySelector(s));
    el.className = "penmode immersive cine action" + (D.g && D.g.set ? " set" : "") + (o.series ? " series" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", t(o.title));
    el.innerHTML = `<div class="pen-wrap"><div class="pen-top"><div class="pen-titles"><p class="pen-eyebrow"></p><p class="pen-sub"></p></div></div>
      <div class="pen-stage"><canvas width="800" height="600" tabindex="0" role="img" aria-label="L'action en 3D, vue dans ton dos. Flèches gauche et droite pour te diriger, clic dans le but pour frapper."></canvas>
        <div class="duel-intro" aria-hidden="true"><b></b><span></span>${o.foe == null ? "" : `<em>Adversaire : ${Foe.name(o.foe)} <i>${"<u></u>".repeat(Foe.rank(o.foe) + 1)}</i></em>`}</div><div class="act-replay" aria-hidden="true">Ralenti</div>${D.g && D.g.button ? `<button class="act-btn" type="button" tabindex="-1">${D.g.button}</button>` : ""}</div>
      <p class="pen-hint" aria-live="polite"></p><div class="pen-foot"><p class="pen-help"></p><button class="pen-skip" type="button">⏩ Simuler</button></div></div>`;
    q(".pen-eyebrow").textContent = q(".duel-intro b").textContent = o.title;
    q(".pen-sub").textContent = q(".duel-intro span").textContent = o.sub || "";
    if (o.series) q(".pen-top").insertAdjacentHTML("beforeend", '<div class="pen-board" aria-live="polite"></div>');
    let help = t(D.g ? D.g.help[touch() ? "touch" : "keys"] : HELP[touch() ? "touch" : "keys"][o.kind]);
    if (o.kind === "dribble" && !D.w.finish) help = help.split(". ").slice(0, 2).join(". ") + ".";
    q(".pen-help").textContent = help; q(".pen-help").addEventListener("click", function () { this.classList.toggle("open"); });
    document.body.appendChild(el);
    const stage = q(".pen-stage"), cv = D.cv = q("canvas:not(.pen-3d)"); D.ctx = cv.getContext("2d");
    D.v3 = Stade3D.attachAction(stage, o, o.series ? o.series.cast : D.g ? D.g.cast : [{ id: "me", team: "us", you: true }, { id: "d0", team: "them", number: 4 }, { id: "d1", team: "them", number: 5 }, { id: "gk", team: "them", gk: true, number: 1 }]);
    D.dpr = Math.min(2, window.devicePixelRatio || 1);
    D.fit = () => {
      if (!D) return; const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
      const vh = Math.round(cl(W * r.height / r.width, 260, 1800)); if (vh === D.vh) return;
      D.vh = vh; cv.width = W * D.dpr; cv.height = vh * D.dpr; D.v3.size(W, vh); D.cam = null;
    };
    D.fit(); D.ro = new ResizeObserver(() => D && D.fit()); D.ro.observe(stage);
    q(".pen-skip").addEventListener("click", skip); q(".pen-skip").hidden = !!o.noSkip;
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", e => { if (D && D.g && D.g.pointer) D.g.pointer(D.w, "up", e, null, D.v3); else if (D) { D.ptr = null; D.aim = null; D.w.steer = 0; } });
    if (D.g && D.g.button) {
      const b = q(".act-btn");
      b.addEventListener("pointerdown", e => { e.preventDefault(); if (!D) return; if (D.state === "end") return down(e); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(); });
      b.addEventListener("pointerup", () => press(null, true)); b.addEventListener("pointercancel", () => press(null, true));
    }
    D.onKey = key; addEventListener("keydown", key, true); addEventListener("keyup", key, true);
    cv.focus({ preventScroll: true });
  }
  function hint(s) { if (D && D.hint !== s) { D.hint = s; D.el.querySelector(".pen-hint").textContent = s; } }
  function close() { if (!D) return; hush(false); cancelAnimationFrame(D.raf); removeEventListener("keydown", D.onKey, true); removeEventListener("keyup", D.onKey, true); D.ro.disconnect(); D.v3.detach(); D.el.remove(); D = null; }
  function leave() {
    const S = D.opts.series, r = D.resolve, res = D.w.res, skipped = !!D.skipped, n = S && !skipped && !D.done ? S.next(res) : null;
    if (n) return again(n);
    // la fin de la séance : le score s'affiche avant de rendre la main
    if (S && !skipped && !D.done) { D.done = true; D.state = "ask"; const me = D; S.finale(D.el, () => { if (D === me) leave(); }); return; }
    const out = S ? S.result() : { success: !!res.success, goal: res.goal, out: skipped ? null : res.out };
    close(); r({ ...out, skipped });
  }
  // le tir suivant d'une séance : même scène, mêmes acteurs, un nouveau face-à-face
  function again(o) {
    Object.assign(D, { g: rules(o.kind), state: "play", rec: [], replay: null, end: 0, aim: null, ptr: null, mouse: null, keys: {}, cam: null, acc: 0, scale: 1, flash: null, boom: false, cutTo: false, slide: null });
    D.w = D.g.create({ ...D.opts, ...o }); D.el.classList.remove("cine", "cine-win", "cine-lose", "replay"); D.el.querySelector(".mini-fx")?.remove();
    D.start = o.start; hint(t(o.start || D.g.start)); hush(true);
    D.el.querySelector(".pen-help").textContent = t(D.g.help[touch() ? "touch" : "keys"]);
  }
  // tout le stade retient son souffle avant un coup de pied arrêté
  function hush(on) { if (D.g && D.g.set && typeof crowdHush === "function") crowdHush(on); }
  function skip() {
    if (!D || D.state === "end") return;
    if (D.opts.series) D.opts.series.skip();
    const ok = D.opts.sim ? D.opts.sim() : Math.random() < .45 + Foe.even(D.opts) * .3;
    D.skipped = true; D.w.res = { success: ok, goal: null, why: "SIMULÉ" }; leave();
  }

  // ---------- commandes ----------
  const threat = () => D.w.defs.find(d => d.st === "tell" || d.st === "lunge");
  // le bon côté est ouvert : juste avant le saut du défenseur, et un court instant après
  const opened = d => d && (d.st === "lunge" || d.at > D.w.tell - OPEN);
  function dodge(dir) {
    const d = threat(); if (!d) return false;
    if (!opened(d) && !D.graced) { D.graced = true; flash("ATTENDS…", "#ffb35c"); snd("click"); return true; }
    return World.crochet(D.w, dir);
  }
  const at = e => { const r = D.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * D.vh / r.height }; };
  const canAim = () => D.state === "play" && D.w.phase === "shoot" && !threat();
  // le point du but sous le doigt ; un doigt resté sous le but vise dans la direction du geste
  function aimAt(q) {
    const line = D.v3.project(0, 0, 0).y, b = D.v3.project(D.w.ball.x, .1, D.w.ball.z);
    let g = q;
    if (q.y > line - 4) { const u = (b.y - (line - 14)) / Math.max(20, b.y - q.y); g = { x: b.x + (q.x - b.x) * Math.min(u, 6), y: line - 14 }; }
    const m = D.v3.onGoal(g.x, g.y);
    return { x: cl(m.x, -5.4, 5.4), y: cl(m.y, .15, 3.6) };
  }
  const overGoal = q => { const a = D.v3.project(-World.GW - .5, World.GH + .5, 0), b = D.v3.project(World.GW + .5, 0, 0); return q.x > a.x && q.x < b.x && q.y > a.y && q.y < b.y; };
  // le bouton d'action des gestes (tacler, sauter, passer…) : appuyé, puis relâché quand il se maintient
  function press(q, release) {
    if (!D || !D.g || D.state !== "play" || release && !D.g.hold) return;
    D.g.act(D.w, q ? D.v3.onGround(q.x, q.y) : null, !!release);
  }
  // gestes : la souris attire ton joueur, un clic joue ; au doigt, on glisse pour courir et un simple appui joue
  function gesteDown(e) {
    const q = at(e);
    if (e.pointerType === "mouse" || D.g.hold) { D.mouse = e.pointerType === "mouse" ? q : null; press(q); return; }
    if (D.ptr) { press(q); return; }
    D.ptr = { id: e.pointerId, x0: q.x, y0: q.y, t0: e.timeStamp, x: q.x, y: q.y, far: 0 };
  }
  function gesteMove(e) {
    const q = at(e), P = D.ptr;
    if (e.pointerType === "mouse") { D.mouse = q; return; }
    if (!P || P.id !== e.pointerId) return;
    P.x = q.x; P.y = q.y; const dx = q.x - P.x0, dy = q.y - P.y0, l = Math.hypot(dx, dy); P.far = Math.max(P.far, l);
    D.w.steer = Math.abs(dx) < 12 && !D.g.free ? 0 : cl(dx / 75, -1, 1); D.w.steerZ = cl(dy / 75, -1, 1);
    if (l > 100) { P.x0 = q.x - dx / l * 100; P.y0 = q.y - dy / l * 100; }
  }
  function gesteUp(e) {
    const P = D.ptr;
    if (D.g.hold) { press(null, true); return; }
    if (!P || P.id !== e.pointerId) return;
    D.ptr = null; D.w.steer = D.w.steerZ = 0;
    if (P.far < 16 && e.timeStamp - P.t0 < 350) press({ x: P.x, y: P.y });
  }
  function gesteHeld() {
    const k = D.keys, w = D.w, x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), z = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    if (D.ptr) return;
    if (x || z || !D.mouse) { if (x || z) D.mouse = null; w.steer = x; w.steerZ = z; return; }
    if (D.g.free) { const p = D.v3.onGround(D.mouse.x, D.mouse.y), dx = p.x - w.me.x, dz = p.z - w.me.z, l = Math.hypot(dx, dz); w.steer = l < .25 ? 0 : dx / Math.max(l, 1.2); w.steerZ = l < .25 ? 0 : dz / Math.max(l, 1.2); }
    else { const dx = D.mouse.x - D.v3.project(w.me.x, 1, w.me.z).x; w.steer = Math.abs(dx) < 14 ? 0 : cl(dx / 90, -1, 1); }
  }
  function down(e) {
    if (!D) return; e.preventDefault();
    if (D.state === "end") { if (D.now - D.end > 900) leave(); return; }
    if (D.state !== "play") return;
    if (D.g && D.g.pointer) { try { D.cv.setPointerCapture(e.pointerId); } catch (x) {} return D.g.pointer(D.w, "down", e, at(e), D.v3); }
    if (D.g) return gesteDown(e);
    try { D.cv.setPointerCapture(e.pointerId); } catch (x) {}
    const q = at(e); D.ptr = { x0: q.x, y0: q.y, t0: e.timeStamp, x: q.x, y: q.y, hist: [{ x: q.x, t: e.timeStamp }], used: false };
    if (canAim() && overGoal(q)) D.aim = aimAt(q);
  }
  function move(e) {
    if (!D || D.state !== "play") return;
    if (D.g && D.g.pointer) return D.g.pointer(D.w, "move", e, at(e), D.v3);
    if (D.g) return gesteMove(e);
    const q = at(e), P = D.ptr;
    if (!P) { if (e.pointerType === "mouse" && canAim()) D.aim = overGoal(q) ? { ...aimAt(q), idle: true } : null; return; }
    P.x = q.x; P.y = q.y; P.hist.push({ x: q.x, t: e.timeStamp }); while (P.hist.length > 2 && e.timeStamp - P.hist[0].t > 150) P.hist.shift();
    // un défenseur menace : glisser sur le côté, c'est crocheter. Avant la flèche verte, seul un geste franc compte (trop tôt).
    const th = threat(), quick = q.x - P.hist[0].x, dx = opened(th) ? q.x - P.x0 : quick;
    if (th) { if (!P.used && Math.abs(dx) > (opened(th) ? 55 : 110)) { P.used = opened(th); dodge(dx); P.x0 = q.x; P.y0 = q.y; P.hist = [{ x: q.x, t: e.timeStamp }]; } return; }
    P.used = false;
    // vers le but : on vise ; sur le côté : on se dirige
    if (canAim() && (D.aim || overGoal(q) || (P.y0 - q.y > 55 && P.y0 - q.y > Math.abs(q.x - P.x0) * .55))) { D.aim = aimAt(q); D.w.steer = 0; return; }
    D.w.steer = cl((q.x - P.x0) / 110, -1, 1);
    // le doigt parti trop loin : le point d'appui le suit, pour repartir aussitôt dans l'autre sens
    if (Math.abs(q.x - P.x0) > 130) P.x0 = q.x - Math.sign(q.x - P.x0) * 130;
  }
  function up(e) {
    if (D && D.g && D.g.pointer) return D.state === "play" ? D.g.pointer(D.w, "up", e, at(e), D.v3) : undefined;
    if (D && D.g) return gesteUp(e);
    if (!D || !D.ptr) return;
    const P = D.ptr, q = at(e); D.ptr = null; D.w.steer = 0;
    if (D.state !== "play") return;
    if (D.aim && canAim()) { World.shoot(D.w, D.aim.x, D.aim.y); D.aim = null; return; }
    D.aim = null;
    // un simple appui à gauche ou à droite pendant l'alerte vaut un crochet
    const dx = q.x - P.x0;
    if (threat() && !P.used) { if (Math.abs(dx) > 40 && opened(threat())) dodge(dx); else if (Math.abs(dx) < 30 && e.timeStamp - P.t0 < 350) dodge(q.x < W / 2 ? -1 : 1); }
  }
  function key(e) {
    if (!D) return;
    e.stopPropagation();
    if (document.activeElement?.closest(".pen-skip,.pen-styles")) return;
    const code = { KeyA: "ArrowLeft", KeyQ: "ArrowLeft", KeyD: "ArrowRight", KeyW: "ArrowUp", KeyZ: "ArrowUp", KeyS: "ArrowDown" }[e.code] || e.code, on = e.type === "keydown";
    const go = code === "Space" || code === "Enter";
    if (!go && !AIM_KEYS[code]) return;
    e.preventDefault();
    if (on && e.repeat) return;
    D.keys[code] = on;
    if (D.state === "end") { if (on && go && D.now - D.end > 900) leave(); return; }
    if (D.g && D.g.key) { if (D.state === "play") D.g.key(D.w, code, on, D.keys); return; }
    if (D.g) { if (go) press(null, !on); return; }
    if (D.state !== "play" || !on) return;
    if (threat()) { if (code === "ArrowLeft" || code === "ArrowRight") dodge(AIM_KEYS[code][0]); }
    else if (go && canAim()) { const a = D.aim || { x: (D.w.me.x > 0 ? -1 : 1) * 2.6, y: .6 }; World.shoot(D.w, a.x, a.y); D.aim = null; }
  }
  // au clavier : ← → dirigent la course ; ↑ sort le viseur, que les flèches déplacent ensuite, et Espace frappe
  function keysHeld(dt) {
    const k = D.keys, x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), y = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
    if (D.g && D.g.held) { D.g.held(D.w, x, y, dt, D.keyed); D.keyed = !!(x || y); return; }
    if (D.g) return gesteHeld();
    if (D.ptr) return;
    if (canAim() && (y || D.aim?.keys)) { const a = D.aim?.keys ? D.aim : { x: 0, y: .8, keys: true }; D.aim = { x: cl(a.x + x * 5 * dt, -4.4, 4.4), y: cl(a.y + y * 2.6 * dt, .2, 3), keys: true }; D.w.steer = 0; }
    else D.w.steer = x;
  }

  function flash(text, color) { D.flash = { text, color, at: D.now }; }

  // ---------- ce qui se passe dans le monde ----------
  function events() {
    const w = D.w;
    for (const e of w.events.splice(0)) {
      if (e.n === "annonce") { hint("Il va se jeter…"); if (D.ptr) { D.ptr.used = false; D.ptr.x0 = D.ptr.x; D.ptr.hist = [D.ptr.hist[D.ptr.hist.length - 1]]; } D.aim = null; }
      if (e.n === "crochet") { snd("click"); D.croch = { t: w.t, dir: e.dir }; D.shake = .35; D.v3.puff(w.me.x, w.me.z, 1.2, 7); }
      if (e.n === "efface") { hint(w.beaten < 2 && w.kind === "dribble" ? "Encore un !" : "La voie est libre !"); if (e.beau) { D.best = w.t; D.slowTo = D.now + 420; flash("EFFACÉ !", "#5fe39a"); snd("click"); if (navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(25); } catch (x) {} } }
      if (e.n === "glisse") { snd("click"); D.slide = w.me; D.shake = .3; }
      if (e.n === "rate") flash("RATÉ, REPARS !", "#ffb35c");
      if (e.n === "tot") flash("TROP TÔT !", "#ffb35c");
      if (e.n === "centre") { snd("click"); hint(D.g.start); }
      if (e.n === "elan" && !D.g.dive) hint(w.dive ? "Regarde ses appuis…" : w.auto ? "" : touch() ? "Glisse pour viser, lâche pour frapper" : "Lâche pour frapper");
      if (e.n === "part_tot") hint("Il part déjà d'un côté !");
      if (e.n === "part") { snd("click"); D.kickAt = w.t; D.shake = .5; D.v3.puff(w.spot.x, w.spot.z, 1.3, 9); hint(w.dive ? "Plonge !" : w.fk && !w.auto ? touch() ? "Glisse sur le côté pour donner de l'effet !" : "← → pour donner de l'effet !" : ""); if (w.fk) snd("rise"); }
      if (e.n === "saut") D.v3.puff(w.me.x, w.me.z, .8, 4);
      if (e.n === "tire") hint(touch() ? "Glisse vers le but et lâche !" : "Clique dans le but !");
      if (e.n === "jette") D.slide = w.defs[e.i];
      if (e.n === "frappe") { snd("click"); hint(""); D.kickAt = w.t; D.boom = true; }
      if (e.n === "but" || e.n === "poteau" || e.n === "arret" || e.n === "contre") { D.shake = e.n === "but" ? 1 : .7; }
      if (e.n === "goal" || e.n === "post" || e.n === "bar" || e.n === "wall" || e.n === "saved") D.shake = e.n === "goal" ? 1 : .7;
      if (e.n === "gagne" || e.n === "perdu") over(e.n === "gagne", e.why);
    }
  }
  function over(ok, why) {
    D.state = "end"; D.end = D.now; D.aim = null; D.w.steer = 0;
    D.el.classList.add("cine", ok ? "cine-win" : "cine-lose"); hint("");
    miniImpact(D.el, ok, t(why)); hush(false); react(ok);
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(ok ? [30, 40, 80] : 160); } catch (e) {}
    // le ralenti : l'action revue depuis le filet (un but) ou de face (un dribble)
    if (D.g && D.g.replay) { if (ok && !D.w.quick) D.replay = { a: D.w.kickT - .35, b: D.w.hitT + .5, from: 1500 }; return; }
    if (ok && !D.g?.noReplay) { const hit = D.w.t, a = D.w.shot ? D.kickAt - .55 : (D.best || hit) - .75; D.replay = { a, b: hit + (D.w.shot ? .5 : .35), from: 1750 }; }
  }

  // le stade répond : il explose sur une réussite, lâche un « ooooh » quand c'est passé tout près, grogne sinon
  function react(ok) {
    const w = D.w, out = w.res.out || (w.shot && { poteau: "post", arret: "saved", cote: "wide", dessus: "over", contre: "wall" }[w.shot.out]);
    D.near = !ok && !!out && out !== "wall" && out !== "goal"; const quiet = !!D.opts.small;
    if (ok) snd(w.res.goal || !w.shot && !w.dive && !w.auto ? "goal" : "trophy"); else if (!D.near) snd("concede");
    if (!quiet && (D.near || ok && w.dive)) snd(ok ? "roar" : "ooh");
  }
  // l'humeur des tribunes, de 0 (assises) à 1 (debout, elles sautent) : elles se lèvent quand le ballon part vers le but
  function mood() {
    const w = D.w, e = D.now - D.end;
    if (D.state === "end") return w.res.success ? 1 : D.near && e < 900 ? .5 : 0;
    return D.state !== "play" ? 0 : w.phase === "flight" || w.shot || w.phase === "shoot" ? .42 : w.phase === "wind" ? .25 : 0;
  }

  // ---------- les corps : de l'état du monde aux animations ----------
  function gesteSnapshot() {
    const w = D.w, e = D.state === "end" ? (D.now - D.end) / 1000 : -1, A = D.g.bodies(w, D.state === "intro" ? D.now / 1000 : w.t, e), a = A[w.hero || "me"];
    if (D.state === "intro" && a) a.ring = null;
    if (a && !D.g.set && w.res && e > .55 && !w.held && (a.anim === "attente" || a.anim === "gb_attente")) { a.anim = "attente"; if (w.res.success) a.cheer = true; else a.despair = cl((e - .55) / .3, 0, 1); }
    const o = w.out, net = D.g.net ? D.g.net(w) : o && o.z < 0 && w.t - w.hitT > o.T ? { x: o.x, y: o.y, k: Math.max(0, 1 - (w.t - w.hitT - o.T) * .9) } : null;
    return { actors: A, ball: { ...w.ball }, net, focus: D.g.free ? { x: w.to.x, z: w.to.z } : { x: w.me.x, z: w.me.z - 4 } };
  }
  function snapshot() {
    if (D.g) return gesteSnapshot();
    const w = D.w, m = w.me, A = {}, e = D.state === "end" ? (D.now - D.end) / 1000 : -1, lost = w.res && !w.res.success, T = w.t;
    // toi
    const turn = cl(m.side / 7, -1, 1); D.turn = D.turn == null ? 0 : lerp(D.turn, turn, .25);
    if (D.state === "intro") A.me = { x: m.x, z: m.z, ry: Math.PI, anim: "attente", time: D.now / 1000, loop: true };
    else if (w.shot) {
      const k = T - D.kickAt - w.shot.wind + KICK, done = k > 1.15;
      A.me = done ? { x: m.x, z: m.z, ry: Math.PI, anim: "attente", time: D.now / 1000, loop: true, fade: 220 } : { x: m.x, z: m.z, ry: Math.PI + cl((m.x - w.shot.x) * .05, -.3, .3), anim: "frappe_course", time: k, fade: 70 };
    } else if (lost && /TACLÉ/.test(w.res.why)) A.me = { x: m.x, z: m.z - Math.min(e, .5) * 3, ry: Math.PI, anim: "chute", time: e, fade: 60 };
    else if (w.res) A.me = { x: m.x, z: m.z, ry: Math.PI, anim: "attente", time: D.now / 1000, loop: true, fade: 220 };
    else A.me = { x: m.x, z: m.z, ry: Math.PI - D.turn * .75, lean: -D.turn * .42, tilt: .1, y: m.burst > 0 ? -.07 : 0, anim: "sprint", time: T * RATE, loop: true };
    if (D.state === "play" && !w.shot) A.me.ring = { c: "#ffd84a", o: .75, r: 1 };
    if (w.res && e > .55 && A.me.anim === "attente") { if (w.res.success) A.me.cheer = true; else A.me.despair = cl((e - .55) / .3, 0, 1); }
    // les défenseurs
    w.defs.forEach((d, i) => {
      const face = Math.atan2(m.x - d.x, Math.max(.4, m.z - d.z));
      /** @type {any} */ const a = A["d" + i] = { x: d.x, z: d.z, ry: face, anim: "gb_attente", time: T + i * 1.3, loop: true };
      if (d.st === "wait" && D.state !== "intro") {
        if (d.vz > 1) Object.assign(a, { anim: "sprint", time: T * 1.1 + i * .3 });
        else if (Math.abs(d.vx) > .7) Object.assign(a, { anim: d.vx > 0 ? "gb_pas_g" : "gb_pas_d", time: T * 1.1 + i * .2 });
      } else if (d.st === "tell") {
        const u = cl(d.at / w.tell, 0, 1); a.lean = -d.lean * .16 * u; a.y = -.05 * u; a.ring = { c: "#ff4d3d", o: .35 + .6 * u, r: lerp(2.3, 1.05, u) };
      } else if (d.st === "lunge" || (d.st === "down" && !d.late)) {
        if (d.slide == null) d.slide = Math.atan2(d.tx - d.x, d.tz - d.z);
        const s = d.st === "lunge" ? d.at : .42 + d.at;
        Object.assign(a, s < 1.35 ? { ry: d.slide, anim: "tacle_glisse", time: Math.min(.32 + s * 1.05, 1.7), loop: false, fade: 70 } : { ry: d.slide, anim: "relevement", time: Math.min(s - 1.35, 1.6), loop: false, fade: 160 });
      } else if (d.st === "down") Object.assign(a, { anim: "attente", time: T });
    });
    // le gardien
    const g = w.gk, s = w.shot;
    A.gk = { x: g.x, z: g.z, ry: 0, anim: "gb_attente", time: T, loop: true };
    if (g.dive && T >= g.dive.at && !["contre", "cote", "dessus"].includes(s.out)) {
      const land = D.kickAt + s.wind + s.T * (1 - g.z / Math.max(3, s.from.z)), side = g.dive.x - g.x;
      const name = Math.abs(side) > .8 ? (side > 0 ? "gb_plongeon_g" : "gb_plongeon_d") : g.dive.y > 1.7 ? "gb_arret_haut" : g.dive.y > .55 ? "gb_arret" : "gb_ramasse";
      A.gk.dive = { name, x: g.dive.x, y: g.dive.y, u: (T - g.dive.at) / Math.max(.12, land - g.dive.at), after: T - land };
    }
    const net = s && s.out === "but" && s.hit ? { x: s.p.x, y: s.p.y, k: Math.max(0, 1 - (T - s.hitT) * .9) } : null;
    return { actors: A, ball: { ...w.ball }, net, focus: { x: m.x, z: m.z - 3 } };
  }

  // ---------- caméras ----------
  function camera(v) {
    const w = D.w, m = w.me, asp = W / D.vh, tall = asp < 1, e = D.state === "end" ? (D.now - D.end) / 1000 : -1;
    const back = tall ? 5.2 : 5.6, h = tall ? 2.55 : 2.3, fov = tall ? 60 : 50;
    // près de ton but, la caméra te fait face : le gros plan de fin et l'ouverture se prennent du même côté
    const g = D.g, front = g && g.front ? -1 : 1;
    let c = g ? g.camera(w, tall) : { p: [m.x * .92, h, m.z + back], l: [lerp(m.x, 0, .3), tall ? .7 : .6, m.z - 8], fov };
    // un défenseur devant toi : la caméra monte et se décale, pour qu'on le voie par-dessus ton épaule
    const d = threat() || w.defs.find(q => q.st === "wait" && m.z - q.z < 9 && m.z > q.z);
    if (d && !w.shot) { const s = d.st === "wait" ? 0 : d.lean; c.p[1] += .75; c.p[0] += s * .7; c.l[1] -= .3; c.l[2] += 2; if (d.st !== "wait" && tall) c.fov -= 4; }
    if (w.phase === "shoot") { c.l = [lerp(m.x, 0, .55), tall ? 1 : .8, Math.max(0, m.z - 13)]; c.p[0] = m.x * 1.05; c.fov -= D.aim && !D.aim.idle ? 7 : 3; }
    if (w.shot) { // elle part avec le ballon et arrive devant le but en même temps que lui, par-dessus le dernier défenseur
      const b = w.ball, far = cl(b.z, 0, 40), wall = w.defs.filter(q => q.st !== "down" && q.z < m.z && b.z > q.z - 5).map(q => q.z + 4.5);
      c = { p: [m.x * .8, w.defs.some(q => q.st !== "down" && q.z < m.z) ? 3.4 : h - .1, Math.max(lerp(far + 8, m.z + back - 1.4, .14), ...wall)], l: [b.x * .7, Math.max(.8, b.y * .7), Math.min(0, far - 6)], fov: fov - 8 }; }
    if (e >= 0) {
      // un tir marqué : le but d'abord, puis une coupe franche sur toi (le ballon et la caméra sont loin)
      const cut = w.res.success && (w.shot || g?.set && !w.dive && !w.auto), u = cut ? +(e > .95) : smooth((e - .45) / .7);
      if (cut && u && !D.cutTo) { D.cutTo = true; D.cam = null; }
      if (g && g.noReplay || w.quick || g?.set && !w.res.success) c = { ...c }; else if (w.res.success) c = mix(c, { p: [m.x + 1.3, 1.25, m.z - front * (tall ? 4.4 : 3.6)], l: [m.x, tall ? 1.15 : 1.25, m.z], fov: tall ? 46 : 38 }, u);
      else c = mix(c, { p: [m.x + 1.8, 1.9, m.z + 3.6], l: [m.x, .8, m.z - .5], fov: tall ? 54 : 42 }, u * .8);
    }
    let k = D.cam ? 1 - Math.pow(.0009, D.dt / 1000) : 1;
    if (D.state === "intro") {
      // ouverture : tu es filmé de face, tout près, puis la caméra passe dans ton dos
      const u = smooth((D.st - 350) / 1000), a0 = front < 0 ? .6 : -2.55;
      if (g) { const a = lerp(a0, 0, u), r = lerp(tall ? 4.2 : 3.3, c.p[2] - m.z, u); c = mix({ p: [m.x + Math.sin(a) * r, lerp(1.15, c.p[1], u), m.z + Math.cos(a) * r], l: [m.x, 1.15, m.z], fov: tall ? 46 : 38 }, c, u * u); return D.cam = c; }
      const a = lerp(-2.55, 0, u), r = lerp(tall ? 4.2 : 3.3, back, u);
      c = { p: [m.x + Math.sin(a) * r, lerp(1.15, h, u), m.z + Math.cos(a) * r], l: [lerp(m.x, c.l[0], u), lerp(1.15, c.l[1], u), lerp(m.z, c.l[2], u * u)], fov: lerp(tall ? 46 : 38, fov, u) }; k = 1;
    } else if (e > .45) k = 1 - Math.pow(.02, D.dt / 1000 * 2);
    return D.cam = D.cam ? mix(D.cam, c, k) : c;
  }
  const mix = (a, b, u) => ({ p: a.p.map((v, i) => lerp(v, b.p[i], u)), l: a.l.map((v, i) => lerp(v, b.l[i], u)), fov: lerp(a.fov, b.fov, u) });
  function replayCam(r, v) {
    if (D.g && D.g.replay) return D.g.replay(D.w, r, v, D.vh > W);
    const tall = D.vh > W, u = cl((r.t - r.a) / (r.b - r.a), 0, 1), b = v.ball, s = D.w.shot;
    // perchée derrière le but, au-dessus du filet : la frappe arrive vers toi et finit sous tes pieds
    if (D.g?.front) return { p: [D.w.me.x + 3.4, .7, D.w.me.z + 5.4], l: [lerp(D.w.me.x, b.x, .4), 1.3, D.w.me.z], fov: tall ? 50 : 36 };
    if (s) { const sd = s.x > 0 ? -1 : 1; return { p: [sd * lerp(2.6, 1.6, u), 3.9, -4.6], l: [b.x * .5, .9, lerp(b.z * .8, 0, u * .5)], fov: lerp(tall ? 40 : 28, tall ? 60 : 46, u) }; }
    const x = v.actors.me.x, z = r.z ?? (r.z = v.actors.me.z - 8.5); return { p: [r.x ?? (r.x = x + 2.4), .75, z], l: [x, .85, v.actors.me.z], fov: tall ? 44 : 30 };
  }

  // ---------- l'image ----------
  function render() {
    const w = D.w; let v = snapshot(), rep = null;
    if (D.state === "play" || (D.state === "end" && D.now - D.end < 900)) { D.rec.push({ t: w.t, v }); if (D.rec.length > 420) D.rec.shift(); }
    const e = D.now - D.end, r = D.replay;
    if (D.state === "end" && r && e > r.from) {
      r.t = r.a + (e - r.from) / 1000 * .5;
      const f = D.rec.findIndex(q => q.t >= r.t), f1 = D.rec[f < 0 ? D.rec.length - 1 : f]; rep = f1.v;
      if (!r.on) { r.on = true; D.el.classList.add("replay"); D.el.querySelector(".mini-fx")?.remove(); }
      if (r.t > r.b) return leave();
      v = { ...rep, cam: replayCam(r, rep) };
      for (const id in v.actors) v.actors[id] = { ...v.actors[id], ring: null };
    } else v.cam = camera(v);
    v.now = D.now; v.shake = rep ? 0 : D.shake; v.jump = mood(); v.party = D.state === "end" && w.res.success && (!!w.shot || !!w.res.goal || w.kind === "tete"); v.focus = rep ? { x: rep.ball.x, z: Math.max(3, rep.ball.z) } : v.focus;
    // de l'herbe vole sous une glissade, et au départ du ballon
    if (!rep && D.slide) { const d = D.slide; if (d.st === "lunge" || d.st === "down" && d.at < .5) { if ((D.dustN = (D.dustN || 0) + 1) % 3 === 0) D.v3.puff(d.x, d.z, .9, 2); } else D.slide = null; }
    if (D.boom && w.shot && w.shot.t >= w.shot.wind) { D.boom = false; D.shake = .5; D.v3.puff(w.ball.x, w.ball.z, 1.3, 9); }
    D.v3.drawAction(v); D.shake = Math.max(0, D.shake - .03);
    overlay(!!rep);
  }
  function overlay(rep) {
    const c = D.ctx, w = D.w, P = D.v3.project;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, D.cv.width, D.cv.height); c.setTransform(D.dpr, 0, 0, D.dpr, 0, 0);
    if (rep || D.state !== "play") return;
    if (D.g) D.g.overlay?.(w, c, P);
    const d = threat();
    if (d && d.st !== "down" && !(w.me.cool > 0)) {
      // la flèche verte, posée sur la pelouse, montre le côté qu'il laisse libre
      const on = opened(d), s = -d.lean, z = w.me.z - 1.6;
      if (on) for (let i = 0; i < 3; i++) {
        const x = w.me.x + s * (.7 + i * .46), a = P(x, .05, z - .55), b = P(x + s * .34, .05, z), q = P(x, .05, z + .55), k = .5 + .5 * Math.sin(D.now / 70 - i * 1.1);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(q.x, q.y); c.lineJoin = "round"; c.lineCap = "round"; c.lineWidth = 15; c.strokeStyle = "rgba(4,20,10,.55)"; c.stroke(); c.lineWidth = 9; c.strokeStyle = `rgba(95,240,150,${.55 + .45 * k})`; c.stroke();
      }
    }
    if (w.phase === "shoot" && !d) {
      // le cadre du but s'allume : on peut frapper
      const a = P(-World.GW, World.GH, 0), b = P(World.GW, World.GH, 0), q = P(World.GW, 0, 0), g = P(-World.GW, 0, 0), k = .55 + .45 * Math.sin(D.now / 130);
      c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(q.x, q.y); c.lineWidth = 5; c.lineJoin = "round"; c.strokeStyle = `rgba(255,216,74,${.35 + .5 * k})`; c.stroke();
      if (D.aim) {
        const m = P(D.aim.x, D.aim.y, 0), o = P(w.ball.x, .1, w.ball.z), mid = { x: (m.x + o.x) / 2 + (o.x - m.x) * .1, y: (m.y + o.y) / 2 - 24 }, ok = Math.abs(D.aim.x) < World.GW && D.aim.y < World.GH, col = ok ? "#ffd84a" : "#ff6b5c";
        if (!D.aim.idle) { c.setLineDash([3, 15]); c.lineCap = "round"; c.lineWidth = 6; c.strokeStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.moveTo(o.x, o.y); c.quadraticCurveTo(mid.x, mid.y, m.x, m.y); c.stroke(); c.setLineDash([]); }
        c.lineWidth = 9; c.strokeStyle = "rgba(6,8,20,.5)"; c.beginPath(); c.arc(m.x, m.y, 21, 0, 7); c.stroke(); c.lineWidth = 4; c.strokeStyle = col; c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(m.x, m.y, 5, 0, 7); c.fill();
      }
    }
    if (D.flash) {
      const a = (D.now - D.flash.at) / 1000; if (a > .8) D.flash = null;
      else { c.save(); c.globalAlpha = cl((.8 - a) * 4, 0, 1); c.translate(400, D.vh * (D.vh < 700 ? .47 : .34)); const s = (1 + Math.max(0, .16 - a) * 3) * cl(D.vh / 900, .55, 1); c.scale(s, s); c.transform(1, 0, -.12, 1, 0, 0); c.font = '900 74px "Barlow Condensed", Impact, sans-serif'; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 12; c.strokeStyle = "rgba(8,10,22,.85)"; const x = t(D.flash.text); c.strokeText(x, 0, 0); c.fillStyle = D.flash.color; c.fillText(x, 0, 0); c.restore(); }
    }
  }

  // le temps ralentit quand un défenseur se jette et quand tu vises ; ton niveau te donne un peu plus de temps
  function tempo() {
    const w = D.w, s = cl(D.opts.skill ?? .5, 0, 1);
    if (D.g && D.g.tempo) return D.g.tempo(w);
    if (D.now < D.slowTo) return .34;
    if (threat()) return lerp(.82, .66, s);
    if (w.phase === "shoot") return D.aim && !D.aim.idle ? .45 : w.kind === "dribble" ? .75 : .9;
    if (w.shot && !w.res) return w.shot.t < w.shot.wind ? .9 : (w.shot.t - w.shot.wind) / w.shot.T > .62 ? .36 : .8;
    return 1;
  }
  function frame(ts) {
    if (!D) return;
    const real = Math.min(50, ts - (D.last || ts)); D.last = ts; D.dt = real; D.now += real;
    advance(real); if (!D) return;
    render(); if (!D) return;
    D.raf = requestAnimationFrame(frame);
  }
  function advance(real) {
    if (D.state === "ask") return;
    if (D.state === "intro") {
      // le titre ne part qu'une fois la première image affichée
      if (!D.go) { if ((D.frames = (D.frames || 0) + 1) > 2) { D.go = true; D.el.querySelector(".duel-intro").classList.add("go"); } return; }
      D.st += real;
      if (D.st > 1350) { D.state = "play"; D.el.classList.remove("cine"); hush(true);
        if (D.opts.series?.ask) { D.state = "ask"; const me = D; D.opts.series.ask(D.el, o => { if (D === me) again(o); }); return; }
        hint(D.g ? t(D.opts.start || D.g.start) : touch() ? "Glisse à gauche ou à droite" : "← → pour te diriger"); D.w.t = 0; }
      return;
    }
    D.scale = lerp(D.scale, tempo(), .2);
    if (D.state === "play") keysHeld(real / 1000);
    // des pas courts et réguliers : le jeu est le même à 30 ou à 120 images par seconde
    D.acc = Math.min(.1, (D.acc || 0) + real / 1000 * (D.state === "end" ? D.now - D.end < 320 ? .25 : .6 : D.scale));
    while (D.acc >= 1 / 120) { D.acc -= 1 / 120; (D.g || World).step(D.w, 1 / 120); if (D.state === "play") events(); }
    if (D.state === "end" && !D.replay && D.now - D.end > (D.w.quick ? 1350 : 1900)) leave();
  }
  return { play, can, hoped, ready, active: () => !!D, debug: () => D };
})();
