// 活物：蚀（PvE 怪物，三种）与拾光人（AI 对手，模拟 PvP 压力）。都走同一张寻路网，都受“光”的规则约束。
import * as THREE from 'three';
import { probeMat } from '../render/materials.js';
import { F_SHOT, F_SIGHT } from '../world/levelkit.js';
import { zoneAt } from '../world/level.js';
import { RNG, clamp, damp, wrapAngle } from '../core/util.js';
import { EMBER_W } from './player.js';

export const SHADE = {
  crawler: { name: '游蚀', hp: 62, sp: 6.3, spLit: 3.3, dmg: 13, cd: 0.95, burn: 2.2, sun: 30, see: 1, shapes: [{ dy: 0.42, r: 0.58 }], r: 0.5, eye: 0.5 },
  eater: { name: '噬灯者', hp: 120, sp: 3.3, spLit: 3.3, dmg: 18, cd: 1.3, burn: 0, sun: 16, see: 0.7, shapes: [{ dy: 0.95, r: 0.46 }, { dy: 1.6, r: 0.27, head: true }], r: 0.45, eye: 1.4 },
  brute: { name: '巨蚀', hp: 430, sp: 4.7, spLit: 3.5, dmg: 34, cd: 1.5, burn: 0.8, sun: 12, see: 1.1, shapes: [{ dy: 0.95, r: 0.95 }, { dy: 1.85, r: 0.42, head: true }], r: 0.9, eye: 1.5 },
};
const RNAMES = ['阿箬', '老秤', '衔烛', '九更', '哑灯', '半夏', '照夜'];
const RCOL = [[0.3, 2.6, 2.2], [2.8, 0.5, 0.4], [2.2, 2.0, 0.3], [0.5, 1.0, 3.0], [2.4, 0.6, 2.4], [0.6, 2.6, 0.5], [2.6, 1.3, 0.3]];
const RSHAPES = [{ dy: 0.5, r: 0.33 }, { dy: 1.08, r: 0.36 }, { dy: 1.6, r: 0.2, head: true }];
const _pr = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dz: 0, lum: 0, sun: 0 };

export class Actors {
  constructor(G) { this.G = G; this.list = []; this.rng = new RNG(4242); this.group = new THREE.Group(); G.eng.scene.add(this.group); this.geo = { ico: new THREE.IcosahedronGeometry(1, 1), box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 10, 8), cone: new THREE.ConeGeometry(1, 1, 6) }; this.frame = 0; }
  reset(seed) { for (const a of this.list) this.group.remove(a.mesh); this.list.length = 0; this.rng = new RNG(seed || 1); this.rivalsLeft = 0; this.rivalsTotal = 0; this.extracted = []; }
  mesh(geo, mat, sx, sy, sz, x, y, z, parent) { const m = new THREE.Mesh(this.geo[geo], mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); parent.add(m); return m; }

  // —— 蚀 ——
  spawnShade(kind, x, y, z, home) {
    const d = SHADE[kind], G = this.G, g = new THREE.Group();
    const skin = probeMat({ color: 0x08080a, roughness: 0.28, metalness: 0.3 }), core = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const legs = [];
    if (kind === 'crawler') {
      this.mesh('ico', skin, 0.42, 0.26, 0.62, 0, 0.42, 0, g); this.mesh('ico', skin, 0.26, 0.2, 0.3, 0, 0.5, -0.55, g);
      for (let i = 0; i < 4; i++) this.mesh('cone', skin, 0.07, 0.34, 0.07, (i % 2 ? 0.12 : -0.12), 0.72 - i * 0.03, -0.2 + i * 0.2, g).rotation.x = -0.5;
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, zz = -0.36 + Math.floor(i / 2) * 0.34; const piv = new THREE.Group(); piv.position.set(s * 0.3, 0.42, zz); this.mesh('box', skin, 0.5, 0.05, 0.05, s * 0.24, 0.08, 0, piv).rotation.z = s * 0.5; this.mesh('box', skin, 0.04, 0.5, 0.04, s * 0.48, -0.17, 0, piv); g.add(piv); legs.push(piv); }
      this.mesh('sph', core, 0.07, 0.07, 0.05, 0.09, 0.54, -0.8, g); this.mesh('sph', core, 0.07, 0.07, 0.05, -0.09, 0.54, -0.8, g); this.mesh('sph', core, 0.16, 0.05, 0.3, 0, 0.66, 0, g);
    } else if (kind === 'eater') {
      this.mesh('ico', skin, 0.34, 0.6, 0.34, 0, 1.0, 0, g); this.mesh('ico', skin, 0.42, 0.24, 0.42, 0, 1.62, 0, g);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 20), core); ring.position.set(0, 1.6, -0.36); g.add(ring);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; const piv = new THREE.Group(); piv.position.set(Math.cos(a) * 0.22, 0.6, Math.sin(a) * 0.22); this.mesh('box', skin, 0.035, 0.75, 0.035, 0, -0.32, 0, piv); g.add(piv); legs.push(piv); }
      this.mesh('sph', core, 0.1, 0.34, 0.1, 0, 1.0, -0.3, g);
    } else {
      this.mesh('ico', skin, 0.85, 0.75, 1.1, 0, 1.1, 0.1, g); this.mesh('ico', skin, 0.46, 0.42, 0.5, 0, 1.75, -0.75, g);
      for (let i = 0; i < 7; i++) this.mesh('cone', skin, 0.14, 0.7, 0.14, (i % 2 ? 0.25 : -0.25) * (i ? 1 : 0), 1.85 - Math.abs(i - 3) * 0.06, -0.4 + i * 0.26, g).rotation.x = -0.4;
      for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, zz = i < 2 ? -0.55 : 0.6; const piv = new THREE.Group(); piv.position.set(s * 0.62, 1.0, zz); this.mesh('box', skin, 0.26, 1.0, 0.3, s * 0.1, -0.5, 0, piv); g.add(piv); legs.push(piv); }
      this.mesh('sph', core, 0.09, 0.09, 0.06, 0.16, 1.82, -1.2, g); this.mesh('sph', core, 0.09, 0.09, 0.06, -0.16, 1.82, -1.2, g); this.mesh('sph', core, 0.06, 0.06, 0.05, 0, 1.96, -1.18, g); this.mesh('sph', core, 0.3, 0.08, 0.5, 0, 1.84, 0.1, g);
    }
    this.group.add(g);
    const a = { type: 'shade', kind, d, name: d.name, x, y, z, yaw: this.rng.range(0, 6.28), hp: d.hp, maxHp: d.hp, alive: true, mesh: g, skin, core, legs, home: home || { x, y, z }, state: 'sleep', t: this.rng.range(0, 1), thinkT: this.rng.range(0, 0.4), probeT: this.rng.range(0, 0.3), lum: 0, sun: 0, lit: 0, target: null, lastSeen: null, path: null, pi: 0, moved: 0, atkT: 0, windup: 0, shapes: d.shapes, vis: 0.5, stagger: 0, eat: -1, eatT: 0, fed: 0, speed: 0, burnS: 0, growlT: this.rng.range(2, 9) };
    this.list.push(a); return a;
  }
  // —— 拾光人 ——
  spawnRival(i, s) {
    const G = this.G, g = new THREE.Group(), c = RCOL[i % RCOL.length];
    const suit = probeMat({ color: [0x2c3038, 0x38302a, 0x2a3430, 0x34303a][i % 4], roughness: 0.85, metalness: 0.05 }), gear = probeMat({ color: 0x15171a, roughness: 0.5, metalness: 0.6 });
    const visor = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * 0.62, c[1] * 0.62, c[2] * 0.62) }), jar = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const scarf = probeMat({ color: new THREE.Color(c[0] * 0.035 + 0.012, c[1] * 0.035 + 0.012, c[2] * 0.035 + 0.012), roughness: 0.95, metalness: 0 });
    const skinM = probeMat({ color: 0x6a5a4c, roughness: 0.7, metalness: 0 });
    const legs = [], arms = [], knees = [];
    const cap = (mat, r, len, x, y, z, parent, rx, rz) => { const key = 'c' + r + '_' + len; const geo = this.geo[key] || (this.geo[key] = new THREE.CapsuleGeometry(r, len, 4, 10)); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; parent.add(m); return m; };
    const cyl = (mat, r0, r1, h, x, y, z, parent, rx, seg, open) => { const key = 'y' + r0 + '_' + r1 + '_' + h + '_' + (seg || 12) + (open ? 'o' : ''); const geo = this.geo[key] || (this.geo[key] = new THREE.CylinderGeometry(r0, r1, h, seg || 12, 1, !!open)); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; parent.add(m); return m; };
    // 腿：大腿 + 膝（可弯）+ 小腿 + 靴
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(sd * 0.115, 0.9, 0);
      cap(suit, 0.088, 0.26, 0, -0.2, 0, piv); cap(gear, 0.05, 0.1, sd * 0.085, -0.16, 0.0, piv);            // 大腿 + 腿包
      const kn = new THREE.Group(); kn.position.set(0, -0.43, 0); piv.add(kn);
      this.mesh('sph', gear, 0.085, 0.09, 0.09, 0, 0, -0.03, kn);                                             // 护膝
      cap(suit, 0.07, 0.24, 0, -0.2, 0.01, kn); cyl(gear, 0.082, 0.078, 0.2, 0, -0.3, 0.01, kn);              // 小腿 + 绑腿
      cap(gear, 0.07, 0.13, 0, -0.42, -0.05, kn, Math.PI / 2);                                               // 靴
      g.add(piv); legs.push(piv); knees.push(kn);
    }
    const torso = new THREE.Group(); torso.position.set(0, 0.88, 0); g.add(torso);
    this.mesh('sph', suit, 0.2, 0.16, 0.14, 0, 0.06, 0, torso);                                               // 髋
    cyl(gear, 0.19, 0.2, 0.07, 0, 0.13, 0, torso).scale.z = 0.72;                                             // 腰带
    for (let k = 0; k < 4; k++) this.mesh('box', gear, 0.075, 0.1, 0.05, -0.15 + k * 0.1, 0.11, -0.145, torso); // 腰包
    this.mesh('sph', suit, 0.215, 0.27, 0.15, 0, 0.36, 0, torso);                                             // 胸
    this.mesh('box', gear, 0.3, 0.26, 0.05, 0, 0.36, -0.125, torso).rotation.x = 0.06;                        // 胸甲
    this.mesh('box', gear, 0.07, 0.09, 0.045, -0.09, 0.3, -0.165, torso); this.mesh('box', gear, 0.07, 0.09, 0.045, 0.02, 0.3, -0.165, torso); this.mesh('box', gear, 0.06, 0.12, 0.04, 0.11, 0.33, -0.16, torso);
    cyl(scarf, 0.11, 0.3, 0.2, 0, 0.52, 0.0, torso, 0, 14, true).scale.z = 0.8;                               // 披肩
    cyl(scarf, 0.3, 0.27, 0.16, 0, 0.36, 0.03, torso, 0.1, 14, true).scale.z = 0.75;
    cyl(scarf, 0.105, 0.115, 0.08, 0, 0.62, 0, torso);                                                        // 围巾
    this.mesh('box', scarf, 0.07, 0.3, 0.02, -0.07, 0.42, 0.2, torso).rotation.x = -0.12;                     // 围巾尾
    // 背架 + 烬罐
    this.mesh('box', gear, 0.3, 0.36, 0.1, 0, 0.36, 0.17, torso); this.mesh('box', gear, 0.34, 0.035, 0.035, 0, 0.56, 0.2, torso); this.mesh('box', gear, 0.34, 0.035, 0.035, 0, 0.17, 0.2, torso);
    cap(suit, 0.07, 0.24, 0, 0.6, 0.2, torso, 0, Math.PI / 2);                                                // 铺盖卷
    cyl(jar, 0.075, 0.075, 0.2, 0, 0.36, 0.29, torso); cyl(gear, 0.085, 0.085, 0.03, 0, 0.47, 0.29, torso); cyl(gear, 0.085, 0.085, 0.03, 0, 0.25, 0.29, torso);
    for (let k = 0; k < 4; k++) { const an = k * 1.5708 + 0.785; this.mesh('box', gear, 0.012, 0.2, 0.012, Math.cos(an) * 0.08, 0.36, 0.29 + Math.sin(an) * 0.08, torso); }
    // 头：兜帽 + 面罩 + 发光目镜
    const head = new THREE.Group(); head.position.set(0, 0.76, -0.01); torso.add(head);
    this.mesh('sph', skinM, 0.1, 0.115, 0.105, 0, 0, 0, head);
    this.mesh('sph', suit, 0.125, 0.135, 0.135, 0, 0.025, 0.025, head);                                       // 兜帽
    cyl(suit, 0.03, 0.125, 0.1, 0, 0.13, 0.05, head, -0.35, 10);                                              // 帽尖
    this.mesh('sph', gear, 0.085, 0.07, 0.07, 0, -0.055, -0.06, head);                                        // 呼吸面罩
    cyl(gear, 0.03, 0.03, 0.05, -0.065, -0.07, -0.085, head, 1.2, 8); cyl(gear, 0.03, 0.03, 0.05, 0.065, -0.07, -0.085, head, 1.2, 8); // 滤罐
    this.mesh('box', gear, 0.21, 0.05, 0.04, 0, 0.03, -0.09, head);                                           // 目镜框
    cyl(visor, 0.027, 0.027, 0.02, -0.047, 0.03, -0.112, head, Math.PI / 2, 12); cyl(visor, 0.027, 0.027, 0.02, 0.047, 0.03, -0.112, head, Math.PI / 2, 12);
    // 手臂：上臂随肩摆，小臂前伸托枪
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(sd * 0.25, 0.53, 0);
      this.mesh('sph', gear, 0.085, 0.075, 0.09, sd * 0.01, 0.01, 0, piv);                                    // 肩甲
      cap(suit, 0.062, 0.2, sd * 0.02, -0.16, -0.02, piv, 0.25);
      const fore = cap(suit, 0.052, 0.2, sd * -0.045, -0.31, -0.19, piv, 1.25); fore.rotation.z = sd * 0.42;
      this.mesh('sph', gear, 0.055, 0.055, 0.065, sd * -0.1, -0.34, -0.33, piv);                              // 手套
      torso.add(piv); arms.push(piv);
    }
    const gun = new THREE.Group(); gun.position.set(0.1, 0.22, -0.42);
    this.mesh('box', gear, 0.05, 0.085, 0.36, 0, 0, 0.02, gun); cyl(gear, 0.016, 0.016, 0.34, 0, 0.012, -0.32, gun, Math.PI / 2, 8); cyl(gear, 0.026, 0.026, 0.1, 0, 0.012, -0.47, gun, Math.PI / 2, 8);
    this.mesh('box', gear, 0.04, 0.15, 0.06, 0, -0.1, -0.02, gun).rotation.x = 0.2; this.mesh('box', gear, 0.04, 0.1, 0.05, 0, -0.08, 0.14, gun).rotation.x = -0.3;
    this.mesh('box', suit, 0.04, 0.07, 0.2, 0, -0.01, 0.3, gun); this.mesh('box', gear, 0.02, 0.03, 0.12, 0, 0.06, 0.0, gun);
    torso.add(gun);
    this.group.add(g);
    const a = { type: 'rival', kind: 'rival', name: '拾光人·' + RNAMES[i % RNAMES.length], col: c, x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0, hp: 100, maxHp: 100, alive: true, mesh: g, skin: suit, gear, extra: [scarf, skinM], knees, jar, legs, arms, torso, state: 'loot', t: 0, thinkT: 0.2 * i, probeT: 0.1 * i, lum: 0, sun: 0, vis: 0.5, target: null, lastSeen: null, path: null, pi: 0, moved: 0, shapes: RSHAPES,
      carry: 0, weight: 0, goalV: this.rng.range(190, 340), ember: null, pickT: 0, burst: 0, shotT: 0, pauseT: 0, strafeT: 0, lostT: 0, stim: 1, healT: 0, lantern: false, dyn: null, exT: 0, exGoal: null, snuffer: i % 3 === 1, zoneDone: {}, speed: 0, skill: 0.5 + this.rng.range(0, 0.16), aimT: 0, fails: 0, avoid: new Set(), huntT: 0, bagN: 0 };
    this.list.push(a); this.rivalsLeft++; this.rivalsTotal = (this.rivalsTotal || 0) + 1; return a;
  }

  // —— 通用：寻路跟随 ——
  setGoal(a, x, y, z, force) { const n = this.G.nav.nearest(x, y, z, true, 5); if (n < 0) return false; if (n === a.goalN && a.path && !force) return true; a.goalN = n; a.needPath = true; return true; }
  moveAlong(a, dt, speed) {
    const nav = this.G.nav, p = a.path; a.speed = 0;
    if (!p || a.pi >= p.length) return true;
    const n = p[a.pi], tx = nav.x[n], tz = nav.z[n], ty = nav.y[n], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), st = speed * dt;
    if (d <= st + 0.06) { a.x = tx; a.z = tz; a.pi++; } else { a.x += (dx / d) * st; a.z += (dz / d) * st; a.yawT = Math.atan2(-dx, -dz); }
    a.y = ty > a.y ? Math.min(ty, a.y + 7 * dt) : Math.max(ty, a.y - 13 * dt);
    a.moved += st; a.speed = speed;
    return a.pi >= p.length;
  }
  vec(a) { return a === this.G.player ? this.G.player.b : a; }
  dist(a, t) { const p = this.vec(t); return Math.hypot(p.x - a.x, (p.y - a.y) * 1.6, p.z - a.z); }
  alive(t) { return t && (t === this.G.player ? !t.dead && this.G.state === 'raid' : t.alive); }
  canSee(a, t, range) {
    const G = this.G, p = this.vec(t), d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
    if (d > range) return false;
    const eh = a.type === 'rival' ? 1.55 : a.d.eye, th = t === G.player ? (G.player.crouch ? 0.8 : 1.3) : t.type === 'rival' ? 1.2 : t.d.eye * 0.8;
    if (G.items.inInk(a.x, a.y + eh, a.z) || G.items.inInk(p.x, p.y + th, p.z)) return d < 2.5;
    return G.world.los(a.x, a.y + eh, a.z, p.x, p.y + th, p.z, F_SIGHT);
  }
  tvis(t) { return t === this.G.player ? this.G.player.vis : t.vis; }

  hear(x, y, z, radius, src, gun) {
    for (const a of this.list) {
      if (!a.alive || a === src) continue;
      const d = Math.hypot(a.x - x, (a.y - y) * 2.2, a.z - z); if (d > radius) continue;
      if (a.type === 'shade') { if (src && src.type === 'rival' && d > radius * 0.45) continue; if (a.state === 'sleep' || a.state === 'roam' || (a.state === 'hunt' && !a.target)) { a.state = 'hunt'; a.lastSeen = { x, y, z }; a.huntT = 9; this.setGoal(a, x, y, z, true); } }
      else if (gun && a.state === 'loot' && d < radius * 0.6 && src !== a && this.rng.chance(0.3 * (a.carry < 80 ? 1.4 : 0.6))) { a.state = 'hunt'; a.lastSeen = { x, y, z }; a.huntT = 10; this.setGoal(a, x, y, z, true); }
    }
  }
  rayHit(ox, oy, oz, dx, dy, dz, maxT, ignore) {
    let best = null, bt = maxT;
    const test = (a, px, py, pz, shapes) => {
      for (const s of shapes) {
        const cx = px - ox, cy = py + s.dy - oy, cz = pz - oz, tc = cx * dx + cy * dy + cz * dz; if (tc < 0 || tc - s.r > bt) continue;
        const d2 = cx * cx + cy * cy + cz * cz - tc * tc; if (d2 > s.r * s.r) continue;
        const t = tc - Math.sqrt(s.r * s.r - d2); if (t < bt && t > 0) { bt = t; best = { actor: a, t, head: !!s.head }; }
      }
    };
    for (const a of this.list) if (a.alive && a !== ignore) test(a, a.x, a.y, a.z, a.shapes);
    const P = this.G.player; if (ignore !== P && !P.dead) test(P, P.b.x, P.b.y - (P.crouch ? 0.5 : 0), P.b.z, RSHAPES);
    return best;
  }
  hurt(a, dmg, src, head, hx, hy, hz) {
    const G = this.G, P = G.player;
    if (a === P) { const s = this.vec(src || a); P.damage(dmg, s.x, s.z, src ? src.name : ''); return; }
    if (!a.alive) return;
    a.hp -= dmg;
    if (hx !== undefined) { if (a.type === 'shade') { G.fx.smoke(hx, hy, hz, 2, 0.0, 0.3, 0.6, 0.4, 0.7, 0.2); G.fx.spark(hx, hy, hz, 5, [1.6, 0.3, 2.4], 3, 0.35, 0.05, 4); } else G.fx.spark(hx, hy, hz, 6, [1.6, 0.25, 0.1], 2.5, 0.35, 0.05, 9); }
    if (src === P) { P.dmgDone += dmg; G.hud.hitmark(head, a.hp <= 0); G.audio.play(a.hp <= 0 ? 'killmark' : 'hitmark', undefined, undefined, undefined, head ? 1.2 : 0.9); }
    if (src && src !== a && this.alive(src)) {
      if (a.type === 'shade') { if (a.state !== 'attack' || !a.target) { a.target = src; a.state = 'attack'; a.lostT = 0; } a.stagger = Math.max(a.stagger, a.kind === 'brute' ? 0.05 : 0.22); }
      else if (a.state !== 'fight' || (a.target !== src && this.rng.chance(0.6))) { a.target = src; a.state = 'fight'; a.lostT = 0; a.pauseT = 0.25 + this.rng.range(0, 0.3); const s = this.vec(src); a.lastSeen = { x: s.x, y: s.y, z: s.z }; }
    }
    if (a.hp <= 0) this.kill(a, src);
  }
  kill(a, src) {
    const G = this.G; a.alive = false; a.deadT = 0; a.state = 'dead';
    G.audio.play(a.type === 'shade' ? 'death' : 'thud', a.x, a.y, a.z);
    if (a.dyn) { a.dyn.until = 0; a.dyn = null; }
    if (a.type === 'shade') { G.fx.smoke(a.x, a.y + 0.6, a.z, 10, 0.0, 0.8, 1.6, 0.8, 0.7, 0.8); G.fx.spark(a.x, a.y + 0.6, a.z, 26, [1.8, 0.4, 2.8], 4, 0.9, 0.07, 3); if ((src || a.lanKill) && (a.kind !== 'crawler' || this.rng.chance(0.35))) G.items.dropBag(a.x, a.y, a.z, a.kind === 'brute' ? 90 : a.kind === 'eater' ? 30 + a.fed * 12 : 14, a.kind === 'brute' ? '巨蚀的蚀核' : a.kind === 'eater' ? '噬灯者的光囊' : '蚀屑'); }
    else { this.rivalsLeft--; G.items.dropBag(a.x, a.y, a.z, Math.round(a.carry + 25), a.name + ' 的遗烬', true); G.hud.feed(src === G.player ? '你击倒了 ' + a.name : a.name + ' 倒下了' + (src && src.name ? '（' + src.name + '）' : ''), src === G.player ? 'good' : ''); }
    if (src === G.player) { G.player.kills++; G.stats[a.type === 'shade' ? 'shades' : 'rivals']++; }
  }

  update(dt) {
    const G = this.G; this.budget = 3; this.frame++;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (!a.alive) { a.deadT += dt; this.animDead(a, dt); if (a.deadT > (a.type === 'shade' ? 1.6 : 14)) { this.group.remove(a.mesh); this.list.splice(i, 1); } continue; }
      if (a.needPath && this.budget > 0) {
        this.budget--; a.needPath = false;
        const s = G.nav.nearest(a.x, a.y, a.z, true, 4);
        a.path = s >= 0 ? G.nav.path(s, a.goalN, 40000) : null; a.pi = 1; if (!a.path) a.fails++; else a.fails = 0;
      }
      // 受光探测
      a.probeT -= dt;
      if (a.probeT <= 0) {
        a.probeT = 0.3; G.lights.probe(a.x, a.y + (a.type === 'rival' ? 1.1 : a.d.eye * 0.6), a.z, _pr, a.dyn);
        a.lum = _pr.lum; a.sun = _pr.sun;
        const u = a.skin.userData.probe; u.uPL.value.setRGB(_pr.r * 0.6 + 0.012, _pr.g * 0.6 + 0.012, _pr.b * 0.6 + 0.016); u.uPD.value.set(_pr.dx, _pr.dy, _pr.dz);
        if (a.gear) { const u2 = a.gear.userData.probe; u2.uPL.value.copy(u.uPL.value); u2.uPD.value.copy(u.uPD.value); }
        if (a.extra) for (const em of a.extra) { const u3 = em.userData.probe; u3.uPL.value.copy(u.uPL.value); u3.uPD.value.copy(u.uPD.value); }
        if (a.type === 'rival') a.vis = clamp(a.lum / 1.5 + Math.min(0.3, a.carry / 900) + (a.lantern ? 0.6 : 0), 0.06, 1); else a.vis = clamp(0.25 + a.lum / 2, 0, 1);
      }
      if (a.type === 'shade') this.updShade(a, dt); else this.updRival(a, dt);
      if (!a.alive) continue;
      // 朝向与动画
      if (a.yawT !== undefined) a.yaw += wrapAngle(a.yawT - a.yaw) * Math.min(1, dt * 9);
      const m = a.mesh; m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw;
      const ph = a.moved * (a.type === 'rival' ? 3.2 : a.kind === 'brute' ? 2.2 : 5);
      if (a.type === 'rival') {
        const sw = a.speed > 0.5 ? 0.7 : 0; a.legs[0].rotation.x = Math.sin(ph) * sw; a.legs[1].rotation.x = -Math.sin(ph) * sw;
        a.knees[0].rotation.x = -Math.max(0, Math.cos(ph)) * sw * 1.3 - 0.06; a.knees[1].rotation.x = -Math.max(0, -Math.cos(ph)) * sw * 1.3 - 0.06; a.torso.rotation.x = damp(a.torso.rotation.x, sw ? -0.12 : 0, 8, dt);
        const aim = a.state === 'fight' ? 1 : 0; a.arms[0].rotation.x = damp(a.arms[0].rotation.x, aim ? 0.35 : 0.1 + Math.sin(ph) * 0.2, 10, dt); a.arms[1].rotation.x = a.arms[0].rotation.x; a.torso.position.y = 0.88 + Math.abs(Math.sin(ph)) * 0.03 * (sw ? 1 : 0);
        const jg = Math.min(4, a.carry / 60); a.jar.color.setRGB(jg * 1.0 + 0.02, jg * 0.5 + 0.01, jg * 0.12);
      } else if (a.kind === 'crawler') { a.legs.forEach((l, k) => { l.rotation.y = Math.sin(ph + k * 2.1) * 0.5; l.rotation.z = Math.sin(ph + k * 2.1 + 1.5) * 0.18; }); m.position.y += Math.sin(ph * 2) * 0.03 + (a.windup > 0 ? 0.25 : 0); m.rotation.x = a.windup > 0 ? 0.5 : 0; }
      else if (a.kind === 'eater') { a.legs.forEach((l, k) => { l.rotation.x = Math.sin(G.time * 2 + k) * 0.3; l.rotation.z = Math.cos(G.time * 1.7 + k * 1.3) * 0.3; }); m.position.y += 0.15 + Math.sin(G.time * 1.6 + a.t) * 0.08; }
      else { a.legs.forEach((l, k) => { l.rotation.x = Math.sin(ph + (k % 3 ? 0 : Math.PI)) * 0.5; }); m.position.y += Math.abs(Math.sin(ph)) * 0.06; m.rotation.x = a.windup > 0 ? -0.3 : 0; }
      if (a.type === 'shade') { const k = (a.kind === 'eater' ? 1.2 + a.fed * 0.5 : 2.4) * (a.lit > 0.5 ? 0.35 : 1) * (0.8 + 0.2 * Math.sin(G.time * 5 + a.t * 9)); if (a.kind === 'eater') a.core.color.setRGB(k * 1.2, k * 1.0, k * 0.6); else a.core.color.setRGB(k * 0.8, k * 0.16, k * 1.3); }
    }
  }
  animDead(a, dt) {
    if (a.type === 'shade') { const k = Math.max(0, 1 - a.deadT / 1.5); a.mesh.scale.set(k, k * k, k); a.core.color.setRGB(k * 3, k, k * 4); }
    else { a.mesh.rotation.x = Math.max(-1.5, a.mesh.rotation.x - dt * 5); a.mesh.position.y = a.y + 0.12; a.jar.color.setRGB(0, 0, 0); }
  }

  // ———————————— 蚀的行为 ————————————
  updShade(a, dt) {
    const G = this.G, d = a.d, P = G.player;
    // 光灼
    const litLamp = a.lum > 1.1, lit = a.lum > 0.85 || a.sun > 0.3; a.lit = damp(a.lit, lit ? 1 : 0, 6, dt);
    let dps = (a.sun > 0.3 ? d.sun * a.sun : 0) + (litLamp ? d.burn * Math.min(2.2, a.lum) : 0);
    // 手提灯直射：灼烧 + 迟滞
    let lan = false;
    if (P.lantern && !P.dead) { const dx = a.x - P.x, dy = a.y + 0.5 - (P.y + 1.5), dz = a.z - P.z, dd = Math.hypot(dx, dy, dz); if (dd < 17) { const c = G.eng.camera, f = G.camF; const dot = (dx * f.x + dy * f.y + dz * f.z) / (dd + 1e-4); if (dot > 0.87 && G.world.los(c.position.x, c.position.y, c.position.z, a.x, a.y + 0.5, a.z, F_SIGHT)) { lan = true; dps += (a.kind === 'crawler' ? 17 : 8) * (1 - dd / 22); } } }
    if (dps > 0) { a.hp -= dps * dt; a.burnS -= dt; if (a.burnS <= 0) { a.burnS = 0.16; G.fx.smoke(a.x, a.y + 0.7, a.z, 1, 0.0, 0.5, 1.0, 1.0, 0.5, 0.6); if (Math.random() < 0.15) G.audio.play('burn', a.x, a.y, a.z, 0.6); } if (a.hp <= 0) { if (lan) { G.player.kills++; G.stats.shades++; G.stats.burned++; a.lanKill = true; } this.kill(a, null); return; } if (a.state === 'sleep') a.state = 'roam'; }
    // 被天光照到、又没有猎物：退回巢穴，不往光里送死
    if (a.sun > 0.3 && (a.state === 'hunt' || a.state === 'roam')) { a.fleeT = (a.fleeT || 0) - dt; if (a.fleeT <= 0) { a.fleeT = 2.5; a.state = 'roam'; a.t = 6; a.eat = -1; this.setGoal(a, a.home.x, a.home.y, a.home.z, true); } }
    const slow = (lan ? 0.4 : 1) * (a.stagger > 0 ? 0.25 : 1); a.stagger -= dt;
    const sp = (lit ? d.spLit : d.sp) * slow * (G.lights.eyeClosed() ? 1.08 : 1);
    a.atkT -= dt; a.growlT -= dt;
    // 感知
    a.thinkT -= dt;
    if (a.thinkT <= 0) {
      a.thinkT = 0.3;
      let best = null, bd = 1e9;
      const cand = [P]; for (const o of this.list) if (o.type === 'rival' && o.alive) cand.push(o);
      for (const t of cand) {
        if (!this.alive(t)) continue;
        const dd = this.dist(a, t), range = (5 + 30 * this.tvis(t)) * d.see * (a.state === 'sleep' ? 0.55 : 1) * (t.type === 'rival' ? 0.6 : 1);
        if (dd < bd && (dd < 2.2 || this.canSee(a, t, range))) { bd = dd; best = t; }
      }
      if (best) { if (a.state !== 'attack') { if (a.growlT <= 0 || a.state === 'sleep') { G.audio.play(a.kind === 'eater' ? 'shriek' : 'growl', a.x, a.y, a.z); a.growlT = 5; } } a.target = best; a.state = 'attack'; a.lostT = 0; const p = this.vec(best); a.lastSeen = { x: p.x, y: p.y, z: p.z }; }
      else if (a.state === 'attack') { a.lostT += 0.3; if (a.lostT > 3.5 || !this.alive(a.target)) { a.state = 'hunt'; a.huntT = 7; a.target = null; } }
      if (a.state === 'attack' && a.target) { const p = this.vec(a.target); if (this.alive(a.target)) this.setGoal(a, p.x, p.y, p.z); }
    }
    if (a.state === 'sleep') { a.speed = 0; return; }
    if (a.state === 'attack' && a.target) {
      const p = this.vec(a.target), dd = Math.hypot(p.x - a.x, p.z - a.z), dy = Math.abs(p.y - a.y), reach = d.r + 1.25;
      if (a.windup > 0) { a.windup -= dt; a.yawT = Math.atan2(-(p.x - a.x), -(p.z - a.z)); if (a.windup <= 0) { if (dd < reach + 0.9 && dy < 1.8 && this.alive(a.target)) { this.hurt(a.target, d.dmg * (a.target.type === 'rival' ? 0.6 : 1), a); G.audio.play('bite', a.x, a.y, a.z); } a.atkT = d.cd; } a.speed = 0; return; }
      if (dd < reach && dy < 1.6) { a.yawT = Math.atan2(-(p.x - a.x), -(p.z - a.z)); a.speed = 0; if (a.atkT <= 0) a.windup = a.kind === 'brute' ? 0.5 : 0.3; return; }
      if (dd < 3.2 && dy < 0.7 && !G.world.blocked(a.x + (p.x - a.x) / dd * 0.6, a.y, a.z + (p.z - a.z) / dd * 0.6, 0.3, 1.0, 0.56)) { const st = sp * dt; a.x += ((p.x - a.x) / dd) * st; a.z += ((p.z - a.z) / dd) * st; a.yawT = Math.atan2(-(p.x - a.x), -(p.z - a.z)); a.moved += st; a.speed = sp; return; }
      this.moveAlong(a, dt, sp); return;
    }
    if (a.state === 'hunt') { a.huntT -= dt; const arrived = this.moveAlong(a, dt, sp * 0.8); if (a.huntT <= 0 || (arrived && !a.needPath)) { a.state = 'roam'; a.t = this.rng.range(1, 3); } return; }
    // roam：噬灯者去吃灯；其余在巢穴附近游荡
    if (a.kind === 'eater') {
      if (a.eat >= 0) {
        const l = G.L.lamps[a.eat];
        if (G.lights.level[a.eat] < 0.5) { a.eat = -1; return; }
        const arrived = this.moveAlong(a, dt, sp);
        if (arrived && !a.needPath || Math.hypot(l.x - a.x, l.z - a.z) < 2.6 && Math.abs(l.y - a.y) < 9) {
          a.eatT += dt; a.speed = 0; if (Math.random() < dt * 20) G.fx.mote(l.x + (a.x - l.x) * Math.random(), l.y + (a.y + 1.6 - l.y) * Math.random(), l.z + (a.z - l.z) * Math.random(), [2.5, 2, 1.2], 0.06, 0.5, -0.5);
          if (a.eatT > 2.6) { G.lights.kill(a.eat); G.audio.play('eater', a.x, a.y, a.z); G.fx.spark(l.x, l.y, l.z, 16, [3, 2.4, 1.4], 3, 0.6, 0.06, 5); a.fed++; a.eat = -1; a.eatT = 0; a.t = 1.5; if (this.dist(a, P) < 28) G.hud.msg('噬灯者吞掉了一盏灯', 'warn'); }
        }
        return;
      }
      a.t -= dt; if (a.t <= 0) { a.t = 2; const li = G.lights.nearestLit(a.x, a.y, a.z, 46); if (li >= 0) { const l = G.L.lamps[li]; const fy = l.y < -1.7 ? -6 : l.y < 4.6 ? 0 : 5; if (this.setGoal(a, l.x, fy, l.z, true)) { a.eat = li; a.eatT = 0; } } else { const n = G.nav.randomIn(this.rng, a.x - 25, a.z - 25, a.x + 25, a.z + 25); if (n >= 0) this.setGoal(a, G.nav.x[n], G.nav.y[n], G.nav.z[n], true); } }
      this.moveAlong(a, dt, sp * 0.7); return;
    }
    a.t -= dt; const arrived = this.moveAlong(a, dt, sp * 0.45);
    if (a.t <= 0 && (arrived || a.fails)) { a.t = this.rng.range(2.5, 7); const R = a.kind === 'brute' ? 26 : 10; const n = G.nav.randomIn(this.rng, a.home.x - R, a.home.z - R, a.home.x + R, a.home.z + R, a.home.y - 1.5, a.home.y + 1.5); if (n >= 0) this.setGoal(a, G.nav.x[n], G.nav.y[n], G.nav.z[n], true); }
  }

  // ———————————— 拾光人的行为 ————————————
  updRival(a, dt) {
    const G = this.G, P = G.player;
    if (a.healT > 0) { a.healT -= dt; if (a.healT <= 0) a.hp = Math.min(100, a.hp + 45); }
    // 提灯：暗处搜刮时点灯（会暴露自己）
    const wantLan = a.lum < 0.16 && a.state !== 'fight';
    if (wantLan !== a.lantern && this.rng.chance(dt * 1.5)) a.lantern = wantLan;
    if (a.lantern) { if (!a.dyn) a.dyn = G.lights.addDyn({ x: a.x, y: a.y + 1.2, z: a.z, r: 10, p: 0.4, c: [1, 0.85, 0.6], keep: true }); a.dyn.x = a.x - Math.sin(a.yaw) * 1.5; a.dyn.y = a.y + 1.3; a.dyn.z = a.z - Math.cos(a.yaw) * 1.5; G.eng.light(a.dyn.x, a.dyn.y, a.dyn.z, [1, 0.85, 0.6], 9, 12, 0); }
    else if (a.dyn) { a.dyn.until = 0; a.dyn = null; }
    a.thinkT -= dt;
    if (a.thinkT <= 0) {
      a.thinkT = 0.35;
      // 找敌人
      let best = null, bs = 1e9;
      const consider = (t, range, w) => { if (!this.alive(t) || t === a) return; const dd = this.dist(a, t); if (dd * w < bs && this.canSee(a, t, range)) { bs = dd * w; best = t; } };
      consider(P, 9 + 50 * P.vis, 1);
      for (const o of this.list) { if (o === a || !o.alive) continue; if (o.type === 'rival') consider(o, 7 + 34 * o.vis, 1.15); else if (o.state === 'attack' && (o.target === a || this.dist(a, o) < 9)) consider(o, 14, 0.8); }
      if (best) { if (a.state !== 'fight') { a.pauseT = 0.35 + this.rng.range(0, 0.45) * (1.2 - a.skill); a.burst = 0; } a.state = 'fight'; a.target = best; a.lostT = 0; const p = this.vec(best); a.lastSeen = { x: p.x, y: p.y, z: p.z }; }
      else if (a.state === 'fight') { a.lostT += 0.35; if (a.lostT > 1.2 && a.lastSeen && a.hp > 40) { a.state = 'hunt'; a.huntT = 6; this.setGoal(a, a.lastSeen.x, a.lastSeen.y, a.lastSeen.z, true); a.target = null; } else if (a.lostT > 1.2) { a.state = 'loot'; a.target = null; a.ember = null; } }
      if (a.hp < 42 && a.stim > 0 && a.healT <= 0) { a.stim--; a.healT = 2.2; }
      if (a.state === 'loot' || a.state === 'extract') this.planRival(a);
    }
    if (a.state === 'fight' && a.target) {
      const t = a.target; if (!this.alive(t)) { a.state = 'loot'; a.target = null; return; }
      const p = this.vec(t), dx = p.x - a.x, dz = p.z - a.z, dd = Math.hypot(dx, dz);
      a.yawT = Math.atan2(-dx, -dz);
      // 走位
      a.strafeT -= dt;
      if (a.strafeT <= 0) { a.strafeT = this.rng.range(1.0, 2.2); const R = 6; let n = -1; if (dd > 30 && t.type !== 'shade') this.setGoal(a, p.x, p.y, p.z, true); else { const bx = t.type === 'shade' && dd < 7 ? a.x - (dx / dd) * 6 : a.x, bz = t.type === 'shade' && dd < 7 ? a.z - (dz / dd) * 6 : a.z; n = G.nav.randomIn(this.rng, bx - R, bz - R, bx + R, bz + R, a.y - 1, a.y + 1); if (n >= 0) this.setGoal(a, G.nav.x[n], G.nav.y[n], G.nav.z[n], true); } }
      const yk = a.yawT; this.moveAlong(a, dt, a.hp < 35 ? 5.0 : 3.6); a.yawT = yk;
      // 射击
      a.pauseT -= dt; a.shotT -= dt;
      if (a.pauseT <= 0 && a.shotT <= 0 && a.lostT < 0.4) {
        if (a.burst <= 0) a.burst = this.rng.int(3, 6);
        a.burst--; a.shotT = 0.115; if (a.burst <= 0) a.pauseT = this.rng.range(0.55, 1.25);
        const th = t === P ? (P.crouch ? 0.75 : 1.2) : t.type === 'rival' ? 1.1 : t.d.eye * 0.6, d3 = Math.hypot(dx, p.y + th - a.y - 1.4, dz);
        const mxp = a.x - Math.sin(a.yaw) * 0.6, myp = a.y + 1.38, mzp = a.z - Math.cos(a.yaw) * 0.6;
        let acc = a.skill * clamp(1.2 - d3 / 52, 0.12, 1) * (0.3 + 0.7 * this.tvis(t)); if (t === P) { if (P.moving > 5.5) acc *= 0.7; if (P.crouch) acc *= 0.85; acc *= G.diff.acc; } else if (t.type === 'shade') acc = Math.max(acc, 0.5);
        const hit = this.rng.chance(acc) && G.world.los(mxp, myp, mzp, p.x, p.y + th, p.z, F_SHOT);
        const e = hit ? 0.12 : 0.5 + d3 * 0.04; const ex = p.x + this.rng.range(-e, e), ey = p.y + th + this.rng.range(-e, e), ez = p.z + this.rng.range(-e, e);
        let tx = ex, ty = ey, tz = ez;
        if (!hit) { const ddx = ex - mxp, ddy = ey - myp, ddz = ez - mzp, l = Math.hypot(ddx, ddy, ddz), h = G.world.raycast(mxp, myp, mzp, ddx / l, ddy / l, ddz / l, l + 30, F_SHOT), tt = h ? h.t : l + 30; tx = mxp + (ddx / l) * tt; ty = myp + (ddy / l) * tt; tz = mzp + (ddz / l) * tt; if (h) { G.fx.spark(tx, ty, tz, 4, [2.4, 1.6, 0.7], 3, 0.25, 0.04, 9, h.nx, h.ny, h.nz); const li = G.lights.rayLamp(mxp, myp, mzp, ddx / l, ddy / l, ddz / l, tt); if (li && this.rng.chance(0.5)) G.breakLamp(li.i); } }
        G.fx.tracer(mxp, myp, mzp, tx, ty, tz, [1.5, 0.85, 0.4], 0.07); G.fx.glow(mxp, myp, mzp, [1.3, 0.8, 0.34], 0.3, 0.04);
        G.eng.light(mxp, myp, mzp, [1, 0.66, 0.36], 3.2, 9, 2); G.audio.play('eshot', a.x, a.y + 1.4, a.z); this.hear(a.x, a.y, a.z, 40, a, true);
        if (hit) this.hurt(t, t === P ? 9 * G.diff.dmg : t.type === 'rival' ? 11 : 12, a, false, p.x, p.y + th, p.z);
      }
      return;
    }
    if (a.state === 'hunt') { a.huntT -= dt; const arrived = this.moveAlong(a, dt, 4.6); if (a.huntT <= 0 || (arrived && !a.needPath)) { a.state = 'loot'; a.ember = null; } return; }
    if (a.state === 'extract') {
      const ex = a.exGoal; if (!ex) { a.state = 'loot'; return; }
      const arrived = this.moveAlong(a, dt, 5.3);
      if (Math.hypot(ex.x - a.x, ex.z - a.z) < ex.r && Math.abs(ex.y - a.y) < 1.5) { if (G.items.extractOpen(ex)) { a.exT += dt; a.speed = 0; if (a.exT > (ex.kind === 'wick' ? 10 : 5)) this.rivalExtract(a, ex); } else a.exT = 0; }
      else if (arrived && !a.needPath) this.setGoal(a, ex.x, ex.y, ex.z, true);
      return;
    }
    // loot
    if (a.breaker) {
      const b = a.breaker, arrived = this.moveAlong(a, dt, 5.0);
      if (Math.hypot(b.x - a.x, b.z - a.z) < 2.2 && Math.abs(b.y - 1.4 - a.y) < 1.5) { if (G.lights.zoneOn[b.zone]) G.items.toggleBreaker(b, a); a.zoneDone[b.zone] = true; a.breaker = null; }
      else if (arrived && !a.needPath) { a.zoneDone[b.zone] = true; a.breaker = null; }
      return;
    }
    const e = a.ember;
    if (e) {
      if (e.taken || !G.items.emberReady(e, a)) { a.ember = null; a.pickT = 0; return; }
      const near = Math.hypot(e.x - a.x, e.z - a.z) < 1.9 && Math.abs(e.y - a.y) < 1.5;
      if (near) { a.pickT += dt; a.speed = 0; a.yawT = Math.atan2(-(e.x - a.x), -(e.z - a.z)); if (a.pickT > G.items.pickTime(e) * 1.25) { G.items.takeEmber(e, a); a.carry += e.value; a.weight += EMBER_W[e.kind] || 1; a.ember = null; a.pickT = 0; } }
      else { a.pickT = 0; const arrived = this.moveAlong(a, dt, 5.0); if (arrived && !a.needPath) { a.avoid.add(e.id); a.ember = null; } }
    } else this.moveAlong(a, dt, 4.4);
  }
  planRival(a) {
    const G = this.G;
    const late = G.raidT > 420 || G.lights.forever;
    if (a.state !== 'extract' && (a.carry >= a.goalV || a.weight >= 11 || (late && a.carry > 40) || (a.hp < 45 && a.carry > 90) || G.raidT > 560)) { a.state = 'extract'; a.exGoal = null; a.ember = null; a.breaker = null; }
    if (a.state === 'extract') {
      // 挑一个“到达时大概率开着”的撤离点
      let best = null, bs = 1e9;
      for (const ex of G.L.extracts) { const d = Math.hypot(ex.x - a.x, ex.z - a.z) + Math.abs(ex.y - a.y) * 3, eta = d / 4.6; const st = G.items.extractState(ex, eta); let sc = d + st.wait * 5 + (ex.kind === 'wick' ? 45 : 0); if (sc < bs) { bs = sc; best = ex; } }
      if (best && best !== a.exGoal) { a.exGoal = best; a.exT = 0; this.setGoal(a, best.x, best.y, best.z, true); }
      return;
    }
    if (a.ember || a.breaker) return;
    // 灭灯客：进了亮着的区，先去把灯闸拉掉
    const zn = zoneAt(a.x, a.y, a.z);
    if (a.snuffer && !a.zoneDone[zn] && G.lights.zoneOn[zn]) { const b = G.L.breakers.find((q) => q.zone === zn); if (b && this.setGoal(a, b.x, b.y - 1.4, b.z, true)) { a.breaker = b; return; } a.zoneDone[zn] = true; }
    let best = null, bs = -1;
    for (const e of G.L.embers) {
      if (e.taken || e.pk || a.avoid.has(e.id) || e.claim && e.claim !== a && e.claim.alive && e.claim.ember === e) continue;
      if (!G.items.emberReady(e, a) || a.weight + (EMBER_W[e.kind] || 1) > 12) continue;
      if (e.kind === 'wick') { if (a.greedy === undefined) a.greedy = this.rng.chance(0.3); if (!a.greedy || G.raidT < 300) continue; }
      const d = Math.hypot(e.x - a.x, e.z - a.z) + Math.abs(e.y - a.y) * 4; const sc = (e.value + 8) / (d + 14) * (0.8 + this.rng.next() * 0.4);
      if (sc > bs) { bs = sc; best = e; }
    }
    if (best) { a.ember = best; best.claim = a; this.setGoal(a, best.x, best.y, best.z, true); }
    else { a.state = 'extract'; a.exGoal = null; }
  }
  rivalExtract(a, ex) {
    const G = this.G; a.alive = false; a.deadT = 99; this.group.remove(a.mesh); if (a.dyn) { a.dyn.until = 0; a.dyn = null; }
    this.rivalsLeft--; this.extracted.push({ name: a.name, carry: a.carry });
    G.hud.feed(a.name + ' 从「' + ex.name + '」带走了 ' + Math.round(a.carry) + ' 烬', 'warn');
    G.fx.spark(a.x, a.y + 1, a.z, 30, [3, 2, 0.8], 5, 1.2, 0.08, -2);
  }
}
