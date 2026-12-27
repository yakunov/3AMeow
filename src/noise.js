// Бесшовная текстура шума: крупный и мелкий рельеф, ячейки. Из неё берут неровности все материалы.
import * as THREE from 'three';

export function makeNoise(n = 256) {
  let r = 1234567; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const lattice = new Map();
  const value = (x, y, p, seed) => {
    const id = seed * 100 + p;
    if (!lattice.has(id)) lattice.set(id, Float32Array.from({ length: p * p }, rnd));
    const L = lattice.get(id), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a, b) => L[(((b % p) + p) % p) * p + (((a % p) + p) % p)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  const fbm = (x, y, p, oct, seed, f) => { let s = 0, a = 0.5, w = 0; for (let o = 0; o < oct; o++) { const v = value(x * p, y * p, p, seed + o); s += a * (f ? f(v) : v); w += a; a *= 0.55; p *= 2; } return s / w; };
  const cells = 9, pts = Array.from({ length: cells * cells }, () => [rnd(), rnd()]);
  const out = new Uint8Array(n * n * 4), ch = [new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, q = j * n + i;
    ch[0][q] = fbm(x, y, 4, 5, 1); ch[1][q] = fbm(x, y, 8, 5, 20); ch[2][q] = fbm(x, y, 6, 5, 40, v => 1 - Math.abs(v * 2 - 1));
    let d1 = 9, d2 = 9; const cx = Math.floor(x * cells), cy = Math.floor(y * cells);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = pts[((cy + b + cells) % cells) * cells + (cx + a + cells) % cells], d = Math.hypot(cx + a + p[0] - x * cells, cy + b + p[1] - y * cells);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    out[q * 4 + 3] = Math.min(255, (d2 - d1) * 255);
  }
  ch.forEach((c, k) => { let lo = 9, hi = -9; for (const v of c) { lo = Math.min(lo, v); hi = Math.max(hi, v); } c.forEach((v, i) => { out[i * 4 + k] = (v - lo) / (hi - lo) * 255; }); });
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
