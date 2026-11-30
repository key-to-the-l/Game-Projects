// 关卡拼接审计：共面重叠（会闪烁）、微小错台、细缝、悬空物、非标准台阶
import { buildLevel, zoneAt } from '../src/world/level.js';
const L = buildLevel();
const S = L.solids.filter((s) => s.vis !== false && s.mat !== 'glass');
for (const s of S) {
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  s.ex = Math.abs(s.hx * c) + Math.abs(s.hz * sn); s.ez = Math.abs(s.hx * sn) + Math.abs(s.hz * c);
  s.x0 = s.x - s.ex; s.x1 = s.x + s.ex; s.z0 = s.z - s.ez; s.z1 = s.z + s.ez; s.y0 = s.y - s.hy; s.y1 = s.y + s.hy;
  s.rot = Math.abs(Math.sin(s.yaw * 2)) > 1e-3 || !!s.shx || !!s.shz;
}
const CELL = 4, grid = new Map();
const key = (i, j) => i * 1000 + j;
S.forEach((s, i) => { for (let a = Math.floor(s.x0 / CELL); a <= Math.floor(s.x1 / CELL); a++) for (let b = Math.floor(s.z0 / CELL); b <= Math.floor(s.z1 / CELL); b++) { const k = key(a + 500, b + 500); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
const pairs = new Set();
for (const list of grid.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) pairs.add(list[a] * 100000 + list[b]);
const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
const f2 = (v) => +v.toFixed(2);
const desc = (s) => s.mat + (s.tag ? '/' + s.tag : '') + (s.f ? '' : '/deco') + '[' + f2(s.x0) + ',' + f2(s.y0) + ',' + f2(s.z0) + ' → ' + f2(s.x1) + ',' + f2(s.y1) + ',' + f2(s.z1) + ']';
const out = { ZF: [], ZFsame: [], LIP: [], GAP: [], FLOAT: [] };
// 某点是否埋在实体里（用来排除根本看不见的面）
const buried = (x, y, z, ig1, ig2) => { for (const t of S) { if (t === ig1 || t === ig2) continue; if (y <= t.y0 + 0.002 || y >= t.y1 - 0.002) continue; if (x <= t.x0 + 0.002 || x >= t.x1 - 0.002 || z <= t.z0 + 0.002 || z >= t.z1 - 0.002) continue; if (!t.rot) return true; const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), sn = Math.sin(t.yaw); if (Math.abs(dx * c - dz * sn) < t.hx && Math.abs(dx * sn + dz * c) < t.hz) return true; } return false; };
const ctr = (a, b) => [(Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2, (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2, (Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2];
const EPS = 0.004;
const same = (a, b) => a.mat === b.mat && (a.tint || 0) === (b.tint || 0);
for (const p of pairs) {
  const a = S[Math.floor(p / 100000)], b = S[p % 100000];
  if (a.rot || b.rot) continue;
  const ox = ov(a.x0, a.x1, b.x0, b.x1), oy = ov(a.y0, a.y1, b.y0, b.y1), oz = ov(a.z0, a.z1, b.z0, b.z1);
  const axes = [['x', ox, oy, oz, a.x0, a.x1, b.x0, b.x1], ['y', oy, ox, oz, a.y0, a.y1, b.y0, b.y1], ['z', oz, ox, oy, a.z0, a.z1, b.z0, b.z1]];
  for (const [ax, o, p1, p2, a0, a1, b0, b1] of axes) {
    if (p1 <= 0.02 || p2 <= 0.02) continue;
    const area = p1 * p2;
    // 同向共面：两个盒子在这一轴上的同侧面重合，而且两者体积在该轴上重叠（否则只是背靠背）
    for (const [fa, fb, side] of [[a1, b1, '+'], [a0, b0, '-']]) {
      const d = Math.abs(fa - fb);
      if (o > EPS && d < EPS && area > 0.02) {
        if (ax === 'y' && side === '+' && (a.tag === 'ceil' || b.tag === 'ceil')) continue;
        if (ax === 'y' && side === '+' && a.tag === 'uwall' && b.tag === 'uwall') continue;
        { const q = ctr(a, b), sg = side === '+' ? 0.03 : -0.03; if (ax === 'x') q[0] = fa + sg; else if (ax === 'y') q[1] = fa + sg; else q[2] = fa + sg;
          if (buried(q[0], q[1], q[2], a, b)) continue;
          if (ax === 'y' && side === '-' && fa <= -5.99) continue; }
        (same(a, b) ? out.ZFsame : out.ZF).push({ ax: ax + side, at: f2(fa), area: f2(area), a: desc(a), b: desc(b), z: zoneAt(a.x, a.y, a.z) });
      } else if (o > EPS && d >= 0.008 && d < 0.1 && area > 0.05 && ax === 'y' && side === '+' && (a.f & 1) && (b.f & 1)) {
        out.LIP.push({ d: f2(d), at: f2(Math.max(fa, fb)), area: f2(area), a: desc(a), b: desc(b), z: zoneAt(a.x, a.y, a.z) });
      }
    }
    // 细缝：面对面但没贴上
    if (o < -0.008 && o > -0.12 && area > 0.3 && (a.f || b.f)) {
      // 可行走面之间的缝，或墙体之间的缝
      // 缝隙正中若被第三个构件填实（垫块、门套、夹在中间的天花板），就不是缝
      const q = ctr(a, b); const mid = (lo0, hi0, lo1, hi1) => (Math.min(hi0, hi1) + Math.max(lo0, lo1)) / 2;
      if (ax === 'x') q[0] = mid(a.x0, a.x1, b.x0, b.x1); else if (ax === 'y') q[1] = mid(a.y0, a.y1, b.y0, b.y1); else q[2] = mid(a.z0, a.z1, b.z0, b.z1);
      let filled = 0, tot = 0; for (const u of [-0.35, 0, 0.35]) for (const v of [-0.35, 0, 0.35]) { const pt = q.slice(); if (ax === 'x') { pt[1] += u * p1; pt[2] += v * p2; } else if (ax === 'y') { pt[0] += u * p1; pt[2] += v * p2; } else { pt[0] += u * p1; pt[1] += v * p2; } tot++; if (buried(pt[0], pt[1], pt[2], a, b)) filled++; }
      if (filled / tot >= 0.6) continue;
      out.GAP.push({ ax, gap: f2(-o), area: f2(area), a: desc(a), b: desc(b), z: zoneAt(a.x, a.y, a.z) });
    }
  }
}
// 相邻（不重叠）可走面的微小高差：贴边但高度差 0.004–0.12
const LIP2 = [];
for (const p of pairs) {
  const a = S[Math.floor(p / 100000)], b = S[p % 100000];
  if (a.rot || b.rot || !(a.f & 1) || !(b.f & 1)) continue;
  const d = Math.abs(a.y1 - b.y1); if (d < 0.008 || d > 0.14) continue;
  const ox = ov(a.x0, a.x1, b.x0, b.x1), oz = ov(a.z0, a.z1, b.z0, b.z1);
  const touch = (Math.abs(ox) < 0.02 && oz > 0.3) || (Math.abs(oz) < 0.02 && ox > 0.3);
  if (!touch) continue;
  if (a.hy * 2 > 1.5 && b.hy * 2 > 1.5) continue;
  LIP2.push({ d: f2(d), ya: f2(a.y1), yb: f2(b.y1), a: desc(a), b: desc(b), z: zoneAt(a.x, a.y, a.z) });
}
// 悬空：底面下方 0.03m 内没有任何实体顶面支撑（按 5×5 采样点算支撑比例），并且不贴任何侧面
for (const s of S) {
  if (s.tag === 'ceil' || s.tag === 'uwall' || s.tag === 'stair' || s.tag === 'beam' || s.y0 <= -6.9) continue;
  if (s.mat !== 'crate' && s.mat !== 'cont' && s.mat !== 'machine' && s.mat !== 'planter' && s.mat !== 'books' && s.mat !== 'wood') continue;
  let sup = 0, n = 0;
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const lx = s.hx * (-0.9 + 0.45 * i), lz = s.hz * (-0.9 + 0.45 * j);
    const px = s.x + lx * c + lz * sn, pz = s.z - lx * sn + lz * c; n++;
    for (const t of S) { if (t === s) continue; if (Math.abs(t.y1 - s.y0) > 0.03 && !(t.y0 < s.y0 && t.y1 > s.y0)) continue; const dx = px - t.x, dz = pz - t.z, tc = Math.cos(t.yaw), ts = Math.sin(t.yaw); const qx = dx * tc - dz * ts, qz = dx * ts + dz * tc; if (Math.abs(qx) <= t.hx + 0.01 && Math.abs(qz) <= t.hz + 0.01) { sup++; break; } }
  }
  if (sup / n < 0.7) {
    // 放行三类有意为之的构造：吊在上方构件下面的（天花、梁、吊箱）、两端搭在支座上的（跳板、栈道、车架上的箱体）、侧边嵌进墙里的（夹层楼板）
    const inSolid = (px, py, pz) => { for (const t of S) { if (t === s) continue; if (py < t.y0 - 0.005 || py > t.y1 + 0.005) continue; const dx = px - t.x, dz = pz - t.z, tc = Math.cos(t.yaw), ts = Math.sin(t.yaw); if (Math.abs(dx * tc - dz * ts) <= t.hx + 0.01 && Math.abs(dx * ts + dz * tc) <= t.hz + 0.01) return true; } return false; };
    let hung = 0, endA = 0, endB = 0, side = 0; const longX = s.hx >= s.hz;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const lx = s.hx * (-0.9 + 0.45 * i), lz = s.hz * (-0.9 + 0.45 * j); const px = s.x + lx * c + lz * sn, pz = s.z - lx * sn + lz * c;
      if (inSolid(px, s.y1 + 0.02, pz)) hung++;
      if (inSolid(px, s.y0 - 0.02, pz)) { const k = longX ? i : j; if (k <= 1) endA++; if (k >= 3) endB++; } }
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let hit = 0; for (const w of [-0.6, 0, 0.6]) { const lx = ux * (s.hx + 0.04) + (ux ? 0 : w * s.hx), lz = uz * (s.hz + 0.04) + (uz ? 0 : w * s.hz); if (inSolid(s.x + lx * c + lz * sn, s.y, s.z - lx * sn + lz * c)) hit++; } if (hit >= 2) side++; }
    if (hung >= 1 || (endA >= 1 && endB >= 1) || side >= 2) continue;
    out.FLOAT.push({ sup: f2(sup / n), s: desc(s), yaw: f2(s.yaw), z: zoneAt(s.x, s.y, s.z) });
  }
}
const show = (name, list, n = 400) => { console.log('\n== ' + name + ' : ' + list.length); for (const r of list.slice(0, n)) console.log(JSON.stringify(r)); };
const arg = process.argv[2] || 'all';
console.log('visible solids', S.length);
if (arg === 'all' || arg === 'ZF') show('ZF 异材质共面重叠', out.ZF.sort((p, q) => q.area - p.area));
if (arg === 'ZFsame') show('ZFsame 同材质共面重叠', out.ZFsame.filter((r) => !/^rail/.test(r.a) || !/^rail/.test(r.b)).sort((p, q) => q.area - p.area));
if (arg === 'all' || arg === 'LIP') { show('LIP 重叠可走面微小错台', out.LIP); show('LIP2 相邻可走面微小错台', LIP2); }
if (arg === 'all' || arg === 'GAP') show('GAP 细缝', out.GAP.sort((p, q) => q.area - p.area));
if (arg === 'all' || arg === 'FLOAT') show('FLOAT 悬空', out.FLOAT);
console.log('\nsummary', JSON.stringify({ ZF: out.ZF.length, ZFsame: out.ZFsame.length, LIP: out.LIP.length, LIP2: LIP2.length, GAP: out.GAP.length, FLOAT: out.FLOAT.length }));
