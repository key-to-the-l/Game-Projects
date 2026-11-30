// 开发用：只加载关卡与渲染，提供自由相机，方便截图检查
import * as THREE from 'three';
import { buildLevel } from './world/level.js';
import { World } from './world/physics.js';
import { Engine } from './render/engine.js';
import { LightSys } from './game/light.js';

(async () => {
const canvas = document.getElementById('c');
const q = new URLSearchParams(location.search).get('q') || 'high';
const L = buildLevel(), world = new World(L);
for (const s of L.solids) if (s.door) s.off = true;
const eng = new Engine(canvas, q);
const t0 = performance.now();
await eng.init(L, world, (p, s) => { document.title = Math.round(p * 100) + '% ' + s; });
const lights = new LightSys(L, world, eng.view);
console.log('init ms', Math.round(performance.now() - t0), 'verts', eng.view.bake.n);
const pr = { r: 0, g: 0, b: 0 };
window.dbg = {
  eng, lights, L,
  cam(x, y, z, yaw, pitch, fov) { eng.camera.position.set(x, y, z); eng.camera.rotation.set(pitch || 0, yaw || 0, 0); if (fov) { eng.camera.fov = fov; eng.camera.updateProjectionMatrix(); } },
  lantern(on) { this.lan = on; },
  eye(v) { this.eyeV = v; },
  zone(z, on) { lights.setZone(z, on); },
  fps: 0, ready: true, eyeV: 1, lan: false,
};
let last = performance.now(), acc = 0, frames = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  acc += dt; frames++; if (acc > 1) { window.dbg.fps = Math.round(frames / acc); acc = 0; frames = 0; }
  lights.update(dt); lights.eye = window.dbg.eyeV; eng.eye = lights.eye;
  const c = eng.camera;
  if (window.dbg.lan) {
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion);
    eng.lantern.position.copy(c.position).add(new THREE.Vector3(0.2, -0.2, 0).applyQuaternion(c.quaternion)); eng.lantern.target.position.copy(c.position).addScaledVector(d, 10); eng.lantern.intensity = 90;
  } else eng.lantern.intensity = 0;
  lights.probe(c.position.x, c.position.y, c.position.z, pr);
  eng.exposureTarget = Math.max(0.85, Math.min(2.4, 1.15 / (0.35 + pr.lum * 0.5)));
  eng.render(dt, false);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.addEventListener('resize', () => eng.resize());

})();
