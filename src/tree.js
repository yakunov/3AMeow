// Новогодняя ёлка из настоящих веточек: ствол, ветви мутовками, на них побеги с отдельными иголками. Свет гирлянды считается у каждой иголки от ближайшей лампочки.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tune, shader, seeded, clamp, lerp, smooth } from './mat.js';
import { M } from './kit.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = h => new THREE.Color(h);
const HALF = 0.05, TWK = 'uniform float uLit;float twk(float p){return uLit*(p<1.?1.:.25+.75*smoothstep(-.5,.5,sin(uTime*1.1+p*1.7)));}';
const uLit = { value: 1 }, uFloor = { value: -99 };                    // яркость гирлянды; высота пола, о который сминаются ветки упавшей ёлки
export const uPix = { value: 0.001 }, uWide = { value: 1 };            // размер точки экрана на единицу дальности; утолщение иголок, когда их меньше
export const RED = 0xc8141e, GOLD = 0xf0a828, TEAL = 0x0f8f8a, SILVER = 0xdfe6f2, COPPER = 0xe0662a, PLUM = 0x7a1f5c;

// ветки ниже пола не уходят под него, а расплющиваются и расходятся в стороны
const crush = mat => { const prev = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { prev(s, r); s.uniforms.uFloor = uFloor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFloor;').replace('#include <project_vertex>', `#include <project_vertex>
  if(uFloor>-90.){vec4 q=modelMatrix*instanceMatrix*vec4(transformed,1.);float d=q.y-uFloor-6.;if(d<0.){q.y=uFloor+6.*exp(d/6.);vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;q.z+=sign(q.z-o.z)*min(-d,30.)*.28;mvPosition=viewMatrix*q;gl_Position=projectionMatrix*mvPosition;}}`); }; const key = mat.customProgramCacheKey; mat.customProgramCacheKey = () => key() + '#c'; return mat; };

// побег длиной около 6: стебель и иголки вокруг него. Порядок иголок случайный, поэтому можно рисовать только часть
function sprigGeometry(n = 150, seed = 3) {
  const r = seeded(seed), P = [], N = [], S = [], T = [], put = (p, nn, s, t) => { P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); S.push(s.x, s.y, s.z); T.push(t); }, O = V();
  const stem = z => V(0, 0.012 * z * z, z); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const a = i / 3 * TAU, b = (i + 1) / 3 * TAU, z0 = k * 1.9 - 0.3, z1 = z0 + 1.9, w = z => 0.11 * (1 - z / 7.5), c = (q, z) => stem(z).add(V(Math.cos(q) * w(z), Math.sin(q) * w(z), 0)), A = c(a, z0), B = c(b, z0), D = c(a, z1), E = c(b, z1), nn = V(Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0); for (const p of [A, B, D, D, B, E]) put(p, nn, O, -1); }
  const L = []; for (let i = 0; i < n; i++) L.push([(i + r()) / n, i * 2.39996 + r() * 0.7]); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  for (const [u, a] of L) {
    const z = -0.2 + u * 5.5, o = stem(z), rad = V(Math.cos(a), Math.sin(a) * 0.72 + 0.16, 0).normalize(), fwd = lerp(0.62, 1.5, smooth(0.8, 1, u)) + (r() - 0.5) * 0.3, d = rad.clone().addScaledVector(V(0, 0, 1), fwd).normalize(), l = (1.12 + r() * 0.36) * lerp(1, 0.78, u * u);
    const w = V().crossVectors(d, rad).normalize().applyAxisAngle(d, (r() - 0.5) * 2.2).multiplyScalar(HALF), b = o.addScaledVector(rad, 0.05), tip = b.clone().addScaledVector(d, l); tip.y += 0.05 * l, put(b.clone().add(w), rad, w, 0); put(b.clone().sub(w), rad, w.clone().negate(), 0); put(tip, rad, O, 1);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['aSide', S, 3], ['aT', T, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.userData = { stem: 54, needles: n }; return g;
}
const SPRIG = sprigGeometry();
const needleMat = () => crush(tune(new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide, envMapIntensity: 0.5 }), { key: 'fir', uniforms: { uPix, uWide, uLit },
  vpars: 'attribute vec3 aSide;attribute float aT;attribute vec4 aCol;attribute vec4 aB;attribute vec3 aBc;attribute vec3 aGl;uniform float uPix;uniform float uWide;varying float vT;varying vec4 vCol;varying vec3 vNw;varying vec3 vP;varying vec4 vB;varying vec3 vBc;varying vec3 vGl;',
  vert: `vec4 iw=modelMatrix*instanceMatrix*vec4(position,1.);float di=distance(iw.xyz,cameraPosition),wd=clamp(.40*di*uPix/${HALF.toFixed(3)},1.,3.6)*uWide;transformed+=aSide*(wd-1.);
    vT=aT;vCol=aCol;vB=aB;vBc=aBc;vGl=aGl;vP=(instanceMatrix*vec4(position,1.)).xyz;vec3 ou=normalize(vec3(vP.x,length(vP.xz)*.45,vP.z)+1e-4);vNw=normalize(mat3(modelMatrix)*(normalize(mat3(instanceMatrix)*normal)*.75+ou*.7*step(0.,aCol.a)));`,
  pars: TWK + 'varying float vT;varying vec4 vCol;varying vec3 vNw;varying vec3 vP;varying vec4 vB;varying vec3 vBc;varying vec3 vGl;',
  body: `wn=normalize(vNw);float ao=abs(vCol.a);vec3 ba=vT<0.?vec3(.10,.055,.03):vCol.rgb*mix(.55,1.35,vT);diffuseColor.rgb=ba*mix(.30,1.,ao);gAO=mix(.25,1.,ao);
    float dd=distance(vP,vB.xyz);glow+=(ba+vec3(.012,.010,.006))*(vBc*twk(vB.w)*9./(1.+dd*dd*.75)+vGl*uLit);
    float nv=1.-abs(dot(wn,normalize(cameraPosition-vW)));glow+=ba*vec3(.10,.14,.17)*nv*nv*ao;` }));
const bulbMat = () => shader('attribute vec4 aB;varying vec3 vC;varying vec3 vN;varying vec3 vV;' + TWK + 'void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vC=aB.rgb*twk(aB.w);vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', 'varying vec3 vC;varying vec3 vN;varying vec3 vV;void main(){float f=max(dot(normalize(vN),normalize(vV)),0.);gl_FragColor=vec4(vC*mix(1.8,6.5,f*f)+vec3(1.3,1.,.6)*pow(f,9.)*dot(vC,vec3(.5)),1.);}', { uniforms: { uLit } });
// стеклянные шары: 0 - зеркальный, 1 - сатин, 2 - роспись, 3 - блёстки
const ballMat = () => tune(new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.1 }), { key: 'bauble', vpars: 'attribute float aK;varying float vK;', vert: 'vK=aK;', pars: 'varying float vK;', body: `
  vec3 o=normalize(vO);float an=atan(o.x,o.z);if(vK>.5&&vK<1.5)roughnessFactor=.44;
  else if(vK>1.5&&vK<2.5){float zz=abs(fract(an*12./6.28318)-.5)*.34,fw=fwidth(o.y)*1.2,m=smoothstep(.035+fw,.02,abs(o.y-zz+.085)),b=smoothstep(.022+fw,.012,abs(abs(o.y)-.30)),dt=smoothstep(.055+fw,.04,length(vec2((fract(an*12./6.28318+.5)-.5)*.523*sqrt(max(1.-o.y*o.y,0.)),o.y-.20)));float k=max(m,max(b,dt));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.86,.62),k);roughnessFactor=mix(.10,.5,k);metalnessFactor=mix(1.,.2,k);}
  else if(vK>2.5){vec4 t=tri(o*3.1,o),t2=tri(o*7.7,o);wn=normalize(wn+(vec3(t.g,t2.r,t2.g)-.5)*1.5);roughnessFactor=.25;}
  float nv=1.-max(dot(wn,normalize(cameraPosition-vW)),0.);glow+=diffuseColor.rgb*vec3(1.,.72,.42)*(.035+.10*pow(nv,3.));` });

// Лёгкая хвоя. Тот же побег с настоящими иголками один раз фотографируется под дюжиной углов к своей оси, а на ёлке вместо 168 треугольников
// стоит один прямоугольник: он всегда повёрнут к камере вокруг оси побега и показывает снимок с нужного угла. Форма ёлки и места побегов те же.
const COLS = 4, ANG = 12, VAR = 2, ROWS = ANG * VAR / COLS, WX = 1.7, WL = 3.6, MID = 3.0, uAtlas = { value: null }, wl = th => WL * Math.sin(th) + WX * Math.abs(Math.cos(th));
export function bakeSprigs(renderer, cell = 512) {
  const rt = new THREE.WebGLRenderTarget(COLS * cell, ROWS * cell / 2, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true }), cam = new THREE.OrthographicCamera(), sc = new THREE.Scene(), was = renderer.getRenderTarget(), auto = renderer.autoClear, cc = renderer.getClearColor(C(0)), ca = renderer.getClearAlpha();
  // красный и зелёный - наклон иголки, синий - тон от стебля к кончику, прозрачность - где есть хвоя
  const mesh = new THREE.Mesh(SPRIG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute float aT;varying float vT;varying float vD;varying vec3 vN;void main(){vT=aT;vD=dot(position-vec3(0.,.12,3.),vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z))*.35;vN=mat3(viewMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vT;varying float vD;varying vec3 vN;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(n.xy*.5+.5,vT<0.?0.:(.3+.7*vT)*mix(.45,1.,smoothstep(-1.,.7,n.z+vD)),1.);}' })); mesh.frustumCulled = false; sc.add(mesh);
  renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear();
  for (let i = 0; i < ANG * VAR; i++) {
    const th = (i % ANG + 0.5) / ANG * Math.PI, ph = i < ANG ? 0.5 : 2.2, v = V(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)), x = V().crossVectors(V(0, 0, 1), v).normalize(), y = V().crossVectors(v, x), h = wl(th);
    cam.matrixAutoUpdate = false; cam.matrix.makeBasis(y, x.clone().negate(), v).setPosition(V(0, 0.12, MID).addScaledVector(v, 10)); cam.matrixWorldNeedsUpdate = true; Object.assign(cam, { left: -h, right: h, top: WX, bottom: -WX, near: 0.1, far: 20 }); cam.updateProjectionMatrix();
    rt.viewport.set(i % COLS * cell, Math.floor(i / COLS) * cell / 2, cell, cell / 2); renderer.setRenderTarget(rt); renderer.render(sc, cam);
  }
  renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(cc, ca); mesh.material.dispose(); uAtlas.value?.dispose(); uAtlas.value = rt.texture;
}
const cardMat = lite => {
  const mat = tune(lite ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.62, envMapIntensity: 0.5, alphaToCoverage: true }), { key: 'fircard' + (lite ? 'L' : ''), uniforms: { uAtlas, uLit, uFloor },
    vpars: `attribute vec4 aP;attribute vec4 aA;attribute vec4 aCol;attribute vec4 aB;attribute vec3 aBc;attribute vec3 aGl;uniform float uFloor;varying vec2 vUv2;varying vec2 vR;varying vec4 vCol;varying vec3 vOu;varying vec3 vB;varying vec3 vBc;varying vec3 vGl;${TWK}
      vec3 crush(vec3 q,float z){if(uFloor>-90.){float d=q.y-uFloor-6.;if(d<0.){q.y=uFloor+6.*exp(d/6.);q.z+=sign(q.z-z)*min(-d,30.)*.28;}}return q;}`,
    pars: 'uniform sampler2D uAtlas;varying vec2 vUv2;varying vec2 vR;varying vec4 vCol;varying vec3 vOu;varying vec3 vB;varying vec3 vBc;varying vec3 vGl;vec3 cardN;float cardT;',
    body: `vec3 bn=vec3(vR.x*cardN.x+vR.y*cardN.y,-vR.y*cardN.x+vR.x*cardN.y,cardN.z);wn=normalize((vec4(bn,0.)*viewMatrix).xyz*.75+vOu);float ao=vCol.a,st=smoothstep(.10,.22,cardT);vec3 ba=mix(vec3(.10,.055,.03),vCol.rgb*mix(.72,1.75,(cardT-.3)/.7),st);diffuseColor.rgb=ba*mix(.30,1.,ao)${lite ? "*1.35" : ""};gAO=mix(.25,1.,ao);
      vec3 rel=vB+wn*.5;glow+=(ba+vec3(.012,.010,.006))*(vBc/(1.+dot(rel,rel)*.75)+vGl);float nv=1.-abs(dot(wn,normalize(cameraPosition-vW)));glow+=ba*vec3(.10,.14,.17)*nv*nv*ao;` });
  const prev = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { prev(s, r);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,tu=normalize(modelMatrix[1].xyz),c0=(modelMatrix*vec4(aP.xyz,1.)).xyz,ax=mat3(modelMatrix)*aA.xyz*${MID.toFixed(1)}*aP.w,A=crush(c0-ax,o.z),B=crush(c0+ax,o.z),c=(A+B)*.5;
      vec3 a=(B-A)/max(length(B-A),1e-3),v=normalize(cameraPosition-c);float ct=dot(a,v),h=fract(dot(aP.xyz,vec3(3.17,5.31,7.73))),th=acos(clamp(ct,-1.,1.));
      float fr=min(floor(max(th/3.14159265*${ANG}.+(h-.5)*.6,0.)),${ANG - 1}.),tf=(fr+.5)/${ANG}.*3.14159265,hl=${WL}*sin(tf)+${WX}*abs(cos(tf)),id=fr+(fract(h*7.)<.5?0.:${ANG}.);
      vec3 x=normalize(cross(a,v)+vec3(1e-4,0.,0.)),y=cross(v,x);vec2 k=position.xy;
      // дальняя сторона ёлки закрыта ближней: эти побеги не рисуем
      vec3 rc=c-o;rc-=tu*dot(rc,tu);vec3 vf=normalize(v-tu*dot(v,tu)+1e-4);float bk=dot(rc,vf),lt=length(rc-vf*bk);float show=aA.w>0.&&uFloor<-90.&&bk<-.25*aA.w&&lt<.55*aA.w?0.:1.;
      vec3 w=c+(y*k.x*hl-x*k.y*${WX})*aP.w*show;w+=normalize(cameraPosition-w)*clamp(k.x*hl*ct/max(sqrt(max(1.-ct*ct,0.)),.35),-3.,3.)*aP.w*show;
      vUv2=(vec2(mod(id,${COLS}.),floor(id/${COLS}.))+k*.5+.5)/vec2(${COLS}.,${ROWS}.);vec3 vy=mat3(viewMatrix)*y;vR=normalize(vy.xy+1e-5);
      vCol=vec4(aCol.rgb,abs(aCol.a));vB=w-(modelMatrix*vec4(aB.xyz,1.)).xyz;vBc=aBc*twk(aB.w)*9.;vGl=aGl*uLit;vOu=mat3(modelMatrix)*normalize(vec3(aP.x,length(aP.xz)*.45,aP.z)+1e-4)*.7*step(0.,aCol.a);
      vec4 mvPosition=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(w,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{vec2 sz=vec2(textureSize(uAtlas,0)),dx=dFdx(vUv2*sz),dy=dFdy(vUv2*sz);float lod=clamp(.5*log2(max(dot(dx,dx),dot(dy,dy))),0.,4.);vec4 q=textureLod(uAtlas,vUv2,lod);float al=q.a;
      #ifdef ALPHA_TO_COVERAGE
      al=mix(clamp((al-.5)/max(fwidth(al),1e-3)+.5,0.,1.),clamp(al*1.12-.06,0.,1.),clamp(lod-.3,0.,1.));if(al<.04)discard;diffuseColor.a=al;
      #else
      if(al<.46-lod*.04)discard;
      #endif
      q.rgb/=max(q.a,.004);cardT=q.b;vec2 n2=q.rg*2.-1.;cardN=vec3(n2,sqrt(max(1.-dot(n2,n2),0.)));}`); };
  return mat;
};

// набор для хвойного убранства: ёлка, гирлянда на камине. Сначала складываем, потом finish() собирает всё в несколько вызовов
export class Fir {
  constructor(seed = 5) { this.rnd = seeded(seed); this.sprigs = []; this.bulbs = []; this.balls = []; this.beads = []; this.wires = []; this.root = new THREE.Group(); }
  sprig(p, dir, s = 1, ao = 1, up = UP) { const z = dir.clone().normalize(), x = V().crossVectors(up, z).normalize(), y = V().crossVectors(z, x); this.sprigs.push({ p: p.clone(), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (this.rnd() - 0.5) * 1.1)), s, ao }); }
  bulb(p, color, phase = 0, s = 1) { this.bulbs.push({ p: p.clone(), c: C(color), ph: phase, s }); }
  ball(p, r, color, kind = 0) { this.balls.push({ p: p.clone(), r, c: C(color), k: kind }); }
  finish(volume = true, card = false) {
    const m4 = new THREE.Matrix4(), S = this.sprigs, r = this.rnd, inst = (g, mat, n, cast) => { const m = new THREE.InstancedMesh(g, mat, n); m.castShadow = cast; m.receiveShadow = true; this.root.add(m); return m; }, attr = (g, k, a, s) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
    // хвоя
    const g = card ? new THREE.InstancedBufferGeometry() : SPRIG.clone(), col = [], B = [], Bc = [], Gl = [], P = [], A = [], c = C(0), near = this.bulbs; this.card = card;
    if (card) { S.sort((a, b) => b.ao - a.ao); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = S.length; this.mats = [cardMat(false), cardMat(true)]; this.needles = new THREE.Mesh(g, this.mats[0]); this.needles.receiveShadow = true; this.root.add(this.needles); } else this.needles = inst(g, needleMat(), S.length, false);
    S.forEach((s, i) => {
      if (card) { const d = V(0, 0, 1).applyQuaternion(s.q), q = V(0, 0.12, MID).multiplyScalar(s.s).applyQuaternion(s.q).add(s.p); P.push(q.x, q.y, q.z, s.s); A.push(d.x, d.y, d.z, this.env ? this.env(s.p.y) : 0); } else this.needles.setMatrixAt(i, m4.compose(s.p, s.q, V(s.s, s.s, s.s))); c.setRGB(0.028, 0.105, 0.046).lerp(C(0x3f8a4a), 0.10 + 0.30 * s.ao * r()).offsetHSL((r() - 0.5) * 0.035, 0, (r() - 0.5) * 0.02); col.push(c.r, c.g, c.b, volume ? s.ao : -s.ao);
      const mid = V(0, 0, 2.6 * s.s).applyQuaternion(s.q).add(s.p); let best = null, bd = 1e9; const gl = [0, 0, 0]; for (const b of near) { const d = b.p.distanceToSquared(mid); if (d > 420) continue; if (d < bd) { bd = d; best = b; } const k = 0.62 / (1 + d * 0.09); gl[0] += b.c.r * k; gl[1] += b.c.g * k; gl[2] += b.c.b * k; } const o = mix(0.25, 1, s.ao); Gl.push(gl[0] * o, gl[1] * o, gl[2] * o); B.push(...(best ? best.p.toArray() : [0, -999, 0]), best ? best.ph : 0); Bc.push(...(best ? best.c.toArray() : [0, 0, 0]));
    }); attr(g, 'aCol', col, 4); attr(g, 'aB', B, 4); attr(g, 'aBc', Bc, 3); attr(g, 'aGl', Gl, 3); if (card) { attr(g, 'aP', P, 4); attr(g, 'aA', A, 4); g.boundingSphere = new THREE.Box3().setFromPoints(S.map(s => s.p)).expandByScalar(7).getBoundingSphere(new THREE.Sphere()); }
    // лампочки: капля в патроне
    if (near.length) { const bg = new THREE.LatheGeometry([[0, 0.95], [0.10, 0.86], [0.21, 0.62], [0.27, 0.36], [0.24, 0.12], [0.15, 0]].map(p => new THREE.Vector2(...p)), 8), bs = inst(bg, bulbMat(), near.length, false), sk = inst(new THREE.CylinderGeometry(0.15, 0.13, 0.42, 6).translate(0, -0.2, 0), new THREE.MeshStandardMaterial({ color: 0x123a22, roughness: 0.5 }), near.length, false), bc = []; near.forEach((b, i) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, b.d ||= V(r() - 0.5, 0.9, r() - 0.5).normalize()); m4.compose(b.p, q, V(b.s, b.s, b.s)); bs.setMatrixAt(i, m4); sk.setMatrixAt(i, m4); bc.push(b.c.r, b.c.g, b.c.b, b.ph); }); attr(bg, 'aB', bc, 4); this.light = bs; }
    // шары с колпачком и петелькой
    if (this.balls.length) { const n = this.balls.length, bg = new THREE.SphereGeometry(1, 28, 18), bm = this.bauble = ballMat(), bs = inst(bg, bm, n, false), cg = new THREE.LatheGeometry([[0.30, 0.93], [0.31, 1.13], [0.24, 1.19], [0.05, 1.21], [0.04, 1.3]].map(p => new THREE.Vector2(...p)), 12), cap = this.capM = new THREE.MeshStandardMaterial({ color: 0xe8b45a, metalness: 1, roughness: 0.28 }), cs = inst(cg, cap, n, false), rs = inst(new THREE.TorusGeometry(0.13, 0.028, 4, 10).translate(0, 1.4, 0), cap, n, false), k = []; this.balls.forEach((b, i) => { m4.compose(b.p, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.16, r() * TAU, (r() - 0.5) * 0.16)), V(b.r, b.r, b.r)); for (const q of [bs, cs, rs]) q.setMatrixAt(i, m4); bs.setColorAt(i, b.c); k.push(b.k); }); attr(bg, 'aK', k, 1); this.ballParts = [bs, cs, rs]; }
    if (this.beads.length) { const bs = inst(new THREE.SphereGeometry(0.30, 8, 6), this.beadM = new THREE.MeshStandardMaterial({ color: 0xffc45a, metalness: 1, roughness: 0.2, emissive: 0x3a1c04 }), this.beads.length, false); this.beads.forEach((p, i) => bs.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z))); }
    if (this.wires.length) { const m = new THREE.Mesh(mergeGeometries(this.wires.map(([pts, rad, c]) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length > 2 ? pts.length * 3 : 1, rad, 4), k = C(c); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [k.r, k.g, k.b]).flat(), 3)); return g; })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); this.root.add(m); }
    this.root.traverse(o => { if (o.isInstancedMesh) o.computeBoundingSphere(); }); return this.root;
  }
  // доля иголок: меньше иголок - каждая толще, густота на глаз та же
  detail(k) { if (this.card) { const low = k < 0.4; this.needles.material = this.mats[+low]; this.needles.geometry.instanceCount = Math.round(this.sprigs.length * (low ? 0.85 : 1)); return; } const u = this.needles.geometry.userData; this.needles.geometry.setDrawRange(0, u.stem + Math.floor(u.needles * k) * 3); uWide.value = 1 / Math.sqrt(k); }
  reflect(env, k = 1.25) { for (const m of [this.bauble, this.capM, this.beadM]) if (m) { m.envMap = env; m.envMapIntensity = k; m.needsUpdate = true; } }
}
const mix = lerp;

// H - высота до макушки, R - радиус внизу. wood - строитель, куда складываются ствол, сучья и твёрдые игрушки
export function buildTree(wood, { H = 98, R = 38, seed = 5 } = {}) {
  const F = new Fir(seed), r = F.rnd, Y0 = 13, top = H - 6, env = y => lerp(R, 1.6, clamp((y - Y0) / (top - Y0)) ** 0.93), tips = [], b = wood;
  b.use(M.wood, 0x5a3d28, 0.95, 1.4); b.lathe(0, 0, 0, [[2.5, 2], [2.2, 12], [1.7, 40], [1.0, 72], [0.35, H - 3], [0, H - 1]], 14);
  const branch = (y, a, L, el, sag, lift, fine) => {
    const h = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a)), bend = (r() - 0.5) * 0.16, at = s => V(0, y + L * (Math.sin(el) * s - sag * s * s + lift * s * s * s), 0).addScaledVector(h, L * s * Math.cos(el) + 0.6).addScaledVector(side, bend * L * s * s), tan = s => at(Math.min(1, s + 0.04)).sub(at(Math.max(0, s - 0.04))).normalize(), ao = p => smooth(0.22, 0.98, Math.hypot(p.x, p.z) / env(p.y));
    if (L > 7) { b.use(M.wood, 0x4a3322, 0.95, 1.4); b.at(0, 0, 0, g => { const pts = [0, 0.2, 0.42, 0.65, 0.9].map(s => at(s).toArray()); g.tube(pts, 0.16 + L * 0.010, 8, 5); }); }
    for (let d = Math.max(2, L * 0.30); d < L - 2; d += 4.3) { const s = d / L, p = at(s); F.sprig(p, tan(s).add(V(0, 0.16, 0)), 0.92, ao(p)); }
    const e = at(1 - Math.min(0.5, 3.4 / L)); F.sprig(e, tan(1).add(V(0, 0.12, 0)), 1.02, 1); tips.push({ p: at(1), a, L, y });
    for (let d = Math.max(2.4, L * 0.17); d < L - 1.5; d += fine) for (const sg of [1, -1]) {
      const s = d / L, p = at(s), lt = clamp((L - d) * 0.50 + 2.2, 3, 12.5) * (0.78 + r() * 0.4), k = lerp(0.95, 0.62, s), dir = tan(s).multiplyScalar(k).addScaledVector(side, sg * (1.15 - k * 0.45)).add(V(0, (r() - 0.42) * 0.34, 0)).normalize();
      for (let q = 0.3; q < lt - 1.6; q += 4.4) { const w = p.clone().addScaledVector(dir, q); w.y -= q * q * 0.010; F.sprig(w, dir.clone().add(V(0, 0.10 + r() * 0.12, 0)), 0.80 + r() * 0.22, ao(w)); if (q + 4.4 < lt && lt > 6.5) for (const z of [1, -1]) F.sprig(w.clone().addScaledVector(dir, 1.8), dir.clone().addScaledVector(V().crossVectors(dir, UP).normalize(), z * 0.85).add(V(0, 0.08, 0)), 0.66 + r() * 0.16, ao(w)); }
    }
  };
  for (let y = Y0; y < top;) { const t = (y - Y0) / (top - Y0), n = Math.round(lerp(9, 4, t)), a0 = r() * TAU, st = lerp(5.0, 3.5, t); for (let i = 0; i < n; i++) branch(y + (r() - 0.5) * 2, a0 + (i + (r() - 0.5) * 0.55) / n * TAU, env(y) * (0.88 + r() * 0.2), lerp(-0.10, 0.72, t ** 1.15) + (r() - 0.5) * 0.12, lerp(0.30, 0.04, t), lerp(0.27, 0.12, t), 3.3); for (let i = 0; i < n * 0.7; i++) branch(y + st * 0.5, r() * TAU, env(y) * (0.45 + r() * 0.3), lerp(0.06, 0.8, t), 0.18, 0.12, 4.2); y += st; }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; F.sprig(V(0, top + 0.4, 0), V(Math.sin(a) * 0.55, 1, Math.cos(a) * 0.55), 0.7, 1, V(1, 0, 0)); } F.sprig(V(0, top - 1, 0), V(0.02, 1, 0), 1, 1, V(1, 0, 0));

  // к какому побегу прицепить украшение: самый наружный рядом с нужной точкой
  const outer = F.sprigs.filter(s => s.ao > 0.80), stick = (p, reach = 6) => { let q = null, bd = 1e9; for (const s of outer) { const d = s.p.distanceToSquared(p); if (d < bd) { bd = d; q = s; } } return bd < reach * reach ? V(0, 0, 3.2 * q.s).applyQuaternion(q.q).add(q.p) : p.clone(); }, on = (a, y, k = 0.97) => V(Math.sin(a) * env(y) * k, y, Math.cos(a) * env(y) * k);
  // гирлянда: спираль, лампочки сидят на побегах, провод идёт от одной к другой
  { const cols = [0xffa23c, 0xffa23c, 0xffb85a, 0xff2a1c, 0xffa23c, 0x18c8a0, 0xffb85a, 0xff5a9a, 0xffa23c, 0x3a78ff], W = []; let a = 0, i = 0; for (let y = Y0 + 2; y < top - 1;) { const e = Math.max(3, env(y)), p = stick(on(a, y)); p.y += 0.35; const c = cols[i % cols.length]; F.bulb(p, c, i % cols.length % 3 ? (c === 0xffa23c || c === 0xffb85a ? 0 : 1 + i % 7) : 0); if (W.length) { const m = W[W.length - 1].clone().lerp(p, 0.5); m.x *= 0.90; m.z *= 0.90; m.y -= 0.8; W.push(m); } W.push(p.clone().add(V(0, -0.35, 0))); const da = 3.7 / e; a += da; y += da / TAU * lerp(9.4, 6, y / H); i++; } F.wires.push([W, 0.05, 0x123a20]); }
  // золотые бусы провисают между ветками
  { let a = 2, y = Y0 + 5, prev = stick(on(a, y, 1.02)); while (y < top - 7) { const da = 11 / Math.max(6, env(y)); a -= da; y += da / TAU * 15; const n = stick(on(a, y, 1.02)), len = prev.distanceTo(n), k = Math.ceil(len * 1.12 / 0.62); for (let i = 0; i < k; i++) { const s = i / k, p = prev.clone().lerp(n, s), o = Math.hypot(p.x, p.z) || 1, w = Math.sin(s * Math.PI); p.x += p.x / o * w * 0.9; p.z += p.z / o * w * 0.9; p.y -= w * len * 0.17; F.beads.push(p); } prev = n; } }
  // игрушки висят под кончиками ветвей, крупные ниже
  const hung = [], free = (p, q) => hung.every(h => h.p.distanceTo(p) > h.q + q + 0.9), pal = [RED, GOLD, RED, COPPER, TEAL, GOLD, SILVER, RED, PLUM], toys = [], cand = tips.filter(t => t.L > env(t.y) * 0.8 && t.y < top - 6); let i = 0;
  for (let j = cand.length - 1; j > 0; j--) { const k = Math.floor(r() * (j + 1)); [cand[j], cand[k]] = [cand[k], cand[j]]; }
  for (const t of cand) { const q = lerp(2.25, 1.15, clamp(t.y / H)) * (0.78 + r() * 0.42), kind = i % 9, solid = kind === 2 || kind === 5 || kind === 7, p = t.p.clone().add(V(0, -q * 1.4 - 0.5, 0)); p.x *= 0.965; p.z *= 0.965; if (!free(p, q) || p.y < 6) continue; hung.push({ p, q }); F.wires.push([[p.clone().add(V(0, solid ? q * 0.9 : q * 1.45, 0)), t.p.clone().add(V(0, 0.4, 0)).multiply(V(0.97, 1, 0.97))], 0.04, 0xc8a04a]); if (solid) toys.push([kind, p, t.a, q]); else F.ball(p, q, pal[Math.floor(r() * pal.length)], [0, 0, 1, 2, 3][Math.floor(r() * 5)]); i++; }
  // ещё шары в глубине, чтобы за внешними мерцали другие
  for (let k = 0; k < 46; k++) { const y = lerp(Y0 + 2, top - 14, r() ** 1.2), p = on(r() * TAU, y, 0.74); if (free(p, 1.3)) { hung.push({ p, q: 1.3 }); F.ball(p, 1.1 + r() * 0.5, pal[Math.floor(r() * pal.length)], r() < 0.5 ? 0 : 3); } }
  const FISH = [[-0.95, 0], [-0.72, 0.30], [-0.3, 0.46], [0.12, 0.42], [0.5, 0.13], [0.98, 0.48], [0.86, 0], [0.98, -0.48], [0.5, -0.13], [0.12, -0.42], [-0.3, -0.46], [-0.72, -0.30]], ring = (n, f) => Array.from({ length: n }, (_, k) => f(k / n * TAU));
  const KIT = [...ring(26, a => [Math.cos(a), Math.sin(a) * 0.86])].flatMap((p, k) => (k === 4 ? [[0.80, 0.62], [0.86, 1.30], [0.34, 0.86]] : k === 9 ? [[-0.34, 0.86], [-0.86, 1.30], [-0.80, 0.62]] : [p]));
  for (const [k, p, a, q] of toys) b.at(p.x, p.y, p.z, [0, a + (r() - 0.5) * 0.5, (r() - 0.5) * 0.15], g => {
    if (k === 2) { g.use(M.cloth, 0x9a5422, 0.8, 2); g.at(0, 0, 0, 0, q * 1.25, w => { w.slab(FISH, 0.22, 0.05); w.use(M.plain, 0xfff4e4, 0.5); w.tube(FISH.map(([x, y]) => [x * 0.86 - 0.02, y * 0.80, 0.125]), 0.035, 60, 6, true); w.ball(-0.62, 0.08, 0.13, 0.055, 1, 1, 0.6, 8); for (const x of [-0.25, 0, 0.25]) w.tube([[x, 0.2, 0.125], [x + 0.10, 0, 0.13], [x, -0.2, 0.125]], 0.028, 8, 5); }); }                                    // пряник-рыбка
    else if (k === 5) { g.use(16, 0xffffff, 0.22, 1); g.at(0, 0, 0, 0, q, w => w.tube([[-0.25, -1.5, 0], [-0.25, 0.3, 0], [-0.16, 0.72, 0], [0.18, 0.95, 0], [0.52, 0.72, 0], [0.6, 0.34, 0]], 0.17, 40, 12)); }   // карамельная трость
    else { g.use(M.cloth, 0xa85c26, 0.8, 2); g.at(0, 0, 0, 0, q * 0.95, w => { w.slab(KIT, 0.24, 0.05); w.use(M.plain, 0xfff4e4, 0.5); w.tube(KIT.map(([x, y]) => [x * 0.88, y * 0.88, 0.135]), 0.035, 80, 6, true); for (const s of [1, -1]) { w.ball(0.36 * s, 0.12, 0.14, 0.10, 1, 1.2, 0.5, 10); for (const e of [0.10, -0.08]) w.tube([[0.34 * s, -0.24 + e * 0.6, 0.14], [0.72 * s, -0.22 + e * 2, 0.14]], 0.022, 4, 5); } w.use(M.plain, 0xe04a5a, 0.4); w.ball(0, -0.16, 0.15, 0.09, 1.2, 0.8, 0.6, 10); }); }   // пряник-кот
  });
  // звезда: гранёная, светится изнутри
  b.use(M.metal, 0xe8b45a, 0.3); b.cyl(0, H - 6.4, 0, 0.75, 0.55, 3.2, 14); const st = new THREE.BufferGeometry(), P = [], q = 5.4; for (let k = 0; k < 10; k++) for (const z of [1, -1]) { const A = a => { const rr = a % 2 ? q * 0.44 : q, an = a / 10 * TAU; return [Math.sin(an) * rr, Math.cos(an) * rr, 0]; }, u = A(k), v = A(k + 1); P.push(0, 0, z * 1.7, ...(z > 0 ? [...v, ...u] : [...u, ...v])); } st.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); st.computeVertexNormals();
  F.env = env; const root = F.finish(true, true), star = new THREE.Mesh(st, tune(new THREE.MeshStandardMaterial({ color: 0xffb93a, metalness: 0.9, roughness: 0.22 }), { key: 'star', uniforms: { uLit }, pars: 'uniform float uLit;', body: 'float e=length(vO.xy)/5.4;glow+=uLit*vec3(1.,.50,.12)*(1.15+.18*sin(uTime*1.7))*mix(2.1,.55,e)*(.55+.45*abs(dot(vNo,vec3(.3,.5,.8))));' })); star.position.y = H + 0.6; root.add(star); F.star = star; F.H = H; F.uLit = uLit; F.uFloor = uFloor; return F;
}
