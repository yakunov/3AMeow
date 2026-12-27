// Маршрут кота: отрезки трассы, между ними прыжки. Единица длины - 10 см «по-кошачьи»;
// предметы вокруг увеличены втрое (30 единиц на метр), поэтому кружка ростом с кота.
import { CatmullRomCurve3, Vector3 } from 'three';

export const ZONES = [
  { id: 'hall', name: 'Living room' }, { id: 'kitchen', name: 'Kitchen' }, { id: 'street', name: 'Street' }, { id: 'sewer', name: 'Sewer' },
  { id: 'garden', name: 'Garden' }, { id: 'roof', name: 'Rooftops' }, { id: 'home', name: 'Home again' },
];
// grip: ковёр держит лапы, лакированное дерево и плитка скользят
export const KINDS = {
  carpet: { grip: 6.5, sound: 'soft' }, shelf: { grip: 4.6, sound: 'wood' }, table: { grip: 4.0, sound: 'wood' }, counter: { grip: 3.6, sound: 'tile' }, planks: { grip: 5.2, sound: 'wood' },
  brick: { grip: 6, sound: 'tile' }, roof: { grip: 5, sound: 'metal' }, gift: { grip: 5.6, sound: 'soft' }, grate: { grip: 4.4, sound: 'metal' },
};
export const HOLE = { x: -134, z: 207, r: 15, y: -34 };               // открытый люк на улице
// swing - облёт камеры в прыжке после отрезка, hop - добавка к высоте прыжка, drop - падение в люк
const SEGMENTS = [
  { zone: 0, kind: 'carpet', name: 'Cat tree', half: 5, swing: 0.4, pts: [[138, 46, 176], [172, 45, 172], [206, 42, 150], [222, 39, 116], [208, 37, 82], [172, 37, 58], [146, 39, 28], [142, 42, -4], [152, 44.5, -34]] },
  { zone: 0, kind: 'shelf', name: 'Mantelpiece', half: 5, swing: -0.45, pts: [[180, 46, -54], [200, 46, -57], [220, 46, -57.5], [244, 46, -57], [264, 46, -52]] },
  { zone: 0, kind: 'carpet', name: 'Round the tree', half: 5, swing: 0.4, pts: [[292, 47, -44], [328, 47, -48], [368, 45, -50], [398, 43, -38], [412, 41, -8], [404, 39, 22], [380, 37, 40], [350, 34, 46]] },
  { zone: 0, kind: 'carpet', name: 'Coffee table', half: 5, pts: [[312, 30, 62], [282, 28, 76], [250, 26, 74], [222, 25, 90], [210, 25, 120], [214, 27, 148]] },
  { zone: 0, kind: 'carpet', name: 'Sofa back', half: 5, pts: [[238, 31, 176], [264, 31.4, 185], [292, 30.4, 181], [316, 28.4, 171], [334, 27, 181], [339, 26, 199]] },
  { zone: 1, kind: 'table', name: 'Table edge', half: 5, swing: 0.5, pts: [[346, 24.4, 224], [366, 24.4, 246], [370, 24.4, 280], [360, 24.4, 308], [336, 24.4, 321], [314, 24.4, 310], [308, 24.4, 286]] },
  { zone: 1, kind: 'counter', name: 'Kitchen island', half: 5, swing: -0.4, pts: [[272, 28.4, 252], [258, 28.4, 238], [232, 28.4, 235], [210, 28.4, 246], [205, 28.4, 270], [218, 28.4, 292], [244, 28.4, 300], [262, 28.4, 312]] },
  { zone: 1, kind: 'counter', name: 'Countertop', half: 5, pts: [[282, 28.4, 361], [240, 28.4, 371], [204, 28.4, 366], [166, 28.4, 371], [138, 28.4, 361], [125, 28.4, 334], [124, 28.4, 300], [127, 28.4, 268]] },
  { zone: 1, kind: 'counter', name: 'Windowsill', half: 4.8, sill: true, swing: 0.95, pts: [[116, 37.4, 246], [113, 37.4, 233], [101, 37, 222], [84, 36, 215]] },
  { zone: 2, kind: 'carpet', name: 'Car roofs', half: 5, swing: 0.5, pts: [[56, 17, 196], [39, 12, 172], [34, 10, 138], [38, 9.4, 100], [31, 9.4, 58], [37, 9.4, 18], [30, 9.4, -26]] },
  { zone: 2, kind: 'carpet', name: 'Delivery van', half: 5, swing: -0.5, pts: [[35, 13.6, -72], [31, 13.6, -112], [37, 13.6, -156], [30, 13, -200], [6, 9, -230], [-28, 4, -234], [-54, 0, -212], [-64, -2, -184]] },
  { zone: 2, kind: 'planks', name: 'Roadworks', half: 5, swing: 0.7, pts: [[-62, -3, -148], [-48, -4, -114], [-42, -5, -80], [-60, -6, -51], [-92, -7, -34], [-122, -8, -8], [-148, -9, 14]] },
  { zone: 2, kind: 'brick', name: 'Brick fence', half: 5, drop: true, pts: [[-176, -10, 38], [-187, -10, 68], [-181, -10, 102], [-188, -10, 136], [-183, -10, 166]] },
  { zone: 3, kind: 'grate', name: 'Under the manhole', half: 5, swing: 0.35, pts: [[-130, -78, 219], [-110, -79, 252], [-76, -80, 282], [-60, -81, 326], [-66, -82, 350]] },
  { zone: 3, kind: 'planks', name: 'Main tunnel', half: 5, swing: -0.35, pts: [[-86, -82, 380], [-118, -82, 398], [-154, -81, 398], [-184, -79, 380]] },
  { zone: 3, kind: 'grate', name: 'Storm drain', half: 5, pts: [[-203, -73, 352], [-207, -62, 324], [-204, -48, 294], [-205, -35, 264]] },
  { zone: 4, kind: 'planks', name: 'Vegetable beds', half: 5, pts: [[-208, -20, 230], [-224, -20, 212], [-250, -21, 209], [-278, -23, 198], [-298, -25, 170], [-290, -26, 138], [-258, -27, 114], [-240, -27, 82], [-256, -26, 52]] },
  { zone: 4, kind: 'planks', name: 'Pond walk', half: 5, swing: 0.5, pts: [[-264, -26, 20], [-250, -25, -20], [-224, -25, -56], [-228, -25, -100], [-266, -24, -126], [-308, -22, -110], [-326, -21, -72], [-318, -20, -34]] },
  { zone: 4, kind: 'planks', name: 'Garden bench', half: 5, swing: 0.6, pts: [[-326, -18, 2], [-350, -17, 28], [-366, -16, 62], [-362, -15, 96]] },
  { zone: 4, kind: 'carpet', name: 'Apple tree', half: 5, tree: true, swing: 0.9, pts: [[-358, -8, 126], [-368, 6, 160], [-354, 20, 194], [-324, 35, 210], [-292, 50, 217]] },
  { zone: 5, kind: 'roof', name: 'Tiled slope', half: 5, hop: 9, pts: [[-244, 67, 246], [-232, 63, 274], [-230, 62, 310], [-242, 71, 344], [-264, 85, 374], [-284, 98, 390]] },
  { zone: 5, kind: 'roof', name: 'Far slope', half: 5, pts: [[-318, 93, 404], [-339, 80, 394], [-352, 72, 364], [-351, 72, 322], [-338, 80, 296], [-318, 93, 286]] },
  { zone: 5, kind: 'roof', name: 'Ridge', half: 5, swing: -0.8, pts: [[-297, 105, 312], [-293, 105, 346], [-300, 105, 382], [-293, 105, 418], [-299, 105, 452], [-294, 105, 484], [-293, 105, 512]] },
  { zone: 5, kind: 'planks', name: 'Washing line', half: 5, line: true, swing: 0.4, pts: [[-262, 99, 538], [-226, 95, 547], [-194, 91, 526], [-178, 88, 488], [-188, 86, 446], [-170, 84, 404], [-130, 82, 378], [-104, 80, 344]] },
  { zone: 5, kind: 'planks', name: 'Across the street', half: 5, line: true, swing: -0.4, pts: [[-92, 77, 306], [-72, 74, 270], [-84, 70, 228], [-104, 66, 188], [-88, 62, 146], [-54, 59, 112], [-48, 56, 74], [-58, 53, 40], [-36, 50, 8], [6, 48, -6], [44, 47, -11], [74, 46, -11]] },
  { zone: 6, kind: 'gift', name: 'Through the window', half: 5, pts: [[128, 43, -11], [158, 41, -14], [186, 39, 4], [198, 37, 36], [224, 35, 58], [254, 34, 52], [270, 33, 30]] },
  { zone: 6, kind: 'gift', name: 'Take-off', half: 5, pts: [[279, 33, 4], [275, 34, -15], [281, 37, -33], [299, 42, -41], [323, 47, -31]] },
];

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Segment {
  constructor(def, index) {
    Object.assign(this, def); this.index = index; this.grip = KINDS[def.kind].grip; this.sound = KINDS[def.kind].sound;
    const c = new CatmullRomCurve3(def.pts.map(p => new Vector3(...p)), false, 'centripetal'); c.arcLengthDivisions = 1200;
    this.length = c.getLength(); const n = this.n = Math.max(24, Math.round(this.length / 1.2)); this.ds = this.length / n;
    const P = c.getSpacedPoints(n); this.p = P; this.t = []; this.r = []; this.u = []; const flat = [], k = [];
    for (let i = 0; i <= n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)]; this.t.push(b.clone().sub(a).normalize()); const f = Math.hypot(b.x - a.x, b.z - a.z); flat.push([(b.x - a.x) / f, (b.z - a.z) / f]); }
    for (let i = 0; i <= n; i++) { const a = flat[Math.max(0, i - 1)], b = flat[Math.min(n, i + 1)], m = flat[i], d = (Math.min(n, i + 1) - Math.max(0, i - 1)) * this.ds; k.push((-(b[0] - a[0]) * m[1] + (b[1] - a[1]) * m[0]) / d); }
    const blur = (src, r) => src.map((_, i) => { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q >= 0 && q <= n) { s += src[q]; w++; } } return s / w; });
    this.k = blur(blur(k, 4), 4); const bank = blur(this.k, 8), tilt = def.kind === 'carpet' ? 5.2 : def.kind === 'planks' ? 3.4 : 0;
    for (let i = 0; i <= n; i++) {
      const edge = clamp(Math.min(i, n - i) * this.ds / 14, 0, 1), b = clamp(bank[i] * tilt, -0.22, 0.22) * edge, T = this.t[i];
      const R = new Vector3(-flat[i][1] * Math.cos(b), -Math.sin(b), flat[i][0] * Math.cos(b)); R.addScaledVector(T, -R.dot(T)).normalize(); this.r.push(R); this.u.push(R.clone().cross(T).normalize());
    }
  }
  frame(s, o) { const f = clamp(s / this.ds, 0, this.n - 1e-4), i = Math.floor(f), w = f - i; for (const q of ['p', 't', 'r', 'u']) o[q].copy(this[q][i]).lerp(this[q][i + 1], w); o.t.normalize(); o.r.normalize(); o.u.normalize(); if (s < 0) o.p.addScaledVector(o.t, s); else if (s > this.length) o.p.addScaledVector(o.t, s - this.length); return o; }
  curve(s) { const f = clamp(s / this.ds, 0, this.n - 1e-4), i = Math.floor(f); return lerp(this.k[i], this.k[i + 1], f - i); }
}

export class Course {
  constructor() {
    this.segs = SEGMENTS.map((d, i) => new Segment(d, i)); this.food = []; this.props = []; let r = 20251;
    const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, types = [['yarn', 'mouse', 'book'], ['mug', 'glass', 'tomato', 'mug'], ['can', 'cone', 'can'], ['duck', 'can', 'duck'], ['pot', 'apple', 'pot'], ['can', 'pot'], ['yarn', 'mug', 'mouse']];
    for (const g of this.segs) {
      const lim = g.half - 1.5; let side = rnd() < 0.5 ? -1 : 1;
      for (let s = 20; s < g.length - 12; s += 30 + rnd() * 14) {   // корм: то по внутренней стороне поворота, то наискосок
        const k = g.curve(s + 4), x = Math.abs(k) > 0.012 ? Math.sign(k) * lim * (0.35 + rnd() * 0.5) : side * lim * (0.25 + rnd() * 0.65); side = -side; this.food.push({ seg: g.index, s, x, form: this.food.length % 4 });
      }
      for (let s = 34; s < g.length - 16; s += 44 + rnd() * 26) {     // мелочь у самого края: её можно смахнуть
        const sd = rnd() < 0.5 ? -1 : 1, x = sd * (g.half - 1.35); if (this.food.some(f => f.seg === g.index && Math.abs(f.s - s) < 6 && Math.abs(f.x - x) < 3)) continue;
        const t = types[g.zone]; this.props.push({ seg: g.index, s, x, type: t[Math.floor(rnd() * t.length)] });
      }
    }
  }
  // прыжок: плавная дуга от конца отрезка к началу следующего
  jump(i, q, out) {
    const A = this.segs[i], B = this.segs[i + 1], a = A.p[A.n], b = B.p[0], ta = A.t[A.n], tb = B.t[0];
    if (A.drop) {                                                    // сначала до середины люка, потом почти отвесно вниз
      const w = clamp(q / 0.62, 0, 1), k = w * w * (3 - 2 * w), e = clamp((q - 0.55) / 0.45, 0, 1), z = e * e, g = a.y - b.y + 44;
      out.set(lerp(lerp(a.x + ta.x * 30 * w, HOLE.x, k), b.x, z), a.y + 44 * q - g * q * q, lerp(lerp(a.z + ta.z * 30 * w, HOLE.z, k), b.z, z)); return out;
    }
    const d = a.distanceTo(b), m = d * 0.85, q2 = q * q, q3 = q2 * q, h0 = 2 * q3 - 3 * q2 + 1, h1 = q3 - 2 * q2 + q, h2 = -2 * q3 + 3 * q2, h3 = q3 - q2;
    out.set(a.x * h0 + ta.x * m * h1 + b.x * h2 + tb.x * m * h3, lerp(a.y, b.y, q) + 4 * q * (1 - q) * (5 + d * 0.085 + (A.hop || 0)), a.z * h0 + ta.z * m * h1 + b.z * h2 + tb.z * m * h3); return out;
  }
  jumpLength(i) { return this.segs[i].p[this.segs[i].n].distanceTo(this.segs[i + 1].p[0]); }
}
