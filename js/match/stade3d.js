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
  /** @type {any} */ let T = null, SU = null, PP = null;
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
        // le halo lumineux (bloom) : s'il ne se charge pas, l'image reste nette, sans halo
        const opt = u => import(CDN + "examples/jsm/postprocessing/" + u + ".js/+esm").catch(() => null);
        const pp = Promise.all(["EffectComposer", "RenderPass", "UnrealBloomPass", "OutputPass"].map(opt)).then(m => { if (m.every(Boolean)) PP = Object.assign({}, ...m); });
        return Promise.all([new gl.GLTFLoader().loadAsync(MODEL), pp]).then(r => r[0]);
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

  // ---------- qualité : adaptée à l'écran, puis baissée en direct si les images ralentissent ----------
  // le rendu fait 800 px de large ; on ne calcule pas plus de pixels que l'écran n'en affiche (un téléphone de 375 px
  // n'a pas besoin d'une image de 1 200 px). Si la moyenne dépasse ~26 ms par image, on coupe le halo, puis la finesse.
  const Q = {
    small: typeof innerWidth === "number" && innerWidth < 700,
    lite: typeof navigator !== "undefined" && (navigator.hardwareConcurrency || 8) <= 4,
    lvl: 0, n: 0, sum: 0, last: 0,
    ratio(w) { const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1, cw = w || (Q.small ? innerWidth : 800); return cl(Math.min(1.5, dpr, cw * dpr / 800) * (Q.lvl >= 2 ? .75 : 1), .6, 1.5); }
  };
  function perf(t) {
    const d = t - Q.last; Q.last = t;
    if (d <= 0 || d > 200 || Q.lvl >= 3) return;
    Q.sum += d; if (++Q.n < 90) return;
    const avg = Q.sum / Q.n; Q.n = Q.sum = 0;
    if (avg < 26) return;
    Q.lvl++;
    if (Q.lvl === 1 && R.comp) { R.comp = null; Q.lite = true; }
    else if (Q.lvl <= 2) { Q.lvl = 2; R.renderer.setPixelRatio(Q.ratio(R.cw)); const s = R.size; R.size = null; resize(s[0], s[1]); }
    else { R.sun.castShadow = false; }
  }

  // ---------- textures dessinées ----------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  // la pelouse : bandes de tonte et lignes de la surface, de x = -34 à 34 m et de z = -6 (derrière le but) à 46 m.
  // Des verts de vraie pelouse, un peu jaunes ; le brin d'herbe, lui, vient de grassTex, répété par le shader
  function pitchTex() {
    const S = Q.small ? 24 : 30, X0 = -34, Z0 = -6;
    return canvasTex(68 * S, 52 * S, (c, w, h) => {
      for (let z = -11, i = 0; z < 47; z += 5.5, i++) { c.fillStyle = i % 2 ? "#48692f" : "#587b39"; c.fillRect(0, (z - Z0) * S, w, 5.5 * S + 1); }
      // les bandes en travers, à peine visibles, donnent le damier des grands stades
      for (let x = 0, i = 0; x < 68; x += 5.5, i++) if (i % 2) { c.fillStyle = "rgba(20,34,10,.13)"; c.fillRect(x * S, 0, 5.5 * S, h); }
      // de grandes taches douces, plus sèches ou plus grasses, puis l'usure devant le but et au point de penalty
      const spot = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
      for (let i = 0; i < 90; i++) spot(Math.random() * w, Math.random() * h, (2 + Math.random() * 5) * S, Math.random() < .5 ? "132,128,62" : "26,48,18", .12);
      const px = x => (x - X0) * S, pz = z => (z - Z0) * S;
      for (let i = 0; i < 26; i++) spot(px((Math.random() - .5) * 6), pz(.4 + Math.random() * 3), (.4 + Math.random() * .9) * S, "120,98,58", .16);
      spot(px(0), pz(11), .8 * S, "128,104,62", .4);
      c.strokeStyle = "rgba(240,244,232,.9)"; c.lineWidth = .12 * S;
      const rect = (x0, z0, x1, z1) => c.strokeRect(px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0));
      c.beginPath(); c.moveTo(0, pz(0)); c.lineTo(w, pz(0)); c.stroke();
      rect(-9.16, 0, 9.16, 5.5); rect(-20.16, 0, 20.16, 16.5);
      c.fillStyle = "rgba(240,244,232,.95)"; c.beginPath(); c.arc(px(0), pz(11), .13 * S, 0, 7); c.fill();
      const a = Math.acos(5.5 / 9.15);
      c.beginPath(); c.arc(px(0), pz(11), 9.15 * S, Math.PI / 2 - a, Math.PI / 2 + a); c.stroke();
    });
  }
  // un mètre et demi d'herbe vue de près : des brins clairs et sombres en tous sens (gris moyen = aucune retouche)
  function grassTex() {
    const t = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) {
        const x = Math.random() * w, y = Math.random() * h, l = 5 + Math.random() * 11, a = -Math.PI / 2 + (Math.random() - .5) * 1.5, v = Math.random();
        c.strokeStyle = v < .5 ? `rgba(20,20,20,${.10 + v * .25})` : `rgba(255,255,235,${.05 + (v - .5) * .3})`; c.lineWidth = .8 + Math.random();
        for (const [ox, oy] of [[0, 0], [w, 0], [0, h], [-w, 0], [0, -h]]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); }
      }
    }, [1, 1]);
    t.colorSpace = T.NoColorSpace; return t;
  }
  // la matière du gazon : la grande texture du terrain, et le brin d'herbe répété tous les 1,5 m, qui s'efface au loin
  function grassMat(base) {
    const m = new T.MeshStandardMaterial({ roughness: .95, metalness: 0, envMapIntensity: .35, ...base }), blades = R0.blades || (R0.blades = grassTex());
    m.onBeforeCompile = sh => {
      sh.uniforms.uBlades = { value: blades };
      sh.vertexShader = "varying vec3 vGw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGw = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = "uniform sampler2D uBlades; varying vec3 vGw;\n" + sh.fragmentShader.replace("#include <map_fragment>",
        "#include <map_fragment>\n float gd = distance(vGw, cameraPosition);\n float g1 = texture2D(uBlades, vGw.xz / 1.5).r, g2 = texture2D(uBlades, vGw.zx / 7.3 + .37).r;\n" +
        " diffuseColor.rgb *= 1.0 + (g1 - .5) * 1.5 * smoothstep(26.0, 3.0, gd) + (g2 - .5) * .55;");
    };
    return m;
  }
  function crowdTex(home) {
    const cols = [home || "#c0392b", home || "#c0392b", "#f4f4f4", "#1d2b4f", "#e9c46a", "#2a2a2a", "#8d99ae", "#d62828"];
    return canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = "#151a2c"; c.fillRect(0, 0, w, h);
      for (let row = 0; row < 16; row++) {
        c.fillStyle = "rgba(255,255,255,.04)"; c.fillRect(0, row * 16 + 13, w, 3);
        for (let x = 3; x < w; x += 7 + Math.random() * 3) {
          if (Math.random() < .08) continue;
          const y = row * 16 + 4 + Math.random() * 2;
          c.fillStyle = cols[(Math.random() * cols.length) | 0]; c.fillRect(x, y + 4, 5, 6);
          c.fillStyle = ["#f1c27d", "#c68642", "#8d5524", "#e0ac69"][(Math.random() * 4) | 0]; c.fillRect(x + 1, y, 3, 4);
        }
      }
    }, [6, 2]);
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
  function ballTex() {
    return canvasTex(256, 128, (c, w, h) => {
      c.fillStyle = "#f7f7f7"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#1b1f2e";
      const pent = (x, y, r) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); };
      for (let i = 0; i < 5; i++) { pent(i * 51 + 25, 64, 15); pent(i * 51 + 51, 22, 11); pent(i * 51 + 51, 106, 11); }
      c.fillStyle = "#6d4dff"; for (let i = 0; i < 5; i++) c.fillRect(i * 51 + 10, 86, 30, 4);
    });
  }

  // ---------- le public : de vrais supporters, photographiés sur le footballeur 3D ----------
  // On photographie une fois huit silhouettes (peau, cheveux, posture) en deux poses, calme et bras au ciel, avec un
  // masque du haut du corps. Chaque supporter des tribunes est une de ces photos, avec sa couleur de maillot ; sur un
  // but, il passe d'une pose à l'autre en sautant. Deux triangles par personne : bien plus léger qu'une silhouette en volume.
  const FANS = 8;
  function fanAtlas(renderer) {
    const cw = 96, ch = 192, sc = new T.Scene(), cam = new T.OrthographicCamera(-.6, .6, 2.36, -.04, .1, 20);
    cam.position.set(0, 0, 6);
    sc.add(new T.HemisphereLight(0xffffff, 0x5a6072, 2.1)); const key = new T.DirectionalLight(0xffffff, 1.7); key.position.set(-2, 4, 5); sc.add(key);
    const make = () => new T.WebGLRenderTarget(cw * FANS, ch * 2, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 4 });
    const photo = make(), mask = make(), old = renderer.getClearAlpha(), oldC = renderer.getClearColor(new T.Color()).clone(), auto = renderer.autoClear;
    renderer.setClearColor(0x808080, 0); renderer.autoClear = false;
    for (const rt of [photo, mask]) { renderer.setRenderTarget(rt); renderer.clear(); }
    const pants = ["#1d2230", "#2b2f3d", "#39424f", "#17181f", "#4a4338"];
    for (let i = 0; i < FANS; i++) {
      const a = makeActor({ shirt: "#ffffff", shorts: pants[i % 5], socks: pants[i % 5], skin: SKINS[(i * 3) % 5], hair: HAIRS[i % 4], number: 1, build: [.98 + (i % 3) * .1, .94 + (i % 4) * .03] }, true);
      a.num.visible = false; sc.add(a.g); a.g.rotation.y = (i % 3 - 1) * .3;
      for (let pose = 0; pose < 2; pose++) {
        a.g.position.set(0, 0, 0); a.pose("attente", 1.1 * i, 0, { loop: true, fade: 0 });
        if (pose) { cheer(a, i * 90, a.g.rotation.y); a.g.position.y = 0; }
        a.g.updateMatrixWorld(true);
        const shot = rt => { rt.viewport.set(i * cw, pose * ch, cw, ch); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
        shot(photo);
        const saved = [];
        a.root.traverse(m => { if (m.isMesh) { saved.push([m, m.material]); m.material = new T.MeshBasicMaterial({ color: m.material.name === "Shirt" ? 0xffffff : 0x000000 }); } });
        shot(mask);
        for (const [m, mat] of saved) { m.material.dispose(); m.material = mat; }
      }
      sc.remove(a.g);
    }
    renderer.setRenderTarget(null); renderer.setClearColor(oldC, old); renderer.autoClear = auto;
    return { photo: photo.texture, mask: mask.texture };
  }
  function makeCrowd(stands, renderer) {
    const atlas = fanAtlas(renderer), U = { uTime: { value: 0 }, uJump: { value: 0 }, uMask: { value: atlas.mask } };
    const spots = [];
    for (const [g, w, depth, rise] of stands) {
      g.updateMatrixWorld(true);
      const rows = Math.round(depth / .92);
      for (let r = 0; r < rows; r++) {
        const u = (r + .5) / rows, y = 2.2 + rise * u, z = -depth * u;
        for (let x = -w / 2 + .4; x < w / 2 - .4; x += .56 + Math.random() * .16) {
          // les escaliers, tous les douze mètres, et quelques sièges vides
          if (Math.abs(((x + w) % 12) - 6) < .65 || Math.random() < .05) continue;
          spots.push({ p: new T.Vector3(x, y, z).applyMatrix4(g.matrixWorld), ry: g.rotation.y, sh: lerp(.8, .4, u) });
        }
      }
    }
    const geo = new T.PlaneGeometry(1.2, 2.4); geo.translate(0, 1.16, 0);
    const n = spots.length, cell = new Float32Array(n), shirt = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), shade = new Float32Array(n);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    const mat = new T.MeshBasicMaterial({ map: atlas.photo, alphaTest: .35, side: T.DoubleSide });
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
      mesh.setMatrixAt(i, m4.compose(sp.p, q, sc)); cell[i] = (Math.random() * FANS) | 0; shade[i] = sp.sh * (.8 + Math.random() * .4);
    });
    geo.setAttribute("aCell", new T.InstancedBufferAttribute(cell, 1)); geo.setAttribute("aShade", new T.InstancedBufferAttribute(shade, 1)); geo.setAttribute("aShirt", shirt);
    mesh.frustumCulled = false;
    const crowd = { mesh, U, n, spots, color(home) {
      // la couleur du club domine, par plaques : les supporters viennent en groupe
      const others = ["#e8e6e0", "#20263a", "#24252b", "#7d8696", "#8a7a5c", "#5b2f33", "#2f4a41"], c = new T.Color(), h = new T.Color(home || "#c0392b");
      for (let i = 0; i < n; i++) {
        const p0 = spots[i].p, patch = Math.sin(p0.x * .31 + p0.y * .5) + Math.sin(p0.z * .27 - p0.y * .3);
        if (Math.random() < .42 + patch * .2) c.copy(h).multiplyScalar(.75 + Math.random() * .35); else c.set(others[(Math.random() * others.length) | 0]).multiplyScalar(.6 + Math.random() * .5);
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
        const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .85 });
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
    return { group, color(a, b) { list.forEach((m, i) => { if (m.material.map) m.material.map.dispose(); const alt = i % 4 === 3; m.material.map = flagTex(alt ? b : a, alt ? a : b, i); m.material.needsUpdate = true; }); } };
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
      R.rain.material.size = snow ? .2 : .1; R.rain.material.color.setHex(snow ? 0xffffff : 0xcfe3ff);
    }
  }
  function dressStadium(us, them) {
    if (!us) return;
    const bt = boardsTex(us, them);
    if (R.boardMat.map) R.boardMat.map.dispose();
    R.boardMat.map = bt; R.boardMat.emissiveMap = bt; R.boardMat.needsUpdate = true;
    const light = c => { try { const k = new T.Color(c); return k.r * .3 + k.g * .59 + k.b * .11 > .7; } catch (e) { return false; } };
    const b2 = us.b && us.b !== us.a ? us.b : "#ffffff";
    R.flags.color(us.a, b2);
    if (R.banner.material.map) R.banner.material.map.dispose();
    R.banner.material.map = bannerTex(us.short || us.name || "", us.a, light(us.a) ? "#141633" : b2); R.banner.material.needsUpdate = true;
  }

  // ---------- le décor, créé une fois ----------
  function setup() {
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Q.ratio());
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene();
    scene.background = canvasTex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#050816"); g.addColorStop(.55, "#18245a"); g.addColorStop(1, "#3a3f7a"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog(0x1a2150, 60, 140);
    const camera = new T.PerspectiveCamera(31, W / H, 0.1, 300);

    // une lueur d'ambiance venue de partout (le ciel, les tribunes éclairées, la pelouse) : elle modèle les corps et les maillots
    const pm = new T.PMREMGenerator(renderer), amb = new T.Scene();
    const box = (w, h, d, x, y, z, col, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); amb.add(m); };
    box(60, 40, 60, 0, 10, 0, "#1a2340", .8); box(60, .5, 60, 0, -3, 0, "#3c5426", .7);
    for (const [x, z] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) box(8, 4, 8, x, 18, z, "#fff6e4", 16);
    scene.environment = pm.fromScene(amb, .03).texture; pm.dispose();
    // lumières de soirée : un ciel bleuté, le projecteur principal qui porte les ombres, un contre-jour chaud
    scene.add(new T.HemisphereLight(0xc9d6f5, 0x2c3a22, .9));
    const sun = new T.DirectionalLight(0xfff6e8, 3.1);
    sun.position.set(-12, 30, 26); sun.target.position.set(0, 0, 6);
    sun.castShadow = true; sun.shadow.mapSize.set(Q.small ? 1024 : 2048, Q.small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 5, far: 80 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    const rim = new T.DirectionalLight(0xcfe0ff, 1.5); rim.position.set(14, 12, -20); scene.add(rim);

    const ground = new T.Mesh(new T.PlaneGeometry(200, 200), grassMat({ color: 0x36501f }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; scene.add(ground);
    const pitch = new T.Mesh(new T.PlaneGeometry(68, 52), grassMat({ map: pitchTex() }));
    pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0, 20); pitch.receiveShadow = true; scene.add(pitch);

    // le but : poteaux, barre et filet (le fond du filet est déformable pour gonfler sur un but)
    const white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .35, metalness: .1 });
    const goal = new T.Group();
    const post = (x) => { const m = new T.Mesh(new T.CylinderGeometry(.06, .06, GH + .06, 16), white); m.position.set(x, GH / 2, 0); m.castShadow = true; return m; };
    const bar = new T.Mesh(new T.CylinderGeometry(.06, .06, GW * 2 + .12, 16), white); bar.rotation.z = Math.PI / 2; bar.position.set(0, GH, 0); bar.castShadow = true;
    goal.add(post(-GW), post(GW), bar);
    const nt = netTex();
    const netMat = (rx, ry) => { const t = nt.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .2, side: T.DoubleSide, roughness: .8, depthWrite: false }); };
    const backGeo = new T.PlaneGeometry(GW * 2, Math.hypot(GH, 1.2), 28, 12);
    const back = new T.Mesh(backGeo, netMat(30, 11)); back.position.set(0, GH / 2, -1.6); back.rotation.x = Math.atan2(1.2, GH);
    back.userData.base = Float32Array.from(backGeo.attributes.position.array);
    const roof = new T.Mesh(new T.PlaneGeometry(GW * 2, 1, 1, 1), netMat(30, 4)); roof.rotation.x = -Math.PI / 2; roof.position.set(0, GH, -0.5);
    const sideGeo = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 0, 0, -2.2, 0, GH, -1, 0, GH, 0], 3)); g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 2.2, 0, 1, 2.44, 0, 2.44], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
    const sm = netMat(4, 4); sm.map.repeat.set(4, 4);
    const sL = new T.Mesh(sideGeo(), sm); sL.position.x = -GW; const sR = new T.Mesh(sideGeo(), sm); sR.position.x = GW;
    const rods = new T.MeshStandardMaterial({ color: 0xd8dbe6, roughness: .5 });
    for (const x of [-GW, GW]) { const r = new T.Mesh(new T.CylinderGeometry(.025, .025, Math.hypot(GH, 1.2), 8), rods); r.position.set(x, GH / 2, -1.6); r.rotation.x = Math.atan2(1.2, GH); goal.add(r); }
    goal.add(back, roof, sL, sR);
    scene.add(goal);

    // les panneaux lumineux derrière la ligne de but
    const bt = boardsTex();
    const boards = new T.Mesh(new T.BoxGeometry(60, .9, .2), new T.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: .75, map: bt }));
    boards.position.set(0, .45, -5); scene.add(boards); const boardMat = boards.material;
    const sideBoardsL = boards.clone(); sideBoardsL.rotation.y = Math.PI / 2; sideBoardsL.position.set(-29, .45, 20); scene.add(sideBoardsL);
    const sideBoardsR = boards.clone(); sideBoardsR.rotation.y = -Math.PI / 2; sideBoardsR.position.set(29, .45, 20); scene.add(sideBoardsR);

    // les tribunes : un muret, puis des gradins inclinés couverts de public, et un toit
    const stands = new T.Group();
    const concrete = new T.MeshStandardMaterial({ color: 0x2b3150, roughness: .9 });
    const crowdMat = new T.MeshStandardMaterial({ map: crowdTex(), roughness: 1, color: 0x3e4256 });
    const stand = (w, depth, rise) => {
      const g = new T.Group();
      const wall = new T.Mesh(new T.BoxGeometry(w, 2.2, .6), concrete); wall.position.set(0, 1.1, 0); g.add(wall);
      const slope = new T.Mesh(new T.PlaneGeometry(w, Math.hypot(depth, rise)), crowdMat); slope.position.set(0, 2.2 + rise / 2, -depth / 2); slope.rotation.x = -Math.atan2(depth, rise); g.add(slope);
      const roofM = new T.Mesh(new T.BoxGeometry(w, .5, depth * .55), new T.MeshStandardMaterial({ color: 0x0c1020, roughness: .8 })); roofM.position.set(0, 2.2 + rise + 4, -depth * .7); g.add(roofM);
      const strip = new T.Mesh(new T.BoxGeometry(w, .18, .18), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d0, emissiveIntensity: 2 })); strip.position.set(0, 2.2 + rise + 3.72, -depth * .44); g.add(strip);
      return g;
    };
    const behind = stand(96, 24, 15); behind.position.set(0, 0, -9); stands.add(behind);
    const left = stand(80, 22, 13); left.rotation.y = Math.PI / 2; left.position.set(-33, 0, 22); stands.add(left);
    const right = stand(80, 22, 13); right.rotation.y = -Math.PI / 2; right.position.set(33, 0, 22); stands.add(right);
    // la tribune d'en face, à l'autre bout : vue dans le dos du joueur (téléphone en portrait), elle ferme l'horizon
    const far = stand(110, 26, 17); far.rotation.y = Math.PI; far.position.set(0, 0, 66); stands.add(far);
    scene.add(stands);
    const crowd = makeCrowd([[behind, 96, 24, 15], [left, 80, 22, 13], [right, 80, 22, 13], [far, 110, 26, 17]], renderer);
    scene.add(crowd.mesh);
    const flags = makeFlags([[behind, 96, 24, 15], [left, 80, 22, 13], [right, 80, 22, 13]], crowd.U);
    scene.add(flags.group);
    // la banderole des supporters, au bas de la tribune derrière le but
    const banner = new T.Mesh(new T.PlaneGeometry(24, 1.25), new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide }));
    banner.position.set(0, 1.55, -8.66); scene.add(banner);
    // projecteurs dans les angles, avec leur halo
    const glow = glowTex();
    for (const [x, z] of [[-34, -16], [34, -16], [-40, 50], [40, 50]]) {
      const mast = new T.Mesh(new T.CylinderGeometry(.35, .5, 34, 8), concrete); mast.position.set(x, 17, z); scene.add(mast);
      const panel = new T.Mesh(new T.BoxGeometry(6, 3, .5), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffbe8, emissiveIntensity: 3 })); panel.position.set(x, 34, z); panel.lookAt(0, 0, 10); scene.add(panel);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xfff6dd, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.set(22, 22, 1); halo.position.set(x, 34, z); scene.add(halo);
    }

    // le ciel de nuit : quelques centaines d'étoiles très loin, au-dessus des toits
    const nStars = 600, starPos = new Float32Array(nStars * 3);
    for (let i = 0; i < nStars; i++) { const a = Math.random() * Math.PI * 2, e = .18 + Math.random() * 1.2, r = 190; starPos[i * 3] = Math.cos(a) * Math.cos(e) * r; starPos[i * 3 + 1] = Math.sin(e) * r; starPos[i * 3 + 2] = 20 + Math.sin(a) * Math.cos(e) * r; }
    const starGeo = new T.BufferGeometry(); starGeo.setAttribute("position", new T.BufferAttribute(starPos, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xdfe6ff, size: 1.1, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false }));
    scene.add(stars);
    // les flashs des téléphones dans le public : de petites étincelles qui s'allument au hasard, en rafale sur un but
    const flashes = Array.from({ length: 28 }, () => { const f = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); f.scale.set(1.6, 1.6, 1); f.visible = false; f.userData.t = 0; scene.add(f); return f; });

    // le ballon
    const ball = new T.Mesh(new T.SphereGeometry(.11, 32, 20), new T.MeshStandardMaterial({ map: ballTex(), roughness: .32, emissive: 0xffffff, emissiveIntensity: .12 }));
    ball.castShadow = true; scene.add(ball);
    // le point d'impact du ballon dans le filet, pour le faire gonfler
    // le petit terrain (centre de formation, essai) : une main courante, une tribunette en béton et quelques parents
    const small = new T.Group(); small.visible = false;
    const railMat = new T.MeshStandardMaterial({ color: 0xd9dde6, roughness: .6, metalness: .3 });
    for (const [w, x, z, ry] of [[64, 0, -4.5, 0], [52, -30, 20, Math.PI / 2], [52, 30, 20, Math.PI / 2]]) {
      const rail = new T.Mesh(new T.BoxGeometry(w, .08, .08), railMat); rail.position.set(x, 1, z); rail.rotation.y = ry; small.add(rail);
      for (let i = -w / 2; i <= w / 2; i += 4) { const st = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 6), railMat); st.position.set(x + (ry ? 0 : i), .5, z + (ry ? i : 0)); small.add(st); }
    }
    const bench = new T.Mesh(new T.BoxGeometry(18, 1.6, 4), concrete); bench.position.set(-12, .8, -9); small.add(bench);
    const people = [0x3b4a6b, 0x6b3b3b, 0x2f5d50, 0x5a5a5a, 0x7a6a3a, 0x30304a];
    const skins = [0xf1c9a5, 0xd9a47c, 0xa8714a, 0x6e4528];
    for (let i = 0; i < 14; i++) {
      // un spectateur : un corps (manteau), une tête, parfois un parapluie
      const f = new T.Group(), onBench = i < 8;
      const body = new T.Mesh(new T.CapsuleGeometry(.24, .55, 3, 8), new T.MeshStandardMaterial({ color: people[i % people.length], roughness: 1 })); body.position.y = .52; f.add(body);
      const head = new T.Mesh(new T.SphereGeometry(.17, 12, 10), new T.MeshStandardMaterial({ color: skins[i % skins.length], roughness: .9 })); head.position.y = 1.18; f.add(head);
      if (i % 3 === 0) { const um = new T.Mesh(new T.ConeGeometry(.7, .35, 10, 1, true), new T.MeshStandardMaterial({ color: people[(i + 2) % people.length], roughness: .7, side: T.DoubleSide })); um.position.y = 1.75; f.add(um); }
      f.position.set(onBench ? -19.5 + i * 2 + Math.random() * .4 : -24 + Math.random() * 48, onBench ? 1.6 : 0, onBench ? -9 : -6 - Math.random() * 1.5); small.add(f);
    }
    // le décor du petit terrain : une rangée d'arbres sombres, le club-house aux fenêtres allumées, quatre mâts d'éclairage
    const leaf = new T.MeshStandardMaterial({ color: 0x0a1d14, roughness: 1 }), trunk = new T.MeshStandardMaterial({ color: 0x2a1d14, roughness: 1 });
    for (let x = -60; x <= 60; x += 4.2 + Math.random() * 2.5) {
      const z = -17 - Math.random() * 6, h = 7 + Math.random() * 6;
      const tr = new T.Mesh(new T.CylinderGeometry(.18, .25, h * .35, 6), trunk); tr.position.set(x, h * .17, z); small.add(tr);
      const top = new T.Mesh(new T.ConeGeometry(2 + Math.random(), h * .8, 7), leaf); top.position.set(x, h * .35 + h * .4, z); small.add(top);
    }
    for (let z = -2; z <= 50; z += 5 + Math.random() * 3) for (const x of [-46 - Math.random() * 4, 46 + Math.random() * 4]) {
      const h = 7 + Math.random() * 5, top = new T.Mesh(new T.ConeGeometry(2.2, h * .85, 7), leaf); top.position.set(x, h * .55, z); small.add(top);
    }
    const at3 = (m, x, y, z) => { m.position.set(x, y, z); return m; };
    const house = new T.Group();
    house.add(at3(new T.Mesh(new T.BoxGeometry(16, 4.4, 7), new T.MeshStandardMaterial({ color: 0x3a3f55, roughness: .9 })), 0, 2.2, 0));
    house.add(at3(new T.Mesh(new T.BoxGeometry(17, .4, 8), new T.MeshStandardMaterial({ color: 0x1a1d2b, roughness: .8 })), 0, 4.6, 0));
    const win = new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc977, emissiveIntensity: 1.6 });
    for (let i = 0; i < 5; i++) house.add(at3(new T.Mesh(new T.PlaneGeometry(1.6, 1.1), win), -6 + i * 3, 2.8, 3.51));
    house.add(at3(new T.Mesh(new T.PlaneGeometry(1.4, 2.4), new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff0d0, emissiveIntensity: .9 })), 5.5, 1.2, 3.52));
    house.position.set(22, 0, -13); house.rotation.y = -.15; small.add(house);
    for (const [x, z] of [[-31, -6], [31, -6], [-31, 40], [31, 40]]) {
      const pole = new T.Mesh(new T.CylinderGeometry(.14, .2, 15, 6), railMat); pole.position.set(x, 7.5, z); small.add(pole);
      const lamp = new T.Mesh(new T.BoxGeometry(2.4, .9, .3), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 3 })); lamp.position.set(x, 15, z); lamp.lookAt(0, 0, 12); small.add(lamp);
      const h = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xfff1d0, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); h.scale.set(9, 9, 1); h.position.set(x, 15, z); small.add(h);
    }
    scene.add(small);
    // la pluie (ou la neige) : des gouttes qui tombent autour du but et de la surface
    const nDrops = 1400, dropPos = new Float32Array(nDrops * 3);
    for (let i = 0; i < nDrops; i++) { dropPos[i * 3] = (Math.random() - .5) * 40; dropPos[i * 3 + 1] = Math.random() * 18; dropPos[i * 3 + 2] = -4 + Math.random() * 34; }
    const dropGeo = new T.BufferGeometry(); dropGeo.setAttribute("position", new T.BufferAttribute(dropPos, 3));
    const rain = new T.Points(dropGeo, new T.PointsMaterial({ map: glow, color: 0xcfe3ff, size: .1, transparent: true, opacity: .7, depthWrite: false }));
    rain.visible = false; scene.add(rain);
    R = { renderer, scene, camera, ball, back, stands, sun, crowd, flags, flashes, banner, boardMat, boardMeshes: [boards, sideBoardsL, sideBoardsR], small, rain, actors: new T.Group() };
    scene.add(R.actors);
    if (PP && !Q.lite) {
      try {
        const comp = new PP.EffectComposer(renderer), rp = new PP.RenderPass(scene, camera);
        const bloom = new PP.UnrealBloomPass(new T.Vector2(W, H), .28, .5, .92);
        comp.addPass(rp); comp.addPass(bloom); comp.addPass(new PP.OutputPass());
        R.comp = comp; R.rp = rp;
      } catch (e) { R.comp = null; }
    }
  }

  // ---------- les joueurs : le footballeur Mixamo (img/3d/joueur.glb), animé par de vrais mouvements filmés ----------
  // instants clés mesurés dans les fichiers (secondes) : contact du pied ; pour le gardien, le moment où il est en l'air,
  // bras tendus (pour les plongeons, c'est avant qu'il ne retombe au sol, vers 1,35 s)
  const HIT = { penalty: .73, frappe2: .43 };
  const DIVES = {
    gb_plongeon_g: { ext: 1.1, span: .4, hand: "LeftHand" }, gb_plongeon_d: { ext: 1.05, span: .4, hand: "RightHand" },
    gb_arret: { ext: .4, span: .3, hand: "RightHand" }, gb_arret_haut: { ext: .83, span: .5, hand: "RightHand" }, gb_ramasse: { ext: .73, span: .4, hand: "RightHand" }
  };
  const BASE_SKIN = [222, 178, 150], BASE_HAIR = [70, 52, 40];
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
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; if (o.material.name === "Hair") o.material.transparent = false; } });
    M = { scene: gltf.scene, clips, inPlace, info: {} };
    // mesures prises une fois sur un exemplaire caché : le pied au contact, les mains au bout du plongeon
    const probe = SU.clone(M.scene), mx = new T.AnimationMixer(probe);
    const at = (clip, t, bone) => { mx.stopAllAction(); mx.clipAction(clip).play(); mx.setTime(t); probe.updateMatrixWorld(true); return new T.Vector3().setFromMatrixPosition(probe.getObjectByName("mixamorig5" + bone).matrixWorld); };
    M.info.penFoot = at(clips.penalty, HIT.penalty, "RightFoot");
    M.info.kickFoot = at(inPlace.frappe2, HIT.frappe2, "RightFoot");
    for (const [n, d] of Object.entries(DIVES)) M.info[n] = at(inPlace[n], d.ext, d.hand);
  }
  function numberTex(n, ink) {
    return canvasTex(128, 128, (c, w, h) => { c.font = '900 100px "Barlow Condensed", Impact, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 6; c.strokeStyle = ink === "#ffffff" ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.35)"; c.strokeText(String(n), w / 2, h / 2 + 6); c.fillStyle = ink; c.fillText(String(n), w / 2, h / 2 + 6); });
  }
  const rgb = hex => { const v = parseInt(String(hex).replace("#", "").padEnd(6, "0").slice(0, 6), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
  const inkFor = hex => { const [r, g, b] = rgb(hex); return r * .3 + g * .59 + b * .11 > 150 ? "#141633" : "#ffffff"; };
  // la texture d'origine est multipliée par une teinte : pour viser une couleur, on divise par celle de la texture
  const tint = (hex, base) => { const c = rgb(hex).map((v, i) => Math.min(255, Math.round(v / base[i] * 255))); return new T.Color(`rgb(${c[0]},${c[1]},${c[2]})`); };
  function makeActor(o, shadow) {
    const root = SU.clone(M.scene), g = new T.Group(); g.add(root);
    if (o.build) root.scale.set(o.build[0], o.build[1], o.build[0]);
    if (!shadow) { const blob = new T.Mesh(new T.CircleGeometry(.35, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .015; g.add(blob); }
    root.traverse(m => {
      if (!m.isMesh) return;
      m.castShadow = !!shadow;
      m.material = m.material.clone(); const n = m.material.name;
      if (n === "Shirt") m.material.color.set(o.shirt); else if (n === "Shorts") m.material.color.set(o.shorts); else if (n === "Socks") m.material.color.set(o.socks);
      else if (n === "Shoes" && o.boots) { m.material.map = null; m.material.color.set(o.boots); m.material.roughness = .35; }
      else if (n === "Body") m.material.color.copy(tint(o.skin, BASE_SKIN)); else if (n === "Hair") m.material.color.copy(tint(o.hair, BASE_HAIR));
    });
    const bone = n => root.getObjectByName("mixamorig5" + n);
    // le numéro dans le dos, accroché au haut du dos (unités de l'os : centimètres)
    const num = new T.Mesh(new T.PlaneGeometry(22, 22), new T.MeshStandardMaterial({ map: numberTex(o.number, o.numInk || inkFor(o.shirt)), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }));
    num.position.set(0, 4, -13.5); num.rotation.y = Math.PI; bone("Spine2").add(num);
    // les gants du gardien
    if (o.gk) for (const s of ["Left", "Right"]) { const gl = new T.Mesh(new T.BoxGeometry(9, 12, 5), new T.MeshStandardMaterial({ color: o.gloves, roughness: .6 })); gl.position.set(0, 7, 0); gl.castShadow = true; bone(s + "Hand").add(gl); }
    const mixer = new T.AnimationMixer(root), acts = {};
    const A = { g, root, bone, num, numVal: o.number, ink: o.numInk || inkFor(o.shirt), celeb: o.celeb || null, cur: null, prev: null, ph: 0 };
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
    };
    return A;
  }
  function setNumber(A, n) {
    if (A.numVal === n) return;
    A.numVal = n; A.num.material.map.dispose(); A.num.material.map = numberTex(n, A.ink); A.num.material.needsUpdate = true;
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
    // une vraie animation de joie si le fichier en contient une (docs/animations-mixamo.md)
    const clip = c === "poing" ? "joie_poing" : c === "genou" ? "joie_genou" : !c || c === "bras" ? "joie" : null;
    if (clip && M.inPlace[clip]) { A.pose(clip, t / 1000, t, { loop: true, fade: 220 }); return; }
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
    if (M.inPlace.deception) { A.pose("deception", e * 2.5, performance.now(), { fade: 260 }); return; }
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
  const SKINS = ["#f1c9a5", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"], HAIRS = ["#1c1410", "#3b2516", "#111111", "#4a2f1d"];
  function teamLook(team, you, look, gk) {
    const pick = a => a[(Math.random() * a.length) | 0];
    const build = you || gk ? null : [.9 + Math.random() * .22, .93 + Math.random() * .12];
    const skin = you && typeof lookSkin === "function" ? lookSkin(look) : pick(SKINS);
    const hair = you && typeof lookHair === "function" ? lookHair(look) : pick(HAIRS);
    // ta panoplie (panoplie.js) : crampons, numéro, célébration
    const G = you && typeof gear === "function" ? gear() : null, mine = G ? { boots: G.boots.c, numInk: G.kit.c || null, celeb: G.celeb.id } : {};
    if (gk) { const c = team.b === "#ffffff" ? team.a : team.b; return { shirt: c, shorts: "#1d1f2b", socks: c, skin, hair, gk: true, gloves: "#f2f2f2", ...mine }; }
    return { shirt: team.a, shorts: team.b || "#ffffff", socks: team.a, skin, hair, build, ...mine };
  }
  function warm() {
    if (!R) setup();
    const a = makeActor({ shirt: "#ffffff", shorts: "#ffffff", socks: "#ffffff", skin: SKINS[0], hair: HAIRS[0], number: 10, gk: true, gloves: "#ffffff" }, true), b = makeActor({ shirt: "#ffffff", shorts: "#ffffff", socks: "#ffffff", skin: SKINS[0], hair: HAIRS[0], number: 4 }, false);
    R.actors.add(a.g, b.g); a.pose("attente", 0, 0); b.pose("attente", 0, 0);
    R.camera.position.set(0, 1.8, 6); R.camera.lookAt(0, 1, 0);
    const done = () => { R.actors.clear(); };
    return (R.renderer.compileAsync ? R.renderer.compileAsync(R.scene, R.camera) : Promise.resolve(R.renderer.compile(R.scene, R.camera))).then(done, done);
  }
  // les couleurs des clubs arrivent souvent en hsl(h s% l%) (syntaxe moderne, sans virgules) : Three.js ne la lit pas
  // et peignait ces maillots en blanc. On les passe en hsl(h, s%, l%), que Three.js comprend.
  const hslComma = c => typeof c === "string" ? c.replace(/hsl\(\s*([\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%\s*\)/, "hsl($1, $2%, $3%)") : c;
  const team3 = t => t ? { ...t, a: hslComma(t.a), b: hslComma(t.b) } : t;
  const teams3 = o => ({ ...o, us: team3(o.us), them: team3(o.them) });
  function attach(stage, opts) {
    opts = teams3(opts);
    if (!ok()) return null;
    try { if (!R) setup(); } catch (e) { state = "off"; return null; }
    const cv = R.renderer.domElement;
    cv.className = "pen-3d"; cv.setAttribute("aria-hidden", "true");
    stage.classList.add("has-3d"); stage.prepend(cv);
    fitRatio(stage); resize(W, H); R.ball.visible = true;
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
    // public aux couleurs de l'équipe qui reçoit
    const cm = R.stands.children[0].children[1].material; if (cm.map) cm.map.dispose(); cm.map = crowdTex(opts.us.a); cm.needsUpdate = true;
    if (R.crowd) R.crowd.color(opts.us.a);
    dressStadium(opts.us, opts.them); venue(opts);
    R.sun.target.position.set(0, 0, fk ? 13 : 6); R.sun.position.set(-12, 30, fk ? 33 : 26);
    R.view = { A, fk, opts, kickSeen: null, lift: 0, z0: fk ? 22 : 11, introAt: null, dive: null };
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
    try { if (!R) setup(); } catch (e) { state = "off"; return null; }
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
    const cm = R.stands.children[0].children[1].material; if (cm.map) cm.map.dispose(); cm.map = crowdTex(opts.us.a); cm.needsUpdate = true;
    if (R.crowd) R.crowd.color(opts.us.a);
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
    // en portrait, la caméra se place dans ton dos, comme dans un jeu à la troisième personne : l'action vient vers
    // toi (ou part devant toi) dans la profondeur, et l'écran haut est rempli par le terrain et les tribunes
    if (asp < 1.15 && v.me != null) {
      if (Math.abs(cam.fov - 50) > .05) { cam.fov = 50; cam.updateProjectionMatrix(); }
      const me = dW(v.me, v.meY ?? 210), zs = (v.frame || []).map(x => dW(x, 210).z), mz = zs.length ? (Math.min(...zs) + Math.max(...zs)) / 2 : me.z + 5;
      // près de ton but (sortie aérienne, duel de la tête), elle se met face à toi, côté terrain, pour te voir avec le but derrière
      const dir = (Math.sign(mz - me.z) || 1) * (v.rev ? -1 : 1), f = v.focus ? dW(v.focus.x, v.focus.y ?? 210) : me;
      const at = { x: lerp(me.x, f.x, fk), z: lerp(me.z, f.z, fk) }, back = (v.rev ? 9.5 : 7.2) * (1 - .3 * fk);
      const want = { px: at.x * .7 - s * 1.4, py: (v.rev ? 4.6 : 3.4) - .8 * fk, pz: at.z - dir * back, lx: at.x * .5, ly: .9, lz: at.z + dir * (9 - 5 * fk) };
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
      const m = new T.Mesh(new T.RingGeometry(.5, .6, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 2; R.actors.add(m); V.rings[c.id] = m;
    }
    return { drawAction, project, onGoal, detach, size: o.size };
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
    // flashs : rares pendant l'attente, en rafale quand le stade exulte
    if (R.flashes && R.crowd && R.crowd.mesh.visible && !reduceMotion) {
      const rate = jump ? .35 : .025, sp = R.crowd.spots;
      for (const f of R.flashes) {
        if (f.visible && t - f.userData.t > 70) f.visible = false;
        else if (!f.visible && Math.random() < rate) { const q = sp[(Math.random() * sp.length) | 0]; if (q) { f.position.set(q.p.x, q.p.y + 1, q.p.z); f.visible = true; f.userData.t = t; } }
      }
    } else if (R.flashes) for (const f of R.flashes) f.visible = false;
    perf(t);
    if (R.comp) { R.rp.camera = cam; R.comp.render(); } else R.renderer.render(R.scene, cam);
  }
  function fitRatio(stage) {
    const cw = stage.clientWidth || 0; if (!cw || cw === R.cw) return;
    R.cw = cw; const r = Q.ratio(cw);
    if (Math.abs(R.renderer.getPixelRatio() - r) > .01) { R.renderer.setPixelRatio(r); const s = R.size; R.size = null; if (s) resize(s[0], s[1]); }
  }
  // taille du rendu (800 × 560 pour les coups de pied arrêtés, 800 × 420 pour les duels)
  function resize(w, h) {
    if (R.size && R.size[0] === w && R.size[1] === h) return;
    R.size = [w, h]; R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
    if (R.comp) { R.comp.setPixelRatio(R.renderer.getPixelRatio()); R.comp.setSize(w, h); }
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
    const [w, h] = R.size || [W, H];
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h };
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
      const ndc = new T.Vector3(sx / W * 2 - 1, -(sy / H * 2 - 1), .5).unproject(R.camera), o = R.camera.position;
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
    R.lastView = v;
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
      } else sh.pose("frappe2", HIT.frappe2 - .12 + Math.max(0, t - k.start) / 1000, t, { fade: 70 });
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
      rd.outputColorSpace = T.SRGBColorSpace; rd.toneMapping = T.ACESFilmicToneMapping;
      const sc = new T.Scene();
      sc.add(new T.HemisphereLight(0xdfe4ff, 0x2a2050, 1.1));
      // lumière de studio : une principale chaude, un contre-jour violet (les couleurs du jeu) et une douce de face
      const key = new T.DirectionalLight(0xfff1dc, 2.4); key.position.set(1.2, 2.2, 2.5); sc.add(key);
      const rim = new T.DirectionalLight(0x9b8cff, 1.6); rim.position.set(-2, 1.5, -1.5); sc.add(rim);
      const fill = new T.DirectionalLight(0xffffff, 1.1); fill.position.set(0, 1.6, 3); sc.add(fill);
      const root = SU.clone(M.scene); sc.add(root);
      const meshes = []; root.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); meshes.push(m); } });
      const mx = new T.AnimationMixer(root); mx.clipAction(M.inPlace.attente).play(); mx.setTime(.5); root.updateMatrixWorld(true);
      const head = new T.Vector3().setFromMatrixPosition(root.getObjectByName("mixamorig5Head").matrixWorld);
      const cam = new T.PerspectiveCamera(24, 1, .05, 20); cam.position.set(head.x, head.y + .03, head.z + 1.25); cam.lookAt(head.x, head.y - .02, head.z);
      PR = { rd, sc, cam, meshes, hairMap: (meshes.find(m => m.material.name === "Hair") || {}).material?.map || null };
    }
    const sum = c => rgb(c).reduce((a, b) => a + b, 0);
    for (const m of PR.meshes) {
      const n = m.material.name;
      if (n === "Body") { const c = tint(o.skin, BASE_SKIN); if (sum(o.skin) < 330) c.multiplyScalar(1.3); m.material.color.copy(c); } // les peaux foncées prennent un peu plus de lumière
      else if (n === "Hair") {
        // la texture des cheveux est sombre : teintée, elle ne donne jamais du blond ; les cheveux clairs prennent la couleur pure
        const light = sum(o.hair) > 200;
        m.material.map = light ? null : PR.hairMap; m.material.color.copy(light ? new T.Color(o.hair).multiplyScalar(.8) : tint(o.hair, BASE_HAIR)); m.material.needsUpdate = true;
        m.visible = !o.bald;
      } else if (n === "Shirt") m.material.color.set(hslComma(o.shirt || "#5b3fd6"));
    }
    PR.rd.render(PR.sc, PR.cam);
    try { const u = PR.rd.domElement.toDataURL("image/webp", .86); return u.startsWith("data:image/webp") ? u : PR.rd.domElement.toDataURL("image/png"); } catch (e) { return null; }
  }
  return { load, whenReady, ok, off: () => state === "off", attach, attachDuel, attachAction, portrait, debug: () => ({ M, R, T, SU }) };
})();
