// Ground, cliffs, water and waterfalls.
import * as T from 'three';
import { groundArrays, uTime, uSun, uSunCol, smoothNormals } from './gfx.js';
import { N, CELL, HALF, heights, terrain, slope, biomeWeights, pathDist, segDist, RIVER, LAKE, POND, FALLS, clamp, smooth, lerp, fbm, noise, TOWNS, BOSSES, KEEP, BEACONS, layout } from '../shared/world.mjs';

/** Height, normal and layer maps shared by the terrain, grass and water shaders. */
export const maps = {};
export function buildMaps() {
  const h = new Float32Array(N * N * 4), n = new Uint8Array(N * N * 4), a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), w = [0, 0, 0, 0, 0, 0];
  const at = (i, j) => heights[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, y = heights[k], sx = (at(i - 1, j) - at(i + 1, j)) / (2 * CELL), sz = (at(i, j - 1) - at(i, j + 1)) / (2 * CELL), l = Math.hypot(sx, 1, sz);
    h[k * 4] = y; h[k * 4 + 1] = sx / l; h[k * 4 + 2] = sz / l; h[k * 4 + 3] = 1 / l;
    n[k * 4] = (sx / l * .5 + .5) * 255; n[k * 4 + 1] = (1 / l * .5 + .5) * 255; n[k * 4 + 2] = (sz / l * .5 + .5) * 255;
    // Broad ambient occlusion: how far this point sits below its surroundings.
    const mean = (at(i - 5, j) + at(i + 5, j) + at(i, j - 5) + at(i, j + 5) + at(i - 3, j - 3) + at(i + 3, j + 3) + at(i - 3, j + 3) + at(i + 3, j - 3)) / 8; n[k * 4 + 3] = clamp(1 - (mean - y) * .07, .42, 1) * 255;
    if (y < -20) continue; biomeWeights(x, z, w); for (let q = 0; q < 4; q++) a[k * 4 + q] = w[q] * 255; b[k * 4] = w[4] * 255; b[k * 4 + 1] = w[5] * 255;
    const pd = pathDist(x, z) + noise(x * .4, z * .4) * .5; let p = 1 - smooth(1.1, 2.9, pd); for (const t of TOWNS) p = Math.max(p, 1 - smooth(9, 16, Math.hypot(x - t.x, z - t.z) + noise(x * .3, z * .3) * 3)); for (const t of BOSSES) p = Math.max(p, .85 * (1 - smooth(17, 27, Math.hypot(x - t.x, z - t.z) + noise(x * .2, z * .2) * 5)));
    b[k * 4 + 2] = p * 255; b[k * 4 + 3] = smooth(2.4, .4, y) * 255;
  }
  const tex = (d, type, lin) => { const t = new T.DataTexture(d, N, N, T.RGBAFormat, type); t.minFilter = lin ? T.LinearMipmapLinearFilter : T.NearestFilter; t.magFilter = lin ? T.LinearFilter : T.NearestFilter; t.generateMipmaps = lin; t.anisotropy = lin ? 8 : 1; t.needsUpdate = true; return t; };
  maps.height = tex(h, T.FloatType, false); maps.normal = tex(n, T.UnsignedByteType, true); maps.a = tex(a, T.UnsignedByteType, true); maps.b = tex(b, T.UnsignedByteType, true);
}
export const HEIGHT_GLSL = `uniform highp sampler2D tH;
vec4 hAt(vec2 w){vec2 g=(w+${HALF}.)/${CELL}.;vec2 i=clamp(floor(g),0.,${N - 2}.),f=clamp(g-i,0.,1.);ivec2 c=ivec2(i);vec4 a=texelFetch(tH,c,0),b=texelFetch(tH,c+ivec2(1,0),0),d=texelFetch(tH,c+ivec2(0,1),0),e=texelFetch(tH,c+1,0);return f.x+f.y<=1.?a+(b-a)*f.x+(d-a)*f.y:e+(d-e)*(1.-f.x)+(b-e)*(1.-f.y);}`;

function groundShader(m, layers, patch) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tH: { value: maps.height }, tN: { value: maps.normal }, tA: { value: maps.a }, tB: { value: maps.b }, tAlb: { value: layers.albedo }, tDet: { value: layers.detail }, uTime });
    s.vertexShader = `varying vec3 vW;${patch ? 'varying vec3 vN2;' : `attribute vec4 aChunk;\n${HEIGHT_GLSL}`}\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', patch ? '#include <beginnormal_vertex>\nvN2=normal;' : `vec2 wxz=aChunk.xy+position.xz*aChunk.z;ivec2 tc=ivec2(clamp(floor((wxz+${HALF}.)/${CELL}.+.5),0.,${N - 1}.));vec4 hh=texelFetch(tH,tc,0);vec3 objectNormal=vec3(hh.y,hh.w,hh.z);`)
      .replace('#include <begin_vertex>', patch ? 'vec3 transformed=position;vW=position;' : 'vec3 transformed=vec3(wxz.x,hh.x-position.y*aChunk.z*2.,wxz.y);vW=transformed;');
    s.fragmentShader = `varying vec3 vW;${patch ? 'varying vec3 vN2;' : ''}uniform sampler2D tN,tA,tB;uniform highp sampler2DArray tAlb,tDet;uniform float uTime;vec3 gN;float gR,gA;
    float hs(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
    struct L{vec3 c;float h;vec2 n;float r;float a;};
    L lay(vec2 u,vec2 dx,vec2 dy,float k){vec4 a=textureGrad(tAlb,vec3(u,k),dx,dy),d=textureGrad(tDet,vec3(u,k),dx,dy);vec2 u2=u*.23+.37;vec4 a2=textureGrad(tAlb,vec3(u2,k),dx*.23,dy*.23);L l;l.c=mix(a.rgb,a2.rgb,.42);l.h=a.a;l.n=d.xy*2.-1.;l.r=d.z;l.a=d.w;return l;}
    void mixin(inout L o,inout float tw,L l,float w){float k=w*(.25+l.h);o.c+=l.c*k;o.h+=l.h*k;o.n+=l.n*k;o.r+=l.r*k;o.a+=l.a*k;tw+=k;}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `{
        vec2 muv=(vW.xz+${HALF}.+1.)/${N * CELL}.;vec4 nm=texture2D(tN,muv);vec3 Ng=normalize(nm.xyz*2.-1.);${patch ? 'Ng=normalize(vN2);' : ''}vec4 A=texture2D(tA,muv),B=texture2D(tB,muv);vec2 uv=vW.xz*.27,dx=dFdx(uv),dy=dFdy(uv);float m1=vn(vW.xz*.045),m2=vn(vW.xz*.31);
        float steep=1.-Ng.y;float rock=smoothstep(.20,.36,steep+(m2-.5)*.10+(m1-.5)*.06);float sand=B.a*(1.-B.r*.6)*(1.-rock*.5);float path=B.b*(1.-rock);float rest=(1.-rock)*(1.-path)*(1.-sand);float tw=0.;L o;o.c=vec3(0.);o.h=0.;o.n=vec2(0.);o.r=0.;o.a=0.;
        float lit=smoothstep(.55,.8,m1+m2*.2)*A.r*.5;
        if((A.r-lit)*rest>.01){L l=lay(uv,dx,dy,0.);l.c*=mix(vec3(.82,.92,.8),vec3(1.22,1.08,.86),m1);mixin(o,tw,l,(A.r-lit)*rest);}
        if((A.g+lit)*rest>.01)mixin(o,tw,lay(uv,dx,dy,1.),(A.g+lit)*rest);
        if(A.b*rest+sand*.45*A.b>.01)mixin(o,tw,lay(uv,dx,dy,2.),A.b*rest+sand*.45*A.b);
        if(A.a*rest+sand>.01)mixin(o,tw,lay(uv,dx,dy,3.),A.a*rest+sand);
        if(B.r*rest>.01)mixin(o,tw,lay(uv,dx,dy,4.),B.r*rest*1.3);
        if(B.g*rest>.01)mixin(o,tw,lay(uv,dx,dy,5.),B.g*rest);
        if(path>.01)mixin(o,tw,lay(uv*1.15,dx*1.15,dy*1.15,B.g>.5?5.:6.),path*1.2);
        o.c/=max(tw,1e-4);o.n/=max(tw,1e-4);o.r/=max(tw,1e-4);o.a/=max(tw,1e-4);vec3 Nw=normalize(Ng+vec3(o.n.x,0.,o.n.y)*.75);
        if(rock>.01){vec3 bw=pow(abs(Ng),vec3(4.));bw/=bw.x+bw.y+bw.z;float mossy=clamp(A.r+A.g+A.b,0.,1.);float k=mossy>.5?7.:8.;vec3 q=vW*.17;L lx=lay(q.zy,dFdx(q.zy),dFdy(q.zy),k),lz=lay(q.xy,dFdx(q.xy),dFdy(q.xy),k),ly=lay(q.xz,dFdx(q.xz),dFdy(q.xz),k);vec3 rc=lx.c*bw.x+lz.c*bw.z+ly.c*bw.y;float rr=lx.r*bw.x+lz.r*bw.z+ly.r*bw.y,ra=lx.a*bw.x+lz.a*bw.z+ly.a*bw.y,rh=lx.h*bw.x+lz.h*bw.z+ly.h*bw.y;
          vec3 rn=normalize(Ng+vec3(0.,lx.n.y,lx.n.x)*bw.x*1.1+vec3(lz.n.x,lz.n.y,0.)*bw.z*1.1+vec3(ly.n.x,0.,ly.n.y)*bw.y);float str=vn(vec2(vW.y*.55+m1*3.,m1*4.));rc*=.78+.45*str;rc=mix(rc,vec3(.80,.86,.92),B.r*smoothstep(.35,.75,rn.y+rh*.2));rc=mix(rc,rc*vec3(.36,.31,.30),B.g*.85);rc=mix(rc,rc*vec3(1.6,1.15,.72),A.a*.8);
          float rk=smoothstep(.25,.75,rock+(rh-.5)*.5);o.c=mix(o.c,rc,rk);o.r=mix(o.r,rr,rk);o.a=mix(o.a,ra,rk);Nw=normalize(mix(Nw,rn,rk));}
        float wet=smoothstep(1.1,.05,vW.y);o.c*=mix(1.,.5,wet);o.r=mix(o.r,.32,wet);
        float mag=B.g*smoothstep(.78,.9,vn(vW.xz*.09+3.))*smoothstep(.30,.12,o.h/max(tw,.01));gN=Nw;gR=clamp(o.r,.05,1.);gA=o.a*nm.a;diffuseColor.rgb=o.c;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gA;reflectedLight.indirectSpecular*=gA*gA;');
  }; m.customProgramCacheKey = () => 'ground' + !!patch;
  return m;
}
const SIZE = 64, GRIDN = (2 * HALF) / SIZE;
export class Land {
  constructor(renderer, scene, tex) {
    this.layers = groundArrays(renderer, tex); this.lods = []; const mat = groundShader(new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .9 }), this.layers, false);
    const depth = new T.MeshDepthMaterial(); depth.onBeforeCompile = s => { s.uniforms.tH = { value: maps.height }; s.vertexShader = `attribute vec4 aChunk;\n${HEIGHT_GLSL}\n` + s.vertexShader.replace('#include <begin_vertex>', `vec2 wxz=aChunk.xy+position.xz*aChunk.z;vec4 hh=texelFetch(tH,ivec2(clamp(floor((wxz+${HALF}.)/${CELL}.+.5),0.,${N - 1}.)),0);vec3 transformed=vec3(wxz.x,hh.x-position.y*aChunk.z*2.,wxz.y);`); };
    for (let l = 0; l < 4; l++) {
      const q = (SIZE / CELL) >> l, pos = [], idx = [], S = q + 3; // one ring of skirt around the edge hides seams between levels
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = clamp(i - 1, 0, q), b = clamp(j - 1, 0, q), sk = i === 0 || j === 0 || i === S - 1 || j === S - 1; pos.push(a, sk ? 1 + l * .5 : 0, b); }
      for (let j = 0; j < S - 1; j++) for (let i = 0; i < S - 1; i++) { const k = j * S + i; idx.push(k, k + S, k + 1, k + 1, k + S, k + S + 1); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setIndex(idx); const at = new T.InstancedBufferAttribute(new Float32Array(GRIDN * GRIDN * 4), 4); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aChunk', at);
      const m = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = l < 2; m.customDepthMaterial = depth; scene.add(m); this.lods.push({ m, g, at, step: CELL << l });
    }
    this.chunks = []; for (let j = 0; j < GRIDN; j++) for (let i = 0; i < GRIDN; i++) { let lo = 1e9, hi = -1e9; for (let b = 0; b <= 32; b += 2) for (let a = 0; a <= 32; a += 2) { const h = heights[Math.min(N - 1, j * 32 + b) * N + Math.min(N - 1, i * 32 + a)]; lo = Math.min(lo, h); hi = Math.max(hi, h); } const x = i * SIZE - HALF, z = j * SIZE - HALF; if (hi > -30) this.chunks.push({ x, z, box: new T.Box3(new T.Vector3(x, lo - 6, z), new T.Vector3(x + SIZE, hi + 4, z + SIZE)) }); }
    this.fr = new T.Frustum(); this.pm = new T.Matrix4(); this.cliffs(scene);
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const n = [0, 0, 0, 0], p = cam.position;
    for (const c of this.chunks) { const d = Math.hypot(Math.max(0, Math.abs(p.x - c.x - 32) - 32), Math.max(0, Math.abs(p.z - c.z - 32) - 32)); if (d > 110 && !this.fr.intersectsBox(c.box)) continue; const l = d < 130 ? 0 : d < 270 ? 1 : d < 520 ? 2 : 3; this.lods[l].at.setXYZW(n[l]++, c.x, c.z, this.lods[l].step, 0); }
    this.lods.forEach((o, i) => { o.g.instanceCount = n[i]; o.m.visible = n[i] > 0; o.at.needsUpdate = true; });
  }
  /** The falls' rock face, re-cut at four times the detail and pushed about by ridged noise. */
  cliffs(scene) {
    const x0 = -150, z0 = -92, w = 116, d = 88, s = .5, nx = w / s + 1, nz = d / s + 1, pos = new Float32Array(nx * nz * 3), idx = [], keep = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = x0 + i * s, z = z0 + j * s, h = terrain(x, z), e = 1.4, gx = terrain(x - e, z) - terrain(x + e, z), gz = terrain(x, z - e) - terrain(x, z + e), l = Math.hypot(gx, 2 * e, gz), sl = Math.hypot(gx, gz) / (2 * e), a = smooth(.55, 1.15, sl); keep[k] = sl > .5 && h > -6 ? 1 : 0;
      const f = q => 1 - Math.abs(q), u = x * .9 + z * .5, v = h; const n = f(noise(u * .16, v * .22)) * .55 + f(noise(u * .42 + 9, v * .5)) * .3 + noise(u * 1.1, v * 1.4) * .14, ledge = smooth(.3, .5, Math.abs(((v * .19 + noise(x * .08, z * .08) * .9) % 1 + 1) % 1 - .5)); let m = a * ((n - .42) * 3.1 + ledge * .75) + .03 * a - (1 - a) * .1; let near = 1; for (const o of falls) { const ax = x - o.x, az = z - o.z, al = ax * o.dx + az * o.dz, ac = Math.abs(ax * -o.dz + az * o.dx); if (al > -6 && al < 18) near = Math.min(near, smooth(o.w * .5, o.w * .5 + 3, ac)); } m = lerp(Math.min(m, -.25), m, near);
      pos[k * 3] = x + gx / l * m; pos[k * 3 + 1] = h + (2 * e) / l * m * .6; pos[k * 3 + 2] = z + gz / l * m;
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; if (keep[k] + keep[k + 1] + keep[k + nx] + keep[k + nx + 1] > 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, groundShader(new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .9 }), this.layers, true)); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
}

/* ---------- water ---------- */
export const falls = FALLS.map(f => {
  const dir = Math.atan2(-(.447), -(.894)) + f.a, dx = -Math.sin(dir), dz = -Math.cos(dir); let r = LAKE.r + 34; const at = q => terrain(LAKE.x - dx * q, LAKE.z - dz * q);
  let best = 0, br = 50; for (let q = LAKE.r - 4; q < LAKE.r + 30; q += .5) { const s = at(q + 1.5) - at(q - 1.5); if (s > best) { best = s; br = q; } } r = br; while (r < LAKE.r + 34 && at(r + 1) - at(r) > .55) r += .5; const top = at(r + .5);
  return { x: LAKE.x - dx * r, z: LAKE.z - dz * r, y: top + .15, dx, dz, w: f.w, foot: 0 };
});
export class Water {
  constructor(renderer, scene, q) {
    this.renderer = renderer; this.scene = scene; this.q = q; const S = 384, d = new Uint8Array(S * S * 4), span = 2 * HALF;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { // flow map: where the current runs, how deep, how much foam
      const x = (i + .5) / S * span - HALF, z = (j + .5) / S * span - HALF, h = terrain(x, z), k = (j * S + i) * 4; let fx = 0, fz = 0;
      if (h < 3) { const rd = segDist(x, z, RIVER); if (rd < 26) { let best = 1e9; for (let s = 1; s < RIVER.length; s++) { const v = segDist(x, z, [RIVER[s - 1], RIVER[s]]); if (v < best) { best = v; const l = Math.hypot(RIVER[s][0] - RIVER[s - 1][0], RIVER[s][1] - RIVER[s - 1][1]); fx = (RIVER[s][0] - RIVER[s - 1][0]) / l; fz = (RIVER[s][1] - RIVER[s - 1][1]) / l; } } const f = 1 - smooth(6, 26, rd); fx *= f; fz *= f; } const lx = x - LAKE.x, lz = z - LAKE.z, ld = Math.hypot(lx, lz); if (ld < 55) { const f = smooth(55, 30, ld); fx = lerp(fx, -lx / ld * .1 + lz / ld * .5, f); fz = lerp(fz, .55 - lx / ld * .5, f); } }
      d[k] = (fx * .5 + .5) * 255; d[k + 1] = (fz * .5 + .5) * 255; d[k + 2] = clamp(-h / 6, 0, 1) * 255; d[k + 3] = 255;
    }
    const flow = new T.DataTexture(d, S, S); flow.minFilter = flow.magFilter = T.LinearFilter; flow.needsUpdate = true;
    this.cam = new T.PerspectiveCamera(); this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 }); this.tm = new T.Matrix4();
    this.u = { tR: { value: this.rt.texture }, uTM: { value: this.tm }, tFlow: { value: flow }, tH: { value: maps.height }, uTime, uSun, uSunCol, uPow: { value: 3 }, uDeep: { value: new T.Color('#06282f') }, uShal: { value: new T.Color('#2c7a74') }, uSkyC: { value: new T.Color() }, uMirror: { value: 0 }, uFalls: { value: falls.map(f => new T.Vector4(f.x + f.dx * 7, f.z + f.dz * 7, f.w, 0)) } };
    const g = new T.PlaneGeometry(1, 1, 96, 96); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = v => Math.sign(v) * (Math.abs(v) * .16 + Math.pow(Math.abs(v) * 2, 4) * .42) * 5200; p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i))); }
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: true, toneMapped: false,
      vertexShader: `varying vec3 w;varying vec4 rp;uniform mat4 uTM;uniform float uTime;void main(){w=(modelMatrix*vec4(position,1.)).xyz;float far=smoothstep(0.,60.,distance(w.xz,vec2(-52.,-5.)));w.y+=(sin(w.x*.09+uTime*.9)+sin(w.z*.07-uTime*.7+w.x*.03))*.07*far;rp=uTM*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `varying vec3 w;varying vec4 rp;uniform sampler2D tR,tFlow;${HEIGHT_GLSL}uniform float uTime,uPow;uniform vec3 uSun,uSunCol,uDeep,uShal,uSkyC;uniform float uMirror;uniform vec4 uFalls[3];
      float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float wav(vec2 p){return n(p)*.5+n(p*2.13+3.7)*.28+n(p*4.7+1.3)*.14+n(p*9.1)*.08;}
      vec3 grad(vec2 p){float e=.09,a=wav(p);return vec3(a-wav(p+vec2(e,0.)),a-wav(p+vec2(0.,e)),a);}
      void main(){vec4 fl=texture2D(tFlow,(w.xz+${HALF}.)/${2 * HALF}.);vec2 f=(fl.xy*2.-1.);float sp=length(f);float bed=hAt(w.xz).x;if(abs(w.x)>760.||abs(w.z)>760.)bed=-20.;float dep=max(0.,w.y-bed);float D=distance(w,cameraPosition);
        float falls=0.;vec2 push=vec2(0.);for(int i=0;i<3;i++){vec2 q=w.xz-uFalls[i].xy;float d=length(q);float k=exp(-d*d/(uFalls[i].z*uFalls[i].z*1.7+6.));falls+=k;push+=q/(d+.6)*exp(-d*.09)*1.3;}
        f=f*1.6+push;float t=uTime*.32,p0=fract(t),p1=fract(t+.5),b=abs(p0*2.-1.);vec2 u=w.xz*.55+vec2(uTime*.10,uTime*.06);vec3 g=mix(grad(u-f*p0*1.6),grad(u-f*p1*1.6+5.3),b);g.xy+=grad(w.xz*.13-vec2(uTime*.07,-uTime*.05)).xy*.7;
        float amp=mix(2.6,.55,smoothstep(20.,260.,D))*(1.+falls*3.+sp*.4);vec3 N=normalize(vec3(g.x*amp,1.,g.y*amp));vec3 V=normalize(cameraPosition-w);float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
        vec2 ruv=rp.xy/rp.w+N.xz*vec2(.055,.085)*min(1.,dep*.5+.2);vec3 R=uMirror>.5?texture2D(tR,clamp(ruv,.002,.998)).rgb:uSkyC*(1.05-.35*max(0.,reflect(-V,N).y));
        vec3 body=mix(uShal,uDeep,1.-exp(-dep*.42))*(.16+uPow*.13)*mix(vec3(1.),uSunCol,.4);float ca=pow(1.-abs(wav(w.xz*.9+g.xy*2.+uTime*.12)*2.-1.),7.)*exp(-dep*.6)*.5;body+=uSunCol*ca*uPow*.10;
        vec3 c=mix(body,R,clamp(fr+.06,0.,.96));vec3 H=normalize(V+uSun);c+=uSunCol*uPow*pow(max(dot(N,H),0.),420.)*9.;
        float sn=mix(wav(w.xz*1.7-f*p0*3.),wav(w.xz*1.7-f*p1*3.+4.),b);float shore=smoothstep(.75,.0,dep+sin(uTime*.8+w.x*.2+w.z*.16)*.12)*step(.01,dep);float foam=smoothstep(.56,.72,sn+shore*.42+falls*.55)*clamp(shore*1.1+falls*1.6+smoothstep(.75,1.4,length(f))*.30,0.,1.);foam=max(foam,smoothstep(.45,1.1,falls)*(.55+.45*sn));
        c=mix(c,vec3(.80,.86,.87)*(.22+uPow*.22)*mix(vec3(1.),uSunCol,.5),foam*.9);float a=clamp(1.-exp(-dep*1.1)+fr*.7+foam,0.,1.)*smoothstep(0.,.12,dep);gl_FragColor=vec4(c,a);}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.layers.set(1); scene.add(this.mesh); this.makeFalls(scene);
  }
  makeFalls(scene) {
    this.fu = { uTime, uSunCol, uPow: this.u.uPow, uSkyC: this.u.uSkyC }; const mat = new T.ShaderMaterial({ uniforms: this.fu, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;varying vec3 w;attribute float len;varying float L;void main(){v=uv;L=len;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec2 v;varying vec3 w;varying float L;uniform float uTime,uPow;uniform vec3 uSunCol,uSkyC;float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){float x=v.x*L*.9,y=v.y;float s=uTime*8.5;float a=n(vec2(x*3.4,y*.42+s*.42))*.5+n(vec2(x*8.,y*.8+s*.8))*.3+n(vec2(x*19.,y*1.5+s*1.4))*.2;float gap=n(vec2(x*1.3+7.,y*.10+s*.10));float e=smoothstep(0.,.16+a*.10,v.x)*smoothstep(1.,.84-a*.10,v.x);float al=e*smoothstep(.26,.58,a*.75+gap*.45);float th=smoothstep(.35,.8,a);vec3 c=mix(vec3(.30,.47,.50),vec3(.93,.97,.98),th)*(.20+uPow*.21)*mix(vec3(1.),uSunCol,.55)+uSkyC*.18;gl_FragColor=vec4(c,al*.95*smoothstep(0.,1.4,y));}` });
    for (const f of falls) { // follow the lip, then arc out and down
      const pos = [], uv = [], len = [], idx = [], nx = 12, ny = 34, px = -f.dz, pz = f.dx; let y = f.y, out = -3.4, vy = 0, dist = 0; const row = []; for (let j = 0; j <= ny; j++) { row.push([out, y, dist]); if (out < .4) { out += .62; dist += .62; y = Math.max(y - .02, terrain(f.x + f.dx * out, f.z + f.dz * out) + .14); } else { vy += .11; const o = .34; out += o; y -= vy; dist += Math.hypot(o, vy); y = Math.max(y, -.1); } } f.foot = out;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = i / nx - .5, w = f.w * (1 + j / ny * .35), b = Math.cos(t * Math.PI) * .5 * Math.min(1, j / 8); pos.push(f.x + f.dx * (row[j][0] + b) + px * t * w, row[j][1], f.z + f.dz * (row[j][0] + b) + pz * t * w); uv.push(i / nx, row[j][2]); len.push(f.w); if (i < nx && j < ny) { const k = j * (nx + 1) + i; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('len', new T.Float32BufferAttribute(len, 1)); g.setIndex(idx); const m = new T.Mesh(g, mat); m.renderOrder = 11; scene.add(m);
    } falls.forEach((f, i) => this.u.uFalls.value[i].set(f.x + f.dx * f.foot, f.z + f.dz * f.foot, f.w, 0));
  }
  /** Draw the world again, upside down, into the mirror. */
  reflect(cam, w, h, sky) {
    this.u.uPow.value = sky.power; this.u.uSkyC.value.copy(sky.horizon); this.mesh.position.set(Math.round(cam.position.x / 20) * 20, 0, Math.round(cam.position.z / 20) * 20);
    if (!this.q.mirror) return false; const rw = Math.max(4, w * this.q.mirror | 0), rh = Math.max(4, h * this.q.mirror | 0); this.rt.setSize(rw, rh); const c = this.cam; if (cam.position.y < .05) return false; const near = Math.hypot(cam.position.x - LAKE.x, cam.position.z - LAKE.z) < 190 || RIVER.some(r => Math.hypot(cam.position.x - r[0], cam.position.z - r[1]) < 110) || Math.hypot(cam.position.x, cam.position.z) > 430; this.u.uMirror.value = near ? 1 : 0; if (!near) return false;
    c.far = cam.far; c.near = cam.near; c.position.set(cam.position.x, -cam.position.y, cam.position.z); const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); f.y *= -1; c.up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.up.y *= -1; c.lookAt(c.position.x + f.x, c.position.y + f.y, c.position.z + f.z); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new T.Plane(new T.Vector3(0, 1, 0), .06).applyMatrix4(c.matrixWorldInverse), v = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, q = new T.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.layers.set(0); this.renderer.setRenderTarget(this.rt); this.renderer.clear(); this.renderer.render(this.scene, c); return true;
  }
}
