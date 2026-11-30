// 关卡自检 + 度量 + 图稿导出（Node 直接运行，不需要浏览器）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLevel, ZONES, ZONE_BY_ID, zoneAt, EYE } from '../src/world/level.js';
import { World } from '../src/world/physics.js';
import { Nav } from '../src/world/nav.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '..', 'out');
fs.mkdirSync(outDir, { recursive: true });

const t0 = Date.now();
const L = buildLevel();
const world = new World(L);
for (const s of L.solids) if (s.door) s.off = true; // 寻路按“门可开”来建；门关着时由游戏逻辑加代价
const nav = new Nav(world);
const seed = nav.nearest(16, 0, 0.5, false);
const mainCount = nav.markMain(seed);
console.log('solids', L.solids.length, 'colliders', L.solids.filter((s) => s.f).length, 'cyls', L.cyls.length, 'lamps', L.lamps.length, 'embers', L.embers.length);
console.log('nav nodes', nav.n, 'main', mainCount, 'edges', nav.eTo.length, 'build ms', nav.buildMs, 'total ms', Date.now() - t0);

const problems = [];
const chk = (kind, list, tolXZ = 1.7, tolY = 0.7) => {
  list.forEach((p, i) => {
    if (p.pk) return;
    const n = nav.nearest(p.x, p.y, p.z, true, 3);
    const ok = n >= 0 && Math.hypot(nav.x[n] - p.x, nav.z[n] - p.z) <= tolXZ && Math.abs(nav.y[n] - p.y) <= tolY;
    if (!ok) problems.push(kind + '#' + i + ' (' + p.x + ',' + p.y + ',' + p.z + ') ' + (p.kind || p.name || p.zone || '') + (n >= 0 ? ' nearest=(' + nav.x[n] + ',' + nav.y[n].toFixed(2) + ',' + nav.z[n] + ')' : ' none'));
  });
};
chk('spawn', L.spawns); chk('extract', L.extracts); chk('ember', L.embers, 1.9, 1.3); chk('nest', L.nests); chk('dock', L.docks);
chk('ammo', L.ammo, 1.9, 1.3); chk('heal', L.heals, 1.9, 1.3); chk('breaker', L.breakers, 1.9, 1.7);
for (const d of L.doors) chk('doorSwitch', [d.sw], 1.9, 1.7);
console.log(problems.length ? 'PROBLEMS:\n  ' + problems.join('\n  ') : 'all gameplay points reachable');

// 孤岛统计：不在主连通区的节点按分区/高度汇总
const orphan = {};
for (let i = 0; i < nav.n; i++) if (!nav.main[i]) { const k = zoneAt(nav.x[i], nav.y[i], nav.z[i]) + '@' + Math.round(nav.y[i]); orphan[k] = (orphan[k] || 0) + 1; }
console.log('orphans', JSON.stringify(orphan));

// —— 度量：可走面积、各层面积、点位间行走时间 ——
const SPEED = 5.4; // 平均跑动速度 m/s（含转向损耗）
const area = {};
for (let i = 0; i < nav.n; i++) if (nav.main[i]) { const k = zoneAt(nav.x[i], nav.y[i], nav.z[i]); const ly = nav.y[i] < -1.7 ? 0 : nav.y[i] < 4 ? 1 : 2; area[k] = area[k] || [0, 0, 0]; area[k][ly]++; }
const anchors = {
  '烛芯台': [0, 0, 2], '长明炉·坩埚': [0, 5, -45], '不夜集·灯树': [47, 0, 0], '镜池·泵岛': [0, 0, 55], '万卷窟·金库门': [-43, 0, 0],
  '寒塔·天光梯甲': [-47, 5, -47], '昙圃·天光梯乙': [47, 5, 47], '暗渠闸甲': [66, -6, -72], '暗渠闸乙': [-66, -6, 72], '井底': [6, -6, 0],
};
const names = Object.keys(anchors);
const fields = {};
for (const k of names) { const a = anchors[k]; fields[k] = nav.distField([nav.nearest(a[0], a[1], a[2])]); }
const table = {};
for (const a of names) { table[a] = {}; for (const b of names) { const p = anchors[b]; const n = nav.nearest(p[0], p[1], p[2]); table[a][b] = +(fields[a][n] / SPEED).toFixed(1); } }
const spawnT = L.spawns.map((s, i) => {
  const n = nav.nearest(s.x, s.y, s.z);
  const row = { zone: s.zone };
  for (const k of names) row[k] = +(fields[k][n] / SPEED).toFixed(1); // 注意：这是“从点位到出生点”的反向距离，近似对称
  return row;
});
// 出生点两两距离
const spawnPair = [];
for (let i = 0; i < L.spawns.length; i++) {
  const s = L.spawns[i], f = nav.distField([nav.nearest(s.x, s.y, s.z)]);
  spawnPair.push(L.spawns.map((q) => +(f[nav.nearest(q.x, q.y, q.z)] / SPEED).toFixed(1)));
}
// 战利品总值按分区
const loot = {};
for (const e of L.embers) { loot[e.zone] = loot[e.zone] || { total: 0, n: 0, kinds: {} }; loot[e.zone].total += e.value; loot[e.zone].n++; loot[e.zone].kinds[e.kind] = (loot[e.zone].kinds[e.kind] || 0) + 1; }
// 视线长度采样：每个分区随机取点、8 方向眼高射线，统计分布
const sight = {};
{
  let seedR = 12345; const rnd = () => { seedR = (seedR * 1664525 + 1013904223) >>> 0; return seedR / 4294967296; };
  for (let t = 0; t < 9000; t++) {
    const i = nav.mainList[Math.floor(rnd() * nav.mainCount)];
    const k = zoneAt(nav.x[i], nav.y[i], nav.z[i]) + (nav.y[i] >= 4 && nav.y[i] < 9 ? '↑' : '');
    const a = rnd() * 6.283, dx = Math.cos(a), dz = Math.sin(a);
    const h = world.raycast(nav.x[i], nav.y[i] + 1.6, nav.z[i], dx, 0, dz, 120, 4);
    const d = h ? h.t : 120;
    (sight[k] = sight[k] || []).push(d);
  }
  for (const k in sight) { const a = sight[k].sort((p, q) => p - q); sight[k] = { n: a.length, p50: +a[a.length >> 1].toFixed(1), p90: +a[Math.floor(a.length * 0.9)].toFixed(1), max: +a[a.length - 1].toFixed(1) }; }
}
const metrics = { nodes: nav.n, main: mainCount, area, table, spawnT, spawnPair, loot, sight, speed: SPEED,
  counts: { solids: L.solids.length, lamps: L.lamps.length, embers: L.embers.length, nests: L.nests.length, docks: L.docks.length, spawns: L.spawns.length, extracts: L.extracts.length, breakers: L.breakers.length, skylights: L.skylights.length } };
fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(metrics, null, 1));
console.log('area(m2) by zone [under,main,upper]:', JSON.stringify(area));
console.log('loot:', JSON.stringify(Object.fromEntries(Object.entries(loot).map(([k, v]) => [k, v.total]))));
console.log('sight:', JSON.stringify(sight));

// —— 图稿：三层俯视图（SVG）——
const S = 6; // 每米像素
const W = 168 * S, PAD = 0;
const X = (x) => ((x + 84) * S).toFixed(1), Zc = (z) => ((z + 84) * S).toFixed(1);
const layerOf = (y) => (y < -1.7 ? 0 : y < 4 ? 1 : 2);
const LAYER_NAMES = ['下层 · 根渠（y = -6m）', '主层（y = 0m）', '上层 · 回廊 / 屋顶 / 夹层（y = +5m）'];
function svgLayer(layer, opts = {}) {
  const o = [];
  o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + W + '" width="' + W + '" height="' + W + '" font-family="Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif">');
  o.push('<rect width="100%" height="100%" fill="#0d0f14"/>');
  // 网格
  for (let g = -80; g <= 80; g += 10) { o.push('<line x1="' + X(g) + '" y1="0" x2="' + X(g) + '" y2="' + W + '" stroke="#1a1e28" stroke-width="1"/>'); o.push('<line y1="' + Zc(g) + '" x1="0" y2="' + Zc(g) + '" x2="' + W + '" stroke="#1a1e28" stroke-width="1"/>'); }
  // 主层在上层图里作为底图淡显
  if (layer === 2) { for (let i = 0; i < nav.n; i++) if (nav.main[i] && layerOf(nav.y[i]) === 1) o.push('<rect x="' + X(nav.x[i] - 0.5) + '" y="' + Zc(nav.z[i] - 0.5) + '" width="' + S + '" height="' + S + '" fill="#171b24"/>'); }
  // 可走格
  for (let i = 0; i < nav.n; i++) {
    if (layerOf(nav.y[i]) !== layer) continue;
    const zid = zoneAt(nav.x[i], nav.y[i], nav.z[i]);
    const col = ZONE_BY_ID[zid].color;
    const op = nav.main[i] ? (layer === 1 ? 0.30 : 0.5) : 0.08;
    const low = nav.y[i] < -0.3 && layer === 1;
    o.push('<rect x="' + X(nav.x[i] - 0.5) + '" y="' + Zc(nav.z[i] - 0.5) + '" width="' + S + '" height="' + S + '" fill="' + (low ? '#3aa0c8' : col) + '" fill-opacity="' + op + '"/>');
  }
  // 跳落边
  for (let i = 0; i < nav.n; i++) {
    if (!nav.main[i]) continue;
    for (let e = nav.eStart[i]; e < nav.eStart[i + 1]; e++) if (nav.eDrop[e] && layerOf(nav.y[i]) === layer && nav.main[nav.eTo[e]]) {
      const j = nav.eTo[e];
      o.push('<line x1="' + X(nav.x[i]) + '" y1="' + Zc(nav.z[i]) + '" x2="' + X(nav.x[j]) + '" y2="' + Zc(nav.z[j]) + '" stroke="#ff5a8a" stroke-width="1.2" stroke-opacity="0.55"/>');
    }
  }
  // 实体：按层筛选
  const range = layer === 0 ? [-6, -1.7] : layer === 1 ? [0, 4.4] : [5, 9];
  for (const s of L.solids) {
    if (!s.f || s.tag === 'ceil' || s.tag === 'stair') continue;
    const lo = s.y - s.hy, hi = s.y + s.hy;
    if (hi <= range[0] + 0.5 || lo >= range[1] - 0.3) continue;
    if (hi - Math.max(lo, range[0]) < 0.75 && s.mat !== 'rail') continue; // 太矮的不算墙（地面 / 楼板）
    if (layer === 2 && lo < 4.4 && hi < 5.6) continue;
    const tall = hi - Math.max(lo, range[0]) >= 1.7;
    let fill = tall ? '#c9ced8' : '#6f7684', opq = tall ? 0.95 : 0.9;
    if (s.mat === 'glass') { fill = '#7fe0ff'; opq = 0.8; }
    if (s.mat === 'rail') { fill = '#e0b050'; opq = 0.7; }
    if (s.mat === 'shutter') { fill = '#ff5050'; opq = 1; }
    const w = s.hx * 2 * S, d = s.hz * 2 * S;
    o.push('<rect x="' + (-w / 2).toFixed(1) + '" y="' + (-d / 2).toFixed(1) + '" width="' + Math.max(w, 1).toFixed(1) + '" height="' + Math.max(d, 1).toFixed(1) + '" fill="' + fill + '" fill-opacity="' + opq + '" transform="translate(' + X(s.x) + ' ' + Zc(s.z) + ') rotate(' + (-s.yaw * 180 / Math.PI).toFixed(1) + ')"/>');
  }
  // 楼梯
  for (const s of L.solids) {
    if (s.tag !== 'stair') continue;
    const top = s.y + s.hy;
    const ly = layer === 0 ? (top <= 0.01 && top > -6) : layer === 1 ? (top > 0 && top <= 5.01) || (top <= 0.01 && top > -6) : (top > 2.5 && top <= 5.01);
    if (!ly) continue;
    o.push('<rect x="' + X(s.x - s.hx) + '" y="' + Zc(s.z - s.hz) + '" width="' + (s.hx * 2 * S).toFixed(1) + '" height="' + (s.hz * 2 * S).toFixed(1) + '" fill="none" stroke="#ffd070" stroke-width="0.8" stroke-opacity="0.9"/>');
  }
  if (layer === 1) {
    for (const w of L.water) if (w.kind === 'water') o.push('<rect x="' + X(w.x0) + '" y="' + Zc(w.z0) + '" width="' + ((w.x1 - w.x0) * S) + '" height="' + ((w.z1 - w.z0) * S) + '" fill="#2aa0d0" fill-opacity="0.16" stroke="#2aa0d0" stroke-opacity="0.5"/>');
    for (const sk of L.skylights) o.push('<rect x="' + X(sk.x0) + '" y="' + Zc(sk.z0) + '" width="' + ((sk.x1 - sk.x0) * S) + '" height="' + ((sk.z1 - sk.z0) * S) + '" fill="#fff2c0" fill-opacity="0.16" stroke="#fff2c0" stroke-dasharray="5 4" stroke-width="1.4"/>');
    o.push('<circle cx="' + X(0) + '" cy="' + Zc(0) + '" r="' + (16 * S) + '" fill="#fff2c0" fill-opacity="0.07" stroke="#fff2c0" stroke-dasharray="5 4" stroke-width="1.4"/>');
    for (const d of L.drops) o.push('<rect x="' + X(d.x0) + '" y="' + Zc(d.z0) + '" width="' + ((d.x1 - d.x0) * S) + '" height="' + ((d.z1 - d.z0) * S) + '" fill="#ff5a8a" fill-opacity="0.35" stroke="#ff5a8a" stroke-width="1.5"/>');
  }
  if (layer === 0) o.push('<rect x="' + X(-11) + '" y="' + Zc(-11) + '" width="' + (22 * S) + '" height="' + (22 * S) + '" fill="#fff2c0" fill-opacity="0.08" stroke="#fff2c0" stroke-dasharray="5 4" stroke-width="1.4"/>');
  // 点位图标
  const inL = (p) => layerOf(p.y + 0.3) === layer;
  if (!opts.clean) {
    const EC = { pile: '#ffb040', vein: '#ff8020', cache: '#ffe060', crucible: '#ff5020', bloom: '#b070ff', sun: '#ffffff', wick: '#ffe060' };
    const ER = { pile: 2.2, vein: 3, cache: 4, crucible: 4.2, bloom: 3.2, sun: 3.2, wick: 6 };
    for (const e of L.embers) if (inL(e)) o.push('<circle cx="' + X(e.x) + '" cy="' + Zc(e.z) + '" r="' + ER[e.kind] + '" fill="' + EC[e.kind] + '" stroke="#000" stroke-width="0.6"/>');
    for (const n of L.nests) if (inL(n)) o.push('<path d="M' + X(n.x) + ' ' + (+Zc(n.z) - 5) + ' l5 9 l-10 0 z" fill="#a040ff" stroke="#000" stroke-width="0.6"/>');
    for (const d of L.docks) if (inL(d)) o.push('<rect x="' + (+X(d.x) - 3.2) + '" y="' + (+Zc(d.z) - 3.2) + '" width="6.4" height="6.4" fill="#40c8ff" stroke="#000" stroke-width="0.6" transform="rotate(45 ' + X(d.x) + ' ' + Zc(d.z) + ')"/>');
    for (const b of L.breakers) if (inL(b)) o.push('<rect x="' + (+X(b.x) - 4.5) + '" y="' + (+Zc(b.z) - 4.5) + '" width="9" height="9" fill="#30ff80" stroke="#000" stroke-width="0.8"/><text x="' + X(b.x) + '" y="' + (+Zc(b.z) + 3.2) + '" font-size="8" text-anchor="middle" fill="#000" font-weight="700">闸</text>');
    for (const a of L.ammo) if (inL(a)) o.push('<rect x="' + (+X(a.x) - 2.5) + '" y="' + (+Zc(a.z) - 2.5) + '" width="5" height="5" fill="#c8c8c8" stroke="#000" stroke-width="0.6"/>');
    for (const a of L.heals) if (inL(a)) o.push('<path d="M' + (+X(a.x) - 3) + ' ' + Zc(a.z) + ' h6 M' + X(a.x) + ' ' + (+Zc(a.z) - 3) + ' v6" stroke="#ff7070" stroke-width="2.2"/>');
  }
  L.spawns.forEach((s, i) => { if (inL(s)) o.push('<circle cx="' + X(s.x) + '" cy="' + Zc(s.z) + '" r="9" fill="none" stroke="#50ff90" stroke-width="2"/><text x="' + X(s.x) + '" y="' + (+Zc(s.z) + 3.5) + '" font-size="10" text-anchor="middle" fill="#50ff90" font-weight="700">' + (i + 1) + '</text>'); });
  for (const e of L.extracts) if (inL(e)) {
    const c = e.kind === 'sky' ? '#fff2c0' : e.kind === 'sluice' ? '#b070ff' : '#ffb040';
    o.push('<circle cx="' + X(e.x) + '" cy="' + Zc(e.z) + '" r="' + (e.r * S + 4) + '" fill="' + c + '" fill-opacity="0.18" stroke="' + c + '" stroke-width="2.5"/><text x="' + X(e.x) + '" y="' + (+Zc(e.z) - e.r * S - 9) + '" font-size="13" text-anchor="middle" fill="' + c + '" font-weight="700">⇧ ' + e.name + '</text>');
  }
  // 分区名
  if (layer > 0) for (let i = 0; i < 9; i++) { const q = ZONES[i]; o.push('<text x="' + X((q.x0 + q.x1) / 2) + '" y="' + Zc(layer === 1 ? (q.id === 'C' ? q.z0 + 5 : q.z0 + 4.5) : q.z0 + 4.5) + '" font-size="' + (layer === 1 ? 17 : 13) + '" text-anchor="middle" fill="' + q.color + '" fill-opacity="' + (layer === 1 ? 0.95 : 0.55) + '" font-weight="700" letter-spacing="3" stroke="#0d0f14" stroke-width="' + (layer === 1 ? 5 : 3) + '" stroke-linejoin="round" paint-order="stroke">' + q.name + '</text>'); }
  for (const p of L.pois) if (p.layer === layer) o.push('<text x="' + X(p.x) + '" y="' + (+Zc(p.z) + 4) + '" font-size="11" text-anchor="middle" fill="#e8ecf4" stroke="#0d0f14" stroke-width="2.5" paint-order="stroke">' + p.name + '</text>');
  // 标题 / 指北 / 比例尺
  o.push('<text x="14" y="26" font-size="19" fill="#f0e6d0" font-weight="700">烛阴井 · 第七层 —— ' + LAYER_NAMES[layer] + '</text>');
  o.push('<g transform="translate(' + (W - 44) + ' 46)"><path d="M0 -26 L9 8 L0 2 L-9 8 Z" fill="#f0e6d0"/><text y="24" font-size="13" text-anchor="middle" fill="#f0e6d0">北</text></g>');
  o.push('<g transform="translate(16 ' + (W - 22) + ')"><rect width="' + (20 * S) + '" height="5" fill="#f0e6d0"/><rect width="' + (10 * S) + '" height="5" fill="#8a8f9a"/><text x="' + (20 * S + 8) + '" y="7" font-size="12" fill="#f0e6d0">20 m</text></g>');
  o.push('</svg>');
  return o.join('\n');
}
for (let l = 0; l < 3; l++) fs.writeFileSync(path.join(outDir, 'map_L' + l + '.svg'), svgLayer(l));
console.log('maps written to', outDir);
