// 第一人称模型：三把枪、双手、手提灯。全部由“侧面轮廓挤出 + 车削 + 胶囊”拼成，不用任何外部模型。
// 坐标约定（枪坐标）：x 向右、u 向前、v 向上；换算到 three 为 (x, v, -u)。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { probeMat } from '../render/materials.js';
import { makeTex, canvasTex } from '../render/textures.js';

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function tex(kind, rep, size) { const t = makeTex(kind, size || 256, 2.0, 4); const o = {}; for (const k of ['map', 'normalMap', 'ormMap']) { const c = t[k].clone(); c.repeat.set(rep, rep); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; o[k] = c; } return o; }

export class VMKit {
  constructor() {
    this.mats = [];
    const M = (p) => { const m = probeMat(Object.assign({ envMapIntensity: 0.5 }, p)); this.mats.push(m); return m; };
    const cloth = tex('cloth', 14), paint = tex('paint', 5);
    // 木纹：沿枪身方向的细密纹理
    const grain = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7a5238'; c.fillRect(0, 0, w, h); let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 230; i++) { const y = R() * h, a = 0.04 + R() * 0.2, amp = 1 + R() * 5, ph = R() * 6.28; c.strokeStyle = R() < 0.72 ? 'rgba(40,22,12,' + a + ')' : 'rgba(190,140,96,' + a * 0.7 + ')'; c.lineWidth = 0.6 + R() * 1.8; c.beginPath(); for (let x = -8; x <= w + 8; x += 8) { const yy = y + Math.sin(x / w * 6.283 + ph) * amp; if (x === -8) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); } });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3.2, 7); grain.anisotropy = 4;
    this.m = {
      gun: M({ color: 0x3b4149, roughness: 0.82, metalness: 0.92, roughnessMap: paint.ormMap, normalMap: paint.normalMap, normalScale: new THREE.Vector2(0.25, 0.25) }),
      dark: M({ color: 0x1b1d21, roughness: 0.62, metalness: 0.6 }),
      brass: M({ color: 0xb98a40, roughness: 0.36, metalness: 1.0 }),
      steel: M({ color: 0x8e949c, roughness: 0.32, metalness: 1.0 }),
      wood: M({ color: 0x9a7c64, roughness: 0.72, metalness: 0.0, map: grain }),
      cloth: M({ color: 0x4a4e58, roughness: 1.0, metalness: 0.0, map: cloth.map, normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.9, 0.9) }),
      glove: M({ color: 0x4a3626, roughness: 0.78, metalness: 0.0, normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }),
      strap: M({ color: 0x2a2018, roughness: 0.7, metalness: 0.0 }),
    };
    this.glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.78, 0.26) });
    this.dotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.6, 0.18) });
    this.g = null;
  }
  add(mesh) { this.g.add(mesh); return mesh; }
  // 侧面轮廓挤出
  prof(pts, w, mat, o = {}) {
    const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath();
    for (const h of o.holes || []) { const p = new THREE.Path(); h.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); s.holes.push(p); }
    const b = o.bevel === undefined ? Math.min(0.0035, w * 0.2) : o.bevel;
    const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.x = o.x || 0; return this.add(m);
  }
  box(w, l, h, x, u, v, mat, rx = 0, ry = 0, rz = 0) { const mn = Math.min(w, l, h); const m = new THREE.Mesh(mn < 0.006 ? new THREE.BoxGeometry(w, h, l) : new RoundedBoxGeometry(w, h, l, 2, mn * 0.22), mat); m.position.set(x, v, -u); m.rotation.set(rx, ry, rz); return this.add(m); }
  // 沿 u 方向的圆管：rf 前端半径，rr 后端半径
  tube(r, u0, u1, x, v, mat, rr, seg = 20) { const g = new THREE.CylinderGeometry(rr === undefined ? r : rr, r, u1 - u0, seg); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, v, -(u0 + u1) / 2); return this.add(m); }
  cylX(r, w, x, u, v, mat, seg = 24) { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, v, -u); return this.add(m); }
  cylY(r, h, x, u, v, mat, r2, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg), mat); m.position.set(x, v, -u); return this.add(m); }
  sph(r, x, u, v, mat) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat); m.position.set(x, v, -u); return this.add(m); }
  // 圆环：axis = 'u'（套在枪管上）| 'x'（侧面看是个圈）| 'v'
  ring(R, t, x, u, v, mat, axis = 'u', arc = Math.PI * 2, rot = 0) { const g = new THREE.TorusGeometry(R, t, 8, 28, arc); if (rot) g.rotateZ(rot); if (axis === 'x') g.rotateY(Math.PI / 2); else if (axis === 'v') g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, v, -u); return this.add(m); }
  // 两点之间的胶囊（手指、手臂）：a、b 为 [x, u, v]
  limb(a, b, r, mat) { _d.set(b[0] - a[0], b[2] - a[2], -(b[1] - a[1])); const len = _d.length(); const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.position.set((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, -(a[1] + b[1]) / 2); m.quaternion.setFromUnitVectors(UP, _d.normalize()); return this.add(m); }
  // 两点之间的锥形圆柱（袖管）
  cone(a, b, ra, rb, mat) { _d.set(b[0] - a[0], b[2] - a[2], -(b[1] - a[1])); const len = _d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, 14), mat); m.position.set((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, -(a[1] + b[1]) / 2); m.quaternion.setFromUnitVectors(UP, _d.normalize()); return this.add(m); }
  // x-u 平面内两点之间的扁条（弩臂、背带）
  bar(a, b, w, h, v, mat) { const dx = b[0] - a[0], dz = -(b[1] - a[1]); const m = new THREE.Mesh(new RoundedBoxGeometry(Math.hypot(dx, dz), h, w, 2, Math.min(w, h) * 0.3), mat); m.position.set((a[0] + b[0]) / 2, v, -(a[1] + b[1]) / 2); m.rotation.y = Math.atan2(-dz, dx); return this.add(m); }

  // 右手：握住握把。gu/gv = 握把中心；fu = 该高度处握把前缘的 u；elbow = 肘部（枪坐标）
  handR(gu, gv, fu, elbow) {
    const m = this.m;
    this.box(0.05, 0.05, 0.078, 0.012, gu - 0.018, gv + 0.004, m.glove, 0.25, 0, 0.08);
    for (let i = 0; i < 3; i++) { const v = gv + 0.02 - i * 0.021, f = fu - i * 0.0045; this.limb([0.024, f - 0.012, v], [0.002, f + 0.008, v - 0.001], 0.0098, m.glove); this.limb([0.002, f + 0.008, v - 0.001], [-0.021, f - 0.01, v - 0.004], 0.0096, m.glove); this.limb([-0.021, f - 0.01, v - 0.004], [-0.019, f - 0.03, v - 0.005], 0.009, m.glove); }
    this.limb([0.024, gu + 0.01, gv + 0.046], [0.019, fu + 0.035, gv + 0.05], 0.0092, m.glove);
    this.limb([-0.004, gu - 0.032, gv + 0.04], [-0.022, gu - 0.008, gv + 0.05], 0.0112, m.glove); this.limb([-0.022, gu - 0.008, gv + 0.05], [-0.024, gu + 0.022, gv + 0.052], 0.0102, m.glove);
    const w = [0.018, gu - 0.05, gv - 0.012];
    this.arm(w, elbow);
  }
  // 左手：托住护木。hu = 手心位置；hv = 护木中轴高度；r = 护木半径
  handL(hu, hv, r, elbow) {
    const m = this.m;
    this.box(0.056, 0.092, 0.024, 0.002, hu - 0.004, hv - r - 0.012, m.glove, 0, 0, 0.1);
    for (let i = 0; i < 4; i++) { const u = hu - 0.036 + i * 0.0225, k = i === 3 ? 0.86 : 1; this.limb([-0.014, u, hv - r - 0.01], [-(r + 0.009), u + 0.002, hv - 0.006], 0.0098, m.glove); this.limb([-(r + 0.009), u + 0.002, hv - 0.006], [-(r * 0.72 + 0.004), u + 0.004, hv + (r * 0.72 + 0.006) * k], 0.0094, m.glove); }
    this.limb([0.016, hu - 0.036, hv - r - 0.008], [r + 0.008, hu - 0.012, hv + 0.002], 0.011, m.glove);
    this.arm([-0.002, hu - 0.05, hv - r - 0.02], elbow);
  }
  arm(w, e) {
    const m = this.m, L = (t) => [w[0] + (e[0] - w[0]) * t, w[1] + (e[1] - w[1]) * t, w[2] + (e[2] - w[2]) * t];
    this.cone(L(-0.04), L(0.2), 0.03, 0.033, m.glove);
    this.cone(L(0.17), L(0.215), 0.037, 0.037, m.strap); this.cone(L(0.2), L(1), 0.036, 0.05, m.cloth);
    this.cone(L(0.36), L(0.395), 0.0415, 0.042, m.strap); const bk = L(0.375); this.box(0.02, 0.016, 0.006, bk[0], bk[1], bk[2] + 0.041, m.brass);
  }
  rivets(list, r, mat) { for (const p of list) this.sph(r, p[0], p[1], p[2], mat); }

  // —— 栓雀：铆钉卡宾 ——
  carbine() {
    const g = this.g = new THREE.Group(), m = this.m; const BV = 0.008;
    this.prof([[-0.09, -0.032], [0.2, -0.032], [0.215, -0.018], [0.215, 0.03], [0.12, 0.03], [0.105, 0.04], [-0.07, 0.04], [-0.09, 0.022]], 0.046, m.gun);
    this.prof([[-0.055, -0.022], [0.092, -0.022], [0.092, 0.024], [-0.055, 0.024]], 0.05, m.dark, { bevel: 0.0015 });
    this.rivets([[-0.0255, -0.045, -0.014], [-0.0255, 0.082, -0.014], [-0.0255, -0.045, 0.017], [-0.0255, 0.082, 0.017], [-0.0235, 0.2, -0.02], [-0.0235, 0.2, 0.02], [-0.0235, 0.15, -0.024], [0.0255, -0.045, 0.017], [0.0255, 0.082, 0.017]], 0.0034, m.brass);
    // 顶部导轨
    this.box(0.02, 0.2, 0.007, 0, 0.07, 0.044, m.dark); for (let i = 0; i < 8; i++) this.box(0.024, 0.01, 0.005, 0, -0.017 + i * 0.025, 0.049, m.dark);
    // 照门（觇孔）+ 准星
    this.box(0.018, 0.02, 0.01, 0, -0.05, 0.045, m.dark); this.ring(0.0088, 0.0024, 0, -0.05, 0.062, m.dark, 'u'); this.box(0.004, 0.008, 0.008, 0, -0.05, 0.051, m.dark);
    this.ring(0.0262, 0.0042, 0, 0.425, BV, m.dark, 'u'); this.box(0.0036, 0.005, 0.03, 0, 0.425, 0.047, m.dark);
    this.prof([[0.412, 0.032], [0.438, 0.032], [0.432, 0.066], [0.418, 0.066]], 0.003, m.dark, { bevel: 0, x: -0.011 }); this.prof([[0.412, 0.032], [0.438, 0.032], [0.432, 0.066], [0.418, 0.066]], 0.003, m.dark, { bevel: 0, x: 0.011 });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), this.dotMat); dot.position.set(0, 0.0632, -0.425); g.add(dot);
    // 散热护筒 + 枪管 + 制退器
    this.tube(0.0235, 0.215, 0.445, 0, BV, m.dark); for (let i = 0; i < 8; i++) this.tube(0.0292, 0.232 + i * 0.026, 0.241 + i * 0.026, 0, BV, m.steel);
    this.tube(0.0105, 0.445, 0.585, 0, BV, m.steel); this.tube(0.0165, 0.57, 0.63, 0, BV, m.dark, 0.0145); this.ring(0.0125, 0.0042, 0, 0.63, BV, m.brass, 'u'); this.ring(0.0145, 0.003, 0, 0.59, BV, m.steel, 'u');
    for (let i = 0; i < 3; i++) this.box(0.036, 0.006, 0.006, 0, 0.585 + i * 0.013, BV, m.gun);
    // 铆钉鼓
    this.box(0.03, 0.05, 0.03, 0, 0.085, -0.04, m.dark);
    this.cylX(0.05, 0.042, 0, 0.085, -0.082, m.brass); this.cylX(0.0535, 0.007, -0.0235, 0.085, -0.082, m.dark); this.cylX(0.0535, 0.007, 0.0235, 0.085, -0.082, m.dark); this.cylX(0.015, 0.064, 0, 0.085, -0.082, m.steel);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; this.sph(0.0042, -0.0265, 0.085 + Math.cos(a) * 0.037, -0.082 + Math.sin(a) * 0.037, m.brass); }
    this.box(0.006, 0.034, 0.008, -0.032, 0.085, -0.082, m.steel, 0.6);
    // 握把 / 扳机 / 枪托
    this.prof([[-0.068, -0.03], [-0.02, -0.03], [-0.04, -0.135], [-0.09, -0.128]], 0.034, m.wood, { bevel: 0.006 });
    this.ring(0.021, 0.003, 0, 0.004, -0.033, m.dark, 'x', Math.PI, Math.PI); this.box(0.005, 0.006, 0.02, 0, 0.0, -0.04, m.steel, -0.3);
    this.prof([[-0.09, 0.018], [-0.09, -0.032], [-0.3, -0.085], [-0.335, -0.08], [-0.335, -0.014], [-0.31, -0.004]], 0.036, m.wood, { bevel: 0.006, holes: [[[-0.135, -0.002], [-0.135, -0.027], [-0.285, -0.061], [-0.285, -0.022]]] });
    this.prof([[-0.335, -0.084], [-0.347, -0.084], [-0.347, -0.01], [-0.335, -0.01]], 0.04, m.dark);
    // 烬管（余弹）+ 拉机柄
    this.tubeC = this.tube(0.0052, 0.105, 0.2, -0.0262, 0.012, new THREE.MeshBasicMaterial({ color: 0xffffff }), undefined, 10);
    this.box(0.011, 0.012, 0.016, -0.026, 0.1, 0.012, m.brass); this.box(0.011, 0.012, 0.016, -0.026, 0.204, 0.012, m.brass);
    this.cylX(0.0045, 0.022, -0.032, -0.02, 0.032, m.steel, 10); this.sph(0.0075, -0.044, -0.02, 0.032, m.brass);
    this.handR(-0.056, -0.082, -0.03, [0.13, -0.5, -0.2]);
    this.handL(0.325, BV, 0.0292, [-0.33, -0.3, -0.25]);
    g.userData = { hip: [0.19, -0.165, -0.31], ads: [0, -0.0628, -0.26], muzzle: [0, BV, -0.67], yaw: 0.0 };
    return g;
  }

  // —— 熄灯铳：双管灭灯铳 ——
  scatter() {
    const g = this.g = new THREE.Group(), m = this.m; const BV = 0.014, BX = 0.0172;
    for (const s of [-1, 1]) {
      this.tube(0.0162, 0.1, 0.56, s * BX, BV, m.gun); this.tube(0.0215, 0.535, 0.585, s * BX, BV, m.brass, 0.0172); this.tube(0.0182, 0.3, 0.314, s * BX, BV, m.brass); this.tube(0.0182, 0.43, 0.444, s * BX, BV, m.brass);
      this.tube(0.0125, 0.584, 0.587, s * BX, BV, m.dark);
    }
    this.box(0.009, 0.44, 0.006, 0, 0.33, 0.0305, m.dark); this.box(0.012, 0.44, 0.008, 0, 0.33, 0.002, m.dark);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 6), this.dotMat); bead.position.set(0, 0.0372, -0.56); g.add(bead);
    // 机匣（黄铜）+ 雕花侧板
    this.prof([[-0.06, -0.03], [0.1, -0.03], [0.115, -0.014], [0.115, 0.034], [0.0, 0.034], [-0.04, 0.024], [-0.06, 0.002]], 0.054, m.brass, { bevel: 0.005 });
    this.prof([[-0.032, -0.02], [0.085, -0.02], [0.085, 0.016], [0.005, 0.016], [-0.032, 0.004]], 0.057, m.dark, { bevel: 0.0015 });
    this.rivets([[-0.0288, -0.02, -0.012], [-0.0288, 0.07, -0.012], [-0.0288, 0.07, 0.008], [-0.0288, 0.02, 0.008], [0.0288, 0.07, 0.008]], 0.0036, m.brass);
    this.cylX(0.009, 0.06, 0, 0.1, -0.012, m.steel, 12);
    // 击锤 ×2 + 开膛扳柄
    for (const s of [-1, 1]) this.prof([[-0.045, 0.02], [-0.028, 0.03], [-0.034, 0.047], [-0.047, 0.05], [-0.05, 0.034]], 0.007, m.gun, { bevel: 0.0015, x: s * 0.015 });
    this.box(0.008, 0.045, 0.005, 0, -0.008, 0.037, m.steel); this.sph(0.006, 0, -0.034, 0.038, m.steel);
    // 已装弹指示（盐晶弹尾）
    this.tubeS = [this.tube(0.0036, 0.036, 0.062, -BX, 0.0362, new THREE.MeshBasicMaterial({ color: 0xffffff }), undefined, 10), this.tube(0.0036, 0.036, 0.062, BX, 0.0362, new THREE.MeshBasicMaterial({ color: 0xffffff }), undefined, 10)];
    // 木护木 + 鸟头握把
    this.prof([[0.115, -0.034], [0.3, -0.024], [0.33, -0.01], [0.33, 0.002], [0.115, 0.002]], 0.052, m.wood, { bevel: 0.008 });
    this.ring(0.0185, 0.004, 0, 0.215, -0.012, m.brass, 'u');
    this.prof([[-0.06, 0.004], [-0.06, -0.03], [-0.092, -0.046], [-0.13, -0.122], [-0.176, -0.128], [-0.192, -0.094], [-0.152, -0.022], [-0.11, 0.014]], 0.042, m.wood, { bevel: 0.009 });
    this.prof([[-0.128, -0.12], [-0.178, -0.127], [-0.184, -0.139], [-0.126, -0.132]], 0.044, m.brass, { bevel: 0.003 });
    this.ring(0.024, 0.003, 0, -0.03, -0.031, m.dark, 'x', Math.PI, Math.PI); this.box(0.004, 0.006, 0.02, 0.005, -0.022, -0.04, m.steel, -0.3); this.box(0.004, 0.006, 0.02, -0.005, -0.042, -0.04, m.steel, -0.3);
    // 侧挂盐晶弹
    for (let i = 0; i < 3; i++) { this.cylY(0.0088, 0.03, -0.034, 0.2 + i * 0.024, -0.02, m.brass); this.cylY(0.0078, 0.012, -0.034, 0.2 + i * 0.024, 0.0, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.75, 1.0) })); }
    this.box(0.006, 0.085, 0.022, -0.029, 0.224, -0.022, m.strap);
    this.handR(-0.128, -0.07, -0.108, [0.13, -0.5, -0.2]);
    this.handL(0.27, -0.004, 0.027, [-0.33, -0.3, -0.25]);
    g.userData = { hip: [0.19, -0.16, -0.33], ads: [0, -0.0395, -0.3], muzzle: [0, BV, -0.62], yaw: 0.0 };
    return g;
  }

  // —— 灯芯弩 ——
  bolt() {
    const g = this.g = new THREE.Group(), m = this.m;
    this.prof([[-0.08, -0.03], [0.1, -0.03], [0.36, -0.016], [0.385, -0.004], [0.385, 0.022], [-0.08, 0.022]], 0.04, m.wood, { bevel: 0.006 });
    this.box(0.018, 0.44, 0.006, 0, 0.16, 0.0245, m.steel); this.box(0.006, 0.44, 0.0035, -0.008, 0.16, 0.029, m.dark); this.box(0.006, 0.44, 0.0035, 0.008, 0.16, 0.029, m.dark);
    // 弩臂（反曲）+ 滑轮
    for (const s of [-1, 1]) {
      this.bar([s * 0.012, 0.365], [s * 0.125, 0.335], 0.02, 0.026, 0.008, m.gun); this.bar([s * 0.118, 0.338], [s * 0.21, 0.27], 0.014, 0.022, 0.008, m.gun); this.bar([s * 0.205, 0.275], [s * 0.232, 0.29], 0.012, 0.02, 0.008, m.gun);
      this.cylY(0.017, 0.012, s * 0.228, 0.286, 0.008, m.brass); this.cylY(0.006, 0.03, s * 0.228, 0.286, 0.008, m.steel);
      this.box(0.03, 0.04, 0.036, s * 0.026, 0.362, 0.006, m.brass);
    }
    this.strDrawn = [this.bar([-0.228, 0.286], [0, 0.03], 0.0028, 0.0028, 0.033, m.dark), this.bar([0.228, 0.286], [0, 0.03], 0.0028, 0.0028, 0.033, m.dark)];
    this.strRest = [this.bar([-0.228, 0.286], [0.228, 0.286], 0.0028, 0.0028, 0.033, m.dark)];
    // 脚镫
    this.ring(0.03, 0.0045, 0, 0.392, 0.004, m.steel, 'v', Math.PI, Math.PI);
    // 引火盅：给箭头点火的小灯
    this.cylY(0.012, 0.016, 0, 0.372, 0.03, m.brass, 0.015); this.wick = this.sph(0.0058, 0, 0.372, 0.043, this.glowMat);
    // 锁扣、握把、扳机、短托
    this.box(0.024, 0.04, 0.016, 0, 0.022, 0.03, m.steel); this.box(0.006, 0.014, 0.012, 0, 0.03, 0.04, m.brass);
    this.prof([[-0.062, -0.03], [-0.016, -0.03], [-0.036, -0.128], [-0.084, -0.122]], 0.034, m.wood, { bevel: 0.006 });
    this.ring(0.021, 0.003, 0, 0.006, -0.031, m.dark, 'x', Math.PI, Math.PI); this.box(0.005, 0.006, 0.02, 0, 0.002, -0.04, m.steel, -0.3);
    this.prof([[-0.08, 0.02], [-0.08, -0.03], [-0.29, -0.074], [-0.325, -0.07], [-0.325, -0.012], [-0.3, -0.002]], 0.036, m.wood, { bevel: 0.006 });
    this.prof([[-0.325, -0.074], [-0.336, -0.074], [-0.336, -0.008], [-0.325, -0.008]], 0.04, m.dark);
    this.rivets([[-0.0208, 0.05, -0.004], [-0.0208, 0.15, -0.002], [-0.0208, 0.25, 0.0], [-0.0208, 0.33, 0.004]], 0.0032, m.brass);
    // 瞄具：后圈 + 前针
    this.box(0.004, 0.006, 0.04, 0, -0.03, 0.045, m.dark); this.ring(0.0095, 0.0022, 0, -0.03, 0.075, m.dark, 'u');
    this.box(0.003, 0.004, 0.046, 0.0, 0.345, 0.05, m.dark); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), this.dotMat); dot.position.set(0, 0.0752, -0.345); g.add(dot);
    // 上弦的箭
    const bolt = this.boltModel = new THREE.Group();
    { const sh = new THREE.CylinderGeometry(0.0046, 0.0046, 0.4, 8); sh.rotateX(Math.PI / 2); bolt.add(new THREE.Mesh(sh, m.steel)); const tip = new THREE.CylinderGeometry(0.0015, 0.0105, 0.07, 10); tip.rotateX(-Math.PI / 2); const tm = new THREE.Mesh(tip, this.glowMat); tm.position.z = -0.225; bolt.add(tm);
      for (const a of [0, 2.094, 4.189]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.011, 0.036), m.strap); f.position.set(Math.sin(a) * 0.009, Math.cos(a) * 0.009, 0.165); f.rotation.z = -a; bolt.add(f); } }
    bolt.position.set(0, 0.0345, -0.225); g.add(bolt);
    this.handR(-0.05, -0.078, -0.027, [0.13, -0.5, -0.2]);
    this.handL(0.2, -0.004, 0.024, [-0.33, -0.3, -0.25]);
    g.userData = { hip: [0.19, -0.168, -0.33], ads: [0, -0.0752, -0.25], muzzle: [0, 0.0345, -0.5], yaw: 0.0 };
    return g;
  }

  // —— 手提灯：挂在左肩灯架上 ——
  lantern() {
    const root = new THREE.Group(), sw = this.lanSwing = new THREE.Group(), m = this.m; root.add(sw); root.scale.setScalar(0.8);
    this.g = root;
    this.bar([-0.2, 0.02], [0.004, 0], 0.008, 0.008, 0, m.dark); this.ring(0.008, 0.0022, 0.0, 0, -0.008, m.steel, 'u');
    this.g = sw;
    const pts = [[0, -0.146], [0.03, -0.146], [0.032, -0.14], [0.027, -0.134], [0.024, -0.128], [0.024, -0.124]].map((p) => new THREE.Vector2(p[0], p[1]));
    sw.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), m.brass));
    const cap = [[0.024, -0.062], [0.03, -0.06], [0.031, -0.054], [0.022, -0.044], [0.012, -0.036], [0.01, -0.03], [0.0, -0.029]].map((p) => new THREE.Vector2(p[0], p[1]));
    sw.add(new THREE.Mesh(new THREE.LatheGeometry(cap, 20), m.brass));
    this.lanGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.064, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.08, 0.05) })); this.lanGlass.position.y = -0.093; sw.add(this.lanGlass);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; this.cylY(0.0016, 0.066, Math.cos(a) * 0.0235, -Math.sin(a) * 0.0235, -0.093, m.dark, undefined, 6); }
    this.ring(0.0242, 0.0016, 0, 0, -0.093, m.dark, 'v'); this.ring(0.015, 0.0018, 0, 0, -0.019, m.steel, 'u');
    this.cylY(0.004, 0.012, 0, 0, -0.03, m.brass);
    return root;
  }
}
