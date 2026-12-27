// Время кадра по ступеням качества в разных зонах, 1920x1080: node tools/perf.mjs [--gpu=low]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const low = process.argv.includes('--gpu=low'), exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
const b = await puppeteer.launch({ executablePath: exe, headless: true, protocolTimeout: 120000, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', low ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 }); await p.goto('http://localhost:5178/'); await p.waitForFunction('window.tyg', { timeout: 90000 });
  console.log(await p.evaluate(() => { const g = tyg.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); tyg.manual(); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
  for (const tier of low ? [3, 4, 5] : [0, 1, 2]) { const out = []; for (const at of [-1.8, 4, 12, 27, 44, 60, 72, 98, 114, 'fall']) out.push(await p.evaluate(({ tier, at }) => {
    const T = tyg, g = T.renderer.getContext(), px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); T.setTier(tier); T.demo(); T.begin(); if (at === 'fall') { T.goto(T.course.segs.length - 1, T.course.segs.at(-1).length - 8); while (T.fin.t < 2.9) T.update(1 / 60); } else T.skip(at + 3.4); for (let i = 0; i < 6; i++) T.tick(1); sync(); const t = performance.now(), n = 16; for (let i = 0; i < n; i++) { T.tick(1); sync(); } const ms = (performance.now() - t) / n;
    const I = T.renderer.info; I.autoReset = false; I.reset(); T.tick(1); const r = I.render, s = { ms: ms.toFixed(1), calls: r.calls, tris: (r.triangles / 1e6).toFixed(2) }; I.autoReset = true; return s; }, { tier, at }));
    console.log(`ступень ${tier}:`, out.map((o, i) => `${['трасса проявляется', 'гостиная', 'у ёлки', 'кухня', 'улица', 'тоннель', 'сад', 'крыши', 'снова дома', 'падение ёлки'][i]} ${o.ms} мс (${o.calls} выз., ${o.tris} млн)`).join(' | ')); }
} finally { await b.close(); }
