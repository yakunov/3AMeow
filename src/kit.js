// Строитель предметов: всё в зоне сливается в одну сетку с одним материалом, фактуру выбирает номер в вершине.
import * as THREE from 'three';
import { tune, G, seeded, shader } from './mat.js';
import { HOLE } from './course.js';

export const M = { plain: 0, wood: 1, cloth: 2, gloss: 3, metal: 4, brick: 5, leaf: 6, glow: 7, ground: 8, tile: 9, wall: 10, car: 11, paper: 12, rope: 13, city: 14, gift: 15, candy: 16 };
const ROUGH = [0.6, 0.55, 0.92, 0.16, 0.3, 0.9, 0.75, 1, 0.95, 0.28, 0.92, 0.22, 0.8, 0.9, 0.9];
const c3 = new THREE.Color(), v = new THREE.Vector3(), n3 = new THREE.Matrix3(), PI = Math.PI;

export class Builder {
  constructor(seed = 1) { this.p = []; this.n = []; this.c = []; this.m = []; this.l = []; this.i = []; this.T = new THREE.Matrix4(); this.stack = []; this.rnd = seeded(seed); this.use(0, 0xffffff); }
  use(id, color, rough, param = 1) { this.id = id; c3.set(color); this.col = [c3.r, c3.g, c3.b]; this.ro = rough ?? ROUGH[id]; this.pa = param; return this; }
  // вложенная система координат: at(x,y,z, поворот, масштаб, fn)
  at(x, y, z, r, s, fn) { if (typeof r === 'function') { fn = r; r = 0; s = 1; } else if (typeof s === 'function') { fn = s; s = 1; } const e = Array.isArray(r) ? r : [0, r, 0]; this.stack.push(this.T.clone()); this.T.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[1], e[2], 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s))); fn(this); this.T = this.stack.pop(); return this; }
  raw(P, N, I, tint) {                                                // P, N - плоские массивы
    const o = this.p.length / 3; n3.getNormalMatrix(this.T);
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(this.T); this.p.push(v.x, v.y, v.z); v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(n3).normalize(); this.n.push(v.x, v.y, v.z); this.l.push(P[i], P[i + 1], P[i + 2]); const k = tint ? tint(P[i], P[i + 1], P[i + 2]) : 1; this.c.push(this.col[0] * k, this.col[1] * k, this.col[2] * k); this.m.push(this.id, this.ro, this.pa); }
    const flip = this.T.determinant() < 0; for (let i = 0; i < I.length; i += 3) flip ? this.i.push(o + I[i], o + I[i + 2], o + I[i + 1]) : this.i.push(o + I[i], o + I[i + 1], o + I[i + 2]); return this;
  }
  geo(g) { const q = g.index ? g : g.clone(); let I = q.index?.array; if (!I) I = Array.from({ length: q.attributes.position.count }, (_, i) => i); return this.raw(q.attributes.position.array, q.attributes.normal.array, I); }
  // коробка с фаской: x,z - центр, y - низ. Нормали граней плоские, фаска ловит блик
  box(x, y, z, w, h, d, r = Math.min(w, h, d) * 0.12) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49); const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], id = {}; y += h / 2;
    for (let f = 0; f < 3; f++) for (const s of [1, -1]) for (const a of [1, -1]) for (const b of [1, -1]) { const u = (f + 1) % 3, w2 = (f + 2) % 3, q = []; q[f] = s * H[f]; q[u] = a * (H[u] - r); q[w2] = b * (H[w2] - r); const sg = []; sg[f] = s; sg[u] = a; sg[w2] = b; id[f + sg.join()] = P.length / 3; P.push(q[0] + x, q[1] + y, q[2] + z); const n = [0, 0, 0]; n[f] = s; N.push(...n); }
    const g = (f, s) => id[f + s.join()], tri = (a, b, c) => { const p = i => new THREE.Vector3(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z), A = p(a), Bv = p(b), C = p(c), n = Bv.clone().sub(A).cross(C.clone().sub(A)); n.dot(A.add(Bv).add(C)) > 0 ? I.push(a, b, c) : I.push(a, c, b); }, S = [1, -1];
    for (let f = 0; f < 3; f++) for (const s of S) { const u = (f + 1) % 3, w2 = (f + 2) % 3, q = (a, b) => { const t = []; t[f] = s; t[u] = a; t[w2] = b; return g(f, t); }; tri(q(1, 1), q(1, -1), q(-1, 1)); tri(q(-1, 1), q(1, -1), q(-1, -1)); }
    if (r > 1e-4) { for (let e = 0; e < 3; e++) for (const a of S) for (const b of S) { const u = (e + 1) % 3, w2 = (e + 2) % 3, q = (f, k) => { const t = []; t[e] = k; t[u] = a; t[w2] = b; return g(f, t); }; tri(q(u, 1), q(u, -1), q(w2, 1)); tri(q(w2, 1), q(u, -1), q(w2, -1)); } for (const a of S) for (const b of S) for (const c of S) tri(g(0, [a, b, c]), g(1, [a, b, c]), g(2, [a, b, c])); }
    return this.raw(P, N, I);
  }
  // тело вращения: профиль [радиус, высота] снизу вверх; острые углы остаются острыми
  lathe(x, y, z, prof, seg = 24, a0 = 0, a1 = PI * 2) {
    const P = [], N = [], I = [], k = prof.length, nn = []; for (let i = 0; i < k - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; nn.push([dy / l, -dr / l]); }
    for (let i = 0; i < k - 1; i++) {
      const sm = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > 0.75 ? [a[0] + b[0], a[1] + b[1]] : null), na = sm(nn[i], nn[i - 1]) || nn[i], nb = sm(nn[i], nn[i + 1]) || nn[i], o = P.length / 3;
      for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, s = Math.sin(a), c = Math.cos(a); for (const [q, m] of [[prof[i], na], [prof[i + 1], nb]]) { const l = Math.hypot(...m) || 1; P.push(x + q[0] * s, y + q[1], z + q[0] * c); N.push(m[0] / l * s, m[1] / l, m[0] / l * c); } }
      for (let j = 0; j < seg; j++) { const a = o + j * 2; if (prof[i][0] > 1e-5) I.push(a, a + 2, a + 1); if (prof[i + 1][0] > 1e-5) I.push(a + 1, a + 2, a + 3); }
    } return this.raw(P, N, I);
  }
  cyl(x, y, z, r0, r1, h, seg = 20, b = Math.min(r0 || r1, r1 || r0, h) * 0.12) { return this.lathe(x, y, z, [[0, 0], [Math.max(0, r0 - b), 0], [r0, b], [r1, h - b], [Math.max(0, r1 - b), h], [0, h]], seg); }
  ball(x, y, z, r, sx = 1, sy = 1, sz = 1, d = 20) { const g = new THREE.SphereGeometry(r, d, Math.ceil(d * 0.65)); g.scale(sx, sy, sz); g.computeVertexNormals(); g.translate(x, y, z); return this.geo(g); }
  tube(pts, r, seg = pts.length * 5, rad = 8, closed = false) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, rad, closed); return this.geo(g); }
  // мягкий лист: f(u,v) -> [x,y,z], u,v от 0 до 1; двусторонний, если two
  sheet(nu, nv, f, two = false) {
    const P = [], N = [], I = [], at = (i, j) => { const a = f(i / nu, j / nv); return a; }; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...at(i, j));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.raw(P, g.attributes.normal.array, I); if (two) this.raw(P, g.attributes.normal.array.map(q => -q), I.flatMap((_, k) => (k % 3 ? [] : [I[k], I[k + 2], I[k + 1]]))); return this;
  }
  // плоская фигура толщиной d: контур [[x,y]...] в плоскости xy
  slab(pts, d, bev = 0.1, holes = []) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -d / 2 + bev); return this.geo(g); }
  // та же сетка кусками по клеткам: буферы вершин общие, индексы и границы свои, поэтому невидимое не рисуется
  chunks(mat, o = {}, cell = 72, own = null) {      // own(x, z) - треугольники, которые идут отдельным куском .own
    const whole = this.build(mat, o), g0 = whole.geometry, P = this.p, I = this.i, cells = new Map(), out = new THREE.Group();
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, k = own?.(x, z) ? 'own' : Math.floor(x / cell) * 1000 + Math.floor(z / cell); let q = cells.get(k); if (!q) cells.set(k, q = []); q.push(I[i], I[i + 1], I[i + 2]); }
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const [k, q] of cells) { const g = new THREE.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(q); box.makeEmpty(); for (const i of q) box.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); g.boundingBox = box.clone(); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.castShadow = whole.castShadow; m.receiveShadow = whole.receiveShadow; m.own = k === 'own'; out.add(m); }
    return out;
  }
  build(mat, { cast = true, receive = true } = {}) {
    const g = new THREE.BufferGeometry(), f = (k, a) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), 3)); f('position', this.p); f('normal', this.n); f('color', this.c); f('aM', this.m); f('aL', this.l); g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}

// окна, через которые луна светит в комнаты: [плоскость x, z0, z1, y0, y1]
export const WINDOWS = [[104, 46, 130, 20, 88], [104, 206, 242, 36, 70], [104, 286, 336, 40, 68], [104, -58, 8, 20, 88]];
export const MOON = new THREE.Vector3(-0.72, 0.56, -0.38).normalize();
const GOBO = `float goboMoon(vec3 p){
  if(p.y<-41.){vec3 L=vec3(${MOON.x.toFixed(4)},${MOON.y.toFixed(4)},${MOON.z.toFixed(4)});vec2 c=vec2(${HOLE.x.toFixed(1)},${HOLE.z.toFixed(1)});float a=length((p+L*((${HOLE.y.toFixed(1)}-p.y)/L.y)).xz-c),b=length((p+L*((-46.-p.y)/L.y)).xz-c);return p.y>-46.?0.:smoothstep(${HOLE.r.toFixed(1)},${(HOLE.r-1.5).toFixed(1)},max(a,b))*1.6;}
  if(p.x<104.5||p.y<-2.||p.y>116.||p.z<-80.||p.z>388.||p.x>(p.z<200.?462.:396.))return 1.;
  float g=0.;vec3 L=vec3(${MOON.x.toFixed(4)},${MOON.y.toFixed(4)},${MOON.z.toFixed(4)});
  ${WINDOWS.map(([x, z0, z1, y0, y1]) => `{vec3 q=p+L*((${x.toFixed(1)}-p.x)/L.x);vec2 u=(q.zy-vec2(${z0.toFixed(1)},${y0.toFixed(1)}))/vec2(${(z1 - z0).toFixed(1)},${(y1 - y0).toFixed(1)});vec2 e=vec2(.03,.04);vec2 b=smoothstep(vec2(0.),e,u)*smoothstep(vec2(0.),e,1.-u);b*=smoothstep(.010,.035,abs(u.x-.5))*vec2(1.,smoothstep(.008,.03,abs(u.y-.68))).y;g=max(g,b.x*b.y);}`).join('\n  ')}
  return mix(.02,1.35,g);}`;
export const BODY = `
  int id=int(vM.x+.5);roughnessFactor=vM.y;float pr=vM.z;vec4 nz=tri(vW*.021,wn),nf=tri(vW*.17,wn);vec3 q=vL;
  if(id==0){diffuseColor.rgb*=.93+.14*nz.r;roughnessFactor*=.85+.3*nf.g;}
  else if(id==1){float a=(q.x+q.y*.7)*pr;vec4 g=texture2D(uNoise,vec2(a*.055,q.z*pr*.0065)),g2=texture2D(uNoise,vec2(a*.62,q.z*pr*.012));float r=.5+.5*sin(a*1.6+g.r*22.)*smoothstep(1.6,.4,fwidth(a*1.6));diffuseColor.rgb*=mix(vec3(.62,.55,.48),vec3(1.12,1.08,1.02),.25+.45*r*g.g+.45*g2.r);roughnessFactor*=.75+.5*g2.g;wn=bump(wn,vW,g2.r*.05);}
  else if(id==2){vec2 u=face(q,abs(wn))*pr*15.;float fw=max(length(fwidth(u)),1e-4),w=sin(u.x)*sin(u.y)*smoothstep(1.4,.35,fw);diffuseColor.rgb*=.86+.22*nf.r+.13*w;wn=bump(wn,vW,w*.012/pr+nf.g*.04*smoothstep(3.,.8,fw/pr*.07));float nv=1.-max(dot(wn,normalize(cameraPosition-vW)),0.);glow+=diffuseColor.rgb*pow(max(nv,0.),3.)*.10;}
  else if(id==3){roughnessFactor*=.8+.5*nz.g;diffuseColor.rgb*=.95+.1*nz.r;}
  else if(id==4){metalnessFactor=.95;roughnessFactor*=.7+.7*nf.r;}
  else if(id==5){vec2 u=face(vW,wn)/vec2(7.4,2.5)*pr;float row=floor(u.y);u.x+=mod(row,2.)*.5;vec2 c=floor(u),f=fract(u),fw=fwidth(face(vW,wn)/vec2(7.4,2.5)*pr);float far=smoothstep(.5,.12,max(fw.x,fw.y));vec2 e=smoothstep(vec2(.0),vec2(.035,.10)+fw,f)*smoothstep(vec2(.0),vec2(.035,.10)+fw,1.-f);float b=mix(.8,e.x*e.y,far),h=hash2(c+.5);diffuseColor.rgb=mix(vec3(.30,.28,.27)*(.7+.5*nf.r),diffuseColor.rgb*(.62+.62*mix(.5,h,far)+.25*(nf.g-.5)),b);wn=bump(wn,vW,(b*.22+nf.r*.10)*far);}
  else if(id==6){float nv=1.-abs(dot(wn,normalize(cameraPosition-vW)));diffuseColor.rgb*=.70+.65*nz.g*nf.r*1.6;glow+=diffuseColor.rgb*vec3(.10,.16,.12)*pow(max(nv,0.),2.)*pr;}
  else if(id==7){glow=diffuseColor.rgb*pr;diffuseColor.rgb*=.1;}
  else if(id==8){diffuseColor.rgb*=.62+.55*nz.r*1.1+.30*(nf.b-.4);wn=bump(wn,vW,nf.b*.22*pr);}
  else if(id==9){vec2 u0=face(vW,wn)/pr,fw=fwidth(u0),f=fract(u0),c=floor(u0);vec2 e=smoothstep(vec2(.012),vec2(.03)+fw,f)*smoothstep(vec2(.012),vec2(.03)+fw,1.-f);float b=e.x*e.y;diffuseColor.rgb*=mix(vec3(.45),vec3(.9+.18*hash2(c+.5)),b);roughnessFactor=mix(.9,roughnessFactor,b);wn=bump(wn,vW,b*.12);}
  else if(id==10){vec2 u=face(vW,wn);float st=smoothstep(.45,.55,abs(fract(u.x/11.)-.5)*2.);float fw=fwidth(u.x/11.);st=mix(st,.5,smoothstep(.2,.6,fw));diffuseColor.rgb*=.90+.12*nz.r+pr*.10*(st-.5)*step(abs(wn.y),.5);}
  else if(id==11){metalnessFactor=.55;float s=step(.86,texture2D(uNoise,face(vW,wn)*.9).g);diffuseColor.rgb*=1.+s*.3;float nv=1.-max(dot(wn,normalize(cameraPosition-vW)),0.);glow+=vec3(.05,.07,.13)*pow(max(nv,0.),4.);}
  else if(id==12){float l=sin((q.y+q.x*.0)*pr*9.);diffuseColor.rgb*=.92+.08*l*smoothstep(1.5,.5,fwidth(q.y*pr*9.))+.06*(nf.r-.5);}
  else if(id==14){vec2 u=face(vW,wn)/vec2(15.,17.)*pr,c=floor(u),f=fract(u);float h=hash2(c+floor(vW.xz/200.)*3.1),fw=max(fwidth(u.x),fwidth(u.y)),w=smoothstep(.24-fw,.27,f.x)*smoothstep(.76+fw,.73,f.x)*smoothstep(.22-fw,.26,f.y)*smoothstep(.80+fw,.76,f.y)*step(abs(wn.y),.4);float on=step(.70,h);diffuseColor.rgb*=mix(.85+.2*nz.r,.25,w);glow+=w*on*mix(vec3(1.,.55,.20),mix(vec3(1.,.78,.45),vec3(.45,.65,1.),step(.95,h)),fract(h*37.))*(.7+1.9*fract(h*91.));roughnessFactor=mix(.9,.12,w);}
  else if(id==15){vec2 u=face(q,normalize(cross(dFdx(q),dFdy(q))));float k=floor(pr),fw=fwidth(u.x)+fwidth(u.y),m=0.;
    if(k<1.5)m=smoothstep(.5-fw*.5,.5+fw*.5,abs(fract((u.x+u.y)*.22)-.5)*2.);else if(k<2.5){vec2 c=fract(u*.42+vec2(0.,.5*mod(floor(u.x*.42),2.)))-.5;m=smoothstep(.24+fw*.3,.20,length(c));}
    else if(k<3.5){vec2 c=fract(u*.30)-.5;float a=atan(c.y,c.x),r=length(c);m=smoothstep(.05+fw*.2,.02,abs(sin(a*3.))*r)*smoothstep(.40,.36,r);}else{vec2 c=abs(fract(u*.26)-.5);m=max(smoothstep(.10+fw*.2,.07,c.x),smoothstep(.10+fw*.2,.07,c.y))*.6;}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.84,.62),m*.85);roughnessFactor=mix(.42,.30,m);}
  else if(id==16){float l=pr>1.5?q.z*2.4+atan(q.y-1.05,abs(q.x)-5.3):q.y*9.+atan(q.z,q.x+.02)*1.2,s=sin(l),fw=fwidth(pr>1.5?q.z*2.4:q.y*9.);diffuseColor.rgb=mix(vec3(.93,.90,.86),vec3(.62,.02,.03),smoothstep(-fw,fw,s));}
  else {float w=sin((q.y*1.+q.x*.4+q.z*.4)*pr*5.);float fw=fwidth(q.y*pr*5.);w*=smoothstep(2.,.5,fw);diffuseColor.rgb*=.82+.18*w+.2*(nf.r-.5);wn=bump(wn,vW,w*.10/pr);}
  float cd=length(vW.xz-uCat.xz),ch=uCat.y-vW.y;if(ch>-.4)gAO*=1.-.62*smoothstep(2.6,.3,cd/uCatR)*exp(-max(ch,0.)*.42/uCatR)*uCat.w;gMoon=goboMoon(vW+wn*.3);`;

// материал набора: луна в комнатах проходит только через окна
export function kitMaterial(o = {}) {
  const m = tune(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: o.side ?? THREE.FrontSide }), { key: 'kit' + (o.key || ''), vpars: 'attribute vec3 aM;attribute vec3 aL;varying vec3 vM;varying vec3 vL;' + (o.vpars || ''), vert: 'vM=aM;vL=aL;' + (o.vert || ''), pars: 'varying vec3 vM;varying vec3 vL;' + GOBO + 'float gMoon=1.;' + (o.pars || ''), body: BODY + (o.body || ''), uniforms: o.uniforms, mask: o.mask }); return moonlit(m);
}
export function moonlit(m) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev(s, r); const L = THREE.ShaderChunk.lights_fragment_begin, k = L.indexOf('#if ( NUM_DIR_LIGHTS'); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', L.slice(0, k) + L.slice(k).replaceAll('RE_Direct( directLight', 'directLight.color*=gMoon;RE_Direct( directLight')); }; return m;
}
export { GOBO };
export const glassMaterial = () => tune(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6 }), { key: 'glass', body: 'float nv=1.-abs(dot(wn,normalize(cameraPosition-vW)));diffuseColor.a=mix(.10,.62,pow(max(nv,0.),2.5));' });

// световые конусы и пятна под лампами: дешёвое свечение там, куда не хватает настоящих источников
export class Beams {
  constructor() { this.p = []; this.c = []; this.u = []; this.i = []; }
  #put(P, U, I, color, k) { const o = this.p.length / 3, c = new THREE.Color(color).multiplyScalar(k); this.p.push(...P); for (let i = 0; i < P.length / 3; i++) this.c.push(c.r, c.g, c.b); this.u.push(...U); for (const q of I) this.i.push(o + q); }
  // конус вниз от (x,y,z): радиусы вверху и внизу, высота; lean - сдвиг низа
  cone(x, y, z, r0, r1, h, color, k = 0.1, lean = [0, 0]) { const P = [], U = [], I = [], n = 28; for (let j = 0; j <= n; j++) { const a = j / n * PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(x + c * r0, y, z + s * r0, x + lean[0] + c * r1, y - h, z + lean[1] + s * r1); U.push(0, 0, a, 1, 0, a); if (j) { const o = j * 2; I.push(o - 2, o, o - 1, o, o + 1, o - 1); } } this.#put(P, U, I, color, k); }
  pool(x, y, z, r, color, k = 0.1, sz = 1) { const P = [x, y, z], U = [0, 1, 0], I = [], n = 32; for (let j = 0; j <= n; j++) { const a = j / n * PI * 2; P.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r * sz); U.push(1, 1, a); if (j) I.push(0, j + 1, j); } this.#put(P, U, I, color, k); }
  build() {
    const g = new THREE.BufferGeometry(), f = (k, a) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); f('position', this.p); f('aC', this.c); f('aU', this.u); g.setIndex(this.i);
    const m = new THREE.Mesh(g, BEAM); m.renderOrder = 4; m.frustumCulled = false; return m;
  }
}
// aU.y = 0 у конуса (aU.x - вдоль луча), 1 у пятна (aU.x - от центра)
const BEAM = shader('attribute vec3 aC;attribute vec3 aU;varying vec3 vC;varying vec3 vU;varying vec3 vW;void main(){vC=aC;vU=aU;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', `varying vec3 vC;varying vec3 vU;varying vec3 vW;void main(){float a;
  if(vU.y>.5){a=pow(max(1.-vU.x,0.),1.6);}else{vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float f=abs(dot(n,normalize(cameraPosition-vW)));a=pow(1.-vU.x,1.7)*pow(f,1.6)*(.8+.4*texture2D(uNoise,vW.xy*.012+uTime*.004).r);}
  float d=length(cameraPosition-vW);a*=smoothstep(3.,16.,d)*exp(-pow(d*uFog.w,1.25));gl_FragColor=vec4(vC*a,0.);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
const ROOM = [0, 1, 2, 3, 2, 2, 0];                                  // какие зоны делят свет: улица, сад и крыша вместе, в конце снова гостиная

// тёплые и холодные лампы сцены: свет выбирается по близости к коту
export class Lamps {
  constructor(scene, n = 5) { this.list = []; this.pool = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 90, 1.35); l.src = null; scene.add(l); return l; }); }
  limit(n) { this.n = n; this.pool.forEach((l, i) => { l.visible = i < n; if (i >= n) l.src = null; }); }
  add(x, y, z, color, power, range = 90, flick = 0) { this.list.push({ p: new THREE.Vector3(x, y, z), c: new THREE.Color(color), power, range, flick, on: 0, k: this.list.length }); }
  update(pos, dt, t, snap, z = 0, list = []) {                                    // лампы улицы не просвечивают сквозь стены комнат
    const near = this.list.filter(l => ROOM[l.z] === ROOM[z] || z === 3 && list.includes(l.z)).map(l => [l.p.distanceTo(pos) / l.range, l]).filter(q => q[0] < 1.9).sort((a, b) => a[0] - b[0]).slice(0, this.n ?? this.pool.length).map(q => q[1]);
    for (const l of this.pool) if (l.src && !near.includes(l.src)) { l.src.on = snap ? 0 : Math.max(0, l.src.on - dt * 6); if (l.src.on === 0) l.src = null; }
    for (const s of near) if (!this.pool.some(l => l.src === s)) { const l = this.pool.find(q => q.visible && !q.src); if (l) { l.src = s; s.on = 0; } }
    for (const l of this.pool) { const s = l.src; if (!s) { l.intensity = 0; continue; } if (near.includes(s)) s.on = snap ? 1 : Math.min(1, s.on + dt * 5); const f = s.flick === 1 ? 0.78 + 0.22 * Math.sin(t * 7 + Math.sin(t * 3.1) * 3) : s.flick === 2 ? (Math.sin(t * 6.3) > 0 ? 1 : 0.05) : 1; l.position.copy(s.p); l.color.copy(s.c); l.distance = s.range * 1.7; l.intensity = s.power * (s.z < 2 ? 0.36 : 1) * s.on * f; }
  }
}

