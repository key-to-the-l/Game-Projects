// 场上的东西：烬（战利品）、灯闸、金库、补给、灯座、撤离点、照明弹、墨雾、遗烬袋
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { probeMat } from '../render/materials.js';
import { F_SHOT, DIRS } from '../world/levelkit.js';
import { ZONE_BY_ID } from '../world/level.js';
import { EYE_T } from './light.js';
import { RNG, hash2, fmtTime } from '../core/util.js';

export const EMBER = {
  pile: { name: '烬堆', t: 0.45, c: [2.6, 1.05, 0.22], gs: 0.55, gy: 0.2 },
  vein: { name: '烬脉', t: 1.0, c: [3.0, 1.5, 0.3], gs: 0.9, gy: 0.4 },
  cache: { name: '烬匣', t: 2.2, c: [2.4, 1.7, 0.7], gs: 0.8, gy: 0.4, noisy: 10 },
  crucible: { name: '坩埚余烬', t: 2.6, c: [3.4, 0.9, 0.18], gs: 1.0, gy: 0.55, noisy: 10 },
  bloom: { name: '夜昙', t: 0.9, c: [0.35, 2.6, 1.9], gs: 1.0, gy: 0.55 },
  sun: { name: '日烬', t: 0.9, c: [3.2, 2.5, 1.1], gs: 1.3, gy: 0.95 },
  wick: { name: '烛芯', t: 4.0, c: [3.6, 2.5, 1.0], gs: 2.4, gy: 1.2 },
  bag: { name: '遗烬袋', t: 0.6, c: [2.8, 1.4, 0.4] },
};
const NEXT = { open: 'closing', closing: 'closed', closed: 'opening', opening: 'open' };
const EX_COL = { wick: [3.0, 2.1, 0.8], sky: [2.6, 2.3, 1.5], sluice: [0.45, 1.7, 3.0] };
const EX_H = { wick: 22, sky: 20, sluice: 3.9 };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const _pr = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dz: 0, lum: 0, sun: 0 };

// 把一个基本体摆好位置并刷上顶点色
function part(geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(rx, ry, rz, 'XYZ'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const PRIM = () => ({ ico: new THREE.IcosahedronGeometry(1, 0), oct: new THREE.OctahedronGeometry(1, 0), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), cone: new THREE.ConeGeometry(1, 1, 6), sph: new THREE.SphereGeometry(1, 10, 8), tor: new THREE.TorusGeometry(1, 0.08, 6, 24) });

class Inst {
  constructor(parent, geo, mat, n, lit) {
    this.n = n; this.lit = lit;
    if (lit) { this.il = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.il.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aIL', this.il); }
    const im = this.im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.set(i, 0, -99, 0, 0, 0); im.setColorAt(i, _c.setRGB(1, 1, 1)); }
    parent.add(im);
  }
  set(i, x, y, z, yaw = 0, sc = 1, pitch = 0) { _e.set(pitch, yaw, 0, 'YXZ'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sc, sc, sc)); this.im.setMatrixAt(i, _m); this.im.instanceMatrix.needsUpdate = true; }
  col(i, r, g, b) { this.im.setColorAt(i, _c.setRGB(r, g, b)); this.im.instanceColor.needsUpdate = true; }
  light(i, r, g, b) { const a = this.il.array; a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b; this.il.needsUpdate = true; }
}

export class Items {
  constructor(G) {
    this.G = G; const L = this.L = G.L;
    this.group = new THREE.Group(); G.eng.scene.add(this.group);
    this.P = PRIM();
    this.unlit = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.glowInstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.litMat = probeMat({ vertexColors: true, roughness: 0.66, metalness: 0.2, envMapIntensity: 0.5 }, { inst: true });
    this.lit = []; this.litI = 0;
    this.buildEmbers(); this.buildProps(); this.buildExtracts();
    this.bags = []; this.flares = []; this.inks = []; this.cans = [];
    this.flareGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6); this.flareMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.7, 0.26) });
    this.canGeo = new THREE.SphereGeometry(0.08, 8, 6); this.canMat = new THREE.MeshBasicMaterial({ color: 0x050506 });
    const dd = L.doors[0];
    this.door = { def: dd, k: 0, open: false, until: 0, meshes: G.eng.view.doorMesh[dd.id] || [], solids: L.solids.filter((s) => s.door === dd.id) };
    for (const e of L.embers) e.vault = e.x > -57.6 && e.x < -44.4 && e.z > -6 && e.z < 6 && e.y < 4;
    // 门关着时，寻路把门洞当成“极贵”的格子，电脑角色就不会想从这里穿过去
    const nav = G.nav; nav.extraCost = nav.extraCost || new Float32Array(nav.n); this.doorNodes = [];
    for (let i = 0; i < nav.n; i++) if (Math.abs(nav.x[i] - dd.x) < 0.8 && Math.abs(nav.z[i] - dd.z) < 2.2 && nav.y[i] < 3 && nav.y[i] > -1) this.doorNodes.push(i);
    this.focus = null; this.hold = 0; this.holdKey = ''; this.wait = false; this.exT = 0; this.exNow = null; this.exNoise = 0; this.rr = 0;
  }

  // ———————————— 烬 ————————————
  emberGeo(kind) {
    const { ico, oct, box, cyl, cone, sph, tor } = this.P, D = [0.035, 0.03, 0.028], H = EMBER[kind].c, h2 = H.map((v) => v * 0.45), g = [];
    if (kind === 'pile') {
      g.push(part(ico, D, 0, 0.07, 0, 0, 0, 0, 0.26, 0.1, 0.22), part(ico, D, 0.16, 0.05, 0.1, 0, 1, 0, 0.14, 0.07, 0.16), part(ico, D, -0.14, 0.05, -0.1, 0, 2, 0, 0.16, 0.07, 0.12));
      g.push(part(oct, H, 0.02, 0.17, 0, 0.3, 0.5, 0, 0.05, 0.09, 0.05), part(oct, H, -0.1, 0.11, 0.08, 0.5, 0, 0.4, 0.035, 0.06, 0.035), part(oct, h2, 0.13, 0.1, -0.06, 0, 0, 0.6, 0.04, 0.07, 0.04), part(oct, H, 0.05, 0.1, 0.14, 0.9, 0, 0, 0.03, 0.05, 0.03));
    } else if (kind === 'vein') {
      g.push(part(ico, D, 0, 0.08, 0, 0, 0, 0, 0.3, 0.12, 0.26));
      g.push(part(oct, H, 0, 0.42, 0, 0, 0, 0.08, 0.075, 0.36, 0.075), part(oct, h2, 0.14, 0.28, 0.05, 0, 0, -0.35, 0.055, 0.24, 0.055), part(oct, H, -0.12, 0.24, -0.06, 0.25, 0, 0.4, 0.05, 0.2, 0.05), part(oct, h2, 0.02, 0.2, 0.15, -0.4, 0, 0, 0.04, 0.16, 0.04));
    } else if (kind === 'cache') {
      g.push(part(box, [0.05, 0.055, 0.06], 0, 0.18, 0, 0, 0, 0, 0.62, 0.34, 0.4), part(box, [0.075, 0.08, 0.085], 0, 0.405, 0, 0, 0, 0, 0.66, 0.07, 0.44), part(box, H, 0, 0.36, 0, 0, 0, 0, 0.63, 0.022, 0.41), part(box, H, 0, 0.27, 0.205, 0, 0, 0, 0.08, 0.1, 0.02));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.push(part(box, [0.32, 0.22, 0.08], sx * 0.3, 0.18, sz * 0.19, 0, 0, 0, 0.045, 0.35, 0.045));
    } else if (kind === 'crucible') {
      g.push(part(cyl, [0.04, 0.035, 0.03], 0, 0.3, 0, 0, 0, 0, 0.3, 0.4, 0.3), part(cyl, [0.07, 0.06, 0.05], 0, 0.5, 0, 0, 0, 0, 0.33, 0.04, 0.33), part(cyl, H, 0, 0.525, 0, 0, 0, 0, 0.26, 0.012, 0.26), part(box, h2, 0.305, 0.36, 0, 0, 0, 0, 0.012, 0.22, 0.05), part(box, h2, -0.2, 0.4, 0.23, 0, 0.85, 0, 0.012, 0.16, 0.04));
      for (let i = 0; i < 3; i++) g.push(part(box, D, Math.cos(i * 2.094) * 0.22, 0.05, Math.sin(i * 2.094) * 0.22, 0, 0, 0, 0.06, 0.1, 0.06));
    } else if (kind === 'bloom') {
      g.push(part(cyl, [0.02, 0.07, 0.05], 0, 0.22, 0, 0, 0, 0, 0.016, 0.44, 0.016), part(cone, [0.02, 0.09, 0.06], 0.1, 0.14, 0, 0, 0, -1.2, 0.05, 0.22, 0.02), part(cone, [0.02, 0.09, 0.06], -0.08, 0.24, 0.05, 0, 2.2, -1.1, 0.04, 0.18, 0.02));
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; g.push(part(cone, i % 2 ? H : h2, Math.cos(a) * 0.085, 0.5, -Math.sin(a) * 0.085, 0, a, -0.95, 0.05, 0.24, 0.018)); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.5; g.push(part(cone, H, Math.cos(a) * 0.04, 0.55, -Math.sin(a) * 0.04, 0, a, -0.4, 0.03, 0.18, 0.014)); }
      g.push(part(sph, [3, 3.4, 2.6], 0, 0.5, 0, 0, 0, 0, 0.035, 0.035, 0.035));
    } else if (kind === 'sun') {
      g.push(part(oct, H, 0, 0.95, 0, 0, 0, 0, 0.15, 0.23, 0.15), part(tor, h2, 0, 0.95, 0, 1.25, 0, 0, 0.3, 0.3, 0.3), part(tor, h2, 0, 0.95, 0, 0.3, 0, 0.9, 0.36, 0.36, 0.36));
    } else {
      g.push(part(cyl, [0.22, 0.15, 0.05], 0, 0.06, 0, 0, 0, 0, 0.3, 0.12, 0.3), part(cyl, H, 0, 0.75, 0, 0, 0, 0, 0.055, 1.3, 0.055), part(sph, H.map((v) => v * 1.4), 0, 1.45, 0, 0, 0, 0, 0.1, 0.13, 0.1));
      for (let i = 0; i < 3; i++) g.push(part(tor, [0.3, 0.2, 0.06], 0, 0.35 + i * 0.36, 0, 1.5708, 0, 0, 0.15, 0.15, 0.15));
    }
    return mergeGeometries(g, false);
  }
  buildEmbers() {
    const L = this.L; this.eInst = {}; this.byKind = {};
    for (const e of L.embers) (this.byKind[e.kind] = this.byKind[e.kind] || []).push(e);
    for (const kind in this.byKind) {
      const list = this.byKind[kind];
      this.eInst[kind] = new Inst(this.group, this.emberGeo(kind), this.unlit, list.length, false);
      list.forEach((e, i) => { e.slot = i; e.yaw = hash2(e.id * 7 + 1, 13) * 6.283; });
    }
    // 光晕点
    const n = L.embers.length, pos = new Float32Array(n * 3);
    this.gCol = new Float32Array(n * 3); this.gSize = new Float32Array(n);
    L.embers.forEach((e, i) => { pos[i * 3] = e.x; pos[i * 3 + 1] = e.y + EMBER[e.kind].gy; pos[i * 3 + 2] = e.z; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.gColA = new THREE.BufferAttribute(this.gCol, 3); this.gSizeA = new THREE.BufferAttribute(this.gSize, 1); g.setAttribute('aCol', this.gColA); g.setAttribute('aSize', this.gSizeA);
    this.gMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 aCol; attribute float aSize; varying vec3 vC; uniform float uScale; uniform float uTime; void main(){ vC = aCol * (0.85 + 0.15 * sin(uTime * 2.3 + position.x * 3.1 + position.z * 1.7)); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize <= 0.0 ? 0.0 : min(aSize * uScale / max(-mv.z, 0.4), 420.0); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 2.4); gl_FragColor = vec4(vC * a, 1.0); }',
    });
    const pts = new THREE.Points(g, this.gMat); pts.frustumCulled = false; pts.renderOrder = 8; this.group.add(pts);
  }
  showEmber(e) {
    const d = EMBER[e.kind], inst = this.eInst[e.kind], i = e.id;
    if (e.taken) { inst.set(e.slot, 0, -99, 0, 0, 0); this.gSize[i] = 0; }
    else {
      const k = e.ready ? 1 : 0.07;
      inst.set(e.slot, e.x, e.y, e.z, e.yaw, 1); inst.col(e.slot, k, k, k);
      this.gSize[i] = d.gs * (e.ready ? 1 : 0.4); this.gCol[i * 3] = d.c[0] * 0.2 * k; this.gCol[i * 3 + 1] = d.c[1] * 0.2 * k; this.gCol[i * 3 + 2] = d.c[2] * 0.2 * k;
    }
    this.gColA.needsUpdate = true; this.gSizeA.needsUpdate = true;
  }
  readyNow(e) {
    const Ls = this.G.lights;
    if (e.kind === 'sun') return Ls.eye > 0.55;
    if (e.kind === 'bloom') return Ls.bloomLight(e.x, e.y + 0.5, e.z, e.zone, this.G.player.glow) < 0.3;
    return true;
  }
  doorClosed() { return this.door.k < 0.45; }
  emberReady(e, actor) {
    if (e.taken || !e.ready) return false;
    if (e.vault && actor !== this.G.player && this.doorClosed()) return false;
    return true;
  }
  pickTime(e) { return EMBER[e.kind].t; }
  takeEmber(e, actor) {
    const G = this.G, P = G.player; if (e.taken) return;
    e.taken = true; this.showEmber(e);
    const d = EMBER[e.kind];
    G.fx.spark(e.x, e.y + d.gy, e.z, e.kind === 'wick' ? 60 : 12, d.c, 2.5, 0.7, 0.05, -1.5);
    if (actor === P) { P.addLoot(e.kind, e.value); G.audio.play('pick', undefined, undefined, undefined, 0.6 + e.value / 130); G.hud.msg('+' + e.value + ' 烬 · ' + d.name, 'loot'); }
    else if (Math.hypot(e.x - P.x, e.z - P.z) < 30) G.audio.play('pick', e.x, e.y, e.z, 0.7);
    if (e.kind === 'wick') G.onWick(actor);
  }

  // ———————————— 道具与机关的模型 ————————————
  buildProps() {
    const L = this.L, { box, cyl, sph, cone, tor } = this.P, grp = this.group;
    const lit = (geo, n) => new Inst(grp, geo, this.litMat, n, true), glow = (geo, n) => new Inst(grp, geo, this.glowInstMat, n, false);
    const reg = (inst, i, x, y, z) => this.lit.push({ inst, i, x, y, z });
    // 补给箱
    const OL = [0.2, 0.23, 0.14], BR = [0.5, 0.36, 0.12], DK = [0.05, 0.05, 0.055];
    this.ammoI = lit(mergeGeometries([part(box, OL, 0, 0.22, 0, 0, 0, 0, 0.86, 0.44, 0.5), part(box, [0.15, 0.17, 0.1], 0, 0.47, 0, 0, 0, 0, 0.9, 0.07, 0.54), part(box, BR, -0.3, 0.3, 0.255, 0, 0, 0, 0.07, 0.14, 0.02), part(box, BR, 0.3, 0.3, 0.255, 0, 0, 0, 0.07, 0.14, 0.02), part(box, DK, -0.445, 0.3, 0, 0, 0, 0, 0.03, 0.05, 0.22), part(box, DK, 0.445, 0.3, 0, 0, 0, 0, 0.03, 0.05, 0.22)], false), L.ammo.length);
    this.ammoG = glow(mergeGeometries([part(box, [1, 1, 1], 0, 0.3, 0.256, 0, 0, 0, 0.3, 0.05, 0.012), part(box, [1, 1, 1], 0, 0.512, 0, 0, 0, 0, 0.5, 0.012, 0.05)], false), L.ammo.length);
    L.ammo.forEach((a, i) => { a.yaw = hash2(i, 5) * 6.283; this.ammoI.set(i, a.x, a.y, a.z, a.yaw); this.ammoG.set(i, a.x, a.y, a.z, a.yaw); reg(this.ammoI, i, a.x, a.y + 0.5, a.z); });
    // 药柜
    const WH = [0.62, 0.64, 0.62];
    this.healI = lit(mergeGeometries([part(box, WH, 0, 0.5, 0, 0, 0, 0, 0.5, 1.0, 0.32), part(box, [0.3, 0.32, 0.33], 0, 1.02, 0, 0, 0, 0, 0.54, 0.05, 0.36), part(box, DK, 0, 0.03, 0, 0, 0, 0, 0.54, 0.06, 0.36), part(box, [0.3, 0.32, 0.33], 0, 0.5, 0.165, 0, 0, 0, 0.012, 0.9, 0.012)], false), L.heals.length);
    this.healG = glow(mergeGeometries([part(box, [1, 1, 1], 0, 0.72, 0.166, 0, 0, 0, 0.2, 0.06, 0.01), part(box, [1, 1, 1], 0, 0.72, 0.166, 0, 0, 0, 0.06, 0.2, 0.01)], false), L.heals.length);
    L.heals.forEach((a, i) => { a.yaw = hash2(i, 9) * 6.283; this.healI.set(i, a.x, a.y, a.z, a.yaw); this.healG.set(i, a.x, a.y, a.z, a.yaw); reg(this.healI, i, a.x, a.y + 0.6, a.z); });
    // 灯闸（含金库开关）：机箱朝 +z
    this.sw = L.breakers.map((b) => ({ type: 'breaker', b, x: b.x, y: b.y, z: b.z, dir: b.dir, cd: 0 }));
    this.sw.push({ type: 'vault', x: L.doors[0].sw.x, y: L.doors[0].sw.y, z: L.doors[0].sw.z, dir: L.doors[0].sw.dir, cd: 0 });
    const n = this.sw.length, YL = [0.55, 0.42, 0.08];
    this.swI = lit(mergeGeometries([part(box, YL, 0, 0, 0.07, 0, 0, 0, 0.5, 0.74, 0.14), part(box, DK, 0, 0.05, 0.145, 0, 0, 0, 0.14, 0.4, 0.02), part(box, DK, 0, -0.5, 0.05, 0, 0, 0, 0.07, 0.3, 0.07), part(box, [0.3, 0.3, 0.3], 0, 0.42, 0.07, 0, 0, 0, 0.56, 0.05, 0.18)], false), n);
    this.swL = lit(mergeGeometries([part(box, [0.5, 0.5, 0.52], 0, 0, 0.14, 0, 0, 0, 0.05, 0.05, 0.3), part(sph, [0.6, 0.08, 0.06], 0, 0, 0.3, 0, 0, 0, 0.05, 0.05, 0.05)], false), n);
    this.swG = glow(part(sph, [1, 1, 1], 0.16, 0.27, 0.15, 0, 0, 0, 0.035, 0.035, 0.02), n);
    this.sw.forEach((s, i) => { const d = DIRS[s.dir] || [0, 1]; s.yaw = Math.atan2(d[0], d[1]); s.nx = d[0]; s.nz = d[1]; this.swI.set(i, s.x, s.y, s.z, s.yaw); this.swG.set(i, s.x, s.y, s.z, s.yaw); reg(this.swI, i, s.x + d[0] * 0.5, s.y, s.z + d[1] * 0.5); reg(this.swL, i, s.x + d[0] * 0.5, s.y, s.z + d[1] * 0.5); });
    // 灯座
    this.dockI = lit(mergeGeometries([part(cyl, BR, 0, 0.04, 0, 0, 0, 0, 0.2, 0.08, 0.2), part(cyl, DK, 0, 0.45, 0, 0, 0, 0, 0.03, 0.8, 0.03), part(cyl, BR, 0, 0.87, 0, 0, 0, 0, 0.08, 0.06, 0.08), part(tor, BR, 0, 0.97, 0, 1.5708, 0, 0, 0.1, 0.1, 0.1)], false), L.docks.length);
    this.dockG = glow(part(cone, [1, 1, 1], 0, 1.05, 0, 0, 0, 0, 0.04, 0.2, 0.04), L.docks.length);
    L.docks.forEach((d, i) => { this.dockI.set(i, d.x, d.y, d.z, 0); this.dockG.set(i, d.x, d.y, d.z, 0); reg(this.dockI, i, d.x, d.y + 0.9, d.z); });
    // 遗烬袋
    this.BAGN = 24;
    this.bagI = lit(mergeGeometries([part(sph, [0.2, 0.17, 0.13], 0, 0.17, 0, 0, 0, 0, 0.24, 0.18, 0.2), part(cone, [0.2, 0.17, 0.13], 0, 0.4, 0, 0, 0, 0, 0.1, 0.16, 0.1), part(tor, [0.4, 0.3, 0.1], 0, 0.33, 0, 1.5708, 0, 0, 0.07, 0.07, 0.07)], false), this.BAGN);
    this.bagG = glow(part(sph, [1, 1, 1], 0, 0.5, 0, 0, 0, 0, 0.05, 0.05, 0.05), this.BAGN);
  }
  buildExtracts() {
    this.ex = [];
    for (const ex of this.L.extracts) {
      const col = new THREE.Color(), h = EX_H[ex.kind];
      const ringMat = new THREE.MeshBasicMaterial({ color: col });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ex.r, 0.05, 6, 56), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(ex.x, ex.y + 0.06, ex.z);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(ex.r * 0.62, 0.025, 6, 40), ringMat); ring2.rotation.x = Math.PI / 2; ring2.position.set(ex.x, ex.y + 0.06, ex.z);
      const beamMat = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color() }, uTime: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uCol; uniform float uTime; uniform float uK; varying vec2 vUv; void main(){ float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.6); float s = 0.5 + 0.5 * sin(vUv.x * 50.0 + uTime * 1.3) * sin(vUv.y * 11.0 - uTime * 2.2); gl_FragColor = vec4(uCol * a * s * uK * 0.3, 1.0); }',
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(ex.r * 0.95, ex.r * 0.95, h, 40, 1, true), beamMat); beam.position.set(ex.x, ex.y + h / 2, ex.z); beam.renderOrder = 7;
      this.group.add(ring, ring2, beam);
      this.ex.push({ ex, ringMat, beamMat, open: null, k: 0 });
    }
  }

  // ———————————— 开局重置 ————————————
  reset(seed) {
    const G = this.G, L = this.L, rng = this.rng = new RNG(seed || 1);
    for (const e of L.embers) { e.taken = (e.kind === 'pile' || e.kind === 'vein') && rng.chance(0.12); e.claim = null; e.ready = true; }
    for (const e of L.embers) { e.ready = this.readyNow(e); this.showEmber(e); }
    for (const a of L.ammo) a.used = false; for (const a of L.heals) a.used = false; for (const d of L.docks) d.until = 0;
    L.ammo.forEach((a, i) => this.ammoG.col(i, 2.6, 1.3, 0.3)); L.heals.forEach((a, i) => this.healG.col(i, 0.3, 2.4, 0.8)); L.docks.forEach((d, i) => this.dockG.col(i, 0.1, 0.05, 0.02));
    this.sw.forEach((s, i) => { s.cd = 0; this.showSwitch(i); });
    for (const b of this.bags) { this.bagI.set(b.slot, 0, -99, 0, 0, 0); this.bagG.set(b.slot, 0, -99, 0, 0, 0); } this.bags.length = 0;
    for (const f of this.flares) if (f.mesh) this.group.remove(f.mesh); this.flares.length = 0;
    for (const c of this.cans) this.group.remove(c.mesh); this.cans.length = 0; this.inks.length = 0;
    const d = this.door; d.k = 0; d.open = false; d.until = 0; this.applyDoor();
    for (const x of this.ex) x.open = null;
    this.focus = null; this.hold = 0; this.wait = false; this.exT = 0; this.exNow = null;
    for (const o of this.lit) this.relight(o);
  }
  relight(o) { this.G.lights.probe(o.x, o.y, o.z, _pr); o.inst.light(o.i, _pr.r * 0.6 + 0.015, _pr.g * 0.6 + 0.015, _pr.b * 0.6 + 0.02); }
  showSwitch(i) {
    const s = this.sw[i], on = s.type === 'breaker' ? this.G.lights.zoneOn[s.b.zone] : !this.door.open;
    this.swL.set(i, s.x, s.y, s.z, s.yaw, 1, on ? -0.75 : 0.75);
    if (s.type === 'breaker') { if (on) this.swG.col(i, 0.3, 2.6, 0.6); else this.swG.col(i, 2.8, 0.2, 0.1); } else if (on) this.swG.col(i, 2.6, 1.6, 0.2); else this.swG.col(i, 0.3, 2.6, 0.6);
  }
  applyDoor() {
    const d = this.door;
    for (const m of d.meshes) { m.position.y = m.userData.baseY + m.userData.h * 0.93 * d.k; const u = m.material.userData.probe; if (u) { this.G.lights.probe(d.def.x + 1, d.def.y, d.def.z, _pr); u.uPL.value.setRGB(_pr.r * 0.6 + 0.02, _pr.g * 0.6 + 0.02, _pr.b * 0.6 + 0.025); u.uPD.value.set(_pr.dx, _pr.dy, _pr.dz); } }
    for (const s of d.solids) s.off = d.k > 0.45;
    const ec = d.k > 0.45 ? 0 : 1e5; for (const i of this.doorNodes) this.G.nav.extraCost[i] = ec;
  }

  // ———————————— 规则查询 ————————————
  extractOpen(ex) { const ph = this.G.lights.phase; return ex.kind === 'wick' ? true : ex.kind === 'sky' ? ph === 'open' : ph === 'closed'; }
  // 预计 eta 秒后到达时还要等多久
  extractState(ex, eta) {
    if (ex.kind === 'wick') return { wait: 0 };
    const Ls = this.G.lights; let p = Ls.phase, t = 0, T = Ls.phaseT;
    if (Ls.forever) { if (ex.kind === 'sky') return { wait: p === 'open' && eta < T - 5.5 ? 0 : 9999 }; return { wait: p === 'closed' ? 0 : Math.max(0, T - eta) }; }
    for (let i = 0; i < 9; i++) { const open = ex.kind === 'sky' ? p === 'open' : p === 'closed'; if (open && eta < t + T - 5.5) return { wait: Math.max(0, t - eta) }; t += T; p = NEXT[p]; T = EYE_T[p]; }
    return { wait: 999 };
  }
  // 距离该撤离点下一次状态变化还有多久（界面用）
  extractInfo(ex) {
    const Ls = this.G.lights, open = this.extractOpen(ex);
    if (ex.kind === 'wick') return { open: true, next: -1 };
    if (Ls.forever) return { open, next: ex.kind === 'sluice' ? (open ? -1 : Ls.phaseT) : -1 };
    let p = Ls.phase, t = Ls.phaseT;
    if (open) return { open, next: t };
    const want = ex.kind === 'sky' ? 'open' : 'closed';
    for (let i = 0; i < 4; i++) { p = NEXT[p]; if (p === want) break; t += EYE_T[p]; }
    return { open, next: t };
  }
  inInk(x, y, z) { for (const k of this.inks) if (Math.hypot(k.x - x, (k.y - y) * 1.3, k.z - z) < k.r) return true; return false; }
  toggleBreaker(b, actor) {
    const G = this.G, i = this.sw.findIndex((s) => s.b === b), s = this.sw[i]; if (!s || s.cd > 0) return false;
    const on = !G.lights.zoneOn[b.zone]; G.lights.setZone(b.zone, on); s.cd = 2.5; this.showSwitch(i);
    G.audio.play('breaker', b.x, b.y, b.z); G.noise(b.x, b.y, b.z, 30, actor);
    G.fx.spark(b.x + s.nx * 0.2, b.y, b.z + s.nz * 0.2, 14, on ? [1.5, 2.6, 1.2] : [2.6, 1.6, 0.6], 3, 0.4, 0.05, 8, s.nx, 0, s.nz);
    const zn = ZONE_BY_ID[b.zone].name, P = G.player;
    if (actor === P) { G.hud.msg(on ? '「' + zn + '」灯闸合上：全区亮灯，坏灯修复' : '「' + zn + '」灯闸拉下：全区熄灯', on ? 'info' : 'warn'); G.stats.breakers++; }
    else G.hud.feed((actor && actor.name ? actor.name : '有人') + (on ? ' 合上了' : ' 拉掉了') + '「' + zn + '」的灯闸', 'warn');
    this.relightT = 1.2;
    return true;
  }
  openVault(actor) {
    const d = this.door, G = this.G; if (d.open) return;
    d.open = true; d.until = G.time + d.def.openFor; G.audio.play('door', d.def.x, d.def.y, d.def.z); G.noise(d.def.x, d.def.y, d.def.z, 38, actor);
    G.hud.msg('金库卷帘升起 · ' + d.def.openFor + ' 秒后落下', 'info'); this.showSwitch(this.sw.length - 1);
  }
  dropBag(x, y, z, value, name, isRival) {
    const G = this.G; let slot = -1;
    for (let i = 0; i < this.BAGN; i++) if (!this.bags.some((b) => b.slot === i)) { slot = i; break; }
    if (slot < 0) { const old = this.bags.shift(); slot = old.slot; }
    const gy = Math.max(G.world.groundAt(x, z, y + 0.9, 0.2), y - 3);
    const b = { x: x + (Math.random() - 0.5) * 0.5, y: gy, z: z + (Math.random() - 0.5) * 0.5, value: Math.round(value), name, rival: !!isRival, slot, id: 'bag' + (this.bagN = (this.bagN || 0) + 1) };
    this.bags.push(b); this.bagI.set(slot, b.x, b.y, b.z, Math.random() * 6.28, 0.8 + Math.min(0.6, value / 200)); this.bagG.set(slot, b.x, b.y, b.z, 0, 1);
    const k = 0.6 + Math.min(2, value / 60); this.bagG.col(slot, 2.2 * k, 1.1 * k, 0.3 * k);
    G.lights.probe(b.x, b.y + 0.3, b.z, _pr); this.bagI.light(slot, _pr.r * 0.6 + 0.03, _pr.g * 0.6 + 0.03, _pr.b * 0.6 + 0.03);
    return b;
  }

  // ———————————— 投掷物 ————————————
  toss(kind) {
    const G = this.G, P = G.player, c = G.eng.camera.position, f = G.camF;
    const mesh = new THREE.Mesh(kind === 'flare' ? this.flareGeo : this.canGeo, kind === 'flare' ? this.flareMat : this.canMat); this.group.add(mesh);
    const o = { kind, x: c.x + f.x * 0.5, y: c.y + f.y * 0.5 - 0.1, z: c.z + f.z * 0.5, vx: f.x * 15 + P.b.vx * 0.6, vy: f.y * 15 + 3.6, vz: f.z * 15 + P.b.vz * 0.6, mesh, rest: false, t: 0, life: 28, spin: Math.random() * 6 };
    if (kind === 'flare') { o.light = G.lights.addDyn({ x: o.x, y: o.y, z: o.z, r: 15, p: 0.85, c: [1, 0.4, 0.22] }); this.flares.push(o); G.audio.play('flare', o.x, o.y, o.z); }
    else this.cans.push(o);
    return o;
  }
  plantFlare(dock) {
    const G = this.G, i = this.L.docks.indexOf(dock);
    dock.until = G.time + 120;
    const o = { kind: 'flare', x: dock.x, y: dock.y + 1.12, z: dock.z, vx: 0, vy: 0, vz: 0, mesh: null, rest: true, t: 0, life: 120, dock, di: i, planted: true };
    o.light = G.lights.addDyn({ x: o.x, y: o.y, z: o.z, r: 18, p: 1.0, c: [1, 0.5, 0.26] }); this.flares.push(o);
    this.dockG.col(i, 4, 1.4, 0.4); G.audio.play('flare', o.x, o.y, o.z); G.noise(o.x, o.y, o.z, 10, G.player);
  }
  fly(o, dt) {
    const w = this.G.world;
    o.vy -= 15 * dt; const sp = Math.hypot(o.vx, o.vy, o.vz); if (sp < 1e-3) return null;
    const dx = o.vx / sp, dy = o.vy / sp, dz = o.vz / sp, st = sp * dt, h = w.raycast(o.x, o.y, o.z, dx, dy, dz, st + 0.06, F_SHOT);
    if (!h) { o.x += dx * st; o.y += dy * st; o.z += dz * st; return null; }
    const nx = h.nx, ny = h.ny, nz = h.nz, t = Math.max(0, h.t - 0.06);
    o.x += dx * t; o.y += dy * t; o.z += dz * t;
    const vn = o.vx * nx + o.vy * ny + o.vz * nz; o.vx = (o.vx - 1.38 * vn * nx) * 0.62; o.vy = (o.vy - 1.38 * vn * ny) * 0.62; o.vz = (o.vz - 1.38 * vn * nz) * 0.62;
    if (ny > 0.5 && Math.hypot(o.vx, o.vy, o.vz) < 1.6) { o.rest = true; o.vx = o.vy = o.vz = 0; }
    return { nx, ny, nz };
  }
  burstInk(x, y, z) {
    const G = this.G; this.inks.push({ x, y: y + 0.6, z, r: 5.6, until: G.time + 15, emit: 0 });
    const n = G.lights.snuffAround(x, y, z, 8, 15);
    G.audio.play('ink', x, y, z); G.noise(x, y, z, 16, G.player);
    G.fx.smoke(x, y + 0.6, z, 26, 0.0, 2.6, 4.0, 0.25, 0.92, 4.5);
    if (n && Math.hypot(x - G.player.x, z - G.player.z) < 30) G.hud.msg('墨雾吞没了 ' + n + ' 盏灯', 'info');
    this.relightT = 0.9;
  }

  // ———————————— 每帧 ————————————
  update(dt, inp) {
    const G = this.G, L = this.L, P = G.player, Ls = G.lights, t = G.time, cam = G.eng.camera.position;
    this.gMat.uniforms.uScale.value = G.eng.viewH / (2 * Math.tan((G.eng.camera.fov * Math.PI) / 360)); this.gMat.uniforms.uTime.value = t;
    // 烬的状态轮询（夜昙 / 日烬随光变化）
    for (let k = 0; k < 6; k++) { const e = L.embers[this.rr]; this.rr = (this.rr + 1) % L.embers.length; if (e.taken || (e.kind !== 'bloom' && e.kind !== 'sun')) continue; const r = this.readyNow(e); if (r !== e.ready) { e.ready = r; this.showEmber(e); if (r && Math.hypot(e.x - P.x, e.y - P.y, e.z - P.z) < 16) G.fx.spark(e.x, e.y + 0.5, e.z, 10, EMBER[e.kind].c, 1.2, 0.8, 0.04, -0.6); } }
    for (const kind of ['sun', 'wick']) { const list = this.byKind[kind] || [], inst = this.eInst[kind]; for (const e of list) if (!e.taken) inst.set(e.slot, e.x, e.y + (kind === 'sun' ? Math.sin(t * 1.3 + e.id) * 0.06 : 0), e.z, e.yaw + t * (kind === 'sun' ? 0.9 : 0.25), 1); }
    // 靠近的烬给环境补一点真实的光
    let n1 = null, d1 = 144, n2 = null, d2 = 144;
    for (const e of L.embers) { if (e.taken || !e.ready) continue; const dx = e.x - cam.x, dz = e.z - cam.z; if (dx > 12 || dx < -12 || dz > 12 || dz < -12) continue; const dy = e.y - cam.y, d = dx * dx + dy * dy * 4 + dz * dz; if (d < d1) { n2 = n1; d2 = d1; n1 = e; d1 = d; } else if (d < d2) { n2 = e; d2 = d; } }
    for (const e of [n1, n2]) if (e) { const d = EMBER[e.kind]; G.eng.light(e.x, e.y + d.gy + 0.1, e.z, [d.c[0] / 3, d.c[1] / 3, d.c[2] / 3], 1.6 + e.value * 0.05, 4.5 + e.value * 0.02, -1); }
    // 道具受光（轮询；灯闸变化后加速刷新）
    let nl = 2; if (this.relightT > 0) { this.relightT -= dt; nl = 12; }
    for (let k = 0; k < nl; k++) { this.relight(this.lit[this.litI]); this.litI = (this.litI + 1) % this.lit.length; }
    for (const s of this.sw) s.cd -= dt;
    // 金库门
    const d = this.door;
    if (d.open && t > d.until) { const dd = d.def; if (!(Math.abs(P.x - dd.x) < 0.9 && Math.abs(P.z - dd.z) < 2.3 && P.y < 3)) { d.open = false; G.audio.play('door', dd.x, dd.y, dd.z); this.showSwitch(this.sw.length - 1); if (Math.hypot(P.x - dd.x, P.z - dd.z) < 30) G.hud.msg('金库卷帘落下', 'warn'); } }
    const tk = d.open ? 1 : 0; if (d.k !== tk) { d.k = tk > d.k ? Math.min(1, d.k + dt * 0.75) : Math.max(0, d.k - dt * 0.75); this.applyDoor(); }
    if (d.k < 0.45) { const dd = d.def; for (const a of G.actors.list) { if (!a.alive || a.y > 3 || Math.abs(a.z - dd.z) > 2.4) continue; const ox = a.x - dd.x; if (Math.abs(ox) >= 1.0) a.doorSide = ox > 0 ? 1 : -1; else { a.x = dd.x + (a.doorSide || 1) * 1.0; a.path = null; a.goalN = -1; a.speed = 0; } } }
    // 撤离点
    this.exNow = null;
    for (const x of this.ex) {
      const ex = x.ex, open = this.extractOpen(ex);
      if (open !== x.open) { x.open = open; const c = open ? EX_COL[ex.kind] : [0.55, 0.07, 0.04]; x.ringMat.color.setRGB(c[0], c[1], c[2]); x.beamMat.uniforms.uCol.value.setRGB(c[0], c[1], c[2]); }
      x.k += ((open ? 0.2 : 0.05) - x.k) * Math.min(1, dt * 3); x.beamMat.uniforms.uK.value = x.k * (ex.kind === 'sluice' ? 1.6 : 1); x.beamMat.uniforms.uTime.value = t;
      const dx = P.x - ex.x, dz = P.z - ex.z;
      if (open && dx * dx + dz * dz < 900) G.eng.light(ex.x, ex.y + 1.6, ex.z, [EX_COL[ex.kind][0] / 3, EX_COL[ex.kind][1] / 3, EX_COL[ex.kind][2] / 3], 9, 11, 0);
      if (!P.dead && dx * dx + dz * dz < ex.r * ex.r && Math.abs(P.y - ex.y) < 1.7) this.exNow = { ex, open, need: ex.kind === 'wick' ? 12 : 5 };
    }
    if (this.exNow && this.exNow.open && G.state === 'raid') {
      const en = this.exNow; this.exT += dt; en.p = this.exT / en.need;
      this.exNoise -= dt; if (this.exNoise <= 0) { this.exNoise = 1; G.audio.play('tick', undefined, undefined, undefined, 0.8); if (en.ex.kind === 'wick') { G.noise(en.ex.x, en.ex.y, en.ex.z, 46, P); G.fx.spark(en.ex.x, en.ex.y + 0.3, en.ex.z, 24, [3, 2, 0.8], 4, 1.2, 0.06, -3); } }
      if (this.exT >= en.need) { this.exT = 0; G.onExtract(en.ex); }
    } else { this.exT = Math.max(0, this.exT - dt * 3); if (this.exNow) this.exNow.p = 0; }
    // 照明弹
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i]; f.t += dt;
      if (!f.rest) { const h = this.fly(f, dt); if (h) { G.audio.play('thud', f.x, f.y, f.z, 0.4); G.noise(f.x, f.y, f.z, 9, P); } f.spin += dt * 9; }
      const left = f.life - f.t, k = Math.min(1, left / 3) * (0.94 + 0.06 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.3));
      if (f.mesh) { f.mesh.position.set(f.x, f.y + 0.03, f.z); f.mesh.rotation.set(1.5708, 0, f.spin); }
      f.light.x = f.x; f.light.y = f.y + 0.35; f.light.z = f.z; f.light.p = (f.planted ? 1.0 : 0.85) * k;
      G.eng.light(f.x, f.y + 0.3, f.z, f.planted ? [1, 0.62, 0.36] : [1, 0.5, 0.32], (f.planted ? 20 : 15) * k, f.planted ? 20 : 17, 1);
      if (Math.random() < dt * 40) G.fx.spark(f.x, f.y + 0.1, f.z, 1, [2.2, 0.8, 0.3], 2.2, 0.5, 0.045, 5, 0, 0.6, 0);
      if (Math.random() < dt * 5) G.fx.smoke(f.x, f.y + 0.3, f.z, 1, 0.16, 0.3, 2.2, 0.9, 0.18, 0.1);
      G.fx.glow(f.x, f.y + 0.12, f.z, [1.5 * k, 0.6 * k, 0.24 * k], 0.5, 0.05);
      if (left <= 0) { if (f.mesh) this.group.remove(f.mesh); f.light.until = 0; if (f.dock) { f.dock.until = 0; this.dockG.col(f.di, 0.1, 0.05, 0.02); } this.flares.splice(i, 1); }
    }
    // 墨雾罐与墨雾
    for (let i = this.cans.length - 1; i >= 0; i--) { const c = this.cans[i]; c.t += dt; const h = this.fly(c, dt); c.mesh.position.set(c.x, c.y, c.z); if (h || c.t > 2) { this.burstInk(c.x, c.y, c.z); this.group.remove(c.mesh); this.cans.splice(i, 1); } }
    for (let i = this.inks.length - 1; i >= 0; i--) { const k = this.inks[i]; if (t > k.until) { this.inks.splice(i, 1); continue; } k.emit -= dt; if (k.emit <= 0) { k.emit = 0.09; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * k.r * 0.85; G.fx.smoke(k.x + Math.cos(a) * r, k.y + Math.random() * 1.6 - 0.4, k.z + Math.sin(a) * r, 1, 0.0, 2.8, 3.2, 0.1, 0.9, 0.6); } }
    // 遗烬袋的微光
    for (const b of this.bags) if (Math.random() < dt * 3) G.fx.mote(b.x, b.y + 0.5, b.z, [2.2, 1.1, 0.3], 0.04, 1.2, 0.5);
    // 交互
    if (G.state === 'raid' && !P.dead) this.interact(dt, inp); else { this.focus = null; this.hold = 0; }
  }

  findFocus() {
    const G = this.G, L = this.L, P = G.player, cam = G.eng.camera.position, f = G.camF, w = G.world;
    let best = null, bs = 0.45;
    const test = (x, y, z, reach, mk) => {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z; if (dx > reach || dx < -reach || dz > reach || dz < -reach) return;
      const d = Math.hypot(dx, dy, dz); if (d > reach) return;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / (d + 1e-4); if (dot < 0.62 && d > 1.15) return;
      const sc = dot - d * 0.07 + (d < 1.15 ? 0.25 : 0); if (sc <= bs) return;
      if (d > 0.4 && !w.los(cam.x, cam.y, cam.z, x, y, z, F_SHOT)) return;
      bs = sc; best = mk();
    };
    for (const e of L.embers) if (!e.taken) test(e.x, e.y + EMBER[e.kind].gy * 0.8, e.z, 2.7, () => ({ type: 'ember', o: e, id: 'e' + e.id }));
    for (const b of this.bags) test(b.x, b.y + 0.25, b.z, 2.7, () => ({ type: 'bag', o: b, id: b.id }));
    this.sw.forEach((s, i) => test(s.x + s.nx * 0.15, s.y, s.z + s.nz * 0.15, 2.6, () => ({ type: s.type, o: s, id: 'sw' + i })));
    L.ammo.forEach((a, i) => test(a.x, a.y + 0.4, a.z, 2.6, () => ({ type: 'ammo', o: a, id: 'am' + i })));
    L.heals.forEach((a, i) => test(a.x, a.y + 0.7, a.z, 2.6, () => ({ type: 'heal', o: a, id: 'he' + i })));
    L.docks.forEach((a, i) => test(a.x, a.y + 0.95, a.z, 2.4, () => ({ type: 'dock', o: a, id: 'dk' + i })));
    if (!best) return null;
    const o = best.o; best.ok = true; best.time = 0.7;
    if (best.type === 'ember') {
      const d = EMBER[o.kind]; o.ready = this.readyNow(o); best.time = d.t;
      if (!o.ready) { best.ok = false; best.label = o.kind === 'bloom' ? '夜昙未开 —— 它只在黑暗里绽放（拉灯闸 / 打灭灯 / 等阖目）' : '日烬未凝 —— 只在烛阴之目睁开时成形'; }
      else if (!P.canCarry(o.kind)) { best.ok = false; best.label = '背囊已满（' + P.weight + '/' + P.cap + '）· ' + d.name; }
      else best.label = '拾取 ' + d.name + ' · ' + o.value + ' 烬' + (o.kind === 'wick' ? '（取走会惊动整口井）' : '');
    } else if (best.type === 'bag') { best.time = 0.6; best.label = '搜取 ' + o.name + ' · ' + o.value + ' 烬'; }
    else if (best.type === 'breaker') { const on = G.lights.zoneOn[o.b.zone], zn = ZONE_BY_ID[o.b.zone].name; best.time = 0.8; best.ok = o.cd <= 0; best.label = on ? '拉下「' + zn + '」灯闸 —— 全区熄灯' : '合上「' + zn + '」灯闸 —— 全区亮灯并修复坏灯'; }
    else if (best.type === 'vault') { best.time = 1.0; best.ok = !this.door.open; best.label = this.door.open ? '金库卷帘已升起 · 剩 ' + fmtTime(this.door.until - G.time) : '开启金库卷帘（' + this.door.def.openFor + ' 秒）'; }
    else if (best.type === 'ammo') { best.time = 1.2; best.ok = !o.used; best.label = o.used ? '补给箱已空' : '补给：弹药 / 灯油 / 照明弹 / 墨雾'; }
    else if (best.type === 'heal') { best.time = 1.0; best.ok = !o.used; best.label = o.used ? '药柜已空' : '取用治疗针'; }
    else if (best.type === 'dock') { const litNow = o.until > G.time; best.time = 0.7; best.ok = !litNow && P.flares > 0; best.label = litNow ? '灯座燃烧中 · 剩 ' + fmtTime(o.until - G.time) : P.flares > 0 ? '把照明弹插上灯座 —— 亮 120 秒' : '灯座 · 需要一枚照明弹'; }
    return best;
  }
  interact(dt, inp) {
    const G = this.G, P = G.player, f = this.focus = this.findFocus();
    const key = inp.down('KeyE');
    if (!key) this.wait = false;
    if (!f || !f.ok || !key || this.wait || P.mantle) { this.hold = 0; this.holdKey = f ? f.id : ''; return; }
    if (this.holdKey !== f.id) { this.hold = 0; this.holdKey = f.id; }
    if (this.hold === 0 && f.type === 'ember' && EMBER[f.o.kind].noisy) { G.audio.play('thud', undefined, undefined, undefined, 0.5); G.noise(P.x, P.y, P.z, EMBER[f.o.kind].noisy, P); }
    this.hold += dt; f.p = Math.min(1, this.hold / f.time);
    if (this.hold < f.time) return;
    this.hold = 0; const o = f.o;
    if (f.type === 'ember') this.takeEmber(o, P);
    else if (f.type === 'bag') {
      this.bags.splice(this.bags.indexOf(o), 1); this.bagI.set(o.slot, 0, -99, 0, 0, 0); this.bagG.set(o.slot, 0, -99, 0, 0, 0);
      P.addLoot('bag', o.value); G.audio.play('pick', undefined, undefined, undefined, 1); G.hud.msg('+' + o.value + ' 烬 · ' + o.name, 'loot');
      if (o.rival) { G.weapons.addAmmo(); if (P.flares < 4) P.flares++; }
    } else if (f.type === 'breaker') { this.toggleBreaker(o.b, P); this.wait = true; }
    else if (f.type === 'vault') { this.openVault(P); this.wait = true; }
    else if (f.type === 'ammo') { o.used = true; this.ammoG.col(this.L.ammo.indexOf(o), 0.03, 0.02, 0.01); G.weapons.addAmmo(); P.oil = P.oilMax; P.flares = Math.min(4, P.flares + 1); P.inks = Math.min(3, P.inks + 1); G.audio.play('reload', undefined, undefined, undefined, 1); G.hud.msg('弹药、灯油与投掷物已补充', 'info'); this.wait = true; }
    else if (f.type === 'heal') { o.used = true; this.healG.col(this.L.heals.indexOf(o), 0.01, 0.03, 0.02); P.stims = Math.min(4, P.stims + 1); P.healLeft += 20; G.audio.play('stim', undefined, undefined, undefined, 0.8); G.hud.msg('获得治疗针 ×1', 'info'); this.wait = true; }
    else if (f.type === 'dock') { P.flares--; this.plantFlare(o); G.hud.msg('灯座点亮 · 120 秒', 'info'); this.wait = true; }
  }
}
