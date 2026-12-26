// Walls that break into real, tumbling pieces. The physics only decorates: the rules never ask it anything, so everyone may see the rubble fall differently.
import * as T from 'three';
import { terrain } from '../shared/world.mjs';
import { BOX, pbr } from './gfx.js';
const STEP = 1 / 60, MOST = 150, LIFE = 7; let J = null, loading = null;
const load = () => loading ||= import('../vendor/jolt.js').then(m => m.default()).then(j => J = j);
export class Debris {
  constructor(scene, at, half = 30) {
    this.live = []; this.acc = 0; this.scene = scene; this.o = new T.Object3D(); this.c = new T.Color();
    this.sets = Object.fromEntries(['wood', 'stone'].map(k => { const g = BOX.clone(); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const m = new T.InstancedMesh(g, pbr(k), MOST); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return [k, m]; }));
    load().then(() => { if (!this.gone) this.start(at, half); }).catch(e => console.warn('Walls will break without rubble:', e.message));
  }
  start(at, half) {
    const st = new J.JoltSettings(), pair = new J.ObjectLayerPairFilterTable(2); pair.EnableCollision(0, 1); pair.EnableCollision(1, 1); const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); for (const i of [0, 1]) { const l = new J.BroadPhaseLayer(i); bp.MapObjectToBroadPhaseLayer(i, l); J.destroy(l); }
    st.mMaxWorkerThreads = 0; st.mMaxBodies = 400; st.mObjectLayerPairFilter = pair; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
    this.jolt = new J.JoltInterface(st); J.destroy(st); this.bodies = this.jolt.GetPhysicsSystem().GetBodyInterface();
    const tris = new J.TriangleList(), n = half, s = 2, v = [new J.Vec3(), new J.Vec3(), new J.Vec3()], tri = (...p) => { p.forEach(([x, z], i) => v[i].Set(x, terrain(x, z), z)); const t = new J.Triangle(...v); tris.push_back(t); J.destroy(t); };
    for (let i = -n; i < n; i += s) for (let j = -n; j < n; j += s) { const x = at.x + i, z = at.z + j; tri([x, z], [x, z + s], [x + s, z]); tri([x + s, z], [x, z + s], [x + s, z + s]); }
    const ms = new J.MeshShapeSettings(tris), shape = ms.Create().Get(); this.add(shape, 0, 0, 0, null, false); v.forEach(q => J.destroy(q)); J.destroy(tris); this.ready = true;
  }
  add(shape, x, y, z, turn, moving) { const p = new J.RVec3(x, y, z), q = new J.Quat(...(turn || [0, 0, 0, 1])), c = new J.BodyCreationSettings(shape, p, q, moving ? J.EMotionType_Dynamic : J.EMotionType_Static, moving ? 1 : 0); c.mRestitution = .15; c.mFriction = .8; const b = this.bodies.CreateBody(c); this.bodies.AddBody(b.GetID(), moving ? J.EActivation_Activate : J.EActivation_DontActivate); J.destroy(p); J.destroy(q); J.destroy(c); return b; }
  /** pieces: [{ x, y, z, w, h, d, ry, col }], thrown away from (fx, fz). */
  shatter(kind, pieces, fx, fz) {
    if (!this.ready) return; for (const o of pieces) {
      while (this.live.length >= MOST) this.drop(this.live.shift()); const half = new J.Vec3(o.w / 2, o.h / 2, o.d / 2), shape = new J.BoxShape(half, .02), b = this.add(shape, o.x, o.y, o.z, [0, Math.sin(o.ry / 2), 0, Math.cos(o.ry / 2)], true); J.destroy(half);
      const dx = o.x - fx, dz = o.z - fz, l = Math.hypot(dx, dz) || 1, k = 2.5 + Math.random() * 3.5, v = new J.Vec3(dx / l * k + Math.random() - .5, 1.5 + Math.random() * 3, dz / l * k + Math.random() - .5), a = new J.Vec3((Math.random() - .5) * 9, (Math.random() - .5) * 5, (Math.random() - .5) * 9); this.bodies.SetLinearVelocity(b.GetID(), v); this.bodies.SetAngularVelocity(b.GetID(), a); J.destroy(v); J.destroy(a); this.live.push({ b, kind, o, t: LIFE + Math.random() * 2 });
    }
  }
  drop(q) { const id = q.b.GetID(); this.bodies.RemoveBody(id); this.bodies.DestroyBody(id); }
  update(dt) {
    if (!this.live.length) { if (this.drawn) for (const m of Object.values(this.sets)) m.count = 0; this.drawn = false; return; } this.acc = Math.min(this.acc + dt, .05); while (this.acc >= STEP) { this.acc -= STEP; this.jolt.Step(STEP, 1); }
    this.live = this.live.filter(q => (q.t -= dt) > 0 || (this.drop(q), false)); const n = { wood: 0, stone: 0 };
    for (const q of this.live) { const p = q.b.GetPosition(), r = q.b.GetRotation(), m = this.sets[q.kind], k = Math.min(1, q.t / 1.2), i = n[q.kind]++; this.o.position.set(p.GetX(), p.GetY() - (1 - k) * .3, p.GetZ()); this.o.quaternion.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW()); this.o.scale.set(q.o.w * k, q.o.h * k, q.o.d * k); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); m.setColorAt(i, this.c.set(q.o.col)); }
    for (const [k, m] of Object.entries(this.sets)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.drawn = true;
  }
  remove() { this.gone = true; for (const q of this.live) this.drop(q); this.live = []; for (const m of Object.values(this.sets)) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } if (this.jolt) J.destroy(this.jolt); this.jolt = null; this.ready = false; }
}
