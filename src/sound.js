// Основа звука: всё синтезируется на лету. Громкость, эхо, ветер, тон и шипение; голос кота и музыка - в audio.js.
export class Sound {
  constructor() { this.fxOn = true; this.musicOn = true; }
  // звук можно включить только по нажатию, но собрать всё лучше заранее: на телефоне это сотни миллисекунд
  start() { this.prepare(); if (!this.c) { this.c = this.ready; this.next = this.c.currentTime + 0.1; this.beat = 0; this.fx.gain.value = this.fxOn ? 1 : 0; this.mus.gain.value = this.musicOn ? 0.5 : 0; } this.c.resume(); }
  prepare() {
    if (this.ready) return; const c = this.ready = new (window.AudioContext || window.webkitAudioContext)(), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; lim.connect(c.destination);
    this.master = gain(0.8, lim); this.fx = gain(this.fxOn ? 1 : 0, this.master); this.mus = gain(this.musicOn ? 0.5 : 0, this.master);
    const len = c.sampleRate * 2, nb = this.noise = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // эхо
    const dl = c.createDelay(1); dl.delayTime.value = 0.375 * 60 / 57; const fb = gain(0.38, dl), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; dl.connect(lp); lp.connect(fb); this.echo = gain(0.4, dl); lp.connect(gain(0.7, this.mus));
    const loop = (type, f, q, to) => { const n = c.createBufferSource(); n.buffer = nb; n.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; n.connect(b); b.connect(to); n.start(); return b; };
    this.wind = gain(0, this.fx); this.windF = loop('bandpass', 700, 0.6, this.wind);
  }
  set(kind, on) { this[kind + 'On'] = on; if (this.c) this[kind === 'fx' ? 'fx' : 'mus'].gain.setTargetAtTime(on ? (kind === 'fx' ? 1 : 0.5) : 0, this.c.currentTime, 0.05); }
  tone(f, dur, { type = 'sine', to = f, v = 0.2, at = 0, out = this.fx, a = 0.005 } = {}) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, f, v, { type = 'bandpass', to = f, at = 0, out = this.fx, q = 1 } = {}) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(b); b.connect(g); g.connect(out); n.start(t, Math.random()); n.stop(t + dur);
  }
  play(e) {
    ({ count: () => this.tone(392, 0.22, { type: 'triangle', v: 0.35 }), go: () => { this.tone(784, 0.6, { type: 'triangle', v: 0.4 }); this.tone(1176, 0.5, { v: 0.15 }); },
      finish: () => [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.7, { at: i * 0.1, v: 0.22, type: 'triangle' })), ui: () => this.tone(520, 0.06, { v: 0.08, type: 'triangle' })  })[e]?.();
  }
}
