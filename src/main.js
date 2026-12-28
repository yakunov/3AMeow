import '@fontsource-variable/unbounded/wght.css';
import '@fontsource-variable/onest/wght.css';
import './style.css';
import * as THREE from 'three';
import { Course, ZONES } from './course.js';
import { Run, STEP } from './sim.js';
import { G, makeNoise, clamp, lerp, smooth, shader } from './mat.js';
import { MOON } from './kit.js';
import { Cat } from './cat.js';
import { buildWorld } from './world.js';
import { buildTrack } from './track.js';
import { BED } from './things.js';
import { Post } from './post.js';
import { Finale, BIG, CUT } from './finale.js';
import { uPix, bakeSprigs } from './tree.js';
import { TREE } from './livingroom.js';
import { CatSound } from './audio.js';
import { Swipe } from './swipe.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let touch = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tygydyk.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tygydyk.' + k, JSON.stringify(v)); } catch { /* приватный режим */ } } };
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, breathe = text => { $('loadText').textContent = text; return new Promise(r => setTimeout(r, 0)); };

// ---- сцена ---------------------------------------------------------------------------------
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('loadText').textContent = 'This game needs a browser with WebGL 2'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; await Promise.all(['900 40px "Unbounded Variable"', '600 16px "Onest Variable"'].map(f => document.fonts.load(f, 'Zoomies 08').catch(() => {})));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.25, 5200), course = new Course(); G.uNoise.value = makeNoise();
await breathe('Decorating the tree'); const world = buildWorld(scene, course);
await breathe('Spilling the kibble'); const track = buildTrack(course, world.mat, scene), fin = new Finale(world.room, scene);
await breathe('Brushing the cat'); const cat = new Cat(); scene.add(cat.root);
{ // отражения: ночное небо, тёплые окна и лампы
  const env = new THREE.Scene(), sky = world.sky.clone(); env.add(sky); const box = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  box(9, 5, 3, 3, 2, 0xffb060, 9); box(4, 7, -8, 2, 2, 0xffc890, 8); box(-3, 8, 7, 3, 1.4, 0xffa050, 6); box(10, 0.5, -4, 4, 1.4, 0xff9040, 3); box(-9, 6, -5, 2.4, 3.4, 0xa8c4ff, 9); box(0, -9, 0, 26, 26, 0x2a2430, 0.5); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.02, 0.1, 5000).texture;
}
const moon = new THREE.DirectionalLight(0xa9c0ff, 2.6); moon.castShadow = true; scene.add(moon, moon.target); { const c = moon.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 1; c.far = 640; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0009; moon.shadow.normalBias = 0.10; moon.shadow.radius = 1.8; }
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi); const key = new THREE.PointLight(0xffd9b0, 0, 26, 1.2); scene.add(key);   // key - мягкая подсветка самого кота, чтобы он не терялся в темноте
const C = h => new THREE.Color(h), MOOD = [                           // настроение зон: дымка, рассеянный свет, луна, отражения. Ночь тёмная, картинку держат лампы
  { fog: 0x0c0a14, up: 0x0c0a14, d: 0.0009, sky: 0x4a5088, gr: 0x2c2028, amb: 0.46, moon: 2.0, env: 0.12, key: 5, ex: 1.35 }, { fog: 0x100c0c, up: 0x100c0c, d: 0.0012, sky: 0x4c5080, gr: 0x30241e, amb: 0.40, moon: 2.0, env: 0.11, key: 5, ex: 1.3 },
  { fog: 0x0a0e20, up: 0x060a1a, d: 0.0018, sky: 0x4560b0, gr: 0x20202c, amb: 0.36, moon: 0.75, env: 0.16, key: 5, ex: 1.25 }, { fog: 0x0a1a12, up: 0x0a1a12, d: 0.0060, sky: 0x4a7a60, gr: 0x1c3024, amb: 0.34, moon: 2.4, env: 0.08, key: 5, ex: 1.35 },
  { fog: 0x0a1620, up: 0x060a1a, d: 0.0032, sky: 0x4a6cae, gr: 0x1a2620, amb: 0.42, moon: 0.95, env: 0.12, key: 5, ex: 1.3 }, { fog: 0x0c1228, up: 0x060a1c, d: 0.0014, sky: 0x4c62b4, gr: 0x24202c, amb: 0.42, moon: 1.05, env: 0.15, key: 5, ex: 1.3 },
  { fog: 0x0c0a14, up: 0x0c0a14, d: 0.0009, sky: 0x4a5088, gr: 0x2c2028, amb: 0.46, moon: 2.0, env: 0.12, key: 5, ex: 1.35 }].map(m => ({ ...m, fog: C(m.fog), up: C(m.up), sky: C(m.sky), gr: C(m.gr) }));
const mood = { ...MOOD[0], fog: MOOD[0].fog.clone(), up: MOOD[0].up.clone(), sky: MOOD[0].sky.clone(), gr: MOOD[0].gr.clone() };
function setMood(z, k) { const m = MOOD[z]; for (const n of ['fog', 'up', 'sky', 'gr']) mood[n].lerp(m[n], k); for (const n of ['d', 'amb', 'moon', 'env', 'key', 'ex']) mood[n] = lerp(mood[n], m[n], k); G.uFog.value.set(mood.fog.r * 0.8, mood.fog.g * 0.8, mood.fog.b * 0.8, mood.d); G.uFogUp.value.copy(mood.up).multiplyScalar(0.7); hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.gr); hemi.intensity = mood.amb; moon.intensity = mood.moon; scene.environmentIntensity = mood.env; key.intensity = mood.key; post.final.material.uniforms.ex.value = mood.ex; }

// ---- пыль, крошки, светлячки ---------------------------------------------------------------
const PN = 420, pp = Array.from({ length: PN }, () => ({ p: V(), v: V(), life: 0, max: 1, size: 1, c: C(0xffffff), g: 0, glow: 0 })), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); pg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(PN * 4), 4)); pg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(PN), 1));
const uPx = { value: 900 }, puffs = new THREE.Points(pg, shader('attribute vec4 aC;attribute float aS;varying vec4 vC;uniform float uPx;void main(){vC=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;vC.a*=smoothstep(3.,8.,-m.z);gl_PointSize=aS*uPx/max(.1,-m.z);}', 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d)*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb,a);}', { uniforms: { uPx }, transparent: true, depthWrite: false })); puffs.frustumCulled = false; puffs.renderOrder = 6; scene.add(puffs); let pi = 0;
const emit = (n, pos, o = {}) => { for (let i = 0; i < n; i++) { const q = pp[pi = (pi + 1) % PN], r = () => Math.random() - 0.5; q.p.copy(pos).add(V(r(), r(), r()).multiplyScalar(o.spread ?? 1)); q.v.copy(o.vel || V()).add(V(r(), r() + 0.3, r()).multiplyScalar(o.kick ?? 6)); q.max = q.life = (o.life ?? 0.6) * (0.6 + Math.random() * 0.7); q.size = (o.size ?? 0.5) * (0.6 + Math.random() * 0.8); q.c.set(o.color ?? 0xffffff).multiplyScalar(o.k ?? 1); q.g = o.g ?? 10; q.a = o.a ?? 0.6; q.grow = o.grow ?? 0; } };
function stepPuffs(dt) { const P = pg.attributes.position.array, A = pg.attributes.aC.array, S = pg.attributes.aS.array; pp.forEach((q, i) => { if (q.life > 0) { q.life -= dt; q.v.y -= q.g * dt; q.v.multiplyScalar(Math.exp(-dt * 1.6)); q.p.addScaledVector(q.v, dt); } const k = Math.max(0, q.life / q.max); P[i * 3] = q.p.x; P[i * 3 + 1] = q.p.y; P[i * 3 + 2] = q.p.z; A[i * 4] = q.c.r; A[i * 4 + 1] = q.c.g; A[i * 4 + 2] = q.c.b; A[i * 4 + 3] = k > 0 ? q.a * Math.min(1, k * 2) : 0; S[i] = q.size * (1 + q.grow * (1 - k)); }); for (const n of ['position', 'aC', 'aS']) pg.attributes[n].needsUpdate = true; }
const mg = new THREE.BufferGeometry(), MN = 520; mg.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: MN * 3 }, () => Math.random()), 3)); const uFly = { value: 0 }, uMid = { value: V() };
const motes = new THREE.Points(mg, shader('uniform float uPx;uniform float uFly;uniform vec3 uMid;varying float vA;varying float vK;void main(){vec3 b=vec3(90.,46.,90.);vec3 q=position*b+vec3(sin(uTime*.4+position.y*40.),sin(uTime*.33+position.x*50.)*.8,cos(uTime*.37+position.z*40.))*mix(.8,3.,uFly);q=mod(q-uMid,b)-b*.5+uMid;vec4 m=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;float d=-m.z;vK=fract(position.x*91.);float bl=mix(1.,pow(.5+.5*sin(uTime*(1.4+vK*2.)+vK*60.),3.),uFly);vA=smoothstep(1.5,7.,d)*smoothstep(46.,24.,d)*bl*step(vK,mix(1.,.34,uFly));gl_PointSize=mix(.07,.30,uFly)*uPx/max(.1,d);}', 'varying float vA;varying float vK;uniform float uFly;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d)*vA;gl_FragColor=vec4(mix(vec3(.75,.75,.9)*.45,vec3(1.8,2.6,.5),uFly)*a,a*.5);}', { uniforms: { uPx, uFly, uMid }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); motes.frustumCulled = false; motes.renderOrder = 7; scene.add(motes);
const zzz = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.font = '900 104px "Unbounded Variable"'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText('Z', 64, 70); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.3, 1.4, 2), depthWrite: false })); scene.add(s); return s; });

const post = new Post(renderer), snd = new CatSound();
// ---- качество ------------------------------------------------------------------------------
const TIERS = [{ det: 1, lamps: 7, scale: 1, msaa: 4, shells: 26, ao: 1, shadow: 2048 }, { det: 0.75, lamps: 6, scale: 0.88, msaa: 4, shells: 20, ao: 1, shadow: 2048 }, { det: 0.5, lamps: 6, scale: 0.75, msaa: 2, shells: 14, ao: 1, shadow: 1024 }, { det: 0.35, lamps: 5, scale: 0.62, msaa: 0, shells: 11, ao: 0, shadow: 1024 }, { det: 0.22, lamps: 3, scale: 0.5, msaa: 0, shells: 8, ao: 0, shadow: 1024, lite: 1 }, { det: 0.16, lamps: 3, scale: 0.42, msaa: 0, shells: 6, ao: 0, shadow: 512, lite: 1 }], QNAMES = { auto: 'auto', high: 'high', low: 'low' }; let quality = store.get('q', 'auto'), tier = 0, prog = 0, viewH = 900;      // prog - ступень, под которую собраны материалы: её смена надолго занимает видеокарту, поэтому на бегу она не меняется
{ const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; if (quality === 'auto') tier = store.get('tier', /Intel(?!.*Arc)|SwiftShader/i.test(name) ? 4 : /Mali|Adreno|PowerVR|Xclipse/i.test(name) ? 3 : matchMedia('(pointer: coarse)').matches ? 1 : 0); prog = tier; }
function applyQuality() { if (quality === 'high') tier = 0; if (quality === 'low') tier = 4; if (quality !== 'auto') prog = tier; const t = TIERS[tier], made = TIERS[prog], w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, 1.5) * t.scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.setSamples(t.msaa); post.setSize(W, H); post.aoOn = !!t.ao; for (const m of [world.mat, track.magic, track.veil]) { const on = !!made.lite; if (on !== !!m.defines?.LITE) { m.defines = { ...m.defines }; if (on) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; } } world.lamps.limit(made.lamps); world.room.detail(made.det); viewH = H; cat.setShells(t.shells); if (moon.shadow.mapSize.x !== t.shadow) { moon.shadow.mapSize.set(t.shadow, t.shadow); moon.shadow.map?.dispose(); moon.shadow.map = null; } cam.aspect = w / h; cam.updateProjectionMatrix(); uPx.value = H * 0.85; post.cut(); $('oQ').textContent = 'Graphics: ' + (QNAMES[quality] || 'custom'); }
addEventListener('resize', () => { applyQuality(); upright(); });

// ---- забег ---------------------------------------------------------------------------------
let run = new Run(course), mode = 'menu', demo = false, acc = 0, shake = 0, hurt = 0, stepT = 0, noteT = 0, freeCam = null, homeT = -1, zoneNow = -1; const best = () => store.get('best3', null), WAKE = -5.8, home = () => homeT >= 0;   // homeT - сколько кот уже спит после забега
$('route').innerHTML = ZONES.map(z => `<li>${z.name}</li>`).join('');
const say = (t, big = false) => { const e = $(big ? 'big' : 'note'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); if (!big) noteT = 1.8; };
const swipe = new Swipe();
// подсказки и кнопка паузы под то, чем играют сейчас: палец или клавиши
function device(t) { touch = t; $('howTouch').hidden = !t; $('howKeys').hidden = t; $('hold').hidden = !(t && mode === 'race' && !run.over); upright(); }
function upright() { const up = touch && innerHeight > innerWidth && innerWidth < 600; $('rotate').hidden = !up; $('ask').hidden = up || asked || mode !== 'menu'; if (up && mode === 'race' && !run.over && !manual) show('pause'); }
// ---- полный экран: кнопка и клавиша F, на телефоне вопрос перед игрой. Браузер разрешает это только по нажатию, сам экран развернуть нельзя
const page = document.documentElement, isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), CAN_FULL = !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) && (page.requestFullscreen || page.webkitRequestFullscreen));
const PHONE = touch, APP = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches, IPHONE = /iPhone|iPod/.test(navigator.userAgent); let asked = !PHONE || APP || isFull() || !CAN_FULL && (!IPHONE || store.get('hint', false)), leaving = false;
$('turn').hidden = !(CAN_FULL && screen.orientation?.lock); $('oFull').hidden = $('howFull').hidden = !CAN_FULL || APP;
if (!CAN_FULL) { $('askTitle').textContent = 'Want full screen?'; $('askText').textContent = 'Tap Share, then Add to Home Screen, and start the game from its icon.'; $('askYes').textContent = 'Got it'; $('askNo').hidden = true; }   // iPhone не разворачивает страницы, но запускает их с домашнего экрана без панелей
async function full(on = true) {
  if (!CAN_FULL) return; if (!on) { leaving = true; await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  try { if (!isFull()) await (page.requestFullscreen ? page.requestFullscreen({ navigationUI: 'hide' }) : page.webkitRequestFullscreen()); } catch { say('The browser said no to full screen'); return; }
  if (touch) try { await screen.orientation.lock('landscape'); } catch { $('turn').hidden = true; }
}
function answer(yes) { asked = true; if (!CAN_FULL) store.set('hint', true); else if (yes) full(); upright(); }
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { const on = isFull(); $('oFull').textContent = on ? 'Exit full screen' : 'Full screen'; if (on) asked = true; else if (!leaving && mode === 'race' && !run.over && !manual) show('pause'); leaving = false; upright(); });
function show(m) { mode = m; for (const id of ['menu', 'pause', 'results']) $(id).hidden = id !== m; $('hud').hidden = !(m === 'race' || m === 'pause'); swipe.clear(); device(touch); document.body.classList.toggle('racing', m === 'race'); const b = best(); $('mBest').textContent = b ? `Your best: ${fmt(b.time)}` : ''; snd.purr(m === 'menu' || m === 'results'); }
function reset() { run = new Run(course); run.auto = demo; track.reset(); fin.reset(); acc = 0; zoneNow = -1; homeT = -1; sung = ''; if (hushed) { hushed = false; snd.hush(false); } $('dusk').style.opacity = 0; G.uCat.value.w = 1; post.cut(); }
// адрес с ?end: забег сразу с мостика перед окном гостиной, чтобы посмотреть только концовку
const END = /[?&]end\b/.test(location.search);
function rehearse() { const i = course.segs.findIndex(g => g.zone === 6) - 1, g = course.segs[i]; Object.assign(run, { seg: i, s: g.length - 90, time: 0, count: 0, v: 37, splits: Array(g.zone).fill(0) }); Object.assign(run.prev, { mode: 'run', seg: i, s: run.s, x: 0, q: 0 }); }
// из меню кот сначала просыпается и встаёт, при быстром повторе забег начинается почти сразу
function begin(quick) { const nap = quick !== true && (mode === 'menu' || home()); snd.start(); reset(); if (END) rehearse(); else if (nap) run.time = WAKE; show('race'); say(touch ? 'Get ready to swipe' : 'Get ready'); }
function toMenu() { reset(); show('menu'); post.cut(); }
const MEDAL = [[129, 'Legendary zoomies', 'Sound barrier broken. The neighbours downstairs are sure you keep a horse.'], [139, 'Terror of the night', 'Nobody saw a thing. Everybody heard everything.'], [151, 'Solid zoomies', 'Not bad. Now forget why you were running in the first place.'], [999, 'A stroll before bed', 'You made it, but those pigeons were clearly distracting.']];
// ёлка лежит, гаснет свет, и кот уже спит на своём месте, будто ни при чём
function goHome() { fin.settle(); homeT = 0; snd.purr(true); post.cut(); update(0.001, true); }
const MESS = { hit: () => { shake = 0.8; cat.stagger = 1; needles(60, 20); snd.play('hit'); say('Got it!'); track.out = 0.001; snd.play('melt'); }, creak: () => snd.play('creak'), hop: p => { emit(10, p, { color: 0x3a7a44, k: 0.7, size: 0.4, kick: 10, g: 14, life: 0.8, a: 0.9 }); snd.play('jump'); }, land: p => { emit(12, p, { color: 0xb8b4c4, k: 0.4, size: 1, kick: 8, g: -1, grow: 1.6, life: 0.5, a: 0.3, spread: 2 }); snd.play('land', 'wood'); }, clink: () => snd.play('clink'),
  shard: (p, c) => emit(9, p, { color: c, k: 2.2, size: 0.4, kick: 26, g: 40, life: 0.9, a: 1 }), crash: () => { shake = calm ? 0.4 : 1.5; snd.play('crash'); for (let i = 0; i < 26; i++) emit(2, b.set(TREE.x - 8 - i * 3.6, 2, TREE.z + (Math.random() - 0.3) * 50), { color: 0xc8b8a8, k: 0.45, size: 3.2, kick: 12, g: -1.5, grow: 2, life: 1.3, a: 0.28, spread: 5 }); needles(110, 34); say('It was like that already'); } };
const needles = (n, kick) => { for (let i = 0; i < n; i++) { const y = 8 + Math.random() * 78, w = fin.fir.env(y) * 0.8, an = Math.random() * 6.3; emit(1, b.set(Math.sin(an) * w, y, Math.cos(an) * w).applyMatrix4(fin.tree.matrixWorld), { color: i % 5 ? 0x3f8a4a : 0xffc060, k: i % 5 ? 0.6 : 2.5, size: 0.42, kick, g: 26, life: 1.3, a: 0.95 }); } };
let sung = '', hushed = false;
// трасса в комнате: пока кот спит, её нет; встал - проступает волной от лежанки; прыгнул на ёлку - тает
function dream(z, list) {
  if (mode === 'menu' || home()) return track.show(list, z, 'off'); if (run.over) { const t = fin.t - 0.62; return t <= 0 ? track.show(list, z, 'on') : t > 2.2 ? track.show(list, z, 'off') : track.show(list, z, 'out', fin.from, sparks('out', Math.max(0, t) * 190 - 1)); }
  if (run.time > -0.5) return track.show(list, z, 'on'); const k = clamp((run.time + 3.0) / 2.5); if (k > 0 && sung !== 'in') { sung = 'in'; if (snd.c) snd.play('magic'); } track.show(list, z, 'in', dawn, k ? sparks('in', 16 + 430 * k ** 1.9) : 0);
}
function sparks(way, r) { const g = course.segs[way === 'in' ? 0 : course.segs.length - 1 - (Math.random() * 2 | 0)], c = way === 'in' ? dawn : fin.from; if (r > 0 && mode !== 'pause') for (let i = 0, n = way === 'in' ? 9 : 26; i < n; i++) { g.frame(Math.random() * (way === 'in' && r < 100 ? 80 : g.length), sf); a.copy(sf.p).addScaledVector(sf.r, (Math.random() - 0.5) * 12); if (Math.abs(a.distanceTo(c) - r + (way === 'in' ? 18 : -16)) < 13) emit(1, a, { color: Math.random() < 0.5 ? 0x6ff2e0 : 0xffc050, k: 3, size: 0.38, kick: 7, g: -5, life: 1, a: 1, spread: 1.5 }); } return r; }
function finish() {
  fin.start(pos, fwd); $('hold').hidden = true; const t = run.time, b = best(), rec = !b || t < b.time; const m = MEDAL.find(q => t < q[0]); $('rTitle').textContent = m[1]; $('rTime').textContent = fmt(t); $('rText').textContent = (rec && b ? `New record, ${(b.time - t).toFixed(2)} s faster. ` : rec ? 'First record set. ' : `${(t - b.time).toFixed(2)} s off your best. `) + m[2];
  const rows = ZONES.map((z, i) => [z.name, END && i < ZONES.length - 1 ? '-' : (run.splits[i] - (run.splits[i - 1] || 0)).toFixed(2) + ' s']); if (END) { $('rTitle').textContent = 'Last room only'; $('rText').textContent = 'A rehearsal. This time does not count as a record.'; } rows.push(['Kibble eaten', `${run.eaten} of ${run.food.length}`], ['Bumped into rails', run.hits], ['Knocked to the floor', run.knocked]); $('rTable').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); if (rec && !demo && !END) store.set('best3', { time: t, splits: run.splits });
}

// ---- управление ----------------------------------------------------------------------------
const keys = {}, KEY = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'brake', ArrowDown: 'brake' };
addEventListener('keydown', e => { if (!$('rotate').hidden || !$('ask').hidden) return; if (KEY[e.code]) { if (touch) device(false); keys[KEY[e.code]] = true; if (mode === 'race') e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !APP) full(!isFull()); if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'race' && !run.over) show('pause'); else if (mode === 'pause') show('race'); } if (e.code === 'KeyR' && (mode === 'race' || mode === 'pause' || mode === 'results')) begin(); if (e.code === 'Enter' && document.activeElement === document.body) { if (mode === 'menu' || mode === 'results') begin(); else if (mode === 'pause') show('race'); } if ((e.code === 'Enter' || e.code === 'Space') && mode === 'race') hurry(); });
const hurry = () => { if (run.over && !home() && fin.t > 0.8) goHome(); }; $('gl').addEventListener('click', hurry);   // финал можно пропустить
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; swipe.clear(); if (mode === 'race' && !run.over && !manual) show('pause'); });
addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; if (!touch) device(true); if (mode === 'race' && !e.target.closest('button')) swipe.down(e.pointerId, e.clientX, innerWidth); });
addEventListener('pointermove', e => swipe.move(e.pointerId, e.clientX)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => swipe.up(e.pointerId));
$('hold').onclick = () => { if (mode === 'race' && !run.over) show('pause'); }; $('turn').onclick = () => full(); $('oFull').onclick = () => full(!isFull()); $('askYes').onclick = () => answer(true); $('askNo').onclick = () => answer(false);
const input = () => { const p = navigator.getGamepads?.().find(q => q), ax = p ? (Math.abs(p.axes[0]) > 0.14 ? p.axes[0] : (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0)) : 0; return { steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + ax + swipe.steer, brake: keys.brake || p?.buttons[1]?.pressed }; };
$('go').onclick = $('again').onclick = $('restart').onclick = () => begin(); $('resume').onclick = () => { snd.start(); show('race'); }; $('quit').onclick = $('toMenu').onclick = toMenu; for (const [id, k] of [['oFx', 'fx'], ['oMus', 'music']]) { const set = on => { snd.set(k, on); $(id).setAttribute('aria-pressed', on); }; set(store.get(k, true)); $(id).onclick = () => { const on = $(id).getAttribute('aria-pressed') !== 'true'; store.set(k, on); set(on); }; } $('oQ').onclick = () => { quality = { auto: 'high', high: 'low', low: 'auto' }[quality]; store.set('q', quality); if (quality === 'auto') prog = tier = store.get('tier', 0); applyQuality(); };

// ---- положение кота и камера ---------------------------------------------------------------
const fr = { p: V(), t: V(), r: V(), u: V() }, sf = { p: V(), t: V(), r: V(), u: V() }, dawn = course.segs[0].frame(BED.s, sf).p.clone(), REST = { mode: 'run', seg: 0, s: BED.s, x: 0, q: 0, v: 0, vx: 0, steer: 0 }, pos = V(), fwd = V(0, 0, 1), up = V(0, 1, 0), right = V(), hd = V(1, 0, 0), a = V(), b = V(), mtx = new THREE.Matrix4(), cp = V(), cl = V(); let lean = 0, swing = 0;
const NAP = V(0.46, 0, 0.52);                                          // середина свернувшегося кота относительно его корня
// высота кота у лежанки: лапы на подушке, через валик - прыжком, дальше снова на полотне
const onBed = d => d < BED.R ? lerp(BED.top, 1.35, smooth(1, BED.R, d)) : 1.35 * (1 - smooth(BED.R, BED.R + 3.4, d));
// в конце трассы кот сам забирает к середине, чтобы прыгнуть точно в ёлку: 1 - бежит как рулит игрок, 0 - точно по центру
const HOME = 24, aim = d => smooth(2.5, HOME, d);
function place(k, dt, snap) {
  if (run.over && !home()) { pos.copy(fin.pos); fwd.copy(fin.fwd); up.copy(fin.up); lean = damp(lean, 0, 8, dt); return stand(snap); }
  put(home() ? REST : run, k, dt, snap);
}
function put(run, k, dt, snap) {
  const P = run.prev || run, same = P.seg === run.seg && P.mode === run.mode;
  if (run.mode === 'jump') { const q = same ? lerp(P.q, run.q, k) : run.q, A = course.segs[run.seg]; course.jump(run.seg, q, pos); course.jump(run.seg, Math.min(1, q + 0.02), b); course.jump(run.seg, Math.max(0, q - 0.02), a); fwd.copy(b).sub(a).normalize(); fwd.y *= 0.72; fwd.normalize(); A.frame(A.length, fr); pos.addScaledVector(fr.r, run.x); up.set(0, 1, 0); lean = damp(lean, 0, 6, dt); }
  else { const g = course.segs[run.seg], s = same ? lerp(P.s, run.s, k) : run.s, x = same ? lerp(P.x, run.x, k) : run.x, d = run.seg === course.segs.length - 1 ? g.length - s : 99, c = aim(d), turn = run.vx / Math.max(12, run.v) * c - x * (aim(d + 0.5) - aim(d - 0.5)); g.frame(s, fr); pos.copy(fr.p).addScaledVector(fr.r, x * c); fwd.copy(fr.t).addScaledVector(fr.r, clamp(turn, -0.45, 0.45)).normalize(); up.copy(fr.u); lean = damp(lean, clamp(-run.steer * 0.16 - g.curve(s) * run.v * 0.10, -0.3, 0.3), 9, dt); }
  stand(snap);
  if (run.mode === 'run' && run.seg === 0) { const d = Math.abs(lerp(P.seg === run.seg && P.mode === 'run' ? P.s : run.s, run.s, k) - BED.s); if (d < 7) { const w = cat.w, nap = (w.sleep || 0) / Object.values(w).reduce((x, y) => x + y, 0); cat.root.position.addScaledVector(up, onBed(d)).sub(a.copy(NAP).multiplyScalar(nap).applyQuaternion(cat.root.quaternion)); } }
}
// в сцене с ёлкой кот крупнее: сбоку обычный терялся бы. Меняется ровно в склейке, на лежанке снова прежний
const side = () => run.over && !home() && fin.side, size = () => (side() ? BIG : 1);
function stand(snap) {
  right.crossVectors(fwd, up).normalize(); up.crossVectors(right, fwd).normalize(); mtx.makeBasis(b.copy(right).negate(), up, fwd); cat.root.quaternion.setFromRotationMatrix(mtx); cat.root.rotateZ(-lean); cat.root.position.copy(pos); cat.root.scale.setScalar(size()); if (snap) hd.copy(fwd);
}
function moveCam(dt, snap) {
  const T = G.uTime.value; if (freeCam) { cam.position.set(...freeCam.p); cam.up.set(0, 1, 0); cam.lookAt(...freeCam.t); cam.fov = freeCam.f; cam.updateProjectionMatrix(); return; }
  const flat = a.copy(fwd); flat.y *= run.mode === 'jump' ? 0.25 : 0.7; flat.normalize(); hd.lerp(flat, snap ? 1 : 1 - Math.exp(-dt * (run.mode === 'jump' ? 3.4 : 6.5))).normalize(); right.set(-hd.z, 0, hd.x).normalize(); let fov = 62; const tall = cam.aspect < 1 ? 1.35 : 1;
  if (side()) { cam.position.copy(fin.eye); (moveCam.l ||= cl.clone()).copy(fin.look); if (cam.aspect < 1.5) { const m = Math.min(1.45, 1.5 / cam.aspect); fov = 2 * Math.atan(Math.tan(fin.fov * Math.PI / 360) * m) * 180 / Math.PI; } else fov = fin.fov; cam.fov = fov; return aimCam(dt, T); }
  if (mode === 'menu' || home()) { const o = Math.sin(T * 0.12) * 0.16, w = cam.aspect > 1.1 ? 1 : 0; cp.copy(pos).addScaledVector(fwd, 11.4).addScaledVector(b.set(-fwd.z, 0, fwd.x), -0.7 + o * 5).add(a.set(0, 5.4 + o, 0)); if (!w) cp.addScaledVector(fwd, 11).y += 2; cl.copy(pos).add(a.set(0, w ? 2.1 : -1.0, 0)).addScaledVector(b.normalize(), w ? 2.45 : -1.6); fov = 40; snap = snap || cam.position.distanceTo(cp) > 30;
    // после забега сначала видно, что стало с ёлкой, потом взгляд обходит кота и останавливается на часах
    if (home()) { const k = smooth(1.7, 4.1, homeT), c0 = a.set(-9.2, 6.6, 6.4), a0 = Math.atan2(c0.z, c0.x), r0 = Math.hypot(c0.x, c0.z), h0 = c0.y; b.copy(cp).sub(pos); const an = lerp(a0, Math.atan2(b.z, b.x), k), r = lerp(r0, Math.hypot(b.x, b.z), k); cp.set(pos.x + Math.cos(an) * r, pos.y + lerp(h0, b.y, k) + Math.sin(k * Math.PI) * 2, pos.z + Math.sin(an) * r); cl.lerp(b.set(pos.x + 60, pos.y - 7, pos.z - 46), 1 - smooth(0, 0.75, k)); fov = lerp(50, 40, k); if (homeT < 4.3) snap = true; } }
  else {
    const pre = run.time < 0 && !demo ? smooth(-2.9, -4.9, run.time) : 0, q = run.mode === 'jump' ? run.q : 0, sw = (course.segs[run.seg].swing || 0) * (run.mode === 'jump' ? Math.sin(q * Math.PI) ** 1.2 : 0) * (calm ? 0.3 : 1); swing = damp(swing, sw, 9, dt); const bo = clamp(run.boost, 0, 0.6) / 0.6, D = (9.6 + bo * 0.5 + Math.abs(swing) * 3.5) * tall, H = (4.35 - Math.abs(swing) * 1.2) * (tall > 1 ? 1.2 : 1), leap = run.over ? smooth(0, CUT, fin.t) : 0, an = swing + pre * 2.5 - leap * (calm ? 0.4 : 1.0);      // в прыжке на ёлку камера обходит кота справа, к точке следующего кадра

    b.copy(hd).multiplyScalar(Math.cos(an)).addScaledVector(right, Math.sin(an)); cp.copy(pos).addScaledVector(b, -D * (1 - pre * 0.15)).add(a.set(0, H - pre * 1.6, 0)); if (run.mode === 'run') cp.addScaledVector(fr.r, -run.x * 0.28); cl.copy(pos).addScaledVector(hd, lerp(6.5, 0.6, Math.max(pre, Math.abs(swing)))).add(a.set(0, 1.75, 0)); if (run.over) cp.y -= leap * 2.4; fov = run.over ? 54 : lerp(61 + bo * (calm ? 3 : 9) + clamp(run.v / 37, 0, 1) * 3, 46, pre);
  }
  const k = snap ? 1 : 1 - Math.exp(-dt * (mode === 'menu' || home() ? 3 : 15)); cam.position.lerp(cp, k); (moveCam.l ||= cl.clone()).lerp(cl, snap ? 1 : 1 - Math.exp(-dt * 13)); if (snap) moveCam.l.copy(cl);
  cam.fov = snap ? fov : damp(cam.fov, fov, 6, dt); aimCam(dt, T);
}
function aimCam(dt, T) {
  shake = Math.max(0, shake - dt * 2.4); if (shake > 0 && !calm) { const s = shake * shake * 0.35; cam.position.add(a.set(Math.sin(T * 61) * s, Math.sin(T * 73) * s, Math.sin(T * 67) * s)); } cam.up.set(0, 1, 0); cam.lookAt(moveCam.l); cam.updateProjectionMatrix();
}

function events() {
  for (const { type, data } of run.events.splice(0)) {
    snd.play(type === 'count' ? 'count' : type, data); if (type === 'count') say(String(data), true); if (type === 'go') say('Zoomies!', true);
    if (type === 'food') { emit(12, b.copy(pos).addScaledVector(fwd, 1.6).add(a.set(0, 1.2, 0)), { color: 0xc9833c, k: 0.8, size: 0.22, kick: 14, vel: fwd.clone().multiplyScalar(run.v * 0.6), g: 24, a: 1, life: 0.5 }); }
    if (type === 'wall') { cat.stagger = 1; shake = 0.75; hurt = 1; emit(12, b.copy(pos).addScaledVector(fr.r, data.side).add(a.set(0, 1, 0)), { color: 0xe08a4a, k: 0.7, size: 0.35, kick: 9, g: 4, life: 0.9, a: 0.6 }); }
    if (type === 'land') { shake = Math.max(shake, 0.35); emit(16, pos, { color: 0xb8b4c4, k: 0.4, size: 1.0, kick: 9, vel: fwd.clone().multiplyScalar(run.v * 0.35), g: -1, grow: 1.6, life: 0.55, a: 0.32, spread: 2 }); }
    if (type === 'jump') emit(8, pos, { color: 0xb8b4c4, k: 0.4, size: 0.9, kick: 6, g: -1, grow: 1.5, life: 0.45, a: 0.3, spread: 1.6 }); if (type === 'knock') { track.knock(run.props.indexOf(data), fwd, run.v); snd.smash(data.type); say({ mug: 'That mug had it coming', glass: 'The glass fell by itself', book: 'Nobody was reading that', clock: 'Alarm disarmed', pot: 'The plant wanted freedom', can: 'Can overboard', cone: 'Road open', mouse: 'Mouse caught', yarn: 'There goes the yarn', tomato: 'Tomato down', apple: 'Gravity confirmed', duck: 'Quack' }[data.type]); }
    if (type === 'zone') { const p = best(), i = run.splits.length - 1, d = p && !END ? run.splits[i] - p.splits[i] : null; say(ZONES[data].name, true); $('hBest').innerHTML = d === null ? '' : `<span class="${d <= 0 ? 'good' : 'bad'}">${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}</span> vs best`; } if (type === 'finish') finish();
  }
}
function hud(dt) { $('hTime').textContent = fmt(Math.max(0, run.time)); $('hFood').textContent = run.eaten; $('hBoost').style.width = clamp(run.boost / 2.4, 0, 1) * 100 + '%'; if (noteT > 0 && (noteT -= dt) <= 0) $('note').classList.remove('on'); if (zoneNow !== hud.z) { hud.z = zoneNow; [...$('route').children].forEach((e, i) => { e.className = i === zoneNow ? 'on' : i < zoneNow ? 'done' : ''; }); } }

let manual = false, seen = '', slow = 0, frames = 0; const st = { ms: 0 };
function update(dt, snap = false) {
  if (run.over && !home() && mode === 'race') { if (!fin.side && fin.t > 0 && !hushed) { hushed = true; snd.hush(true); } dt = fin.pace(dt); }
  G.uTime.value += dt; const T = G.uTime.value; if (mode === 'race') { acc = Math.min(acc + dt, 0.12); const inp = input(); swipe.tick(dt); while (acc >= STEP) { run.step(STEP, inp); acc -= STEP; } } events(); if (run.over && mode !== 'pause') { if (home()) { homeT += dt; fin.roll(dt); } else { const was = fin.side; fin.update(dt, (n, p, c) => MESS[n](p, c)); if (fin.side && !was) { post.cut(); hushed = false; snd.hush(false); } if (fin.done) goHome(); } $('dusk').style.opacity = home() ? 1 - smooth(0.05, 0.6, homeT) : fin.crash ? smooth(2.65, 3.05, fin.t - fin.crash) : 0; } if (mode !== 'pause' || snap) place(mode === 'race' ? acc / STEP : 1, dt, snap);
  const z = mode === 'menu' || home() ? 0 : run.zone, list = world.see(z, run.seg + (run.mode === 'jump' && run.q > 0.5 ? 1 : 0)); if (list.join() !== seen) { seen = list.join(); world.show(list); } dream(z, list); if (z !== zoneNow) { const first = zoneNow < 0; zoneNow = z; if (first) { setMood(z, 1); snap = true; } } setMood(z, snap ? 1 : 1 - Math.exp(-dt * 3.2));
  const asleep = mode === 'menu' || home(), now = run.time < 0 ? '02:59' : `03:${String(Math.floor(run.time / 60)).padStart(2, '0')}`; world.clocks.forEach(c => c.set(mode === 'menu' ? '02:59' : now)); const cm = asleep ? 'sleep' : run.over ? fin.mode : run.time < -5.1 ? 'sleep' : run.time < -3.5 ? 'stand' : run.time < 0 ? 'crouch' : run.mode === 'jump' ? 'air' : 'run'; if (mode !== 'pause') cat.update(dt, { mode: cm, v: run.over ? 0 : run.v, steer: run.over ? 0 : run.steer, boost: clamp(run.boost, 0, 1), q: run.over ? fin.q : run.q, wiggle: run.time < 0 ? smooth(-3, -1.4, run.time) : run.over ? 1 : 0, look: run.over ? 0 : undefined, snap });
  if (mode === 'race' && run.mode === 'run' && !run.over && run.time > 0) { const f = (cat.ph * 4) | 0; if (f !== stepT) { stepT = f; snd.step(course.segs[run.seg].sound, 0.6 + run.v / 80); if (run.boost > 0) emit(1, pos, { color: 0xffb060, k: 0.7, size: 0.35, kick: 5, g: 2, life: 0.4, a: 0.5 }); } }
  track.update(mode === 'pause' ? 0 : dt, T, run, pos); stepPuffs(mode === 'pause' ? 0 : dt); moveCam(dt, snap); hurt = Math.max(0, hurt - dt * 2.2); if (mode === 'race' || mode === 'pause') hud(dt);
  world.lamps.update(pos, dt, T, snap, z, list); G.uCat.value.set(pos.x, pos.y + 0.05, pos.z, 1); G.uCatR.value = size(); key.distance = 26; key.position.copy(cam.position).lerp(pos, 0.35).add(a.set(0, 5, 0)); if (run.over && !side() && !home()) key.intensity = lerp(key.intensity, 42, smooth(0, 0.08, fin.t)); if (side()) { key.position.copy(pos).add(a.set(-10, 14, 24)); key.distance = 60; key.intensity = 260; } uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / viewH; { const s = 124 / moon.shadow.mapSize.x, q = b.copy(pos).addScaledVector(hd, 22); q.set(Math.round(q.x / s) * s, Math.round(q.y / s) * s, Math.round(q.z / s) * s); moon.target.position.copy(q); moon.position.copy(q).addScaledVector(MOON, 330); }
  uFly.value = damp(uFly.value, z === 4 ? 1 : 0, 2, dt); uMid.value.copy(cam.position); zzz.forEach((s, i) => { const k = (T * 0.33 + i / 3) % 1; s.visible = asleep && (mode === 'menu' || homeT > 0.8); s.position.copy(pos).add(a.set(Math.sin(k * 6 + i) * 0.35, 2.7 + k * 4.2, Math.cos(k * 5 + i) * 0.35)).addScaledVector(b.setFromMatrixColumn(cam.matrixWorld, 0), -0.5 - k * 0.8); s.scale.setScalar(0.35 + k * 0.75); s.material.opacity = Math.sin(k * Math.PI) * 0.9; });
  const f = post.final.material.uniforms; f.boost.value = clamp(run.boost, 0, 1); f.hurt.value = hurt; snd.air(run.v, mode === 'race' && !run.over); snd.music(mode === 'race' ? 1 : 0); if (homeT > 3.7 && mode === 'race') show('results'); $('hud').style.opacity = run.over ? 0 : 1;
}
// шары отражают саму комнату: один снимок вокруг ёлки при запуске
function mirror() { bakeSprigs(renderer, tier > 2 ? 256 : 512); const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(1, 900, rt), hide = world.room.firs.flatMap(f => f.ballParts), gen = new THREE.PMREMGenerator(renderer); cc.position.set(TREE.x - 44, 44, TREE.z + 42); hide.forEach(m => { m.visible = false; }); const keep = uPix.value; uPix.value = 0.004; cc.update(renderer, scene); uPix.value = keep; hide.forEach(m => { m.visible = true; }); const env = gen.fromCubemap(rt.texture).texture; world.room.firs.forEach(f => f.reflect(env, 1.5)); rt.dispose(); gen.dispose(); }
const probe = dt => { run.events.length = 0; place(1, dt, false); moveCam(dt, false); };
let last = 0; function loop(now) { requestAnimationFrame(loop); if (manual) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; update(dt); post.render(scene, cam, dt); st.ms = lerp(st.ms || dt * 1000, dt * 1000, 0.05); if (quality === 'auto' && document.hasFocus() && ++frames > 90) { slow = st.ms > 21 ? slow + 1 : 0; if (slow > 70 && tier < TIERS.length - 1) { tier++; slow = 0; frames = 0; store.set('tier', tier); applyQuality(); } } }

// Видеокарта готовит каждый материал при первом показе, и на бегу это заметная остановка (прыжок на ёлку замирал на 0,7 с).
// Поэтому до меню рисуем по кадру из каждой зоны, появление трассы и финал.
const look = (seg, time, s = 20) => { reset(); mode = 'race'; Object.assign(run, { seg, s, time, count: 0, v: 37 }); Object.assign(run.prev, { mode: 'run', seg, s, x: 0, q: 0 }); update(0.001, true); post.render(scene, cam, 0.016); };
// Первый запуск: ступень качества подбираем здесь, под заставкой, а не на ходу. Рисуем самый тяжёлый вид, появление трассы, и меряем кадр
async function fit() {
  if (quality !== 'auto' || store.get('tier', null) !== null) return; const gl = renderer.getContext(), px = new Uint8Array(4), time = n => { const t = performance.now(); for (let i = 0; i < n; i++) post.render(scene, cam, 0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / n; };
  for (let i = 0; i < 3 && tier < TIERS.length - 1; i++) { await breathe('Dimming the lamps'); look(0, -1.6, BED.s); time(6); const ms = [time(4), time(4), time(4)].sort((x, y) => x - y)[1]; if (ms < 20) break; prog = tier = Math.min(TIERS.length - 1, tier + (ms > 45 ? 2 : 1)); applyQuality(); }
  store.set('tier', tier);
}
async function preload() {
  for (const t of [-2.4, -1.6]) look(0, t, BED.s); for (let z = 0; z < ZONES.length; z++) { await breathe('Walking the route'); look(course.segs.findIndex(g => g.zone === z), 1); }
  await breathe('Eyeing the tree'); look(course.segs.length - 1, 1, 60); run.over = true; fin.start(pos, fwd); for (const t of [0.9, 3.6]) { while (fin.t < t) update(1 / 30); post.render(scene, cam, 0.016); }
  stepPuffs(20); for (const id of ['big', 'note']) $(id).classList.remove('on'); shake = 0;
}
await breathe('Turning off the lights'); applyQuality(); reset(); show('menu'); update(0.016, true); await fit(); mirror(); await preload(); try { snd.prepare(); } catch { /* без звука тоже можно играть */ } reset(); show('menu'); update(0.016, true); post.render(scene, cam, 0.016); $('loading').classList.add('off'); setTimeout(() => $('loading')?.remove(), 800); requestAnimationFrame(loop);
window.tyg = { snd, update, cat, course, world, track, scene, cam, renderer, post, THREE, st, get run() { return run; }, get mode() { return mode; }, get tier() { return tier; }, begin: () => begin(true), wake: () => begin(), goHome, fin, show, probe, get homeT() { return homeT; }, manual: () => { manual = true; }, setTier: t => { quality = 'custom'; tier = t; applyQuality(); }, demo: (on = true) => { demo = on; }, free: (p, t, f = 60) => { freeCam = p ? { p, t, f } : null; }, tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); post.render(scene, cam, dt); }, goto(seg, s) { run.time = Math.max(run.time, 1); run.count = 0; run.seg = seg; run.s = s; run.x = 0; run.v = 37; run.mode = 'run'; this.skip(0.02); }, skip(sec) { const was = snd.fxOn; for (let t = 0; t < sec; t += STEP) run.step(STEP, input()); run.events.length = 0; $('note').classList.remove('on'); zoneNow = -1; update(1 / 60, true); snd.fxOn = was; } };
