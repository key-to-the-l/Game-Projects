// 碰撞世界：旋转盒子 + XZ 均匀网格。角色移动、落地、攀爬探测、射线检测都在这里。
import { F_MOVE, F_SHOT, F_SIGHT } from './levelkit.js';

const CELL = 4, HALF = 88, N = (HALF * 2) / CELL;
export const STEP_H = 0.55;
// 腾空时也忽略一级台阶的高度：否则在楼梯上起跳的一瞬间，脚边那级台阶会突然“变成墙”，把人横着顶出去一截
const AIR_LIFT = 0.3;

export class World {
  constructor(L) {
    this.L = L;
    this.solids = L.solids;
    this.cells = new Array(N * N);
    for (let i = 0; i < N * N; i++) this.cells[i] = [];
    this.stamp = new Int32Array(this.solids.length);
    this.sid = 0;
    for (const s of this.solids) {
      s.c = Math.cos(s.yaw); s.s = Math.sin(s.yaw);
      s.ex = Math.abs(s.hx * s.c) + Math.abs(s.hz * s.s);
      s.ez = Math.abs(s.hx * s.s) + Math.abs(s.hz * s.c);
      s.top = s.y + s.hy; s.bot = s.y - s.hy;
      s.off = false;
      if (!s.f) continue;
      const x0 = this.ci(s.x - s.ex), x1 = this.ci(s.x + s.ex), z0 = this.ci(s.z - s.ez), z1 = this.ci(s.z + s.ez);
      for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) this.cells[iz * N + ix].push(s);
    }
    this._hit = { t: 0, solid: null, nx: 0, ny: 0, nz: 0 };
    this._cand = [];
  }
  ci(v) { const i = Math.floor((v + HALF) / CELL); return i < 0 ? 0 : i >= N ? N - 1 : i; }

  // 收集与 XZ 范围相交的盒子（去重）
  gather(x0, z0, x1, z1, out) {
    out.length = 0;
    const a = this.ci(x0), b = this.ci(x1), c = this.ci(z0), d = this.ci(z1);
    if (a === b && c === d) { const cell = this.cells[c * N + a]; for (let i = 0; i < cell.length; i++) out.push(cell[i]); return out; }
    const id = ++this.sid, st = this.stamp;
    for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) {
      const cell = this.cells[iz * N + ix];
      for (let i = 0; i < cell.length; i++) { const s = cell[i]; if (st[s.id] !== id) { st[s.id] = id; out.push(s); } }
    }
    return out;
  }

  // 圆 vs 盒子（XZ 平面）是否重叠
  static overlap(s, x, z, r) {
    const dx = x - s.x, dz = z - s.z;
    if (Math.abs(dx) > s.ex + r || Math.abs(dz) > s.ez + r) return false;
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
    const qx = lx < -s.hx ? -s.hx : lx > s.hx ? s.hx : lx, qz = lz < -s.hz ? -s.hz : lz > s.hz ? s.hz : lz;
    const ex = lx - qx, ez = lz - qz;
    return ex * ex + ez * ez < r * r;
  }

  // 脚下最高的可站立面（不高于 yMax）
  groundAt(x, z, yMax, r = 0.25) {
    const cand = this.gather(x - r, z - r, x + r, z + r, this._cand);
    let best = -100;
    for (let i = 0; i < cand.length; i++) {
      const s = cand[i];
      if (!(s.f & F_MOVE) || s.off || s.top > yMax || s.top <= best) continue;
      if (World.overlap(s, x, z, r)) best = s.top;
    }
    return best;
  }

  // 身体（圆柱）是否被挡住
  blocked(x, y, z, r, h, lift = STEP_H) {
    const cand = this.gather(x - r, z - r, x + r, z + r, this._cand);
    const lo = y + lift, hi = y + h;
    for (let i = 0; i < cand.length; i++) {
      const s = cand[i];
      if (!(s.f & F_MOVE) || s.off || s.top <= lo || s.bot >= hi) continue;
      if (World.overlap(s, x, z, r)) return true;
    }
    return false;
  }

  // 头顶净空：返回 y 以上最近的底面高度
  ceilAt(x, z, y, r = 0.25) {
    const cand = this.gather(x - r, z - r, x + r, z + r, this._cand);
    let best = 1e9;
    for (let i = 0; i < cand.length; i++) {
      const s = cand[i];
      if (!(s.f & F_MOVE) || s.off || s.bot < y || s.bot >= best) continue;
      if (World.overlap(s, x, z, r)) best = s.bot;
    }
    return best;
  }

  // 把圆柱从墙里推出来（只改 XZ）。返回是否发生过碰撞
  pushOut(b, lift) {
    const r = b.r, lo = b.y + lift, hi = b.y + b.h;
    let hit = false;
    for (let it = 0; it < 3; it++) {
      const cand = this.gather(b.x - r, b.z - r, b.x + r, b.z + r, this._cand);
      let any = false;
      for (let i = 0; i < cand.length; i++) {
        const s = cand[i];
        if (!(s.f & F_MOVE) || s.off || s.top <= lo || s.bot >= hi) continue;
        const dx = b.x - s.x, dz = b.z - s.z;
        if (Math.abs(dx) > s.ex + r || Math.abs(dz) > s.ez + r) continue;
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
        const qx = lx < -s.hx ? -s.hx : lx > s.hx ? s.hx : lx, qz = lz < -s.hz ? -s.hz : lz > s.hz ? s.hz : lz;
        let ex = lx - qx, ez = lz - qz;
        const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        let px, pz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; px = ex * k; pz = ez * k; }
        else {
          const penX = s.hx - Math.abs(lx) + r, penZ = s.hz - Math.abs(lz) + r;
          if (penX < penZ) { px = lx < 0 ? -penX : penX; pz = 0; } else { px = 0; pz = lz < 0 ? -penZ : penZ; }
        }
        // 局部 → 世界
        const wx = px * s.c + pz * s.s, wz = -px * s.s + pz * s.c;
        b.x += wx; b.z += wz;
        // 去掉撞墙方向的速度分量
        const l = Math.hypot(wx, wz);
        if (l > 1e-6 && b.vx !== undefined) { const nx = wx / l, nz = wz / l, vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= vn * nx; b.vz -= vn * nz; } }
        any = true; hit = true;
      }
      if (!any) break;
    }
    return hit;
  }

  // 角色移动。b: {x,y,z,vx,vy,vz,r,h,grounded}
  move(b, dt, gravity = 17) {
    const lift = b.grounded ? STEP_H : AIR_LIFT;
    const dist = Math.hypot(b.vx, b.vz) * dt;
    const steps = Math.max(1, Math.ceil(dist / 0.18));
    const sx = (b.vx * dt) / steps, sz = (b.vz * dt) / steps;
    b.hitWall = false;
    for (let i = 0; i < steps; i++) {
      b.x += sx; b.z += sz;
      if (this.pushOut(b, lift)) b.hitWall = true;
    }
    const wasGrounded = b.grounded;
    b.landed = 0;
    if (!b.grounded) b.vy -= gravity * dt;
    else b.vy = Math.min(b.vy, 0);
    let ny = b.y + b.vy * dt;
    if (b.vy > 0) {
      const c = this.ceilAt(b.x, b.z, b.y + b.h - 0.2, b.r * 0.8);
      if (ny + b.h > c) { ny = c - b.h; b.vy = 0; }
      b.y = ny; b.grounded = false;
      return;
    }
    const g = this.groundAt(b.x, b.z, b.y + (wasGrounded ? STEP_H : AIR_LIFT) + 0.001, b.r * 0.72);
    if (wasGrounded) {
      if (g >= b.y - 0.42) { b.y = g; b.grounded = true; b.vy = 0; }
      else { b.grounded = false; b.y = ny; }
    } else if (ny <= g) {
      b.landed = -b.vy; b.y = g; b.vy = 0; b.grounded = true;
    } else b.y = ny;
    if (b.y < -40) { b.y = 2; b.x = 0; b.z = 14; b.vy = 0; }
  }

  // 攀爬探测：前方是否有可以翻上去的台沿
  findLedge(b, fx, fz, reach = 2.55) {
    for (const d of [b.r + 0.3, b.r + 0.6]) {
      const px = b.x + fx * d, pz = b.z + fz * d;
      const top = this.groundAt(px, pz, b.y + reach, 0.2);
      if (top < b.y + 0.6) continue;
      if (this.blocked(px, top, pz, b.r * 0.9, 1.0, 0.08)) continue;
      if (this.ceilAt(b.x, b.z, b.y + b.h - 0.2, b.r * 0.8) < top + 1.0) continue;
      return { x: px, y: top, z: pz };
    }
    return null;
  }

  // 射线：mask 为 F_SHOT 或 F_SIGHT。返回 this._hit 或 null
  raycast(ox, oy, oz, dx, dy, dz, maxT, mask) {
    const st = this.stamp, id = ++this.sid;
    let best = maxT, bs = null, bax = 0, bsg = 0;
    let cx = Math.floor((ox + HALF) / CELL), cz = Math.floor((oz + HALF) / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(CELL / dx) : 1e30, tdz = dz !== 0 ? Math.abs(CELL / dz) : 1e30;
    let tmx = dx !== 0 ? (((cx + (dx > 0 ? 1 : 0)) * CELL - HALF) - ox) / dx : 1e30;
    let tmz = dz !== 0 ? (((cz + (dz > 0 ? 1 : 0)) * CELL - HALF) - oz) / dz : 1e30;
    let tEnter = 0;
    for (let guard = 0; guard < 128; guard++) {
      if (cx >= 0 && cx < N && cz >= 0 && cz < N) {
        const cell = this.cells[cz * N + cx];
        for (let i = 0; i < cell.length; i++) {
          const s = cell[i];
          if (st[s.id] === id) continue;
          st[s.id] = id;
          if (!(s.f & mask) || s.off) continue;
          const rx = ox - s.x, ry = oy - s.y, rz = oz - s.z;
          const lox = rx * s.c - rz * s.s, loz = rx * s.s + rz * s.c;
          const ldx = dx * s.c - dz * s.s, ldz = dx * s.s + dz * s.c;
          let t0 = 0, t1 = best, ax = -1, sg = 0;
          // X
          if (Math.abs(ldx) < 1e-9) { if (lox < -s.hx || lox > s.hx) continue; }
          else { const inv = 1 / ldx; let a = (-s.hx - lox) * inv, b2 = (s.hx - lox) * inv, g = -1; if (a > b2) { const t = a; a = b2; b2 = t; g = 1; } if (a > t0) { t0 = a; ax = 0; sg = g; } if (b2 < t1) t1 = b2; if (t0 > t1) continue; }
          // Y
          if (Math.abs(dy) < 1e-9) { if (ry < -s.hy || ry > s.hy) continue; }
          else { const inv = 1 / dy; let a = (-s.hy - ry) * inv, b2 = (s.hy - ry) * inv, g = -1; if (a > b2) { const t = a; a = b2; b2 = t; g = 1; } if (a > t0) { t0 = a; ax = 1; sg = g; } if (b2 < t1) t1 = b2; if (t0 > t1) continue; }
          // Z
          if (Math.abs(ldz) < 1e-9) { if (loz < -s.hz || loz > s.hz) continue; }
          else { const inv = 1 / ldz; let a = (-s.hz - loz) * inv, b2 = (s.hz - loz) * inv, g = -1; if (a > b2) { const t = a; a = b2; b2 = t; g = 1; } if (a > t0) { t0 = a; ax = 2; sg = g; } if (b2 < t1) t1 = b2; if (t0 > t1) continue; }
          if (ax < 0) continue; // 起点在盒子内部：忽略
          if (t0 < best) { best = t0; bs = s; bax = ax; bsg = sg; }
        }
      }
      const tNext = Math.min(tmx, tmz);
      if (tNext > best || tNext > maxT) break;
      if (tmx < tmz) { cx += stepX; tmx += tdx; } else { cz += stepZ; tmz += tdz; }
      tEnter = tNext;
    }
    if (!bs) return null;
    const h = this._hit;
    h.t = best; h.solid = bs;
    if (bax === 1) { h.nx = 0; h.ny = bsg; h.nz = 0; }
    else if (bax === 0) { h.nx = bsg * bs.c; h.ny = 0; h.nz = -bsg * bs.s; }
    else { h.nx = bsg * bs.s; h.ny = 0; h.nz = bsg * bs.c; }
    return h;
  }

  // 两点之间是否通视 / 可射击
  los(ax, ay, az, bx, by, bz, mask = F_SIGHT) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return true;
    return !this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05, mask);
  }
}
