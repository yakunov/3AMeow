// Общие материалы ночного мира: шум, дымка, рельеф поверхностей. Поверх обычного света three.js.
import * as THREE from 'three';
export { makeNoise } from './noise.js';

export const G = {
  uTime: { value: 0 }, uNoise: { value: null },
  uFog: { value: new THREE.Vector4(0.05, 0.07, 0.14, 0.0016) },     // цвет дымки и её плотность
  uFogUp: { value: new THREE.Color(0.02, 0.03, 0.08) },              // цвет дымки вверху
  uCatR: { value: 1 }, uCat: { value: new THREE.Vector4(0, -999, 0, 1) },                 // где кот: под ним пятно тени
};

export const COMMON = /* glsl */`
uniform float uTime; uniform sampler2D uNoise; uniform vec4 uFog; uniform vec3 uFogUp; uniform vec4 uCat; uniform float uCatR;
float hash1(float n){return fract(sin(n*91.345)*47453.5453);}
float hash2(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
vec3 haze(vec3 c,vec3 wp){
  vec3 v=wp-cameraPosition;float d=length(v);float a=1.-exp(-pow(d*uFog.w,1.25));
  return mix(c,mix(uFog.rgb,uFogUp,smoothstep(-.05,.5,v.y/max(d,.001))),min(a,.97));}
vec3 bump(vec3 n,vec3 p,float h){
  #ifdef LITE
  return n;
  #endif
  vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a);float det=dot(a,r1);
  vec3 g=(dFdx(h)*r1+dFdy(h)*r2)*sign(det)/max(abs(det),1e-7);g*=min(1.,.6/max(length(g),1e-5));
  return normalize(n-g);}
// шум по трём осям: у предметов нет развёрток
vec4 tri(vec3 p,vec3 n){
  #ifdef LITE
  vec3 a=abs(n);return texture2D(uNoise,a.y>a.x&&a.y>a.z?p.xz:a.x>a.z?p.zy:p.xy);
  #endif
  vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z;}
vec2 face(vec3 p,vec3 n){vec3 a=abs(n);return a.y>a.x&&a.y>a.z?p.xz:a.x>a.z?p.zy:p.xy;}
`;

// body может менять diffuseColor, roughnessFactor, metalnessFactor, wn (нормаль в мире), glow, gAO
export function tune(mat, { key = 'plain', pars = '', vpars = '', vert = '', post = '', body = '', uniforms = {}, mask = false } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vNo;uniform float uTime;\n${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position;vNo=normal;\n${vert}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${post}`)
      .replace('#include <fog_vertex>', 'vW=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vNo;\n${COMMON}\n${pars}`)
      .replace('#include <emissivemap_fragment>', `float gAO=1.;vec3 glow=vec3(0.),wn=inverseTransformDirection(normal,viewMatrix);\n${body}\nnormal=normalize((viewMatrix*vec4(wn,0.)).xyz);totalEmissiveRadiance+=glow;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(.2,1.,gAO);reflectedLight.directDiffuse*=mix(.55,1.,gAO);')
      .replace('#include <fog_fragment>', `gl_FragColor.rgb=haze(gl_FragColor.rgb,vW);${mask ? 'gl_FragColor.a=0.;' : ''}`);
  };
  mat.customProgramCacheKey = () => 'tyg-' + key + (mask ? '#m' : '');
  return mat;
}

export const shader = (vertexShader, fragmentShader, { uniforms = {}, ...o } = {}) => new THREE.ShaderMaterial({
  ...o, uniforms: { ...G, ...uniforms }, vertexShader: 'uniform float uTime;\n' + vertexShader, fragmentShader: COMMON + '\n' + fragmentShader,
});

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const seeded = s => { let r = (Math.abs(s) * 7919 + 101) % 2147483647 || 1; const f = () => (r = (r * 48271) % 2147483647) / 2147483647; f(); f(); return f; };
