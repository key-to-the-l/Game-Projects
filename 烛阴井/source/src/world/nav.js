// 寻路：1m 网格、多层节点（主层 / 回廊 / 根渠 / 屋顶），含“跳落”单向边
import { Heap } from '../core/util.js';

const G = 168, OFF = 84, AGENT_R = 0.3, AGENT_H = 1.76, MAX_DROP = 6.6;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

export class Nav {
  constructor(world) {
    this.world = world;
    const t0 = Date.now();
    const cellStart = new Int32Array(G * G + 1);
    const nx = [], ny = [], nz = [];
    const cand = [];
    for (let iz = 0; iz < G; iz++) for (let ix = 0; ix < G; ix++) {
      cellStart[iz * G + ix] = nx.length;
      const x = ix - OFF + 0.5, z = iz - OFF + 0.5;
      const list = world.gather(x, z, x, z, cand);
      const tops = [];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!(s.f & 1) || s.top > 9 || s.tag === 'ceil') continue;
        const dx = x - s.x, dz = z - s.z;
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
        if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz) tops.push(s.top);
      }
      tops.sort((a, b) => a - b);
      let last = -1e9;
      for (let ti = 0; ti < tops.length; ti++) {
        const t = tops[ti];
        if (t - last < 0.05) continue;
        // 上方 0.56m 内还有更高的台面：真正的落脚面是那一层，这一层跳过
        let covered = false;
        for (let tj = ti + 1; tj < tops.length; tj++) { if (tops[tj] - t > 0.05 && tops[tj] - t <= 0.56) { covered = true; break; } }
        if (covered) continue;
        if (world.blocked(x, t, z, AGENT_R, AGENT_H, 0.56)) continue;
        nx.push(x); ny.push(t); nz.push(z); last = t;
      }
    }
    cellStart[G * G] = nx.length;
    const n = nx.length;
    this.n = n; this.cellStart = cellStart;
    this.x = Float32Array.from(nx); this.y = Float32Array.from(ny); this.z = Float32Array.from(nz);
    // 边
    const eStart = new Int32Array(n + 1), eTo = [], eCost = [], eDrop = [];
    const find = (ix, iz, y, tol) => {
      if (ix < 0 || iz < 0 || ix >= G || iz >= G) return -1;
      const a = cellStart[iz * G + ix], b = cellStart[iz * G + ix + 1];
      let best = -1, bd = tol;
      for (let i = a; i < b; i++) { const d = Math.abs(this.y[i] - y); if (d <= bd) { bd = d; best = i; } }
      return best;
    };
    const below = (ix, iz, y) => {
      if (ix < 0 || iz < 0 || ix >= G || iz >= G) return -1;
      const a = cellStart[iz * G + ix], b = cellStart[iz * G + ix + 1];
      let best = -1, by = -1e9;
      for (let i = a; i < b; i++) { const yy = this.y[i]; if (yy < y - 0.56 && yy > by) { by = yy; best = i; } }
      return best;
    };
    this._find = find;
    for (let i = 0; i < n; i++) {
      eStart[i] = eTo.length;
      const x = this.x[i], y = this.y[i], z = this.z[i];
      const ix = Math.floor(x) + OFF, iz = Math.floor(z) + OFF;
      const ok = [];
      for (let k = 0; k < 4; k++) {
        const j = find(ix + DX[k], iz + DZ[k], y, 0.56);
        ok[k] = -1;
        if (j >= 0) {
          const my = Math.max(y, this.y[j]);
          if (!world.blocked(x + DX[k] * 0.5, my, z + DZ[k] * 0.5, AGENT_R, AGENT_H, 0.56)) { ok[k] = j; eTo.push(j); eCost.push(1 + Math.abs(this.y[j] - y) * 0.6); eDrop.push(0); }
        } else {
          const j2 = below(ix + DX[k], iz + DZ[k], y);
          if (j2 >= 0 && y - this.y[j2] <= MAX_DROP) {
            const tx = x + DX[k], tz = z + DZ[k];
            // 落点上方直到起跳高度都必须是空的
            if (!world.blocked(x + DX[k] * 0.5, y, z + DZ[k] * 0.5, AGENT_R, AGENT_H, 0.56) && !world.blocked(tx, y, tz, AGENT_R, AGENT_H, 0.1)
              && world.groundAt(tx, tz, y + 0.5, 0.2) <= this.y[j2] + 0.05) {
              eTo.push(j2); eCost.push(2.5 + (y - this.y[j2]) * 0.8); eDrop.push(1);
            }
          }
        }
      }
      // 斜向：两条直边都通才允许
      for (let k = 4; k < 8; k++) {
        const a = DX[k] > 0 ? ok[0] : ok[1], b = DZ[k] > 0 ? ok[2] : ok[3];
        if (a < 0 || b < 0) continue;
        const j = find(ix + DX[k], iz + DZ[k], y, 0.56);
        if (j < 0) continue;
        if (Math.abs(this.y[a] - y) > 0.3 || Math.abs(this.y[b] - y) > 0.3) continue;
        if (world.blocked(x + DX[k] * 0.5, Math.max(y, this.y[j]), z + DZ[k] * 0.5, AGENT_R, AGENT_H, 0.56)) continue;
        eTo.push(j); eCost.push(1.414 + Math.abs(this.y[j] - y) * 0.6); eDrop.push(0);
      }
    }
    eStart[n] = eTo.length;
    this.eStart = eStart; this.eTo = Int32Array.from(eTo); this.eCost = Float32Array.from(eCost); this.eDrop = Uint8Array.from(eDrop);
    // A* 工作区
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.closed = new Int32Array(n);
    this.runId = 0; this.heap = new Heap();
    this.comp = new Int32Array(n).fill(-1);
    this.main = new Uint8Array(n);
    this.extraCost = null;
    this.buildMs = Date.now() - t0;
  }

  // 标记“主连通区”：从 seed 出发能走到、并且能走回来的节点
  markMain(seed) {
    const n = this.n, fwd = new Uint8Array(n), stack = [seed];
    fwd[seed] = 1;
    while (stack.length) { const i = stack.pop(); for (let e = this.eStart[i]; e < this.eStart[i + 1]; e++) { const j = this.eTo[e]; if (!fwd[j]) { fwd[j] = 1; stack.push(j); } } }
    // 反向图
    const rs = new Int32Array(n + 1);
    for (let e = 0; e < this.eTo.length; e++) rs[this.eTo[e] + 1]++;
    for (let i = 0; i < n; i++) rs[i + 1] += rs[i];
    const fill = rs.slice(0, n), rt = new Int32Array(this.eTo.length);
    for (let i = 0; i < n; i++) for (let e = this.eStart[i]; e < this.eStart[i + 1]; e++) rt[fill[this.eTo[e]]++] = i;
    const back = new Uint8Array(n); back[seed] = 1; stack.push(seed);
    while (stack.length) { const i = stack.pop(); for (let e = rs[i]; e < rs[i + 1]; e++) { const j = rt[e]; if (!back[j]) { back[j] = 1; stack.push(j); } } }
    let c = 0;
    for (let i = 0; i < n; i++) { this.main[i] = fwd[i] & back[i]; c += this.main[i]; }
    this.mainCount = c;
    this.mainList = new Int32Array(c);
    for (let i = 0, k = 0; i < n; i++) if (this.main[i]) this.mainList[k++] = i;
    return c;
  }

  // 最近的节点（优先同层）
  nearest(x, y, z, mainOnly = true, maxR = 4) {
    const ix = Math.floor(x) + OFF, iz = Math.floor(z) + OFF;
    let best = -1, bd = 1e9;
    for (let r = 0; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const cx = ix + dx, cz = iz + dz;
        if (cx < 0 || cz < 0 || cx >= G || cz >= G) continue;
        for (let i = this.cellStart[cz * G + cx]; i < this.cellStart[cz * G + cx + 1]; i++) {
          if (mainOnly && !this.main[i]) continue;
          const d = Math.hypot(this.x[i] - x, this.z[i] - z) + Math.abs(this.y[i] - y) * 2.5;
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best >= 0 && bd < r + 0.5) break;
    }
    return best;
  }

  // A*：返回节点序列（含起点与终点），找不到返回 null
  path(a, b, maxExpand = 60000) {
    if (a < 0 || b < 0) return null;
    if (a === b) return [a];
    const id = ++this.runId, g = this.g, from = this.from, mark = this.mark, closed = this.closed, heap = this.heap;
    heap.clear();
    const bx = this.x[b], by = this.y[b], bz = this.z[b], extra = this.extraCost;
    g[a] = 0; from[a] = -1; mark[a] = id;
    heap.push(0, a);
    let expand = 0;
    while (heap.size) {
      const i = heap.pop();
      if (closed[i] === id) continue;
      closed[i] = id;
      if (i === b) break;
      if (++expand > maxExpand) return null;
      const gi = g[i];
      for (let e = this.eStart[i]; e < this.eStart[i + 1]; e++) {
        const j = this.eTo[e];
        if (closed[j] === id) continue;
        const ng = gi + this.eCost[e] + (extra ? extra[j] : 0);
        if (mark[j] !== id || ng < g[j]) {
          g[j] = ng; from[j] = i; mark[j] = id;
          const h = Math.abs(this.x[j] - bx) + Math.abs(this.z[j] - bz) + Math.abs(this.y[j] - by);
          heap.push(ng + h * 0.9, j);
        }
      }
    }
    if (closed[b] !== id) return null;
    const out = [];
    for (let i = b; i >= 0; i = from[i]) out.push(i);
    out.reverse();
    this.lastCost = g[b];
    return out;
  }

  // 从 seed 出发的全图最短距离（Dijkstra），用于关卡度量
  distField(seeds) {
    const n = this.n, d = new Float32Array(n).fill(1e9), heap = new Heap();
    for (const s of seeds) { if (s >= 0) { d[s] = 0; heap.push(0, s); } }
    while (heap.size) {
      const i = heap.pop();
      const di = d[i];
      for (let e = this.eStart[i]; e < this.eStart[i + 1]; e++) {
        const j = this.eTo[e], nd = di + this.eCost[e];
        if (nd < d[j] - 1e-4) { d[j] = nd; heap.push(nd, j); }
      }
    }
    return d;
  }

  isDropEdge(a, b) {
    for (let e = this.eStart[a]; e < this.eStart[a + 1]; e++) if (this.eTo[e] === b) return this.eDrop[e] === 1;
    return false;
  }
  linked(a, b) {
    for (let e = this.eStart[a]; e < this.eStart[a + 1]; e++) if (this.eTo[e] === b) return true;
    return false;
  }
  // 随机挑一个主连通区内、落在矩形里的节点
  randomIn(rng, x0, z0, x1, z1, yLo = -100, yHi = 100) {
    for (let t = 0; t < 40; t++) {
      const x = rng.range(x0, x1), z = rng.range(z0, z1);
      const ix = Math.floor(x) + OFF, iz = Math.floor(z) + OFF;
      if (ix < 0 || iz < 0 || ix >= G || iz >= G) continue;
      const a = this.cellStart[iz * G + ix], b = this.cellStart[iz * G + ix + 1];
      for (let i = a; i < b; i++) if (this.main[i] && this.y[i] >= yLo && this.y[i] <= yHi) return i;
    }
    return -1;
  }
}
