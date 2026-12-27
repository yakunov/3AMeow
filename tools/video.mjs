// Запись прохождения без тормозов: игра идёт по шагам 1/60 с и ждёт, пока кадр нарисуется и сохранится. Звук считается отдельно тем же забегом.
// node tools/video.mjs [--w=2560] [--from=сек --to=сек] [--parts=2] [--out=video/имя.mp4]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const arg = (k, d) => { const q = process.argv.find(v => v.startsWith(`--${k}=`)); return q ? q.slice(k.length + 3) : d; };
const W = +arg('w', 2560), H = W * 9 / 16, FPS = 60, MENU = 3.5, TAIL = 9, PARTS = +arg('parts', 2), OUT = arg('out', 'video/3AMeow.mp4'), TMP = arg('tmp', 'video/tmp'), URL = arg('url', 'http://localhost:5178/');
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p)); fs.mkdirSync(TMP, { recursive: true });
const ff = (args, input) => { const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] }), done = new Promise((ok, no) => { p.on('error', no); p.on('close', c => c ? no(new Error('ffmpeg ' + c)) : ok()); }); done.catch(() => {}); p.stdin?.on('error', () => {}); return { p, done }; };

async function open(silent) {
  const b = await puppeteer.launch({ executablePath: exe, headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--force-color-profile=srgb'] });
  const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: W / 1920 }); let err = null; p.on('pageerror', e => { err = e; console.log('СБОЙ страницы:', e.message); });
  await p.evaluateOnNewDocument(() => { let r = 7; Math.random = () => (r = (r * 48271) % 2147483647) / 2147483647; });      // искры и пыль одинаковы в каждом прогоне
  await p.goto(URL); await p.waitForFunction('window.tyg && !document.getElementById("loading")', { timeout: 60000 });
  await p.evaluate(({ silent, MENU, FPS }) => {
    const T = tyg; T.manual(); if (silent) T.snd.start = () => {}; T.setTier(0); document.getElementById('oQ').textContent = 'Graphics: high'; T.update(1 / FPS, true); T.post.cut(); const A = new Map(); window.at = 0;
    // анимации надписей идут по времени игры, а не по часам компьютера
    const css = () => { for (const a of document.getAnimations()) { if (!A.has(a)) { a.pause(); A.set(a, 0); } const t = A.get(a) + 1000 / FPS, end = a.effect.getComputedTiming().endTime; A.set(a, t); if (t >= end) { a.finish(); A.delete(a); } else a.currentTime = t; } };
    window.advance = () => { if (at === Math.round(MENU * FPS)) { T.wake(); T.run.auto = true; } T.update(1 / FPS); if (silent) css(); return at++; };
  }, { silent, MENU, FPS });
  return { b, p, check: () => { if (err) throw err; } };
}

// звук: тот же забег внутри OfflineAudioContext, заодно узнаём длину ролика
async function sound() {
  const { b, p, check } = await open(false); try {
    const r = await p.evaluate(async ({ FPS, MENU, TAIL }) => {
      const rate = 48000, max = 200, ctx = new OfflineAudioContext(2, rate * max, rate), go = ctx.resume.bind(ctx); ctx.resume = () => Promise.resolve(); window.AudioContext = function () { return ctx; };
      tyg.snd.start(); tyg.snd.purr(true); let end = 0, over = 0, stop; const marks = [], all = new Promise(r => { stop = r; });
      for (let i = 0; i < max * FPS - 1; i++) ctx.suspend(i / FPS).then(() => { if (!end || i < end) { advance(); const z = tyg.mode === 'menu' ? -1 : tyg.run.zone; if (z !== marks.at(-1)?.z) marks.push({ z, t: +(i / FPS).toFixed(2) }); if (tyg.homeT > 3.7 && !over) { over = i; end = i + Math.round(TAIL * FPS); } } else if (i === end) stop(); go(); });
      const buf = await ctx.startRendering(); await all; const n = Math.round(end / FPS * rate), L = buf.getChannelData(0), R = buf.getChannelData(1), o = new Int16Array(n * 2); let peak = 0; for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
      window.pcm = new Uint8Array(o.buffer); return { end, marks, peak, time: tyg.run.time, eaten: tyg.run.eaten, hits: tyg.run.hits, bytes: pcm.length };
    }, { FPS, MENU, TAIL }); check();
    const f = fs.openSync(`${TMP}/a.pcm`, 'w'); for (let i = 0; i < r.bytes; i += 3e6) fs.writeSync(f, Buffer.from(await p.evaluate(i => { let s = ''; const q = pcm.subarray(i, i + 3e6); for (let k = 0; k < q.length; k += 32768) s += String.fromCharCode(...q.subarray(k, k + 32768)); return btoa(s); }, i), 'base64')); fs.closeSync(f); return r;
  } finally { await b.close(); }
}

async function part(k, from, to) {
  const { b, p, check } = await open(true), file = `${TMP}/v${k}.mkv`; try {
    const cdp = await p.createCDPSession(), warm = Math.min(from, 4); await p.evaluate(n => { while (at < n) advance(); }, from - warm); await p.evaluate(n => { for (let i = 0; i < n; i++) { advance(); tyg.tick(0); } }, warm);
    const e = ff(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${W}:${H}:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '8', '-g', '60', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', file], true);
    let t0 = Date.now(), said = t0; for (let i = from; i < to; i++) {
      await p.evaluate(() => { advance(); tyg.tick(0); }); const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 98, optimizeForSpeed: true }); check(); if (!e.p.stdin.write(Buffer.from(s.data, 'base64'))) await Promise.race([new Promise(r => e.p.stdin.once('drain', r)), e.done]);
      if (Date.now() - said > 60000) { said = Date.now(); console.log(`часть ${k}: ${i - from + 1}/${to - from}, ${((said - t0) / (i - from + 1)).toFixed(0)} мс на кадр`); }
    }
    e.p.stdin.end(); await e.done; console.log(`часть ${k} готова: ${to - from} кадров, ${((Date.now() - t0) / (to - from)).toFixed(0)} мс на кадр`);
  } finally { await b.close(); }
}

let t1 = Date.now(); const s = await sound(); console.log(JSON.stringify(s), ((Date.now() - t1) / 1000).toFixed(0) + ' с на звук'); const A = Math.round(+arg('from', 0) * FPS), B = Math.min(s.end, Math.round(+arg('to', 1e4) * FPS)), n = B - A;
await Promise.all(Array.from({ length: PARTS }, (_, k) => part(k, A + Math.round(n * k / PARTS), A + Math.round(n * (k + 1) / PARTS))));
fs.writeFileSync(`${TMP}/list.txt`, Array.from({ length: PARTS }, (_, k) => `file 'v${k}.mkv'`).join('\n')); const dur = n / FPS, whole = B === s.end;
await ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/list.txt`, '-ss', String(A / FPS), '-t', String(dur), '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${TMP}/a.pcm`, ...(whole ? ['-vf', `fade=t=out:st=${dur - 1}:d=1`, '-af', `afade=t=out:st=${dur - 1.5}:d=1.5`] : []), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', arg('crf', '17'), '-aq-mode', '3', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', OUT]).done;
console.log('готово', OUT, (fs.statSync(OUT).size / 1e6).toFixed(0) + ' МБ');
