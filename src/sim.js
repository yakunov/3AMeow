// Правила забега: кот бежит сам, игрок рулит. Борт - замедление, корм - ускорение, прыжки автоматические.
export const STEP = 1 / 120, CAT = 0.95;
const BASE = 37, BOOST = 15, SIDE = 13.5, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Run {
  constructor(course) {
    this.course = course; this.time = -3.4; this.count = 4; this.mode = 'run'; this.seg = 0; this.s = 1.5; this.x = 0; this.v = 0; this.vx = 0; this.steer = 0; this.boost = 0; this.slow = 0; this.hitT = 9; this.q = 0; this.dur = 1;
    this.x0 = 0; this.eaten = 0; this.hits = 0; this.knocked = 0; this.dist = 0; this.splits = []; this.events = []; this.over = false; this.auto = false; this.brake = 0; this.wall = 0;
    this.food = course.food.map(f => ({ ...f, on: true })); this.props = course.props.map(p => ({ ...p, on: true })); this.prev = { mode: 'run', seg: 0, s: 1.5, x: 0, q: 0 };
  }
  get zone() { return this.course.segs[this.mode === 'jump' && this.q > 0.5 ? this.seg + 1 : this.seg].zone; }
  emit(type, data) { this.events.push({ type, data }); }

  step(dt, input) {
    const g = this.course.segs[this.seg], inp = this.auto ? this.#pilot(g) : input || {}, P = this.prev;
    P.mode = this.mode; P.seg = this.seg; P.s = this.s; P.x = this.x; P.q = this.q;
    if (this.over) { this.v *= Math.exp(-dt * 4); return; }
    this.time += dt; this.hitT += dt; const c = Math.ceil(-this.time); if (this.count > 0 && c < this.count) { this.count = c; if (c <= 3) this.emit(c > 0 ? 'count' : 'go', c); }
    if (this.time < 0) return;
    this.boost = Math.max(0, this.boost - dt); this.slow = Math.max(0, this.slow - dt); this.brake = inp.brake ? 1 : 0;
    const max = (BASE + (this.boost > 0 ? BOOST * clamp(this.boost / 0.35, 0.4, 1) : 0)) * (this.slow > 0 ? 0.62 : 1) * (this.brake ? 0.6 : 1);
    this.v += clamp(max - this.v, -48 * dt, (this.boost > 0 ? 62 : 26) * dt); this.dist += this.v * dt;

    if (this.mode === 'jump') {
      this.q += dt / this.dur; this.x = this.x0 * (1 - clamp(this.q * 1.3, 0, 1)); this.steer += (0 - this.steer) * dt * 6; this.vx = 0;
      if (this.q >= 1) {
        const from = this.course.segs[this.seg].zone; this.mode = 'run'; this.seg++; this.s = 0; this.q = 0; this.x = 0; const now = this.course.segs[this.seg]; this.emit('land', now.sound);
        if (now.zone !== from) { this.splits.push(this.time); this.emit('zone', now.zone); }
      }
      return;
    }
    const steer = clamp(inp.steer || 0, -1, 1); this.steer += (steer - this.steer) * (1 - Math.exp(-dt * (steer ? 15 : 17)));
    const k = g.curve(this.s), lim = g.half - CAT;
    // в повороте несёт наружу; на скользком дольше ловишь траекторию
    this.vx += ((this.steer * SIDE - this.vx) * g.grip - k * this.v * this.v * 0.36) * dt;
    const ds = this.v * dt / Math.max(0.5, 1 - k * this.x); this.s += ds; this.x += this.vx * dt;
    if (Math.abs(this.x) > lim) {
      const sd = Math.sign(this.x), into = this.vx * sd; this.x = sd * lim; this.vx = -sd * Math.min(6, Math.max(2.2, into * 0.45)); this.wall = sd;
      if (this.hitT > 0.35) { this.hits++; this.hitT = 0; this.v *= 0.66; this.slow = 0.55; this.boost = 0; this.emit('wall', { side: sd, into }); } else this.slow = Math.max(this.slow, 0.2);
    }
    for (const f of this.food) if (f.on && f.seg === this.seg && Math.abs(f.s - this.s) < 1.7 && Math.abs(f.x - this.x) < 1.75) { f.on = false; this.eaten++; this.boost = Math.min(2.4, this.boost + 1.05); this.emit('food', f); }
    for (const p of this.props) if (p.on && p.seg === this.seg && Math.abs(p.s - this.s) < 1.6 && Math.abs(p.x - this.x) < 1.45) { p.on = false; this.knocked++; this.emit('knock', p); }
    if (this.s >= g.length) {
      if (this.seg === this.course.segs.length - 1) { this.over = true; this.s = g.length; this.splits.push(this.time); this.emit('finish', this.time); return; }
      this.mode = 'jump'; this.q = 0; this.x0 = this.x; this.dur = clamp(this.course.jumpLength(this.seg) / Math.max(34, this.v), 0.75, 1.3); this.emit('jump', this.dur);
    }
  }

  #pilot(g) {                                                        // автопилот для проверок: идёт за кормом, поворот держит заранее
    if (this.mode === 'jump') return {}; let tx = 0;
    const next = this.food.filter(f => f.on && f.seg === this.seg && f.s > this.s + 0.5).sort((a, b) => a.s - b.s)[0]; if (next && next.s - this.s < 34) tx = next.x;
    const k = g.curve(this.s + this.v * 0.1), hold = k * this.v * this.v * 0.36 / g.grip / SIDE; return { steer: clamp(hold + (tx - this.x) * 0.55 - this.vx * 0.05, -1, 1) };
  }
}
