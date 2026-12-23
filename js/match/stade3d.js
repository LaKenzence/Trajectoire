// Trajectoire · Le stade en 3D des coups de pied arrêtés (penalty, tirs au but, coup franc, côté tireur ou gardien)
// Le moteur de penalty.js garde toutes ses règles en coordonnées 2D (le plan du but) ; ce module ne fait que le dessin :
// il convertit ces coordonnées en mètres, place le stade, les joueurs animés et la caméra, et rend les points
// écran et jeu pour les glissés et les jauges. Three.js est chargé à la demande ; sans lui (hors ligne, WebGL absent,
// tests), Stade3D.ok() reste faux et penalty.js dessine en 2D comme avant.
const Stade3D = (() => {
  // Three.js et ses modules par jsDelivr (la même copie de Three pour tous), le joueur dans img/3d
  const CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/", MODEL = "img/3d/joueur.glb";
  const W = 800, H = 560;
  // le plan du but en 2D (penalty.js) : 340 px de large pour 7,32 m, 142 px de haut pour 2,44 m
  const GL = 230, GR = 570, GT = 120, GB = 262, PXH = 340 / 7.32, PXV = 142 / 2.44;
  const GW = 3.66, GH = 2.44;
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = u => 1 - Math.pow(1 - cl(u, 0, 1), 3);
  /** @type {any} */ let T = null, SU = null;
  let state = "idle", loading = null;
  /** @type {any} */ const R0 = {}; // les textures faites une seule fois
  /** @type {any} */ let R = null; // renderer, scène et décor, créés une fois et réutilisés

  // ---------- chargement ----------
  function webgl() {
    try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
  }
  function load() {
    if (loading) return loading;
    if (typeof document === "undefined" || typeof WebGLRenderingContext === "undefined" || !webgl()) { state = "off"; return loading = Promise.resolve(false); }
    state = "loading";
    return loading = Promise.all([import(CDN + "+esm"), import(CDN + "examples/jsm/loaders/GLTFLoader.js/+esm"), import(CDN + "examples/jsm/utils/SkeletonUtils.js/+esm")])
      .then(([three, gl, su]) => {
        T = three; SU = su;
        return new gl.GLTFLoader().loadAsync(MODEL);
      })
      .then(g => { prepModel(g); return warm(); })
      .then(() => { state = "ready"; return true; })
      .catch(() => { state = "off"; return false; });
  }
  // attend la 3D au plus `ms` millisecondes (elle se charge pendant la consigne du mini-jeu)
  function whenReady(ms) {
    if (state === "ready") return Promise.resolve(true);
    if (state === "off") return Promise.resolve(false);
    return Promise.race([load(), new Promise(r => setTimeout(() => r(false), ms))]);
  }
  const ok = () => state === "ready";

  // ---------- qualité : la finesse suit l'écran, puis baisse si les images ralentissent ----------
  // Seul le nombre de pixels change en cours de jeu. Couper une ombre ou un effet obligerait la carte graphique à refaire
  // ses programmes, et bloquerait le jeu une demi-seconde en pleine action : tout est donc fixé avant la première image.
  const Q = {
    small: typeof innerWidth === "number" && innerWidth < 700, k: 1, n: 0, sum: 0, last: 0, was: 0, lock: false,
    // la scène fait 800 unités de large ; `w` est sa largeur réelle à l'écran
    ratio(w) {
      const dpr = Math.min(2, (typeof devicePixelRatio === "number" && devicePixelRatio) || 1), cw = w || (Q.small ? innerWidth : 800), vh = R && R.size ? R.size[1] : H;
      const full = cw * dpr / W, most = Math.sqrt((Q.small ? 1.3e6 : 2.2e6) / (W * vh));
      return Math.max(.4, Math.min(full, most) * Q.k);
    }
  };
  function perf(t) {
    const d = t - Q.last; Q.last = t;
    if (d <= 0 || d > 1000 || Q.lock || document.hidden) return;
    Q.sum += Math.min(d, 120); if (++Q.n < 60) return;
    const avg = Q.sum / Q.n; Q.n = Q.sum = 0;
    // baisser n'a rien changé : l'écran lui-même tourne à 30 images par seconde. On rend sa netteté à l'image, pour de bon
    if (Q.was && avg > Q.was * .88) { Q.k = Math.min(1, Q.k / .8); Q.lock = true; repaint(); return; }
    Q.was = 0;
    if (avg > 21 && Q.k > .5) { Q.was = avg; Q.k *= .8; repaint(); }
  }
  function repaint() { const r = Q.ratio(R.cw), s = R.size; if (Math.abs(R.renderer.getPixelRatio() - r) < .01) return; R.renderer.setPixelRatio(r); if (R.win) R.renderer.setSize(s[0], s[1], false); else if (s) { R.size = null; resize(s[0], s[1]); } }

  // ---------- textures dessinées ----------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  // la pelouse : deux verts francs, des lignes nettes à toute distance (calculées par point, sans texture)
  function grassMat() {
    const m = new T.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = sh => {
      sh.uniforms.uDry = R0.dry = { value: 0 };
      sh.vertexShader = "varying vec3 vGw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGw = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = `varying vec3 vGw; uniform float uDry;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float ln(float d, float w) { return 1.0 - smoothstep(.06, .06 + w, abs(d)); }
        float box(vec2 p, float hx, float z1, float w) { return max(ln(abs(p.x) - hx, w) * step(-.06, p.y) * step(p.y, z1 + .06), ln(p.y - z1, w) * step(abs(p.x), hx + .06)); }
        ` + sh.fragmentShader.replace("#include <color_fragment>", `
        vec2 p = vGw.xz; float w = max(length(fwidth(p)), .004), far = distance(vGw, cameraPosition);
        // les bandes de tonte, au bord un peu mou, et leur damier léger
        float s = p.y / 5.5, k = smoothstep(-w * .3 - .012, w * .3 + .012, abs(fract(s * .5) - .5) - .25), k2 = step(.5, fract(p.x / 11.0));
        vec3 g = mix(vec3(.105, .335, .062), vec3(.185, .480, .095), k); g *= 1.0 + (k2 - .5) * .07;
        g *= 1.0 + (soft(p * .35) - .5) * .16;
        // des touffes dessinées, visibles de près
        float n = soft(p * vec2(26.0, 9.0)) * .6 + soft(p * vec2(61.0, 23.0) + 7.0) * .4;
        g *= 1.0 + (smoothstep(.42, .7, n) - .35) * .3 * smoothstep(17.0, 3.0, far);
        float field = step(abs(p.x), 34.0) * step(-.06, p.y);
        g = mix(g * .82, g, max(field, smoothstep(0.0, 1.0, field)));
        float l = max(ln(p.y, w), ln(abs(p.x) - 34.0, w) * step(-.06, p.y));
        l = max(l, max(box(p, 9.16, 5.5, w), box(p, 20.16, 16.5, w)));
        float c = length(p - vec2(0.0, 11.0)); l = max(l, ln(c - 9.15, w) * step(16.5, p.y)); l = max(l, 1.0 - smoothstep(.13, .13 + w, c));
        l = max(l, max(ln(p.y - 52.5, w), ln(length(p - vec2(0.0, 52.5)) - 9.15, w)));
        g = mix(g, vec3(.93, .97, .90), l * field * mix(.55, .95, smoothstep(.25, .02, w)));
        diffuseColor.rgb = mix(g, g * vec3(.72, .80, .86), uDry);`);
    };
    return m;
  }
  // les sièges : des rangées rondes aux couleurs du club, entre les supporters
  function seatTex(home) {
    return canvasTex(256, 256, (c, w, h) => {
      const col = new T.Color(home || "#3d63d8").lerp(new T.Color("#31407c"), .6), css = k => "#" + col.clone().multiplyScalar(k).getHexString();
      c.fillStyle = css(.42); c.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = css(.72); c.beginPath(); c.roundRect(x * 32 + 4, y * 32 + 5, 24, 20, 7); c.fill(); }
    }, [24, 7]);
  }
  function boardsTex(us, them) {
    const up = n => String(n || "").toUpperCase();
    const words = us ? [up(us.name), "KOVA SPORT", up(them && them.name), "ÉCLAIR · BOISSON OFFICIELLE", "TRAJECTOIRE", "BANQUE DU NORD", up(us.name) + " — " + up(them && them.name), "AÉRO LIGNES"]
      : ["TRAJECTOIRE", "KOVA SPORT", "LIGUE DES RÊVES", "ÉCLAIR · BOISSON OFFICIELLE", "BANQUE DU NORD"];
    // chaque annonceur a son fond : le club, du noir, du blanc cassé, du bleu nuit
    const skins = [[us && us.a || "#1b2a5c", us && inkFor(us.a) || "#ffffff"], ["#0b0d14", "#f3f3ee"], ["#e9e6dc", "#14161f"], ["#10244a", "#ffd84a"]];
    return canvasTex(2048, 64, (c, w, h) => {
      c.font = '900 italic 40px "Barlow Condensed", Impact, sans-serif'; c.textBaseline = "middle"; c.textAlign = "center";
      let x = 0, i = 0;
      while (x < w) { const txt = words[i % words.length], [bg, ink] = skins[i++ % skins.length], l = Math.max(230, c.measureText(txt).width + 90); c.fillStyle = bg; c.fillRect(x, 0, l, h); c.fillStyle = ink; c.fillText(txt, x + l / 2, h / 2 + 2); x += l; }
      // les diodes du panneau
      c.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
    }, [3, 1]);
  }
  function netTex() {
    return canvasTex(128, 128, (c, w, h) => {
      c.strokeStyle = "rgba(235,238,245,.95)"; c.lineWidth = 6;
      c.beginPath(); for (let i = 0; i <= w; i += 32) { c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); } c.stroke();
    }, [1, 1]);
  }
  function glowTex() {
    return canvasTex(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,240,1)"); g.addColorStop(.25, "rgba(255,250,220,.55)"); g.addColorStop(1, "rgba(255,250,220,0)"); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  }
  // le ballon : les douze pentagones d'un vrai ballon, calculés point par point sur la sphère
  function ballTex() {
    const g = (1 + Math.sqrt(5)) / 2, V = [];
    for (const a of [-1, 1]) for (const b of [-g, g]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
    const N = V.map(v => new T.Vector3(...v).normalize());
    return canvasTex(512, 256, (c, w, h) => {
      const im = c.createImageData(w, h), d = new T.Vector3();
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        const th = (y + .5) / h * Math.PI, ph = (x + .5) / w * Math.PI * 2; d.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
        let a = -1, b = -1; for (const n of N) { const q = n.dot(d); if (q > a) { b = a; a = q; } else if (q > b) b = q; }
        const seam = Math.abs(a - b) < .018 && a < .93, v = a > .932 ? [38, 42, 66] : a > .922 || seam ? [176, 184, 204] : [255, 255, 255];
        im.data.set([v[0], v[1], v[2], 255], i);
      }
      c.putImageData(im, 0, 0);
    });
  }

  // ---------- le public : des supporters dessinés, deux poses (assis, bras au ciel) ----------
  // Une planche de huit supporters et le masque de leur maillot ; chacun prend sa couleur. Deux triangles par personne.
  const FANS = 8;
  function fanAtlas() {
    const cw = 96, ch = 192, skins = ["#f6cfae", "#e2ab7c", "#b97a4b", "#7c4a2b", "#f1bf98", "#8f5a35", "#d39a6a", "#5d3823"], hairs = ["#2a1c14", "#5b3820", "#1b1512", "#d8a94e", "#8a4524", "#161214", "#3c2a1e", "#120e0d"];
    const sheet = mask => canvasTex(cw * FANS, ch * 2, c => {
      for (let i = 0; i < FANS; i++) for (let up = 0; up < 2; up++) {
        const X = i * cw + 48, Y = (up ? 0 : ch) + 96, skin = mask ? "#000" : skins[i], shirt = "#fff", line = (a, b, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
        // les bras d'abord, puis le buste, la tête et les cheveux
        for (const s of [-1, 1]) if (up) { const w = (i % 3 - 1) * 5; line([X + s * 19, Y + 12], [X + s * 32 + w, Y - 32], 13, skin); line([X + s * 19, Y + 12], [X + s * 25 + w * .4, Y - 6], 17, shirt); c.fillStyle = skin; c.beginPath(); c.arc(X + s * 33 + w, Y - 38, 8.5, 0, 7); c.fill(); }
          else { line([X + s * 22, Y + 14], [X + s * 27, Y + 46], 13, skin); line([X + s * 21, Y + 13], [X + s * 25, Y + 28], 17, shirt); }
        c.fillStyle = shirt; c.beginPath(); c.roundRect(X - 25, Y + 2, 50, 94, 18); c.fill();
        if (!mask) { c.fillStyle = "rgba(20,26,60,.10)"; c.fillRect(X + 8, Y + 6, 17, 90); }
        c.fillStyle = skin; c.beginPath(); c.arc(X, Y - 18, 24, 0, 7); c.fill();
        c.fillStyle = mask ? "#000" : hairs[i]; c.beginPath(); c.arc(X, Y - 21, 25, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(X, Y - 34, X - 25, Y - 22); c.fill();
        if (i % 4 === 1) { c.beginPath(); c.arc(X, Y - 22, 27, Math.PI, 0); c.fill(); c.fillRect(X - 27, Y - 24, 9, 30); c.fillRect(X + 18, Y - 24, 9, 30); }
        if (i % 4 === 3) { c.fillStyle = mask ? "#fff" : "#fff"; c.beginPath(); c.arc(X, Y - 24, 26, Math.PI, 0); c.fill(); c.fillRect(X - 30, Y - 27, 60, 7); }
        if (!mask) {
          c.fillStyle = "#231c2b"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(X + s * 8, Y - 14, 2.8, 4, 0, 0, 7); c.fill(); }
          c.beginPath(); if (up) { c.fillStyle = "#6b1f2a"; c.ellipse(X, Y - 3, 6, 5.5, 0, 0, 7); c.fill(); } else { c.strokeStyle = "#231c2b"; c.lineWidth = 2.4; c.arc(X, Y - 8, 6, .3, 2.8); c.stroke(); }
        }
        if (i % 5 === 2) { c.fillStyle = "#fff"; c.beginPath(); c.roundRect(X - 20, Y + 1, 40, 11, 5); c.fill(); if (!mask) { c.fillStyle = "#e9ecf5"; for (const q of [-14, 0, 14]) c.fillRect(X + q - 3, Y + 1, 6, 11); } }
      }
    });
    const photo = sheet(false), m = sheet(true); m.colorSpace = T.NoColorSpace;
    return { photo, mask: m };
  }
  function makeCrowd(stands) {
    const atlas = fanAtlas(), U = { uTime: { value: 0 }, uJump: { value: 0 }, uMask: { value: atlas.mask } };
    const spots = [];
    for (const [g, w, depth, rise] of stands) {
      g.updateMatrixWorld(true);
      const rows = Math.round(depth / 1.15);
      for (let r = 0; r < rows; r++) {
        const u = (r + .5) / rows, y = 2.2 + rise * u, z = -depth * u;
        for (let x = -w / 2 + .4; x < w / 2 - .4; x += .72 + Math.random() * .2) {
          // les escaliers, tous les douze mètres, et quelques sièges vides
          if (Math.abs(((x + w) % 12) - 6) < .65 || Math.random() < .05) continue;
          spots.push({ p: new T.Vector3(x, y, z).applyMatrix4(g.matrixWorld), ry: g.rotation.y, sh: lerp(1, .72, u) });
        }
      }
    }
    const geo = new T.PlaneGeometry(1.2, 2.4); geo.translate(0, 1.16, 0);
    const n = spots.length, cell = new Float32Array(n), shirt = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), shade = new Float32Array(n);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    const mat = new T.MeshBasicMaterial({ map: atlas.photo, alphaTest: .5, alphaToCoverage: true });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = "attribute float aCell; attribute vec3 aShirt; attribute float aShade; uniform float uTime; uniform float uJump; varying vec3 vShirt; varying float vShade;\n" + sh.vertexShader
        .replace("#include <uv_vertex>", "#include <uv_vertex>\n vec3 ip = vec3(instanceMatrix[3]); float ph = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);\n" +
          " float up = step(ph * .8 + .1 + .25 * sin(uTime * .007 + ph * 40.0), uJump) + step(.985, ph) * (1.0 - step(.5, uJump));\n" +
          ` vMapUv = vec2((aCell + uv.x) / ${FANS}.0, (min(up, 1.0) + uv.y) * .5); vShirt = aShirt; vShade = aShade;`)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.y += uJump * abs(sin(uTime * .010 + ph * 6.283)) * .4;\n transformed.x += sin(uTime * .0016 + ph * 12.0) * .05 * position.y;");
      sh.fragmentShader = "uniform sampler2D uMask; varying vec3 vShirt; varying float vShade;\n" + sh.fragmentShader.replace("#include <map_fragment>",
        "#include <map_fragment>\n diffuseColor.rgb *= mix(vec3(1.0), vShirt, texture2D(uMask, vMapUv).r) * vShade;");
    };
    const mesh = new T.InstancedMesh(geo, mat, n);
    spots.forEach((sp, i) => {
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), sp.ry + (Math.random() - .5) * .3); const k = .88 + Math.random() * .16; sc.set(Math.random() < .5 ? -k : k, k, k);
      mesh.setMatrixAt(i, m4.compose(sp.p, q, sc)); cell[i] = (Math.random() * FANS) | 0; shade[i] = sp.sh * (.92 + Math.random() * .14);
    });
    geo.setAttribute("aCell", new T.InstancedBufferAttribute(cell, 1)); geo.setAttribute("aShade", new T.InstancedBufferAttribute(shade, 1)); geo.setAttribute("aShirt", shirt);
    mesh.frustumCulled = false;
    const crowd = { mesh, U, n, spots, color(home) {
      // la couleur du club domine, par plaques : les supporters viennent en groupe
      const others = ["#ffffff", "#ffd23f", "#3a7bd5", "#f26b5b", "#4cc38a", "#e8ecf8", "#7a5cf0"], c = new T.Color(), h = new T.Color(home || "#c0392b");
      for (let i = 0; i < n; i++) {
        const p0 = spots[i].p, patch = Math.sin(p0.x * .31 + p0.y * .5) + Math.sin(p0.z * .27 - p0.y * .3);
        if (Math.random() < .66 + patch * .16) c.copy(h).multiplyScalar(.88 + Math.random() * .2); else c.set(others[(Math.random() * others.length) | 0]).multiplyScalar(.85 + Math.random() * .2);
        shirt.setXYZ(i, c.r, c.g, c.b);
      }
      shirt.needsUpdate = true;
    } };
    crowd.color();
    return crowd;
  }
  // ---------- les drapeaux : des toiles qui ondulent au-dessus du public (un shader les fait flotter) ----------
  function flagTex(a, b, i) {
    return canvasTex(128, 80, (c, w, h) => {
      c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b;
      if (i % 3 === 0) c.fillRect(0, h / 3, w, h / 3); else if (i % 3 === 1) c.fillRect(w / 3, 0, w / 3, h); else { c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.lineTo(0, h); c.fill(); }
    });
  }
  function makeFlags(stands, U) {
    const group = new T.Group(), list = [];
    const geo = new T.PlaneGeometry(2.4, 1.5, 12, 6); geo.translate(1.2, 0, 0);
    stands.forEach(([g, w, depth, rise], si) => {
      g.updateMatrixWorld(true);
      const n = si === 0 ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const u = .25 + Math.random() * .6, x = -w / 2 + 4 + (i + .5) * (w - 8) / n + (Math.random() - .5) * 3;
        const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, map: flagTex("#fff", "#ccc", 0) });
        mat.onBeforeCompile = sh => {
          sh.uniforms.uTime = U.uTime; sh.uniforms.uJump = U.uJump;
          sh.vertexShader = "uniform float uTime; uniform float uJump;\n" + sh.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\n float k = position.x / 2.4; transformed.z += sin(position.x * 2.6 - uTime * (.006 + uJump * .006) + " + (i * 1.7).toFixed(2) + ") * .28 * k;\n transformed.y += sin(position.x * 1.8 - uTime * .004) * .08 * k;");
        };
        const m = new T.Mesh(geo, mat);
        const p = new T.Vector3(x, 2.2 + rise * u + 1.9, -depth * u).applyMatrix4(g.matrixWorld);
        m.position.copy(p); m.rotation.y = g.rotation.y; m.rotation.z = .25 + Math.random() * .2;
        group.add(m); list.push(m);
      }
    });
    return { group, color(a, b) { list.forEach((m, i) => { if (m.material.map) m.material.map.dispose(); const alt = i % 4 === 3; m.material.map = flagTex(alt ? b : a, alt ? a : b, i); }); } };
  }
  // la banderole : le nom du club en grand, à la peinture
  function bannerTex(name, a, b) {
    return canvasTex(1024, 88, (c, w, h) => {
      c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; c.fillRect(0, 6, w, 4); c.fillRect(0, h - 10, w, 4);
      c.font = '900 italic 54px "Barlow Condensed", Impact, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = b;
      c.fillText(("Allez " + name + " · on est là !").toUpperCase(), w / 2, h / 2 + 3);
    });
  }
  // aux couleurs et au nom des équipes de la séance : panneaux, drapeaux, banderole
  // le lieu : grand stade ou petit terrain (opts.small), et la météo du match (pluie, neige)
  function venue(opts) {
    const small = !!opts.small, w = String(opts.weather || "");
    R.stands.visible = !small; R.banner.visible = !small;
    if (R.crowd) R.crowd.mesh.visible = !small;
    if (R.flags) R.flags.group.visible = !small;
    for (const b of R.boardMeshes || []) b.visible = !small;
    if (R.small) R.small.visible = small;
    if (R.rain) {
      const snow = /neige/i.test(w), on = snow || /pluie|averse|orage/i.test(w);
      R.rain.visible = on; R.rain.userData.snow = snow; R.rain.userData.speed = snow ? .0025 : .022;
      R.rain.material.size = snow ? .2 : .1;
      // le ciel se voile, la pelouse fonce, les ombres s'adoucissent
      R.sky.material.color.set(on ? "#a9b7cc" : "#ffffff"); R.scene.fog.color.set(on ? "#a6b8cc" : "#bfe0fb"); R.sun.intensity = on ? 1.2 : 2.3; R.hemi.intensity = on ? 1.9 : 1.7; if (R0.dry) R0.dry.value = on ? 1 : 0;
    }
  }
  function dressStadium(us, them) {
    if (!us) return;
    // mêmes équipes que la dernière fois (on rejoue) : le stade est déjà à leurs couleurs
    const key = [us.a, us.b, us.name, us.short, them && them.name].join("|"); if (R.dressed === key) return; R.dressed = key;
    if (R.crowd) R.crowd.color(us.a);
    // une image en remplace une autre : la matière reste la même, rien n'est à refaire
    const swap = (m, t) => { const old = m.map; m.map = t; if (old) old.dispose(); };
    swap(R.boardMat, boardsTex(us, them)); swap(R.seatMat, seatTex(us.a));
    const light = c => { try { const k = new T.Color(c); return k.r * .3 + k.g * .59 + k.b * .11 > .7; } catch (e) { return false; } };
    const b2 = us.b && us.b !== us.a ? us.b : "#ffffff";
    R.flags.color(us.a, b2);
    swap(R.banner.material, bannerTex(us.short || us.name || "", us.a, light(us.a) ? "#141633" : b2)); R.fx.color(us.a, b2);
  }

  // ---------- le décor, créé une fois ----------
  // tout ce qui ne bouge pas est fondu en un seul objet, coloré par sommet : un seul dessin par image au lieu de cent
  function bake(group) {
    group.updateMatrixWorld(true);
    const pos = [], nor = [], col = [], v = new T.Vector3(), nm = new T.Matrix3(), c = new T.Color();
    group.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, n = g.attributes.normal; nm.getNormalMatrix(m.matrixWorld); c.copy(m.material.color);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    return new T.Mesh(g, R0.baked || (R0.baked = new T.MeshLambertMaterial({ vertexColors: true })));
  }
  // le ciel : un dégradé et de gros nuages ronds, peints sur une sphère ; il se voile quand il pleut
  function makeSky() {
    const tex = canvasTex(2048, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2f7fe6"); g.addColorStop(.6, "#79bdf8"); g.addColorStop(1, "#d8f0ff"); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 15; i++) {
        const x = (i + .5) * w / 15 + (Math.random() - .5) * 60, y = h * (.42 + Math.random() * .4), k = .6 + Math.random() * .8, puffs = Array.from({ length: 6 }, (_, j) => [x + (j - 2.5) * 21 * k, y - Math.sin((j + .5) / 6 * Math.PI) * 17 * k, (13 + Math.sin((j + .5) / 6 * Math.PI) * 15) * k]);
        for (const [dy, col] of [[5, "#c9e2fa"], [0, "#ffffff"]]) { c.fillStyle = col; for (const [a, b, r] of puffs) { c.beginPath(); c.arc(a, b + (+dy) * k, r, 0, 7); c.fill(); } }
      }
    });
    tex.wrapS = T.RepeatWrapping;
    const m = new T.Mesh(new T.SphereGeometry(220, 32, 12, 0, Math.PI * 2, 0, Math.PI * .56), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false })); m.position.z = 20; m.renderOrder = -1; return m;
  }
  // ---------- la fête et la vitesse : confettis, poussière d'herbe, traînée du ballon ----------
  function makeEffects(scene) {
    const F = {};
    // les confettis tombent d'en haut ; tout est calculé par la carte graphique à partir d'un instant de départ
    const n = 260, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(.13, .2); g.index = q.index; g.attributes.position = q.attributes.position;
    const seed = new Float32Array(n * 4), col = new Float32Array(n * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    g.setAttribute("seed", new T.InstancedBufferAttribute(seed, 4)); g.setAttribute("col", new T.InstancedBufferAttribute(col, 3));
    const cu = F.cu = { uT: { value: 99 }, uAt: { value: new T.Vector3() } };
    F.confetti = new T.Mesh(g, new T.ShaderMaterial({ uniforms: cu, side: T.DoubleSide,
      vertexShader: `attribute vec4 seed; attribute vec3 col; uniform float uT; uniform vec3 uAt; varying vec3 vC;
        void main() { float t = max(0.0, uT - seed.w * .5), a = seed.x * 6.283, r = 1.5 + seed.y * 5.5, up = 5.0 + seed.z * 5.0; float e = 1.0 - exp(-t * 2.4);
          vec3 p = uAt + vec3(cos(a) * r * e, up * e - t * 1.35 + .4, sin(a) * r * e * .7); p.x += sin(t * 3.0 + seed.y * 20.0) * .25;
          float s = t * (4.0 + seed.x * 6.0), c1 = cos(s), s1 = sin(s); vec3 q = position; q = vec3(q.x * c1 - q.y * s1 * c1, q.x * s1 + q.y * c1 * c1, q.y * s1); vC = col * (.75 + .25 * abs(c1));
          p.y = max(p.y, .02); gl_Position = projectionMatrix * viewMatrix * vec4(p + q * step(.001, t) * smoothstep(6.0, 4.5, t), 1.0); }`,
      fragmentShader: "varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); \n#include <colorspace_fragment>\n }" }));
    F.confetti.frustumCulled = false; scene.add(F.confetti);
    F.color = (a, b) => { const p = [a, b, "#ffd23f", "#ffffff", a].map(x => new T.Color(x)); for (let i = 0; i < n; i++) p[i % 5].toArray(col, i * 3); g.attributes.col.needsUpdate = true; };
    F.color("#e8453c", "#3a7bd5"); F.party = (x, y, z) => { cu.uT.value = 0; cu.uAt.value.set(x, y, z); F.on = true; };
    // les bouffées : de petites boules claires qui gonflent puis disparaissent (glissade, appui, frappe)
    const N = 48, puffs = Array.from({ length: N }, () => ({ t: 1, l: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 })), dummy = new T.Object3D(); let next = 0;
    F.dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: 0xd9efb4, emissive: 0x4b6a34 }), N); F.dust.frustumCulled = false; scene.add(F.dust);
    F.puff = (x, z, k = 1, m = 4, y = .08) => { for (let i = 0; i < m; i++) { const a = Math.random() * 6.283, p = puffs[next = (next + 1) % N]; Object.assign(p, { t: 0, l: .28 + Math.random() * .25, x: x + Math.cos(a) * .1, y, z: z + Math.sin(a) * .1, vx: Math.cos(a) * 1.3 * k, vy: (.5 + Math.random()) * k, vz: Math.sin(a) * 1.3 * k, s: (.05 + Math.random() * .06) * k }); } };
    // la traînée : un ruban qui suit le ballon quand il va vite
    const L = 16, tp = new Float32Array(L * 6), ta = new Float32Array(L * 2), ti = []; for (let i = 0; i < L; i++) { ta[i * 2] = ta[i * 2 + 1] = 1 - i / (L - 1); if (i) ti.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const tg = new T.BufferGeometry(); tg.setAttribute("position", new T.BufferAttribute(tp, 3)); tg.setAttribute("a", new T.BufferAttribute(ta, 1)); tg.setIndex(ti);
    const tu = { k: { value: 0 } }; F.trail = new T.Mesh(tg, new T.ShaderMaterial({ uniforms: tu, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: "attribute float a; varying float vA; void main() { vA = a; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float vA; uniform float k; void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, vA * vA * .75 * k); }" })); F.trail.frustumCulled = false; scene.add(F.trail);
    let hist = [];
    F.step = (dt, ball, cam) => {
      const s = dt / 1000; if (F.on) { cu.uT.value += s; F.on = cu.uT.value < 6; } F.confetti.visible = !!F.on || !!F.warm;
      let live = 0; puffs.forEach((p, i) => { if (p.t < p.l) { p.t += s; live++; p.x += p.vx * s; p.y += p.vy * s; p.z += p.vz * s; p.vx *= .93; p.vz *= .93; p.vy -= 1.6 * s; } const u = Math.min(1, p.t / p.l); dummy.position.set(p.x, Math.max(.02, p.y), p.z); dummy.scale.setScalar(u < 1 ? p.s * (.6 + u) * (1 - u * u) + 1e-4 : 1e-5); dummy.updateMatrix(); F.dust.setMatrixAt(i, dummy.matrix); });
      F.dust.visible = live > 0 || !!F.warm; F.dust.instanceMatrix.needsUpdate = true;
      const b = ball.position, last = hist[0], d = last ? last.distanceTo(b) : 0;
      if (d > 4 || !ball.visible) hist = [];
      hist.unshift(b.clone()); if (hist.length > L) hist.pop();
      const v = s > 0 ? d / s : 0; tu.k.value += ((v > 9 && ball.visible ? 1 : 0) - tu.k.value) * .25; F.trail.visible = tu.k.value > .02 || !!F.warm;
      if (F.trail.visible) { const dir = new T.Vector3(), w = new T.Vector3(), c = new T.Vector3(), r = .1 * ball.scale.x; for (let i = 0; i < L; i++) { const p = hist[Math.min(i, hist.length - 1)], q = hist[Math.min(i + 1, hist.length - 1)]; dir.subVectors(p, q); c.subVectors(cam.position, p); w.crossVectors(dir, c); if (w.lengthSq() < 1e-9) w.set(1, 0, 0); w.normalize().multiplyScalar(r * (1 - i / L)); tp.set([p.x + w.x, p.y + w.y, p.z + w.z, p.x - w.x, p.y - w.y, p.z - w.z], i * 6); } tg.attributes.position.needsUpdate = true; }
    };
    return F;
  }
  // le stade se construit et se dessine par petits morceaux, une image de l'écran entre chacun : pendant qu'il se prépare,
  // la page (la consigne du mini-jeu qui s'affiche, par exemple) reste fluide
  const breathe = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
  async function setup() {
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Q.ratio()); renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(); scene.fog = new T.Fog(0xbfe0fb, 70, 260);
    const camera = new T.PerspectiveCamera(31, W / H, 0.1, 400), sky = makeSky(); scene.add(sky);
    await breathe();
    const put = (g, geo, color, x = 0, y = 0, z = 0, fn) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color })); m.position.set(x, y, z); if (fn) fn(m); g.add(m); return m; };
    const boxG = (...a) => new T.BoxGeometry(...a), cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
    // plein après-midi : un ciel bleu qui éclaire tout, un grand soleil qui porte les ombres
    const hemi = new T.HemisphereLight(0xdcecff, 0x8fae74, 1.7); scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff3d9, 2.3); sun.position.set(-12, 30, 26); sun.target.position.set(0, 0, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 80 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);

    const pitch = new T.Mesh(new T.PlaneGeometry(260, 260), grassMat()); pitch.rotation.x = -Math.PI / 2; pitch.position.z = 20; pitch.receiveShadow = true; scene.add(pitch);

    // le but : des poteaux ronds et francs, un filet (le fond est déformable pour gonfler sur un but)
    const goal = new T.Group(), white = "#ffffff", frameG = new T.Group();
    for (const x of [-GW - .02, GW + .02]) { put(frameG, cyl(.075, .075, GH + .1), white, x, GH / 2, 0); put(frameG, cyl(.03, .03, Math.hypot(GH, 1.2), 8), "#e6ebf6", x, GH / 2, -1.6, m => { m.rotation.x = Math.atan2(1.2, GH); }); }
    put(frameG, cyl(.075, .075, GW * 2 + .19), white, 0, GH + .02, 0, m => { m.rotation.z = Math.PI / 2; });
    const posts = bake(frameG); posts.castShadow = true; goal.add(posts);
    const nt = netTex(), netMat = (rx, ry) => { const t = nt.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false }); };
    const backGeo = new T.PlaneGeometry(GW * 2, Math.hypot(GH, 1.2), 28, 12);
    const back = new T.Mesh(backGeo, netMat(9, 3.4)); back.position.set(0, GH / 2, -1.6); back.rotation.x = Math.atan2(1.2, GH); back.userData.base = Float32Array.from(backGeo.attributes.position.array);
    const roof = new T.Mesh(new T.PlaneGeometry(GW * 2, 1), netMat(9, 1.2)); roof.rotation.x = -Math.PI / 2; roof.position.set(0, GH, -0.5);
    const sideGeo = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 0, 0, -2.2, 0, GH, -1, 0, GH, 0], 3)); g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 2.2, 0, 1, 2.44, 0, 2.44], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const sm = netMat(1.25, 1.25), sL = new T.Mesh(sideGeo(), sm), sR = new T.Mesh(sideGeo(), sm); sL.position.x = -GW; sR.position.x = GW; goal.add(back, roof, sL, sR); scene.add(goal);
    await breathe();

    // les panneaux, en couleurs franches
    const boardMat = new T.MeshBasicMaterial({ map: boardsTex() }), boards = new T.Mesh(boxG(66, 1, .3), boardMat); boards.position.set(0, .5, -5); scene.add(boards);
    const sideBoardsL = boards.clone(); sideBoardsL.rotation.y = Math.PI / 2; sideBoardsL.position.set(-36, .5, 28); scene.add(sideBoardsL);
    const sideBoardsR = boards.clone(); sideBoardsR.rotation.y = -Math.PI / 2; sideBoardsR.position.set(36, .5, 28); scene.add(sideBoardsR);

    // les tribunes : un muret clair, des gradins aux couleurs du club, un toit blanc porté par des arceaux
    const stands = new T.Group(), solid = new T.Group(), seatMat = new T.MeshLambertMaterial({ map: seatTex() });
    const stand = (w, depth, rise, x, z, ry) => {
      const g = new T.Group(), s = new T.Group(); for (const q of [g, s]) { q.position.set(x, 0, z); q.rotation.y = ry; } stands.add(g); solid.add(s);
      put(s, boxG(w, 2.2, .6), "#eef2fb", 0, 1.1, 0); put(s, boxG(w, .35, .75), "#ffd23f", 0, 2.25, 0);
      const slope = new T.Mesh(new T.PlaneGeometry(w, Math.hypot(depth, rise)), seatMat); slope.position.set(0, 2.2 + rise / 2, -depth / 2); slope.rotation.x = -Math.atan2(depth, rise); g.add(slope);
      const top = 2.2 + rise; put(s, boxG(w, 6, .6), "#c4d0ea", 0, top + 2, -depth - .3);
      put(s, boxG(w + 2, .7, depth * .62), "#ffffff", 0, top + 5.2, -depth * .72, m => { m.rotation.x = .1; }); put(s, boxG(w + 2, 1.1, .5), "#e4eaf8", 0, top + 6, -depth * .41);
      for (let i = -w / 2 + 6; i <= w / 2 - 6; i += 14) { put(s, cyl(.28, .28, 7, 8), "#dbe3f5", i, top + 2.6, -depth * .97); put(s, boxG(.5, .8, depth * .6), "#cdd8ef", i, top + 4.6, -depth * .72, m => { m.rotation.x = .1; }); }
      return g;
    };
    const behind = stand(96, 24, 15, 0, -9, 0), left = stand(84, 22, 13, -40, 28, Math.PI / 2), right = stand(84, 22, 13, 40, 28, -Math.PI / 2), far = stand(110, 26, 17, 0, 72, Math.PI);
    // les pylônes
    for (const [x, z] of [[-52, -24], [52, -24], [-54, 86], [54, 86]]) { put(solid, cyl(.5, .9, 40, 8), "#dbe3f5", x, 20, z); put(solid, boxG(9, 5, .8), "#f7faff", x, 41, z, m => m.lookAt(0, 0, 20)); for (let i = 0; i < 6; i++) put(solid, new T.SphereGeometry(.75, 8, 6), "#fff6c2", x + (i % 3 - 1) * 2.4 * .9, 40 + (i / 3 | 0) * 2.1, z + (z < 0 ? .7 : -.7)); }
    const shell = bake(solid); stands.add(shell); scene.add(stands);
    await breathe();
    const crowd = makeCrowd([[behind, 96, 24, 15], [left, 84, 22, 13], [right, 84, 22, 13], [far, 110, 26, 17]]); scene.add(crowd.mesh);
    await breathe();
    const flags = makeFlags([[behind, 96, 24, 15], [left, 84, 22, 13], [right, 84, 22, 13]], crowd.U); scene.add(flags.group);
    const banner = new T.Mesh(new T.PlaneGeometry(26, 1.5), new T.MeshBasicMaterial({ map: bannerTex("", "#fff", "#222"), side: T.DoubleSide })); banner.position.set(0, 1.5, -8.6); scene.add(banner);

    const ball = new T.Mesh(new T.SphereGeometry(.11, 28, 18), new T.MeshLambertMaterial({ map: ballTex(), emissive: 0x4a4f66 })); ball.castShadow = true; scene.add(ball);
    await breathe();

    // le petit terrain (centre de formation, essai) : une main courante, le club-house, des arbres ronds et quelques parents
    const sg = new T.Group();
    for (const [w, x, z, ry] of [[64, 0, -4.5, 0], [52, -35, 20, Math.PI / 2], [52, 35, 20, Math.PI / 2]]) { put(sg, boxG(w, .12, .12), white, x, 1, z, m => { m.rotation.y = ry; }); for (let i = -w / 2; i <= w / 2; i += 4) put(sg, cyl(.06, .06, 1, 6), white, x + (ry ? 0 : i), .5, z + (ry ? i : 0)); }
    put(sg, boxG(20, .8, 1.6), "#e7ddc9", -12, .4, -7.4); put(sg, boxG(20, 1.6, 1.8), "#d9ccb2", -12, .8, -9);
    const coats = ["#e8564a", "#3a7bd5", "#ffb52e", "#4cc38a", "#8d6bf2", "#f27fae"], skinsP = ["#f6cfae", "#d79f6f", "#a86b45", "#6b4129"], hairsP = ["#2a1c14", "#7b4f2c", "#161214", "#d9b25f"];
    for (let i = 0; i < 16; i++) {
      const on = i < 9, x = on ? -20.6 + i * 2.1 + Math.random() * .4 : -4 + (i - 9) * 4 + Math.random(), y = on ? 1.6 : 0, z = on ? -9 : -6 - Math.random();
      put(sg, new T.CapsuleGeometry(.3, .55, 4, 10), coats[i % 6], x, y + .56, z); put(sg, new T.SphereGeometry(.27, 14, 10), skinsP[i % 4], x, y + 1.36, z); put(sg, new T.SphereGeometry(.285, 14, 8, 0, 7, 0, 1.5), hairsP[(i * 3) % 4], x, y + 1.4, z - .03);
      if (!on) for (const s of [-1, 1]) put(sg, cyl(.09, .09, .5, 8), "#34406b", x + s * .13, .22, z);
    }
    const tree = (x, z, k, c) => { put(sg, cyl(.3 * k, .42 * k, 3 * k, 7), "#8a5a3a", x, 1.5 * k, z); for (const [a, b, d, r] of [[0, 4.6, 0, 2.3], [1.4, 3.7, .4, 1.6], [-1.4, 3.9, -.2, 1.7], [.2, 6, .2, 1.6]]) put(sg, new T.IcosahedronGeometry(r * k, 2), c, x + a * k, b * k, z + d * k); };
    await breathe();
    const greens = ["#4fae4a", "#63c257", "#3f9a4c", "#7bcf5a"]; for (let x = -66, i = 0; x <= 66; x += 6 + Math.random() * 2.5, i++) if (x < 10 || x > 34) tree(x, -19 - Math.random() * 7, .9 + Math.random() * .6, greens[i % 4]);
    for (let z = -4, i = 0; z <= 74; z += 7 + Math.random() * 3, i++) for (const s of [-1, 1]) tree(s * (45 + Math.random() * 6), z, .9 + Math.random() * .6, greens[(i + (s > 0 ? 2 : 0)) % 4]);
    for (let x = -42, i = 0; x <= 42; x += 7, i++) tree(x, 78 + Math.random() * 5, 1.1 + Math.random() * .5, greens[i % 4]);
    await breathe();
    // des collines au loin
    for (const [x, z, r] of [[-70, -95, 46], [10, -120, 58], [85, -90, 44], [-120, 20, 50], [125, 30, 52]]) put(sg, new T.SphereGeometry(r, 24, 10, 0, 7, 0, 1.6), "#86c98a", x, -r * .62, z);
    const hx = 22, hz = -15; put(sg, boxG(17, 4.6, 7), "#fff4dc", hx, 2.3, hz); put(sg, boxG(17.1, 1, 7.1), "#e8564a", hx, .5, hz); put(sg, cyl(5.6, 5.6, 18.4, 3), "#d9483f", hx, 5.6, hz, m => { m.rotation.set(0, 0, Math.PI / 2); m.scale.set(.62, 1, .95); m.rotation.x = 0; });
    for (let i = 0; i < 5; i++) { put(sg, boxG(1.9, 1.5, .1), white, hx - 6.4 + i * 3.2, 2.9, hz + 3.55); put(sg, boxG(1.5, 1.1, .12), "#8ed0f5", hx - 6.4 + i * 3.2, 2.9, hz + 3.6); }
    await breathe();
    const small = new T.Group(); small.add(bake(sg)); small.visible = false; scene.add(small);
    await breathe();

    // la pluie (ou la neige) autour de l'action
    const nDrops = 900, dropPos = new Float32Array(nDrops * 3); for (let i = 0; i < nDrops; i++) { dropPos[i * 3] = (Math.random() - .5) * 40; dropPos[i * 3 + 1] = Math.random() * 18; dropPos[i * 3 + 2] = -4 + Math.random() * 44; }
    const dropGeo = new T.BufferGeometry(); dropGeo.setAttribute("position", new T.BufferAttribute(dropPos, 3));
    const rain = new T.Points(dropGeo, new T.PointsMaterial({ map: glowTex(), color: 0xffffff, size: .12, transparent: true, opacity: .8, depthWrite: false })); rain.visible = false; scene.add(rain);
    R = { renderer, scene, camera, ball, back, stands, sun, hemi, sky, crowd, flags, banner, boardMat, boardMeshes: [boards, sideBoardsL, sideBoardsR], small, rain, seatMat, actors: new T.Group(), fx: makeEffects(scene) };
    scene.add(R.actors);
  }

  // ---------- les joueurs : le footballeur stylisé (tools/joueur.js), animé par de vrais mouvements filmés ----------
  // instants clés mesurés dans les fichiers (secondes) : contact du pied ; pour le gardien, le moment où il est en l'air,
  // bras tendus (pour les plongeons, c'est avant qu'il ne retombe au sol, vers 1,35 s)
  const HIT = { penalty: .73, frappe_course: .42 };
  const DIVES = {
    gb_plongeon_g: { ext: 1.1, span: .4, hand: "LeftHand" }, gb_plongeon_d: { ext: 1.05, span: .4, hand: "RightHand" },
    gb_arret: { ext: .4, span: .3, hand: "RightHand" }, gb_arret_haut: { ext: .83, span: .5, hand: "RightHand" }, gb_ramasse: { ext: .73, span: .4, hand: "RightHand" }
  };
  /** @type {any} */ let M = null;
  const q1 = () => new T.Quaternion(), UP = () => new T.Vector3(0, 1, 0);
  function prepModel(gltf) {
    const clips = {}, inPlace = {};
    for (const c of gltf.animations) {
      clips[c.name] = c;
      // version « sur place » : le bassin garde sa hauteur, le déplacement au sol est fait par le jeu
      const ip = c.clone(), tr = ip.tracks.find(t => /Hips\.position$/.test(t.name));
      if (tr) { const v = tr.values = tr.values.slice(), x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
      inPlace[c.name] = ip;
    }
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    M = { scene: gltf.scene, clips, inPlace, info: {} };
    // mesures prises une fois sur un exemplaire caché : le pied au contact, les mains au bout du plongeon
    const probe = SU.clone(M.scene), mx = new T.AnimationMixer(probe);
    const at = (clip, t, bone) => { mx.stopAllAction(); mx.clipAction(clip).play(); mx.setTime(t); probe.updateMatrixWorld(true); return new T.Vector3().setFromMatrixPosition(probe.getObjectByName("mixamorig5" + bone).matrixWorld); };
    M.info.penFoot = at(clips.penalty, HIT.penalty, "RightFoot");
    M.info.kickFoot = at(inPlace.frappe_course, HIT.frappe_course, "RightFoot");
    for (const [n, d] of Object.entries(DIVES)) M.info[n] = at(inPlace[n], d.ext, d.hand);
    writeClips(probe, mx);
  }
  // ---------- les mouvements tirés des autres ----------
  // le sprint : la course filmée est un petit trot ; on ouvre la foulée et les bras en écartant chaque pose de la pose
  // moyenne, puis on relève le bassin là où un pied passerait sous la pelouse
  function sprintClip(base, probe, mx) {
    const c = base.clone(), gain = n => /UpLeg/.test(n) ? 1.42 : /Leg/.test(n) ? 1.3 : /Arm/.test(n) ? 1.55 : /Spine|Shoulder/.test(n) ? 1.3 : 0, q = q1(), m = q1(), id = q1();
    let hips = null; c.name = "sprint";
    for (const tr of c.tracks) {
      if (/position$/.test(tr.name)) { hips = tr; continue; }
      const g = gain(tr.name); if (!g) continue;
      const v = tr.values = Float32Array.from(tr.values), s = [0, 0, 0, 0];
      for (let i = 0; i < v.length; i += 4) { const k = v[i] * v[0] + v[i + 1] * v[1] + v[i + 2] * v[2] + v[i + 3] * v[3] < 0 ? -1 : 1; for (let j = 0; j < 4; j++) s[j] += v[i + j] * k; }
      m.set(...s).normalize(); const inv = m.clone().invert();
      for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(inv); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const a = 2 * Math.acos(Math.min(1, q.w)), n = Math.sqrt(Math.max(1e-9, 1 - q.w * q.w)); q.setFromAxisAngle(new T.Vector3(q.x / n, q.y / n, q.z / n), a * g).premultiply(m).toArray(v, i); }
    }
    hips.values = Float32Array.from(hips.values); mx.stopAllAction(); mx.clipAction(c).play();
    for (let i = 0; i < hips.times.length; i++) {
      mx.setTime(Math.min(hips.times[i], c.duration - 1e-3)); probe.updateMatrixWorld(true);
      const low = Math.min(...["LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"].map(b => new T.Vector3().setFromMatrixPosition(probe.getObjectByName("mixamorig5" + b).matrixWorld).y - (/Foot/.test(b) ? .1 : .03)));
      hips.values[i * 3 + 1] -= low * 100 * (low < 0 ? 1 : .45);
    }
    mx.uncacheClip(c); return c;
  }
  // une pose écrite à la main : la hauteur du bassin, la direction des bras, le point où se pose chaque pied (mètres, le
  // joueur regarde vers z, sa gauche est vers x) ; les genoux se plient d'eux-mêmes. Une suite de poses fait un mouvement.
  function authored(probe, mx, name, loop, keys) {
    const B = n => probe.getObjectByName("mixamorig5" + n), names = ["Hips", "Spine", "Spine1", "Head", ...["Left", "Right"].flatMap(s => ["Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot"].map(b => s + b))], out = {}, times = keys.map(k => k.t), V = a => new T.Vector3(...a);
    mx.stopAllAction(); mx.clipAction(M.inPlace.attente).play(); mx.setTime(.5); probe.updateMatrixWorld(true);
    const rest = {}; for (const n of names) rest[n] = B(n).quaternion.clone(); const foot = {}; for (const s of ["Left", "Right"]) foot[s] = B(s + "Foot").getWorldQuaternion(q1()); const hp = B("Hips").position.clone(); mx.stopAllAction();
    const pos = [];
    for (const k of keys) {
      for (const n of names) B(n).quaternion.copy(rest[n]);
      B("Hips").position.set(hp.x + (k.hx || 0) * 100, k.h * 100, hp.z + (k.hz || 0) * 100); probe.updateMatrixWorld(true);
      if (k.yaw) turnBone(B("Hips"), UP(), k.yaw);
      probe.updateMatrixWorld(true); turnBone(B("Spine"), V([1, 0, 0]), k.bend || 0); turnBone(B("Spine1"), V([0, 0, 1]), k.tilt || 0); probe.updateMatrixWorld(true); turnBone(B("Head"), V([1, 0, 0]), k.head || 0); probe.updateMatrixWorld(true);
      for (const [s, a, f] of [["Left", k.L, k.fl], ["Right", k.R, k.fr]]) {
        pointBone(B(s + "Arm"), V(a[0])); pointBone(B(s + "ForeArm"), V(a[1])); pointBone(B(s + "Hand"), V(a[1]));
        const hip = new T.Vector3().setFromMatrixPosition(B(s + "UpLeg").matrixWorld), to = V(f.slice(0, 3)).sub(hip), l1 = .358, l2 = .402, d = Math.min(to.length(), l1 + l2 - .004), dir = to.normalize(), pole = V([s === "Left" ? .28 : -.28, 0, 1]); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
        const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), knee = dir.clone().multiplyScalar(l1 * cosA).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
        pointBone(B(s + "UpLeg"), knee); pointBone(B(s + "Leg"), dir.clone().multiplyScalar(d).sub(knee)); const ft = B(s + "Foot"), w = q1().setFromAxisAngle(V([1, 0, 0]), f[3] || 0).multiply(foot[s]); ft.quaternion.copy(ft.parent.getWorldQuaternion(q1()).invert().multiply(w)); ft.updateMatrixWorld(true);
      }
      for (const n of names) (out[n] ||= []).push(...B(n).quaternion.toArray()); pos.push(...B("Hips").position.toArray());
    }
    const smooth = tr => { tr.setInterpolation(T.InterpolateSmooth); return tr; }, tracks = names.map(n => { const v = out[n]; for (let i = 4; i < v.length; i += 4) if (v[i] * v[i - 4] + v[i + 1] * v[i - 3] + v[i + 2] * v[i - 2] + v[i + 3] * v[i - 1] < 0) for (let j = 0; j < 4; j++) v[i + j] *= -1; return new T.QuaternionKeyframeTrack("mixamorig5" + n + ".quaternion", times, v); });
    tracks.push(smooth(new T.VectorKeyframeTrack("mixamorig5Hips.position", times, pos)));
    M.clips[name] = M.inPlace[name] = new T.AnimationClip(name, times[times.length - 1], tracks);
  }
  function writeClips(probe, mx) {
    M.clips.sprint = M.inPlace.sprint = sprintClip(M.inPlace.course, probe, mx);
    // le saut de joie : il s'accroupit, décolle bras et jambes en étoile, retombe en souplesse
    const down = { t: 0, h: .68, bend: .35, head: -.25, L: [[.5, -.7, -.5], [.3, -.8, .1]], R: [[-.5, -.7, -.5], [-.3, -.8, .1]], fl: [.17, .11, 0], fr: [-.17, .11, 0] };
    authored(probe, mx, "joie", true, [down, { t: .15, h: .95, bend: -.05, head: -.2, L: [[.5, .75, .3], [.2, 1, .2]], R: [[-.5, .75, .3], [-.2, 1, .2]], fl: [.14, .16, 0, .5], fr: [-.14, .16, 0, .5] },
      { t: .36, h: 1.36, bend: -.16, head: -.3, L: [[.62, .8, .05], [.4, .95, .1]], R: [[-.62, .8, .05], [-.4, .95, .1]], fl: [.46, .68, -.1, .5], fr: [-.46, .68, -.1, .5] },
      { t: .58, h: .95, bend: .02, head: -.25, L: [[.85, .45, .1], [.4, .9, .2]], R: [[-.85, .45, .1], [-.4, .9, .2]], fl: [.19, .15, .02, .3], fr: [-.19, .15, .02, .3] }, { ...down, t: .76 }]);
    // le poing rageur
    const p0 = { h: .8, bend: .1, head: -.1, L: [[.45, -.75, .1], [.1, -.5, .8]], fl: [.22, .11, .12], fr: [-.22, .11, -.12] };
    authored(probe, mx, "joie_poing", true, [{ ...p0, t: 0, yaw: -.25, R: [[-.55, .65, .5], [-.1, 1, .25]] }, { ...p0, t: .22, h: .72, bend: .32, head: .15, yaw: .3, R: [[-.5, -.6, -.35], [-.05, .45, .85]] }, { ...p0, t: .42, h: .74, bend: .28, head: .1, yaw: .25, R: [[-.5, -.55, -.3], [-.05, .55, .8]] }, { ...p0, t: .72, yaw: -.25, R: [[-.55, .65, .5], [-.1, 1, .25]] }]);
    // la glissade sur les genoux, bras ouverts, la tête vers le ciel
    const g0 = { h: .5, bend: -.3, head: -.35, fl: [.17, .1, -.38, 1.35], fr: [-.17, .1, -.38, 1.35] };
    authored(probe, mx, "joie_genou", true, [{ ...g0, t: 0, L: [[.9, .1, .1], [.75, .55, .2]], R: [[-.9, .1, .1], [-.75, .55, .2]] }, { ...g0, t: .5, h: .47, bend: -.4, L: [[.85, .35, .05], [.6, .8, .15]], R: [[-.85, .35, .05], [-.6, .8, .15]] }, { ...g0, t: 1, L: [[.9, .1, .1], [.75, .55, .2]], R: [[-.9, .1, .1], [-.75, .55, .2]] }]);
    // le coup de tête : appel, détente, le buste s'arme en arrière puis claque (à 0,40 s), réception
    const h0 = { L: [[.7, -.5, -.3], [.4, .1, .8]], R: [[-.7, -.5, -.3], [-.4, .1, .8]] };
    authored(probe, mx, "tete_saut", false, [{ ...h0, t: 0, h: .72, bend: .4, head: -.3, L: [[.4, -.7, -.6], [.2, -.8, .1]], R: [[-.4, -.7, -.6], [-.2, -.8, .1]], fl: [.13, .11, .12], fr: [-.13, .11, -.14] }, { ...h0, t: .14, h: .98, bend: 0, head: -.3, fl: [.12, .2, .04, .6], fr: [-.12, .2, -.06, .6] },
      { ...h0, t: .3, h: 1.24, bend: -.34, head: -.35, L: [[.85, .1, .3], [.4, .5, .7]], R: [[-.85, .1, .3], [-.4, .5, .7]], fl: [.13, .62, -.26, .9], fr: [-.13, .58, -.32, .9] }, { ...h0, t: .41, h: 1.27, bend: .5, head: .2, L: [[.8, -.3, -.5], [.5, .1, .5]], R: [[-.8, -.3, -.5], [-.5, .1, .5]], fl: [.14, .56, .16, .3], fr: [-.14, .56, .1, .3] },
      { ...h0, t: .64, h: .9, bend: .3, head: -.1, fl: [.18, .13, .1], fr: [-.18, .13, -.06] }, { ...h0, t: .76, h: .72, bend: .42, head: -.3, fl: [.19, .11, .1], fr: [-.19, .11, -.06] }, { ...h0, t: 1, h: .87, bend: .05, L: [[.35, -.9, .1], [.1, -.9, .3]], R: [[-.35, -.9, .1], [-.1, -.9, .3]], fl: [.17, .11, .06], fr: [-.17, .11, -.04] }]);
    // la déception : les mains montent sur la tête, puis il plie, vidé
    const d0 = { fl: [.16, .11, .02], fr: [-.16, .11, -.02] };
    authored(probe, mx, "deception", false, [{ ...d0, t: 0, h: .88, L: [[.35, -.9, .1], [.1, -.9, .3]], R: [[-.35, -.9, .1], [-.1, -.9, .3]] }, { ...d0, t: .7, h: .88, bend: -.12, head: -.3, L: [[.8, .5, .15], [-.62, .7, .1]], R: [[-.8, .5, .15], [.62, .7, .1]] }, { ...d0, t: 1.5, h: .86, bend: .05, head: .15, L: [[.8, .5, .2], [-.62, .7, .1]], R: [[-.8, .5, .2], [.62, .7, .1]] }, { ...d0, t: 2.5, h: .78, bend: .62, head: .3, L: [[.15, -.75, .55], [-.02, -.95, .1]], R: [[-.15, -.75, .55], [.02, -.95, .1]], fl: [.2, .11, .02], fr: [-.2, .11, .02] }]);
  }
  function numberTex(n, ink) {
    return canvasTex(128, 128, (c, w, h) => { c.font = '900 118px "Barlow Condensed", Impact, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = ink; c.fillText(String(n), w / 2, h / 2 + 8); });
  }
  const rgb = hex => { const v = parseInt(String(hex).replace("#", "").padEnd(6, "0").slice(0, 6), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const inkFor = hex => { const [r, g, b] = rgb(hex); return r * .3 + g * .59 + b * .11 > 150 ? "#141633" : "#ffffff"; };
  // la peinture du joueur : chaque point du corps sait où il est au repos (vB, en centimètres). Le visage, le col, les
  // rayures, le numéro et les bandes des chaussettes sont tracés d'après cette position : nets à toute distance, sans image.
  // Une seule matière pour tout le corps, avec une ombre franche et un liseré de ciel.
  function lookMat(o) {
    const c = (v, d) => new T.Color(hslComma(v || d)), lum = v => v.r * .3 + v.g * .59 + v.b * .11;
    const shirt = c(o.shirt, "#fff"), trim = c(o.trim, "#fff"); if (Math.abs(lum(shirt) - lum(trim)) < .12) trim.set(lum(shirt) > .4 ? "#1d2440" : "#ffffff");
    return new T.ShaderMaterial({ fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {
      uC: { value: [c(o.skin), shirt, c(o.shorts, "#fff"), c(o.socks, "#fff"), c(o.boots, "#ff5a36"), c(o.hair, "#222"), c(o.gloves, "#ffd23f")] }, uTrim: { value: trim }, uStyle: { value: o.style || 0 }, uMood: { value: 0 }, uBlink: { value: 0 },
      uShave: { value: o.hairStyle === 0 ? 1 : 0 }, uInk: { value: new T.Color(o.numInk || inkFor("#" + shirt.getHexString(T.SRGBColorSpace))) }, uSun: { value: new T.Vector3(-.32, .78, .54) } }]),
      vertexShader: `attribute float _zone; varying vec3 vB, vN, vW; varying float vZ;
        #include <common>
        #include <skinning_pars_vertex>
        #include <fog_pars_vertex>
        void main() { vB = position; vZ = _zone;
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          vN = mat3(modelMatrix) * objectNormal;
          #include <begin_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uC[7]; uniform vec3 uTrim, uInk, uSun; uniform float uStyle, uMood, uBlink, uShave; uniform sampler2D uNum; varying vec3 vB, vN, vW; varying float vZ;
        #include <common>
        #include <fog_pars_fragment>
        float in1(float d) { return smoothstep(fwidth(d), -fwidth(d), d); } // 1 à l'intérieur (d < 0), bord lissé
        float oval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW), col; float gloss = 0.0; int z = int(vZ + .5); vec3 b = vB; float ax = abs(b.x);
          if (z == 0) {
            col = uC[0];
            if (b.y > 151.0 && ax < 20.0) {
              if (uShave > .5) col = mix(col, uC[5], .5 * in1(max(-(b.y - 172.0 + b.z * .28), -(b.y - 158.0))));
              if (b.z > 3.0) {
                vec2 e = vec2(ax - 6.1, b.y - 167.6); float open = mix(1.0, .12, max(uBlink, uMood > 1.5 ? 1.0 : 0.0));
                col = mix(col, col * vec3(1.0, .72, .68), .45 * smoothstep(1.0, .0, length(vec2(ax - 9.6, b.y - 161.8) / vec2(3.6, 2.6))));
                col = mix(col, vec3(1.0), in1(oval(e, vec2(3.3, 4.1 * open)))); col = mix(col, vec3(.055, .045, .09), in1(oval(e + vec2(.55, .1), vec2(2.15, 3.0 * open))));
                col = mix(col, vec3(1.0), in1(oval(vec2(b.x - sign(b.x) * 6.1 - .35, b.y - 169.0), vec2(.8, .95 * open))) * step(.5, open));
                float br = (uMood < -.5 ? -.35 : uMood > .5 ? .25 : .10); col = mix(col, uC[5] * .75, in1(max(abs(b.y - 173.6 - (uMood > .5 ? .8 : 0.0) + (ax - 6.2) * (br + (ax - 6.2) * .035)) - .85, abs(ax - 6.3) - 3.5)));
                float m = uMood > .5 ? max(oval(vec2(b.x, b.y - 158.8), vec2(4.6, 4.2)), b.y - 158.8) : uMood < -.5 ? max(abs(b.y - 155.4 - b.x * b.x * -.07) - .45, ax - 3.0) : max(abs(b.y - 156.6 - b.x * b.x * .06) - .45, ax - 3.6);
                vec3 mc = uMood > .5 ? mix(vec3(.30, .03, .06), vec3(1.0), in1(157.3 - b.y)) : uC[0] * .32; col = mix(col, mc, in1(m));
              }
            }
          } else if (z == 1) {
            col = uC[1]; float w = 0.0;
            if (uStyle > .5 && uStyle < 1.5) w = in1(abs(fract(b.x / 11.0) - .5) * 11.0 - 2.7) * step(ax, 21.0) * (1.0 - step(b.z, -2.0) * in1(ax - 13.0) * in1(abs(b.y - 122.0) - 13.0));
            else if (uStyle > 1.5 && uStyle < 2.5) w = in1(abs(b.y - 121.0) - 4.2) * step(ax, 21.0) * step(0.0, b.z);
            else if (uStyle > 2.5) w = in1(23.0 - ax);
            w = max(w, max(in1(145.6 - b.y) * step(ax, 12.0), max(in1(31.6 - ax), in1(b.y - 92.0)))); col = mix(col, uTrim, w);
            if (b.z < -2.0 && ax < 12.0 && abs(b.y - 122.0) < 12.0) { vec4 q = texture2D(uNum, vec2(.5 - b.x / 24.0, (b.y - 110.0) / 24.0)); col = mix(col, uInk, q.a); }
          } else if (z == 2) { float sd = in1(abs(b.z - .5) - 1.5) * step(13.0, ax); col = mix(uC[2], uC[1] == uC[2] ? uTrim : uC[1], sd); }
          else if (z == 3) { col = mix(uC[3], uTrim, max(in1(43.0 - b.y), in1(abs(b.y - 38.6) - 1.0))); }
          else if (z == 4) { col = mix(uC[4], vec3(.95), in1(b.y - 2.7)); col = mix(col, vec3(.97), in1(abs(b.y - 6.6 - (b.z - 3.0) * .35) - .9) * step(b.z, 9.0) * step(-3.0, b.z)); gloss = .35; }
          else if (z == 5) { col = uC[5] * (1.0 + .10 * sin(b.x * 1.1 + b.z * .5)); gloss = .16; }
          else { col = mix(uC[6], uTrim, in1(ax - 67.5)); gloss = .12; }
          // l'éclairage : une lumière, une ombre colorée, un passage court entre les deux
          float l = dot(n, uSun), lit = smoothstep(-.10, .30, l), up = n.y * .5 + .5, rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          vec3 shade = mix(vec3(.50, .52, .70), vec3(1.03, 1.0, .94), lit) * mix(.86, 1.05, up);
          col = col * shade + vec3(.62, .80, 1.0) * rim * (.10 + .26 * up) + gloss * pow(max(dot(reflect(-uSun, n), v), 0.0), 22.0);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
  }
  function makeActor(o, shadow) {
    const root = SU.clone(M.scene), g = new T.Group(), mat = lookMat(o), style = o.hairStyle ?? 1; g.add(root);
    mat.uniforms.uNum = { value: numberTex(o.number || "", "#ffffff") };
    if (o.build) root.scale.set(o.build[0], o.build[1], o.build[0]);
    root.traverse(m => {
      if (!m.isMesh) return;
      m.material = mat; m.castShadow = !!shadow; m.visible = m.name === "Corps" || m.name === "Cheveux" + style || (m.name === "Gants" && !!o.gk);
    });
    const bone = n => root.getObjectByName("mixamorig5" + n);
    if (!shadow) { const blob = new T.Mesh(R0.blobG || (R0.blobG = new T.CircleGeometry(.38, 24)), R0.blobM || (R0.blobM = new T.MeshBasicMaterial({ color: 0x0c2a10, transparent: true, opacity: .34, depthWrite: false }))); blob.rotation.x = -Math.PI / 2; blob.position.y = .015; g.add(blob); }
    const mixer = new T.AnimationMixer(root), acts = {};
    const A = { g, root, bone, mat, U: mat.uniforms, numVal: o.number, celeb: o.celeb || null, cur: null, prev: null, ph: 0, seed: Math.random() };
    const action = (name, ip) => { const key = name + (ip ? "" : "!"); if (!acts[key]) { const a = acts[key] = mixer.clipAction((ip ? M.inPlace : M.clips)[name]); a.play(); a.paused = true; a.setEffectiveWeight(0); } return acts[key]; };
    // une pose : tel mouvement à tel instant ; en changeant de mouvement, l'ancien s'efface en `fade` ms
    A.pose = (name, time, now, opt = {}) => {
      const ip = opt.ip !== false, key = name + (ip ? "" : "!"), fade = opt.fade ?? 140;
      if (!A.cur || A.cur.key !== key) { A.prev = A.cur; A.cur = { key, name, ip, at: now }; }
      const a = action(name, ip), d = a.getClip().duration;
      a.time = opt.loop ? ((time % d) + d) % d : cl(time, 0, d - 1e-3);
      A.cur.time = a.time;
      const w = fade > 0 && A.prev ? cl((now - A.cur.at) / fade, 0, 1) : 1;
      for (const k in acts) acts[k].setEffectiveWeight(0);
      a.setEffectiveWeight(w);
      if (w < 1 && A.prev) { const p = action(A.prev.name, A.prev.ip); p.time = A.prev.time; p.setEffectiveWeight(1 - w); }
      mixer.update(0);
      // l'expression : neutre, sauf quand cheer() ou despair() la change ; et un battement de paupières
      A.U.uMood.value = opt.mood || 0; A.U.uBlink.value = (now / 1000 + A.seed * 5) % 3.6 < .11 ? 1 : 0;
    };
    return A;
  }
  function setNumber(A, n) {
    if (A.numVal === n) return;
    A.numVal = n; A.U.uNum.value.dispose(); A.U.uNum.value = numberTex(n, "#ffffff");
  }
  // oriente un os (son axe Y, le long du membre) vers une direction du monde
  function pointBone(b, dir) {
    b.parent.updateWorldMatrix(true, false);
    const wq = b.getWorldQuaternion(q1()), cur = UP().applyQuaternion(wq);
    const nq = q1().setFromUnitVectors(cur, dir.clone().normalize()).multiply(wq);
    b.quaternion.copy(b.parent.getWorldQuaternion(q1()).invert().multiply(nq));
    b.updateMatrixWorld(true);
  }
  // tourne un os autour d'un axe du monde
  function turnBone(b, axis, ang) {
    b.parent.updateWorldMatrix(true, false);
    const nq = q1().setFromAxisAngle(axis, ang).multiply(b.getWorldQuaternion(q1()));
    b.quaternion.copy(b.parent.getWorldQuaternion(q1()).invert().multiply(nq));
  }
  // la joie : bras au ciel et petits sauts
  function cheer(A, t, theta) {
    A.g.updateMatrixWorld(true);
    const left = new T.Vector3(Math.cos(theta), 0, -Math.sin(theta)), wave = Math.sin(t / 140) * .15;
    const fwd = new T.Vector3(Math.sin(theta), 0, Math.cos(theta)), c = A.celeb;
    const clip = c === "poing" ? "joie_poing" : c === "genou" ? "joie_genou" : !c || c === "bras" ? "joie" : null;
    if (clip && M.inPlace[clip]) { A.pose(clip, t / 1000 + (A.ph || 0), t, { loop: true, fade: 160, mood: 1 }); return; }
    A.U.uMood.value = 1;
    if (c && c !== "bras") return celebStyle(A, t, c, left, fwd);
    pointBone(A.bone("LeftArm"), UP().addScaledVector(left, .45 + wave)); pointBone(A.bone("LeftForeArm"), UP().addScaledVector(left, .2));
    pointBone(A.bone("RightArm"), UP().addScaledVector(left, -.45 - wave)); pointBone(A.bone("RightForeArm"), UP().addScaledVector(left, -.2));
    A.g.position.y += Math.max(0, Math.sin(t / 170)) * .18;
  }
  // les célébrations débloquées au Panthéon (panoplie.js)
  function celebStyle(A, t, c, left, fwd) {
    const L = A.bone("LeftArm"), LF = A.bone("LeftForeArm"), Rb = A.bone("RightArm"), RF = A.bone("RightForeArm"), down = new T.Vector3(0, -1, 0);
    if (c === "avion") {
      // bras à l'horizontale, le corps qui penche d'un côté puis de l'autre
      const tilt = Math.sin(t / 260) * .35;
      pointBone(L, left.clone().addScaledVector(UP(), tilt)); pointBone(LF, left.clone().addScaledVector(UP(), tilt));
      pointBone(Rb, left.clone().negate().addScaledVector(UP(), -tilt)); pointBone(RF, left.clone().negate().addScaledVector(UP(), -tilt));
    } else if (c === "poing") {
      const pump = Math.max(0, Math.sin(t / 150));
      pointBone(Rb, UP().addScaledVector(left, -.3).addScaledVector(fwd, .3 - pump * .3)); pointBone(RF, UP().addScaledVector(fwd, .2));
      pointBone(L, down.clone().addScaledVector(left, .25)); A.g.position.y += pump * .06;
    } else if (c === "ciel") {
      pointBone(L, UP().addScaledVector(left, .12)); pointBone(LF, UP());
      pointBone(Rb, UP().addScaledVector(left, -.12)); pointBone(RF, UP());
      turnBone(A.bone("Head"), left, -.35);
    } else if (c === "statue") {
      // bras croisés, immobile
      pointBone(L, down.clone().addScaledVector(fwd, .35).addScaledVector(left, .2)); pointBone(LF, left.clone().negate().addScaledVector(fwd, .3));
      pointBone(Rb, down.clone().addScaledVector(fwd, .35).addScaledVector(left, -.2)); pointBone(RF, left.clone().addScaledVector(fwd, .3));
    } else if (c === "genou") {
      A.g.position.y -= .32;
      pointBone(L, UP().addScaledVector(left, .5)); pointBone(LF, UP().addScaledVector(left, .3));
      pointBone(Rb, UP().addScaledVector(left, -.5)); pointBone(RF, UP().addScaledVector(left, -.3));
    }
  }
  // le raté : les mains sur la tête, le regard au sol
  function despair(A, theta, e) {
    if (e <= 0) return;
    if (M.inPlace.deception) { A.pose("deception", e * 2.5, performance.now(), { fade: 260, mood: -1 }); return; }
    A.g.updateMatrixWorld(true);
    const left = new T.Vector3(Math.cos(theta), 0, -Math.sin(theta)), fwd = new T.Vector3(Math.sin(theta), 0, Math.cos(theta));
    const mix = (a, b) => a.clone().lerp(b, e);
    const down = new T.Vector3(0, -1, 0);
    pointBone(A.bone("LeftArm"), mix(down, UP().multiplyScalar(.55).addScaledVector(left, .8).addScaledVector(fwd, .25)));
    pointBone(A.bone("LeftForeArm"), mix(down, left.clone().multiplyScalar(-1).addScaledVector(UP(), .35)));
    pointBone(A.bone("RightArm"), mix(down, UP().multiplyScalar(.55).addScaledVector(left, -.8).addScaledVector(fwd, .25)));
    pointBone(A.bone("RightForeArm"), mix(down, left.clone().addScaledVector(UP(), .35)));
    turnBone(A.bone("Head"), left, .35 * e);
  }
  // positionne un acteur pour qu'un point de son corps (mesuré, repère du modèle) tombe sur un point du terrain
  function placeAt(A, local, target, theta) {
    const off = local.clone().setY(0).applyAxisAngle(UP(), theta);
    A.g.position.set(target.x - off.x, 0, target.z - off.z); A.g.rotation.y = theta;
  }

  // ---------- une séance : les acteurs aux couleurs des équipes ----------
  const SKINS = ["#f8d3b4", "#eab98c", "#c98e66", "#a0643f", "#6b4129"], HAIRS = ["#2a1c14", "#5b3820", "#1b1512", "#d8a94e", "#8a4524"];
  const BOOTS = ["#ff5a36", "#19c2ff", "#ffe14a", "#ffffff", "#ff4f9a", "#20263f"];
  // le gardien porte une couleur qui ne se confond ni avec le ballon ni avec son équipe
  const GK_KIT = team => { const c = new T.Color(team.a).getHSL({ h: 0, s: 0, l: 0 }), d = h => Math.min(Math.abs(c.h - h), 1 - Math.abs(c.h - h)); return [["#ffb52e", .11], ["#35d0c0", .48], ["#ff6fb0", .92]].sort((a, b) => /** @type {number} */ (d(b[1])) - /** @type {number} */ (d(a[1])))[0][0]; };
  // chaque club garde son dessin de maillot : uni, rayé, barré, ou manches d'une autre couleur
  const kitStyle = team => [...String(team.name || team.a)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % 4;
  function teamLook(team, you, look, gk) {
    const pick = a => a[(Math.random() * a.length) | 0];
    const build = you || gk ? null : [.9 + Math.random() * .22, .93 + Math.random() * .12];
    const skin = you && typeof lookSkin === "function" ? lookSkin(look) : pick(SKINS);
    const hair = you && typeof lookHair === "function" ? lookHair(look) : SKINS.indexOf(skin) > 1 ? pick([HAIRS[0], HAIRS[2]]) : pick(HAIRS);
    // ta panoplie (panoplie.js) : crampons, numéro, célébration
    const hairStyle = you && look ? (look.hair ?? 1) : pick([0, 1, 1, 1, 2, 2, 3, 4, 5]);
    const G = you && typeof gear === "function" ? gear() : null, mine = G ? { boots: G.boots.c, numInk: G.kit.c || null, celeb: G.celeb.id } : {};
    if (gk) { return { shirt: GK_KIT(team), trim: "#1d2440", shorts: "#1d2440", socks: GK_KIT(team), skin, hair, hairStyle, gk: true, gloves: "#ffffff", boots: "#ffd23f", ...mine }; }
    return { shirt: team.a, trim: team.b || "#ffffff", style: kitStyle(team), shorts: team.b || "#ffffff", socks: team.a, skin, hair, hairStyle, build, boots: pick(BOOTS), ...mine };
  }
  // tout est dessiné une fois, hors écran, avant le premier mini-jeu : la carte graphique prépare ses programmes ici, et
  // plus aucun ne reste à préparer pendant l'action
  async function warm() {
    await setup(); await breathe();
    const base = { shirt: "#ffffff", shorts: "#ffffff", socks: "#ffffff", skin: SKINS[0], hair: HAIRS[0], number: 10 }, a = makeActor({ ...base, gk: true }, true), b = makeActor(base, false), ring = new T.Mesh(new T.RingGeometry(.5, .6, 40), ringMat());
    R.actors.add(a.g, b.g, ring); a.pose("attente", 0, 0); b.pose("attente", 0, 0);
    R.camera.position.set(0, 1.8, 6); R.camera.lookAt(0, 1, 0); R.fx.warm = R.small.visible = R.rain.visible = true;
    try { if (R.renderer.compileAsync) await R.renderer.compileAsync(R.scene, R.camera); } catch (e) {}
    R.fx.step(0, R.ball, R.camera);
    // d'abord les images, une par une, puis chaque élément du décor : les envoyer d'un bloc figerait l'écran
    const maps = new Set(); R.scene.traverse(m => { if (m.material && m.material.map) maps.add(m.material.map); });
    for (const m of maps) { R.renderer.initTexture(m); await breathe(); }
    const parts = R.scene.children.filter(c => c.visible && !c.isLight); for (const c of parts) c.visible = false;
    for (const c of parts) { c.visible = true; R.renderer.render(R.scene, R.camera); await breathe(); }
    // les commandes de dessin sont vidées jusqu'au bout : sinon le premier match attendrait la fin de leur préparation
    const gl = R.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    R.fx.warm = R.small.visible = R.rain.visible = false; R.actors.clear();
  }
  const ringMat = () => new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  // les couleurs des clubs arrivent souvent en hsl(h s% l%) (syntaxe moderne, sans virgules) : Three.js ne la lit pas
  // et peignait ces maillots en blanc. On les passe en hsl(h, s%, l%), que Three.js comprend.
  const hslComma = c => typeof c === "string" ? c.replace(/hsl\(\s*([\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%\s*\)/, "hsl($1, $2%, $3%)") : c;
  const team3 = t => t ? { ...t, a: hslComma(t.a), b: hslComma(t.b) } : t;
  const teams3 = o => ({ ...o, us: team3(o.us), them: team3(o.them) });
  function attach(stage, opts) {
    opts = teams3(opts);
    if (!ok()) return null;
    const cv = R.renderer.domElement;
    cv.className = "pen-3d"; cv.setAttribute("aria-hidden", "true");
    stage.classList.add("has-3d"); stage.prepend(cv);
    fitStage(stage); R.ball.visible = true;
    // les acteurs de la séance (reconstruits à chaque fois : couleurs, peau et numéro changent)
    R.actors.clear();
    const fk = opts.mode === "fk" || opts.mode === "fksave";
    const mk = (o, shadow) => { const a = makeActor(o, shadow); R.actors.add(a.g); return a; };
    const A = {
      us: mk({ ...teamLook(opts.us, !opts.youGK, opts.look, false), build: null, number: opts.number || 9 }, true),
      them: mk({ ...teamLook(opts.them, false, null, false), build: null, number: 9 }, true),
      gkUs: mk({ ...teamLook(opts.us, !!opts.youGK, opts.look, true), number: 1 }, true),
      gkThem: mk({ ...teamLook(opts.them, false, null, true), number: 1 }, true),
      wall: fk ? Array.from({ length: 5 }, () => mk({ ...teamLook(opts.mode === "fk" ? opts.them : opts.us, false, null, false), number: 2 + ((Math.random() * 20) | 0) })) : [],
      extras: []
    };
    // les autres joueurs, au bord de la surface, pour que le terrain ne soit pas vide
    for (let i = 0; i < (fk ? 3 : 0); i++) {
      const team = i % 2 ? opts.them : opts.us, p = mk({ ...teamLook(team, false, null, false), number: 3 + i * 2 });
      const side = i % 2 ? 1 : -1, x = fk ? (i - 1.5) * 3.2 + (Math.random() - .5) : side * (19 + (i >> 1) * 2), z = fk ? 6.5 + Math.random() * 4 : 14 + (i >> 1) * 2.5;
      p.g.position.set(x, 0, z); p.g.rotation.y = fk ? Math.PI + (Math.random() - .5) * .6 : -side * Math.PI / 2 + Math.PI; p.ph = Math.random() * 10;
      A.extras.push(p);
    }

    dressStadium(opts.us, opts.them); venue(opts);
    R.sun.target.position.set(0, 0, fk ? 13 : 6); R.sun.position.set(-12, 30, fk ? 33 : 26);
    R.view = { A, fk, opts, stage, kickSeen: null, lift: 0, z0: fk ? 22 : 11, introAt: null, dive: null };
    return { draw, goalToScreen, nearToScreen, toWorld, ballScreen, aimFromSwipe, detach };
  }
  function detach() {
    if (!R) return;
    const cv = R.renderer.domElement; cv.parentElement?.classList.remove("has-3d"); cv.remove();
    R.actors.clear(); R.view = null;
  }

  // ---------- les duels (dribble, tacle, sortie aérienne, passe), filmés de côté ----------
  // le terrain vu de dessus de duel.js (800 × 420 px, 32 px par mètre) est posé dans le stade : le but du geste
  // (à gauche pour le tacle et la sortie aérienne, à droite sinon) tombe sur le but de la scène, et la caméra
  // regarde le terrain de côté, comme à la télévision : le haut de la vue de dessus est le fond de l'image
  const DPX = 32;
  function attachDuel(stage, opts, cast) {
    opts = teams3(opts);
    if (!ok()) return null;
    const cv = R.renderer.domElement;
    cv.className = "pen-3d"; cv.setAttribute("aria-hidden", "true");
    stage.classList.add("has-3d"); stage.prepend(cv);
    fitRatio(stage); resize(800, 420);
    R.actors.clear();
    const A = {};
    cast.forEach((c, i) => {
      const team = c.team === "us" ? opts.us : opts.them;
      const a = makeActor({ ...teamLook(team, !!c.you, c.you ? opts.look : null, !!c.gk), number: c.number || (c.you ? opts.number || 10 : 2 + i * 3) }, true);
      R.actors.add(a.g); A[c.id] = a;
    });
    const side = opts.kind === "tacle" || opts.kind === "aerien" || opts.kind === "tete_def" ? 1 : -1;
    
    dressStadium(opts.us, opts.them); venue(opts);
    R.sun.target.position.set(0, 0, 10); R.sun.position.set(-12, 30, 30);
    // la passe se joue à l'entrée de la surface, pas devant le but : la scène recule de 12 m
    R.view = { duel: true, A, side, opts, introAt: null, zOff: { passe: 12, transversale: 23, frappe: 14 }[opts.kind] || 0 };
    return { drawDuel, toScreen: duelToScreen, detach, size: (w, h) => resize(w, h) };
  }
  const dW = (x, y, h = 0) => { const s = R.view.side; return new T.Vector3(s * (210 - y) / DPX, h, (s > 0 ? (x - 10) / DPX : (790 - x) / DPX) + (R.view.zOff || 0)); };
  function duelToScreen(x, y, h = 0) { const p = dW(x, y, h); return project(p.x, p.y, p.z); }
  // v : { now, actors: { id: { x, y, h?, face: [dx, dy], anim, time, loop?, ip?, cheer? } }, ball: { x, y, h } | null, camX, shake, intro }
  function drawDuel(v) {
    const V = R.view, s = V.side, t = v.now;
    for (const [id, a] of Object.entries(V.A)) {
      const st = v.actors[id]; a.g.visible = !!st;
      if (!st) continue;
      const p = dW(st.x, st.y, 0); a.g.position.set(p.x, 0, p.z);
      const fx = -s * (st.face?.[1] || 0), fz = s * (st.face?.[0] ?? 1);
      a.g.rotation.y = Math.atan2(fx, fz);
      a.pose(st.anim, st.time, t, { loop: !!st.loop, ip: st.ip !== false, fade: st.fade ?? 160 });
      if (st.cheer) cheer(a, t, a.g.rotation.y);
      else if (st.despair) despair(a, a.g.rotation.y, st.despair);
    }
    R.ball.visible = !!v.ball;
    if (v.ball) {
      const b = dW(v.ball.x, v.ball.y, .11 + (v.ball.h || 0) / DPX);
      if (R.lastBall) R.ball.rotation.x += (b.distanceTo(R.lastBall) / .11) * .5;
      R.ball.position.copy(b); R.lastBall = b.clone();
    }
    R.ball.scale.setScalar(1.3);
    if (R.netDirty) { const pos = R.back.geometry.attributes.position; pos.array.set(R.back.userData.base); pos.needsUpdate = true; R.netDirty = false; }
    R.stands.position.y = 0;
    // caméra latérale qui suit l'action ; à l'arrivée, elle descend d'un plan large
    // en fin de geste, la caméra glisse vers le joueur du moment et resserre le plan (comme un ralenti télé)
    const fk = v.focus && !reduceMotion ? ease(v.focus.k) : 0, cam = R.camera;
    // l'objectif s'adapte à la forme de l'écran : en portrait, on ouvre l'angle vertical pour garder assez de terrain
    // en largeur (et on gagne les tribunes au fond) ; puis la caméra cadre d'elle-même les joueurs qui comptent
    const [sw, sh] = R.size || [800, 420], asp = sw / sh, wantT = Math.max(.277 * Math.min(asp, 1.9), .44);
    const fov = cl(2 * Math.atan(wantT / asp) * 180 / Math.PI, 31, 66);
    if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const hT = Math.tan(cam.fov * Math.PI / 360) * asp;
    let midX = v.camX, dist0 = v.dist || 12.5;
    if (v.frame && v.frame.length && !v.sideWide) {
      const zs = v.frame.map(x => dW(x, 210).z), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const need = (z1 - z0 + 3) / (2 * hT);
      dist0 = cl(need, dist0 * (asp < 1 ? .85 : .95), Math.min(26, dist0 * 1.6));
      midX = (Math.min(...v.frame) + Math.max(...v.frame)) / 2;
    } else dist0 *= cl(.527 / hT, 1, 1.35);
    // le cadrage glisse doucement d'une position à l'autre, sans à-coups
    const sm = reduceMotion || V.camD == null ? 1 : .07;
    V.camD = V.camD == null ? dist0 : lerp(V.camD, dist0, sm); V.camM = V.camM == null ? midX : lerp(V.camM, midX, sm);
    const c = dW(lerp(V.camM, v.focus ? v.focus.x : V.camM, fk), 210);
    const dist = V.camD * (1 - .38 * fk);
    let px = -s * dist, py = dist * (.48 - .14 * fk), pz = c.z, lx = s * 1.2, ly = .5 + .35 * fk, lz = c.z;
    if (v.intro && !reduceMotion) {
      if (V.introAt == null) V.introAt = t;
      const e = ease((t - V.introAt) / 1300);
      px = lerp(-s * 26, px, e); py = lerp(16, py, e); pz = lerp(c.z + s * 8, pz, e);
    }
    // la caméra se place dans ton dos, comme dans un jeu à la troisième personne : l'action vient vers toi (ou part
    // devant toi) dans la profondeur, avec les tribunes au fond ; un écran large se contente d'un angle plus serré
    if (v.me != null) {
      const wide = asp >= 1.15, want0 = wide ? 40 : 50; if (Math.abs(cam.fov - want0) > .05) { cam.fov = want0; cam.updateProjectionMatrix(); }
      const me = dW(v.me, v.meY ?? 210), zs = (v.frame || []).map(x => dW(x, 210).z), mz = zs.length ? (Math.min(...zs) + Math.max(...zs)) / 2 : me.z + 5;
      // près de ton but (sortie aérienne, duel de la tête), elle se met face à toi, côté terrain, pour te voir avec le but derrière
      const dir = (Math.sign(mz - me.z) || 1) * (v.rev ? -1 : 1), f = v.focus ? dW(v.focus.x, v.focus.y ?? 210) : me;
      const at = { x: lerp(me.x, f.x, fk), z: lerp(me.z, f.z, fk) }, back = (v.rev ? 9.5 : 7.2) * (wide ? 1.12 : 1) * (1 - .3 * fk);
      const want = { px: at.x * .7 - s * 1.4, py: (v.rev ? 4.6 : 3.4) - .8 * fk, pz: at.z - dir * back, lx: at.x * .5, ly: wide ? .35 : .9, lz: at.z + dir * ((wide ? 5 : 9) - (wide ? 2 : 5) * fk) };
      // une cible en diagonale (la transversale vers l'ailier) : la caméra s'aligne sur la ligne de passe
      if (v.target) {
        const tw = dW(v.target.x, v.target.y), dx = tw.x - at.x, dz = tw.z - at.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n;
        Object.assign(want, { px: at.x - ux * back - uz * 1.2, pz: at.z - uz * back + ux * 1.2, py: 4.2 - .8 * fk, lx: at.x + ux * 11, lz: at.z + uz * 11 });
      }
      if (v.intro && !reduceMotion) { const e = ease((t - V.introAt) / 1300); want.py = lerp(15, want.py, e); want.pz = lerp(at.z - dir * 22, want.pz, e); want.px = lerp(-s * 10, want.px, e); }
      const k = reduceMotion || !V.bh ? 1 : .12;
      V.bh = V.bh || {}; for (const q in want) V.bh[q] = V.bh[q] == null ? want[q] : lerp(V.bh[q], want[q], k);
      ({ px, py, pz, lx, ly, lz } = V.bh);
      // jamais derrière le filet : près de ton but, la caméra reste devant la ligne et monte pour voir par-dessus
      if (pz < .8) { py += (.8 - pz) * .55; pz = .8; }
    }
    if (v.shake > 0 && !reduceMotion) { px += Math.sin(t * .09) * .06 * v.shake; py += Math.cos(t * .11) * .05 * v.shake; }
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz); cam.updateMatrixWorld();
    frame(cam, t, Object.values(v.actors).some(a => a && a.cheer));
  }
  // ---------- l'action jouée en direct (action.js) : tout est déjà en mètres, le but à z = 0, tu viens de z = 34 ----------
  function attachAction(stage, opts, cast) {
    const o = attachDuel(stage, { ...opts, kind: "action" }, cast);
    if (!o) return null;
    const V = R.view; V.act = true;
    // un anneau au sol sous toi, et un autre, rouge, sous le défenseur qui va se jeter
    V.rings = {};
    for (const c of cast) {
      const m = new T.Mesh(new T.RingGeometry(.5, .6, 40), ringMat());
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 2; R.actors.add(m); V.rings[c.id] = m;
    }
    return { drawAction, project, onGoal, onGround, detach, size: o.size, puff: R.fx.puff };
  }
  // le point de la pelouse (mètres) sous un point de l'écran ; au-dessus de l'horizon, loin devant
  function onGround(sx, sy) {
    const [w, h] = R.size, o = R.camera.position, d = new T.Vector3(sx / w * 2 - 1, 1 - sy / h * 2, .5).unproject(R.camera).sub(o), k = d.y < -.001 ? Math.min(80, -o.y / d.y) : 80;
    return { x: o.x + d.x * k, z: o.z + d.z * k };
  }
  // le point du but (mètres) visé depuis un point de l'écran (unités de la scène)
  function onGoal(sx, sy) {
    const [w, h] = R.size, o = R.camera.position, d = new T.Vector3(sx / w * 2 - 1, 1 - sy / h * 2, .5).unproject(R.camera).sub(o), k = -o.z / d.z;
    return { x: o.x + d.x * k, y: o.y + d.y * k };
  }
  // le filet se creuse là où le ballon l'a touché
  function bulge(net, t) {
    const pos = R.back.geometry.attributes.position, base = R.back.userData.base;
    if (net && net.k > 0) {
      for (let i = 0; i < pos.count; i++) { const d = Math.hypot(base[i * 3] - net.x, (base[i * 3 + 1] - net.y + GH / 2) * .9); pos.array[i * 3 + 2] = base[i * 3 + 2] - Math.exp(-d * d / .9) * .9 * net.k * (1 + .25 * Math.sin(t / 40)); }
      pos.needsUpdate = true; R.netDirty = true;
    } else if (R.netDirty) { pos.array.set(base); pos.needsUpdate = true; R.netDirty = false; }
  }
  // v : { now, actors: { id: { x, z, y?, ry, lean?, anim, time, loop?, ip?, fade?, cheer?, despair?, ring?, dive? } }, ball: { x, y, z, sx, sz },
  //       cam: { p: [x, y, z], l: [x, y, z], fov }, net: { x, y, k }, shake, jump }
  function drawAction(v) {
    const V = R.view, t = v.now, cam = R.camera;
    for (const [id, a] of Object.entries(V.A)) {
      const st = v.actors[id], ring = V.rings[id]; a.g.visible = !!st;
      ring.visible = !!(st && st.ring);
      if (!st) continue;
      a.g.position.set(st.x, st.y || 0, st.z); a.g.rotation.set(0, st.ry, 0);
      a.root.rotation.z = st.lean || 0; a.root.rotation.x = st.tilt || 0;
      if (st.dive) {
        // le plongeon : l'extension tombe sur l'arrivée du ballon, et la main arrive au point visé
        const D = DIVES[st.dive.name], hand = M.info[st.dive.name], e = cl(st.dive.u, 0, 1), land = ease((st.dive.u - 1) * 1.6);
        a.pose(st.dive.name, e < 1 ? D.ext - D.span + Math.pow(e, .8) * D.span : Math.min(D.ext + .9, D.ext + st.dive.after), t, { fade: 80 });
        a.g.position.x = lerp(st.x, st.dive.x - hand.x, ease(e)); a.g.position.y = Math.max(0, st.dive.y - hand.y - .1) * ease(e) * (1 - land);
      } else a.pose(st.anim, st.time, t, { loop: !!st.loop, ip: st.ip !== false, fade: st.fade ?? 140 });
      if (st.cheer) cheer(a, t, st.ry); else if (st.despair) despair(a, st.ry, st.despair);
      if (st.ring) { ring.position.set(st.x, .03, st.z); ring.scale.setScalar(st.ring.r || 1); ring.material.color.set(st.ring.c); ring.material.opacity = st.ring.o ?? .9; }
    }
    R.ball.visible = !!v.ball;
    if (v.ball) {
      // le ballon roule dans le sens où il avance
      const b = new T.Vector3(v.ball.x, Math.max(.11, v.ball.y), v.ball.z);
      if (R.lastBall) { const d = b.clone().sub(R.lastBall), l = d.length(); if (l > .001 && l < 3) R.ball.quaternion.premultiply(q1().setFromAxisAngle(new T.Vector3(d.z, 0, -d.x).normalize(), Math.min(1.2, l / .11))); }
      R.ball.position.copy(b); R.lastBall = b;
    }
    bulge(v.net, t); R.stands.position.y = 0;
    let [px, py, pz] = v.cam.p; const [lx, ly, lz] = v.cam.l;
    if (v.shake > 0 && !reduceMotion) { px += Math.sin(t * .09) * .05 * v.shake; py += Math.cos(t * .11) * .04 * v.shake; }
    if (Math.abs(cam.fov - v.cam.fov) > .02) { cam.fov = v.cam.fov; cam.updateProjectionMatrix(); }
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz); cam.updateMatrixWorld();
    R.ball.scale.setScalar(cl(R.ball.position.distanceTo(cam.position) / 11, 1.05, 2.2));
    // l'ombre portée suit l'action : le carré éclairé reste centré sur toi
    const c = v.focus || v.ball; R.sun.target.position.set(c.x, 0, c.z); R.sun.position.set(c.x - 12, 30, c.z + 14);
    frame(cam, t, !!v.jump);
  }
  // une image : avec le halo des projecteurs si le module est là ; le public vit avec le temps, saute sur un but
  function frame(cam, t, jump) {
    if (R.rain && R.rain.visible && !reduceMotion) {
      const dt = Math.min(50, t - (R.rainT || t)), pos = R.rain.geometry.attributes.position, a = pos.array, sp = R.rain.userData.speed * dt;
      for (let i = 1; i < a.length; i += 3) { a[i] -= sp; if (a[i] < 0) a[i] += 18; }
      if (R.rain.userData.snow) for (let i = 0; i < a.length; i += 3) a[i] += Math.sin(t / 600 + i) * .004 * dt;
      pos.needsUpdate = true;
    }
    R.rainT = t;
    if (R.crowd) { R.crowd.U.uTime.value = t; R.crowd.U.uJump.value += ((jump ? 1 : 0) - R.crowd.U.uJump.value) * .12; }
    const dt = cl(t - (R.fxT || t), 0, 60); R.fxT = t;
    if (jump && !R.jumped) R.fx.party(R.ball.position.x * .6, 1, Math.max(1.5, R.ball.position.z)); R.jumped = !!jump;
    R.fx.step(dt, R.ball, cam);
    perf(t); R.renderer.render(R.scene, cam);
  }
  function fitRatio(stage) {
    const cw = stage.clientWidth || 0; if (!cw || cw === R.cw) return;
    R.cw = cw; repaint();
  }
  // taille du rendu (800 × 560 pour les coups de pied arrêtés, 800 × 420 pour les duels)
  function resize(w, h) {
    if (R.size && !R.win && R.size[0] === w && R.size[1] === h) return;
    if (R.win) { R.win = null; R.camera.clearViewOffset(); }
    R.size = [w, h]; R.renderer.setPixelRatio(Q.ratio(R.cw)); R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
  }
  // coups de pied arrêtés : les jauges gardent leur cadre de 800 × 560, centré ; le stade, lui, remplit tout l'écran.
  // La caméra garde donc le cadre de 800 × 560 et on dessine simplement plus large (ou plus haut) autour
  function fitStage(stage) {
    const cw = stage.clientWidth || W, ch = stage.clientHeight || H, s = Math.min(ch, cw * 1.3) / H, w = Math.round(cw / s), h = Math.round(ch / s);
    if (R.win && R.win.w === w && R.win.h === h && R.cw === cw) return;
    R.cw = cw; R.win = { x: (W - w) / 2, y: (H - h) / 2, w, h }; R.size = [w, h];
    R.renderer.setPixelRatio(Q.ratio(cw)); R.renderer.setSize(w, h, false);
    R.camera.aspect = W / H; R.camera.setViewOffset(W, H, R.win.x, R.win.y, w, h);
  }

  // ---------- conversions entre 2D et 3D ----------
  // le ballon : sa taille dit sa profondeur (15 px au point de penalty, 6,5 px sur la ligne de but)
  function ball3(v, b) {
    const r0 = v.rest.r, z0 = R.view.z0, g0 = v.rest.y + v.rest.r;
    const u = (r0 - b.r) / (r0 - 6.5);
    const z = z0 * (1 - u), x = (b.x - 400) / PXH;
    const y = Math.max(.11, (lerp(g0, GB, u) - b.y) / (PXV * Math.max(4, b.r) / 6.5));
    return { x, y, z, u };
  }
  const goal3 = (x, y) => ({ x: (x - 400) / PXH, y: (GB - y) / PXV, z: 0 });
  function project(x, y, z) {
    const p = new T.Vector3(x, y, z).project(R.camera);
    const [w, h] = R.size || [W, H], o = R.win || { x: 0, y: 0 };
    return { x: (p.x + 1) / 2 * w + o.x, y: (1 - p.y) / 2 * h + o.y };
  }
  function goalToScreen(x, y) { const g = goal3(x, y); return project(g.x, g.y, g.z); }
  function ballScreen() { const p = R.ball.position; return project(p.x, p.y, p.z); }
  // près du ballon, l'écran et le jeu sont liés par une simple mise à l'échelle autour du ballon : un glissé du ballon
  // vers un coin du but à l'écran donne le même geste qu'en 2D
  function nearScale() {
    const v = R.lastView, b = R.restScreen, mid = (GB - 191) / PXV;
    const gc = project(0, mid, 0), gl = project(-GW, mid, 0), gr = project(GW, mid, 0);
    return { b, kx: (GR - GL) / Math.max(40, gr.x - gl.x), ky: (v.rest.y - 191) / Math.max(40, b.y - gc.y) };
  }
  function nearToScreen(wx, wy) { const v = R.lastView, s = nearScale(); return { x: s.b.x + (wx - v.rest.x) / s.kx, y: s.b.y + (wy - v.rest.y) / s.ky }; }
  function toWorld(sx, sy, onGoal) {
    if (onGoal) {
      // rayon depuis la caméra jusqu'au plan du but (z = 0)
      const o0 = R.win, ndc = new T.Vector3((sx - o0.x) / o0.w * 2 - 1, -((sy - o0.y) / o0.h * 2 - 1), .5).unproject(R.camera), o = R.camera.position;
      const d = ndc.sub(o), t = -o.z / d.z, X = o.x + d.x * t, Y = o.y + d.y * t;
      return { x: 400 + X * PXH, y: GB - Y * PXV };
    }
    const v = R.lastView, s = nearScale();
    return { x: v.rest.x + (sx - s.b.x) * s.kx, y: v.rest.y + (sy - s.b.y) * s.ky };
  }

  // le point visé par un glissé (coordonnées écran du début et de la fin) : là où le doigt est lâché, sur le plan du but ;
  // lâché sous la ligne de but, le geste est prolongé jusqu'au ras du sol
  function aimFromSwipe(a, b) {
    const hit = (x, y) => toWorld(x, y, true), low = GB - 14;
    let g = hit(b.x, b.y);
    if (g.y > low) {
      const dx = b.x - a.x, dy = b.y - a.y;
      if (dy < -4) for (let s = 1; s < 10; s += .05) { const q = hit(a.x + dx * s, a.y + dy * s); if (q.y <= low) { g = q; break; } }
      g.y = Math.min(g.y, low);
    }
    return g;
  }

  // ---------- une image ----------
  // v : l'état du moteur, déjà traduit par penalty.js (voir render3d)
  function draw(v) {
    const V = R.view, A = V.A, t = v.now, k = v.kick;
    R.lastView = v; fitStage(V.stage);
    // ballon
    const b = ball3(v, v.ball);
    if (k && k !== V.kickSeen) {
      V.kickSeen = k; V.lift = 0; V.kickAt = t;
      // en coup franc, si le ballon passe au-dessus du mur, on s'assure qu'il le survole vraiment à l'image
      if (V.fk && v.wall && !k.blockU && k.fk) {
        const at = ball3(v, v.ballAtWall), wx = (v.wall.cx - 400) / PXH, half = v.wall.half / PXH + .3;
        if (Math.abs(at.x - wx) < half && at.y < 2.15) V.lift = 2.15 - at.y;
      }
    }
    if (!k) V.kickSeen = null;
    let by = b.y;
    if (k && V.lift && b.u > 0 && b.u < 1) by += V.lift * Math.sin(Math.PI * b.u);
    R.ball.position.set(b.x, by, b.z);
    if (k && t > k.start) { R.ball.rotation.x -= .35 * (v.dt / 16); R.ball.rotation.z += (k.curl || 0) * .2; }
    else R.ball.rotation.set(0, 0, 0);
    const restB = ball3(v, v.rest);
    const after = (v.state === "after" || v.state === "end") && k, scored = after && k.outcome === "goal";
    const good = after && (k.side === "us" ? scored : !scored), sinceAfter = after ? t - v.afterStart : 0;

    // gardien : celui de l'équipe qui ne tire pas
    const gkTeam = v.shooterSide === "us" ? "them" : "us";
    const gk = gkTeam === "us" ? A.gkUs : A.gkThem, gkOff = gkTeam === "us" ? A.gkThem : A.gkUs;
    gk.g.visible = true; gkOff.g.visible = false;
    const kp = goal3(v.keeper.x, v.keeper.y), home = goal3(v.keeperHome.x, v.keeperHome.y);
    gk.g.rotation.y = 0; gk.g.position.set(kp.x, 0, .3);
    if (k && k.dive && t >= k.dive.start) {
      // le plongeon choisi une fois par tir, d'après le point visé : un côté, ou face à lui (haut, milieu, au sol)
      if (!V.dive || V.dive.k !== k) {
        const f = goal3(k.dive.x, k.dive.y), side = f.x - home.x;
        const name = Math.abs(side) > .85 ? (side > 0 ? "gb_plongeon_g" : "gb_plongeon_d") : f.y > 1.75 ? "gb_arret_haut" : f.y > .55 ? "gb_arret" : "gb_ramasse";
        V.dive = { k, name, f };
      }
      const D = DIVES[V.dive.name], hand = M.info[V.dive.name], f = V.dive.f;
      // l'extension tombe à l'arrivée du ballon (jamais avant la fin du plongeon du moteur) ; ensuite il retombe
      const arrive = Math.max(k.dive.start + k.dive.dur, k.start + k.dur * (k.blockU || 1));
      const e = cl((t - k.dive.start) / (arrive - k.dive.start), 0, 1);
      const ct = e < 1 ? D.ext - D.span + Math.pow(e, .8) * D.span : Math.min(D.ext + .9, D.ext + (t - arrive) / 1000);
      gk.pose(V.dive.name, ct, t, { fade: 80 });
      // le corps est déplacé pour que la main arrive au point visé ; un ballon haut le fait décoller
      const ee = ease(e), land = ease(cl((t - arrive) / 450, 0, 1));
      gk.g.position.x = lerp(home.x, f.x - hand.x, ee);
      gk.g.position.y = Math.max(0, f.y - hand.y - .1) * ee * (1 - land);
      // l'arrêt : il se relève à l'endroit où il est tombé et exulte, tourné vers le public
      if (after && k.outcome === "saved" && t - arrive > 550) {
        gk.pose("attente", t / 1000, t, { loop: true, fade: 260 });
        gk.g.position.y = 0; gk.g.position.x = lerp(home.x, f.x - hand.x * .4, ee);
        cheer(gk, t, 0);
      }
    } else gk.pose("gb_attente", t / 1000, t, { loop: true });

    // tireur : il regarde le but
    const sh = v.shooterSide === "us" ? A.us : A.them, shOff = v.shooterSide === "us" ? A.them : A.us;
    sh.g.visible = true; shOff.g.visible = false;
    if (v.number != null) setNumber(sh, v.number);
    const theta = Math.atan2(-restB.x, -restB.z), fwd = new T.Vector3(Math.sin(theta), 0, Math.cos(theta));
    const spot = new T.Vector3(restB.x, 0, restB.z).addScaledVector(fwd, -.16);
    sh.g.position.y = 0;
    if (v.youShoot) {
      // toi : prêt derrière le ballon, puis la frappe (un mouvement sans élan, déclenché par ton geste)
      // en attendant, un pas en arrière et sur le côté ; à la frappe, il avance sur le ballon
      placeAt(sh, M.info.kickFoot, spot, theta);
      const left = new T.Vector3(Math.cos(theta), 0, -Math.sin(theta)), back = fwd.clone().multiplyScalar(-1).addScaledVector(left, .7);
      const step = k ? 1 - ease(cl((t - k.start + 140) / 220, 0, 1)) : 1;
      sh.g.position.addScaledVector(back, step);
      if (!k) sh.pose("attente", t / 1000, t, { loop: true });
      else if (v.state === "after" && t - v.afterStart > 300) {
        if (k.outcome === "goal") { sh.pose("attente", t / 1000, t, { loop: true, fade: 200 }); cheer(sh, t, theta); }
        else { sh.pose("attente", t / 1000, t, { loop: true, fade: 200 }); despair(sh, theta, cl((t - v.afterStart - 300) / 250, 0, 1)); }
      } else sh.pose("frappe_course", HIT.frappe_course - .12 + Math.max(0, t - k.start) / 1000, t, { fade: 70 });
    } else {
      // l'adversaire ou un coéquipier : la vraie course d'élan, calée pour que le pied touche le ballon au départ du tir
      placeAt(sh, M.info.penFoot, spot, theta);
      let ct = 0;
      if (k) ct = HIT.penalty + Math.max(0, t - k.start) / 1000;
      else if (v.state === "prep") ct = Math.max(0, (t - v.prepStart - 1500) / 1000 + HIT.penalty);
      if (after && sinceAfter > 450) {
        sh.pose("attente", t / 1000, t, { loop: true, fade: 220 });
        if (scored) cheer(sh, t, theta); else despair(sh, theta, cl((sinceAfter - 450) / 250, 0, 1));
      } else sh.pose("penalty", ct, t, { ip: false, fade: 0 });
      // les appuis trahissent (ou feintent) le côté du tir
      if (v.tell && !k && ct > .3) { sh.g.updateMatrixWorld(true); turnBone(sh.bone("Spine1"), fwd, -v.tell * .22 * cl((ct - .3) / .4, 0, 1)); }
    }

    // le mur, face au ballon ; il saute une fois sur deux
    A.wall.forEach((p, i) => {
      const w = v.wall; p.g.visible = !!w && i < w.xs.length;
      if (!p.g.visible) return;
      p.g.position.set((w.xs[i] - 400) / PXH, 0, V.z0 * (1 - .36)); p.g.rotation.y = Math.atan2(restB.x - p.g.position.x, restB.z - p.g.position.z);
      const jt = k && w.jumping ? cl((t - k.start) / 650, 0, 1) : 0;
      p.pose("attente", t / 1000 + i * 1.7, t, { loop: true });
      p.g.position.y = Math.sin(Math.PI * jt) * .45;
    });
    // les autres attendent ; sur un but, ils exultent
    A.extras.forEach(p => { p.g.position.y = 0; p.pose("attente", t / 1000 + p.ph, t, { loop: true }); if (scored) cheer(p, t + p.ph * 300, p.g.rotation.y); });

    // filet qui gonfle à l'endroit du but
    const pos = R.back.geometry.attributes.position, base = R.back.userData.base;
    if (v.netShake > 0 && k) {
      const hx = (k.tx - 400) / PXH, hy = (GB - k.ty) / PXV - GH / 2;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], d = Math.hypot(x - hx, (y - hy) * .9);
        pos.array[i * 3 + 2] = base[i * 3 + 2] - Math.exp(-d * d / .9) * .9 * v.netShake * (1 + .25 * Math.sin(t / 40));
      }
      pos.needsUpdate = true; R.netDirty = true;
    } else if (R.netDirty) { pos.array.set(base); pos.needsUpdate = true; R.netDirty = false; }
    // le public saute sur un but
    R.stands.position.y = good ? Math.abs(Math.sin(t / 110)) * .25 : 0;

    // caméra : derrière le ballon, elle descend du ciel à l'arrivée, puis avance un peu pendant le vol
    const cam = R.camera, behindX = restB.x * .55 + (V.fk ? .8 : .7);
    let px = behindX, py = V.fk ? 3.4 : 2.8, pz = restB.z + (V.fk ? 8.5 : 7.3), lx = restB.x * .22, ly = V.fk ? -.5 : .2, lz = 0;
    if (v.state === "intro" && !reduceMotion) {
      if (V.introAt == null) V.introAt = t;
      const e = ease((t - V.introAt) / 1500);
      px = lerp(-9, px, e); py = lerp(7.5, py, e); pz = lerp(pz + 9, pz, e); ly = lerp(3, ly, e);
    }
    if (k && t > k.start && !reduceMotion) {
      const e = ease((t - k.start) / (k.dur * 1.4));
      pz -= .6 * e; lx = lerp(lx, b.x * .45, e); ly = lerp(ly, Math.min(1.6, by * .6 + .7), e);
    }
    // après le tir, la caméra s'avance comme un ralenti télé : vers le filet sur un but, vers le gardien sur un arrêt
    if (k && v.state === "after" && !reduceMotion) {
      const e = ease((t - v.afterStart - 250) / 2200) * .55;
      const fx = k.outcome === "goal" ? R.ball.position.x * .8 : gk.g.position.x, fy = k.outcome === "goal" ? Math.max(.6, R.ball.position.y) : .8;
      px = lerp(px, fx * .5 + (fx > 0 ? -1.2 : 1.2), e); py = lerp(py, 1.7, e); pz = lerp(pz, restB.z * .45, e);
      lx = lerp(lx, fx, e); ly = lerp(ly, fy, e); lz = lerp(lz, k.outcome === "goal" ? -.8 : .3, e);
    }
    // ton but : après le filet, un second plan revient sur toi, de face, pour la célébration
    if (v.youShoot && scored && !reduceMotion && sinceAfter > 850) {
      const e2 = ease((sinceAfter - 850) / 900), lf = new T.Vector3(Math.cos(theta), 0, -Math.sin(theta)), sp = sh.g.position;
      px = lerp(px, sp.x + fwd.x * 4.6 + lf.x * 1.4, e2); py = lerp(py, 1.55, e2); pz = lerp(pz, sp.z + fwd.z * 4.6 + lf.z * 1.4, e2);
      lx = lerp(lx, sp.x, e2); ly = lerp(ly, 1.15, e2); lz = lerp(lz, sp.z, e2);
    }
    if (v.shake > 0 && !reduceMotion) { px += Math.sin(t * .09) * .05 * v.shake; py += Math.cos(t * .11) * .04 * v.shake; }
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz);
    cam.updateMatrixWorld();
    // le point du ballon au repos, à l'écran (pour le geste) : mesuré caméra au repos, pas pendant le vol
    if (!k) R.restScreen = project(restB.x, restB.y, restB.z);
    else if (!R.restScreen) R.restScreen = project(restB.x, restB.y, restB.z);
    // de loin, le ballon grossit un peu pour rester lisible (comme dans tous les jeux de foot)
    R.ball.scale.setScalar(cl(R.ball.position.distanceTo(cam.position) / 10, 1, 2.4));
    frame(cam, t, !!good);
  }

  // debug : le modèle et la scène (pour les essais dans la console)
  // ---------- portraits : le footballeur 3D en buste, rendu une fois en image pour les avatars du jeu ----------
  // o : { skin, hair (couleurs #rrggbb), bald, shirt } ; renvoie une image (data URL) ou null si la 3D n'est pas prête
  let PR = null;
  function portrait(o) {
    if (state !== "ready" || !M) return null;
    if (!PR) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 192;
      const rd = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
      rd.outputColorSpace = T.SRGBColorSpace;
      const sc = new T.Scene();
      const root = SU.clone(M.scene); sc.add(root);
      const meshes = []; root.traverse(m => { if (m.isMesh) meshes.push(m); });
      const mx = new T.AnimationMixer(root); mx.clipAction(M.inPlace.attente).play(); mx.setTime(.5); root.updateMatrixWorld(true);
      const head = new T.Vector3().setFromMatrixPosition(root.getObjectByName("mixamorig5Head").matrixWorld);
      const cam = new T.PerspectiveCamera(24, 1, .05, 20); cam.position.set(head.x + .28, head.y + .14, head.z + 1.45); cam.lookAt(head.x, head.y + .09, head.z);
      PR = { rd, sc, cam, meshes };
    }
    const mat = lookMat({ shirt: o.shirt || "#5b3fd6", skin: o.skin, hair: o.hair, hairStyle: o.style ?? (o.bald ? 0 : 1) }); mat.uniforms.uNum = { value: null };
    for (const m of PR.meshes) { m.material = mat; m.visible = m.name === "Corps" || m.name === "Cheveux" + (o.style ?? (o.bald ? 0 : 1)); }
    PR.rd.render(PR.sc, PR.cam); mat.dispose();
    try { const u = PR.rd.domElement.toDataURL("image/webp", .86); return u.startsWith("data:image/webp") ? u : PR.rd.domElement.toDataURL("image/png"); } catch (e) { return null; }
  }
  return { load, whenReady, ok, off: () => state === "off", attach, attachDuel, attachAction, portrait, debug: () => ({ M, R, T, SU }) };
})();
