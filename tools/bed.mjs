// Лежит ли кот на середине подушки, а не в ней и не на краю, откуда бы ни прибежал: берёт вершины кота и настоящую сетку лежанки в меню, на отсчёте и дома после финала. Заодно меряет, нет ли рывка при прыжке с трассы на ёлку.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p)), b = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
let fail = 0;
try {
  const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 }); p.on('pageerror', e => { console.log('СБОЙ', e.message); fail = 1; }); await p.goto(process.argv[2] || 'http://localhost:5178/'); await p.waitForFunction('window.tyg', { timeout: 60000 });
  const out = await p.evaluate(() => {
    const { THREE, course, scene, cat } = tyg; tyg.manual(); scene.updateMatrixWorld(true); const V = () => new THREE.Vector3(), f = { p: V(), t: V(), r: V(), u: V() }, res = [];
    const bed = () => { course.segs[0].frame(1.5, f); const o = f.p.clone(), tris = []; scene.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !m.geometry.index || !m.geometry.attributes.color) return; const P = m.geometry.attributes.position, I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) { const q = [0, 1, 2].map(k => V().fromBufferAttribute(P, I[i + k]).applyMatrix4(m.matrixWorld)); if (q.every(v => Math.hypot(v.x - o.x, v.z - o.z) < 4.2 && Math.abs(v.y - o.y) < 2.6)) tris.push(q); } }); return { o, u: f.u.clone(), r: f.r.clone(), tris }; };
    const measure = (name, B) => { cat.root.updateMatrixWorld(true); const m = cat.root.getObjectsByProperty('isSkinnedMesh', true)[0], P = m.geometry.attributes.position, ray = new THREE.Ray(), hit = V(), v = V(), deep = []; let low = 9, on = 0, n = 0; const lo = V().setScalar(9), hi = V().setScalar(-9);
      for (let i = 0; i < P.count; i += 7) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); lo.min(hit.copy(v).sub(B.o)); hi.max(hit.copy(v).sub(B.o)); ray.origin.copy(v).addScaledVector(B.u, 3); ray.direction.copy(B.u).negate(); let top = Infinity; for (const [a, c, d] of B.tris) if (ray.intersectTriangle(a, c, d, false, hit)) top = Math.min(top, hit.distanceTo(ray.origin)); if (top === Infinity) continue; const h = top - 3; n++; low = Math.min(low, h); if (h < 0) deep.push(-h); if (Math.abs(h) < 0.12) on++; }
      deep.sort((a, c) => a - c); const max = -low, p95 = deep[Math.floor(deep.length * 0.95)] || 0; res.push({ name, max: +max.toFixed(2), p95: +p95.toFixed(2), under: +(deep.filter(d => d > 0.12).length / n).toFixed(3), touch: on, lo: lo.toArray().map(q => +q.toFixed(2)), hi: hi.toArray().map(q => +q.toFixed(2)) }); };
    const A = bed(); tyg.tick(90); measure('меню', A); tyg.begin(); tyg.tick(90); measure('отсчёт', A);
    const g = course.segs.at(-1), wall = g.half - 0.95, w = V(); for (const [name, x, vx] of [['финиш по центру', 0, 0], ['финиш у левого борта', -wall, -9], ['финиш у правого борта', wall, 9], ['финиш чуть сбоку', 1.6, -5]]) {
      tyg.begin(); tyg.goto(g.index, g.length - 40); let jerk = 0, last = null; const D = []; const go = () => { tyg.update(1 / 60); w.copy(cat.root.position); if (last && tyg.homeT < 0) D.push(w.distanceTo(last)); last = w.clone(); };
      for (let i = 0; i < 600 && !tyg.run.over; i++) { tyg.run.x = x; tyg.run.vx = vx; go(); } for (let i = 0; i < 900 && tyg.homeT < 4.5; i++) go(); measure(name + ', спит дома', A); const r = res.at(-1); for (let i = 1; i < D.length - 1; i++) jerk = Math.max(jerk, Math.min(D[i] - D[i - 1], D[i] - D[i + 1])); r.skip = +jerk.toFixed(2);      // скачок: кадр, где кот сместился заметно дальше, чем в соседних
 r.off = +Math.hypot((r.lo[0] + r.hi[0]) / 2, (r.lo[2] + r.hi[2]) / 2).toFixed(2); }
    return res;
  });
  for (const r of out) { const ok = r.max <= 0.3 && r.under <= 0.02 && r.touch > 5 && !(r.off > 0.35) && !(r.skip > 0.6); if (!ok) fail = 1; console.log(ok ? 'ок   ' : 'СБОЙ ', r.name, JSON.stringify(r)); }
} finally { await b.close(); } process.exitCode = fail;
