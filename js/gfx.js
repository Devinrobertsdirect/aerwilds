// Procedural PBR textures, alpha-cut foliage textures, and the geometry builder everything solid is made with.
import * as T from 'three';
import { rng, noise } from '../shared/world.mjs';

/** How far the camera stands from you: leaves closer than that thin away so they never hide the fight. */
export const uClear = { value: 0 };
export const uTime = { value: 0 }, uWind = { value: 1 }, uSun = { value: new T.Vector3(0, 1, 0) }, uSunCol = { value: new T.Color(1, 1, 1) };

const NOISE = /* glsl */`
float h1(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n)*(1./4294967295.);}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fb(vec2 u,vec2 per,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*vn(u*per,per);per*=2.;u+=.137;a*=.5;}return s;}
float rg(vec2 u,vec2 per,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*(1.-abs(vn(u*per,per)*2.-1.));per*=2.;u+=.171;a*=.5;}return s;}
vec3 wor(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=p-i;float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 o=vec2(h1(c),h1(c+71.));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;id=h1(c+13.);}else if(d<d2)d2=d;}return vec3(d1,d2,id);}`;

const SURF = /* glsl */`
struct S{float h;vec3 c;float r;};
S surf(vec2 u){
 S s;s.h=.5;s.c=vec3(.5);s.r=.9;float a=fb(u,vec2(4.),5),b=fb(u+.31,vec2(16.),4),f=vn(u*128.,vec2(128.));
 if(K==0){ // meadow turf
  float st=vn(u*vec2(110.,110.)+fb(u,vec2(20.),2)*6.,vec2(110.))*.5+vn(u*vec2(60.),vec2(60.))*.5;s.h=st*.55+b*.45;
  s.c=mix(vec3(.055,.105,.020),vec3(.17,.25,.055),st*.7+b*.35);s.c=mix(s.c,vec3(.27,.26,.09),smoothstep(.60,.8,a+b*.2)*.45);s.r=.92;
 }else if(K==1){ // forest floor: leaf litter
  vec3 w=wor(u,vec2(26.)),w2=wor(u+.4,vec2(44.));s.h=(1.-w.x)*.6+(1.-w2.x)*.3+b*.2;vec3 l=mix(vec3(.16,.085,.035),vec3(.30,.17,.06),w.z);l=mix(l,vec3(.10,.13,.04),step(.62,w2.z));s.c=l*(.45+.6*smoothstep(.75,.2,w.x))*(.7+a*.6);s.c=mix(s.c,vec3(.055,.10,.025),smoothstep(.5,.68,a));s.r=.88;
 }else if(K==2){ // fen mud
  float r=rg(u,vec2(6.),4);s.h=a*.7+b*.3;float wet=smoothstep(.5,.38,a);s.c=mix(vec3(.12,.105,.06),vec3(.055,.05,.035),wet)*(.8+b*.4);s.c=mix(s.c,vec3(.10,.14,.05),smoothstep(.55,.7,fb(u+.7,vec2(9.),3)));s.r=mix(.9,.25,wet);
 }else if(K==3){ // rippled sand
  float w=sin(6.2832*(u.y*14.+fb(u,vec2(3.),3)*3.))*.5+.5;s.h=w*.55+b*.25+f*.1;s.c=mix(vec3(.56,.38,.20),vec3(.72,.53,.31),w*.6+a*.4)*(.92+f*.12);s.r=.86;
 }else if(K==4){ // wind-packed snow
  s.h=a*.7+b*.25+f*.05;s.c=mix(vec3(.70,.78,.88),vec3(.93,.95,.97),smoothstep(.3,.7,a+b*.2));s.r=.55+f*.2;
 }else if(K==5){ // ash and clinker
  vec3 w=wor(u,vec2(14.));float c=smoothstep(.0,.16,w.y-w.x);s.h=c*.5+a*.4+b*.2;s.c=mix(vec3(.028,.024,.024),vec3(.13,.115,.11),c*.6+b*.4);s.r=.94;
 }else if(K==6){ // trodden path
  vec2 q=u+vec2(fb(u,vec2(30.),2),fb(u+.5,vec2(30.),2))*.03;vec3 w=wor(q,vec2(30.));vec3 w2=wor(q+.3,vec2(70.));float p=smoothstep(.50,.30,w.x/(.25+w.z*.9))*step(.72,w.z);p=max(p,.55*smoothstep(.4,.2,w2.x)*step(.7,w2.z));s.h=a*.5+p*.28+b*.25;s.c=mix(vec3(.19,.135,.080),vec3(.31,.235,.15),a+f*.1);s.c=mix(s.c,vec3(.30,.26,.205)*(.75+b*.5),p*.8);s.r=.9;
 }else if(K==7||K==16){ // cracked cliff rock, and its mossy cousin
  vec2 q=u+vec2(fb(u,vec2(5.),3),fb(u+.5,vec2(5.),3))*.09;vec3 w=wor(q,vec2(5.,7.)),w2=wor(q+.2,vec2(15.,19.));float cr=smoothstep(0.,.09,w.y-w.x),c2=smoothstep(0.,.10,w2.y-w2.x);float r=rg(u,vec2(6.,9.),5);
  s.h=cr*.42+c2*.16+r*.34+w.z*.16;s.c=mix(vec3(.17,.145,.115),vec3(.43,.385,.32),r*.8+w.z*.25-.1)*(.45+.55*cr)*(.72+.28*c2);s.c=mix(s.c,vec3(.33,.24,.15),smoothstep(.5,.75,fb(u+.9,vec2(3.),4))*.45);s.r=.82;
  if(K==16){float m=smoothstep(.40,.60,fb(u+.23,vec2(5.),5)+(1.-cr)*.15);s.c=mix(s.c,mix(vec3(.06,.10,.02),vec3(.17,.23,.05),b),m);s.h+=m*.12;s.r=mix(s.r,1.,m);}
 }else if(K==8){ // dressed stone in courses
  vec2 g=vec2(4.,8.),p=u*g;float row=floor(p.y);p.x+=mod(row,2.)*.5+h1(vec2(row,3.))*.22;vec2 c=mod(floor(p),g),e=fract(p);float n=fb(u,vec2(24.),4)-.5;vec2 d=min(e,1.-e)*vec2(1.,.5)*2.+n*.035;float m=smoothstep(.02,.10,min(d.x,d.y));float id=h1(c+5.);
  s.h=m*(.6+id*.18)+n*.22;s.c=mix(vec3(.30,.285,.25),vec3(.47,.44,.385),id)*(.78+fb(u,vec2(12.),5)*.45);s.c=mix(vec3(.13,.12,.10),s.c,m);s.c=mix(s.c,vec3(.13,.16,.07),smoothstep(.58,.74,fb(u+.6,vec2(6.),4))*.55);s.r=.86;
 }else if(K==9){ // lime plaster
  s.h=a*.35+b*.35+f*.06;s.c=mix(vec3(.62,.57,.48),vec3(.80,.77,.69),a*.7+b*.4);float st=fb(u,vec2(20.,3.),4);s.c*=mix(.80,1.,smoothstep(.3,.6,st));s.r=.93;
 }else if(K==10){ // planks
  float n=6.,p=u.x*n,id=floor(p),e=fract(p);float gap=smoothstep(0.,.045,min(e,1.-e));float gr=vn(vec2(u.x*150.,u.y*5.+h1(vec2(id,1.))*9.),vec2(150.,5.))*.6+vn(vec2(u.x*48.+vn(u*vec2(12.,4.),vec2(12.,4.))*3.,u.y*3.),vec2(48.,3.))*.4;float j=abs(fract(u.y+h1(vec2(id,7.)))-.5);float jo=smoothstep(.494,.488,j);
  s.h=gap*jo*(.62+gr*.32);s.c=mix(vec3(.145,.078,.036),vec3(.36,.215,.11),gr*.75+h1(vec2(id,2.))*.35)*(.35+.65*gap*jo);s.r=.72+gr*.15;
 }else if(K==11){ // bark
  float w=fb(u,vec2(5.,3.),3)*.12;float r=rg(u+vec2(w,0.),vec2(9.,2.5),5);vec3 v=wor(u+vec2(w,0.),vec2(9.,4.));float c=smoothstep(0.,.22,v.y-v.x);s.h=r*.55+c*.45;s.c=mix(vec3(.045,.030,.020),vec3(.235,.165,.11),r*.55+c*.45)*(.75+b*.5);s.c=mix(s.c,vec3(.10,.13,.045),smoothstep(.55,.72,fb(u+.4,vec2(4.),4))*.5);s.r=.95;
 }else if(K==12){ // roof tiles
  vec2 g=vec2(8.,8.),p=u*g;float row=floor(p.y);p.x+=mod(row,2.)*.5;vec2 c=mod(floor(p),g),e=fract(p);float x=e.x*2.-1.,rd=sqrt(max(0.,1.-x*x*.92));float low=smoothstep(0.,.10,e.y-.10*x*x);s.h=rd*.45*low+(1.-e.y)*.42+low*.1;float id=h1(c+9.);
  s.c=vec3(.62+id*.38)*(.62+.38*low)*(.75+rd*.3)*(.80+b*.4);s.c=mix(s.c,vec3(.42,.46,.30),smoothstep(.60,.78,fb(u+.15,vec2(5.),4))*.45);s.r=.62+b*.2;
 }else if(K==13){ // woven cloth
  float x=sin(u.x*6.2832*64.),y=sin(u.y*6.2832*64.);s.h=.5+.22*x*y+a*.2;s.c=vec3(.80+.2*a)*(.86+.14*x*y);s.r=.95;
 }else if(K==14){ // hammered metal
  vec3 w=wor(u,vec2(12.));s.h=.4+w.x*.35+a*.2;s.c=vec3(.86+.14*b)*mix(.55,1.,smoothstep(.25,.5,a+b*.3));s.r=.26+.42*smoothstep(.55,.3,a);
 }else{ // hide
  vec3 w=wor(u,vec2(30.));s.h=w.x*.5+a*.4;s.c=vec3(.74+.26*b)*(.8+.3*w.x);s.r=.8;
 }
 return s;}`;

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new T.Scene(); stage.add(quad); quad.frustumCulled = false;
export function fullscreen(renderer, material, target, layer) { quad.material = material; renderer.setRenderTarget(target, layer ?? 0); renderer.render(stage, flat); }

export const KIND = { grass: 0, litter: 1, mud: 2, sand: 3, snow: 4, ash: 5, path: 6, rock: 7, stone: 8, plaster: 9, wood: 10, bark: 11, tile: 12, cloth: 13, metal: 14, hide: 15, mossrock: 16 };
const BUMP = { stone: 5, rock: 7, mossrock: 7, wood: 3, bark: 7, tile: 7, plaster: 1.6, cloth: 1.3, metal: 1.4, hide: 2, grass: 3, litter: 4, mud: 3, sand: 2.4, snow: 1.6, ash: 4, path: 3 };
const texMats = new Map();
function pass(renderer, kind, out, target, layer) {
  let texMat = texMats.get(KIND[kind] * 4 + out); if (!texMat) texMats.set(KIND[kind] * 4 + out, texMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { uB: { value: 4 }, uPx: { value: 1 / 512 } }, vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;precision highp int;in vec2 v;out vec4 o;uniform float uB,uPx;\n#define uOut ${out}\n#define K ${KIND[kind]}\n${NOISE}${SURF.replace(/if\(K==(\d+)(\|\|K==16)?\)\{/g, (m, a, b) => `if(${+a === KIND[kind] || !!b && KIND[kind] === 16}){`)}
    void main(){S s=surf(v);if(uOut==0){o=vec4(s.c,s.h);return;}float e=uPx;float hx=surf(fract(v+vec2(e,0.))).h-surf(fract(v-vec2(e,0.)+1.)).h,hy=surf(fract(v+vec2(0.,e))).h-surf(fract(v-vec2(0.,e)+1.)).h;vec3 n=normalize(vec3(-hx*uB,-hy*uB,.22));
    if(uOut==1)o=vec4(n*.5+.5,1.);else if(uOut==2)o=vec4(clamp(.55+s.h*.6,0.,1.),s.r,0.,1.);else o=vec4(n.xy*.5+.5,s.r,clamp(.45+s.h*.75,0.,1.));}` }));
  const u = texMat.uniforms; u.uB.value = BUMP[kind]; fullscreen(renderer, texMat, target, layer);
}
const store = new Map();
/** {map, normalMap, orm} for one kind of surface, tiling once per UV unit. */
export function surface(renderer, kind, size = 512) {
  if (store.has(kind)) return store.get(kind);
  const make = (out, type) => { const t = new T.WebGLRenderTarget(size, size, { type, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8, depthBuffer: false }); pass(renderer, kind, out, t); return t.texture; };
  const s = { map: make(0, T.HalfFloatType), normalMap: make(1, T.UnsignedByteType), orm: make(2, T.UnsignedByteType) }; renderer.setRenderTarget(null); store.set(kind, s); return s;
}
/** All ground layers in two texture arrays, so the terrain shader needs only two samplers. */
export function groundArrays(renderer, size = 512) {
  const kinds = ['grass', 'litter', 'mud', 'sand', 'snow', 'ash', 'path', 'mossrock', 'rock'];
  const make = (out, type) => { const t = new T.WebGLArrayRenderTarget(size, size, kinds.length, { type, format: T.RGBAFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8, depthBuffer: false }); kinds.forEach((k, i) => pass(renderer, k, out, t, i)); return t.texture; };
  const r = { albedo: make(0, T.HalfFloatType), detail: make(3, T.UnsignedByteType) }; renderer.setRenderTarget(null); return r;
}

/* ---------- materials ---------- */
let R3; export const setRenderer = r => R3 = r;
const mats = new Map();
export function pbr(kind, opt = {}) {
  const key = kind + JSON.stringify(opt); if (mats.has(key)) return mats.get(key);
  const s = kind === 'plain' ? null : surface(R3, kind);
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: kind === 'metal' ? 1 : 0, ...(s ? { map: s.map, normalMap: s.normalMap, roughnessMap: s.orm, aoMap: s.orm } : { roughness: .7 }), ...opt });
  if (m.aoMap) m.aoMap.channel = 0; mats.set(key, m); return m;
}
export const glow = (color, k = 3) => { const key = 'glow' + color + k; if (!mats.has(key)) mats.set(key, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), toneMapped: false })); return mats.get(key); };

/* ---------- geometry builder ---------- */
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), SC = new T.Vector3(), NM = new T.Matrix3(), V = new T.Vector3(), C = new T.Color();
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), SC.set(sx, sy, sz));
/** Collects primitives and bakes one mesh per material, with texture scale in metres. */
export class Build {
  constructor() { this.parts = new Map(); this.stack = [new T.Matrix4()]; }
  push(...a) { this.stack.push(this.stack.at(-1).clone().multiply(a[0]?.isMatrix4 ? a[0] : mat4(...a))); return this; }
  pop() { this.stack.pop(); return this; }
  /** uv: 'box' projects by face direction in metres (scale), 'keep' multiplies the geometry's own. */
  add(mat, geo, m, color = '#fff', uv = .5, keep = false, ao) {
    let p = this.parts.get(mat); if (!p) this.parts.set(mat, p = { pos: [], nor: [], uv: [], col: [] });
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes, local = m || M.identity(), w = this.stack.at(-1).clone().multiply(local); NM.getNormalMatrix(w); C.set(color); const flip = w.determinant() < 0;
    local.decompose(P, Q, SC); const sx = Math.abs(SC.x), sy = Math.abs(SC.y), sz = Math.abs(SC.z), n = a.position.count;
    for (let i0 = 0; i0 < n; i0++) {
      const t = i0 % 3, i = flip ? i0 - t + (t === 0 ? 0 : 3 - t) : i0;
      const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i);
      if (keep) p.uv.push(a.uv.getX(i) * (Array.isArray(uv) ? uv[0] : uv), a.uv.getY(i) * (Array.isArray(uv) ? uv[1] : uv));
      else { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), X = x * sx + P.x * .37, Y = y * sy + P.y, Z = z * sz + P.z * .37; if (ay > ax && ay > az) p.uv.push(X * uv, Z * uv); else if (ax > az) p.uv.push(Z * uv, Y * uv); else p.uv.push(X * uv, Y * uv); }
      V.set(x, y, z).applyMatrix4(w); p.pos.push(V.x, V.y, V.z); V.set(nx, ny, nz).applyMatrix3(NM).normalize(); p.nor.push(V.x, V.y, V.z);
      const k = ao ? ao(x, y, z) : 1; p.col.push(C.r * k, C.g * k, C.b * k);
    }
    return this;
  }
  box(mat, x, y, z, w, h, d, color, uv, ry = 0, rx = 0, rz = 0) { return this.add(mat, BOX, mat4(x, y, z, rx, ry, rz, w, h, d), color, uv); }
  geometries() { const out = []; for (const [mat, p] of this.parts) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(p.col, 3)); out.push([mat, g]); } return out; }
  mesh(shadow = true) { const root = new T.Group(); for (const [mat, g] of this.geometries()) { const m = new T.Mesh(g, mat); m.castShadow = shadow && !mat.isMeshBasicMaterial; m.receiveShadow = true; root.add(m); } return root; }
}
function chamfer(b = .035) { // unit box with softened edges, so light catches every corner
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position; const f = v => Math.abs(v) < .4 ? Math.sign(v) * (.5 - b) : v; const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { let x = f(p.getX(i)), y = f(p.getY(i)), z = f(p.getZ(i)); const c = [x, y, z], o = c.filter(v => Math.abs(v) > .4999).length; if (o > 1) { const k = o === 2 ? .3 : .42; x -= Math.abs(x) > .4999 ? Math.sign(x) * b * k : 0; y -= Math.abs(y) > .4999 ? Math.sign(y) * b * k : 0; z -= Math.abs(z) > .4999 ? Math.sign(z) * b * k : 0; const N = new T.Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(1.2).add(new T.Vector3(...c.map(v => Math.abs(v) > .4999 ? Math.sign(v) : 0))).normalize(); n.setXYZ(i, N.x, N.y, N.z); } p.setXYZ(i, x, y, z); }
  return g;
}
export const BOX = chamfer(), CYL = (a, b, h, s = 14, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open), SPH = (r = 1, w = 18, h = 12) => new T.SphereGeometry(r, w, h), LATHE = (pts, s = 18) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), s);
/** Push a rounded mesh around with layered noise, then smooth its normals. */
export function lumpy(geo, amp, freq, seed = 0, squash = null) {
  const g = geo.clone(), p = g.attributes.position; const n3 = (x, y, z) => noise(x + z * .7 + seed, y - z * .5 + seed * 1.7) * .6 + noise(x * 2.1 - z * 1.3 + seed, y * 2.1 + z * 1.6) * .3 + noise(z * 4.2 + x * 3 + seed, y * 4.2) * .15;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = 1 + amp * n3(V.x * freq, V.y * freq, V.z * freq); V.multiplyScalar(k); if (squash) squash(V); p.setXYZ(i, V.x, V.y, V.z); }
  smoothNormals(g); return g;
}
export function smoothNormals(g) { // like computeVertexNormals, but welds seams
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, map = new Map(); const k = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const e = k(i); let a = map.get(e); if (!a) map.set(e, a = [0, 0, 0]); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = map.get(k(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g;
}

/* ---------- alpha-cut foliage textures ---------- */
const cards = new Map();
export function card(name) {
  if (cards.has(name)) return cards.get(name); const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(name.length * 977 + name.charCodeAt(0)); g.lineCap = 'round';
  const col = (h, s, l, v = 8) => `hsl(${h + (R() - .5) * v * 1.6},${s + (R() - .5) * v}%,${l + (R() - .5) * v * 2}%)`;
  const leaf = (x, y, a, len, w, fill, vein = 'rgba(255,255,220,.22)') => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .25, -w, len * .75, -w * .8, len, 0); g.bezierCurveTo(len * .75, w * .8, len * .25, w, 0, 0); g.fill(); g.strokeStyle = vein; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .92, 0); g.stroke(); g.restore(); };
  const twig = (x, y, x2, y2, w) => { g.strokeStyle = '#4a3525'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); };
  if (name === 'oak' || name === 'maple') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + R(), d = 90 + R() * 110; twig(256, 256, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 4); }
    for (let i = 0; i < 120; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 200, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, l = 58 + (i / 120) * 20; if (name === 'oak') leaf(x, y, a + (R() - .5) * 1.6, 44 + R() * 20, 12 + R() * 4, col(92, 26, l)); else { const f = col(40, 24, l), t = a + (R() - .5); for (let k = -2; k <= 2; k++) leaf(x, y, t + k * .55, 40 - Math.abs(k) * 6, 8, f, 'rgba(255,240,200,.15)'); } }
  } else if (name === 'blossom') {
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + R(); twig(256, 256, 256 + Math.cos(a) * 170, 256 + Math.sin(a) * 170, 4); }
    for (let i = 0; i < 105; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 212, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, r = 15 + R() * 8, t = R() * 6; g.fillStyle = col(345, 42, 84 + (i / 105) * 9, 5); for (let k = 0; k < 5; k++) { const b = t + k * 1.2566; g.beginPath(); g.ellipse(x + Math.cos(b) * r * .62, y + Math.sin(b) * r * .62, r * .62, r * .46, b, 0, 7); g.fill(); } g.fillStyle = '#c96a80'; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); }
  } else if (name === 'fir') {
    twig(256, 505, 256, 20, 9); for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 17; i++) { const y = 490 - i * 27, L = (1 - i / 18) * 210 + 24, x2 = 256 + s * L, y2 = y - L * .42; twig(256, y, x2, y2, 4); const n = L / 5 | 0; for (let k = 0; k < n; k++) { const t = k / n, x = 256 + s * L * t, yy = y - L * .42 * t; for (const d of [-1, 1]) { g.strokeStyle = col(140, 22, 42 + t * 24, 6); g.lineWidth = 4.2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * 15, yy + d * 17 - 6); g.stroke(); } } }
  } else if (name === 'willow') {
    for (let i = 0; i < 15; i++) { const x = 40 + i * 31 + R() * 12, L = 330 + R() * 170; twig(x, 0, x + 6, L, 2.4); for (let y = 8; y < L; y += 11) leaf(x + 6 * y / L, y, Math.PI / 2 + (R() < .5 ? .5 : -.5), 38, 6, col(82, 26, 56 + R() * 16)); }
  } else if (name === 'palm' || name === 'fern') {
    const n = 40; twig(256, 510, 256, 10, name === 'palm' ? 9 : 6); for (let i = 0; i < n; i++) { const t = i / n, y = 500 - t * 480, L = Math.sin(Math.pow(1 - t, .75) * 2.7 + .25) * (name === 'palm' ? 230 : 205) + 14; for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (1.2 - t * .55); if (name === 'palm') leaf(256, y, a, L, 9, col(84, 28, 50 + t * 14)); else { const f = col(98, 34, 44 + t * 22, 6); leaf(256, y, a, L, 11, f, 'rgba(230,255,190,.25)'); for (let j = 1; j < 6; j++) for (const d of [-1, 1]) leaf(256 + Math.cos(a) * L * j / 6.5, y + Math.sin(a) * L * j / 6.5, a + d * .7, 22 - j * 2, 6, f, 'rgba(0,0,0,0)'); } } }
  } else if (name === 'flower') {
    for (let i = 0; i < 9; i++) { const x = 60 + i * 48 + R() * 20, h = 200 + R() * 230; g.strokeStyle = '#55692f'; g.lineWidth = 5; g.beginPath(); g.moveTo(256 + (x - 256) * .4, 512); g.quadraticCurveTo(x, 512 - h * .5, x, 512 - h); g.stroke(); leaf(x, 512 - h * .4, -1 + R() * -1.2, 55, 9, '#6b8038'); for (let k = 0; k < 7; k++) { const b = k * .898; g.fillStyle = `hsl(0,0%,${88 + R() * 10}%)`; g.beginPath(); g.ellipse(x + Math.cos(b) * 17, 512 - h + Math.sin(b) * 17, 17, 9, b, 0, 7); g.fill(); } g.fillStyle = '#e9b63a'; g.beginPath(); g.arc(x, 512 - h, 9, 0, 7); g.fill(); }
  } else if (name === 'vine') {
    for (let i = 0; i < 7; i++) { let x = 50 + i * 68; const L = 300 + R() * 210; for (let y = 0; y < L; y += 9) { const nx = x + Math.sin(y * .03 + i) * 2.6; twig(x, y, nx, y + 9, 4); x = nx; if (R() < .85) leaf(x, y, R() * Math.PI, 34 + R() * 14, 14, col(96, 34, 44 + R() * 18)); } }
  } else if (name === 'reed') {
    for (let i = 0; i < 26; i++) { const x = 30 + R() * 450, h = 250 + R() * 250, b = (R() - .5) * 130; g.strokeStyle = col(76, 26, 48); g.lineWidth = 8; g.beginPath(); g.moveTo(256 + (x - 256) * .6, 512); g.quadraticCurveTo(x, 512 - h * .6, x + b, 512 - h); g.stroke(); if (i % 4 === 0) { g.strokeStyle = '#6b4426'; g.lineWidth = 17; g.beginPath(); g.moveTo(x + b * .8, 512 - h * .92); g.lineTo(x + b, 512 - h); g.stroke(); } }
  }
  // Bleed colour under the transparent edge so mipmaps never fringe dark.
  const img = g.getImageData(0, 0, S, S), d = img.data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } r /= n; gg /= n; b /= n;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; } const t = new T.DataTexture(new Uint8Array(d.buffer), S, S, T.RGBAFormat); t.flipY = false; // rows already run top-down; UVs are flipped in the card builder
  t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; cards.set(name, t); return t;
}
/** Leaves: cut-out, wind-blown, lit softly from the crown's centre and glowing against the sun. */
export function leafMaterial(tex, { wind = 1, through = .55, side = T.DoubleSide, tint = '#fff', cut = .42 } = {}) {
  const m = new T.MeshStandardMaterial({ map: card(tex), alphaTest: cut, side, roughness: .78, color: tint, vertexColors: false, envMapIntensity: .8 }); m.alphaToCoverage = true;
  sway(m, wind, true); const prev = m.onBeforeCompile; m.onBeforeCompile = s => {
    prev(s); s.uniforms.uSun = uSun; s.uniforms.uSunCol = uSunCol; s.uniforms.uClear = uClear;
    s.fragmentShader = 'uniform vec3 uSun,uSunCol;uniform float uClear;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv);vec2 ts=vec2(textureSize(map,0))*vMapUv;float ml=max(0.,.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts)))));tx.a*=1.+ml*${tex === 'fern' ? '.08' : '.28'};${tex === 'fern' ? '' : 'if(uClear>0.)tx.a*=smoothstep(uClear*.7,uClear*1.02,length(vViewPosition));'}diffuseColor*=tx;`)
      .replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '').replace('normal = normal * faceDirection;', ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 L=directionalLights[0].direction;float bk=pow(max(dot(normalize(vViewPosition),-L),0.),3.)*.9+max(0.,dot(-normal,L))*.35;float sh=1.;
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.05,1.1,.7)*bk*sh*${through.toFixed(2)};}
      #endif`);
  }; m.customProgramCacheKey = () => 'leaf' + wind + through; return m;
}
/** Bend in the wind. Trees and cards carry their stiffness in the third colour channel or uv height. */
export function sway(m, k = 1, leaf = false) {
  m.onBeforeCompile = s => {
    s.uniforms.uTime = uTime; s.uniforms.uWind = uWind; s.vertexShader = 'uniform float uTime,uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    {
    #ifdef USE_INSTANCING
    vec3 ip=vec3(instanceMatrix[3].x,instanceMatrix[3].y,instanceMatrix[3].z);
    #else
    vec3 ip=vec3(0.);
    #endif
    float ht=max(0.,transformed.y);float g=sin(uTime*.7+ip.x*.05+ip.z*.04)*.5+.6;transformed.xz+=vec2(sin(uTime*1.1+ip.x*.13),cos(uTime*.9+ip.z*.11))*ht*ht*.0011*g*uWind*${k.toFixed(2)};
    ${leaf ? `transformed+=vec3(sin(uTime*2.7+position.x*3.+ip.x),cos(uTime*3.1+position.z*3.+ip.z)*.6,sin(uTime*2.3+position.y*4.))*.045*g*uWind*${k.toFixed(2)};` : ''}
    }`);
  }; m.customProgramCacheKey = () => 'sway' + k + leaf; return m;
}
export function leafDepth(tex, wind = 1, cut = .42) { const m = new T.MeshDepthMaterial({ map: card(tex), alphaTest: cut, side: T.DoubleSide }); return sway(m, wind, true); }
