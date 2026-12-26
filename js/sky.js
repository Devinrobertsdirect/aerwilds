// The sun, the moon, the sky between them, and the light they cast.
import * as T from 'three';
import { uSun, uSunCol } from './gfx.js';
import { clamp, lerp } from '../shared/world.mjs';

// Hour: zenith, horizon, sun colour, sun strength, glow, fog, ambient, exposure, shafts, density, shadow lift, highlight gain
const KEYS = [
  [0, '#060d22', '#152742', '#a9c2f2', 1.0, '#2c4a78', '#182a46', .85, 1.75, .10, .0020, '#04080f', '#e6eeff'],
  [5, '#0d1733', '#3d3c5c', '#b0bdec', .95, '#6a4b66', '#30344f', .85, 1.6, .10, .0026, '#070812', '#eee8ff'],
  [6.3, '#5b7fb8', '#f2b6a6', '#ffb07a', 3.2, '#ffc7a0', '#e0aeb4', 1.1, 1.22, .34, .0019, '#0c0810', '#fff0e4'],
  [8.2, '#4a86cf', '#f3c9bd', '#ffd2a1', 4.6, '#ffdcb6', '#d3c4d2', 1.25, 1.14, .26, .0012, '#07080c', '#fff6ea'],
  [12, '#2f72c8', '#a9cbe4', '#fff0d8', 5, '#e4ecec', '#a3c0d6', 1.3, 1.02, .13, .0010, '#03070a', '#fffaf0'],
  [16.5, '#3d79c4', '#e2cfb4', '#ffdca8', 4.7, '#ffe2b4', '#cfc4bc', 1.25, 1.1, .24, .0012, '#06070a', '#fff5e2'],
  [18.6, '#5a6fae', '#ff9f80', '#ff9455', 3.6, '#ffae78', '#e29a9c', 1.15, 1.22, .36, .0017, '#0e070c', '#ffeede'],
  [19.8, '#1c2550', '#7d4d70', '#cfa6c0', .95, '#8a5674', '#4a3f61', .9, 1.6, .12, .0024, '#080713', '#f2e8ff'],
  [24, '#060d22', '#152742', '#a9c2f2', 1.0, '#2c4a78', '#182a46', .85, 1.75, .10, .0020, '#04080f', '#e6eeff'],
];
const col = h => new T.Color(h), K = KEYS.map(k => k.map((v, i) => typeof v === 'string' ? col(v) : v));

export class Sky {
  constructor(renderer, scene, shadow) {
    this.renderer = renderer; this.scene = scene; this.hour = 8; this.sunDir = uSun.value; this.sunColor = new T.Color(); this.fogColor = new T.Color(); this.glowColor = new T.Color(); this.lift = new T.Color(); this.gain = new T.Color(); this.zenith = new T.Color(); this.horizon = new T.Color(); this.shaft = .5; this.density = .001; this.exposure = 1; this.saturation = 1.22; this.night = 0; this.tint = new T.Color(1, 1, 1); this.storm = 0;
    const u = this.uniforms = { uSunD: { value: this.sunDir }, uZen: { value: this.zenith }, uHor: { value: this.horizon }, uGlow: { value: this.glowColor }, uSunC: { value: this.sunColor }, uT: { value: 0 }, uNight: { value: 0 }, uCloud: { value: .5 }, uFogC: { value: this.fogColor } };
    this.dome = new T.Mesh(new T.SphereGeometry(3000, 40, 24), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, depthTest: true, toneMapped: false,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 uSunD,uZen,uHor,uGlow,uSunC,uFogC;uniform float uT,uNight,uCloud;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
      void main(){vec3 r=normalize(d);float y=max(r.y,0.),s=max(dot(r,uSunD),0.);vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.75,y),.62));c=mix(c,uGlow*1.15,pow(s,5.)*.55*(1.-y*.7));c=mix(uFogC,c,smoothstep(-.02,.11,r.y));
        c+=uSunC*(pow(s,900.)*9.*(1.-uNight)+pow(s,60.)*.10);
        if(uNight>.01){float m=smoothstep(.99955,.9997,s);c+=vec3(.9,.95,1.)*m*2.2*uNight*(.75+.25*n(r.xy*160.));vec2 q=r.xz/(.35+abs(r.y))*62.;vec2 i=floor(q);float st=h(i);c+=vec3(.8,.9,1.)*step(.985,st)*smoothstep(.42,0.,length(fract(q)-.5))*(.5+.5*sin(uT*2.+st*900.))*uNight*smoothstep(0.,.2,r.y)*1.1;}
        if(r.y>.008){vec2 p=r.xz/(r.y+.14)*1.05+vec2(uT*.0035,uT*.002);float f=fb(p*1.35),cv=smoothstep(1.02-uCloud*.75,1.34-uCloud*.75,f+fb(p*3.7+9.)*.42);float lit=clamp(.55+(f-fb(p*1.35+uSunD.xz*.16))*3.4,0.,1.);vec3 cl=mix(mix(uZen,uFogC,.55)*.92,mix(uGlow,vec3(1.),.35)*1.25,lit)*(1.-uNight*.78);cl+=uSunC*pow(s,14.)*.22*(1.-cv*.5);c=mix(c,cl,cv*smoothstep(.01,.16,r.y)*.88);}
        gl_FragColor=vec4(c,1.);}` })); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    this.sun = new T.DirectionalLight('#fff', 3); this.sun.castShadow = true; const sh = this.sun.shadow; sh.mapSize.set(shadow, shadow); sh.bias = -.0004; sh.normalBias = .06; sh.radius = 2.2; Object.assign(sh.camera, { near: 1, far: 420 }); this.reach(72); scene.add(this.sun, this.sun.target);
    this.fill = new T.HemisphereLight('#cfe0ff', '#5a5136', .5); scene.add(this.fill);
    this.envScene = new T.Scene(); this.envDome = new T.Mesh(this.dome.geometry, this.dome.material); const ground = new T.Mesh(new T.CircleGeometry(3000, 24), new T.MeshBasicMaterial({ color: '#4d5236' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -12; this.bounce = ground.material; this.envScene.add(this.envDome, ground); this.pmrem = new T.PMREMGenerator(renderer); this.baked = -9; this.set(8);
  }
  reach(r) { const c = this.sun.shadow.camera; Object.assign(c, { left: -r, right: r, top: r, bottom: -r }); c.updateProjectionMatrix(); this.r = r; }
  set(hour) {
    hour = ((hour % 24) + 24) % 24; this.hour = hour; let i = 0; while (K[i + 1][0] < hour) i++; const a = K[i], b = K[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1), f = t * t * (3 - 2 * t);
    this.zenith.lerpColors(a[1], b[1], f); this.horizon.lerpColors(a[2], b[2], f); this.sunColor.lerpColors(a[3], b[3], f); this.power = lerp(a[4], b[4], f); this.glowColor.lerpColors(a[5], b[5], f); this.fogColor.lerpColors(a[6], b[6], f); this.amb = lerp(a[7], b[7], f); this.exposure = lerp(a[8], b[8], f); this.shaft = lerp(a[9], b[9], f); this.density = lerp(a[10], b[10], f); this.lift.lerpColors(a[11], b[11], f); this.gain.lerpColors(a[12], b[12], f);
    this.fogColor.multiply(this.tint); this.horizon.multiply(this.tint); if (this.storm > 0) { const g = new T.Color('#3b4152'); for (const c of [this.zenith, this.horizon, this.fogColor, this.glowColor]) c.lerp(g, this.storm * .6); this.power *= 1 - this.storm * .5; this.density *= 1 + this.storm; }
    const day = hour > 5.4 && hour < 19.4, h = day ? (hour - 5.4) / 14 : ((hour + 24 - 19.4) % 24) / 10, el = Math.sin(h * Math.PI), az = -1.15 + h * 2.5; // low, slanting light all day long
    const e = day ? .16 + el * .74 : .3 + el * .5; this.sunDir.set(Math.sin(az) * Math.cos(e) * -1, Math.sin(e), Math.cos(az) * Math.cos(e) * (day ? -.35 - .3 * el : .5)).normalize(); if (day) this.sunDir.x = Math.cos(h * Math.PI) * Math.cos(e) * .95; this.sunDir.normalize();
    this.night = clamp(1 - (this.power - 1) / 1.6, 0, 1) * (hour > 18.8 || hour < 6.2 ? 1 : 0); uSunCol.value.copy(this.sunColor);
  }
  update(time, focus) {
    const u = this.uniforms; u.uT.value = time; u.uNight.value = this.night; u.uCloud.value = .5 + this.storm * .45; this.sun.color.copy(this.sunColor); this.sun.intensity = this.power; this.fill.intensity = .55 * this.amb; this.fill.color.copy(this.horizon);
    // Snap the shadow box to its own texels so shadows never crawl.
    const s = this.sun.shadow, tx = this.r * 2 / s.mapSize.x, d = this.sunDir, right = new T.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(right), a = Math.round(focus.dot(right) / tx) * tx, b = Math.round(focus.dot(up) / tx) * tx, c = focus.dot(d);
    const p = right.multiplyScalar(a).add(up.multiplyScalar(b)).add(d.clone().multiplyScalar(c)); this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(d, 210); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld();
    if (Math.abs(this.hour - this.baked) > .2 || Math.abs(this.storm - (this.bakedStorm || 0)) > .25) { this.baked = this.hour; this.bakedStorm = this.storm; this.bounce.color.set('#565a3a').multiply(this.sunColor).multiplyScalar(.25 + this.power * .22); const old = this.env; this.env = this.pmrem.fromScene(this.envScene, .02, 1, 4000); this.scene.environment = this.env.texture; old?.dispose(); }
    this.scene.environmentIntensity = this.amb * 1.1;
  }
}
