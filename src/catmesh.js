// Тело кота: набор мышц-«капель» сливается в поле расстояний, из него строится сетка.
// Там же считаются веса костей, длина и направление шерсти и рыжий полосатый окрас.
import * as THREE from 'three';
import { clamp, lerp, smooth, seeded } from './mat.js';

// Поза привязки: кот стоит, морда в +z, левый бок в +x. Единица - 10 см.
export const J = {
  pelvis: [0, 2.04, -1.42], sp1: [0, 2.12, -0.72], sp2: [0, 2.12, 0.02], chest: [0, 2.1, 0.68], neck: [0, 2.26, 1.36], head: [0, 2.72, 1.98], crown: [0, 2.86, 2.9],
  scap: [0.25, 2.46, 0.72], shoulder: [0.40, 1.74, 1.2], elbow: [0.43, 1.22, 0.70], wrist: [0.42, 0.44, 0.84], ball: [0.42, 0.13, 0.98], toe: [0.42, 0.11, 1.22],
  hip: [0.33, 1.96, -1.36], knee: [0.46, 1.24, -0.92], hock: [0.42, 0.74, -1.62], hball: [0.42, 0.13, -1.44], htoe: [0.42, 0.11, -1.2],
  tail0: [0, 2.2, -1.86],
};
export const TAIL = 9, TAILSEG = 0.36;
export const BONES = ['pelvis', 'sp1', 'sp2', 'chest', 'neck', 'head', ...Array.from({ length: TAIL }, (_, i) => 'tail' + i),
  ...['L', 'R'].flatMap(s => ['scap', 'hum', 'fore', 'meta', 'toes', 'femur', 'tibia', 'mtar', 'htoes', 'ear'].map(n => n + s))];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// мышцы: кость, начало, конец, радиусы, мягкость слияния; sx сплющивает с боков
const cone = (bone, a, b, ra, rb, k = 0.2, o = {}) => ({ bone, a, b, ra, rb, k, sx: 1, blend: 0.3, tag: 'trunk', ...o });
const ball = (bone, c, r, k = 0.1, o = {}) => ({ bone, c, r, k, blend: 0.22, tag: 'head', ...o });
const T = { blend: 0.55, sx: 1.14 }, L = { side: 1, tag: 'leg', blend: 0.24 }, P = { side: 1, tag: 'paw', blend: 0.16 };
const PRIMS = [
  cone('pelvis', [0, 1.94, -1.58], [0, 2.0, -0.82], 0.45, 0.51, 0.2, T), cone('sp1', [0, 2.0, -0.82], [0, 1.96, -0.05], 0.51, 0.52, 0.3, T),
  cone('sp2', [0, 1.96, -0.05], [0, 1.92, 0.62], 0.52, 0.58, 0.3, T), cone('chest', [0, 1.92, 0.62], [0, 1.98, 1.2], 0.60, 0.50, 0.3, T),
  cone('chest', [0, 1.66, 0.7], [0, 1.86, 1.38], 0.40, 0.36, 0.25, T), cone('sp1', [0, 1.76, -0.7], [0, 1.72, 0.3], 0.36, 0.42, 0.25, T),
  cone('neck', [0, 2.08, 1.24], [0, 2.62, 1.98], 0.45, 0.40, 0.3, { blend: 0.4, tag: 'neck' }),
  ball('head', [0, 2.95, 2.26], [0.60, 0.52, 0.56], 0.22), ball('head', [0.33, 2.78, 2.34], [0.30, 0.30, 0.34], 0.2, { side: 1 }),
  cone('head', [0, 3.10, 2.55], [0, 2.86, 2.90], 0.21, 0.115, 0.16, { tag: 'head', blend: 0.2 }), ball('head', [0, 2.72, 2.76], [0.25, 0.19, 0.24], 0.14),
  ball('head', [0.115, 2.725, 2.905], [0.155, 0.125, 0.13], 0.05, { side: 1 }), ball('head', [0, 2.585, 2.83], [0.14, 0.095, 0.13], 0.06),
  ball('head', [0.27, 3.17, 2.60], [0.17, 0.09, 0.14], 0.12, { side: 1 }),
  cone('scap', J.scap, J.shoulder, 0.25, 0.31, 0.24, { ...L, blend: 0.4 }), cone('hum', J.shoulder, J.elbow, 0.31, 0.21, 0.18, { ...L, blend: 0.3 }), cone('fore', J.elbow, J.wrist, 0.205, 0.135, 0.12, L),
  cone('meta', J.wrist, J.ball, 0.14, 0.14, 0.08, P), ball('meta', [0.42, 0.15, 1.0], [0.175, 0.14, 0.2], 0.08, P),
  cone('femur', J.hip, J.knee, 0.45, 0.29, 0.22, { ...L, sx: 1.35, blend: 0.42 }), cone('femur', [0.35, 1.7, -1.62], [0.42, 1.25, -1.2], 0.3, 0.22, 0.2, { ...L, blend: 0.34 }),
  cone('tibia', J.knee, J.hock, 0.255, 0.125, 0.14, L), cone('mtar', J.hock, J.hball, 0.125, 0.13, 0.07, P), ball('mtar', [0.42, 0.15, -1.42], [0.165, 0.135, 0.2], 0.08, P),
  ...[-0.115, -0.04, 0.04, 0.115].flatMap((x, i) => { const m = i === 1 || i === 2 ? 0.05 : 0; return [
    ball('toes', [0.42 + x, 0.115, 1.15 + m], [0.066, 0.088, 0.12], 0.035, P), ball('htoes', [0.42 + x * 0.95, 0.11, -1.27 + m], [0.062, 0.083, 0.115], 0.035, P)]; }),
  ...Array.from({ length: TAIL }, (_, i) => cone('tail' + i, [0, 2.2, -1.80 - i * TAILSEG], [0, 2.2, -1.80 - (i + 1) * TAILSEG], lerp(0.165, 0.085, i / TAIL), lerp(0.165, 0.085, (i + 1) / TAIL), i ? 0.06 : 0.22, { tag: 'tail', blend: 0.26 })),
];

for (const q of PRIMS) { const a = q.c || q.a, b = q.c || q.b; q.o = a.map((v, i) => (v + b[i]) / 2); q.R = q.c ? Math.max(...q.r) : Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(q.ra, q.rb); }   // охватывающие шары: далёкие мышцы не считаем
function dist(q, x, y, z) {
  if (q.c) {
    const a = (x - q.c[0]) / q.r[0], b = (y - q.c[1]) / q.r[1], c = (z - q.c[2]) / q.r[2], k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / q.r[0], b / q.r[1], c / q.r[2]);
    return k1 < 1e-6 ? -Math.min(...q.r) : k0 * (k0 - 1) / k1;
  }
  const ax = q.b[0] - q.a[0], ay = q.b[1] - q.a[1], az = q.b[2] - q.a[2], px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
  const t = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az)); return Math.hypot((px - ax * t) * q.sx, py - ay * t, pz - az * t) - lerp(q.ra, q.rb, t);
}
function field(x, y, z) {
  x = Math.abs(x); let d = 9; for (const q of PRIMS) { const ox = x - q.o[0], oy = y - q.o[1], oz = z - q.o[2], lim = d + q.k + q.R; if (lim > 0 && ox * ox + oy * oy + oz * oz > lim * lim) continue; const e = dist(q, x, y, z), h = Math.max(q.k - Math.abs(d - e), 0) / q.k; d = Math.min(d, e) - h * h * q.k * 0.25; }
  // глазницы: неглубокие, чтобы глаз сидел в голове
  const s = Math.hypot(x - EYE[0], y - EYE[1], z - EYE[2] - 0.05) - 0.185, h = Math.max(0.06 - Math.abs(d + s), 0) / 0.06; return Math.max(d, -s) + h * h * 0.015;
}
export const EYE = [0.262, 2.955, 2.635], EYER = 0.182;

function surface(h) {                                               // «surface nets»: гладкая сетка из поля
  const mn = [-0.96, -0.08, -5.35], n = [Math.ceil(1.92 / h) + 1, Math.ceil(3.75 / h) + 1, Math.ceil(8.55 / h) + 1], [nx, ny, nz] = n, at = (i, j, k) => (k * ny + j) * nx + i;
  const V = new Float32Array(nx * ny * nz), S = 4, far = h * S * 0.87 + h * 1.6;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = (S - 1) / 2, d = field(mn[0] + (i + c) * h, mn[1] + (j + c) * h, mn[2] + (k + c) * h), full = Math.abs(d) < far;
    for (let c2 = k; c2 < Math.min(nz, k + S); c2++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) V[at(a, b, c2)] = full ? field(mn[0] + a * h, mn[1] + b * h, mn[2] + c2 * h) : d;
  }
  const id = new Int32Array(V.length).fill(-1), pos = [], idx = [];
  const E = []; for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a & (1 << b))) E.push([a, a | (1 << b)]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = []; for (let c = 0; c < 8; c++) { const w = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(w); if (w < 0) m++; } if (m === 0 || m === 8) continue;
    let x = 0, y = 0, z = 0, w = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); w++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(mn[0] + (i + x / w) * h, mn[1] + (j + y / w) * h, mn[2] + (k + z / w) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = V[at(i, j, k)] < 0;
    if (o !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], o);
    if (o !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], o);
    if (o !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], o);
  }
  const nor = new Float32Array(pos.length), e = 0.012;
  for (let i = 0; i < pos.length; i += 3) for (let r = 0; r < 3; r++) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    if (r < 2) { const d = clamp(field(x, y, z), -h, h); pos[i] -= gx / l * d; pos[i + 1] -= gy / l * d; pos[i + 2] -= gz / l * d; } else { nor[i] = gx / l; nor[i + 1] = gy / l; nor[i + 2] = gz / l; }
  }
  return { pos, nor, idx };
}

const C = { base: [0.80, 0.285, 0.055], light: [0.93, 0.52, 0.19], dark: [0.34, 0.085, 0.015], white: [0.90, 0.84, 0.75], pad: [0.72, 0.27, 0.24], rim: [0.035, 0.018, 0.014] };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rand = seeded(77), LAT = Float32Array.from({ length: 4096 }, rand);
function noise(x, y, z) { const f = Math.floor, a = f(x), b = f(y), c = f(z), u = smooth(0, 1, x - a), v = smooth(0, 1, y - b), w = smooth(0, 1, z - c), g = (i, j, k) => LAT[(i & 15) + ((j & 15) << 4) + ((k & 15) << 8)];
  return lerp(lerp(lerp(g(a, b, c), g(a + 1, b, c), u), lerp(g(a, b + 1, c), g(a + 1, b + 1, c), u), v), lerp(lerp(g(a, b, c + 1), g(a + 1, b, c + 1), u), lerp(g(a, b + 1, c + 1), g(a + 1, b + 1, c + 1), u), v), w); }

function coat(p, n, tag) {                                          // окрас, длина и направление шерсти в точке
  const [x, y, z] = p, ax = Math.abs(x), wob = (noise(x * 2.2 + 9, y * 2.2, z * 2.2 + 30) - 0.5), w2 = noise(x * 6 + 5, y * 6, z * 6 + 40) - 0.5; let c = C.base, fur = 0.15, comb;
  const head = tag === 'head' ? 1 : tag === 'neck' ? smooth(1.75, 2.05, z) : 0;
  if (tag === 'tail') {
    const t = clamp((-1.8 - z) / 3.25), r = smooth(0.1, 0.65, Math.sin((z + wob * 0.35) * 8.4)); c = mix(mix(C.base, C.light, smooth(0.3, -0.9, n[1]) * 0.6), C.dark, Math.max(r * 0.85, smooth(0.84, 0.92, t)) * 0.92);
    fur = lerp(0.17, 0.24, smooth(0, 0.35, t)) * (1 - smooth(0.9, 1, t) * 0.3); comb = [0, -0.1, -1];
  } else if (tag === 'leg' || tag === 'paw') {
    const front = z > 0, up = smooth(1.0, 1.75, y); c = mix(C.base, C.light, smooth(0.2, -0.9, n[0] * Math.sign(x)) * 0.8);
    const lower = smooth(0.05, 0.6, Math.sin(y * 13 + wob * 5)) * (1 - up), upper = smooth(0.15, 0.7, Math.sin(z * 8.6 - y * 2.4 + wob * 5)) * up; c = mix(c, C.dark, Math.max(lower * 0.62, upper * 0.72) * smooth(-0.35, 0.35, n[0] * Math.sign(x) + 0.25));
    c = mix(c, C.white, 1 - smooth(front ? 0.62 : 0.44, front ? 0.76 : 0.56, y + w2 * 0.25 + (x > 0 ? 0.12 : 0)));
    fur = lerp(0.055, 0.15, smooth(0.45, 1.7, y)) + (front ? 0 : smooth(-1.4, -1.75, z) * smooth(0.9, 1.4, y) * 0.08); comb = [0, -1, lerp(0.05, -0.75, up)];
    if (y < 0.3) { fur = 0.04; const pad = smooth(-0.55, -0.85, n[1]); c = mix(c, C.pad, pad); fur *= 1 - pad; comb = [0, -0.3, 1]; }
  } else if (head > 0.5) {
    const side = smooth(0.30, 0.52, ax), top = smooth(3.08, 3.28, y); c = mix(C.base, C.light, smooth(2.95, 2.6, y) * 0.6);
    const M = smooth(0.1, 0.7, Math.sin(ax * 27 + 1.5 + wob * 2)) * top, ck = smooth(0.15, 0.7, Math.sin((y * 0.9 - z * 0.35) * 21 + wob * 3)) * side * smooth(2.62, 2.35, z); c = mix(c, C.dark, Math.max(M * 0.85, ck * 0.75));
    const e = Math.hypot(ax - EYE[0], (y - EYE[1]) * 1.05, (z - EYE[2]) * 0.8); c = mix(c, C.light, smooth(0.36, 0.25, e) * 0.8); c = mix(c, C.rim, smooth(0.215, 0.19, e));
    const mz = Math.hypot(ax * 0.95, (y - 2.66) * 1.15, (z - 2.93) * 0.9) + w2 * 0.06; c = mix(c, C.white, smooth(0.36, 0.28, mz)); c = mix(c, C.white, smooth(0.075, 0.03, ax + w2 * 0.05) * smooth(2.8, 2.9, y) * smooth(3.22, 3.0, y) * smooth(2.5, 2.65, z));
    c = mix(c, C.white, smooth(2.62, 2.5, y + w2 * 0.1));
    const nose = Math.hypot(ax, y - 2.83, z - 3.02); fur = lerp(0.022, 0.15, smooth(0.12, 0.95, nose)); fur *= lerp(0.35, 1, smooth(0.2, 0.36, e)); fur += side * smooth(2.95, 2.72, y) * 0.10; comb = [x * 1.3, (y - 2.8) * 0.9, z - 3.05];
  } else {
    const belly = smooth(1.95, 1.5, y + w2 * 0.12), back = smooth(2.2, 2.5, y); c = mix(mix(C.base, C.light, smooth(2.2, 1.7, y) * 0.55), C.dark, back * 0.22);
    const st = smooth(0.12, 0.62, Math.sin(z * 9.2 + (2.3 - y) * 1.7 + wob * 6)) * smooth(1.55, 1.9, y); c = mix(c, C.dark, Math.max(st * 0.80, smooth(0.11, 0.05, ax + w2 * 0.06) * back * 0.85)); c = mix(c, C.light, belly * 0.7);
    const bib = smooth(1.12, 1.42, z + w2 * 0.15 - Math.max(0, y - 1.9) * 0.55 - ax * 0.2) * smooth(2.62, 2.3, y); c = mix(c, C.white, Math.max(bib, belly * smooth(0.3, 0.9, z) * 0.9));
    fur = 0.155 + bib * 0.12 + belly * 0.05 + (tag === 'neck' ? 0.05 : 0); comb = [0, lerp(-0.12, -0.5, smooth(0, 0.9, Math.abs(n[0]))) - bib * 0.9, -1 + bib * 0.8];
  }
  const cd = Math.abs((y - 2.34) * 0.522 + (z - 1.60) * 0.853); if (z > 0.9 && tag !== 'leg') fur *= lerp(0.12, 1, smooth(0.06, 0.2, cd));   // ошейник примял шерсть
  const g = 0.9 + 0.2 * (noise(x * 14, y * 14, z * 14) + wob * 0.5); return { c: c.map(v => v * g), fur, comb };
}

function ears(out) {                                                // уши: изогнутые треугольные лепестки, снаружи шерсть, внутри розовые
  const nu = 14, nv = 14; for (const s of [1, -1]) for (const inner of [0, 1]) {
    const o = out.pos.length / 3, bone = B['ear' + (s > 0 ? 'L' : 'R')];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv, w = 0.30 * (1 - v ** 1.55) * (1 + 0.16 * Math.sin(v * 3)), dp = 0.20 * (1 - v * 0.75), a = u * 1.25, t = inner ? 0.022 : 0;
      const lx = Math.sin(a) / Math.sin(1.25) * w, lz = -Math.cos(a) * dp * 1.15 + dp * 0.5 + t * (1 - v), ly = v * 0.66 - 0.10 - (1 - v) * 0.05 * u * u, out2 = 0.36;
      const qx = lx * Math.cos(out2) + lz * Math.sin(out2) + ly * 0.24, qz = -lx * Math.sin(out2) + lz * Math.cos(out2) - ly * 0.12; out.pos.push(s * (0.335 + qx), 3.24 + ly, 2.17 + qz);
      const nn = new THREE.Vector3(Math.sin(a) * dp, 0.12, -Math.cos(a) * w).normalize().multiplyScalar(inner ? -1 : 1), X = nn.x * Math.cos(out2) + nn.z * Math.sin(out2), Z = -nn.x * Math.sin(out2) + nn.z * Math.cos(out2); out.nor.push(s * X, nn.y, Z);
      const edge = smooth(0.62, 1, Math.max(Math.abs(u), v)); const c = inner ? mix(mix([0.62, 0.22, 0.17], C.white, smooth(0.5, 0.15, v) * 0.55), C.base, edge * 0.8) : mix(C.base, C.dark, 0.25 + 0.55 * smooth(0.55, 1, v)); out.col.push(...c);
      out.fur.push(inner ? 0.028 + smooth(0.35, 0.05, v) * 0.13 : 0.05); out.comb.push(0, 1, inner ? 0.5 : -0.4); out.si.push(bone, B.head, 0, 0); const hw = smooth(0.18, 0, v); out.sw.push(1 - hw, hw, 0, 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; (s > 0) === !inner ? out.idx.push(a, c, b, b, c, d) : out.idx.push(a, b, c, b, d, c); }
  }
}

export function catGeometry(h = 0.042) {
  const { pos, nor, idx } = surface(h), n = pos.length / 3, nb = BONES.length, W = new Float32Array(n * nb), fur = [], comb = [], col = [];
  const all = PRIMS.flatMap(q => (q.side ? [[q, 1, B[q.bone + 'L']], [q, -1, B[q.bone + 'R']]] : [[q, 1, B[q.bone]]]));
  for (let i = 0; i < n; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], nn = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], ds = all.map(([q, s]) => dist(q, p[0] * s, p[1], p[2])); let m = 9, tag = ''; ds.forEach((d, k) => { if (d < m) { m = d; tag = all[k][0].tag; } });
    ds.forEach((d, k) => { const w = Math.max(0, 1 - (d - m) / all[k][0].blend) ** 2; W[i * nb + all[k][2]] = Math.max(W[i * nb + all[k][2]], w); });
    const o = coat(p, nn, tag); fur.push(o.fur); col.push(...o.c); const dt = o.comb[0] * nn[0] + o.comb[1] * nn[1] + o.comb[2] * nn[2], v = o.comb.map((c, k) => c - nn[k] * dt), l = Math.hypot(...v) || 1; comb.push(v[0] / l, v[1] / l, v[2] / l);
  }
  // сглаживание весов, длины и направления по соседям: без резких складок и границ
  const near = Array.from({ length: n }, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { near[idx[t + k]].add(idx[t + (k + 1) % 3]); near[idx[t + k]].add(idx[t + (k + 2) % 3]); }
  const N = near.map(s => [...s]), blur = (src, w, times) => { for (let r = 0; r < times; r++) { const o = src.slice(); for (let i = 0; i < n; i++) { const q = N[i], f = 0.5 / q.length; for (let c = 0; c < w; c++) { let s = o[i * w + c] * 0.5; for (const j of q) s += o[j * w + c] * f; src[i * w + c] = s; } } } };
  const steps = Math.round(0.24 / h); blur(W, nb, steps); blur(fur, 1, steps); blur(comb, 3, steps * 2); blur(col, 3, 1);
  const si = [], sw = []; for (let i = 0; i < n; i++) { const b = [...W.subarray(i * nb, i * nb + nb)].map((w, k) => [w, k]).sort((a, c) => c[0] - a[0]).slice(0, 4), s = b.reduce((a, c) => a + c[0], 0); for (const [w, k] of b) { si.push(k); sw.push(w / s); } }
  const out = { pos: [...pos], nor: [...nor], idx: [...idx], col, fur, comb, si, sw }; ears(out);
  const g = new THREE.InstancedBufferGeometry(), at = (k, a, w) => g.setAttribute(k, new THREE.BufferAttribute(a instanceof Uint16Array ? a : new Float32Array(a), w));
  at('position', out.pos, 3); at('normal', out.nor, 3); at('color', out.col, 3); at('aFur', out.fur, 1); at('aComb', out.comb, 3); at('skinIndex', new Uint16Array(out.si), 4); at('skinWeight', out.sw, 4); g.setIndex(out.idx); g.instanceCount = 1;
  return g;
}
