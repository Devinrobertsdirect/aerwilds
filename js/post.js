// From raw light to the final picture: ambient occlusion, light shafts, fog, bloom and grading.
import * as T from 'three';
import { fullscreen } from './gfx.js';

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mat = (u, fs, extra = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'precision highp float;varying vec2 v;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const DEPTH = `uniform sampler2D tDepth;uniform mat4 iProj;
vec3 vpos(vec2 u){float d=texture2D(tDepth,u).r;vec4 p=iProj*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}`;
const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';

export class Post {
  constructor(renderer, scene, camera, env, q) {
    Object.assign(this, { renderer, scene, camera, env }); this.size = new T.Vector2(1, 1);
    const half = (o = {}) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, ...o });
    this.gather = half(); this.gather2 = half(); this.bloom = Array.from({ length: 6 }, () => half());
    const iProj = { value: camera.projectionMatrixInverse }, tDepth = { value: null }, px = { value: new T.Vector2() };
    this.uShared = { iProj, tDepth };
    this.mGather = mat({ iProj, tDepth, px, uProj: { value: 1 }, uFrame: { value: 0 }, uShadow: { value: null }, uShadowM: { value: new T.Matrix4() }, uCamW: { value: camera.matrixWorld }, uAO: { value: 1 }, uShaft: { value: 1 }, uTime: { value: 0 } }, `
      ${DEPTH}${IGN}uniform vec2 px;uniform float uProj,uFrame,uAO,uShaft,uTime;uniform highp sampler2DShadow uShadow;uniform mat4 uShadowM,uCamW;
      float gtao(vec3 p,vec3 n,float j){
        vec3 V=normalize(-p);float R=clamp(1.5*uProj/-p.z,.004,.16),sum=0.;
        for(int s=0;s<AO_SLICES;s++){float a=(float(s)+j)*3.14159/float(AO_SLICES);vec2 d=vec2(cos(a),sin(a));vec3 D=vec3(d,0.),oD=D-dot(D,V)*V,ax=normalize(cross(D,V)),pn=n-ax*dot(n,ax);float pl=length(pn)+1e-5,sg=sign(dot(oD,pn)),nn=sg*acos(clamp(dot(pn,V)/pl,-1.,1.));float hA=-1.,hB=-1.;
          for(int i=1;i<=AO_STEPS;i++){float t=(float(i)-.5+fract(j*7.3)*.5)/float(AO_STEPS);t*=t;vec2 o=d*R*t*vec2(px.y/px.x>0.?px.x/px.y:1.,1.);
            vec3 A=vpos(v+o)-p,B=vpos(v-o)-p;float la=length(A),lb=length(B);hA=max(hA,mix(-1.,dot(A/la,V),smoothstep(3.2,.6,la)));hB=max(hB,mix(-1.,dot(B/lb,V),smoothstep(3.2,.6,lb)));}
          float h1=nn+clamp(-acos(hB)-nn,-1.5708,1.5708),h2=nn+clamp(acos(hA)-nn,-1.5708,1.5708);sum+=pl*.25*((-cos(2.*h1-nn)+cos(nn)+2.*h1*sin(nn))+(-cos(2.*h2-nn)+cos(nn)+2.*h2*sin(nn)));}
        return clamp(sum/float(AO_SLICES),0.,1.);}
      void main(){float d=texture2D(tDepth,v).r;vec3 p=vpos(v);float j=ign(gl_FragCoord.xy);float ao=1.;
        if(d<1.&&uAO>0.&&-p.z<160.){vec3 r=vpos(v+vec2(px.x,0.))-p,l=p-vpos(v-vec2(px.x,0.)),t=vpos(v+vec2(0.,px.y))-p,b=p-vpos(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));ao=mix(gtao(p,n,j),1.,smoothstep(90.,160.,-p.z));}
        float sh=0.;if(uShaft>0.){float D=min(length(p),SHAFT_FAR);vec3 rd=normalize(p);for(int i=0;i<SHAFT_STEPS;i++){float t=(float(i)+j)/float(SHAFT_STEPS);t=t*t*.6+t*.4;vec4 w=uCamW*vec4(rd*D*t,1.);vec4 c=uShadowM*w;vec3 s=c.xyz/c.w;float in_=step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);float lit=mix(1.,texture(uShadow,vec3(s.xy,s.z-.0008)),in_);float dust=.75+.25*sin(w.x*.21+uTime*.13)*sin(w.z*.17-uTime*.1)*sin(w.y*.3);sh+=lit*exp(-max(0.,w.y-14.)*.028)*dust;}sh=sh/float(SHAFT_STEPS)*D/SHAFT_FAR;}
        gl_FragColor=vec4(ao,sh,min(length(p),6e4),1.);}`, { defines: { AO_SLICES: q.ao, AO_STEPS: 4, SHAFT_STEPS: q.shaft, SHAFT_FAR: '95.' } });
    this.mBlur = mat({ t: { value: null }, px, uDir: { value: new T.Vector2() } }, `uniform sampler2D t;uniform vec2 px,uDir;void main(){vec4 c=texture2D(t,v);vec2 s=c.rg;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(t,v+uDir*px*float(i));float k=exp(-abs(q.b-c.b)/(c.b*.025+.08))*exp(-float(i*i)*.12);s+=q.rg*k;w+=k;}gl_FragColor=vec4(s/w,c.b,1.);}`);
    this.mDown = mat({ t: { value: null }, px: { value: new T.Vector2() }, uFirst: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float uFirst;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,l)/(1.+l*.12);}return c;}void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(1.))+g(vec2(-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`);
    this.mUp = mat({ t: { value: null }, px: { value: new T.Vector2() } }, `uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*.25;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));c+=texture2D(t,v+d*px).rgb*.125+texture2D(t,v+vec2(d.x-d.y,d.x+d.y)*px).rgb*.0625;}gl_FragColor=vec4(c,1.);}`, { blending: T.AdditiveBlending, transparent: true });
    this.mFinal = mat({ iProj, tDepth, tCol: { value: null }, tG: { value: null }, tB: { value: null }, uCamW: { value: camera.matrixWorld }, uSun: { value: env.sunDir }, uSunC: { value: env.sunColor }, uFog: { value: env.fogColor }, uGlow: { value: env.glowColor }, uDen: { value: .0016 }, uShaft: { value: .5 }, uBloom: { value: .5 }, uExp: { value: 1 }, uLift: { value: env.lift }, uGain: { value: env.gain }, uSat: { value: 1.12 }, uHurt: { value: 0 }, uTime: { value: 0 }, uUnder: { value: 0 }, uAsp: { value: 1 } }, `
      ${DEPTH}${IGN}uniform sampler2D tCol,tG,tB;uniform mat4 uCamW;uniform vec3 uSun,uSunC,uFog,uGlow,uLift,uGain;uniform float uDen,uShaft,uBloom,uExp,uSat,uHurt,uTime,uUnder,uAsp;
      vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      void main(){vec2 u=v;if(uUnder>0.)u+=vec2(sin(v.y*22.+uTime*2.),cos(v.x*18.+uTime*1.7))*.003;vec3 c=texture2D(tCol,u).rgb;float dep=texture2D(tDepth,u).r;vec3 g=texture2D(tG,u).rgb;vec3 p=vpos(u);vec3 rd=normalize((uCamW*vec4(p,0.)).xyz);float ca=uCamW[3].y;
        float D=length(p);if(dep<1.){c*=mix(vec3(1.),pow(vec3(g.r),vec3(1.05,1.15,1.25)),.92);
          float k=.018,fy=rd.y*k*D;float f=uDen*exp(-max(ca,0.)*k)*D*(abs(fy)>1e-3?(1.-exp(-fy))/fy:1.);f+=max(0.,D-500.)*.0009;float a=1.-exp(-f);float s=max(dot(rd,uSun),0.);c=mix(c,mix(uFog,uGlow,pow(s,6.)*.85),clamp(a,0.,.985));}
        float ph=.32+1.5*pow(max(dot(rd,uSun),0.),9.);c+=uSunC*g.g*uShaft*ph;
        if(uUnder>0.)c=mix(c,vec3(.02,.13,.15),clamp(1.-exp(-D*.09),0.,.94));
        c+=texture2D(tB,u).rgb*uBloom;c*=uExp;
        c=aces(c*1.18);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=c+uLift*(1.-c)*(1.-l);c*=mix(vec3(1.),uGain,l);
        vec2 q=(v-.5)*vec2(mix(1.,uAsp,.5),1.);float vg=dot(q,q);c*=1.-vg*.42;c=mix(c,vec3(.5,.03,.02),uHurt*smoothstep(.12,.62,vg));
        c=pow(max(c,0.),vec3(1./2.2));c+=(ign(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.011;gl_FragColor=vec4(c,1.);}`);
    this.quality(q);
  }
  quality(q) {
    this.q = q; this.color?.dispose(); this.color = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: q.msaa }); this.color.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    Object.assign(this.mGather.defines, { AO_SLICES: Math.max(1, q.ao), SHAFT_STEPS: q.shaft }); this.mGather.needsUpdate = true; this.mGather.uniforms.uAO.value = q.ao; this.w = 0;
  }
  resize(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.color.setSize(w, h); const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1); this.gather.setSize(hw, hh); this.gather2.setSize(hw, hh); this.mGather.uniforms.px.value.set(1 / hw, 1 / hh);
    let a = hw, b = hh; for (const t of this.bloom) { t.setSize(a, b); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } this.mFinal.uniforms.uAsp.value = w / h;
  }
  render(light, time, opt) {
    const r = this.renderer, c = this.camera; r.setRenderTarget(this.color); r.clear(); r.render(this.scene, c);
    this.uShared.tDepth.value = this.color.depthTexture; const G = this.mGather.uniforms; G.uProj.value = c.projectionMatrix.elements[5] * .5; G.uTime.value = time; const sm = light.shadow.map;
    G.uShaft.value = sm && this.q.shaft > 1 && this.env.shaft > .02 ? 1 : 0; if (sm) { G.uShadow.value = sm.depthTexture; G.uShadowM.value = light.shadow.matrix; }
    if (sm) { fullscreen(r, this.mGather, this.gather); this.mBlur.uniforms.t.value = this.gather.texture; this.mBlur.uniforms.uDir.value.set(1, 0); fullscreen(r, this.mBlur, this.gather2); this.mBlur.uniforms.t.value = this.gather2.texture; this.mBlur.uniforms.uDir.value.set(0, 1); fullscreen(r, this.mBlur, this.gather); }
    let src = this.color; this.bloom.forEach((t, i) => { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; fullscreen(r, this.mDown, t); src = t; });
    const auto = r.autoClear; r.autoClear = false; for (let i = this.bloom.length - 1; i > 0; i--) { const s = this.bloom[i], u = this.mUp.uniforms; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); fullscreen(r, this.mUp, this.bloom[i - 1]); } r.autoClear = auto;
    const F = this.mFinal.uniforms; F.tCol.value = this.color.texture; F.tG.value = this.gather.texture; F.tB.value = this.bloom[0].texture; F.uTime.value = time; F.uShaft.value = this.env.shaft; F.uDen.value = this.env.density; F.uExp.value = this.env.exposure; F.uSat.value = this.env.saturation; F.uBloom.value = .16; F.uHurt.value = opt.hurt; F.uUnder.value = opt.under ? 1 : 0; fullscreen(r, this.mFinal, null);
  }
}
