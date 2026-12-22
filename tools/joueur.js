// Fabrique le footballeur stylisé du jeu : node tools/joueur.js
// Le corps est sculpté ici, par des formes simples fondues entre elles (champs de distance), puis habillé sur le squelette
// et les mouvements filmés déjà présents dans img/3d/joueur.glb. Tout vient donc de ce fichier : pour changer une
// proportion, une coiffure ou un vêtement, on modifie les formes ci-dessous et on relance.
// Chaque sommet garde sa zone (peau, maillot, short…) ; les couleurs, le visage et le numéro sont peints par stade3d.js.
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "img", "3d", "joueur.glb");
const ZONE = { peau: 0, maillot: 1, short: 2, chaussettes: 3, crampons: 4, cheveux: 5, gants: 6 };

// ---------- lecture du .glb ----------
const buf = fs.readFileSync(FILE), jl = buf.readUInt32LE(12), J = JSON.parse(buf.toString("utf8", 20, 20 + jl)), BIN = buf.subarray(28 + jl);
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function floats(i) {
  const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = a.count * SIZE[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float32Array(n);
  const q = a.componentType === 5122; if (a.componentType !== 5126 && !q) throw new Error("accesseur inattendu");
  for (let k = 0; k < n; k++) r[k] = q ? Math.max(-1, BIN.readInt16LE(o + k * 2) / 32767) : BIN.readFloatLE(o + k * 4);
  return r;
}
// ---------- le squelette au repos (centimètres) ----------
const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return r; };
function local(n) {
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], [p, q, r] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, p, q, r, 1];
}
// les doigts ne servent pas : les mains sont des moufles
const FINGER = /Hand(Thumb|Index|Middle|Ring|Pinky)\d/, short = n => String(n || "").replace("mixamorig5", "");
const bones = {}, order = [];
(function walk(i, m) {
  const n = J.nodes[i]; if (n.mesh != null || FINGER.test(n.name)) return;
  const bone = /^mixamorig/.test(n.name), w = bone ? mul(m, local(n)) : m; // la racine (échelle 0,01) reste en dehors : on travaille en centimètres
  if (bone) { bones[short(n.name)] = { i, m: w, p: [w[12], w[13], w[14]], k: order.length }; order.push(short(n.name)); }
  for (const c of n.children || []) walk(c, w);
})(J.scenes[0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const P = n => bones[n].p;

// ---------- les formes ----------
const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z), cl = (v, a, b) => v < a ? a : v > b ? b : v;
// un membre : cylindre arrondi dont le rayon passe de ra à rb ; aplati de k dans la profondeur
const limb = (a, b, ra, rb, k = 1) => (x, y, z) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], u = cl(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return len(x - a[0] - dx * u, y - a[1] - dy * u, (z - a[2] - dz * u) / k) - ra - (rb - ra) * u;
};
// un tube à bouts nets (manche, jambe de short, haut de chaussette)
const tube = (a, b, ra, rb, e = 1, k = 1) => (x, y, z) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = len(dx, dy, dz), h = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / L, u = cl(h / L, 0, 1);
  const r = len(x - a[0] - dx * h / L, y - a[1] - dy * h / L, (z - a[2] - dz * h / L) / k), q = r - (ra + (rb - ra) * u) + e, v = Math.abs(h - L / 2) - L / 2 + e;
  return Math.min(Math.max(q, v), 0) + len(Math.max(q, 0), Math.max(v, 0), 0) - e;
};
const ball = (c, rx, ry, rz) => (x, y, z) => { const a = (x - c[0]) / rx, b = (y - c[1]) / ry, d = (z - c[2]) / rz, k = len(a, b, d); return (k - 1) * Math.min(rx, ry, rz); };
const soft = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z), h = cl(.5 + .5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h); } return d; };
const cut = (f, g, k = 1) => (x, y, z) => { const a = f(x, y, z), b = -g(x, y, z), h = cl(.5 - .5 * (a - b) / k, 0, 1); return a * (1 - h) + b * h + k * h * (1 - h); };
const at = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z], lerp3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const both = f => ["Left", "Right"].flatMap(s => f(s, s === "Left" ? 1 : -1));

const HEAD = [0, 169, 1.5];
const skull = soft(6, ball(HEAD, 15.6, 16.6, 15.4), ball([0, 160.5, 3.5], 12.2, 9.5, 11.2));
const hand = (s, d) => { const h = P(s + "Hand"); return soft(2.5, limb(at(h, d * 1, 0, 0), at(h, d * 9, -.6, .8), 4.2, 4.5, .82), limb(at(h, d * 3, 0, 3), at(h, d * 7, 0, 7.6), 1.9, 1.7)); };
const parts = [
  // la tête : ronde, une petite mâchoire, un nez, des oreilles
  { zone: "peau", cell: 1.35, bones: ["Head"], f: soft(1.6, skull, ball([0, 163.6, 16.4], 2, 1.9, 2.3), ...[1, -1].map(d => ball([d * 15.6, 165.5, .5], 2.4, 3.9, 3))) },
  { zone: "peau", cell: 1.8, bones: ["Neck", "Head", "Spine2"], f: limb([0, 149, -1.6], [0, 158, 0], 5.8, 5.8) },
  // les bras et les mains
  ...both((s, d) => [{ zone: "peau", cell: 1.5, bones: [s + "Arm", s + "ForeArm", s + "Hand"], f: soft(2.5, limb(P(s + "Arm"), P(s + "ForeArm"), 5.4, 4.5), limb(P(s + "ForeArm"), at(P(s + "Hand"), -d, 0, 0), 4.9, 3.5), hand(s, d)) }]),
  // les cuisses, les genoux
  ...both((s, d) => [{ zone: "peau", cell: 1.8, bones: [s + "UpLeg", s + "Leg"], f: soft(3, limb(lerp3(P(s + "UpLeg"), P(s + "Leg"), .34), P(s + "Leg"), 8.4, 6.5), limb(P(s + "Leg"), lerp3(P(s + "Leg"), P(s + "Foot"), .24), 6.5, 6.2)) }]),
  // le maillot : un buste en V, un bas qui tombe droit sur le short, un col, des manches larges
  { zone: "maillot", cell: 1.2, melt: 3.6, bones: ["Hips", "Spine", "Spine1", "Spine2", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm"],
    f: soft(4.5, tube([0, 90, 1.6], [0, 128, 1.4], 16.4, 16.6, 3, .72), limb([-8.2, 131, .4], [8.2, 131, .4], 11.6, 11.6, .92), limb([-13, 140, -2], [13, 140, -2], 6.4, 6.4), ...both((s, d) => [tube(at(P(s + "Arm"), -d * 4, 0, 0), at(P(s + "Arm"), d * 15.5, -.6, 0), 7.6, 9, 1.7)])) },
  { zone: "maillot", cell: .95, bones: ["Spine2", "Neck"], f: cut(tube([0, 143, -2.4], [0, 149.6, -1.6], 8.6, 7.8, .8), tube([0, 147.4, -2], [0, 156, -1.2], 6.6, 6.6, .3), .6) },
  // le short : une ceinture et deux jambes amples
  { zone: "short", cell: 1.25, melt: 3, bones: ["Hips", "LeftUpLeg", "RightUpLeg"], f: soft(4, tube([0, 78, 1], [0, 97, 1.4], 15.6, 15.2, 2.5, .76), ...both((s, d) => [tube(at(P(s + "UpLeg"), -d * .4, 1, 0), at(lerp3(P(s + "UpLeg"), P(s + "Leg"), .67), d * .8, 0, 0), 10.4, 12, 1.9)])) },
  // les chaussettes, avec leur revers et le galbe du mollet
  ...both((s, d) => [{ zone: "chaussettes", cell: 1.5, bones: [s + "Leg", s + "Foot"], f: soft(1.8, limb(at(P(s + "Leg"), 0, -9, -1), at(P(s + "Foot"), 0, 0, 1), 7.1, 5.2), ball(at(P(s + "Leg"), 0, -13, -3), 6.6, 9, 6.2), tube(at(P(s + "Leg"), 0, -9.5, -.4), at(P(s + "Leg"), 0, -5, -.4), 7.9, 7.8, .9)) }]),
  // les crampons : une chaussure ronde, une semelle
  ...both((s, d) => { const a = P(s + "Foot"), t = P(s + "ToeBase"); return [{ zone: "crampons", cell: 1.3, bones: [s + "Foot", s + "ToeBase"], f: soft(2.6, limb([a[0], 5.6, a[2] - 2], [t[0], 5, t[2] + 1], 5.8, 5.4), ball([t[0] + d * .6, 4.8, t[2] + 5.5], 5.6, 4.5, 7), tube([a[0], 6, a[2] - .4], [a[0], 13, a[2] - .4], 6.2, 6, 1)) },
    ...[[-1.5, -5], [1.8, -5], [-2, 9], [2.4, 9], [.4, 15]].map(([x, z]) => ({ zone: "crampons", cell: 1.1, bones: z > 5 ? [s + "ToeBase"] : [s + "Foot"], f: tube([a[0] + (t[0] - a[0]) * (z > 5 ? 1 : 0) + x, -.9, a[2] + z], [a[0] + (t[0] - a[0]) * (z > 5 ? 1 : 0) + x, 3, a[2] + z], .9, 1.3, .2) }))]; })
];
// les coiffures, une par choix du jeu (js/ecrans/avatar.js) : court, bouclé, long, crête, tresses
const face = ball([0, 163, 18], 14.6, 14.4, 15.5), nape = ball([0, 146, 2], 26, 13, 30), scalp = g => ball(at(HEAD, 0, 1, -.8), 15.6 + g, 16.6 + g, 15.4 + g);
const curls = (n, r, R) => { const l = []; for (let i = 0; i < n; i++) { const y = 1 - 1.3 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; l.push(ball(at(HEAD, Math.cos(a) * q * R, 1 + y * R, -1 + Math.sin(a) * q * R), r, r, r)); } return l; };
const hairs = {
  1: cut(cut(soft(4, scalp(1.7), ball([0, 183, 7], 11.5, 5, 9)), face, 2), nape, 2),
  2: cut(cut(soft(1.2, scalp(1.6), ...curls(46, 5.2, 15.8)), ball([0, 161, 18.5], 14.4, 15.2, 15), 1.5), nape, 2),
  3: cut(soft(4, scalp(2.2), ball([0, 160, -9.5], 13.5, 18, 8), ball([0, 183, 5], 12, 5.4, 10)), ball([0, 161.5, 18.5], 13.4, 15, 16), 2),
  4: soft(1.5, cut(cut(scalp(.7), face, 1), nape, 1), ...[0, 1, 2, 3, 4, 5].map(i => { const a = 1.05 - i * .52; return ball(at(HEAD, 0, 1 + Math.cos(a) * 17, Math.sin(a) * 16), 3.6, 6.8, 5.4); })),
  5: soft(1, cut(cut(scalp(1), face, 1), nape, 1), ...[-3, -2, -1, 0, 1, 2, 3].flatMap(k => [0, 1, 2, 3, 4, 5, 6].map(i => { const a = 1 - i * .42, x = k * 4.2, r = Math.sqrt(1 - (x / 17) ** 2); return ball(at(HEAD, x, 1 + Math.cos(a) * 16.6 * r, Math.sin(a) * 16 * r - .8), 1.9, 2.2, 2.8); })), ball([0, 163, -17], 4.6, 5.2, 4.6))
};
const gloves = both((s, d) => { const h = P(s + "Hand"); return [{ zone: "gants", cell: 1.5, bones: [s + "ForeArm", s + "Hand"], f: soft(2, limb(at(h, d * 1, 0, .4), at(h, d * 11, -.6, 1), 5.4, 6.4, .8), limb(at(h, d * 3, 0, 4), at(h, d * 8, 0, 10), 2.8, 2.6), tube(at(h, -d * 5, 0, 0), at(h, d * 1, 0, 0), 5.2, 5, 1)) }]; });

// ---------- de la forme au maillage (« surface nets ») ----------
function mesh(part) {
  const f = part.f, h = part.cell * 1.4, lo = [-100, -4, -40], hi = [100, 200, 40];
  // la boîte utile, trouvée sur une grille large
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]], C = 4;
  for (let x = lo[0]; x <= hi[0]; x += C) for (let y = lo[1]; y <= hi[1]; y += C) for (let z = lo[2]; z <= hi[2]; z += C) if (f(x, y, z) < C) { const p = [x, y, z]; for (let i = 0; i < 3; i++) { box[0][i] = Math.min(box[0][i], p[i] - C); box[1][i] = Math.max(box[1][i], p[i] + C); } }
  const n = [0, 1, 2].map(i => Math.ceil((box[1][i] - box[0][i]) / h) + 1), id = (x, y, z) => x + n[0] * (y + n[1] * z), D = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) D[id(x, y, z)] = f(box[0][0] + x * h, box[0][1] + y * h, box[0][2] + z * h);
  const V = new Int32Array(D.length).fill(-1), pos = [], nor = [], idx = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let c = 0, s = [0, 0, 0]; const d = q => D[id(x + (q & 1), y + (q >> 1 & 1), z + (q >> 2 & 1))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const u = d(a), v = d(a | b); if ((u < 0) !== (v < 0)) { const t = u / (u - v); c++; s[0] += (a & 1) + (b === 1 ? t : 0); s[1] += (a >> 1 & 1) + (b === 2 ? t : 0); s[2] += (a >> 2 & 1) + (b === 4 ? t : 0); } }
    if (!c) continue;
    let p = [x, y, z].map((v, i) => box[0][i] + (v + s[i] / c) * h);
    const grad = q => { const e = .15, g = [f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)], l = len(...g) || 1; return g.map(v => v / l); };
    // le sommet est ramené sur la surface exacte
    for (let i = 0; i < 2; i++) { const g = grad(p), e = cl(f(...p), -h * .5, h * .5); p = p.map((v, k) => v - g[k] * e); }
    V[id(x, y, z)] = pos.length / 3; pos.push(...p); nor.push(...grad(p));
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const a = D[id(x, y, z)] < 0;
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((e, k) => {
      if (a === D[id(x + e[0], y + e[1], z + e[2])] < 0) return;
      const u = [0, 0, 0], v = [0, 0, 0]; u[(k + 1) % 3] = 1; v[(k + 2) % 3] = 1;
      const q = [V[id(x - u[0] - v[0], y - u[1] - v[1], z - u[2] - v[2])], V[id(x - v[0], y - v[1], z - v[2])], V[id(x, y, z)], V[id(x - u[0], y - u[1], z - u[2])]];
      if (q.includes(-1)) return;
      idx.push(...(a ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    });
  }
  // l'habillage : chaque sommet suit les os les plus proches, en fondu aux articulations
  const next = { Hips: "Spine", Spine: "Spine1", Spine1: "Spine2", Spine2: "Neck", Neck: "Head", Head: "HeadTop_End", LeftShoulder: "LeftArm", LeftArm: "LeftForeArm", LeftForeArm: "LeftHand", LeftUpLeg: "LeftLeg", LeftLeg: "LeftFoot", LeftFoot: "LeftToeBase", LeftToeBase: "LeftToe_End" };
  const seg = part.bones.map(b => { const l = b.replace("Right", "Left"), e = next[l] && (b.startsWith("Right") ? next[l].replace("Left", "Right") : next[l]), p = P(b); return [bones[b].k, p, e ? P(e) : at(p, b[0] === "L" ? 8 : -8, 0, 0)]; });
  const J4 = [], W4 = [];
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]], d = seg.map(([k, a, b]) => [k, limb(a, b, 0, 0)(...p)]).sort((a, b) => a[1] - b[1]).slice(0, 4), m = d[0][1];
    const w = d.map(q => Math.exp(-(q[1] - m) / (part.melt || 2.2))), t = w.reduce((a, b) => a + b); while (d.length < 4) { d.push([0, 0]); w.push(0); }
    J4.push(...d.map(q => q[0])); W4.push(...w.map(q => q / t));
  }
  return { pos, nor, idx, J4, W4, zone: ZONE[part.zone] };
}
function join(list) {
  const r = { pos: [], nor: [], idx: [], J4: [], W4: [], zone: [] };
  for (const part of list) { const m = mesh(part), o = r.pos.length / 3; for (const k of ["pos", "nor", "J4", "W4"]) for (const v of m[k]) r[k].push(v); for (const v of m.idx) r.idx.push(v + o); for (let i = 0; i < m.pos.length / 3; i++) r.zone.push(m.zone); }
  return r;
}

// ---------- écriture du .glb ----------
const chunks = [], out = { asset: { version: "2.0", generator: "trajectoire/tools/joueur.js" }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], animations: [], accessors: [], bufferViews: [], buffers: [], materials: [{ name: "Joueur" }], extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"] };
let off = 0;
function accessor(arr, type, comp, extra = {}) {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = Buffer.alloc((4 - b.length % 4) % 4);
  out.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length }); chunks.push(b, pad); off += b.length + pad.length;
  out.accessors.push({ bufferView: out.bufferViews.length - 1, componentType: comp, count: arr.length / SIZE[type], type, ...extra }); return out.accessors.length - 1;
}
const map = {}; order.forEach((n, i) => map[bones[n].i] = i + 1);
out.nodes.push({ name: "Joueur", scale: [.01, .01, .01], children: [1] });
for (const n of order) { const o = J.nodes[bones[n].i], r = { name: o.name }; for (const k of ["translation", "rotation"]) if (o[k]) r[k] = o[k]; const c = (o.children || []).map(i => map[i]).filter(Boolean); if (c.length) r.children = c; out.nodes.push(r); }
// les matrices de repos, inversées (rotation et translation seulement)
const inv = new Float32Array(order.length * 16);
order.forEach((n, i) => { const m = bones[n].m, r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let k = 0; k < 3; k++) r[12 + k] = -(m[k * 4] * m[12] + m[k * 4 + 1] * m[13] + m[k * 4 + 2] * m[14]); inv.set(r, i * 16); });
out.skins.push({ inverseBindMatrices: accessor(inv, "MAT4", 5126), joints: order.map((_, i) => i + 1), skeleton: 1 });
let tris = 0;
function addMesh(name, m) {
  const n = m.pos.length / 3, W = new Uint8Array(n * 4), N = new Int8Array(n * 4), Z = new Uint8Array(n * 4), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) {
    let s = 0; for (let k = 1; k < 4; k++) s += W[i * 4 + k] = Math.round(m.W4[i * 4 + k] * 255); W[i * 4] = 255 - s;
    for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(m.nor[i * 3 + k] * 127); min[k] = Math.min(min[k], m.pos[i * 3 + k]); max[k] = Math.max(max[k], m.pos[i * 3 + k]); }
    Z[i * 4] = m.zone[i];
  }
  const f = v => Math.fround(v), vec = (arr, type, comp, o) => accessor(arr, type, comp, o);
  const nor = vec(N, "VEC4", 5120, { normalized: true }); out.accessors[nor].type = "VEC3"; out.accessors[nor].count = n; out.bufferViews[out.accessors[nor].bufferView].byteStride = 4;
  const zone = vec(Z, "VEC4", 5121); out.accessors[zone].type = "SCALAR"; out.accessors[zone].count = n; out.bufferViews[out.accessors[zone].bufferView].byteStride = 4;
  out.meshes.push({ name, primitives: [{ material: 0, indices: accessor(Uint16Array.from(m.idx), "SCALAR", 5123), attributes: { POSITION: accessor(Float32Array.from(m.pos), "VEC3", 5126, { min: min.map(f), max: max.map(f) }), NORMAL: nor, JOINTS_0: accessor(Uint8Array.from(m.J4), "VEC4", 5121), WEIGHTS_0: accessor(W, "VEC4", 5121, { normalized: true }), _ZONE: zone } }] });
  out.nodes.push({ name, mesh: out.meshes.length - 1, skin: 0 }); out.nodes[0].children.push(out.nodes.length - 1);
  tris += m.idx.length / 3; console.log(name.padEnd(10), n, "sommets", m.idx.length / 3, "triangles"); if (n > 65535) throw new Error("trop de sommets");
}
addMesh("Corps", join(parts));
for (const k in hairs) addMesh("Cheveux" + k, join([{ zone: "cheveux", cell: k === "2" || k === "5" ? 1.35 : 1.5, bones: ["Head"], f: hairs[k] }]));
addMesh("Gants", join(gloves));
// les mouvements : sans les doigts, et le déplacement seulement pour le bassin
for (const a of J.animations) {
  const samplers = [], channels = [], times = {};
  for (const c of a.channels) {
    const n = J.nodes[c.target.node]; if (!map[c.target.node] || c.target.path === "scale" || c.target.path === "translation" && short(n.name) !== "Hips") continue;
    const s = a.samplers[c.sampler], t = floats(s.input), v = floats(s.output), key = t.length + ":" + t[t.length - 1];
    times[key] ??= accessor(t, "SCALAR", 5126, { min: [t[0]], max: [t[t.length - 1]] });
    const o = c.target.path === "rotation" ? accessor(Int16Array.from(v, x => Math.round(cl(x, -1, 1) * 32767)), "VEC4", 5122, { normalized: true }) : accessor(v, "VEC3", 5126);
    samplers.push({ input: times[key], output: o, interpolation: "LINEAR" }); channels.push({ sampler: samplers.length - 1, target: { node: map[c.target.node], path: c.target.path } });
  }
  out.animations.push({ name: a.name, samplers, channels });
}
out.scenes.push({ nodes: [0] }); out.buffers.push({ byteLength: off });
let js = Buffer.from(JSON.stringify(out)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const head = Buffer.alloc(20), bh = Buffer.alloc(8); head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + off, 8); head.writeUInt32LE(js.length, 12); head.write("JSON", 16); bh.writeUInt32LE(off, 0); bh.write("BIN\0", 4);
fs.writeFileSync(process.argv[2] || FILE, Buffer.concat([head, js, bh, ...chunks]));
console.log("total", tris, "triangles,", ((28 + js.length + off) / 1024).toFixed(0), "Ko");
