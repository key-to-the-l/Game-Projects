// 关卡总装：「烛阴井 · 第七层」
import { makeKit, F_MOVE, F_SHOT, F_SIGHT, F_ALL, Y_UNDER, Y_SLAB } from './levelkit.js';
import { buildShell, buildCenter, buildUnder } from './level_core.js';
import { buildFoundry, buildBazaar, buildCistern, buildArchive } from './level_districts.js';
import { buildStack, buildDock, buildGarden, buildPump } from './level_corners.js';

export { F_MOVE, F_SHOT, F_SIGHT, F_ALL, Y_UNDER, Y_SLAB };

export const ZONES = [
  { id: 'C', name: '瞳井', en: 'THE PUPIL', x0: -24, z0: -24, x1: 24, z1: 24, color: '#f0c060', role: '枢纽 · 高风险高回报' },
  { id: 'N', name: '长明炉', en: 'EVERBURN FOUNDRY', x0: -24, z0: -78, x1: 24, z1: -24, color: '#ff7a3c', role: '中距离 · 立体交叉火力' },
  { id: 'E', name: '不夜集', en: 'NIGHTLESS BAZAAR', x0: 24, z0: -24, x1: 78, z1: 24, color: '#ffb060', role: '近距离 · 巷战与屋顶' },
  { id: 'S', name: '镜池', en: 'MIRROR CISTERN', x0: -24, z0: 24, x1: 24, z1: 78, color: '#58c8e8', role: '远距离 · 柱林与水面' },
  { id: 'W', name: '万卷窟', en: 'THE ARCHIVE', x0: -78, z0: -24, x1: -24, z1: 24, color: '#8ae0a0', role: '长巷对枪 · 最暗的主区' },
  { id: 'NW', name: '寒塔', en: 'COLD STACK', x0: -70, z0: -70, x1: -24, z1: -24, color: '#9ad0ff', role: '高角 · 天光梯甲' },
  { id: 'NE', name: '铁驿', en: 'IRON DEPOT', x0: 24, z0: -70, x1: 70, z1: -24, color: '#c89a70', role: '低角 · 集装箱跑酷' },
  { id: 'SE', name: '昙圃', en: 'NIGHTBLOOM GARDEN', x0: 24, z0: 24, x1: 70, z1: 70, color: '#70ffc8', role: '高角 · 天光梯乙 · 夜昙' },
  { id: 'SW', name: '泵房', en: 'PUMP HOUSE', x0: -70, z0: 24, x1: -24, z1: 70, color: '#a0a8c0', role: '低角 · 壕沟暗线' },
  { id: 'U', name: '根渠', en: 'THE ROOTS', under: true, color: '#b060ff', role: '地下暗网 · 蚀的巢穴' },
];
export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

export function zoneAt(x, y, z) {
  if (y < -1.7) return 'U';
  for (let i = 0; i < 9; i++) { const q = ZONES[i]; if (x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1) return q.id; }
  // 兜底：最近的分区
  let best = 'C', bd = 1e9;
  for (let i = 0; i < 9; i++) {
    const q = ZONES[i];
    const dx = Math.max(q.x0 - x, 0, x - q.x1), dz = Math.max(q.z0 - z, 0, z - q.z1);
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = q.id; }
  }
  return best;
}

// 烛阴之目：光从井顶略微倾斜地照下来
export const EYE = { y: 36, r: 16, dir: { x: 0.105, y: -0.99, z: 0.075 } };
{
  // 归一化方向，并反推“瞳孔”中心，使光斑正好落在烛芯台 (0,0,0)
  const d = EYE.dir, l = Math.hypot(d.x, d.y, d.z);
  d.x /= l; d.y /= l; d.z /= l;
  EYE.cx = (d.x / d.y) * EYE.y; EYE.cz = (d.z / d.y) * EYE.y;
}

// 拼接收口：两个盒子的同向表面完全共面并且互相重叠时，渲染会来回闪（俗称“打架”）。
// 这里统一把“次要”的那一面向内收 6 毫米，让它藏进主要构件里。肉眼看不出台阶，但不再闪。
function weld(all) {
  const NUDGE = 0.006, EPS = 0.004, CELL = 4;
  const S = all.filter((s) => s.vis !== false && s.mat !== 'glass' && !s.shx && !s.shz && Math.abs(Math.sin(s.yaw * 2)) < 1e-3);
  const swap = (s) => Math.abs(Math.sin(s.yaw)) > 0.5;
  const BD = new Map();   // 包围盒放在旁表里，不往构件对象上加减字段（否则后面的光照烘焙会变慢）
  const ext = (s) => { const sw = swap(s), ex = sw ? s.hz : s.hx, ez = sw ? s.hx : s.hz; BD.set(s, [s.x - ex, s.x + ex, s.y - s.hy, s.y + s.hy, s.z - ez, s.z + ez]); };
  S.forEach(ext);
  const vol = (s) => s.hx * s.hy * s.hz;
  const rank = (s) => (s.f ? 1e9 : 0) + vol(s);
  const buried = (x, y, z, a, b) => { for (const t of S) { if (t === a || t === b) continue; const q = BD.get(t); if (x > q[0] + 0.002 && x < q[1] - 0.002 && y > q[2] + 0.002 && y < q[3] - 0.002 && z > q[4] + 0.002 && z < q[5] - 0.002) return true; } return false; };
  const push = (s, axis, side) => {
    // axis 0/1/2 = x/y/z；side 1 = 正面向内收，0 = 负面向内收
    const d = NUDGE / 2, sg = side ? -1 : 1;
    if (axis === 1) { s.hy -= d; s.y += sg * d; }
    else if ((axis === 0) !== swap(s)) { s.hx -= d; if (axis === 0) s.x += sg * d; else s.z += sg * d; }
    else { s.hz -= d; if (axis === 0) s.x += sg * d; else s.z += sg * d; }
    ext(s);
  };
  let total = 0;
  for (let pass = 0; pass < 5; pass++) {
    const grid = new Map();
    S.forEach((s, i) => { const q = BD.get(s); for (let a = Math.floor(q[0] / CELL); a <= Math.floor(q[1] / CELL); a++) for (let b = Math.floor(q[4] / CELL); b <= Math.floor(q[5] / CELL); b++) { const k = (a + 500) * 1000 + b + 500; let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(i); } });
    const seen = new Set(), done = new Set(); let n = 0;
    for (const list of grid.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const pk = list[i] * 100000 + list[j]; if (seen.has(pk)) continue; seen.add(pk);
      const a = S[list[i]], b = S[list[j]], A = BD.get(a), B = BD.get(b);
      const o = [Math.min(A[1], B[1]) - Math.max(A[0], B[0]), Math.min(A[3], B[3]) - Math.max(A[2], B[2]), Math.min(A[5], B[5]) - Math.max(A[4], B[4])];
      if (o[0] <= EPS || o[1] <= EPS || o[2] <= EPS) continue;
      for (let ax = 0; ax < 3; ax++) {
        const p1 = o[(ax + 1) % 3], p2 = o[(ax + 2) % 3]; if (p1 <= 0.02 || p2 <= 0.02 || p1 * p2 <= 0.004) continue;
        for (let side = 0; side < 2; side++) {
          const fa = A[ax * 2 + side], fb = B[ax * 2 + side]; if (Math.abs(fa - fb) >= EPS) continue;
          const c = [(Math.max(A[0], B[0]) + Math.min(A[1], B[1])) / 2, (Math.max(A[2], B[2]) + Math.min(A[3], B[3])) / 2, (Math.max(A[4], B[4]) + Math.min(A[5], B[5])) / 2];
          c[ax] = fa + (side ? 0.03 : -0.03);
          if (buried(c[0], c[1], c[2], a, b)) continue;
          const lose = rank(a) < rank(b) || (rank(a) === rank(b) && list[i] > list[j]) ? a : b;
          const key = all.indexOf(lose) * 8 + ax * 2 + side; if (done.has(key)) continue; done.add(key);
          if ((ax === 1 ? lose.hy : ((ax === 0) !== swap(lose) ? lose.hx : lose.hz)) < 0.012) continue;
          push(lose, ax, side); n++;
        }
      }
    }
    total += n; if (!n) break;
  }
  return total;
}

let cached = null;
export function buildLevel() {
  if (cached) return cached;
  const K = makeKit();
  const drops = [];
  buildShell(K);
  buildCenter(K);
  buildFoundry(K, drops); buildBazaar(K, drops); buildCistern(K, drops); buildArchive(K, drops);
  buildStack(K, drops); buildDock(K, drops); buildGarden(K, drops); buildPump(K, drops);
  buildUnder(K, drops);
  const L = K.L;
  L.drops = drops;
  L.zones = ZONES;
  // 天窗反弹光：每个天窗在地面附近登记一盏“天光灯”（强度随烛阴之目开合）
  for (const s of L.skylights) {
    const w = s.x1 - s.x0, d = s.z1 - s.z0;
    L.lamps.push({ x: (s.x0 + s.x1) / 2 + EYE.dir.x / -EYE.dir.y * (s.y - s.yFloor), y: s.yFloor + 2.6, z: (s.z0 + s.z1) / 2 + EYE.dir.z / -EYE.dir.y * (s.y - s.yFloor), zone: s.zone, kind: 'sky', color: 0xfff0d0, r: Math.max(w, d) * 0.5 + 9, p: 0.42, sky: true });
  }
  L.lamps.push({ x: 0, y: 2.5, z: 0, zone: 'C', kind: 'sky', color: 0xfff0d0, r: 30, p: 0.5, sky: true });
  L.lamps.push({ x: 0, y: Y_UNDER + 3, z: 0, zone: 'U', kind: 'sky', color: 0xfff0d0, r: 16, p: 0.5, sky: true });
  weld(L.solids);
  L.solids.forEach((s, i) => { s.id = i; });
  L.embers.forEach((e, i) => { e.id = i; });
  L.lamps.forEach((l, i) => { l.id = i; });
  cached = L;
  return L;
}
