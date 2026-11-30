// 渲染引擎外壳：渲染器、相机、环境反射、动态光池、画质档位
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LevelView } from './levelview.js';
import { Post } from './post.js';
import { setEnv, shared } from './materials.js';

export const QUALITY = {
  high: { name: '高', pr: 1, msaa: 4, tex: 512, aniso: 8, cell: 1.0, sunShadow: 4096, spotShadow: 1024, reflect: 768, bloom: true, lights: 6 },
  mid: { name: '中', pr: 1, msaa: 2, tex: 512, aniso: 4, cell: 1.0, sunShadow: 2048, spotShadow: 1024, reflect: 512, bloom: true, lights: 6 },
  low: { name: '低', pr: 0.75, msaa: 0, tex: 256, aniso: 2, cell: 1.25, sunShadow: 1024, spotShadow: 512, reflect: 0, bloom: true, lights: 4 },
};

export class Engine {
  constructor(canvas, qname) {
    this.canvas = canvas; this.Q = QUALITY[qname] || QUALITY.high; this.qname = qname;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x161c25, 0.0085); this.shared = shared;
    this.camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 260);
    this.camera.rotation.order = 'YXZ';
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(52, 16 / 9, 0.02, 20);
    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose();
    setEnv(this.env);
    this.scene.add(new THREE.AmbientLight(0x9fb2cc, 0.09));
    // 动态点光池
    this.pool = [];
    for (let i = 0; i < this.Q.lights; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); this.scene.add(l); this.pool.push(l); }
    this.req = [];
    // 手提灯
    const sp = this.lantern = new THREE.SpotLight(0xffe2b8, 0, 42, 0.52, 0.55, 1.7);
    sp.castShadow = true; sp.shadow.mapSize.set(this.Q.spotShadow, this.Q.spotShadow); sp.shadow.camera.near = 0.25; sp.shadow.camera.far = 42; sp.shadow.bias = -0.0015; sp.shadow.normalBias = 0.03;
    this.scene.add(sp); this.scene.add(sp.target);
    this.time = 0; this.eye = 1;
    this.exposure = 1; this.exposureTarget = 1;
    this._v = new THREE.Vector3();
  }
  async init(L, world, progress) {
    this.view = new LevelView(L, world, this.scene, this.Q);
    await this.view.build(progress);
    this.post = new Post(this.renderer, this.Q, this.view.volumes);
    this.resize();
    // 预编译着色器，避免进场卡顿
    progress(0.94, '试灯');
    await new Promise((r) => setTimeout(r, 0));
    this.renderer.compile(this.scene, this.camera);
    this.view.sun.shadow.autoUpdate = false; this.view.sun.shadow.needsUpdate = true;
    if (!this.Q.reflect) this.lantern.castShadow = this.qname !== 'low';
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 1.5) * this.Q.pr;
    this.renderer.setPixelRatio(1); this.renderer.setSize(Math.floor(w * pr), Math.floor(h * pr), false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h; this.vmCamera.updateProjectionMatrix();
    if (this.post) this.post.setSize(Math.floor(w * pr), Math.floor(h * pr));
    this.viewH = Math.floor(h * pr);
  }
  // 每帧申请一盏动态点光（颜色为线性 rgb 数组）
  light(x, y, z, c, intensity, dist, prio = 0) { this.req.push({ x, y, z, c, intensity, dist, prio }); }
  assignLights() {
    const cam = this.camera.position, req = this.req;
    for (const q of req) { const d = Math.hypot(q.x - cam.x, q.y - cam.y, q.z - cam.z); q.s = q.prio * 100 + (q.intensity * q.dist) / (4 + d * d * 0.05) - (d > 60 ? 1000 : 0); }
    req.sort((a, b) => b.s - a.s);
    for (let i = 0; i < this.pool.length; i++) {
      const l = this.pool[i], q = req[i];
      if (q && q.s > -500) { l.position.set(q.x, q.y, q.z); l.color.setRGB(q.c[0], q.c[1], q.c[2]); l.intensity = q.intensity; l.distance = q.dist; }
      else l.intensity = 0;
    }
    req.length = 0;
  }
  render(dt, vm = true) {
    this.time += dt;
    this.assignLights();
    // 曝光：进亮处收得快、进暗处放得慢（像眼睛），而且只跟着“人站的地方有多亮”走 —— 枪口焰、爆闪不会带动它
    // 再加一道“看到的画面有多亮”的校正：从暗处望向亮处时把曝光收住（不发白），反过来只允许略微放开（暗处仍然是暗处）。
    // 读数本身做了慢平滑，45 毫秒的枪口焰带不动它。
    { let tgt = this.exposureTarget; const m = this.post ? this.post.meterLum : -1;
      if (m >= 0) { const ei = 0.108 / Math.max(m, 0.012); tgt = Math.min(Math.max(ei, tgt * 0.5), tgt * 1.1); }
      tgt = Math.min(1.6, Math.max(0.36, tgt)); this.exposureUsed = tgt;
      const d = tgt - this.exposure; this.exposure += d * Math.min(1, dt * (d < 0 ? 2.4 : 0.85)); }
    this.post.finalMat.uniforms.uExposure.value = this.exposure * (this.userBright || 1);   // 玩家自己调的“画面亮度”只是最后乘一下，不影响任何玩法判定
    this.view.update(dt, this.time, this.eye, this.camera.position, this.viewH, this.camera.fov);
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera, vm ? this.vmScene : null, this.vmCamera, dt, this.time, this.eye);
  }
}
