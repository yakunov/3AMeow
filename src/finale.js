// Финал: кот прыгает с трассы на ёлку, та качается, теряет равновесие и падает в комнату. Шары слетают, звезда отлетает. Время идёт от прыжка.
import * as THREE from 'three';
import { shader, clamp, lerp, smooth, seeded } from './mat.js';
import { ROOM, TREE } from './livingroom.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), REST = 1.47, LEAP = 0.62, SWAY = 1.0, GRAV = 130;
export const CUT = 0.24, SLOW = 0.16;      // на какой секунде прыжка сменить кадр и во сколько раз до этого замедлить время
export const BIG = 2.6;      // во сколько раз кот крупнее в этой сцене
const CLING = V(-9.8, 56, 6.5), OUT = V(-0.80, 0.12, 0.58).normalize(), SPOT = V(314, 0.25, 50);       // где кот вцепился (от основания ёлки) и куда потом спрыгнет
const VIEW = [[[331, 61, 27], [351, 58, -1], 48], [[302, 46, 126], [322, 34, -8], 57], [[301, 24, 112], [311, 13, 8], 44]];
const floorAt = (x, z) => (x > 196 && x < 328 && z > 66 && z < 150 ? 0.7 : 0.05);

export class Finale {
  constructor(room, scene) {
    this.fir = room.fir; this.tree = room.tree; this.lights = room.lights.map(l => [l, l.p.clone()]); this.rnd = seeded(77); this.on = false; this.t = 0; this.pos = V(); this.fwd = V(0, 0, 1); this.up = UP.clone(); this.eye = V(); this.look = V(); this.m = new THREE.Matrix4(); this.inv = new THREE.Matrix4();
    this.home = this.fir.ballParts.map(m => m.instanceMatrix.array.slice()); this.star0 = this.fir.star.position.clone();
    this.dark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shader('varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform float uK;void main(){gl_FragColor=vec4(0.,0.,0.,uK*pow(max(1.-dot(vU,vU),0.),.8));}', { uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.dark.renderOrder = 1; scene.add(this.dark); this.reset();
  }
  reset() {
    this.on = this.done = false; this.t = this.real = 0; this.a = 0; this.w = 0; this.hit = this.off = this.crash = this.creak = this.fall = this.down = 0; this.free = []; const { fir, tree } = this; tree.rotation.set(0, 0, 0); tree.position.set(TREE.x, 1, TREE.z); tree.updateMatrixWorld(true); fir.uFloor.value = -99; fir.uLit.value = 1; this.dark.visible = false;
    fir.ballParts.forEach((m, i) => { m.instanceMatrix.array.set(this.home[i]); m.instanceMatrix.needsUpdate = true; m.frustumCulled = true; }); this.state = fir.balls.map(() => 0); if (fir.star.parent !== fir.root) fir.root.add(fir.star); fir.star.position.copy(this.star0); fir.star.quaternion.identity(); this.star = null; for (const [l, p] of this.lights) l.p.copy(p);
  }
  start(p, f) { this.reset(); this.on = true; this.from = p.clone(); this.dir = f.clone(); this.cam = 0; this.pos.copy(p); this.fwd.copy(f); this.mode = 'air'; this.q = 0; }
  get side() { return this.t >= CUT; }                              // кадр уже сменился на вид сбоку
  // до смены кадра время растягивается: первые мгновения прыжка видно из-за спины кота
  pace(dt) { if (!this.on || this.side) return dt; this.real += dt; return Math.min(dt * lerp(1, SLOW, smooth(0, 0.18, this.real)), Math.max(CUT - this.t, 1e-4) + 1e-4); }
  // точка на ёлке в мире, с учётом наклона
  #at(v, o) { return o.copy(v).applyMatrix4(this.tree.matrixWorld); }
  #drop(i, kick) { const b = this.fir.balls[i], p = this.#at(b.p, V()), r = this.rnd; this.state[i] = 1; this.free.push({ i, r: b.r, p, q: new THREE.Quaternion().setFromAxisAngle(V(r(), r(), r()).normalize(), r() * 6), v: V(-(p.y - 1) * this.w * 0.35 + (r() - 0.6) * kick, (r() * 0.7 + 0.3) * kick, (p.z - TREE.z) * 0.5 + (r() - 0.45) * kick * 1.3) }); }

  update(dt, on) {                                                   // on(событие, место) - искры, звук, тряска
    if (!this.on) return; this.t += dt; const { t, tree, fir } = this, h = t - LEAP;
    if (h > 0 && !this.hit) { this.hit = 1; on('hit', this.pos); }
    // наклон: сначала отлетела от удара, вернулась и пошла дальше сама
    if (h > 0 && h < SWAY) { const s = Math.sin(h / SWAY * Math.PI); this.w = (-0.17 * s - this.a) / Math.max(dt, 1e-4); this.a = -0.17 * s; if (h > SWAY * 0.42 && !this.creak) { this.creak = 1; on('creak', this.pos); } }
    else if (h >= SWAY && !(this.crash && Math.abs(this.w) < 0.02 && this.a >= REST - 0.005)) { if (!this.fall) { this.fall = 1; this.w = 0.42; } const n = 4, d = dt / n; for (let i = 0; i < n; i++) { this.w += 2.7 * Math.sin(Math.max(this.a, 0.02)) * d; this.a += this.w * d; if (this.a > REST) { this.a = REST; if (!this.crash) { this.crash = t; on('crash', this.#at(V(0, 50, 0), V())); this.#burst(on); } this.w *= -0.16; if (Math.abs(this.w) < 0.05) this.w = 0; } } }
    const a = Math.max(this.a, 0); tree.rotation.z = this.a; tree.position.set(TREE.x - 3 * smooth(0.3, 1.3, a), 1 + 5 * smooth(0.3, 1.3, a), TREE.z); tree.updateMatrixWorld(true); fir.uFloor.value = a > 0.12 ? lerp(-46, 0.2, smooth(0.12, 1.1, a)) : -99;
    this.dark.visible = a > 0.3; this.dark.material.uniforms.uK.value = 0.62 * smooth(0.3, 1.4, a); this.dark.position.set(TREE.x - 46 * Math.sin(a), 0.75, TREE.z); this.dark.scale.set(30 + 32 * Math.sin(a), 1, 40); for (const [l, p] of this.lights) { l.p.copy(p); l.p.y -= (p.y - 24) * smooth(0.4, 1.4, a); l.p.x -= 26 * smooth(0.4, 1.4, a); }
    if (this.crash) { const c = t - this.crash; fir.uLit.value = c > 1.15 ? 1 : c < 0.12 ? 1.6 : Math.sin(c * 41) + Math.sin(c * 67) > 0.1 ? 0.9 : 0.12; }
    this.#cat(dt, h, on); this.#balls(dt, on); this.#view(h);
    if (this.crash && t > this.crash + 3.1) this.done = true;
  }
  #cat(dt, h, on) {
    const { pos, fwd, up } = this, o = V();
    if (h <= 0) { const q = clamp(this.t / LEAP), to = this.#at(CLING, V()), y = pos.clone(); pos.copy(this.from).lerp(to, q); pos.y += 4 * q * (1 - q) * 4.5; this.q = q * 0.62; if (this.t > dt) fwd.copy(pos).sub(y).normalize(); fwd.lerp(V(0.35, 0.93, -0.1), smooth(0.55, 1, q)).normalize(); up.copy(UP).lerp(OUT, smooth(0.45, 1, q)).normalize(); return; }
    if (!this.off && this.a > 0.34) { this.off = this.t; this.jump = pos.clone(); on('hop', pos); this.f0 = V(-0.42, 0, 0.9).normalize(); }
    if (!this.off) { const k = smooth(0.1, SWAY, h); o.copy(CLING).add(V(0.9 * k, 3.4 * k, 0)); this.#at(o, pos); fwd.set(0.22, 0.97, -0.08).applyQuaternion(this.tree.quaternion).normalize(); up.copy(OUT).applyQuaternion(this.tree.quaternion); this.mode = 'crouch'; return; }
    const D = 0.72, q = (this.t - this.off) / D; if (q < 1) { pos.copy(this.jump).lerp(SPOT, q); pos.z = lerp(this.jump.z, SPOT.z, 1 - (1 - q) ** 2); pos.y = lerp(this.jump.y, SPOT.y, q * q) + 4 * q * (1 - q) * 5; fwd.lerp(this.f0, 1 - Math.exp(-dt * 9)).normalize(); up.lerp(UP, 1 - Math.exp(-dt * 9)).normalize(); this.mode = 'air'; this.q = q; return; }
    if (!this.down) { this.down = 1; on('land', SPOT); } const s = this.t - this.off - D, y = lerp(Math.atan2(this.f0.x, this.f0.z), Math.PI + 0.85, smooth(0.15, 0.75, s)); pos.copy(SPOT); up.copy(UP); fwd.set(Math.sin(y), 0, Math.cos(y)); this.mode = s < 0.5 ? 'crouch' : 'sit';
  }
  #burst(on) {
    const n = this.fir.balls.length; let broke = 0; for (let i = 0; i < n; i++) { if (this.state[i]) continue; const w = this.#at(this.fir.balls[i].p, V()), r = this.rnd(); if (w.y < 7 && broke < 12 && r < 0.4) { broke++; this.state[i] = 2; on('shard', w, this.fir.balls[i].c); } else if (w.y < 16 || r < 0.42) this.#drop(i, 26); } this.#write();
    const s = this.fir.star, p = this.#at(s.position, V()); s.getWorldQuaternion(s.quaternion); this.tree.parent.add(s); s.position.copy(p); this.star = { p: s.position, v: V(-16, 30, 26), r: 1.7, spin: 1 };
  }
  #balls(dt, on) {
    if (this.a > 0.7 && !this.crash) this.fir.balls.forEach((b, i) => { if (!this.state[i] && this.#at(b.p, V()).y < b.r + 0.6) this.#drop(i, 14); });
    const all = this.star ? [...this.free, this.star] : this.free; if (!all.length) return; let live = false;
    for (const b of all) {
      if (b.still) continue; live = true; b.v.y -= GRAV * dt; b.p.addScaledVector(b.v, dt); const y = floorAt(b.p.x, b.p.z) + b.r;
      if (b.p.y < y) { b.p.y = y; if (b.v.y < -9) { if (b.v.y < -22) on('clink', b.p); b.v.y *= -0.42; } else b.v.y = 0; if (b.spin) b.v.multiplyScalar(0.72); }
      if (this.off && b.p.y < 14) { const dx = b.p.x - SPOT.x, dz = b.p.z - SPOT.z, d = Math.hypot(dx, dz) || 1, m = 6.5 + b.r; if (d < m) { b.p.x = SPOT.x + dx / d * m; b.p.z = SPOT.z + dz / d * m; const n = (b.v.x * dx + b.v.z * dz) / d; if (n < 0) { b.v.x -= 1.4 * n * dx / d; b.v.z -= 1.4 * n * dz / d; } } }      // от кота шары отскакивают
      const ground = b.p.y < y + 0.02; if (ground) { const k = Math.exp(-dt * (b.spin ? 3 : 0.55)); b.v.x *= k; b.v.z *= k; } if (b.p.x > ROOM.x1 - b.r - 2 || b.p.x < ROOM.x0 + b.r + 2) { b.v.x *= -0.5; b.p.x = clamp(b.p.x, ROOM.x0 + b.r + 2, ROOM.x1 - b.r - 2); } if (b.p.z < -52 || b.p.z > 160) { b.v.z *= -0.5; b.p.z = clamp(b.p.z, -52, 160); }
      const sp = Math.hypot(b.v.x, b.v.z); if (b.spin) { const s = this.fir.star; if (ground && sp < 5) s.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.6)), 1 - Math.exp(-dt * 10)); else s.rotateOnWorldAxis(V(0.6, 0.5, 0.62), dt * 9); } else if (sp > 0.05) b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(b.v.z / sp, 0, -b.v.x / sp), sp * dt / b.r)); if (ground && sp < 0.25 && b.v.y === 0 && !b.spin) b.still = true;
    }
    if (live) this.#write();
  }
  #write() {
    const { fir, inv, m } = this, S = V(); inv.copy(this.tree.matrixWorld).invert(); for (const p of fir.ballParts) { p.frustumCulled = false; this.state.forEach((s, i) => { if (s === 2) p.setMatrixAt(i, m.makeScale(0, 0, 0)); }); for (const b of this.free) p.setMatrixAt(b.i, m.compose(b.p, b.q, S.setScalar(b.r)).premultiply(inv)); p.instanceMatrix.needsUpdate = true; }
  }
  // сбоку: сначала крупно прыжок, потом вся ёлка, в конце ближе к коту и обломкам
  #view(h) {
    const k = smooth(0.55, 1.75, h), c = this.crash ? smooth(0.9, 3.0, this.t - this.crash) : 0, mix = (i, j) => lerp(lerp(VIEW[0][i][j], VIEW[1][i][j], k), VIEW[2][i][j], c); this.eye.set(mix(0, 0), mix(0, 1), mix(0, 2)); this.look.set(mix(1, 0), mix(1, 1), mix(1, 2)); this.fov = lerp(lerp(VIEW[0][2], VIEW[1][2], k), VIEW[2][2], c);
  }
  // сразу к концу: ёлка лежит, шары разлетелись
  settle() { for (let i = 0; i < 900 && !this.done; i++) this.update(1 / 60, () => {}); this.done = true; }
  // дождаться, пока шары остановятся, пока кот уже спит
  roll(dt) { if (this.on) this.#balls(dt, () => {}); this.fir.uLit.value = this.on ? 1 : this.fir.uLit.value; }
}
