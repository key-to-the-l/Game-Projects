// 关卡网格化 + 灯光烘焙（不依赖渲染库，Node 里也能跑，用来测速和验证）
// 思路：把每个盒子的每个面切成约 1m 的小格，逐顶点对 229 盏灯做带遮挡的光照积分。
// 每盏灯保留一份“我照到了哪些顶点、各占多少”的清单，所以灯闸 / 噬灯 / 打灭灯泡都能即时增量更新。
import { F_SIGHT } from '../world/levelkit.js';

const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hexLin = (hex) => [s2l(((hex >> 16) & 255) / 255), s2l(((hex >> 8) & 255) / 255), s2l((hex & 255) / 255)];

// 六个面：法线轴、u 轴、v 轴（局部坐标）
const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];

export class LevelBake {
  constructor(L, world, matScale, opts = {}) {
    this.L = L; this.world = world;
    this.cell = opts.cell || 1.0;
    this.matScale = matScale;
    const P = [], Nn = [], UV = [], COL = [], SP = [];
    const groups = new Map(); // mat -> index array
    const cand = [];
    const inside = (x, y, z, self) => {
      const list = world.gather(x, z, x, z, cand);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s === self || s.off || s.door || !(s.f & F_SIGHT)) continue;
        if (y <= s.bot + 0.001 || y >= s.top - 0.001) continue;
        const dx = x - s.x, dz = z - s.z;
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
        if (Math.abs(lx) < s.hx - 0.001 && Math.abs(lz) < s.hz - 0.001) return true;
      }
      return false;
    };
    this.inside = inside;
    const dead = []; // 顶点是否埋在别的实体里
    const grp = (m) => { let g = groups.get(m); if (!g) { g = []; groups.set(m, g); } return g; };
    const doorVerts = {}; // 门：记录顶点区间，方便动画
    let nv = 0;
    const cell = this.cell;

    for (const s of L.solids) {
      if (!s.vis || s.mat === 'glass' || s.door) continue;
      const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      const h = [s.hx, s.hy, s.hz];
      let tint = s.tint !== undefined ? hexLin(s.tint) : [1, 1, 1];
      if (s.mat === 'books') tint = tint.map((t) => 0.45 + 0.55 * Math.sqrt(t));
      const sc = 1 / (matScale[s.mat] || 2);
      const idx = grp(s.mat);
      const v0 = nv;
      for (let fi = 0; fi < 6; fi++) {
        const F = FACES[fi];
        if (fi === 2 && s.tag === 'ceil') continue;            // 天花板顶面永远看不到
        if (fi === 3 && s.bot <= -6.9) continue;              // 基岩底面
        if (s.tag === 'uwall' && fi === 2) continue;           // 根渠墙顶埋在楼板里
        const na = F.n[0] ? 0 : F.n[1] ? 1 : 2, ua = F.u[0] ? 0 : F.u[1] ? 1 : 2, va = F.v[0] ? 0 : F.v[1] ? 1 : 2;
        const lu = h[ua] * 2, lv = h[va] * 2;
        if (lu < 0.02 || lv < 0.02) continue;
        const small = lu * lv < 0.5;
        const nu = small ? 1 : Math.max(1, Math.min(200, Math.ceil(lu / cell))), nvv = small ? 1 : Math.max(1, Math.min(200, Math.ceil(lv / cell)));
        // 世界空间法线
        let nx = F.n[0] * c + F.n[2] * sn, ny = F.n[1], nz = -F.n[0] * sn + F.n[2] * c;
        // 斜构件（楼梯扶手、斜梁）：盒子沿 x / z 方向按坡度“剪切”，顶面 / 底面的法线跟着倾斜
        const shx = s.shx || 0, shz = s.shz || 0;
        if ((shx || shz) && F.n[1]) { const il = 1 / Math.hypot(shx, 1, shz); nx = -shx * F.n[1] * il; ny = F.n[1] * il; nz = -shz * F.n[1] * il; }
        const base = nv;
        const flags = new Uint8Array((nu + 1) * (nvv + 1));
        for (let j = 0; j <= nvv; j++) for (let i = 0; i <= nu; i++) {
          const l = [0, 0, 0];
          l[na] = (F.n[na]) * h[na];
          l[ua] = (F.u[ua]) * (-h[ua] + (lu * i) / nu);
          l[va] = (F.v[va]) * (-h[va] + (lv * j) / nvv);
          const wx = s.x + l[0] * c + l[2] * sn, wy = s.y + l[1] + shx * l[0] + shz * l[2], wz = s.z - l[0] * sn + l[2] * c;
          P.push(wx, wy, wz); Nn.push(nx, ny, nz); COL.push(tint[0], tint[1], tint[2]);
          // 贴图坐标：轴对齐的盒子用世界坐标（相邻盒子纹理连续），旋转的用局部坐标
          let tu, tv;
          if (s.yaw === 0) {
            if (na === 1) { tu = wx; tv = wz; } else if (na === 0) { tu = wz; tv = wy; } else { tu = wx; tv = wy; }
          } else { tu = l[ua] + s.x * 0.37; tv = (va === 1 ? wy : l[va] + s.z * 0.37); }
          UV.push(tu * sc, tv * sc);
          // 采样点稍微往面内缩一点，避免刚好落在相邻盒子的表面上
          const iu = i === 0 ? 0.04 : i === nu ? -0.04 : 0, jv = j === 0 ? 0.04 : j === nvv ? -0.04 : 0;
          const m = [l[0], l[1], l[2]];
          m[ua] += F.u[ua] * iu; m[va] += F.v[va] * jv;
          const sx = s.x + m[0] * c + m[2] * sn + nx * 0.05, sy = s.y + m[1] + shx * m[0] + shz * m[2] + ny * 0.05, sz = s.z - m[0] * sn + m[2] * c + nz * 0.05;
          const d = s.door ? 0 : inside(sx, sy, sz, s) ? 1 : 0;
          SP.push(sx, sy, sz);
          dead.push(d); flags[j * (nu + 1) + i] = d;
          nv++;
        }
        for (let j = 0; j < nvv; j++) for (let i = 0; i < nu; i++) {
          const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
          if (flags[a] && flags[b] && flags[d] && flags[e]) continue;
          idx.push(base + a, base + b, base + e, base + a, base + e, base + d);
        }
      }
      if (s.door) doorVerts[s.door] = [v0, nv];
    }
    // 圆柱（管道、储罐、油桶…）
    let idx = null;
    const tri = (a, b, c) => { // 按法线自动纠正绕序
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
      const d = (uy * vz - uz * vy) * Nn[a * 3] + (uz * vx - ux * vz) * Nn[a * 3 + 1] + (ux * vy - uy * vx) * Nn[a * 3 + 2];
      if (d >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (const cy of L.cyls) {
      idx = grp(cy.mat);
      const tint = cy.tint !== undefined ? hexLin(cy.tint) : [1, 1, 1];
      const sc = 1 / (matScale[cy.mat] || 2);
      const seg = cy.seg, rings = Math.max(1, Math.min(40, Math.ceil(cy.h / 1.5)));
      const map = (a, r, t) => { // a: 角度, r: 半径, t: 轴向 -h/2..h/2
        const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
        if (cy.axis === 'y') return [cy.x + ca, cy.y + t, cy.z + sa];
        if (cy.axis === 'x') return [cy.x + t, cy.y + ca, cy.z + sa];
        return [cy.x + ca, cy.y + sa, cy.z + t];
      };
      const dir = (a, t) => { const p = map(a, 1, 0), q = map(a, 0, 0); return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; };
      const base = nv;
      for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, t = -cy.h / 2 + (cy.h * j) / rings;
        const r = cy.r + (cy.r2 - cy.r) * (j / rings);
        const p = map(a, r, t), n = dir(a);
        P.push(p[0], p[1], p[2]); Nn.push(n[0], n[1], n[2]); COL.push(tint[0], tint[1], tint[2]);
        SP.push(p[0] + n[0] * 0.06, p[1] + n[1] * 0.06, p[2] + n[2] * 0.06);
        UV.push((i / seg) * Math.max(1, Math.round(cy.r * 6.28 * sc)), t * sc);
        dead.push(0); nv++;
      }
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
        const a = base + j * (seg + 1) + i, b = a + 1, d = a + seg + 1, e = d + 1;
        tri(a, b, e); tri(a, e, d);
      }
      // 端盖
      for (const end of [-1, 1]) {
        const r = end < 0 ? cy.r : cy.r2;
        if (r < 0.15) continue;
        const t = (end * cy.h) / 2, cb = nv;
        const cn = cy.axis === 'y' ? [0, end, 0] : cy.axis === 'x' ? [end, 0, 0] : [0, 0, end];
        const pc = map(0, 0, t);
        P.push(pc[0], pc[1], pc[2]); Nn.push(cn[0], cn[1], cn[2]); COL.push(tint[0], tint[1], tint[2]); UV.push(0.5, 0.5); dead.push(0); nv++;
        SP.push(pc[0] + cn[0] * 0.06, pc[1] + cn[1] * 0.06, pc[2] + cn[2] * 0.06);
        for (let i = 0; i <= seg; i++) {
          const a = (i / seg) * Math.PI * 2, p = map(a, r, t);
          P.push(p[0], p[1], p[2]); Nn.push(cn[0], cn[1], cn[2]); COL.push(tint[0], tint[1], tint[2]); UV.push(0.5 + Math.cos(a) * r * sc, 0.5 + Math.sin(a) * r * sc); dead.push(0); nv++;
          SP.push(p[0] * 0.96 + pc[0] * 0.04 + cn[0] * 0.06, p[1] * 0.96 + pc[1] * 0.04 + cn[1] * 0.06, p[2] * 0.96 + pc[2] * 0.04 + cn[2] * 0.06);
        }
        for (let i = 0; i < seg; i++) {
          tri(cb, cb + 1 + i, cb + 2 + i);
        }
      }
    }
    this.n = nv;
    this.pos = Float32Array.from(P); this.nrm = Float32Array.from(Nn); this.uv = Float32Array.from(UV); this.col = Float32Array.from(COL);
    this.dead = Uint8Array.from(dead);
    this.sp = Float32Array.from(SP);          // 每个顶点的采样点（已经往面内、往法线方向各缩了一点）
    this.ao = new Float32Array(nv).fill(1);   // 角落遮蔽：墙根、夹角、箱子底下会自然压暗，补光才不会“一片平”
    this.groups = groups; this.doorVerts = doorVerts;
    this.light = new Float32Array(nv * 4); // rgb = 灯光, a = 天光反弹
    this.ldir = new Float32Array(nv * 3);  // 主光方向（按亮度加权求和）
    // 灯的空间哈希
    this.lamps = L.lamps;
    this.lampCol = L.lamps.map((l) => hexLin(l.vcolor || l.color));   // vcolor：只改“看上去的颜色”，不动玩法用的亮度
    this.entries = L.lamps.map(() => null);
    this.level = new Float32Array(L.lamps.length); // 当前已经写进缓冲的亮度（0..1）
    const HC = 8, HN = 22, hash = new Array(HN * HN);
    for (let i = 0; i < HN * HN; i++) hash[i] = [];
    const hc = (v) => { const i = Math.floor((v + 88) / HC); return i < 0 ? 0 : i >= HN ? HN - 1 : i; };
    L.lamps.forEach((l, li) => {
      for (let iz = hc(l.z - l.r); iz <= hc(l.z + l.r); iz++) for (let ix = hc(l.x - l.r); ix <= hc(l.x + l.r); ix++) hash[iz * HN + ix].push(li);
    });
    this.hash = hash; this.hc = hc; this.HN = HN;
    this.dirty = false;
  }

  // 一盏灯对一个点的贡献（不含遮挡）
  static falloff(d, r) {
    const q = d / r;
    if (q >= 1) return 0;
    const w = 1 - q * q;
    return (w * w) / (1 + (d * d) / (r * 0.9));
  }

  // 分块烘焙：返回 0..1 的进度；done 时为 1
  *bakeSteps(chunk = 12000) {
    const { pos, nrm, dead, lamps, world, hash, hc, HN } = this;
    const n = this.n;
    const tmpI = lamps.map(() => []), tmpW = lamps.map(() => []);
    let rays = 0;
    for (let v = 0; v < n; v++) {
      if (!dead[v]) {
        const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
        const px = pos[v * 3] + nx * 0.07, py = pos[v * 3 + 1] + ny * 0.07, pz = pos[v * 3 + 2] + nz * 0.07;
        const list = hash[hc(pz) * HN + hc(px)];
        for (let k = 0; k < list.length; k++) {
          const li = list[k], l = lamps[li];
          const dx = l.x - px, dy = l.y - py, dz = l.z - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= l.r * l.r) continue;
          const d = Math.sqrt(d2) + 1e-5;
          const ndl = (nx * dx + ny * dy + nz * dz) / d;
          if (ndl <= -0.25) continue;
          let w = l.p * LevelBake.falloff(d, l.r) * 9.0;
          const lam = Math.max(0, ndl) * 0.82 + 0.18 * (ndl * 0.5 + 0.5);
          if (w * lam < 0.004) continue;
          rays++;
          const hit = d > 0.12 && world.raycast(px, py, pz, dx / d, dy / d, dz / d, d - 0.1, F_SIGHT);
          // 被挡住的灯不是全黑：留一部分当作“墙面反弹回来的漫射”，方向性也弱得多
          if (hit) { w *= 0.17 * (1 - d / l.r); const lam2 = 0.45 + 0.55 * lam; if (w * lam2 < 0.004) continue; tmpI[li].push(v); tmpW[li].push(w * lam2); continue; }
          tmpI[li].push(v); tmpW[li].push(w * lam);
        }
      }
      if (v % chunk === chunk - 1) yield (v / n) * 0.6;
    }
    this.rays = rays;
    for (let li = 0; li < lamps.length; li++) this.entries[li] = { i: Uint32Array.from(tmpI[li]), w: Float32Array.from(tmpW[li]) };
    yield 0.6;
    // —— 角落遮蔽：每个顶点朝半球打 8 根短射线 ——
    const sp = this.sp, ao = this.ao, R = 2.4;
    const E1 = 0.5, C1 = Math.cos(E1), S1 = Math.sin(E1), E2 = 1.05, C2 = Math.cos(E2), S2 = Math.sin(E2);
    for (let v = 0; v < n; v++) {
      if (dead[v]) { ao[v] = 0.42; continue; }
      const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
      // 切线基
      let tx, ty, tz; if (Math.abs(ny) > 0.9) { tx = 1; ty = 0; tz = 0; } else { const il = 1 / Math.hypot(nx, nz); tx = -nz * il; ty = 0; tz = nx * il; }
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const px = sp[v * 3], py = sp[v * 3 + 1], pz = sp[v * 3 + 2];
      let occ = 0, wsum = 0;
      for (let k = 0; k < 8; k++) {
        const low = k < 4, a = (k * Math.PI) / 2 + (low ? 0.3 : 1.085), ce = low ? C1 : C2, se = low ? S1 : S2, wt = low ? 1 : 1.25;
        const ca = Math.cos(a) * ce, sa = Math.sin(a) * ce;
        const dx = tx * ca + bx * sa + nx * se, dy = ty * ca + by * sa + ny * se, dz = tz * ca + bz * sa + nz * se;
        const h = world.raycast(px, py, pz, dx, dy, dz, R, F_SIGHT);
        wsum += wt; if (h) { const q = 1 - h.t / R; occ += wt * q * (2 - q); }
      }
      ao[v] = Math.max(0.3, 1 - 0.8 * (occ / wsum));
      if (v % chunk === chunk - 1) yield 0.6 + 0.4 * (v / n);
    }
    yield 1;
  }

  // 把某盏灯的亮度改成 lvl（0..1），增量更新缓冲
  setLamp(li, lvl) {
    const cur = this.level[li], d = lvl - cur;
    if (Math.abs(d) < 1e-4) return;
    this.level[li] = lvl;
    const e = this.entries[li]; if (!e) return;
    const l = this.lamps[li], c = this.lampCol[li], light = this.light, ldir = this.ldir, pos = this.pos;
    const I = e.i, Wt = e.w;
    if (l.sky) { for (let k = 0; k < I.length; k++) light[I[k] * 4 + 3] += Wt[k] * d; this.dirty = true; return; }
    const lum = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2] + 0.05;
    for (let k = 0; k < I.length; k++) {
      const v = I[k], w = Wt[k] * d, o = v * 4, p = v * 3;
      light[o] += c[0] * w; light[o + 1] += c[1] * w; light[o + 2] += c[2] * w;
      const dx = l.x - pos[p], dy = l.y - pos[p + 1], dz = l.z - pos[p + 2];
      const il = (w * lum) / (Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4);
      ldir[p] += dx * il; ldir[p + 1] += dy * il; ldir[p + 2] += dz * il;
    }
    this.dirty = true;
  }
}
