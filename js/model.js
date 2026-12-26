// Painted characters: made from approved art (tools/models), packed with meshoptimizer, coloured and lit here.
import * as T from 'three';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.mjs';
import { comb } from './strands.js';
const store = new Map(), Z = 32;
export async function loadModel(name) {
  if (store.has(name)) return store.get(name); await MeshoptDecoder.ready; const pic = (n, srgb) => new T.TextureLoader().loadAsync(`assets/models/${name}-${n}.webp`).then(t => { t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; return t; });
  const [b, map, bump] = await Promise.all([fetch(`assets/models/${name}.bin`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); }), pic('colour', true), pic('bump', false)]);
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), v = new Uint8Array(h.verts * Z), c = h.lods.reduce((a, k) => a + k, 0), ix = new Uint8Array(c * 4); MeshoptDecoder.decodeVertexBuffer(v, h.verts, Z, new Uint8Array(b, 4 + n, h.ev)); MeshoptDecoder.decodeIndexBuffer(ix, c, 4, new Uint8Array(b, 4 + n + h.ev, h.ei));
  const s16 = new Int16Array(v.buffer), p = new Float32Array(h.verts * 3); for (let i = 0; i < h.verts; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = s16[i * Z / 2 + k] / 32767 * h.scale;
  const i8 = new T.InterleavedBuffer(new Int8Array(v.buffer), Z), u16 = new T.InterleavedBuffer(new Uint16Array(v.buffer), Z / 2), u8 = new T.InterleavedBuffer(v, Z), at = (B, k, o, norm) => new T.InterleavedBufferAttribute(B, k, o, norm), all = new Uint32Array(ix.buffer), wide = h.verts > 65535; let o = 0;
  const pos = new T.BufferAttribute(p, 3), nor = at(i8, 3, 8, true), uv = at(u16, 2, 6, true), tone = at(u8, 4, 16, true), soft = (() => { if (!h.drawn) return null; const a = new Uint8Array(h.verts * 4), b = new Uint8Array(h.verts * 4); for (let i = 0; i < h.verts; i++) for (let k = 0; k < 4; k++) { a[i * 4 + k] = v[i * Z + 20 + k]; b[i * 4 + k] = v[i * Z + 24 + k]; } const s = comb(h, p, a, b, paint(map.image, h, v)); if (s) { h.bones = [...h.bones, ...s.bones]; h.offset = [...h.offset, ...s.offset]; h.inverse = [...h.inverse, ...s.inverse]; } return s; })(), si = soft ? new T.BufferAttribute(soft.idx, 4) : at(u8, 4, 20, false), sw = soft ? new T.BufferAttribute(soft.wt, 4, true) : at(u8, 4, 24, true);
  const lods = h.lods.map(k => { const a = all.slice(o, o + k), g = new T.BufferGeometry(); o += k; g.setIndex(new T.BufferAttribute(wide ? a : new Uint16Array(a), 1)); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', uv); g.setAttribute('tone', tone); g.setAttribute('skinIndex', si); g.setAttribute('skinWeight', sw); g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 1.6); return g; });
  const m = { ...h, soft, name, map, bump, lods, inverses: h.inverse.map(a => new T.Matrix4().fromArray(a)), looks: new Map() }; store.set(name, m); return m;
}
/** How far each point's paint is from the hair's own colour, so a dress that touches the hair is not mistaken for it. */
function paint(img, h, v) {
  const N = 384, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.translate(0, N); g.scale(1, -1); g.drawImage(img, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, u = new Uint16Array(v.buffer), lin = x => Math.pow(x / 255, 2.2), hue = (r, q, b) => { const s = r + q + b + .012; return [r / s, q / s, b / s]; }, K = hue(...h.dye.hair), out = new Float32Array(h.verts);
  for (let i = 0; i < h.verts; i++) { const x = Math.min(N - 1, u[i * Z / 2 + 6] / 65535 * N | 0), y = Math.min(N - 1, u[i * Z / 2 + 7] / 65535 * N | 0), k = (y * N + x) * 4, q = hue(lin(d[k]), lin(d[k + 1]), lin(d[k + 2])); out[i] = Math.hypot(q[0] - K[0], q[1] - K[1], q[2] - K[2]); } return out;
}
export const model = name => store.get(name);
// What each part is made of, told from its painted colour: x cloth, y leather, z skin, w hair. Threads, grain and strands live on the resting body, so they move with it.
const MADE = `vec4 made;float hgt;
float mh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float mn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1)),f.x),f.y),f.z);}
float fade(float per){return 1.-smoothstep(.22,.5,length(fwidth(vRest))/per);}
void stuff(inout vec3 c,float hd){float lum=dot(c,vec3(.3,.59,.11)),rb=c.r/max(c.b,.002),rg=c.r/max(c.g,.002);
  float hair=hd*(1.-smoothstep(.05,.13,dot(c,vec3(.3333)))),skin=max(hd*(1.-hair),(1.-hd)*smoothstep(.20,.32,lum)*smoothstep(1.35,1.7,rb));
  float hide=(1.-hd)*(1.-skin)*smoothstep(2.8,4.6,rb)*(1.-smoothstep(2.9,3.7,rg))*smoothstep(1.35,1.6,rg);made=vec4((1.-hd)*(1.-skin)*(1.-hide),hide,skin,hair);
  vec3 p=vRest,n=abs(vRestN);vec2 q=n.x>max(n.y,n.z)?p.zy:n.y>n.z?p.xz:p.xy;hgt=0.;float worn=mn(p*17.)*.6+mn(p*43.)*.4;
  if(made.x>.02){float red=smoothstep(3.,5.,rg),P=mix(.0052,.0075,red),k=fade(P);vec2 t=q/P*3.14159;float over=step(0.,sin(t.x)*sin(t.y)),w=mix(abs(sin(t.x)),abs(sin(t.y)),over);hgt+=made.x*w*k*mix(.0006,.0011,red);c*=1.+made.x*((w-.6)*.34*k+(worn-.5)*.34+(mn(vec3(q*vec2(90.,900.),3.))-.5)*.16*fade(.004));}
  if(made.y>.02){float a=mn(p*210.),b=mn(p*95.+7.),k=fade(.006),cr=smoothstep(.10,.0,abs(mn(p*vec3(38.,120.,38.))-.5)),sc=smoothstep(.60,.80,mn(p*vec3(34.,15.,34.)+3.));hgt+=made.y*((a*.0006+b*.0008)*k-cr*.0010*fade(.012));c*=1.+made.y*((a-.5)*.30*k-cr*.24*fade(.012)+(worn-.45)*.55);c=mix(c,c*1.35+vec3(.030,.017,.008),made.y*sc*.75);}
  if(made.w>.02){vec3 h=p-vec3(0.,1.72,-.03);float an=atan(h.x,h.z);float s1=mn(vec3(cos(an)*20.+mn(p*14.)*2.,sin(an)*20.,p.y*9.)),s2=mn(vec3(cos(an)*62.+mn(p*14.)*5.,sin(an)*62.,p.y*14.));hgt+=made.w*(s1*.0008+s2*.0005*fade(.010));c*=1.+made.w*((s1-.5)*.38+(s2-.5)*.34*fade(.010));}
  if(made.z>.02)c*=1.+made.z*(1.-hd)*(worn-.5)*.10;}`;
/** The cast of eight: their paintings are their skin, so nothing is guessed from colour except what the player re-dyes. */
export function drawn(m, { cloth = null, hair = null, team = null } = {}, far = false) {
  const key = ['d', cloth, hair, team, far].join(); if (m.looks.has(key)) return m.looks.get(key); const mat = new T.MeshStandardMaterial({ roughness: .74, metalness: 0, envMapIntensity: .85, side: T.DoubleSide, ...(far ? {} : { map: m.map, normalMap: m.bump, normalScale: new T.Vector2(.7, .7) }) }), v4 = c => new T.Vector4(...(c ? new T.Color(c).toArray() : [0, 0, 0]), c ? 1 : 0), k = m.dye || { hair: [.1, .1, .1], cloth: [.1, .1, .1], reach: 0 };
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { dyeH: { value: v4(hair) }, dyeC: { value: v4(cloth) }, keyH: { value: new T.Vector3(...k.hair) }, keyC: { value: new T.Vector4(...k.cloth, k.reach) }, team: { value: v4(team) } }); s.vertexShader = 'attribute vec4 tone;varying vec4 vTone;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone=tone;');
    s.fragmentShader = 'uniform vec4 dyeH,dyeC,keyC,team;uniform vec3 keyH;varying vec4 vTone;\nfloat lm(vec3 c){return dot(c,vec3(.3,.59,.11));}vec3 hue(vec3 c){return c/(c.r+c.g+c.b+.012);}\n' + s.fragmentShader.replace('#include <map_fragment>', `${far ? 'diffuseColor.rgb*=pow(vTone.rgb,vec3(2.2));' : '#include <map_fragment>'}
      {vec3 c=diffuseColor.rgb;float h=smoothstep(.35,.65,vTone.a),b=(1.-h)*(1.-smoothstep(keyC.w*.6,keyC.w,length(hue(c)-hue(keyC.rgb))));c=mix(c,dyeC.rgb*clamp(lm(c)/max(lm(keyC.rgb),.02),.12,2.4),b*dyeC.a);h*=1.-smoothstep(.16,.26,length(hue(c)-hue(keyH)));c=mix(c,dyeH.rgb*clamp(lm(c)/max(lm(keyH),.02),.25,2.),h*dyeH.a);diffuseColor.rgb=c;}`)
      .replace('#include <emissivemap_fragment>', '{float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);totalEmissiveRadiance+=diffuseColor.rgb*rim*.22+team.rgb*team.a*rim*rim*.55;}'); };
  mat.customProgramCacheKey = () => 'drawn' + far; m.looks.set(key, mat); return mat;
}
/** The painting as it is, or with the tunic, scarf and hair re-dyed: null leaves a colour alone. Near models read the picture, far ones their point colours. */
export function painted(m, { tunic = null, scarf = null, hair = null } = {}, far = false) {
  const key = [tunic, scarf, hair, far].join(); if (m.looks.has(key)) return m.looks.get(key); const mat = new T.MeshStandardMaterial({ roughness: .78, metalness: 0, envMapIntensity: .9, ...(far ? {} : { map: m.map, normalMap: m.bump }) }); const dye = [tunic, scarf, hair].map(c => new T.Vector4(...(c ? new T.Color(c).toArray() : [0, 0, 0]), c ? 1 : 0));
  mat.onBeforeCompile = s => { s.uniforms.dye = { value: dye }; s.vertexShader = 'attribute vec4 tone;varying vec4 vTone;varying float vUp;varying vec3 vRest,vRestN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone=tone;vUp=position.y;vRest=position;vRestN=normal;');
    s.fragmentShader = `uniform vec4 dye[3];varying vec4 vTone;varying float vUp;varying vec3 vRest,vRestN;\n${far ? '' : MADE}\nvec3 re(vec3 c,vec4 d,float mid,float k){return mix(c,d.rgb*clamp(dot(c,vec3(.3,.59,.11))/mid,.25,2.2),k*d.a);}\n` + s.fragmentShader.replace('#include <map_fragment>', `${far ? 'diffuseColor.rgb*=pow(vTone.rgb,vec3(2.2));' : '#include <map_fragment>'}
      {vec3 c=diffuseColor.rgb;float hd=step(.5,vTone.a),g=smoothstep(1.15,1.6,c.g/max(c.r,.004))*(1.-hd),r=smoothstep(3.,5.,c.r/max(c.g,.003))*smoothstep(3.,5.,c.r/max(c.b,.003))*(1.-hd)*smoothstep(1.12,1.17,vUp),h=hd*(1.-smoothstep(.05,.13,dot(c,vec3(.3333))))*(1.-smoothstep(1.1,1.3,c.g/max(c.r,.004)));
      ${far ? '' : 'stuff(c,hd);'}c=re(c,dye[0],.075,g);c=re(c,dye[1],.075,r);c=re(c,dye[2],.018,h);diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', far ? '#include <roughnessmap_fragment>' : 'float roughnessFactor=dot(made,vec4(.95,.46,.60,.62))/max(.01,dot(made,vec4(1.)));roughnessFactor+=made.y*(mn(vRest*60.)-.5)*.30;')
      .replace('#include <normal_fragment_maps>', far ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1)*faceDirection;vec2 dh=vec2(dFdx(hgt),dFdy(hgt));vec3 g=sign(det)*(dh.x*r1+dh.y*r2);vec3 bn=abs(det)*normal-g;normal=normalize(mix(normal,normalize(bn),.85));}`)
      .replace('#include <emissivemap_fragment>', '{float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);totalEmissiveRadiance+=diffuseColor.rgb*rim*'+(far?'.18':'(.14+made.x*.16)')+';}'); };
  mat.customProgramCacheKey = () => 'painted' + far; m.looks.set(key, mat); return mat;
}
