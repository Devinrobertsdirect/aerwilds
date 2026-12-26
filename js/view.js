// Puts the island together and draws a frame of it.
import * as T from 'three';
import { setRenderer, uTime, uWind } from './gfx.js';
import { Sky } from './sky.js';
import { buildMaps, Land, Water } from './land.js';
import { Trees, Meadow, Rocks } from './flora.js';
import { buildPlaces } from './places.js';
import { Post } from './post.js';
import { Air, Loops, Bursts, Force, Fruit } from './fx.js';

export const QUALITY = {
  low: { name: 'Low', scale: .75, max: 1, shadow: 1024, reach: 46, msaa: 0, ao: 1, shaft: 8, mirror: 0, grass: .62, trees: 34, treeFar: 330, tex: 256, dust: .4 },
  medium: { name: 'Medium', scale: 1, max: 1, shadow: 2048, reach: 60, msaa: 2, ao: 1, shaft: 14, mirror: .35, grass: .85, trees: 48, treeFar: 520, tex: 512, dust: .7 },
  high: { name: 'High', scale: 1, max: 1.35, shadow: 3072, reach: 72, msaa: 4, ao: 2, shaft: 22, mirror: .5, grass: 1, trees: 64, treeFar: 720, tex: 512, dust: 1 },
};
const breathe = () => new Promise(r => setTimeout(r));
export class View {
  static async make(canvas, quality, onStep) {
    const v = new View(), q = v.q = { ...QUALITY[quality] }; const r = v.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false; r.setPixelRatio(1); setRenderer(r);
    const s = v.scene = new T.Scene(), c = v.camera = new T.PerspectiveCamera(58, 1, .12, 3200); c.layers.enable(1); v.scale = 1; v.time = 0; v.hurt = 0; v.under = false;
    const steps = [['Raising the island', () => buildMaps()], ['Lighting the sky', () => { v.sky = new Sky(r, s, q.shadow); v.sky.reach(q.reach); }], ['Laying the ground', () => { v.land = new Land(r, s, q.tex); }], ['Filling the lake', () => { v.water = new Water(r, s, q); }], ['Growing the forests', () => { v.trees = new Trees(s, q); }], ['Sowing the meadows', () => { v.meadow = new Meadow(s, q); }], ['Setting the stones', () => { v.rocks = new Rocks(s); }], ['Building the towns', () => { v.places = buildPlaces(s); }], ['Waking the wind', () => { v.air = new Air(s, q.dust); v.loops = new Loops(s, v.places, q.dust); v.bursts = new Bursts(s); v.force = new Force(s, v.bursts); v.fruit = new Fruit(s); if (quality !== 'low') { v.ember = new T.PointLight('#ff8a3c', 0, 34, 1.5); s.add(v.ember); } }], ['Opening your eyes', () => { v.post = new Post(r, s, c, v.sky, q); }]];
    for (let i = 0; i < steps.length; i++) { onStep?.(steps[i][0], i / steps.length); await breathe(); steps[i][1](); }
    s.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.live) { o.updateMatrixWorld(); } }); v.resize(); onStep?.('Ready', 1); return v;
  }
  resize() { const c = this.renderer.domElement, dpr = Math.min(devicePixelRatio || 1, this.q.max) * this.q.scale * this.scale, w = Math.max(2, innerWidth * dpr | 0), h = Math.max(2, innerHeight * dpr | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post.resize(w, h); }
  frame(dt, focus) {
    this.time += dt; uTime.value = this.time; const cam = this.camera; cam.updateMatrixWorld(); const dir = new T.Vector3(); cam.getWorldDirection(dir); uWind.value = 1 + this.sky.storm * 1.6;
    this.renderer.info.reset(); this.sky.update(this.time, focus.clone().addScaledVector(dir, this.q.reach * .35)); this.land.update(cam); this.trees.update(cam.position, dir); this.rocks.update(cam.position, dir); this.meadow.update(cam.position);
    const pw = this.sky.power; this.air.u.uFocus.value.copy(cam.position).addScaledVector(dir, 9); this.air.u.uNight.value = this.sky.night; for (const o of [this.air, this.loops, this.bursts]) o.u.uPow.value = pw; this.loops.u.uSky.value.copy(this.sky.horizon); this.force.update(dt); this.bursts.flush(); for (const r of this.places.rotors) r.rotation.z += dt * .45 * uWind.value; this.places.wind.uniforms.t.value = this.time;
    // Shadows are drawn once, in the first pass, and reused by the second.
    const sm = this.renderer.shadowMap; sm.autoUpdate = false; sm.needsUpdate = true; this.tick = (this.tick || 0) + 1; if (this.tick & 1 || this.q.mirror > .4) this.water.reflect(cam, this.w, this.h, this.sky);
    this.post.render(this.sky.sun, this.time, { hurt: this.hurt, under: this.under });
  }
}
