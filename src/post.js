// Постобработка ночи: мягкое затенение в углах, свечение ламп, смаз на бегу и цвет.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', U = v => ({ value: v });
const pass = (fragmentShader, uniforms, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o }));
export class Post {
  constructor(renderer, samples = 4) {
    this.r = renderer; this.levels = 5; this.blurOn = true; this.aoOn = true; const o = { type: THREE.HalfFloatType, depthBuffer: false }, o8 = { depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.mips = Array.from({ length: this.levels }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, o8));
    this.down = pass(`varying vec2 vU;uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 f(vec2 u){vec3 c=min(texture2D(t,u).rgb,vec3(20.));if(any(isnan(c)))c=vec3(0.);if(first>.5){float l=max(c.r,max(c.g,c.b));float k=clamp(l-.7,0.,.8);k=k*k/1.6;c*=max(k,l-1.1)/max(l,1e-4);c/=1.+dot(c,vec3(.3))*.10;}return c;}
      void main(){vec3 c=f(vU)*4.;c+=f(vU+px)+f(vU+px*vec2(-1.,1.))+f(vU+px*vec2(1.,-1.))+f(vU-px);gl_FragColor=vec4(c/8.,1.);}`, { t: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.up = pass(`varying vec2 vU;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);
      c+=texture2D(t,vU+px*vec2(-2.,0.)).rgb+texture2D(t,vU+px*vec2(2.,0.)).rgb+texture2D(t,vU+px*vec2(0.,2.)).rgb+texture2D(t,vU+px*vec2(0.,-2.)).rgb;
      c+=2.*(texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+px*vec2(1.,-1.)).rgb+texture2D(t,vU+px*vec2(-1.,1.)).rgb);gl_FragColor=vec4(c/12.*k,1.);}`, { t: U(null), px: U(new THREE.Vector2()), k: U(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    // затенение: насколько точку закрывают соседи по глубине
    this.occ = pass(`varying vec2 vU;uniform sampler2D z;uniform mat4 ip,pr;uniform vec2 px;
      vec3 P(vec2 u){vec4 q=ip*vec4(u*2.-1.,texture2D(z,u).r*2.-1.,1.);return q.xyz/q.w;}
      void main(){vec3 p=P(vU);if(-p.z>420.){gl_FragColor=vec4(1.);return;}
        vec3 r=P(vU+vec2(px.x,0.))-p,l=p-P(vU-vec2(px.x,0.)),u=P(vU+vec2(0.,px.y))-p,d=p-P(vU-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
        float R=mix(2.6,9.,smoothstep(10.,120.,-p.z)),s=min(.16,R*pr[1][1]*.5/-p.z),a=0.,h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,asp=pr[1][1]/pr[0][0];
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=h+float(i)*2.39996;vec2 o=vec2(cos(t)/asp,sin(t))*f*s;vec3 v=P(vU+o)-p;float L=length(v);a+=max(0.,dot(v,n)/max(L,1e-3)-.12)*smoothstep(R*1.6,R*.35,L);}
        gl_FragColor=vec4(vec3(clamp(1.-a/12.*2.3,0.,1.)),1.);}`, { z: U(null), ip: U(new THREE.Matrix4()), pr: U(new THREE.Matrix4()), px: U(new THREE.Vector2()) });
    this.soft = pass(`varying vec2 vU;uniform sampler2D t,z;uniform vec2 px;uniform vec2 nf;float D(vec2 u){float d=texture2D(z,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
      void main(){float c=D(vU),w=0.,s=0.;for(int j=-2;j<2;j++)for(int i=-2;i<2;i++){vec2 u=vU+(vec2(i,j)+.5)*px;float k=max(.001,1.-abs(D(u)-c)/(c*.03+.2));s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { t: U(null), z: U(null), px: U(new THREE.Vector2()), nf: U(new THREE.Vector2()) });
    this.final = pass(`varying vec2 vU;uniform sampler2D t,b,z,o;uniform mat4 inv,prev;uniform float mb,boost,hurt,asp,time,fade,ex,ao;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 tone(vec3 x){x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
      vec3 S(vec2 u){vec3 c=textureLod(t,u,0.).rgb;if(ao>.5){float a=textureLod(o,u,0.).r;c*=mix(a,1.,smoothstep(.8,3.,max(c.r,max(c.g,c.b))));}return c;}
      void main(){vec2 c=vU-.5;float l=length(c*vec2(asp,1.));float a0=texture2D(t,vU).a;vec3 col=S(vU);
        if(a0<.5)col=mix(col,texture2D(t,vU).rgb,.65);
        if(mb>0.&&a0>.5){vec4 q=inv*vec4(vU*2.-1.,texture2D(z,vU).r*2.-1.,1.);q/=q.w;vec4 p=prev*q;vec2 v=(vU-(p.xy/p.w*.5+.5))*mb;v*=smoothstep(.04,.42,l);float m=length(v*vec2(asp,1.));v*=min(1.,.042/max(m,1e-5));
          if(m>.0012){float j=h(gl_FragCoord.xy+time)-.5,w=1.;for(int i=0;i<8;i++){vec2 u=clamp(vU-v*((float(i)+j)/8.),.001,.999);float k=step(.5,textureLod(t,u,0.).a);col+=S(u)*k;w+=k;}col/=w;}}
        col+=texture2D(b,vU).rgb*(.20+.05*boost);col*=1.-.46*smoothstep(.40,1.15,l);col+=vec3(.8,.12,.05)*hurt*smoothstep(.35,1.05,l)*.5;
        col=tone(col*ex);float y=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(y),col,1.12);col=mix(col*vec3(.92,.98,1.12)+vec3(.004,.006,.018),col,smoothstep(0.,.42,y));
        col=mix(col*12.92,1.055*pow(max(col,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,col));col+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.016;gl_FragColor=vec4(col*fade,1.);}`,
    { t: U(null), b: U(null), z: U(null), o: U(null), inv: U(new THREE.Matrix4()), prev: U(new THREE.Matrix4()), mb: U(0), boost: U(0), hurt: U(0), asp: U(1.7), time: U(0), fade: U(1), ex: U(1.25), ao: U(1) });
    this.vp = new THREE.Matrix4(); this.last = null;
  }
  setSize(w, h) { this.scene.setSize(w, h); let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); } for (const m of this.ao) m.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.final.material.uniforms.asp.value = w / h; }
  setSamples(n) { if (this.scene.samples !== n) { this.scene.samples = n; this.scene.dispose(); } }
  cut() { this.last = null; }
  render(scene, cam, dt) {
    const r = this.r, q = (p, to) => { r.setRenderTarget(to); p.render(r); }; r.setRenderTarget(this.scene); r.clear(); r.render(scene, cam); const auto = r.autoClear; r.autoClear = false; const z = this.scene.depthTexture;
    if (this.aoOn) { const a = this.occ.material.uniforms, s = this.soft.material.uniforms, m = this.ao[0]; a.z.value = z; a.ip.value.copy(cam.projectionMatrixInverse); a.pr.value.copy(cam.projectionMatrix); a.px.value.set(1 / m.width, 1 / m.height); q(this.occ, this.ao[0]); s.t.value = m.texture; s.z.value = z; s.px.value.copy(a.px.value); s.nf.value.set(cam.near, cam.far); q(this.soft, this.ao[1]); }
    let src = this.scene; const d = this.down.material.uniforms; this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; q(this.down, m); src = m; });
    const u = this.up.material.uniforms; for (let i = this.levels - 1; i > 0; i--) { const m = this.mips[i]; u.t.value = m.texture; u.px.value.set(0.75 / m.width, 0.75 / m.height); u.k.value = 0.95; q(this.up, this.mips[i - 1]); }
    const f = this.final.material.uniforms; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); f.t.value = this.scene.texture; f.z.value = z; f.b.value = this.mips[0].texture; f.o.value = this.ao[1].texture; f.ao.value = this.aoOn ? 1 : 0; f.inv.value.copy(this.vp).invert(); f.prev.value.copy(this.last || this.vp); f.mb.value = this.blurOn && this.last ? 0.55 * Math.min(1.5, (1 / 60) / Math.max(dt, 1 / 240)) : 0; f.time.value = (f.time.value + dt) % 100;
    q(this.final, null); r.autoClear = auto; (this.last ||= new THREE.Matrix4()).copy(this.vp);
  }
}
