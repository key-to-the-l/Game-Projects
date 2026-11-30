// 关卡搭建工具：所有几何都是“盒子”（可绕 Y 轴旋转），便于碰撞、寻路、渲染三方共用同一份数据
import { RNG } from '../core/util.js';

export const F_MOVE = 1, F_SHOT = 2, F_SIGHT = 4, F_ALL = 7;
export const Y_UNDER = -6, Y_SLAB = -1.6, Y_MEZ = 5;
export const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

export function subRect(rects, h) {
  const out = [];
  for (const r of rects) {
    if (h.x0 >= r.x1 || h.x1 <= r.x0 || h.z0 >= r.z1 || h.z1 <= r.z0) { out.push(r); continue; }
    if (h.x0 > r.x0) out.push({ x0: r.x0, z0: r.z0, x1: h.x0, z1: r.z1 });
    if (h.x1 < r.x1) out.push({ x0: h.x1, z0: r.z0, x1: r.x1, z1: r.z1 });
    const a = Math.max(r.x0, h.x0), b = Math.min(r.x1, h.x1);
    if (h.z0 > r.z0) out.push({ x0: a, z0: r.z0, x1: b, z1: h.z0 });
    if (h.z1 < r.z1) out.push({ x0: a, z0: h.z1, x1: b, z1: r.z1 });
  }
  return out;
}

export function makeKit() {
  const L = {
    solids: [], cyls: [], lamps: [], embers: [], spawns: [], extracts: [], breakers: [], doors: [],
    nests: [], docks: [], ammo: [], signs: [], water: [], skylights: [], fans: [], cables: [],
    plants: [], steam: [], pois: [], trenches: [], heals: [],
  };
  const rng = new RNG(20261118);
  const K = { L, rng };

  // 轴对齐盒子：给出最小/最大角
  K.B = (x0, y0, z0, x1, y1, z1, mat, o = {}) => {
    const s = {
      x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2,
      hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2,
      yaw: 0, mat, f: o.f === undefined ? F_ALL : o.f, vis: o.vis !== false, tint: o.tint,
      shadow: o.shadow !== false, tag: o.tag, door: o.door, uvs: o.uvs,
    };
    L.solids.push(s);
    return s;
  };
  // 旋转盒子：中心 + 尺寸 + 偏航
  K.OB = (cx, y0, cz, sx, sy, sz, yaw, mat, o = {}) => {
    const s = {
      x: cx, y: y0 + sy / 2, z: cz, hx: sx / 2, hy: sy / 2, hz: sz / 2,
      yaw, mat, f: o.f === undefined ? F_ALL : o.f, vis: o.vis !== false, tint: o.tint,
      shadow: o.shadow !== false, tag: o.tag,
    };
    L.solids.push(s);
    return s;
  };
  // 纯装饰（无碰撞）
  K.D = (x0, y0, z0, x1, y1, z1, mat, o = {}) => K.B(x0, y0, z0, x1, y1, z1, mat, Object.assign({ f: 0 }, o));

  K.cyl = (x, y0, z, r, h, mat, o = {}) => {
    L.cyls.push({ x, y: y0 + h / 2, z, r, r2: o.r2 === undefined ? r : o.r2, h, axis: o.axis || 'y', mat, tint: o.tint, seg: o.seg || 16, shadow: o.shadow !== false });
  };
  // 轴向管道：两端点必须只在一个轴上不同
  K.pipe = (x0, y0, z0, x1, y1, z1, r, mat = 'steel', tint) => {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), dz = Math.abs(z1 - z0);
    const axis = dx > dy && dx > dz ? 'x' : dz > dy ? 'z' : 'y';
    const h = Math.max(dx, dy, dz);
    L.cyls.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r, r2: r, h, axis, mat, tint, seg: 10, shadow: r > 0.2 });
  };

  // 门窗套：门套比洞口略微收进 4cm（盖住墙体断面，不与墙面共面）；窗洞另加一条窗台
  const frame = (axis, c, a, b, lo, hi, t, sill) => {
    const w = 0.14, e = t / 2 + 0.07, p = 0.04;
    const put = (u0, u1, y0, y1, ee = e) => { if (axis === 'x') K.D(u0, y0, c - ee, u1, y1, c + ee, 'trim'); else K.D(c - ee, y0, u0, c + ee, y1, u1, 'trim'); };
    put(a - w, a + p, lo, hi + w); put(b - p, b + w, lo, hi + w);
    put(a + p, b - p, hi - p, hi + w);
    if (sill) put(a - w, b + w, lo - 0.1, lo + p, e + 0.05);
  };

  // 沿 X 方向的墙（z 固定），ops: [{a,b,holes:[[lo,hi],...],glass,frame}]
  const wall = (axis) => (c, p0, p1, y0, y1, t, mat, ops = [], o = {}) => {
    const put = (a, b, lo, hi, m, oo) => {
      if (b - a < 0.01 || hi - lo < 0.01) return;
      if (axis === 'x') K.B(a, lo, c - t / 2, b, hi, c + t / 2, m, oo);
      else K.B(c - t / 2, lo, a, c + t / 2, hi, b, m, oo);
    };
    ops = ops.slice().sort((p, q) => p.a - q.a);
    let cur = p0;
    for (const op of ops) {
      put(cur, op.a, y0, y1, mat, o);
      const holes = (op.holes || [[y0, y0 + 3]]).slice().sort((p, q) => p[0] - q[0]);
      let cy = y0;
      for (const [lo, hi] of holes) {
        put(op.a, op.b, cy, lo, mat, o);
        if (op.glass) {
          if (axis === 'x') K.B(op.a, lo, c - 0.04, op.b, hi, c + 0.04, 'glass', { f: F_MOVE | F_SHOT, shadow: false });
          else K.B(c - 0.04, lo, op.a, c + 0.04, hi, op.b, 'glass', { f: F_MOVE | F_SHOT, shadow: false });
        }
        if (op.frame !== false) frame(axis, c, op.a, op.b, lo, hi, t, lo > cy + 0.05);
        cy = hi;
      }
      put(op.a, op.b, cy, y1, mat, o);
      cur = op.b;
    }
    put(cur, p1, y0, y1, mat, o);
  };
  K.wallX = wall('x');
  K.wallZ = wall('z');
  K.door = (a, b, h = 3) => ({ a, b, holes: [[0, h]] });
  K.doorAt = (a, b, y, h = 2.6) => ({ a, b, holes: [[y, y + h]] });
  K.win = (a, b, y = 0, glass = false) => ({ a, b, holes: [[y + 1.15, y + 2.35]], glass });

  // 带洞楼板
  K.slab = (x0, z0, x1, z1, yTop, th, mat, holes = [], o = {}) => {
    let rects = [{ x0, z0, x1, z1 }];
    for (const h of holes) rects = subRect(rects, h);
    for (const r of rects) K.B(r.x0, yTop - th, r.z0, r.x1, yTop, r.z1, mat, o);
  };

  // 栏杆：只挡人，不挡子弹与视线
  // 栏杆的样子：立柱 + 扶手 + 腰杆 + 踢脚板（碰撞仍是一整片看不见的薄板）
  const railVis = (axis, c, a, b, y, h = 1.05) => {
    const len = b - a, box = (u0, u1, y0, y1, t) => { if (axis === 'x') K.D(u0, y0, c - t / 2, u1, y1, c + t / 2, 'rail', { shadow: false }); else K.D(c - t / 2, y0, u0, c + t / 2, y1, u1, 'rail', { shadow: false }); };
    if (len < 0.3) box(a, b, y, y + h - 0.05, 0.06);
    else { const n = Math.max(1, Math.round(len / 1.6)); for (let i = 0; i <= n; i++) { const u = Math.min(b - 0.06, Math.max(a, a + (len * i) / n - 0.03)); box(u, u + 0.06, y, y + h - 0.05, 0.06); } }
    box(a, b, y + h - 0.06, y + h, 0.09); box(a, b, y + 0.52, y + 0.56, 0.04); box(a, b, y, y + 0.1, 0.03);
  };
  K.railVis = railVis;
  K.railX = (z, x0, x1, y, gaps = []) => {
    gaps = gaps.slice().sort((p, q) => p[0] - q[0]);
    let cur = x0;
    const put = (a, b) => { if (b - a > 0.05) { K.B(a, y, z - 0.04, b, y + 1.05, z + 0.04, 'rail', { f: F_MOVE, shadow: false, vis: false }); railVis('x', z, a, b, y); } };
    for (const g of gaps) { put(cur, g[0]); cur = Math.max(cur, g[1]); }
    put(cur, x1);
  };
  K.railZ = (x, z0, z1, y, gaps = []) => {
    gaps = gaps.slice().sort((p, q) => p[0] - q[0]);
    let cur = z0;
    const put = (a, b) => { if (b - a > 0.05) { K.B(x - 0.04, y, a, x + 0.04, y + 1.05, b, 'rail', { f: F_MOVE, shadow: false, vis: false }); railVis('z', x, a, b, y); } };
    for (const g of gaps) { put(cur, g[0]); cur = Math.max(cur, g[1]); }
    put(cur, z1);
  };

  // 楼梯：(x,z) 为底端边缘中心，dir 为上行方向，返回顶端边缘中心
  K.stairs = (x, z, y0, y1, dir, w, o = {}) => {
    const rise = 0.25, run = 0.5;
    const n = Math.round((y1 - y0) / rise);
    const [dx, dz] = DIRS[dir];
    const px = Math.abs(dz) * w / 2, pz = Math.abs(dx) * w / 2;
    const mat = o.mat || 'plate';
    for (let i = 0; i < n; i++) {
      const top = y0 + rise * (i + 1);
      const ax = x + dx * i * run, az = z + dz * i * run;
      const bx = x + dx * (i + 1) * run, bz = z + dz * (i + 1) * run;
      const x0 = Math.min(ax, bx) - px, x1 = Math.max(ax, bx) + px;
      const z0 = Math.min(az, bz) - pz, z1 = Math.max(az, bz) + pz;
      K.B(x0, o.solid ? y0 : top - rise, z0, x1, top, z1, mat, { tag: 'stair' });
      if (o.rails !== false && i % 2 === 0) {
        // 两侧阶梯式护栏（每两级一段）
        const top2 = Math.min(y1, top + rise);
        const ex = x + dx * Math.min(n, i + 2) * run, ez = z + dz * Math.min(n, i + 2) * run;
        const rx0 = Math.min(ax, ex), rx1 = Math.max(ax, ex), rz0 = Math.min(az, ez), rz1 = Math.max(az, ez);
        const sides = o.rails === 'l' ? [-1] : o.rails === 'r' ? [1] : [-1, 1];
        for (const sgn of sides) {
          if (dx !== 0) K.B(rx0, top2, z + sgn * (w / 2 - 0.04) - 0.04, rx1, top2 + 1.0, z + sgn * (w / 2 - 0.04) + 0.04, 'rail', { f: F_MOVE, shadow: false, vis: false });
          else K.B(x + sgn * (w / 2 - 0.04) - 0.04, top2, rz0, x + sgn * (w / 2 - 0.04) + 0.04, top2 + 1.0, rz1, 'rail', { f: F_MOVE, shadow: false, vis: false });
        }
      }
    }
    // 看得见的部分：顺着坡度的连续扶手 / 腰杆、每两级一根立柱、两侧斜梁（都只是装饰，不参与碰撞）
    if (!o.solid) {
      const len = n * run, mx = x + dx * len / 2, mz = z + dz * len / 2, slope = rise / run;
      const sloped = (off, yc, th, hh, mat) => {
        const s = dx !== 0 ? K.D(mx - len / 2, yc - hh, z + off - th / 2, mx + len / 2, yc + hh, z + off + th / 2, mat, { shadow: false })
          : K.D(x + off - th / 2, yc - hh, mz - len / 2, x + off + th / 2, yc + hh, mz + len / 2, mat, { shadow: false });
        if (dx !== 0) s.shx = slope * dx; else s.shz = slope * dz;
        return s;
      };
      const yMid = y0 + (n * rise) / 2;
      for (const sgn of [-1, 1]) sloped(sgn * (w / 2 + 0.03), yMid, 0.06, 0.21, 'steel');
      if (o.rails !== false) {
        const sides = o.rails === 'l' ? [-1] : o.rails === 'r' ? [1] : [-1, 1];
        for (const sgn of sides) {
          const off = sgn * (w / 2 - 0.04);
          sloped(off, yMid + rise / 2 + 1.0 - 0.03, 0.09, 0.03, 'rail'); sloped(off, yMid + rise / 2 + 0.52, 0.04, 0.02, 'rail');
          for (let i = 0; i < n; i += 2) {
            const top = y0 + rise * (i + 1), cx = x + dx * (i + 0.5) * run, cz = z + dz * (i + 0.5) * run;
            if (dx !== 0) K.D(cx - 0.03, top, z + off - 0.03, cx + 0.03, top + 0.99, z + off + 0.03, 'rail', { shadow: false });
            else K.D(x + off - 0.03, top, cz - 0.03, x + off + 0.03, top + 0.99, cz + 0.03, 'rail', { shadow: false });
          }
        }
      }
    }
    return { x: x + dx * n * run, z: z + dz * n * run };
  };

  // 灯具
  const LAMP = {
    ceil: { color: 0xffd9a0, r: 14, p: 0.85 },
    wall: { color: 0xffc98a, r: 9, p: 0.6 },
    strip: { color: 0xcfe6ff, r: 11, p: 0.7 },
    red: { color: 0xff4028, vcolor: 0xff7a58, r: 8, p: 0.32 },
    lantern: { color: 0xff8a3c, vcolor: 0xffa560, r: 8, p: 0.55 },
    green: { color: 0x8dffb0, r: 7.5, p: 0.5 },
    furnace: { color: 0xff6a1a, vcolor: 0xff9450, r: 18, p: 0.8, always: true },
    bio: { color: 0x48ffd0, r: 6, p: 0.22, always: true },
  };
  K.lamp = (x, y, z, zone, kind = 'ceil', o = {}) => {
    const d = LAMP[kind];
    const l = Object.assign({ x, y, z, zone, kind, color: d.color, vcolor: o.color === undefined ? d.vcolor : undefined, r: d.r, p: d.p, always: !!d.always }, o);
    L.lamps.push(l);
    return l;
  };
  K.lampGrid = (zone, x0, z0, x1, z1, y, nx, nz, kind = 'ceil', o = {}) => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      K.lamp(x0 + (x1 - x0) * (nx === 1 ? 0.5 : i / (nx - 1)), y, z0 + (z1 - z0) * (nz === 1 ? 0.5 : j / (nz - 1)), zone, kind, o);
    }
  };

  // 天窗：在天花板上开洞（由调用方把洞传给 ceiling），这里登记光柱与导光井
  K.skylight = (zone, x0, z0, x1, z1, yCeil, yFloor = 0) => {
    const sk = { zone, x0, z0, x1, z1, y: yCeil, yFloor };
    L.skylights.push(sk);
    const t = 0.6, top = yCeil + 6;
    K.D(x0 - t, yCeil + 1, z0 - t, x1 + t, top, z0, 'concD');
    K.D(x0 - t, yCeil + 1, z1, x1 + t, top, z1 + t, 'concD');
    K.D(x0 - t, yCeil + 1, z0, x0, top, z1, 'concD');
    K.D(x1, yCeil + 1, z0, x1 + t, top, z1, 'concD');
    return { x0, z0, x1, z1 };
  };
  K.ceiling = (x0, z0, x1, z1, y, holes = [], mat = 'concD') => {
    K.slab(x0, z0, x1, z1, y + 1, 1, mat, holes, { tag: 'ceil' });
  };
  // 天花梁（装饰）
  K.beamsX = (x0, x1, zs, y, d = 0.7, w = 0.5) => { for (const z of zs) K.D(x0, y - d, z - w / 2, x1, y, z + w / 2, 'steel', { tag: 'beam' }); };
  K.beamsZ = (z0, z1, xs, y, d = 0.7, w = 0.5) => { for (const x of xs) K.D(x - w / 2, y - d, z0, x + w / 2, y, z1, 'steel', { tag: 'beam' }); };

  // 烬（战利品）
  const EMBER = { pile: 12, vein: 26, cache: 60, crucible: 70, bloom: 42, sun: 42, wick: 130 };
  K.ember = (x, y, z, kind, zone, o = {}) => {
    L.embers.push(Object.assign({ x, y, z, kind, zone, value: EMBER[kind] }, o));
  };
  K.spawn = (x, y, z, yaw, zone) => L.spawns.push({ x, y, z, yaw, zone });
  K.nest = (x, y, z, zone, o = {}) => L.nests.push(Object.assign({ x, y, z, zone }, o));
  K.dock = (x, y, z, zone, o = {}) => L.docks.push(Object.assign({ x, y, z, zone }, o));
  K.ammo = (x, y, z, zone) => L.ammo.push({ x, y, z, zone });
  K.heal = (x, y, z, zone) => L.heals.push({ x, y, z, zone });
  K.sign = (x, y, z, dir, text, o = {}) => L.signs.push(Object.assign({ x, y, z, dir, text, w: 4, h: 1 }, o));
  K.poi = (x, z, name, layer = 1) => L.pois.push({ x, z, name, layer });

  // 掩体小件
  const CRATE_TINTS = [0x8a7a5c, 0x6f7a6a, 0x7a6a58, 0x596a7a, 0x8a6a4a];
  K.crate = (x, z, y = 0, s = 1.2, h = 0, yaw = 0, tint) => {
    h = h || s;
    return K.OB(x, y, z, s, h, s, yaw, 'crate', { tint: tint || rng.pick(CRATE_TINTS) });
  };
  K.crates = (x, z, y = 0, n = 3) => {
    // 一小堆箱子：确定性随机
    const a = rng.range(0, 3.14);
    K.crate(x, z, y, 1.3, 1.3, a);
    if (n > 1) K.crate(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, y, 1.1, 1.1, a + rng.range(-0.4, 0.4));
    if (n > 2) K.crate(x + Math.cos(a) * 0.08, z + Math.sin(a) * 0.08, y + 1.3, 1.0, 1.0, a + 0.35);   // 第三只箱子稳稳压在第一只上（不再半悬空）
    if (n > 3) K.crate(x - Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, y, 1.2, 0.9, a + 0.2);
  };
  K.barrel = (x, z, y = 0, tint = 0x4a5a52) => {
    K.cyl(x, y, z, 0.42, 1.15, 'paint', { tint, seg: 12 });
    K.B(x - 0.36, y, z - 0.36, x + 0.36, y + 1.15, z + 0.36, 'steel', { vis: false });
  };
  K.pillar = (x, z, y0, y1, s = 1, mat = 'conc') => {
    K.B(x - s / 2, y0, z - s / 2, x + s / 2, y1, z + s / 2, mat);
    K.D(x - s / 2 - 0.12, y0, z - s / 2 - 0.12, x + s / 2 + 0.12, y0 + 0.35, z + s / 2 + 0.12, 'trim');
    K.D(x - s / 2 - 0.12, y1 - 0.35, z - s / 2 - 0.12, x + s / 2 + 0.12, y1 + 0.02, z + s / 2 + 0.12, 'trim');
  };
  // 电缆（悬链线），可挂灯笼
  K.cable = (ax, ay, az, bx, by, bz, sag = 0.6, o = {}) => L.cables.push(Object.assign({ a: [ax, ay, az], b: [bx, by, bz], sag }, o));

  return K;
}
