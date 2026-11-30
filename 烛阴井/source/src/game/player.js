// 第一人称控制：走 / 跑 / 蹲 / 滑铲 / 跳 / 翻越，体力、生命、背囊与“显形度”
import { clamp, damp } from '../core/util.js';

export const EMBER_W = { pile: 1, vein: 2, cache: 3, crucible: 4, bloom: 2, sun: 2, wick: 5, bag: 0 };

export class Player {
  constructor(G) {
    this.G = G;
    this.b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.34, h: 1.75, grounded: true };
    this.pr = { r: 0, g: 0, b: 0, dx: 0, dy: 1, dz: 0, lum: 0, sun: 0 };
    this.reset({});
  }
  reset(up) {
    this.maxHp = 100 + (up.hp || 0) * 15; this.hp = this.maxHp; this.stamina = 100; this.stRegen = 0;
    this.cap = 12 + (up.bag || 0) * 3; this.bag = []; this.value = 0; this.weight = 0;
    this.yaw = 0; this.pitch = 0; this.eyeH = 1.62; this.crouch = false; this.slideT = 0; this.sx = 0; this.sz = 0;
    this.mantle = null; this.bob = 0; this.bobAmt = 0; this.stepD = 0; this.stepOff = 0; this.bobPh = 0; this.landDip = 0; this.kick = 0; this.kickT = 0; this.recP = 0; this.recY = 0; this.kickYaw = 0; this.roll = 0; this.slideV = 0;
    this.vis = 0; this.visT = 0; this.lantern = false; this.oil = 100; this.oilMax = 100 + (up.oil || 0) * 40;
    this.oil = this.oilMax; this.dead = false; this.hurtT = 0; this.hurtDir = 0; this.healLeft = 0; this.stims = 2; this.flares = 3; this.inks = 2;
    this.pulseCd = 0; this.pulseMax = 16 - (up.pulse || 0) * 2.5; this.moving = 0; this.inWater = false; this.ads = 0; this.sprinting = false; this.lastDmg = '';
    this.b.vx = this.b.vy = this.b.vz = 0; this.b.h = 1.75; this.b.grounded = true; this.glow = null; this.kills = 0; this.dmgDone = 0; this.pickN = 0;
  }
  spawn(s) { this.b.x = s.x; this.b.y = s.y; this.b.z = s.z; this.yaw = s.yaw || 0; this.pitch = 0; }
  get x() { return this.b.x; } get y() { return this.b.y; } get z() { return this.b.z; }
  addLoot(kind, value) { this.bag.push({ kind, value }); this.value += value; this.weight += EMBER_W[kind] || 0; this.pickN++; }
  canCarry(kind) { return this.weight + (EMBER_W[kind] || 0) <= this.cap; }
  damage(n, sx, sz, src) {
    if (this.dead || this.G.god) return;
    this.hp -= n; this.hurtT = 1; this.lastDmg = src || '';
    if (sx !== undefined) this.hurtSrc = [sx, sz];
    this.G.audio.play('hurt'); this.kickT += 0.012;
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.G.onPlayerDead(src); }
  }
  fwd() { return [-Math.sin(this.yaw), -Math.cos(this.yaw)]; }

  update(dt, inp) {
    const G = this.G, w = G.world, b = this.b;
    if (this.dead) { this.eyeH = damp(this.eyeH, 0.35, 5, dt); this.roll = damp(this.roll, 0.9, 4, dt); b.vx = b.vz = 0; w.move(b, dt); return; }
    const sens = G.settings.sens * 0.0021 * (1 - this.ads * 0.45);
    // 单帧转角设上限：正常甩枪远到不了这个量，只有异常输入会撞上它
    this.yaw -= clamp(inp.mdx * sens, -0.85, 0.85); this.pitch = clamp(this.pitch - clamp(inp.mdy * sens, -0.6, 0.6), -1.5, 1.5);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let mx = (inp.down('KeyD') ? 1 : 0) - (inp.down('KeyA') ? 1 : 0), mz = (inp.down('KeyW') ? 1 : 0) - (inp.down('KeyS') ? 1 : 0);
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    let wx = fx * mz + rx * mx, wz = fz * mz + rz * mx;
    // —— 翻越中 ——
    if (this.mantle) {
      const m = this.mantle; m.t += dt / m.dur; const k = Math.min(1, m.t), e = k * k * (3 - 2 * k);
      const ey = Math.min(1, k * 1.25), hk = Math.max(0, (k - 0.3) / 0.7); b.y = m.y0 + (m.y1 - m.y0) * ey * ey * (3 - 2 * ey); const h = hk * hk * (3 - 2 * hk);
      b.x = m.x0 + (m.x1 - m.x0) * h; b.z = m.z0 + (m.z1 - m.z0) * h; b.vx = b.vy = b.vz = 0;
      if (k >= 1) { this.mantle = null; b.grounded = true; b.vx = fx * 1.2; b.vz = fz * 1.2; }
      this.kickT = damp(this.kickT, 0, 9, dt); this.kick = damp(this.kick, this.kickT, 28, dt); this.stepOff = damp(this.stepOff, 0, 12, dt); this.bobAmt = damp(this.bobAmt, 0, 8, dt); this.updateVis(dt); return;
    }
    // —— 蹲 / 滑铲 ——
    const wantCrouch = inp.down('KeyC');
    const speedNow = Math.hypot(b.vx, b.vz);
    if (inp.hit('KeyC') && this.sprinting && speedNow > 5.5 && b.grounded && this.slideT <= 0) { this.slideT = 0.8; this.slideV = Math.min(8.2, speedNow * 1.12); this.sx = b.vx / speedNow; this.sz = b.vz / speedNow; G.audio.play('thud', b.x, b.y, b.z, 0.5); G.noise(b.x, b.y, b.z, 12, this); }
    if (wantCrouch || this.slideT > 0) this.crouch = true;
    else if (this.crouch && w.ceilAt(b.x, b.z, b.y + 1.0, b.r * 0.8) >= b.y + 1.78) this.crouch = false;
    b.h = this.crouch ? 1.1 : 1.75;
    this.eyeH = damp(this.eyeH, this.crouch ? (this.slideT > 0 ? 0.8 : 1.02) : 1.62, 12, dt);
    // —— 速度 ——
    this.inWater = false;
    for (const wt of G.L.water) if (wt.kind === 'water' && b.x > wt.x0 && b.x < wt.x1 && b.z > wt.z0 && b.z < wt.z1 && b.y < wt.y - 0.05) this.inWater = true;
    const wantSprint = inp.down('ShiftLeft') && mz > 0 && !this.crouch && this.stamina > 1 && this.ads < 0.3;
    this.sprinting = wantSprint && b.grounded;
    let sp = this.crouch ? 2.5 : wantSprint ? 7.1 : 4.6;
    sp *= 1 - Math.max(0, this.weight / this.cap - 0.5) * 0.24;
    if (this.inWater) sp *= 0.78; if (this.ads > 0.5) sp *= 0.72;
    if (wantSprint && (mx || mz)) { this.stamina = Math.max(0, this.stamina - 11 * dt); this.stRegen = 0.9; }
    else { this.stRegen -= dt; if (this.stRegen <= 0) this.stamina = Math.min(100, this.stamina + 22 * dt); }
    if (this.slideT > 0) {
      this.slideT -= dt; const sk = Math.max(0, this.slideT / 0.8), v = 3.6 + (this.slideV - 3.6) * sk * (2 - sk);
      b.vx = this.sx * v; b.vz = this.sz * v;
      if (inp.hit('Space')) this.slideT = 0;
    } else {
      const lam = b.grounded ? 11 : 1.6;
      b.vx = damp(b.vx, wx * sp, lam, dt); b.vz = damp(b.vz, wz * sp, lam, dt);
    }
    // —— 跳 / 翻越 ——
    const tryMantle = () => {
      const lg = w.findLedge(b, fx, fz);
      if (!lg || lg.y - b.y < 0.6) return false;
      const hgt = lg.y - b.y;
      this.mantle = { t: 0, dur: 0.42 + hgt * 0.2, x0: b.x, y0: b.y, z0: b.z, x1: lg.x, y1: lg.y, z1: lg.z };
      this.crouch = false; this.slideT = 0; G.audio.play('thud', b.x, b.y, b.z, 0.6); G.noise(b.x, b.y, b.z, 8, this);
      return true;
    };
    if (inp.hit('Space')) {
      if (!tryMantle() && b.grounded && this.stamina > 4) { b.vy = 6.5; b.grounded = false; this.stamina -= 6; this.stRegen = 0.6; }
    } else if (!b.grounded && inp.down('Space') && mz > 0 && b.vy < 3) tryMantle();
    if (this.mantle) return;
    const wasG = b.grounded, y0 = b.y;
    w.move(b, dt);
    if (wasG && b.grounded) { const dy = b.y - y0; if (dy > 0.001 || dy < -0.001) this.stepOff = clamp(this.stepOff - dy, -0.7, 0.7); }
    this.stepOff = damp(this.stepOff, 0, Math.abs(this.stepOff) > 0.3 ? 16 : 11, dt);
    if (b.landed > 3) {
      this.landDipT = Math.min(0.15, b.landed * 0.013); G.audio.play('land', b.x, b.y, b.z, Math.min(1, b.landed / 10)); G.noise(b.x, b.y, b.z, 6 + b.landed, this);
      if (b.landed > 12) this.damage((b.landed - 12) * 5.5, undefined, undefined, '坠落');
    }
    // —— 脚步 ——
    const hs = Math.hypot(b.vx, b.vz); this.moving = hs;
    if (b.grounded && hs > 0.6 && this.slideT <= 0) {
      const stride = this.sprinting ? 2.5 : this.crouch ? 1.5 : 2.0;
      this.stepD += hs * dt; this.bobPh += (hs * dt / stride) * 6.2832; this.bob = this.bobPh; this.bobAmt = damp(this.bobAmt, Math.min(1, hs / 5), 6, dt);
      if (this.stepD > stride) {
        this.stepD = 0;
        let snd = 'step';
        if (this.inWater) snd = 'stepwater'; else { const h = w.raycast(b.x, b.y + 0.4, b.z, 0, -1, 0, 1.0, 1); if (h && (h.solid.mat === 'grate' || h.solid.mat === 'plate' || h.solid.mat === 'cont')) snd = 'stepmetal'; }
        const loud = this.crouch ? 0.25 : this.sprinting ? 1 : 0.55;
        G.audio.play(snd, b.x, b.y, b.z, loud);
        G.noise(b.x, b.y, b.z, (this.crouch ? 2.5 : this.sprinting ? 17 : 8) * (this.inWater ? 1.5 : snd === 'stepmetal' ? 1.25 : 1), this);
      }
    } else this.bobAmt = damp(this.bobAmt, 0, 6, dt);
    this.landDipT = damp(this.landDipT || 0, 0, 7, dt); this.landDip = damp(this.landDip, this.landDipT, 22, dt);
    // 后坐：不再一帧之内把镜头“弹”上去，而是在几十毫秒里推上去再回落
    this.kickT = damp(this.kickT, 0, 7, dt); this.kick = damp(this.kick, this.kickT, 28, dt);
    { const a = 1 - Math.exp(-24 * dt), cp = this.recP * a, cy = this.recY * a; this.pitch = clamp(this.pitch + cp, -1.5, 1.5); this.yaw += cy; this.recP -= cp; this.recY -= cy; }
    this.roll = damp(this.roll, -mx * 0.018 * (b.grounded ? 1 : 0.4) + (this.slideT > 0 ? 0.06 : 0), 8, dt);
    // —— 治疗针缓释 ——
    if (this.healLeft > 0) { const h = Math.min(this.healLeft, 22 * dt); this.healLeft -= h; this.hp = Math.min(this.maxHp, this.hp + h); }
    this.hurtT = Math.max(0, this.hurtT - dt * 1.4);
    this.pulseCd = Math.max(0, this.pulseCd - dt);
    // —— 手提灯耗油 ——
    if (this.lantern) { this.oil -= dt * 1.6; if (this.oil <= 0) { this.oil = 0; this.lantern = false; G.hud.msg('灯油耗尽', 'warn'); } }
    this.updateVis(dt);
  }
  // 显形度：环境光 + 自身负光 + 手提灯
  updateVis(dt) {
    this.visT -= dt; if (this.visT > 0) return; this.visT = 0.1;
    const G = this.G, b = this.b;
    G.lights.probe(b.x, b.y + (this.crouch ? 0.7 : 1.15), b.z, this.pr, this.glow);
    let v = clamp(this.pr.lum / 1.5, 0, 1);
    const glowP = Math.min(0.5, this.value / 520);
    v += glowP * 0.55;
    if (this.lantern) v = Math.max(v, 0.82);
    if (this.crouch && this.moving < 0.5) v *= 0.72;
    if (G.weapons && G.weapons.flashT > 0) v = 1;
    this.vis = damp(this.vis, clamp(v, 0, 1), 0.5, 1);
    // 负光：身上的烬越多，自己就越亮
    if (!this.glow) this.glow = G.lights.addDyn({ x: b.x, y: b.y + 1, z: b.z, r: 7, p: 0, c: [1, 0.62, 0.25], keep: true });
    this.glow.x = b.x; this.glow.y = b.y + 1; this.glow.z = b.z; this.glow.p = glowP * 0.5; this.glowP = glowP;
  }
}
