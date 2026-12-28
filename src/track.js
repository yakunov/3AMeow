// Полотно трассы, борта, опоры, корм и мелочь, которую можно смахнуть.
import * as THREE from 'three';
import { THINGS, pencil } from './things.js';
import { Builder, M, kitMaterial } from './kit.js';
import { seeded, smooth } from './mat.js';

const PI = Math.PI, F = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() }), f = F(), mtx = new THREE.Matrix4();
const LOOK = {                                                       // ковёр и подсветка борта по зонам
  0: { carpet: 0x2f7f86, led: 0x6ff2e0 }, 1: { carpet: 0x7a5aa0, led: 0xffd27a }, 2: { carpet: 0x6d4a93, led: 0x8fd0ff }, 3: { carpet: 0x47805a, led: 0xffc24a }, 4: { carpet: 0x47805a, led: 0xbaff8a }, 5: { carpet: 0x3d5a94, led: 0xffb27a }, 6: { led: 0xffc45a },
};
const GROUND = [0, 0, -34, null, -36, null, 0];

// протянуть профиль [[x,y]...] вдоль отрезка; фактура идёт по длине
function sweep(b, g, prof, s0 = 0, s1 = g.length, step = 1.6, wob) {
  const n = Math.max(2, Math.round((s1 - s0) / step)), P = [], N = [], I = [], Lc = [], k = prof.length;
  for (let e = 0; e < k - 1; e++) { const [ax, ay] = prof[e], [bx, by] = prof[e + 1], l = Math.hypot(bx - ax, by - ay) || 1, fx = -(by - ay) / l, fy = (bx - ax) / l, o = P.length / 3, C = prof.c;
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; g.frame(s, f); for (const [x, y] of [prof[e], prof[e + 1]]) { const nx = C ? (x - C[0]) / C[2] : fx, ny = C ? (y - C[1]) / C[2] : fy, w = wob ? wob(s, x) : 0; P.push(f.p.x + f.r.x * x + f.u.x * (y + w), f.p.y + f.r.y * x + f.u.y * (y + w), f.p.z + f.r.z * x + f.u.z * (y + w)); N.push(f.r.x * nx + f.u.x * ny, f.r.y * nx + f.u.y * ny, f.r.z * nx + f.u.z * ny); Lc.push(x, y, s); } }
    for (let i = 0; i < n; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const from = b.l.length; b.raw(P, N, I); for (let i = 0; i < Lc.length; i++) b.l[from + i] = Lc[i];
}
const ringProf = (cx, cy, r, n = 10) => { const a = Array.from({ length: n + 1 }, (_, i) => [cx - Math.cos(i / n * PI * 2) * r, cy + Math.sin(i / n * PI * 2) * r]); a.c = [cx, cy, r]; return a; };
const boxProf = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]];
function on(b, g, s, x, y, fn, turn = 0) { g.frame(s, f); mtx.makeBasis(f.r.clone().negate(), f.u, f.t).setPosition(f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y)); const T = b.T.clone(); b.T.multiply(mtx); if (turn) b.at(0, 0, 0, turn, fn); else fn(b); b.T = T; }

export const FOOD = [                                                 // корм: рыбка, косточка, колечко, сердечко
  b => b.slab([[-0.95, 0], [-0.5, 0.42], [0.1, 0.5], [0.55, 0.16], [1.0, 0.5], [0.88, 0], [1.0, -0.5], [0.55, -0.16], [0.1, -0.5], [-0.5, -0.42]], 0.42, 0.12),
  b => { for (const [x, y] of [[-0.62, 0.24], [-0.62, -0.24], [0.62, 0.24], [0.62, -0.24]]) b.ball(x, y, 0, 0.33, 1, 1, 0.75, 14); b.box(0, -0.2, 0, 1.2, 0.4, 0.4, 0.12); },
  b => b.geo(new THREE.TorusGeometry(0.58, 0.25, 12, 28)),
  b => b.slab(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * PI * 2; return [Math.sin(a) ** 3 * 0.85, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 * 0.8]; }), 0.42, 0.12),
];

const len3 = g => g.length - 4;
export function buildTrack(course, mat, scene) {
  const zones = Array.from({ length: 7 }, (_, z) => new Builder(400 + z)), rnd = seeded(31);
  // под отрезком проходит другой отрезок или прыжок - опора тут не встанет
  const low = course.segs.flatMap(g => g.p.filter((_, i) => i % 3 === 0).map(p => [p, g.index])), jp = new THREE.Vector3(); for (let i = 0; i < course.segs.length - 1; i++) for (let q = 0.1; q < 1; q += 0.1) low.push([course.jump(i, q, jp).clone(), i + 0.5]);
  const blocked = (x, z, y, g) => low.some(([p, i]) => i !== g.index && p.y < y - 2 && Math.hypot(p.x - x, p.z - z) < 14);
  for (const g of course.segs) {
    const b = zones[g.zone], L = LOOK[g.zone], h = g.half, k = g.kind, len = g.length; b.cur = g;
    const led = (y = 0.07, x = h - 0.14) => { b.use(M.glow, L.led, 1, 1.5); for (const s of [1, -1]) sweep(b, g, s > 0 ? [[x - 0.09, y], [x + 0.09, y]] : [[-x - 0.09, y], [-x + 0.09, y]]); };
    const posts = (step, fn, y = 0) => { for (let s = 1; s < len; s += step) for (const e of [1, -1]) on(b, g, s, e * (h + 0.3), y, q => fn(q, e, s)); };
    if (k === 'carpet') {
      b.use(M.wood, 0xb98554, 0.5, 1); sweep(b, g, boxProf(-h - 0.7, h + 0.7, -1.1, -0.1)); b.use(M.cloth, L.carpet, 0.95, 0.55); sweep(b, g, [[-h, 0], [-h * 0.5, 0], [0, 0], [h * 0.5, 0], [h, 0]]); b.use(M.rope, 0xd9bf8e, 0.9, 1.6); for (const e of [1, -1]) sweep(b, g, ringProf(e * (h + 0.3), 1.05, 0.36));
      b.use(M.wood, 0x8f6236); posts(7, q => q.cyl(0, -0.4, 0, 0.3, 0.24, 1.5, 10)); led();
    } else if (k === 'shelf') {
      b.use(M.wood, 0xa8743f, 0.42, 1); sweep(b, g, boxProf(-h - 0.6, h + 0.6, -1.3, 0)); b.use(M.wood, 0x6f4522, 0.45, 1.3); for (const e of [1, -1]) sweep(b, g, boxProf(e * (h + 0.3) - 0.3, e * (h + 0.3) + 0.3, 0, 0.95)); led();
    } else if (k === 'table') {
      b.use(M.cloth, 0xe6dcc6, 0.95, 0.8); sweep(b, g, [[-h, 0], [-h * 0.5, 0], [h * 0.5, 0], [h, 0]]); b.use(M.cloth, 0xb23a35, 0.95, 0.8); for (const x of [-3.5, 3.05]) sweep(b, g, [[x, 0.03], [x + 0.45, 0.03]]);
      const C = [0xf0b429, 0xd6453a, 0x2f8fbf, 0x3f9a5a, 0xe67e2e]; for (let s = 4.6, i = 0; s < len - 4; s += 8.9, i++) for (const e of [1, -1]) on(b, g, s, e * (h + 0.3), 0, q => q.at(0, 0, 0, 0, [1.25, 1.25, 1], r => pencil(r, 7.3, C[(i + (e > 0 ? 2 : 0)) % 5]))); led(0.08);
    } else if (k === 'counter') {
      const sill = g.sill; b.use(sill ? M.gloss : M.plain, sill ? 0xe8e6df : 0x3f7f98, sill ? 0.3 : 0.55, 1); sweep(b, g, sill ? boxProf(-h - 0.8, h + 0.8, -1.4, 0) : [[-h, 0.02], [-h * 0.5, 0.02], [h * 0.5, 0.02], [h, 0.02]]);
      if (!sill) { b.use(M.plain, 0xf2efe6, 0.5); for (const x of [-3.6, 3.3]) sweep(b, g, [[x, 0.05], [x + 0.3, 0.05]]); }
      for (let s = 3.6, i = 0; s < len - 3; s += 7.1, i++) for (const e of [1, -1]) on(b, g, s, e * (h + 0.3), 0, q => { q.use(M.wood, i % 2 ? 0xd2a566 : 0xb98148, 0.5, 2); q.box(0, 0, 0, 0.72, 0.8, 6.7, 0.3); q.use(M.plain, i % 2 ? 0xc23b33 : 0x2b5f8a, 0.4); q.box(0, 0, -2.6, 0.75, 0.83, 1.1, 0.3); }); led(0.09);
    } else if (k === 'planks') {
      for (let s = 0.9; s < len; s += 2.05) { const c = 0.82 + rnd() * 0.3; on(b, g, s, (rnd() - 0.5) * 0.3, -0.7 + rnd() * 0.06, q => { q.use(M.wood, new THREE.Color(0xa9814f).multiplyScalar(c), 0.7, 0.9); q.at(0, 0, 0, [0, PI / 2 + (rnd() - 0.5) * 0.03, 0], r => r.box(0, 0, 0, 1.86, 0.66, h * 2 + 0.9, 0.1)); }); }
      b.use(M.wood, 0x5f4527); for (const x of [-3.3, 3.3]) sweep(b, g, boxProf(x - 0.45, x + 0.45, -1.9, -0.72)); b.use(M.rope, 0xe0c48e, 0.9, 1.6); for (const e of [1, -1]) sweep(b, g, ringProf(e * (h + 0.3), 1.15, 0.26), 0, len, 1.6, s => -Math.sin((s % 8) / 8 * PI) * 0.22);
      b.use(M.wood, 0x6b4c2a); posts(8, q => { q.box(0, -1.2, 0, 0.7, 2.9, 0.7, 0.15); }); led(0.06);
    } else if (k === 'brick') {
      b.use(M.brick, 0x9c4a36); sweep(b, g, boxProf(-h + 0.4, h - 0.4, -26, -1.0));
      for (let s = 2.4; s < len; s += 5) on(b, g, s, 0, -1.1, q => { q.use(M.ground, new THREE.Color(0x9a948a).multiplyScalar(0.85 + rnd() * 0.25), 0.9, 0.6); q.box(0, 0, 0, h * 2 + 1.4, 1.1, 4.85, 0.22); }); b.use(M.ground, 0x7c766c, 0.9, 0.5); for (const e of [1, -1]) sweep(b, g, boxProf(e * (h + 0.35) - 0.35, e * (h + 0.35) + 0.35, 0, 0.85)); led();
    } else if (k === 'roof') {
      b.use(M.metal, 0x54657c, 0.5); sweep(b, g, boxProf(-h - 0.6, h + 0.6, -0.8, 0)); b.use(M.cloth, 0x2c3a4c, 0.98, 0.7); sweep(b, g, [[-h + 0.6, 0.04], [0, 0.04], [h - 0.6, 0.04]]); b.use(M.metal, 0xb06a3c, 0.38); for (const e of [1, -1]) sweep(b, g, ringProf(e * (h + 0.3), 0.9, 0.34)); posts(9, q => q.cyl(0, -8, 0, 0.3, 0.3, 8.9, 8)); led(0.09);
    } else if (k === 'grate') {
      b.use(M.metal, 0x59636c, 0.55); for (const x of [-h + 0.2, -h / 2, 0, h / 2, h - 0.2]) sweep(b, g, boxProf(x - 0.22, x + 0.22, -0.7, -0.02)); b.use(M.plain, 0x4a545c, 0.7); sweep(b, g, [[-h, -0.32], [0, -0.32], [h, -0.32]], 0, len); b.use(M.metal, 0x8a949c, 0.45); for (let s = 0.7; s < len; s += 1.5) on(b, g, s, 0, -0.34, q => q.box(0, 0, 0, h * 2, 0.34, 0.34, 0.06));
      for (const e of [1, -1]) { b.use(M.plain, 0xe8b21c, 0.45); sweep(b, g, ringProf(e * (h + 0.3), 0.95, 0.36)); b.use(M.metal, 0x59636c, 0.55); sweep(b, g, boxProf(e * (h + 0.3) - 0.2, e * (h + 0.3) + 0.2, -1.2, 0.2)); } b.use(M.plain, 0x1a1c20, 0.6); for (let s = 3; s < len; s += 6) for (const e of [1, -1]) on(b, g, s, e * (h + 0.3), 0.95, q => q.at(0, 0, 0, [PI / 2, 0, 0], w => w.cyl(0, -1.1, 0, 0.385, 0.385, 2.2, 10, 0))); led(0.06);
    } else {
      // последние отрезки сложены из подарков: цветная бумага, ленты поперёк, борта - карамельные трости
      const P = [[0xa81824, 3], [0x1a6448, 2], [0xe9dcc0, 1], [0x23507a, 3], [0x7a1f50, 2]], n = Math.max(1, Math.round(len / 19)), w = len / n; for (let i = 0; i < n; i++) { const [c, q] = P[i % 5]; b.use(M.gift, c, 0.5, q); sweep(b, g, [[-h - 0.7, -5.4], [-h - 0.7, 0], [-h / 2, 0], [h / 2, 0], [h + 0.7, 0], [h + 0.7, -5.4], [-h - 0.7, -5.4]], i * w, (i + 1) * w); b.use(M.gloss, i % 2 ? 0xf0c050 : 0xd8282c, 0.32); sweep(b, g, boxProf(-h - 0.8, h + 0.8, -5.5, 0.05), (i + 0.5) * w - 0.9, (i + 0.5) * w + 0.9, 0.9); }
      b.use(M.gift, P[0][0], 0.5, P[0][1]); for (const s of [0.05, len - 0.05]) on(b, g, s, 0, -5.4, q => q.box(0, 0, 0, h * 2 + 1.4, 5.38, 0.1, 0)); b.use(M.candy, 0xffffff, 0.22, 2); for (const e of [1, -1]) sweep(b, g, ringProf(e * (h + 0.3), 1.05, 0.44, 12)); b.use(M.metal, 0xe8b45a, 0.3); posts(6.5, q => q.cyl(0, -0.1, 0, 0.26, 0.22, 0.9, 10)); led();
    }
    for (let s = 7, i = 0; s < len - 5; s += 4.2, i++) on(b, g, s, i % 2 ? 0.8 : -0.8, k === 'planks' || k === 'grate' ? 0.02 : 0.07, q => { q.use(M.plain, k === 'table' ? 0xa8835c : k === 'gift' ? 0xfff8ea : 0xfff1d8, 0.8); q.at(0, 0, 0, 0, [1, 0.03, 1], r => { r.at(0, 0, 0, 0, [1.15, 1, 0.9], w => w.cyl(0, 0, 0, 0.42, 0.40, 0.4, 24)); for (const [x, z] of [[-0.48, 0.42], [-0.17, 0.66], [0.17, 0.66], [0.48, 0.42]]) r.at(x, 0, z, 0, [1, 1, 1.25], w => w.cyl(0, 0, 0, 0.17, 0.16, 0.4, 14)); }); });   // отпечатки лап показывают путь
    for (let s = 6; s < len - 4; s += 6.5) { const c = g.curve(s); if (Math.abs(c) < 0.017) continue; const e = -Math.sign(c); on(b, g, s, e * (h + 0.7), 1.5, q => { q.use(M.metal, 0x3a4048, 0.5); q.cyl(0, -1.2, 0, 0.1, 0.1, 1.4, 6); q.use(M.glow, L.led, 1, 1.1); q.at(0, 0.75, 0, e * 0.5 - PI / 2, r => r.slab([[-0.5, 0.62], [0.05, 0.62], [0.6, 0], [0.05, -0.62], [-0.5, -0.62], [0.05, 0]], 0.2, 0.05)); }); }   // стрелки на внешней стороне виража: остриё по ходу бега и чуть внутрь поворота, плоскость доворачивается к коту
    const G0 = g.tree ? null : GROUND[g.zone]; if (G0 !== null && (k === 'carpet' || k === 'planks' || k === 'gift')) for (let s = 8; s < len; s += 27) { g.frame(s, f); const y = f.p.y - 1.4, x = f.p.x, z = f.p.z; if (y - G0 < 3 || blocked(x, z, y, g)) continue; if (k === 'gift') { b.use(M.candy, 0xffffff, 0.22, 1); b.at(x, G0, z, 0, 3, q => q.cyl(0, 0, 0, 0.55, 0.55, (y - 4 - G0) / 3, 20)); continue; } b.use(M.wood, 0x8a5f36); b.box(x, G0, z, 11, 1.1, 11, 0.4); if (k === 'carpet') { b.use(M.rope, 0xd2b581, 0.95, 1.1); b.cyl(x, G0 + 1.1, z, 1.7, 1.7, y - G0 - 1.1, 18, 0.1); } else { b.use(M.wood, 0x7a5732); for (const q of [-3.2, 3.2]) b.box(x + f.r.x * q, G0, z + f.r.z * q, 1.5, y - G0, 1.5, 0.2); } }
  }
  for (const g of course.segs) if (g.zone === 3) for (let s = 10; s < len3(g); s += 26) { g.frame(s, f); const y = f.p.y, b = zones[3]; b.use(M.metal, 0x4c4a44, 0.6); for (const q of [-4.4, 4.4]) b.box(f.p.x + f.r.x * q, y - 19, f.p.z + f.r.z * q, 1.1, 18, 1.1, 0.15); b.at(f.p.x, y - 1.9, f.p.z, Math.atan2(f.t.x, f.t.z), q => q.box(0, 0, 0, 11.4, 0.9, 1.1, 0.15)); }
  // в комнате трасса только чудится коту: проступает волной от uMag.xyz радиуса uMag.w, в конце так же тает (uMagS = -1). Полный эффект с осколками (magic) - только до первого
  // поворота, NEAR от лежанки; дальше лёгкий (veil): трасса проступает на месте со светящейся кромкой, а куски, куда волна не дошла, не рисуются вовсе
  const uMag = { value: new THREE.Vector4() }, uMagS = { value: 1 }, magic = kitMaterial({ key: 'magic', uniforms: { uMag, uMagS }, vpars: 'uniform vec4 uMag;uniform float uMagS;varying float vK;', vert: 'vK=smoothstep(0.,34.,(uMag.w-distance(position,uMag.xyz))*uMagS);transformed+=vec3(sin(position.z*.7),1.1+sin(position.x*.9),cos(position.y*.8+position.x*.3))*pow(1.-vK,2.)*8.;',
    pars: 'varying float vK;', body: 'float mn=hash2(floor(vL.xz*2.6)+floor(vL.y*2.6)*7.3+floor(vW.xz*.7));if(vK<.015||mn>vK*1.2)discard;glow+=mix(vec3(.25,1.,.85),vec3(1.,.66,.20),step(.5,mn))*pow(1.-vK,1.4)*2.6;' }); let phase = '', centre = new THREE.Vector3(); const NEAR = 72, home = course.segs[0].frame(0, f).p.clone(), close = (x, z) => Math.hypot(x - home.x, z - home.z) < NEAR;
  const WAVE = 50, veil = kitMaterial({ key: 'veil', uniforms: { uMag }, vpars: 'uniform vec4 uMag;varying float vK;', vert: `vK=clamp((uMag.w-distance(position,uMag.xyz))/${WAVE}.,0.,1.);`, pars: 'varying float vK;', body: 'if(vK<.02||hash2(floor(vL.xz*.9))>vK*1.3)discard;glow+=vec3(.25,1.,.85)*(1.-vK)*(1.-vK)*2.4;' });
  const formed = p => (phase === 'off' ? 0 : phase === 'on' ? 1 : smooth(0, 34, (uMag.value.w - p.distanceTo(centre)) * uMagS.value));
  const group = new THREE.Group(), meshes = zones.map((b, i) => { const m = b.chunks(mat, {}, 72, i ? null : close); group.add(m); return m; }); scene.add(group);

  // корм
  const forms = FOOD.map((fn, i) => { const b = new Builder(); b.use(M.plain, [0xe08a3c, 0xc9702c, 0xb8482e, 0xe0a04a][i], 0.55); fn(b); return b.build(mat); }), foodMat = mat.clone(); foodMat.onBeforeCompile = mat.onBeforeCompile; foodMat.customProgramCacheKey = mat.customProgramCacheKey; foodMat.emissive = new THREE.Color(0xff8a30); foodMat.emissiveIntensity = 0.42;
  const list = course.food.map(q => { g0(q); return { ...q, zone: course.segs[q.seg].zone, base: f.p.clone().addScaledVector(f.r, q.x).addScaledVector(f.u, 1.35) }; }); function g0(q) { course.segs[q.seg].frame(q.s, f); }
  const inst = forms.map((m, i) => { const n = list.filter(q => q.form === i).length, im = new THREE.InstancedMesh(m.geometry, foodMat, n); im.frustumCulled = false; im.castShadow = true; group.add(im); return im; }), cnt = [0, 0, 0, 0]; list.forEach(q => { q.i = cnt[q.form]++; q.sc = 1; });
  // мелочь у бортов
  const geo = {}; const items = course.props.map((q, i) => { if (!geo[q.type]) { const b = new Builder(i + 3); THINGS[q.type](b); geo[q.type] = b.build(mat).geometry; } const m = new THREE.Mesh(geo[q.type], mat); m.castShadow = m.receiveShadow = true; course.segs[q.seg].frame(q.s, f); m.home = f.p.clone().addScaledVector(f.r, q.x).addScaledVector(f.u, 0.03); m.position.copy(m.home); m.rotation.y = i * 2.1; const sc = q.type === 'book' ? 0.5 : 0.78; m.full = sc; m.scale.setScalar(sc); m.vel = new THREE.Vector3(); m.spin = new THREE.Vector3(); m.zone = course.segs[q.seg].zone; group.add(m); return m; });
  const d = new THREE.Object3D();
  return {
    group, list, items, magic, veil,
    // phase: off - трассы нет, in - появляется, on - стоит, out - тает. В комнате одна из двух: утренняя (зона 0) или праздничная (зона 6)
    show(zones, z, ph, c, r) { this.live = q => ph !== 'off' && (q === 0 ? z < 3 : q === 6 ? z > 3 : true); if (c) { centre.copy(c); uMag.value.set(c.x, c.y, c.z, r); } uMagS.value = ph === 'out' ? -1 : 1; if (ph !== phase) { phase = ph; for (const i of [0, 6]) meshes[i].traverse(o => { if (o.isMesh) { o.material = ph === 'on' ? mat : magic; o.castShadow = ph === 'on'; } }); } meshes[0].children.forEach(o => { const s = o.geometry.boundingSphere, d = ph === 'in' ? s.center.distanceTo(centre) : 0; o.visible = ph !== 'in' || r > d - s.radius; if (ph === 'in') o.material = r - WAVE > d + s.radius ? mat : o.own ? magic : veil; }); meshes.forEach((m, i) => { m.visible = this.live(i) && zones.includes(i % 6 ? i : 0); }); },
    reset() { for (const m of items) { m.fly = 0; m.position.copy(m.home); m.rotation.set(0, m.rotation.y, 0); m.visible = true; } list.forEach(q => { q.sc = 1; }); },
    knock(i, dir, v) { const m = items[i], a = rnd; m.fly = 0.001; m.vel.copy(dir).multiplyScalar(v * 0.75).add(new THREE.Vector3((a() - 0.5) * 8, 11 + a() * 6, (a() - 0.5) * 8)); m.spin.set(a() * 12 - 6, a() * 8 - 4, a() * 12 - 6); },
    update(dt, t, run, pos) {
      for (const q of list) { const on2 = run.food[list.indexOf(q)].on, room = q.zone % 6 === 0, near = this.live(q.zone) && q.base.distanceToSquared(pos) < 190 * 190, k = room ? formed(q.base) : 1; q.sc = on2 ? 1 : Math.max(0, q.sc - dt * 7); d.position.copy(q.base); d.position.y += Math.sin(t * 2.6 + q.s) * 0.18 + (1 - q.sc) * 1.5; d.rotation.set(0, t * 1.9 + q.s, 0.12); d.scale.setScalar(near ? q.sc * 1.12 * k : 0); d.updateMatrix(); inst[q.form].setMatrixAt(q.i, d.matrix); } inst.forEach(m => { m.instanceMatrix.needsUpdate = true; });
      for (const m of items) { if (m.fly) { m.fly += dt; m.vel.y -= 42 * dt; m.position.addScaledVector(m.vel, dt); m.rotation.x += m.spin.x * dt; m.rotation.y += m.spin.y * dt; m.rotation.z += m.spin.z * dt; if (m.fly > 3) m.visible = false; } else { const k = m.zone % 6 === 0 ? formed(m.position) : 1; m.visible = k > 0.01 && this.live(m.zone) && m.position.distanceToSquared(pos) < 170 * 170; m.scale.setScalar(m.full * k); } }
    },
  };
}
