// Fractal trees, and a meadow of instanced grass, ferns, flowers and reeds that follows the camera.
import * as T from 'three';
import { pbr, leafMaterial, leafDepth, sway, lumpy, uTime, uWind, uSun, uSunCol, card, mat4, Build, smoothNormals } from './gfx.js';
import { maps, HEIGHT_GLSL, falls } from './land.js';
import { rng, layout, HALF, N, CELL, terrain, LAKE, slope } from '../shared/world.mjs';

/* ---------- fractal trees ---------- */
const KINDS = {
  oak: { seed: 3, h: 3.3, r: .34, depth: 4, split: [2, 3], ang: .62, len: .74, bend: .22, leaf: 'oak', tint: ['#a3b25c', '#8fa653', '#b7b55a'], card: 1.75, n: 5, up: .12 },
  blossom: { seed: 11, h: 1.75, r: .30, depth: 5, split: [2, 3], ang: .70, len: .78, bend: .42, leaf: 'blossom', tint: ['#ffd9df', '#ffc3cf', '#fff0ee'], card: 1.35, n: 5, up: -.02 },
  maple: { seed: 23, h: 2.3, r: .29, depth: 4, split: [2, 3], ang: .66, len: .78, bend: .30, leaf: 'maple', tint: ['#e2542f', '#ef8a35', '#d63a35'], card: 1.45, n: 6, up: .04 },
  willow: { seed: 31, h: 2.6, r: .42, depth: 4, split: [2, 3], ang: .7, len: .72, bend: .3, leaf: 'willow', tint: ['#a7b071', '#8ea268'], card: 2.9, n: 2, up: .05, hang: true },
  dead: { seed: 47, h: 2.4, r: .32, depth: 5, split: [2, 2], ang: .74, len: .72, bend: .5, leaf: null, tint: ['#5b4d47'], up: .05 },
};
function limb(out, a, b, ra, rb, sides, v0) { // one tapered segment
  const d = b.clone().sub(a), l = d.length(); d.normalize(); const s = Math.abs(d.y) > .95 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), u = new T.Vector3().crossVectors(d, s).normalize(), w = new T.Vector3().crossVectors(d, u);
  const base = out.pos.length / 3, reps = Math.max(1, Math.round(ra * 5)); for (let j = 0; j < 2; j++) for (let i = 0; i <= sides; i++) { const t = i / sides * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), r = j ? rb : ra, p = j ? b : a; const n = u.clone().multiplyScalar(c).addScaledVector(w, q); out.pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); out.nor.push(n.x, n.y, n.z); out.uv.push(i / sides * reps, v0 + (j ? l * .5 : 0)); out.col.push(1, 1, 1); }
  for (let i = 0; i < sides; i++) { const k = base + i, m = k + sides + 1; out.idx.push(k, k + 1, m, k + 1, m + 1, m); }
}
function growTree(k, seed) {
  const R = rng(seed), wood = { pos: [], nor: [], uv: [], idx: [], col: [] }, tips = [];
  const grow = (p, d, len, r, depth) => {
    const segs = depth > 2 ? 3 : 2; let a = p.clone(), dir = d.clone(), ra = r;
    for (let i = 0; i < segs; i++) { dir.add(new T.Vector3((R() - .5) * k.bend, (R() - .3) * k.bend * .5 + k.up, (R() - .5) * k.bend)).normalize(); const b = a.clone().addScaledVector(dir, len / segs), rb = r * (1 - (i + 1) / segs * .36); if (depth > 0 || i < 1) limb(wood, a, b, ra, rb, depth > 3 ? 9 : depth > 2 ? 7 : depth > 1 ? 5 : 3, i * .4); a = b; ra = rb; if (depth <= 1 && i) tips.push([a.clone(), dir.clone()]); }
    if (!depth) { tips.push([a, dir]); return; }
    const n = k.split[0] + (R() < .55 ? k.split[1] - k.split[0] : 0), turn = R() * 6.28;
    for (let i = 0; i < n; i++) { const t = turn + i / n * 6.283 + (R() - .5) * .7, s = new T.Vector3(Math.cos(t), 0, Math.sin(t)); s.addScaledVector(dir, -s.dot(dir)).normalize(); const an = k.ang * (.65 + R() * .6), nd = dir.clone().multiplyScalar(Math.cos(an)).addScaledVector(s, Math.sin(an)); grow(a, nd, len * k.len * (.82 + R() * .36), ra * (n > 2 ? .66 : .74), depth - 1); }
  };
  // Flared, rooted base.
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + R(); limb(wood, new T.Vector3(Math.cos(a) * k.r * 2.7, -.25, Math.sin(a) * k.r * 2.7), new T.Vector3(Math.cos(a) * k.r * .4, k.r * 2.3, Math.sin(a) * k.r * .4), k.r * .30, k.r * .55, 5, 0); }
  grow(new T.Vector3(0, -.2, 0), new T.Vector3((R() - .5) * .2, 1, (R() - .5) * .2).normalize(), k.h, k.r, k.depth); return { wood, tips, R };
}
function woodGeo(w) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(w.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(w.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(w.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(w.col, 3)); g.setIndex(w.idx); return g; }
function leafCards(list, center, squash = .8) { // [pos, size, quaternion, hang]
  const pos = [], nor = [], uv = [], idx = [], v = new T.Vector3(), n = new T.Vector3(); for (const [p, s, q, hang] of list) { const b = pos.length / 3; for (const [x, y, U, V] of [[-.5, -.5, 0, 1], [.5, -.5, 1, 1], [.5, .5, 1, 0], [-.5, .5, 0, 0]]) { v.set(x * s, (hang ? y - .5 : y) * s, 0).applyQuaternion(q).add(p); pos.push(v.x, v.y, v.z); n.copy(v).sub(center); n.y = n.y * squash + .55; n.normalize(); nor.push(n.x, n.y, n.z); uv.push(U, V); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const rq = R => new T.Quaternion().setFromEuler(new T.Euler((R() - .5) * 2.4, R() * 6.28, (R() - .5) * 2.4));
function makeKind(name) {
  if (name === 'fir') {
    const R = rng(77), near = [], far = [], wood = { pos: [], nor: [], uv: [], idx: [], col: [] }, H = 10.5; limb(wood, new T.Vector3(0, -.3, 0), new T.Vector3(.1, H * .5, 0), .30, .17, 7, 0); limb(wood, new T.Vector3(.1, H * .5, 0), new T.Vector3(0, H, 0), .17, .02, 5, 2);
    for (let i = 0; i < 24; i++) { const t = i / 24, y = 1.1 + t * (H - 1.2), L = (1 - t) * 3 + .5, n = Math.round(8 - t * 3); for (let j = 0; j < n; j++) { const a = j / n * 6.283 + i * 1.3 + R() * .4, droop = -.28 - (1 - t) * .22 + R() * .15, q = new T.Quaternion().setFromEuler(new T.Euler(0, -a + Math.PI / 2, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - droop, 0, 0))).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, (R() - .5) * .9, 0))), p = new T.Vector3(Math.cos(a) * L * .5, y + droop * L * .5, Math.sin(a) * L * .5); near.push([p, L * 1.12, q]); if (j % 2 === 0 && i % 2 === 0) far.push([p, L * 1.7, q]); } }
    return { wood: woodGeo(wood), near: leafCards(near, new T.Vector3(0, 2, 0), .5), far: leafCards(far, new T.Vector3(0, 2, 0), .5), leaf: 'fir', tints: ['#6f9084', '#5d8078', '#7d9a86'] };
  }
  if (name === 'palm') {
    const wood = { pos: [], nor: [], uv: [], idx: [], col: [] }, near = [], far = [], R = rng(91); let a = new T.Vector3(0, -.3, 0); for (let i = 0; i < 9; i++) { const b = new T.Vector3(Math.sin(i * .16) * i * .13, i * .82 + .5, 0); limb(wood, a, b, .30 - i * .014, .26 - i * .014, 7, i); a = b; } const top = a;
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const y = i / 9 * 6.283 + r * .35, tilt = .55 + r * .55 + R() * .2; let p = top.clone(); const L = 3.4; for (let s = 0; s < 1; s++) { const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, y, 0, 'YXZ')); near.push([p.clone().add(new T.Vector3(0, L / 2, 0).applyQuaternion(q)), L, q]); if (r) far.push([p.clone().add(new T.Vector3(0, L / 2, 0).applyQuaternion(q)), L, q]); } }
    return { wood: woodGeo(wood), near: leafCards(near, top.clone().add(new T.Vector3(0, -1.5, 0))), far: leafCards(far, top), leaf: 'palm', tints: ['#a9b469', '#94a65c'] };
  }
  const k = KINDS[name], { wood, tips, R } = growTree(k, k.seed), center = tips.reduce((c, t) => c.add(t[0]), new T.Vector3()).divideScalar(tips.length || 1); center.y -= .8; const near = [], far = [];
  if (k.leaf) for (const [p, d] of tips) for (let i = 0; i < k.n; i++) { const s = k.card * (.75 + R() * .5), q = k.hang ? new T.Quaternion().setFromEuler(new T.Euler(0, R() * 6.28, 0)) : rq(R), at = p.clone().add(new T.Vector3(R() - .5, R() - .4, R() - .5).multiplyScalar(k.hang ? .8 : k.card * .85)); near.push([at, s, q, k.hang]); }
  if (k.leaf) { const step = Math.max(1, Math.round(near.length / 54)); for (let i = 0; i < near.length; i += step) far.push([near[i][0], near[i][1] * Math.min(2.5, Math.sqrt(step) * .92), near[i][2], k.hang]); }
  return { wood: woodGeo(wood), near: k.leaf ? leafCards(near, center) : null, far: k.leaf ? leafCards(far, center) : null, leaf: k.leaf, tints: k.tint };
}
export class Trees {
  constructor(scene, q) {
    this.q = q; this.last = new T.Vector3(1e9, 0, 0); this.sets = []; const bark = sway(pbr('bark').clone(), 1), barkD = sway(new T.MeshDepthMaterial(), 1), dead = sway(pbr('bark', { color: '#8d7f78' }).clone(), .4), by = {}; for (const t of layout.trees) (by[t.kind] ||= []).push(t);
    for (const [name, list] of Object.entries(by)) {
      const k = makeKind(name), n = list.length, R = rng(5 + n), mk = (geo, mat, dep, cast) => { if (!geo) return null; const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = dep; m.count = 0; scene.add(m); return m; };
      const lm = k.leaf && leafMaterial(k.leaf, { through: name === 'blossom' ? .42 : .6 }), ld = k.leaf && leafDepth(k.leaf), wm = name === 'dead' ? dead : bark;
      const trunkFar = new T.CylinderGeometry(.12, .3, 4, 5).translate(0, 1.8, 0); trunkFar.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(trunkFar.attributes.position.count * 3).fill(1), 3));
      const s = { list, wood: mk(k.wood, wm, barkD, true), near: mk(k.near, lm, ld, true), far: mk(k.far, lm, ld, true), trunk: mk(name === 'dead' ? k.wood : trunkFar, wm, barkD, false) }; for (const m of [s.near, s.far]) if (m) m.setColorAt(0, new T.Color());
      s.mats = list.map(t => new T.Matrix4().compose(new T.Vector3(t.x, t.y, t.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), t.rot), new T.Vector3(t.s, t.s * (.92 + R() * .2), t.s))); s.cols = list.map(() => new T.Color(k.tints[R() * k.tints.length | 0]).multiplyScalar(.86 + R() * .28)); this.sets.push(s);
    }
  }
  update(cam, dir) {
    if (cam.distanceToSquared(this.last) < 25 && this.dir?.dot(dir) > .985) return; this.last.copy(cam); this.dir = dir.clone(); const R1 = this.q.trees, R2 = this.q.treeFar;
    for (const s of this.sets) {
      let a = 0, b = 0; for (let i = 0; i < s.list.length; i++) { const t = s.list[i], dx = t.x - cam.x, dz = t.z - cam.z, d = Math.hypot(dx, dz); if (d > R2) continue; if (d > 75 && dx * dir.x + dz * dir.z < d * .3) continue; // behind the camera, beyond shadow reach
        if (d < R1) { s.wood.setMatrixAt(a, s.mats[i]); if (s.near) { s.near.setMatrixAt(a, s.mats[i]); s.near.setColorAt(a, s.cols[i]); } a++; } else { s.trunk.setMatrixAt(b, s.mats[i]); if (s.far) { s.far.setMatrixAt(b, s.mats[i]); s.far.setColorAt(b, s.cols[i]); } b++; } }
      for (const [m, n] of [[s.wood, a], [s.near, a], [s.far, b], [s.trunk, b]]) if (m) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }
}

/* ---------- meadow ---------- */
const CARPET = /* glsl */`
attribute vec2 cell;uniform vec2 uO;uniform float uGap,uSpan;uniform sampler2D tA,tB;uniform float uTime,uWind;uniform vec3 uFeet[4];varying float vK;varying vec3 vTint;varying float vY;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;
/** One draw call of plants, laid on a grid that slides with the camera and is planted on the GPU. */
function carpet(scene, geo, base, { count, gap, want, size, bend, tint, layer = 1, light, split = 0 }) {
  const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); const c = new Float32Array(count * count * 2); let n = 0; const half = count / 2; const cells = []; for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) { const x = i - half, y = j - half; if (Math.hypot(x, y) < half) cells.push([x, y]); } cells.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); for (const [x, y] of cells) { c[n++] = x; c[n++] = y; } g.setAttribute('cell', new T.InstancedBufferAttribute(c.subarray(0, n), 2)); g.instanceCount = n / 2;
  const u = { uO: { value: new T.Vector2() }, uGap: { value: gap }, uSpan: { value: half * gap }, tH: { value: maps.height }, tA: { value: maps.a }, tB: { value: maps.b }, uTime, uWind, uFeet: { value: feet }, uSun, uSunCol };
  const m = base; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = CARPET + HEIGHT_GLSL + '\n' + s.vertexShader
    .replace('#include <beginnormal_vertex>', `vec2 id=uO+cell;vec2 rnd=vec2(h2(id),h2(id+17.3));vec2 wp=(id+rnd*.94)*uGap;vec4 hh=hAt(wp);vec2 muv=(wp+${HALF}.+1.)/${N * CELL}.;vec4 A=texture2D(tA,muv),B=texture2D(tB,muv);float patchy=vn2(wp*.07)*.6+vn2(wp*.31)*.4;float r3=h2(id+5.1),r4=h2(id+9.7);float keep=(${want})*smoothstep(1.,2.1,hh.x)*smoothstep(.80,.90,hh.w)*(1.-smoothstep(.15,.5,B.b));float dc=distance(wp,cameraPosition.xz)/uSpan;float grow=step(r3,keep)*(1.-smoothstep(.72,1.,dc+r4*.12));float an=rnd.x*6.283;float cs=cos(an),sn=sin(an);vec3 gn=normalize(hh.ywz);vec3 objectNormal=gn;`)
    .replace('#include <begin_vertex>', `float sz=(${size})*grow*smoothstep(1.2,4.5,distance(cameraPosition,vec3(wp.x,hh.x+.4,wp.y)));vec3 q=position;q.xz=mat2(cs,sn,-sn,cs)*q.xz;q*=sz;float ky=${bend ? 'uv.y' : '1.-uv.y'};vK=ky;vY=r4;float gust=sin(uTime*1.5+wp.x*.12+wp.y*.09)*.5+sin(uTime*.63+wp.x*.035-wp.y*.05)*.7+.55;vec2 wv=vec2(.8,.45)*gust*uWind+vec2(sin(uTime*4.1+rnd.x*40.),cos(uTime*3.7+rnd.y*40.))*.12;q.xz+=wv*ky*ky*sz*.24;q.y-=ky*ky*dot(wv,wv)*sz*.03;
      for(int i=0;i<4;i++){vec2 dd=wp-uFeet[i].xz;float fd=length(dd);float k=smoothstep(1.15,.2,fd)*step(abs(uFeet[i].y-hh.x),1.2);q.xz+=dd/(fd+.05)*k*ky*sz*.7;q.y*=1.-k*.62;}
      vec3 transformed=vec3(wp.x,hh.x-.06,wp.y)+q;if(sz<.02)transformed=vec3(0.,-99.,0.);vTint=${tint};`);
    s.fragmentShader = 'varying float vK,vY;varying vec3 vTint;uniform vec3 uSunCol;\n' + s.fragmentShader.replace('#include <map_fragment>', m.map ? `vec4 tx=texture2D(map,vMapUv);vec2 ts=vec2(textureSize(map,0))*vMapUv;float ml=max(0.,.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts)))));tx.a*=1.+ml*.10;diffuseColor*=tx;diffuseColor.rgb*=vTint*mix(.42,1.08,vK);` : 'diffuseColor.rgb=vTint*mix(.30,1.12,vK);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 L=directionalLights[0].direction;float sh=1.;
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.05,1.05,.55)*(pow(max(dot(normalize(vViewPosition),-L),0.),4.)*.85+.10)*vK*sh;}
      #endif`); }; m.customProgramCacheKey = () => 'carpet' + want + size + tint; const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(layer); scene.add(mesh); if (light) { const near = cells.findIndex(c => Math.hypot(...c) * gap > split), all = n / 2; if (near > 0) { g.instanceCount = near; const f = new T.InstancedBufferGeometry(); f.index = light.index; for (const k of ['position', 'normal', 'uv']) f.setAttribute(k, light.attributes[k]); f.setAttribute('cell', new T.InstancedBufferAttribute(c.slice(near * 2, n), 2)); f.instanceCount = all - near; const m2 = new T.Mesh(f, m); m2.frustumCulled = false; m2.receiveShadow = true; m2.layers.set(layer); scene.add(m2); } } return { mesh, u, gap, g, total: n / 2 };
}
export const feet = [0, 1, 2, 3].map(() => new T.Vector3(0, -99, 0));
function blades(light) { // a tuft of seven curved blades; far away, five wider slivers
  const R = rng(9), pos = [], uv = [], idx = []; for (let b = 0; b < (light ? 5 : 7); b++) { const a = b / 7 * 6.28 + R(), x = Math.cos(a) * R() * .2, z = Math.sin(a) * R() * .2, h = .55 + R() * .5, lean = .10 + R() * .30, w = (.022 + R() * .014) * (light ? 1.7 : 1), dx = Math.cos(a), dz = Math.sin(a), k = pos.length / 3; if (light) { for (const q of [-1, 1]) { pos.push(x - dz * w * q, 0, z + dx * w * q); uv.push(q * .5 + .5, 0); } pos.push(x + dx * lean, h, z + dz * lean); uv.push(.5, 1); idx.push(k, k + 1, k + 2); continue; } for (let i = 0; i < 3; i++) { const t = i / 3, W = w * (1 - t * .55), l = lean * t * t; for (const s of [-1, 1]) { pos.push(x + dx * l - dz * W * s, h * t, z + dz * l + dx * W * s); uv.push(s * .5 + .5, t); } } pos.push(x + dx * lean, h, z + dz * lean); uv.push(.5, 1); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const crossed = (n, w, h) => { const pos = [], uv = [], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, b = pos.length / 3; pos.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s); uv.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
/** A fern: arching fronds, each a bent strip of cut-out card. */
export function fernGeo(n = 8, len = 1) { const pos = [], uv = [], idx = [], R = rng(21); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .4, c = Math.cos(a), s = Math.sin(a), b = pos.length / 3, L = len * (.8 + R() * .35), lift = .75 + R() * .3; for (let j = 0; j <= 4; j++) { const t = j / 4, r = L * (t * .95), y = L * (Math.sin(t * 2.1) * lift * .62), w = .30 * L; for (const q of [-1, 1]) { pos.push(c * r - s * w * q, y, s * r + c * w * q); uv.push(q * .5 + .5, 1 - t); } if (j < 4) { const k = b + j * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); return g; }
export class Meadow {
  constructor(scene, q) {
    const cut = (t, o = {}) => { const m = new T.MeshStandardMaterial({ map: card(t), alphaTest: .4, side: T.DoubleSide, roughness: .85, envMapIntensity: .7, ...o }); m.alphaToCoverage = true; return m; }; this.c = [];
    if (!q.grass) return; const k = q.grass;
    this.c.push(carpet(scene, blades(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .72, envMapIntensity: .7 }), { light: blades(true), split: 13, count: Math.round(230 * k), gap: .36, want: '(A.r*1.1+A.g*.55+A.b*.8+A.a*.03)*smoothstep(.10,.42,patchy+.12)', size: '(.34+patchy*.42+A.b*.30)*(.72+r4*.5)', bend: true, tint: 'mix(mix(vec3(.17,.33,.055),vec3(.38,.47,.11),patchy+r4*.25-.15),vec3(.10,.21,.045),A.g)*mix(1.,.85,A.b)+vec3(.12,.06,0.)*step(.93,r4)' }));
    this.c.push(carpet(scene, fernGeo(7, 1), cut('fern'), { count: Math.round(74 * k), gap: 1.35, want: '(A.g*.75+A.b*.35+A.r*.10)*smoothstep(.35,.62,patchy)', size: '.55+r4*.65', tint: 'mix(vec3(.46,.62,.32),vec3(.78,.84,.44),r4)' }));
    this.c.push(carpet(scene, crossed(2, .8, .8), cut('flower'), { count: Math.round(88 * k), gap: 1.0, want: '(A.r*.62+A.g*.12)*smoothstep(.50,.66,vn2(wp*.05+20.))', size: '.55+r4*.35', tint: 'mix(vec3(1.,.96,.86),mix(vec3(1.,.55,.62),vec3(.66,.62,1.),step(.5,vn2(wp*.03+3.))),step(.42,r4))' }));
    this.c.push(carpet(scene, crossed(2, 1.6, 2.2), cut('reed'), { count: Math.round(40 * k), gap: 2.2, want: 'A.b*.6*smoothstep(.4,.6,patchy)+(1.-smoothstep(2.0,3.4,hh.x))*(A.r+A.g+A.b)*.8', size: '.6+r4*.5', tint: 'vec3(.95,.95,.72)' }));
    this.cliffs(scene);
  }
  /** Ferns and hanging vines rooted into the rock around the falls. */
  cliffs(scene) {
    const R = rng(404), fern = [], vine = [], o = new T.Object3D(); for (let i = 0; i < 5200 && fern.length < 420; i++) { const x = -146 + R() * 108, z = -88 + R() * 80, s = slope(x, z), y = terrain(x, z); if (y < .8 || y > 44 || s < .6 || falls.some(f => { const dx = x - f.x, dz = z - f.z, a = dx * f.dx + dz * f.dz, c = Math.abs(dx * -f.dz + dz * f.dx); return a > -3 && a < 16 && c < f.w * .75; })) continue; const gx = terrain(x - 1, z) - terrain(x + 1, z), gz = terrain(x, z - 1) - terrain(x, z + 1), a = Math.atan2(gx, gz); if (s > 1.3 && R() < .4 && vine.length < 150) { o.position.set(x + Math.sin(a) * .9, y + 1.6, z + Math.cos(a) * .9); o.rotation.set(-.08, a, 0); o.scale.set(1.6 + R(), 2.4 + R() * 2.4, 1); o.updateMatrix(); vine.push(o.matrix.clone()); } else { o.position.set(x + Math.sin(a) * .55, y + .25, z + Math.cos(a) * .55); o.rotation.set(Math.min(.85, s * .4), a, 0, 'YXZ'); o.scale.setScalar(.8 + R() * 1.1); o.updateMatrix(); fern.push(o.matrix.clone()); } }
    const put = (g, tex, list, tint) => { const m = new T.InstancedMesh(g, leafMaterial(tex, { tint, through: .5 }), list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.customDepthMaterial = leafDepth(tex); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
    put(fernGeo(7, 1), 'fern', fern, '#9ab86a'); const v = new T.PlaneGeometry(1, 1).translate(0, -.5, 0), uv = v.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); put(v, 'vine', vine, '#b4cf7c');
  }
  update(cam) { for (const c of this.c) c.u.uO.value.set(Math.round(cam.x / c.gap), Math.round(cam.z / c.gap)); }
}

/* ---------- rocks ---------- */
/** Boulders in three levels of detail, sorted by distance as you move. */
export class Rocks {
  constructor(scene) {
    this.last = new T.Vector3(1e9, 0, 0); this.sets = []; const by = {}, R = rng(8); for (const r of layout.rocks) { const wet = r.y < 3 || Math.hypot(r.x - LAKE.x, r.z - LAKE.z) < 90; (by[r.v + (wet || Math.hypot(r.x, r.z) < 420 && r.z > -190 && r.x < 160 ? 'm' : 'r')] ||= []).push(r); }
    for (const [k, list] of Object.entries(by)) { const lod = [9, 4, 2].map(d => { const g = lumpy(new T.IcosahedronGeometry(1, d), .62, 1.15, 5 + k.charCodeAt(0) * 3.1, v => { v.y = v.y > 0 ? v.y * .82 : v.y * .55; }), p = g.attributes.position, uv = [], n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); ay > ax && ay > az ? uv.push(p.getX(i) * .55, p.getZ(i) * .55) : ax > az ? uv.push(p.getZ(i) * .55, p.getY(i) * .55) : uv.push(p.getX(i) * .55, p.getY(i) * .55); } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); const m = new T.InstancedMesh(g, pbr(k[1] === 'm' ? 'mossrock' : 'rock'), list.length); m.castShadow = d > 2; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; }); this.sets.push({ list, lod, mats: list.map(r => mat4(r.x, r.y, r.z, (R() - .5) * .5, r.rot, (R() - .5) * .5, r.s, r.s * r.sy, r.s * (.8 + R() * .4)).clone()) }); }
  }
  update(cam, dir) {
    if (cam.distanceToSquared(this.last) < 16 && this.dir?.dot(dir) > .985) return; this.last.copy(cam); this.dir = dir.clone();
    for (const s of this.sets) { const n = [0, 0, 0]; s.list.forEach((r, i) => { const dx = r.x - cam.x, dz = r.z - cam.z, d = Math.hypot(dx, dz) / Math.max(.7, r.s); if (d > 260 || d * r.s > 70 && dx * dir.x + dz * dir.z < Math.hypot(dx, dz) * .3) return; const l = d < 15 ? 0 : d < 55 ? 1 : 2; s.lod[l].setMatrixAt(n[l]++, s.mats[i]); }); s.lod.forEach((m, l) => { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; }); }
  }
}
