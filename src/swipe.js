// Управление пальцем. Провёл и держишь: кот поворачивает, пока палец на экране. Короткий взмах: кот смещается вбок примерно на длину взмаха и бежит дальше прямо.
const DEAD = 5, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Swipe {
  constructor() { this.clear(); }
  clear() { this.id = null; this.steer = 0; this.coast = 0; this.from = this.x = 0; this.held = 0; }
  // width - ширина экрана: взмах отмеряется долей экрана, а не точками
  down(id, x, width) { this.id = id; this.w = width; this.full = clamp(width * 0.06, 30, 64); this.anchor = this.from = this.x = x; this.held = 0; this.moved = false; }
  move(id, x) {
    if (id !== this.id) return; const d = x - this.x; if (d && Math.sign(d) !== Math.sign(this.x - this.from) && Math.abs(this.x - this.from) > DEAD) { this.from = this.x; this.held = 0; } this.x = x;
    this.anchor = clamp(this.anchor, x - this.full, x + this.full);      // палец ушёл далеко - середина едет за ним, и обратный поворот срабатывает сразу
    const o = x - this.anchor; if (Math.abs(o) > DEAD) { this.moved = true; this.coast = 0; } if (this.moved) this.steer = Math.abs(o) > DEAD ? o / this.full : 0;
  }
  up(id) {
    if (id !== this.id) return; this.id = null; const d = this.x - this.from; if (!this.moved) return;
    this.coast = Math.abs(d) > DEAD * 2 ? Math.max(0, clamp(Math.abs(d) / this.w * 1.25, 0.09, 0.42) - this.held) : 0; this.steer = this.coast > 0 ? Math.sign(d) : 0;
  }
  tick(dt) { if (this.id !== null) this.held += dt; if (this.coast > 0 && (this.coast -= dt) <= 0) { this.coast = 0; this.steer = 0; } return this.steer; }
}
