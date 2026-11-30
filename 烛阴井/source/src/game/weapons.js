// 三把原创武器 + 第一人称枪模（全部用基本几何体拼出来）+ 射击、后坐、换弹、弩箭
import * as THREE from 'three';
import { VMKit } from './viewmodel.js';
import { flashTex } from '../render/textures.js';
import { F_SHOT } from '../world/levelkit.js';
import { clamp, damp } from '../core/util.js';

export const WEAPONS = {
  carbine: { key: 'carbine', name: '栓雀', sub: '铆钉卡宾 · 全自动', mag: 28, reserve: 112, rpm: 600, dmg: 21, head: 1.7, hip: 1.5, ads: 0.22, rec: [0.011, 0.005], auto: true, reload: 1.9, range: 90, fall: [22, 60, 0.55], noise: 44, pellets: 1, snd: 'carbine', tr: [1.5, 1.0, 0.48], zoom: 1.25, desc: '把工业铆钉当子弹打的短卡宾。中距离的主力，枪声会传得很远。' },
  scatter: { key: 'scatter', name: '熄灯铳', sub: '双管散铳 · 灭灯弹', mag: 2, reserve: 20, rpm: 150, dmg: 13, head: 1.3, hip: 4.4, ads: 3.2, rec: [0.07, 0.02], auto: false, reload: 2.2, range: 34, fall: [6, 24, 0.2], noise: 58, pellets: 9, snd: 'scatter', tr: [1.0, 1.1, 1.3], zoom: 1.12, desc: '弹丸里掺了吸光的盐。命中点 6 米内的灯会熄灭十几秒——给自己造一片黑。' },
  bolt: { key: 'bolt', name: '灯芯弩', sub: '燃芯弩箭 · 钉下一盏灯', mag: 1, reserve: 7, rpm: 60, dmg: 95, head: 1.6, hip: 0.5, ads: 0.05, rec: [0.03, 0.006], auto: false, reload: 1.45, range: 120, noise: 9, pellets: 1, snd: 'bolt', projectile: true, tr: [3, 1.6, 0.5], zoom: 1.55, desc: '几乎无声。箭钉在哪里，哪里就亮 30 秒——照出敌人，也烧灼靠近的蚀。' },
};
export const WORDER = ['carbine', 'scatter', 'bolt'];

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Weapons {
  constructor(G) {
    this.G = G; this.root = new THREE.Group(); G.eng.vmScene.add(this.root);
    const kit = this.kit = new VMKit(); this.mats = kit.mats; this.m = kit.m; this.glowMat = kit.glowMat; this.dotMat = kit.dotMat;
    this.models = { carbine: kit.carbine(), scatter: kit.scatter(), bolt: kit.bolt() };
    this.tubeC = kit.tubeC; this.tubeS = kit.tubeS; this.boltModel = kit.boltModel; this.strDrawn = kit.strDrawn; this.strRest = kit.strRest;
    for (const k in this.models) { this.root.add(this.models[k]); this.models[k].visible = false; }
    // 枪口焰
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.8, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, map: flashTex() }));
    this.flash.renderOrder = 20;
    this.root.add(this.flash); this.flash.visible = false;
    // 手提灯（挂在左肩灯架上）
    this.lanternModel = kit.lantern(); this.lanSwing = kit.lanSwing; this.lanGlass = kit.lanGlass; this.root.add(this.lanternModel);
    this.projectiles = []; this.boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6); this.boltGeo.rotateX(Math.PI / 2);
    this.reset();
  }
  reset() {
    this.st = {}; for (const k of WORDER) this.st[k] = { mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve };
    this.cur = 'carbine'; this.next = null; this.swT = 0; this.cool = 0; this.reloadT = 0; this.reloadDur = 1; this.flashT = 0; this.flashV = 0; this.heat = 0; this.recoil = 0; this.recZ = 0; this.sway = [0, 0]; this.bloom = 0; this.ads = 0; this.spreadNow = 0; this.shots = 0;
    for (const p of this.projectiles) if (p.mesh) this.G.eng.scene.remove(p.mesh);
    this.projectiles.length = 0;
    for (const k in this.models) this.models[k].visible = k === this.cur;
  }
  get def() { return WEAPONS[this.cur]; }
  get state() { return this.st[this.cur]; }
  select(k) { if (k === this.cur || this.next || !WEAPONS[k]) return; this.next = k; this.swT = 0.42; this.reloadT = 0; this.G.audio.play('tick', undefined, undefined, undefined, 0.6); }
  addAmmo() { let any = false; for (const k of WORDER) { const s = this.st[k], w = WEAPONS[k]; const cap = w.reserve; if (s.reserve < cap) { s.reserve = Math.min(cap, s.reserve + Math.ceil(cap * 0.6)); any = true; } } return any; }

  update(dt, inp) {
    const G = this.G, P = G.player, cam = G.eng.camera, d = this.def, s = this.state;
    const alive = !P.dead && G.state === 'raid';
    // 切枪
    if (alive) { if (inp.hit('Digit1')) this.select('carbine'); if (inp.hit('Digit2')) this.select('scatter'); if (inp.hit('Digit3')) this.select('bolt'); if (inp.wheel) { const i = WORDER.indexOf(this.cur); this.select(WORDER[(i + (inp.wheel > 0 ? 1 : 2)) % 3]); } }
    if (this.next) { this.swT -= dt; if (this.swT <= 0.21 && this.cur !== this.next) { this.models[this.cur].visible = false; this.cur = this.next; this.models[this.cur].visible = true; } if (this.swT <= 0) this.next = null; }
    this.cool -= dt; this.flashT -= dt; this.flashV -= dt; this.heat = Math.max(0, this.heat - dt * 1.6);
    const busy = this.next || this.reloadT > 0 || P.mantle;
    const wantAds = alive && inp.down('Mouse2') && !busy && !P.sprinting;
    this.ads = damp(this.ads, wantAds ? 1 : 0, 14, dt); P.ads = this.ads;
    // 换弹
    if (alive && inp.hit('KeyR') && !busy && s.mag < d.mag && s.reserve > 0) this.startReload();
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { const n = Math.min(d.mag - s.mag, s.reserve); s.mag += n; s.reserve -= n; } }
    // 开火
    const trig = alive && (d.auto ? inp.down('Mouse0') : inp.hit('Mouse0'));
    if (trig && !busy && this.cool <= 0 && !P.sprinting) {
      if (s.mag > 0) this.fire(); else { G.audio.play('dry'); this.cool = 0.25; if (s.reserve > 0) this.startReload(); else G.hud.msg(d.name + ' 没有弹药了', 'warn'); }
    }
    this.bloom = damp(this.bloom, 0, 5, dt); this.recoil = damp(this.recoil, 0, 9, dt); this.recZ = damp(this.recZ, 0, 12, dt);
    const move = Math.min(1, P.moving / 5);
    this.spreadNow = (d.hip + (d.ads - d.hip) * this.ads) * (1 + move * (1 - this.ads) * 0.9 + (P.b.grounded ? 0 : 1.2)) + this.bloom;
    // —— 枪模姿态 ——
    const mdl = this.models[this.cur], u = mdl.userData, a = this.ads;
    this.sway[0] = damp(this.sway[0], clamp(-inp.mdx * 0.0006, -0.04, 0.04), 9, dt); this.sway[1] = damp(this.sway[1], clamp(inp.mdy * 0.0006, -0.04, 0.04), 9, dt);
    const bobK = P.bobAmt * (1 - a * 0.85), bx = Math.sin(P.bob * 0.5) * 0.005 * bobK, by = (0.5 - 0.5 * Math.cos(P.bob)) * -0.006 * bobK;
    let px = u.hip[0] + (u.ads[0] - u.hip[0]) * a + bx + this.sway[0], py = u.hip[1] + (u.ads[1] - u.hip[1]) * a + by + this.sway[1] - P.landDip * 0.12, pz = u.hip[2] + (u.ads[2] - u.hip[2]) * a + this.recZ;
    let rx = this.recoil * 1.6 - this.sway[1] * 0.8, ry = -this.sway[0] * 1.3 + (1 - a) * (u.yaw || 0.02), rz = -this.sway[0] * 2 + P.roll * 2;
    if (P.sprinting) { const k = Math.min(1, P.moving / 6); px -= 0.06 * k; py -= 0.03 * k; ry += 0.55 * k; rx -= 0.18 * k; }
    if (this.reloadT > 0) { const t = 1 - this.reloadT / this.reloadDur, k = Math.sin(Math.min(1, t * 1.15) * Math.PI); py -= 0.11 * k; rx += 0.5 * k; rz += 0.5 * k; if (this.cur === 'bolt') this.boltModel.visible = t > 0.6; }
    else if (this.cur === 'bolt') this.boltModel.visible = s.mag > 0;
    if (this.cur === 'bolt') { const ld = this.boltModel.visible; this.strDrawn[0].visible = this.strDrawn[1].visible = ld; this.strRest[0].visible = !ld; }
    if (this.next) { const k = Math.sin((1 - this.swT / 0.42) * Math.PI); py -= 0.28 * k; rx -= 0.6 * k; }
    if (P.mantle) { py -= 0.25; rx -= 0.5; }
    mdl.position.set(px, py, pz); mdl.rotation.set(rx, ry, rz);
    // 余弹指示
    const frac = s.mag / d.mag;
    if (this.cur === 'carbine') this.tubeC.material.color.setRGB(0.05 + frac * 1.15, 0.03 + frac * 0.52, 0.02 + frac * 0.13);
    if (this.cur === 'scatter') this.tubeS.forEach((t, i) => t.material.color.setRGB(s.mag > i ? 0.42 : 0.03, s.mag > i ? 0.62 : 0.03, s.mag > i ? 0.95 : 0.04));
    // 枪口焰
    // 枪口焰：一小朵、只亮一两帧、连射时不是每发都有；机瞄时它正对着眼睛，所以再缩小压暗
    this.flash.visible = this.flashV > 0;
    if (this.flash.visible) { mdl.updateMatrix(); _v.set(u.muzzle[0], u.muzzle[1], u.muzzle[2]).applyMatrix4(mdl.matrix); this.flash.position.copy(_v); this.flash.rotation.z = this.flashRot; const sc = (0.62 + this.flashV * 9) * this.flashK * (1 - a * 0.45); this.flash.scale.set(sc, sc, sc); this.flash.material.opacity = (1 - a * 0.4) * Math.min(1, this.flashV / 0.012); }
    // 手提灯
    this.lanternModel.position.set(-0.27 - a * 0.12, -0.085 + by * 1.5 - a * 0.1 - (P.lantern ? 0 : 0.022), -0.5);
    this.lanSwing.rotation.z = Math.sin(P.bob * 0.5) * 0.12 * P.bobAmt + this.sway[0] * 4; this.lanSwing.rotation.x = Math.cos(P.bob * 0.5) * 0.06 * P.bobAmt - this.sway[1] * 3;
    this.lanGlass.material.color.setRGB(P.lantern ? 1.25 : 0.08, P.lantern ? 0.85 : 0.06, P.lantern ? 0.4 : 0.04);
    // 受光
    const pr = P.pr; _v.set(pr.dx, pr.dy, pr.dz).applyQuaternion(_q.copy(cam.quaternion).invert());
    const fl = (G.flash ? G.flash.k : 0) * 0.3, lan = P.lantern ? 0.09 : 0, base = 0.04 + P.glowP * 0.5;
    for (const m of this.mats) { m.userData.probe.uPL.value.setRGB(pr.r * 0.55 + base + fl + lan, pr.g * 0.55 + base * 0.7 + fl * 0.6 + lan * 0.8, pr.b * 0.55 + base * 0.4 + fl * 0.25 + lan * 0.55); m.userData.probe.uPD.value.copy(_v); }
    this.updateProjectiles(dt);
  }
  startReload() { const d = this.def; this.reloadT = this.reloadDur = d.reload; this.G.audio.play('reload', undefined, undefined, undefined, d.reload / 1.9); this.G.noise(this.G.player.x, this.G.player.y, this.G.player.z, 5, this.G.player); }

  fire() {
    const G = this.G, P = G.player, cam = G.eng.camera, d = this.def, s = this.state;
    s.mag--; this.cool = 60 / d.rpm; this.shots++;
    this.flashT = d.projectile ? 0 : 0.045;   // 玩法用：开火的一瞬间你是“显形”的（与画面上的焰大小无关）
    this.heat = Math.min(1, this.heat + (d.auto ? 0.2 : 0.5));
    const showF = !d.projectile && (d.pellets > 1 || this.shots <= 1 || this.heat < 0.3 || Math.random() < 0.55);
    this.flashV = showF ? 0.03 : 0; this.flashRot = Math.random() * 6.28; this.flashK = (d.pellets > 1 ? 1.35 : 1) * (0.8 + Math.random() * 0.4);
    G.audio.play(d.snd, undefined, undefined, undefined, 1);
    G.noise(P.x, P.y + 1.4, P.z, d.noise, P, true);
    const k = 1 - this.ads * 0.35;
    P.kickT += d.rec[0] * k; P.recP += d.rec[0] * 0.5 * k; P.recY += (Math.random() - 0.5) * 2 * d.rec[1] * k;
    this.recoil += d.rec[0] * 2.2; this.recZ += d.projectile ? 0.03 : d.pellets > 1 ? 0.09 : 0.035; this.bloom += d.auto ? 0.35 : 0.2;
    const o = cam.position; const mdl = this.models[this.cur];
    // 枪口的世界坐标（近似）：相机空间 → 世界
    _v.set(mdl.position.x + mdl.userData.muzzle[0], mdl.position.y + mdl.userData.muzzle[1], mdl.position.z + mdl.userData.muzzle[2] * 0.6).applyQuaternion(cam.quaternion).add(o);
    const mx = _v.x, my = _v.y, mz = _v.z;
    if (!d.projectile) G.eng.flashReq = { k: d.pellets > 1 ? 1 : 0.55, c: d.pellets > 1 ? [1.0, 0.82, 0.62] : [1.0, 0.68, 0.38] };
    const sp = (this.spreadNow * Math.PI) / 180;
    let snuffP = null;
    for (let i = 0; i < d.pellets; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp;
      _e.set(Math.sin(a) * r, Math.cos(a) * r, 0); const dir = new THREE.Vector3(Math.tan(_e.y), Math.tan(_e.x), -1).normalize().applyQuaternion(cam.quaternion);
      if (d.projectile) { this.launch(mx, my, mz, o, dir, d); continue; }
      const hit = G.shoot(o.x, o.y, o.z, dir.x, dir.y, dir.z, d, P, i === 0);
      G.fx.tracer(mx, my, mz, hit.x, hit.y, hit.z, d.tr, d.pellets > 1 ? 0.05 : 0.07);
      if (!snuffP && hit.wall) snuffP = hit;
    }
    if (d.key === 'scatter' && snuffP) { const n = G.lights.snuffAround(snuffP.x, snuffP.y, snuffP.z, 6.5, 14); if (n) G.fx.smoke(snuffP.x, snuffP.y, snuffP.z, 5, 0.01, 0.9, 1.6, 0.3, 0.5, 1.2); }
    if (s.mag === 0 && s.reserve > 0 && d.mag > 1) { /* 打空后由下一次扣扳机触发换弹 */ }
    if (d.key === 'bolt' && s.reserve > 0) setTimeout(() => { if (this.cur === 'bolt' && this.state.mag === 0 && this.reloadT <= 0 && G.state === 'raid') this.startReload(); }, 180);
  }
  launch(mx, my, mz, o, dir, d) {
    const G = this.G; const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(this.boltGeo, new THREE.MeshBasicMaterial({ color: 0x20242a })));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), this.glowMat); tip.position.z = -0.25; mesh.add(tip);
    G.eng.scene.add(mesh);
    this.projectiles.push({ x: o.x + dir.x * 0.4, y: o.y + dir.y * 0.4 - 0.03, z: o.z + dir.z * 0.4, vx: dir.x * 78, vy: dir.y * 78, vz: dir.z * 78, life: 4, mesh, stuck: 0, light: null, d });
  }
  updateProjectiles(dt) {
    const G = this.G;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.stuck) {
        p.stuck -= dt;
        const f = Math.min(1, p.stuck / 4);
        G.eng.light(p.lx, p.ly, p.lz, [1.0, 0.64, 0.3], 12 * f * (0.95 + Math.sin(G.time * 7 + i) * 0.05), 14, 1);
        if (Math.random() < dt * 14) G.fx.mote(p.lx, p.ly, p.lz, [2.4, 1.1, 0.3], 0.05, 0.9, 0.7);
        if (p.light) p.light.p = 0.62 * f;
        if (p.stuck <= 0) { G.eng.scene.remove(p.mesh); if (p.light) p.light.until = 0; this.projectiles.splice(i, 1); }
        continue;
      }
      p.vy -= 5 * dt; const sp = Math.hypot(p.vx, p.vy, p.vz), dx = p.vx / sp, dy = p.vy / sp, dz = p.vz / sp, step = sp * dt;
      const h = G.world.raycast(p.x, p.y, p.z, dx, dy, dz, step, F_SHOT), tw = h ? h.t : step;
      const ah = G.actors.rayHit(p.x, p.y, p.z, dx, dy, dz, tw, G.player);
      if (ah) {
        G.actors.hurt(ah.actor, p.d.dmg * (ah.head ? p.d.head : 1), G.player, ah.head, p.x + dx * ah.t, p.y + dy * ah.t, p.z + dz * ah.t);
        G.eng.scene.remove(p.mesh); this.projectiles.splice(i, 1);
        G.lights.addDyn({ x: p.x + dx * ah.t, y: p.y + dy * ah.t, z: p.z + dz * ah.t, r: 9, p: 0.5, c: [1, 0.6, 0.25], until: G.lights.time + 2.5 });
        continue;
      }
      p.x += dx * tw; p.y += dy * tw; p.z += dz * tw; p.life -= dt;
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.lookAt(p.x + dx, p.y + dy, p.z + dz); p.mesh.rotateY(Math.PI);
      G.eng.light(p.x, p.y, p.z, [1.0, 0.64, 0.3], 5, 8, 1);
      if (h) {
        p.stuck = 30; p.lx = p.x + h.nx * 0.25; p.ly = p.y + h.ny * 0.25; p.lz = p.z + h.nz * 0.25;
        p.light = G.lights.addDyn({ x: p.lx, y: p.ly, z: p.lz, r: 13, p: 0.62, c: [1, 0.62, 0.26], bolt: true });
        G.fx.spark(p.x, p.y, p.z, 14, [3, 1.6, 0.5], 3, 0.5, 0.06, 8, h.nx, h.ny, h.nz); G.audio.play('thud', p.x, p.y, p.z, 0.8); G.noise(p.x, p.y, p.z, 7, G.player);
      } else if (p.life <= 0) { G.eng.scene.remove(p.mesh); this.projectiles.splice(i, 1); }
    }
  }
}
