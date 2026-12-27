// Скелет и движение кота. Кадров анимации нет: лапы ставятся по фазам галопа, суставы решаются обратной кинематикой.
import * as THREE from 'three';
import { catGeometry, BONES, B, J, EYE, EYER, TAIL, TAILSEG } from './catmesh.js';
import { tune, clamp, lerp, smooth, seeded } from './mat.js';
import { GOBO, moonlit } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), vj = (k, s = 1) => V(J[k][0] * s, J[k][1], J[k][2]), PI = Math.PI;
const len = (a, b) => vj(a).distanceTo(vj(b));

// --- поза: плоский массив чисел, поэтому любые две позы смешиваются одной строкой
const S = { dh: 0, dz: 1, P: 2, F: 3, bend: 4, roll: 5, neckP: 6, neckY: 7, headP: 8, headY: 9, headR: 10, earB: 11, earO: 12, lid: 13, pup: 14, hipY: 15 }, FEET = 16, TP = 36, TY = 36 + TAIL, SIZE = 36 + TAIL * 2;
const FRONT = J.shoulder[2], HIND = J.hip[2];
function make(o, feet, tailP, tailY) {
  const a = new Float64Array(SIZE); for (const k in o) a[S[k]] = o[k]; feet.forEach((f, i) => f.forEach((v, k) => { a[FEET + i * 5 + k] = v; })); for (let i = 0; i < TAIL; i++) { a[TP + i] = tailP(i); a[TY + i] = tailY(i); } return a;
}
const blend = (a, b, w) => { if (w > 0) for (let i = 0; i < SIZE; i++) a[i] += (b[i] - a[i]) * w; return a; };

// ключи одной лапы за шаг: фаза, вылет вперёд, высота, наклон стопы. Первые два - опора, дальше перенос
const HK = [[0, 1, 0.13, -0.55], [0.17, -1, 0.13, 0.72], [0.27, -1.95, 0.52, 1.22], [0.40, -2.05, 1.02, 1.42], [0.57, -0.75, 1.06, 1.2], [0.74, 0.85, 0.86, 0.3], [0.89, 1.62, 0.5, -0.5]];
const FK = [[0, 1, 0.13, -0.5], [0.17, -1, 0.13, 0.85], [0.27, -1.45, 0.5, 1.6], [0.43, -0.75, 1.02, 2.15], [0.60, 0.45, 1.18, 1.6], [0.76, 1.55, 1.04, 0.25], [0.89, 1.75, 0.62, -0.4]];
function key(K, t, c) {                                             // периодический сплайн Эрмита по ключам
  const n = K.length; let i = 0; while (i < n - 1 && K[i + 1][0] <= t) i++; const at = j => { const q = ((j % n) + n) % n; return [K[q][0] + Math.floor(j / n), K[q][c]]; };
  const [t0, a] = at(i), [t1, b] = at(i + 1), [tp, p] = at(i - 1), [tn, m] = at(i + 2), h = t1 - t0, u = (t - t0) / h, s0 = (b - p) / (t1 - tp) * h, s1 = (m - a) / (tn - t0) * h, u2 = u * u, u3 = u2 * u;
  return a * (2 * u3 - 3 * u2 + 1) + s0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + s1 * (u3 - u2);
}
export const cadence = v => 1.5 + v * 0.052;                       // шагов галопа в секунду
export function gallop(ph, v, boost = 0) {
  const A = smooth(0, 26, v), D = 0.17, half = Math.min(1.12, v * D / cadence(v) / 2), c = a => Math.cos(2 * PI * (ph - a));
  const foot = (K, off, nominal, x) => {
    const t = (((ph - off) % 1) + 1) % 1, st = t < D; let z = st ? lerp(half, -half, t / D) : key(K, t, 1) * lerp(half, 1, 0.35 + 0.35 * A), y = st ? 0.13 : 0.13 + (key(K, t, 2) - 0.13) * lerp(0.35, 1, A); if (!st) y = Math.max(0.13, y);
    if (!st) { const e = Math.min(smooth(D, D + 0.07, t), smooth(1, 0.93, t)); z = lerp(t < 0.5 ? -half - (t - D) * 5 : half + (1 - t) * 5, z, e); }
    return [x, y, nominal + z, key(K, t, 3) * lerp(0.6, 1, A), clamp(z / 1.6, -1, 1)];
  };
  const F = 0.10 + (0.50 + 0.08 * boost) * c(0.86) * A + 0.07 * Math.cos(4 * PI * (ph - 0.86)), lag = i => c(0.05 + i * 0.045);
  return make({ dh: -0.20 + 0.115 * Math.cos(4 * PI * (ph - 0.37)) * A, dz: 0.1 * c(0.4) * A, P: 0.125 * c(0.30) * A, F, neckP: -0.42 - 0.10 * c(0.33) * A, headP: 0.02 + 0.05 * c(0.75), earB: 0.35 + 0.5 * boost, earO: 0.12, lid: 0, pup: 0.75, hipY: 0 },
    [foot(FK, 0.52, FRONT + 0.02, 0.30), foot(FK, 0.40, FRONT + 0.02, 0.30), foot(HK, 0, HIND + 0.34, 0.34), foot(HK, 0.09, HIND + 0.34, 0.34)],
    i => 0.32 - i * 0.045 + lag(i) * (0.05 + i * 0.028) * A, i => Math.sin(2 * PI * ph - i * 0.55) * 0.03 * i);
}
function air(q, side) {                                             // прыжок: толчок, вытягивание, лапы под приземление
  const a = smooth(0, 0.42, q), b = smooth(0.52, 0.95, q), three = (x, y, z) => lerp(lerp(x, y, a), z, b), d = 0.12 * side;
  return make({ dh: -0.1, P: three(0.05, 0.02, -0.06), F: three(-0.32, -0.12, 0.48), neckP: three(-0.25, -0.35, -0.3), headP: three(0.05, -0.05, -0.12), earB: 0.25, earO: 0.1, pup: 1 },
    [1, -1].map(s => [0.27, three(1.35, 1.38, 0.42) + d * s, FRONT + three(1.1, 1.42, 1.02) + d * s, three(0.6, 0.1, -0.35), 0.8]).concat([1, -1].map(s => [0.32, three(0.35, 1.02, 0.62) - d * s, HIND + three(-1.5, -1.3, 0.75) - d * s, three(1.0, 1.45, -0.1), 0])),
    i => three(0.1, 0.42, 0.75) - i * three(0.01, 0.05, 0.10), i => Math.sin(q * 7 - i * 0.5) * 0.05 * i);
}
function crouch(t, wiggle) {                                        // засада перед стартом: зад ходит ходуном
  const w = Math.sin(t * 17) * wiggle, tr = Math.sin(t * 17 + 1) * wiggle;
  return make({ dh: -0.93, dz: 0.05, P: -0.13, F: 0.16, roll: 0, neckP: -0.78, headP: 0.05, earB: -0.1, earO: 0, lid: 0.12, pup: 1, hipY: w * 0.16, bend: w * 0.05 },
    [[0.36, 0.13, FRONT + 0.42, -0.35, 0.5], [0.36, 0.13, FRONT + 0.22, -0.2, 0.4], [0.47, 0.13 + Math.max(0, tr) * 0.05, HIND + 0.55, -0.95, 0], [0.47, 0.13 + Math.max(0, -tr) * 0.05, HIND + 0.5, -0.95, 0]],
    i => 0.42 - i * 0.05, i => Math.sin(t * 3.1 - i * 0.6) * 0.09 * i);
}
function sit(t, look) {                                             // сидит столбиком, хвост вокруг лап
  const br = Math.sin(t * 1.7) * 0.012;
  return make({ dh: -0.56 + br, dz: 0.36, P: 0.60, F: 0.17, neckP: 0.34, neckY: look * 0.25, headP: 0.02 + Math.sin(t * 0.7) * 0.03, headY: look * 0.55, headR: Math.sin(t * 0.53) * 0.07, earB: -0.12, earO: 0.05, pup: 0.62 },
    [[0.27, 0.13, 1.42, 0.05, 0.1], [0.27, 0.13, 1.34, 0.05, 0.1], [0.56, 0.13, 0.02, -1.42, 0], [0.56, 0.13, 0.0, -1.42, 0]],
    i => (i < 2 ? -0.72 - i * 0.1 : -0.02) - 0.80 * (i < 1), i => 0.2 + i * 0.36 + Math.sin(t * 1.3 - i * 0.5) * (i > 5 ? 0.16 : 0.02));
}
function sleep(t) {                                                // клубком: нос к хвосту, лапы под себя, бок поднимается от дыхания
  const br = Math.sin(t * 1.5);
  return make({ dh: -1.36 + br * 0.025, dz: 0.42, P: -0.08, F: 0.10 + br * 0.02, bend: 0.86, roll: 0, neckP: -0.74, neckY: 0.46, headP: -0.22 + br * 0.012, headY: 0.34, headR: 0.30, earB: 0.05, earO: 0.14, lid: 1, pup: 0.3, hipY: 0 },
    [[0.10, 0.16, 1.35, 0.9, 0.2], [0.10, 0.16, 1.15, 0.9, 0.2], [0.30, 0.16, 0.55, -1.3, 0], [0.30, 0.16, 0.45, -1.3, 0]],
    i => (i < 4 ? -0.50 : 0.02), i => 0.45 + i * 0.31 + Math.max(0, i - 5) * 0.05 + Math.sin(t * 0.8 - i * 0.6) * (i > 6 ? 0.10 : 0));
}
function stand(t) {
  return make({ dh: -0.02 + Math.sin(t * 1.9) * 0.01, F: 0.04, neckP: 0.02, headY: Math.sin(t * 0.6) * 0.4, neckY: Math.sin(t * 0.6) * 0.15, earB: -0.1, pup: 0.7 },
    [[0.34, 0.13, FRONT - 0.18, 0.1, 0], [0.34, 0.13, FRONT - 0.3, 0.1, 0], [0.38, 0.13, HIND - 0.05, -0.2, 0], [0.38, 0.13, HIND + 0.1, -0.2, 0]], i => 0.75 + Math.min(i, 4) * 0.12 - Math.max(0, i - 5) * 0.55, i => Math.sin(t * 2.2 - i * 0.5) * 0.08);
}

export class Cat {
  constructor({ shells = 26 } = {}) {
    this.root = new THREE.Group(); this.t = 0; this.ph = 0.8; this.steer = 0; this.look = 0; this.mode = 'sit'; this.pose = sit(0, 0); this.blink = 2; this.flow = V(); this.rnd = seeded(5); this.w = { run: 0, air: 0, crouch: 0, sit: 1 }; this.stagger = 0; this.squash = 0;
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.root.add(b); return b; }); this.skel = new THREE.Skeleton(this.bones, BONES.map(() => new THREE.Matrix4()));
    this.#bind(); this.#skin(shells); this.#face(); this.apply(this.pose);
  }
  // матрица кости по началу, направлению и боковой оси
  #frame(o, d, x, m) { const z = this._z.copy(d).normalize(), y = this._y.crossVectors(z, x).normalize(), xx = this._x.crossVectors(y, z); return m.makeBasis(xx, y, z).setPosition(o); }
  #bind() {
    this._x = V(); this._y = V(); this._z = V(); this.inv = []; this.M = BONES.map(() => new THREE.Matrix4()); this.m = new THREE.Matrix4(); const X = V(1), seg = (n, a, b, s = 1) => { this.inv[B[n]] = this.#frame(vj(a, s), vj(b, s).sub(vj(a, s)), X, new THREE.Matrix4()).invert(); };
    [['pelvis', 'sp1'], ['sp1', 'sp2'], ['sp2', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['head', 'crown']].forEach(([a, b]) => seg(a, a, b));
    for (let i = 0; i < TAIL; i++) this.inv[B['tail' + i]] = this.#frame(V(0, 2.2, -1.8 - i * TAILSEG), V(0, 0, -1), X, new THREE.Matrix4()).invert();
    for (const [s, k] of [['L', 1], ['R', -1]]) { [['scap', 'scap', 'shoulder'], ['hum', 'shoulder', 'elbow'], ['fore', 'elbow', 'wrist'], ['meta', 'wrist', 'ball'], ['toes', 'ball', 'toe'], ['femur', 'hip', 'knee'], ['tibia', 'knee', 'hock'], ['mtar', 'hock', 'hball'], ['htoes', 'hball', 'htoe']].forEach(([n, a, b]) => seg(n + s, a, b, k)); }
    this.ang = ['pelvis', 'sp1', 'sp2', 'chest', 'neck', 'head'].map((a, i, l) => { const p = vj(a), q = vj(l[i + 1] || 'crown').sub(p); return [Math.atan2(q.y, q.z), q.length()]; });
    this.L = { hum: len('shoulder', 'elbow'), fore: len('elbow', 'wrist'), meta: len('wrist', 'ball'), fem: len('hip', 'knee'), tib: len('knee', 'hock'), mt: len('hock', 'hball'), sc: len('scap', 'shoulder') };
    const sd = vj('shoulder').sub(vj('scap')); this.scA = Math.atan2(sd.y, sd.z);
  }
  #set(n, o, d, x) { const i = B[n]; this.#frame(o, d, x, this.m); this.M[i].multiplyMatrices(this.m, this.inv[i]); return this.M[i]; }
  // две кости от a к b, pole - куда смотрит сустав
  #ik(a, b, l1, l2, pole) {
    const d = b.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * 0.995; if (L > mx) { d.multiplyScalar(mx / L); b.copy(a).add(d); L = mx; } d.normalize(); L = Math.max(L, Math.abs(l1 - l2) + 0.02);
    const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return a.clone().addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c));
  }

  apply(p) {
    const f = p[S.F], P = p[S.P], bend = p[S.bend], pit = [P + f, P + f * 0.4, P - f * 0.4, P - f * 0.95, p[S.neckP], p[S.headP]], yaw = [-bend * 0.8 + p[S.hipY], -bend * 0.3, bend * 0.4, bend * 0.9, bend * 1.2 + p[S.neckY], bend * 1.3 + p[S.neckY] + p[S.headY]];
    const o = V(), pts = [o.clone()], dirs = [], xs = []; for (let i = 0; i < 6; i++) { const a = this.ang[i][0] + pit[i], y = yaw[i], d = V(Math.sin(y) * Math.cos(a), Math.sin(a), Math.cos(y) * Math.cos(a)); dirs.push(d); xs.push(V(Math.cos(y), 0, -Math.sin(y))); o.addScaledVector(d, this.ang[i][1]); pts.push(o.clone()); }
    xs[5].applyAxisAngle(dirs[5], p[S.headR]); const mid = pts[0].clone().add(pts[4]).multiplyScalar(0.5), off = V(-mid.x * 0.6, 2.15 + p[S.dh] - mid.y, -0.03 + p[S.dz] - mid.z); pts.forEach(q => q.add(off));
    ['pelvis', 'sp1', 'sp2', 'chest', 'neck', 'head'].forEach((n, i) => this.#set(n, pts[i], dirs[i], xs[i])); const MP = this.M[B.pelvis], MC = this.M[B.chest];
    for (const [si, s, k] of [[0, 'L', 1], [1, 'R', -1]]) {
      { // передняя: лопатка ходит по грудной клетке, локоть назад
        const q = FEET + si * 5, th = p[q + 3], sc = p[q + 4], top = vj('scap', k).applyMatrix4(MC); top.y += 0.10 * (1 - Math.abs(sc)) - 0.04; const a = this.scA + pit[3] + sc * 0.42, sd = V(0.17 * k, Math.sin(a), Math.cos(a)).normalize(), sh = top.clone().addScaledVector(sd, this.L.sc);
        const bl = V(p[q] * k + sh.x * 0.25, p[q + 1], p[q + 2]), up = V(0, Math.cos(th), Math.sin(th)), wr = bl.clone().addScaledVector(up, this.L.meta), el = this.#ik(sh, wr, this.L.hum, this.L.fore, V(0.12 * k, 0.1, -1));
        const X = xs[3]; this.#set('scap' + s, top, sd, X); this.#set('hum' + s, sh, el.clone().sub(sh), X); this.#set('fore' + s, el, wr.clone().sub(el), X); this.#paw('meta' + s, 'toes' + s, wr, up, th, p[q + 1], this.L.meta, X);
      } { // задняя: колено вперёд, скакательный сустав назад
        const q = FEET + 10 + si * 5, th = p[q + 3], hp = vj('hip', k).applyMatrix4(MP), bl = V(p[q] * k + hp.x * 0.15, p[q + 1], p[q + 2]), up = V(0, Math.cos(th), Math.sin(th)), hk = bl.clone().addScaledVector(up, this.L.mt), kn = this.#ik(hp, hk, this.L.fem, this.L.tib, V(0.22 * k, 0.25, 1)), X = xs[0];
        this.#set('femur' + s, hp, kn.clone().sub(hp), X); this.#set('tibia' + s, kn, hk.clone().sub(kn), X); this.#paw('mtar' + s, 'htoes' + s, hk, up, th, p[q + 1], this.L.mt, X);
      }
      const e = B['ear' + s], c = V(0.36 * k, 3.18, 2.17); this.M[e].copy(this.M[B.head]).multiply(new THREE.Matrix4().makeTranslation(c)).multiply(this.m.makeRotationFromEuler(new THREE.Euler(-p[S.earB] * 0.8, -p[S.earB] * 0.7 * k, -(p[S.earO] + p[S.earB] * 0.35) * k))).multiply(new THREE.Matrix4().makeTranslation(c.negate()));
    }
    let tp = pit[0] * 0.8, ty = -yaw[0]; const tb = V(0, 2.2, -1.8).applyMatrix4(MP); for (let i = 0; i < TAIL; i++) { const a = tp + p[TP + i], y = ty + p[TY + i], d = V(Math.sin(y) * Math.cos(a), Math.sin(a), -Math.cos(y) * Math.cos(a)); this.#set('tail' + i, tb, d, V(Math.cos(y), 0, Math.sin(y))); tb.addScaledVector(d, TAILSEG); }
    this.bones.forEach((b, i) => { b.matrix.copy(this.M[i]); b.matrixWorldNeedsUpdate = true; }); this.head.matrix.copy(this.M[B.head]); this.head.matrixWorldNeedsUpdate = true; this.neck.matrix.copy(this.M[B.neck]); this.neck.matrixWorldNeedsUpdate = true;
    const lid = p[S.lid]; this.lids.forEach(([u, d]) => { u.rotation.x = lerp(-0.62, 0.62, lid); d.rotation.x = lerp(0.66, -0.30, lid); }); this.pup.value = p[S.pup]; this.lidM.color.setHex(0x4a2210).lerp(this.lidC ||= new THREE.Color(0xb5642c), smooth(0.7, 1, lid));
  }
  #paw(m, t, wr, up, th, y, l, X) { const d = up.clone().negate(), b = wr.clone().addScaledVector(d, l); this.#set(m, wr, d, X); const g = smooth(0.5, 0.15, y), a = lerp(-PI / 2 - th + 0.55, -0.08, g); this.#set(t, b, V(0, Math.sin(a), Math.cos(a)), X); }

  #skin(shells) {
    const n = 512, cells = 80, rnd = seeded(9), H = new Uint8Array(n * n * 4).fill(255), R = Array.from({ length: cells * cells }, () => [rnd(), rnd(), 0.45 + 0.55 * rnd(), rnd()]);   // карта волосков: длина и случайный тон
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n * cells, y = j / n * cells, cx = Math.floor(x), cy = Math.floor(y); let h = 0, id = 0.5; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = R[((cy + b + cells) % cells) * cells + (cx + a + cells) % cells], d = Math.hypot(cx + a + q[0] - x, cy + b + q[1] - y) / 0.80, v = d < 1 ? q[2] * Math.sqrt(1 - d) : 0; if (v > h) { h = v; id = q[3]; } } const k = (j * n + i) * 4; H[k] = h * 255; H[k + 1] = id * 255; }
    const tx = new THREE.DataTexture(H, n, n); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 4; tx.needsUpdate = true;
    this.uShells = { value: shells }; this.uFlow = { value: V() }; this.uRim = { value: new THREE.Color(0.35, 0.45, 0.8) };
    const mat = moonlit(tune(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, envMapIntensity: 0.7 }), { key: 'fur', mask: true, uniforms: { uShells: this.uShells, uFlow: this.uFlow, uFur: { value: tx }, uRim: this.uRim },
      vpars: 'attribute float aFur;attribute vec3 aComb;uniform float uShells;uniform vec3 uFlow;varying float vH;varying float vFur;',
      vert: 'vH=uShells<1.5?.35:1.-float(gl_InstanceID)/(uShells-1.);vFur=aFur;transformed+=normalize(normal+aComb*(.25+1.45*vH))*aFur*vH*1.15;', post: 'transformed+=uFlow*aFur*vH*vH;',
      pars: GOBO + 'float gMoon=1.;uniform sampler2D uFur;uniform float uShells;uniform vec3 uRim;varying float vH;varying float vFur;',
      body: `vec2 fu=face(vO,vNo)*.86;vec4 st=texture2D(uFur,fu);float cl=texture2D(uNoise,fu*1.1).g;float ln=st.r*(.62+.62*cl);
        if(uShells>1.5&&vH>.01&&ln<vH)discard;
        float lg=smoothstep(.0,.07,vFur),tn=mix(1.,mix(.40,1.18,pow(max(vH,0.),.8)),lg);diffuseColor.rgb*=tn*(.80+.40*st.g);gAO=mix(1.,mix(.28,1.,vH),lg);
        wn=normalize(wn+(vec3(st.g,fract(st.g*7.3),fract(st.g*3.7))-.5)*.55*lg);
        float nv=1.-max(dot(wn,normalize(cameraPosition-vW)),0.);glow+=diffuseColor.rgb*uRim*pow(max(nv,0.),2.6)*vH*smoothstep(-.4,.6,wn.y);gMoon=max(.32,goboMoon(vW));` }));
    this.fine = catGeometry(0.042); this.rough = catGeometry(0.075); this.mesh = new THREE.SkinnedMesh(this.fine, mat); this.mesh.receiveShadow = true;
    const low = this.rough.clone(); low.instanceCount = 1; this.proxy = new THREE.SkinnedMesh(low, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.proxy.castShadow = true;
    for (const m of [this.mesh, this.proxy]) { m.frustumCulled = false; this.root.add(m); m.bind(this.skel, new THREE.Matrix4()); } this.setShells(shells);
  }
  setShells(n) { this.uShells.value = n; this.mesh.geometry = n > 14 ? this.fine : this.rough; this.fine.instanceCount = this.rough.instanceCount = n; }

  #face() {
    const std = (color, roughness, o = {}, t = {}) => tune(new THREE.MeshStandardMaterial({ color, roughness, ...o }), { mask: true, key: 'cat' + (t.key || ''), ...t }); this.head = new THREE.Group(); this.neck = new THREE.Group(); this.head.matrixAutoUpdate = this.neck.matrixAutoUpdate = false; this.root.add(this.head, this.neck);
    this.pup = { value: 0.6 }; this.gaze = { value: V(0, 0, 1) };
    const eye = std(0xffffff, 0.04, { envMapIntensity: 1.3 }, { key: 'eye', uniforms: { uPup: this.pup, uGaze: this.gaze }, pars: 'uniform float uPup;uniform vec3 uGaze;', body: `vec3 d=normalize(vO);vec3 g=normalize(uGaze);vec2 e=vec2(dot(d,normalize(cross(vec3(0.,1.,0.),g))),d.y-g.y*d.z);float r=length(e);if(d.z<0.)r=2.;
      float an=atan(e.y,e.x),fib=texture2D(uNoise,vec2(an*1.2,r*.5)).r;vec3 ir=mix(vec3(.95,.62,.07),vec3(.36,.68,.10),smoothstep(.25,.72,r+fib*.2))*(.55+.9*fib);ir*=1.-.85*smoothstep(.72,.88,r);
      float w=mix(.10,.56,uPup),pu=length(e/vec2(w,mix(.62,.60,uPup)));ir=mix(ir*.0+vec3(.006,.008,.01),ir,smoothstep(.93,1.06,pu));diffuseColor.rgb=ir;glow=ir*.16+vec3(1.)*(smoothstep(.17,.12,length(e-vec2(-.26,.34)))*.9+smoothstep(.09,.05,length(e-vec2(.24,-.30)))*.3);` });
    const lidM = this.lidM = std(0x4a2210, 0.85), eg = new THREE.SphereGeometry(EYER, 36, 24), lu = new THREE.SphereGeometry(EYER * 1.07, 28, 10, 0, PI * 2, 0, PI * 0.46), ld = new THREE.SphereGeometry(EYER * 1.06, 28, 10, 0, PI * 2, PI * 0.55, PI * 0.45); this.lids = [];
    for (const s of [1, -1]) { const g = new THREE.Group(); g.position.set(EYE[0] * s, EYE[1], EYE[2]); g.rotation.set(-0.10, 0.30 * s, 0.16 * s); const m = new THREE.Mesh(eg, eye), a = new THREE.Mesh(lu, lidM), b = new THREE.Mesh(ld, lidM); g.add(m, a, b); this.head.add(g); this.lids.push([a, b]); }
    const nose = new THREE.SphereGeometry(1, 20, 14), np = nose.attributes.position; for (let i = 0; i < np.count; i++) { const y = np.getY(i); np.setXYZ(i, np.getX(i) * (0.58 + 0.42 * smooth(-1, 0.5, y)) * 0.088, y * 0.060, np.getZ(i) * 0.05); } nose.computeVertexNormals(); const nm = new THREE.Mesh(nose, std(0xd9706a, 0.35)); nm.position.set(0, 2.845, 3.035); nm.rotation.x = -0.25; this.head.add(nm);
    const dark = std(0x2a0d08, 0.8), tube = (pts, r, m) => this.head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), 16, r, 6), m));
    tube([[0, 2.80, 3.055], [0, 2.72, 3.062]], 0.010, dark); for (const s of [1, -1]) tube([[0, 2.722, 3.06], [0.06 * s, 2.662, 3.048], [0.15 * s, 2.642, 2.99], [0.235 * s, 2.69, 2.88]], 0.010, dark);
    const wh = std(0xfff6e6, 0.5, { emissive: 0x30353f }); for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const y = 2.78 - i * 0.022, a = (i - 2.2) * 0.13; tube([[0.17 * s, y, 2.98 - i * 0.012], [0.52 * s, y - a * 0.35 + 0.05, 2.93 - i * 0.02], [(1.0 - i * 0.03) * s, y - a * 0.95 - 0.05, 2.66 - i * 0.03]], 0.0048, wh); if (i < 2) tube([[0.2 * s, 3.17, 2.76], [(0.3 + i * 0.09) * s, 3.42, 2.80], [(0.40 + i * 0.2) * s, 3.60 - i * 0.05, 2.70]], 0.0042, wh); }
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.052, 10, 48), std(0x0f8f86, 0.45)); col.scale.set(0.98, 1.02, 1.5); col.position.set(0, 2.34, 1.60); col.lookAt(col.position.clone().add(V(0, 0.52, 0.85))); this.neck.add(col);
    this.bell = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), std(0xf0b030, 0.22, { metalness: 0.95 })); this.bell.position.set(0, 1.84, 1.95); this.neck.add(this.bell);
  }

  // s: mode (run/air/crouch/sit), v - скорость, steer -1..1 (вправо +), boost 0..1, q - фаза прыжка, wiggle 0..1
  update(dt, s) {
    this.t += dt; const t = this.t, k = 1 - Math.exp(-dt * 11), W = this.w, v = s.v || 0; if (s.mode === 'run') this.ph = (this.ph + dt * cadence(v)) % 1;
    for (const n of ['run', 'air', 'crouch', 'sit', 'stand', 'sleep']) W[n] = lerp(W[n] || 0, s.mode === n ? 1 : 0, s.snap ? 1 : s.mode === 'air' || s.mode === 'run' ? 1 - Math.exp(-dt * 16) : k * 0.6);
    if (s.mode === 'air' && this.last !== 'air') this.side = this.rnd() < 0.5 ? 1 : -1; if (s.mode === 'run' && this.last === 'air') { this.ph = 0.42; this.squash = 1; } this.last = s.mode;
    this.steer = lerp(this.steer, s.steer || 0, 1 - Math.exp(-dt * 8)); this.look = lerp(this.look, s.look ?? Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1) * 1.2, dt * 3); this.stagger = Math.max(0, this.stagger - dt * 2.6); this.squash = Math.max(0, this.squash - dt * 4.5);
    const p = new Float64Array(SIZE), tot = Object.values(W).reduce((a, b) => a + b, 0), src = { run: () => gallop(this.ph, v, s.boost || 0), air: () => air(s.q || 0, this.side || 1), crouch: () => crouch(t, s.wiggle ?? 1), sit: () => sit(t, this.look), stand: () => stand(t), sleep: () => sleep(t) }; for (const n in W) if (W[n] > 0.002) { const a = src[n](), w = W[n] / tot; for (let i = 0; i < SIZE; i++) p[i] += a[i] * w; }
    const run = (W.run + W.air) / tot, st = this.steer * run; p[S.bend] -= st * 0.20; p[S.headY] -= st * 0.22; p[S.headR] -= st * 0.1; for (let i = 0; i < TAIL; i++) p[TY + i] -= st * 0.085 * i;
    if (this.stagger > 0) { const g = this.stagger; p[S.headR] += Math.sin(t * 34) * 0.25 * g; p[S.hipY] += Math.sin(t * 26) * 0.16 * g; p[S.earB] += g * 0.7; p[S.lid] = Math.max(p[S.lid], g * 0.7); }
    p[S.dh] -= Math.sin(this.squash * PI) * 0.22; if ((this.blink -= dt) < 0) this.blink = 1.6 + this.rnd() * 4; if (this.blink < 0.16 && W.sit + (W.stand || 0) > 0.5) p[S.lid] = Math.max(p[S.lid], Math.sin(this.blink / 0.16 * PI));
    if (s.lid) p[S.lid] = Math.max(p[S.lid], s.lid); this.pose = p; this.apply(p);
    this.gaze.value.set(clamp(this.look * 0.25 * (1 - run), -0.3, 0.3), 0.02, 1); const f = this.flow; f.lerp(V(st * 0.5, -0.12 + Math.sin(this.ph * 4 * PI) * 0.22 * run, -Math.min(0.9, v * 0.016)), k); this.uFlow.value.copy(f); this.bell.rotation.z = Math.sin(t * 20) * 0.4 * run;
  }
  setPose(p) { this.apply(p); }
}
export const poses = { gallop, air, crouch, sit, stand, sleep };
