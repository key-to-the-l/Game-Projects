// 灯光系统：灯闸 / 灭灯 / 噬灯 / 临时光源 / 烛阴之目的开合，以及“某一点有多亮”的查询（潜行暴露度、动态物体受光都用它）
import { F_SIGHT } from '../world/levelkit.js';
import { EYE } from '../world/level.js';
import { LevelBake, hexLin } from '../render/bake.js';

export const EYE_T = { open: 80, closing: 8, closed: 64, opening: 8 };
const NEXT = { open: 'closing', closing: 'closed', closed: 'opening', opening: 'open' };
const _bp = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dz: 0, lum: 0, sun: 0 };

export class LightSys {
  constructor(L, world, view) {
    this.L = L; this.world = world; this.view = view;
    this.lamps = L.lamps; const n = this.n = L.lamps.length;
    this.col = L.lamps.map((l) => hexLin(l.color));
    this.zoneOn = {}; for (const z of L.zones) this.zoneOn[z.id] = true;
    this.dead = new Uint8Array(n);       // 被打灭 / 被吞掉（重启灯闸可修复）
    this.snuff = new Float32Array(n);    // 临时熄灭到某个时刻
    this.level = new Float32Array(n);    // 当前亮度
    this.anim = new Float32Array(n);     // 闪烁过渡剩余时间
    this.time = 0;
    this.eye = 1; this.phase = 'open'; this.phaseT = EYE_T.open; this.forever = false; this.cycle = 0;
    this.dyn = [];                        // 临时光源 {x,y,z,r,p,c:[r,g,b],until,follow}
    const HC = 8, HN = 22; this.HN = HN;
    this.hash = new Array(HN * HN); for (let i = 0; i < HN * HN; i++) this.hash[i] = [];
    this.hc = (v) => { const i = Math.floor((v + 88) / HC); return i < 0 ? 0 : i >= HN ? HN - 1 : i; };
    L.lamps.forEach((l, li) => { for (let iz = this.hc(l.z - l.r); iz <= this.hc(l.z + l.r); iz++) for (let ix = this.hc(l.x - l.r); ix <= this.hc(l.x + l.r); ix++) this.hash[iz * HN + ix].push(li); });
    this.events = [];
    for (let i = 0; i < n; i++) this.apply(i, this.target(i));
  }
  target(i) {
    const l = this.lamps[i];
    if (l.sky) return 1;
    if (this.dead[i] || this.snuff[i] > this.time) return 0;
    return l.always || this.zoneOn[l.zone] ? 1 : 0;
  }
  apply(i, v) { this.level[i] = v; if (this.view) this.view.setLamp(i, v); }
  refresh(i, instant) { const t = this.target(i); if (Math.abs(t - this.level[i]) < 0.01 && !this.anim[i]) return; if (instant) { this.anim[i] = 0; this.apply(i, t); } else this.anim[i] = 0.25 + Math.random() * 0.55; }
  setZone(zone, on) {
    this.zoneOn[zone] = on;
    for (let i = 0; i < this.n; i++) { const l = this.lamps[i]; if (l.zone !== zone || l.sky) continue; if (on) this.dead[i] = 0; this.refresh(i); }
  }
  kill(i) { if (this.lamps[i].sky || this.lamps[i].always || this.dead[i]) return false; this.dead[i] = 1; this.refresh(i, true); return true; }
  // 一定范围内的灯临时熄灭
  snuffAround(x, y, z, r, dur) {
    let c = 0;
    for (let i = 0; i < this.n; i++) { const l = this.lamps[i]; if (l.sky || l.always) continue; if (Math.hypot(l.x - x, l.y - y, l.z - z) < r) { this.snuff[i] = this.time + dur; this.refresh(i); c++; } }
    for (const d of this.dyn) if (!d.keep && Math.hypot(d.x - x, d.y - y, d.z - z) < r) d.until = Math.min(d.until, this.time + 0.2);
    return c;
  }
  addDyn(d) { d.c = d.c || [1, 0.8, 0.5]; d.until = d.until === undefined ? 1e9 : d.until; d.born = this.time; this.dyn.push(d); return d; }
  // 最近的、亮着的、可被吞的灯
  nearestLit(x, y, z, maxD, zone) {
    let best = -1, bd = maxD;
    for (let i = 0; i < this.n; i++) { const l = this.lamps[i]; if (l.sky || l.always || this.level[i] < 0.5 || (zone && l.zone !== zone)) continue; const d = Math.hypot(l.x - x, l.z - z) + Math.abs(l.y - y) * 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  // 射线是否打中某盏灯泡（返回灯序号与距离）
  rayLamp(ox, oy, oz, dx, dy, dz, maxT) {
    let best = -1, bt = maxT;
    for (let i = 0; i < this.n; i++) {
      const l = this.lamps[i]; if (l.sky || l.always || this.dead[i] || l.kind === 'bio' || l.kind === 'furnace') continue;
      const px = l.x - ox, py = l.y - oy, pz = l.z - oz, t = px * dx + py * dy + pz * dz;
      if (t < 0.3 || t > bt) continue;
      const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, rr = l.kind === 'lantern' ? 0.34 : l.kind === 'strip' ? 0.3 : 0.24;
      if (ex * ex + ey * ey + ez * ez < rr * rr) { bt = t; best = i; }
    }
    return best >= 0 ? { i: best, t: bt } : null;
  }

  update(dt) {
    this.time += dt;
    // 烛阴之目
    if (!this.forever) {
      this.phaseT -= dt;
      if (this.phaseT <= 0) { this.phase = NEXT[this.phase]; this.phaseT += EYE_T[this.phase]; if (this.phase === 'open') this.cycle++; this.events.push('eye:' + this.phase); }
    } else if (this.phase !== 'closed') { this.phaseT -= dt; if (this.phaseT <= 0) { this.phase = 'closed'; this.phaseT = 1e9; this.events.push('eye:closed'); } }
    const k = this.phase === 'open' ? 1 : this.phase === 'closed' ? 0 : this.phase === 'closing' ? this.phaseT / EYE_T.closing : 1 - this.phaseT / EYE_T.opening;
    this.eye = k * k * (3 - 2 * k);
    // 灯的闪烁过渡
    for (let i = 0; i < this.n; i++) {
      if (this.snuff[i] && this.snuff[i] <= this.time) { this.snuff[i] = 0; this.refresh(i); }
      if (this.anim[i] > 0) {
        this.anim[i] -= dt;
        if (this.anim[i] <= 0) { this.anim[i] = 0; this.apply(i, this.target(i)); }
        else if (Math.random() < dt * 22) this.apply(i, Math.random() < 0.5 ? 0.05 : 0.35 + Math.random() * 0.6);
      }
    }
    for (let i = this.dyn.length - 1; i >= 0; i--) if (this.dyn[i].until <= this.time) { this.dyn[i].gone = true; this.dyn.splice(i, 1); }
  }
  // 永夜：目不再睁开
  closeForever() { this.forever = true; if (this.phase === 'open' || this.phase === 'opening') { this.phase = 'closing'; this.phaseT = EYE_T.closing * (this.phase === 'opening' ? 0.5 : 1); this.events.push('eye:closing'); } }
  eyeOpen() { return this.phase === 'open'; }
  eyeClosed() { return this.phase === 'closed'; }

  // 这一点是否被天光直射
  sunAt(x, y, z) {
    if (this.eye < 0.02) return 0;
    const d = EYE.dir, t = (EYE.y - y) / -d.y, px = x - d.x * t, pz = z - d.z * t;
    if (Math.abs(px) < 26 && Math.abs(pz) < 26) { if (Math.hypot(px - EYE.cx, pz - EYE.cz) > EYE.r) return 0; }
    if (this.world.raycast(x, y, z, -d.x, -d.y, -d.z, Math.min(t, 60), F_SIGHT)) return 0;
    return this.eye;
  }
  // 夜昙感到的光：只有“关得掉”的光才算（电灯 / 天光 / 手提灯 / 照明弹），应急灯、菌光、炉火不算。
  // = 这一点的直接受光 + 同区 20 米内亮着的电灯的漫射（每盏 0.11，最多算两盏）+ 睁目时地面各区的天光漫射（0.22）。
  // 阈值 0.3：白天开着灯必合拢；白天拉闸、或夜里不挨着灯，就会绽放。
  bloomLight(x, y, z, zone, skip) {
    const o = this.probe(x, y, z, _bp, skip, true);
    let n = 0;
    for (let i = 0; i < this.n && n < 2; i++) { const l = this.lamps[i]; if (l.sky || l.always || l.zone !== zone || this.level[i] < 0.5) continue; if (Math.hypot(l.x - x, l.z - z) < 20 && Math.abs(l.y - y) < 9) n++; }
    return o.lum + n * 0.11 + (zone === 'U' ? 0 : this.eye * 0.22);
  }
  // 查询某点受光。out: {r,g,b,dx,dy,dz,lum,sun}
  probe(x, y, z, out, skip, noAlways) {
    let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0;
    const list = this.hash[this.hc(z) * this.HN + this.hc(x)], w = this.world;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], l = this.lamps[i], lv = l.sky ? this.eye : this.level[i];
      if (lv < 0.02 || (noAlways && l.always)) continue;
      const ex = l.x - x, ey = l.y - y, ez = l.z - z, d2 = ex * ex + ey * ey + ez * ez;
      if (d2 >= l.r * l.r) continue;
      const d = Math.sqrt(d2) + 1e-4;
      let wt = lv * l.p * LevelBake.falloff(d, l.r) * 9;
      if (wt < 0.003) continue;
      if (d > 0.3 && w.raycast(x, y, z, ex / d, ey / d, ez / d, d - 0.15, F_SIGHT)) wt *= 0.06;
      const c = this.col[i];
      r += c[0] * wt; g += c[1] * wt; b += c[2] * wt;
      const lw = wt / d; dx += ex * lw; dy += ey * lw; dz += ez * lw;
    }
    for (let k = 0; k < this.dyn.length; k++) {
      const l = this.dyn[k]; if (l === skip) continue;
      const ex = l.x - x, ey = l.y - y, ez = l.z - z, d2 = ex * ex + ey * ey + ez * ez;
      if (d2 >= l.r * l.r) continue;
      const d = Math.sqrt(d2) + 1e-4;
      let wt = l.p * LevelBake.falloff(d, l.r) * 9;
      if (wt < 0.003) continue;
      if (d > 0.4 && w.raycast(x, y, z, ex / d, ey / d, ez / d, d - 0.2, F_SIGHT)) continue;
      r += l.c[0] * wt; g += l.c[1] * wt; b += l.c[2] * wt;
      const lw = wt / d; dx += ex * lw; dy += ey * lw; dz += ez * lw;
    }
    const sun = this.sunAt(x, y, z);
    if (sun > 0) { const s = sun * 1.6; r += 1.0 * s; g += 0.86 * s; b += 0.66 * s; dx -= EYE.dir.x * s; dy -= EYE.dir.y * s; dz -= EYE.dir.z * s; }
    out.r = r; out.g = g; out.b = b; out.dx = dx; out.dy = dy; out.dz = dz; out.sun = sun;
    out.lum = 0.3 * r + 0.6 * g + 0.1 * b;
    return out;
  }
}
