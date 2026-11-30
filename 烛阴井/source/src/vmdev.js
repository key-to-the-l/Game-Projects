// 开发用：单独预览第一人称模型（腰射 / 机瞄 / 侧视）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setEnv } from './render/materials.js';
import { VMKit } from './game/viewmodel.js';
const canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, antialias: true });
r.setSize(1600, 900, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.setScissorTest(true);
const pm = new THREE.PMREMGenerator(r); setEnv(pm.fromScene(new RoomEnvironment(), 0.03).texture);
const scene = new THREE.Scene();
const kit = new VMKit();
const models = [kit.carbine(), kit.scatter(), kit.bolt()]; const lan = kit.lantern();
for (const m of models) scene.add(m); scene.add(lan);
kit.lanGlass.material.color.setRGB(2.6, 1.7, 0.7); kit.tubeC.material.color.setRGB(3, 1.4, 0.3); kit.strRest[0].visible = false;
const q = new URLSearchParams(location.search); const lum = parseFloat(q.get('l') || '1');
for (const m of kit.mats) { m.userData.probe.uPL.value.setRGB(1.0 * lum, 0.86 * lum, 0.68 * lum); m.userData.probe.uPD.value.set(-0.45, 0.8, 0.35); }
const cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.02, 20), side = new THREE.PerspectiveCamera(30, 16 / 9, 0.02, 20);
const big = q.get('big');
function draw() {
  const W = 1600, H = 900, cw = big ? 1600 : W / 3, ch = big ? 900 : H / 3;
  for (let i = 0; i < 3; i++) {
    if (big && +big[0] !== i) continue;
    for (let row = 0; row < 3; row++) {
      if (big && +big[1] !== row) continue;
      const mdl = models[i], u = mdl.userData;
      for (const m of models) m.visible = m === mdl;
      lan.visible = row === 0;
      if (row === 0) { mdl.position.fromArray(u.hip); mdl.rotation.set(0, u.yaw || 0, 0); lan.position.set(-0.27, -0.085, -0.5); }
      else if (row === 1) { mdl.position.fromArray(u.ads); mdl.rotation.set(0, 0, 0); }
      else { mdl.position.set(0, 0, 0); mdl.rotation.set(0, 0, 0); }
      const c = row === 2 ? side : cam;
      if (row === 2) { const a = parseFloat(q.get('a') || '0.9'); side.position.set(-Math.sin(a) * 1.25, 0.32, -0.14 - Math.cos(a) * 1.25 + 0.3); side.lookAt(0, -0.02, -0.14); }
      const x = big ? 0 : i * cw, y = big ? 0 : H - (row + 1) * ch;
      r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); r.setClearColor(row === 2 ? 0x30343a : 0x4a443c, 1); r.clear(); r.render(scene, c);
    }
  }
  window.vmReady = true;
}
draw(); setTimeout(draw, 300);
