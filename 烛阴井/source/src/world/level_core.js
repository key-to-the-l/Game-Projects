// 外壳墙体 + 中央「瞳井」 + 地下「根渠」
import { F_MOVE, F_SHOT, F_ALL, Y_UNDER, Y_SLAB } from './levelkit.js';

export function buildShell(K) {
  const T = 1.2, H = 12;
  const gate = () => [
    { a: -4, b: -1.5, holes: [[0, 4.4]], frame: false },
    { a: -1.5, b: 1.5, holes: [[0, 4.4], [5, 7.8]], frame: false },
    { a: 1.5, b: 4, holes: [[0, 4.4]], frame: false },
  ];
  // —— 瞳井四壁（高 34m 的竖井）——
  K.wallX(-24, -24.6, 24.6, 0, 34, T, 'concD', [{ a: -17.2, b: -14.8, holes: [[0, 2.8]] }, ...gate()]);
  K.wallX(24, -24.6, 24.6, 0, 34, T, 'concD', [...gate(), { a: 14.8, b: 17.2, holes: [[0, 2.8]] }]);
  K.wallZ(24, -23.4, 23.4, 0, 34, T, 'concD', [{ a: -17.2, b: -14.8, holes: [[0, 2.8]] }, ...gate()]);
  K.wallZ(-24, -23.4, 23.4, 0, 34, T, 'concD', [...gate(), { a: 14.8, b: 17.2, holes: [[0, 2.8]] }]);
  // 城门中柱 + 门楣装饰
  K.B(-0.6, 0, -24.6, 0.6, 4.4, -23.4, 'trim'); K.B(-0.6, 0, 23.4, 0.6, 4.4, 24.6, 'trim');
  K.B(23.4, 0, -0.6, 24.6, 4.4, 0.6, 'trim'); K.B(-24.6, 0, -0.6, -23.4, 4.4, 0.6, 'trim');
  for (const s of [-1, 1]) {
    // 门垛比洞口收进 6cm、门楣压低 6cm：把墙体断面包住，不与墙面共面
    K.D(-4.3, 0, s * 24 - 0.75, -3.94, 4.7, s * 24 + 0.75, 'trim'); K.D(3.94, 0, s * 24 - 0.75, 4.3, 4.7, s * 24 + 0.75, 'trim');
    K.D(-3.94, 4.34, s * 24 - 0.72, 3.94, 4.7, s * 24 + 0.72, 'hazard');
    K.D(s * 24 - 0.75, 0, -4.3, s * 24 + 0.75, 4.7, -3.94, 'trim'); K.D(s * 24 - 0.75, 0, 3.94, s * 24 + 0.75, 4.7, 4.3, 'trim');
    K.D(s * 24 - 0.72, 4.34, -3.94, s * 24 + 0.72, 4.7, 3.94, 'hazard');
  }
  // 竖井内壁环形肋带
  for (const y of [11.5, 19, 26.5]) {
    K.D(-23.4, y, -23.4, 23.4, y + 0.8, -22.8, 'steel'); K.D(-23.4, y, 22.8, 23.4, y + 0.8, 23.4, 'steel');
    K.D(-23.4, y, -22.8, -22.8, y + 0.8, 22.8, 'steel'); K.D(22.8, y, -22.8, 23.4, y + 0.8, 22.8, 'steel');
  }
  // 竖井四角巨柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.D(sx * 23.4 - 1.2, 5, sz * 23.4 - 1.2, sx * 23.4 + 1.2, 34, sz * 23.4 + 1.2, 'concD');

  // —— 分区之间的隔墙 ——
  K.wallZ(-24, -78.6, -24.6, 0, H, T, 'conc', [K.door(-64, -60, 3.4), K.door(-34, -31), K.doorAt(-49.5, -47.5, 5)]);
  K.wallZ(24, -78.6, -24.6, 0, H, T, 'conc', [K.door(-56, -50, 4.2), K.door(-32, -29)]);
  K.wallZ(-24, 24.6, 78.6, 0, H, T, 'conc', [K.door(30, 33), K.door(58, 62, 3.4)]);
  K.wallZ(24, 24.6, 78.6, 0, H, T, 'conc', [K.door(28, 31), K.door(60, 64, 3.4), K.doorAt(46, 48, 5)]);
  K.wallX(-24, -78.6, -24.6, 0, H, T, 'conc', [K.door(-36, -32, 3.4), K.door(-52, -49), K.doorAt(-69, -67, 5)]);
  K.wallX(-24, 24.6, 78.6, 0, H, T, 'conc', [K.door(30, 34, 3.4), K.door(57, 60)]);
  K.wallX(24, -78.6, -24.6, 0, H, T, 'conc', [K.door(-36, -32, 3.4), K.door(-52, -49)]);
  K.wallX(24, 24.6, 78.6, 0, H, T, 'conc', [K.door(40, 43), K.door(62, 66, 3.4), K.doorAt(50, 52, 5)]);
  // —— 外墙 ——
  K.wallX(-78, -24.6, 24.6, 0, H, T, 'conc'); K.wallX(78, -24.6, 24.6, 0, H, T, 'conc');
  K.wallZ(78, -24.6, 24.6, 0, H, T, 'conc'); K.wallZ(-78, -24.6, 24.6, 0, H, T, 'conc');
  K.wallX(-70, -70.6, -24.6, 0, H, T, 'conc'); K.wallX(-70, 24.6, 70.6, 0, H, T, 'conc');
  K.wallX(70, -70.6, -24.6, 0, H, T, 'conc'); K.wallX(70, 24.6, 70.6, 0, H, T, 'conc');
  K.wallZ(-70, -70.6, -24.6, 0, H, T, 'conc'); K.wallZ(-70, 24.6, 70.6, 0, H, T, 'conc');
  K.wallZ(70, -70.6, -24.6, 0, H, T, 'conc'); K.wallZ(70, 24.6, 70.6, 0, H, T, 'conc');
}

export function buildCenter(K) {
  const Z = 'C';
  K.slab(-24, -24, 24, 24, 0, 1.6, 'tile', [
    { x0: -11, z0: -11, x1: 11, z1: 11 },
    { x0: -23.4, z0: -20, x1: -21.4, z1: -8 },
    { x0: 21.4, z0: 8, x1: 23.4, z1: 20 },
  ]);
  // 烛芯台：悬在井口正中的孤岛，东西两桥
  K.B(-4, -0.6, -4, 4, 0, 4, 'tile');
  K.B(-2.5, Y_UNDER, -2.5, 2.5, -0.6, 2.5, 'concD');
  K.D(-3.1, -1.4, -3.1, 3.1, -0.6, 3.1, 'trim');
  K.B(4, -0.4, -1.5, 11, 0, 1.5, 'plate'); K.B(-11, -0.4, -1.5, -4, 0, 1.5, 'plate');
  for (const s of [-1, 1]) { K.railX(s * 1.46, 4, 11, 0); K.railX(s * 1.46, -11, -4, 0); }
  K.B(-0.7, 0, -0.7, 0.7, 0.95, 0.7, 'trim');
  K.B(-4, 0, -4, 4, 1.0, -3.6, 'concD'); K.B(-4, 0, 3.6, 4, 1.0, 4, 'concD');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.B(sx * 3.5 - 0.3, 0, sz * 2.2 - 0.3, sx * 3.5 + 0.3, 2.4, sz * 2.2 + 0.3, 'concD');
  // 井沿矮墙（留出东西桥口、南北“坠口”）
  for (const s of [-1, 1]) {
    K.B(-11.5, 0, s * 11.25 - 0.25, -2, 1.0, s * 11.25 + 0.25, 'concD'); K.B(2, 0, s * 11.25 - 0.25, 11.5, 1.0, s * 11.25 + 0.25, 'concD');
    K.B(s * 11.25 - 0.25, 0, -11.5, s * 11.25 + 0.25, 1.0, -1.5, 'concD'); K.B(s * 11.25 - 0.25, 0, 1.5, s * 11.25 + 0.25, 1.0, 11.5, 'concD');
    K.D(-2, 0, s * 11.25 - 0.3, 2, 0.04, s * 11.25 + 0.3, 'hazard');
  }
  // 上环回廊 y=5
  K.B(-19, 4.7, -19, 19, 5, -13, 'grate'); K.B(-19, 4.7, 13, 19, 5, 19, 'grate');
  K.B(-19, 4.7, -13, -13, 5, 13, 'grate'); K.B(13, 4.7, -13, 19, 5, 13, 'grate');
  K.railX(-19, -19, 19, 5, [[-1.5, 1.5], [16, 19]]); K.railX(19, -19, 19, 5, [[-1.5, 1.5], [-19, -16]]);
  K.railZ(-19, -19, 19, 5, [[-1.5, 1.5]]); K.railZ(19, -19, 19, 5, [[-1.5, 1.5]]);
  K.railX(-13, -13, 13, 5, [[-1.5, 1.5]]); K.railX(13, -13, 13, 5, [[-1.5, 1.5]]);
  K.railZ(-13, -13, 13, 5); K.railZ(13, -13, 13, 5);
  // 跳台（伸向井心）
  K.B(-1.5, 4.7, -13, 1.5, 5, -8.5, 'grate'); K.B(-1.5, 4.7, 8.5, 1.5, 5, 13, 'grate');
  for (const s of [-1, 1]) { K.railZ(s * 1.46, -13, -8.5, 5); K.railZ(s * 1.46, 8.5, 13, 5); }
  // 回廊 → 四门上方的廊桥（各区自行接续）
  K.B(-1.5, 4.7, -23.4, 1.5, 5, -19, 'grate'); K.B(-1.5, 4.7, 19, 1.5, 5, 23.4, 'grate');
  K.B(-23.4, 4.7, -1.5, -19, 5, 1.5, 'grate'); K.B(19, 4.7, -1.5, 23.4, 5, 1.5, 'grate');
  for (const s of [-1, 1]) {
    K.railZ(s * 1.46, -23.4, -19, 5); K.railZ(s * 1.46, 19, 23.4, 5);
    K.railX(s * 1.46, -23.4, -19, 5); K.railX(s * 1.46, 19, 23.4, 5);
  }
  // 扶壁柱（托着回廊）
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.pillar(sx * 16, sz * 16, 0, 4.7, 3, 'concD');
  // 楼梯：主层 → 回廊（东北 / 西南）
  K.stairs(6, -22.4, 0, 5, 'e', 2);
  K.B(16, 4.7, -23.4, 19, 5, -19, 'grate'); K.railZ(19, -23.4, -19, 5); K.railZ(16, -21.4, -19, 5);
  K.stairs(-6, 22.4, 0, 5, 'w', 2);
  K.B(-19, 4.7, 19, -16, 5, 23.4, 'grate'); K.railZ(-19, 19, 23.4, 5); K.railZ(-16, 19, 21.4, 5);
  // 楼梯：主层 → 根渠（西北 / 东南）
  K.stairs(-22.4, -20, Y_UNDER, 0, 's', 2, { solid: true, mat: 'conc', rails: false });
  K.railZ(-21.4, -20, -8.6, 0); K.railX(-20, -23.4, -21.4, 0);
  K.B(-21.4, Y_UNDER, -20, -21.15, Y_SLAB, -8, 'brick'); K.B(-23.4, Y_SLAB, -20, -23, 0, -8, 'concD');   // 根渠一侧的梯墙：楼梯只能从梯口上，不能从侧面“蹭”上半米高的台阶
  K.stairs(22.4, 20, Y_UNDER, 0, 'n', 2, { solid: true, mat: 'conc', rails: false });
  K.railZ(21.4, 8.6, 20, 0); K.railX(20, 21.4, 23.4, 0);
  K.B(21.15, Y_UNDER, 8, 21.4, Y_SLAB, 20, 'brick'); K.B(23, Y_SLAB, 8, 23.4, 0, 20, 'concD');   // 靠墙一侧补齐到地面，梯井侧壁上下一条线
  // 环形地面掩体
  const cov = [[-8, -18], [9.5, -17], [18, -7], [17.5, 5], [8, 18], [-9.5, 17], [-18, 7], [-17.5, -6]];
  cov.forEach(([x, z], i) => { if (i % 2 === 0) K.crates(x, z, 0, 3); else K.B(x - 1.6, 0, z - 0.4, x + 1.6, 1.15, z + 0.4, 'concD'); });
  K.B(-20.5, 0, 20.2, -17.5, 1.3, 21, 'concD'); K.B(17.5, 0, -21, 20.5, 1.3, -20.2, 'concD');
  // 灯
  K.lamp(0, 4.3, -16, Z); K.lamp(0, 4.3, 16, Z); K.lamp(-16, 4.3, 0, Z); K.lamp(16, 4.3, 0, Z);
  K.lamp(-22.6, 3.2, -22.6, Z, 'wall'); K.lamp(22.6, 3.2, 22.6, Z, 'wall'); K.lamp(22.6, 3.2, -22.6, Z, 'wall'); K.lamp(-22.6, 3.2, 22.6, Z, 'wall');
  K.lamp(-22.6, 8.2, 0, Z, 'strip'); K.lamp(22.6, 8.2, 0, Z, 'strip'); K.lamp(0, 8.2, -22.6, Z, 'strip'); K.lamp(0, 8.2, 22.6, Z, 'strip');
  // 战利品
  K.ember(0, 1.0, 0, 'wick', Z);
  K.ember(0, 5, -9.3, 'sun', Z); K.ember(0, 5, 9.3, 'sun', Z);
  K.ember(-20, 0, -4, 'pile', Z); K.ember(20.5, 0, -19, 'pile', Z); K.ember(-13.5, 0, 21.5, 'pile', Z); K.ember(13, 5, 16.5, 'vein', Z);
  K.ammo(-17, 0, -21.5, Z); K.heal(21, 0, 3, Z);
  K.L.breakers.push({ x: -14.38, y: 1.4, z: 16, zone: Z, dir: 'e' });
  K.dock(-16, 5, -16, Z); K.dock(16, 5, 16, Z); K.dock(-19, 0, 12, Z); K.dock(19, 0, -12, Z);
  K.L.extracts.push({ id: 'wick', kind: 'wick', name: '烛芯直升', x: 0, y: 0, z: 2.2, r: 3.2, zone: Z });
  K.sign(0, 9.0, -23.38, 's', '长明炉', { sub: '北 · FOUNDRY', w: 7, h: 1.6 });
  K.sign(0, 9.0, 23.38, 'n', '镜池', { sub: '南 · CISTERN', w: 7, h: 1.6 });
  K.sign(23.38, 9.0, 0, 'w', '不夜集', { sub: '东 · BAZAAR', w: 7, h: 1.6 });
  K.sign(-23.38, 9.0, 0, 'e', '万卷窟', { sub: '西 · ARCHIVE', w: 7, h: 1.6 });
  K.sign(-22.4, 2.6, -7.2, 's', '↓ 根渠', { w: 1.8, h: 0.6, style: 'warn' });
  K.sign(22.4, 2.6, 7.2, 'n', '↓ 根渠', { w: 1.8, h: 0.6, style: 'warn' });
  K.poi(0, 0, '烛芯台');
}

// ———————————————————— 根渠（地下层）————————————————————
export function buildUnder(K, dropHoles) {
  const Z = 'U';
  const G = 168, OFF = 84;
  const open = new Uint8Array(G * G);
  const rects = [];
  const carve = (x0, z0, x1, z1, noCeil = false) => {
    rects.push({ x0, z0, x1, z1, noCeil });
    for (let iz = Math.floor(z0) + OFF; iz < Math.ceil(z1) + OFF; iz++)
      for (let ix = Math.floor(x0) + OFF; ix < Math.ceil(x1) + OFF; ix++) open[iz * G + ix] = 1;
  };
  // 井底
  carve(-11, -11, 11, 11, true);
  carve(-2, -14, 2, -11); carve(-2, 11, 2, 14); carve(-14, -2, -11, 2); carve(11, -2, 14, 2);
  // 内环渠
  carve(-23, -23, 23, -14); carve(-23, 14, 23, 23); carve(-23, -14, -14, 14); carve(14, -14, 23, 14);
  // 四条辐道
  carve(-2.5, -52, 2.5, -23); carve(-2.5, 23, 2.5, 52); carve(23, -2.5, 44, 2.5); carve(-44, -2.5, -23, 2.5);
  // 四座窖室（各在一个大区正下方）
  carve(-8, -77, 22, -52); carve(44, -12, 70, 12); carve(-8, 52, 22, 76); carve(-70, -12, -44, 12);
  // 四角梯厅
  carve(-58, -70, -42, -58); carve(52, -62, 70, -48); carve(42, 58, 58, 70); carve(-70, 48, -52, 62);
  // 楼梯井
  carve(-44, -70, -32, -67, true); carve(67, -50, 70, -38, true); carve(32, 67, 44, 70, true); carve(-70, 38, -67, 50, true);
  // 外环渠
  carve(-42, -66, -8, -62); carve(-56, -58, -52, -12);
  carve(22, -58, 52, -54); carve(58, -48, 62, -12);
  carve(52, 12, 56, 58); carve(22, 62, 42, 66);
  carve(-52, 56, -8, 60); carve(-64, 12, -60, 48);
  // 暗渠闸（撤离点）
  carve(60, -76, 72, -66); carve(64, -66, 68, -62);
  carve(-72, 66, -60, 76); carve(-68, 62, -64, 66);
  // 壁龛 / 巢穴 / 死胡同
  carve(-34, -62, -28, -55); carve(30, -54, 36, -47); carve(-34, 60, -28, 67); carve(28, 55, 34, 62);
  carve(-52, -40, -45, -34); carve(62, -30, 68, -24); carve(45, 30, 52, 36); carve(-68, 26, -64, 32);
  carve(2.5, -40, 9, -34); carve(-9, 34, -2.5, 40); carve(30, 2.5, 36, 9); carve(-36, -9, -30, -2.5);

  // 生成墙体：紧邻开挖格的实心格，贪心合并成盒子
  const wallc = new Uint8Array(G * G);
  for (let iz = 1; iz < G - 1; iz++) for (let ix = 1; ix < G - 1; ix++) {
    if (open[iz * G + ix]) continue;
    let near = false;
    for (let dz = -1; dz <= 1 && !near; dz++) for (let dx = -1; dx <= 1; dx++) if (open[(iz + dz) * G + ix + dx]) { near = true; break; }
    if (near) wallc[iz * G + ix] = 1;
  }
  const used = new Uint8Array(G * G);
  for (let iz = 0; iz < G; iz++) for (let ix = 0; ix < G; ix++) {
    if (!wallc[iz * G + ix] || used[iz * G + ix]) continue;
    let w = 1; while (ix + w < G && wallc[iz * G + ix + w] && !used[iz * G + ix + w]) w++;
    let h = 1;
    outer: for (; iz + h < G; h++) { for (let k = 0; k < w; k++) if (!wallc[(iz + h) * G + ix + k] || used[(iz + h) * G + ix + k]) break outer; }
    for (let a = 0; a < h; a++) for (let k = 0; k < w; k++) used[(iz + a) * G + ix + k] = 1;
    K.B(ix - OFF, Y_UNDER, iz - OFF, ix - OFF + w, Y_SLAB, iz - OFF + h, 'brick', { tag: 'uwall' });
  }
  // 地面 + 顶板
  K.B(-84, Y_UNDER - 1, -84, 84, Y_UNDER, 84, 'rockfloor');
  // 顶板：按格子贪心合并成互不重叠的板块（原先按开挖矩形各铺一块，交叠处两层板共面，会闪）
  {
    const ceil = new Uint8Array(G * G);
    for (const r of rects) if (!r.noCeil) for (let iz = Math.floor(r.z0) + OFF; iz < Math.ceil(r.z1) + OFF; iz++) for (let ix = Math.floor(r.x0) + OFF; ix < Math.ceil(r.x1) + OFF; ix++) ceil[iz * G + ix] = 1;
    for (const r of rects) if (r.noCeil) for (let iz = Math.floor(r.z0) + OFF; iz < Math.ceil(r.z1) + OFF; iz++) for (let ix = Math.floor(r.x0) + OFF; ix < Math.ceil(r.x1) + OFF; ix++) ceil[iz * G + ix] = 0;
    const cu = new Uint8Array(G * G);
    // 两座通主层的楼梯井也要在顶板上开洞（原先顶板把楼梯井盖住了，从上面看楼梯像是插进一块板里）
    const ceilHoles = [...dropHoles, { x0: -23.4, z0: -20, x1: -21.4, z1: -8 }, { x0: 21.4, z0: 8, x1: 23.4, z1: 20 }];
    for (let iz = 0; iz < G; iz++) for (let ix = 0; ix < G; ix++) {
      if (!ceil[iz * G + ix] || cu[iz * G + ix]) continue;
      let w = 1; while (ix + w < G && ceil[iz * G + ix + w] && !cu[iz * G + ix + w]) w++;
      let h = 1;
      outer2: for (; iz + h < G; h++) { for (let k = 0; k < w; k++) if (!ceil[(iz + h) * G + ix + k] || cu[(iz + h) * G + ix + k]) break outer2; }
      for (let a = 0; a < h; a++) for (let k = 0; k < w; k++) cu[(iz + a) * G + ix + k] = 1;
      K.slab(ix - OFF, iz - OFF, ix - OFF + w, iz - OFF + h, Y_SLAB + 0.001, 0.12, 'concD', ceilHoles, { f: 0, shadow: false });
    }
  }

  // 井底：烛泪池（发光的液态光）与立柱
  K.L.water.push({ x0: -8, z0: -8, x1: 8, z1: 8, y: Y_UNDER + 0.06, kind: 'tears' });
  K.lamp(0, Y_UNDER + 0.6, 5.5, Z, 'furnace', { color: 0xffb040, r: 13, p: 0.28 });
  K.lamp(0, Y_UNDER + 0.6, -5.5, Z, 'furnace', { color: 0xffb040, r: 13, p: 0.28 });
  for (const [x, z] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) K.pillar(x, z, Y_UNDER, Y_UNDER + 3.2, 1.6, 'concD');
  K.B(-9.5, Y_UNDER, -0.6, -6.5, Y_UNDER + 1.1, 0.6, 'concD'); K.B(6.5, Y_UNDER, -0.6, 9.5, Y_UNDER + 1.1, 0.6, 'concD');
  K.ember(5.5, Y_UNDER, -5.2, 'vein', Z); K.ember(-5.5, Y_UNDER, 5.2, 'vein', Z); K.ember(-5.2, Y_UNDER, -5.6, 'bloom', Z); K.ember(5.4, Y_UNDER, 5.4, 'cache', Z);
  K.poi(0, 0, '井底 · 烛泪池', 0);

  // 内环：柱列与残骸
  for (const [x, z] of [[-18.5, -18.5], [18.5, -18.5], [-18.5, 18.5], [18.5, 18.5], [0, -18.5], [0, 18.5], [-18.5, 0], [18.5, 0]]) K.pillar(x, z, Y_UNDER, Y_SLAB, 1.4, 'brick');
  K.crates(-10, -19, Y_UNDER, 2); K.crates(11, 19.5, Y_UNDER, 3); K.crates(19.5, -9, Y_UNDER, 2); K.crates(-19.5, 9, Y_UNDER, 2);
  K.L.breakers.push({ x: 8, y: Y_UNDER + 1.4, z: -22.9, zone: Z, dir: 's' });
  // 窖室内部
  const hall = (x0, z0, x1, z1, name) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const fx of [0.25, 0.75]) for (const fz of [0.28, 0.72]) K.pillar(x0 + (x1 - x0) * fx, z0 + (z1 - z0) * fz, Y_UNDER, Y_SLAB, 1.6, 'brick');
    K.nest(cx, Y_UNDER, cz, Z, { big: true });
    K.lamp(cx, Y_SLAB - 0.5, cz, Z, 'red');
    K.poi(cx, cz, name, 0);
  };
  hall(-8, -77, 22, -52, '熔渣窖'); hall(44, -12, 70, 12, '枯井窖'); hall(-8, 52, 22, 76, '泄水窖'); hall(-70, -12, -44, 12, '藏经窖');
  // 熔渣窖
  K.ember(18, Y_UNDER, -56, 'vein', Z); K.ember(-5, Y_UNDER, -74, 'bloom', Z); K.ember(4, Y_UNDER, -60, 'pile', Z); K.crates(12, -70, Y_UNDER, 3);
  K.B(13, Y_UNDER, -77, 21, Y_UNDER + 0.5, -72, 'slag'); K.B(15, Y_UNDER + 0.5, -77, 20, Y_UNDER + 0.9, -73.5, 'slag');
  // 枯井窖
  K.ember(66, Y_UNDER, 8, 'vein', Z); K.ember(48, Y_UNDER, -9, 'bloom', Z); K.ember(60, Y_UNDER, -2, 'pile', Z); K.crates(50, 8, Y_UNDER, 2);
  K.B(53.2, Y_UNDER, -6.3, 57.3, Y_UNDER + 0.45, -2.2, 'brick');
  // 泄水窖
  K.ember(-4, Y_UNDER, 72, 'vein', Z); K.ember(4, Y_UNDER, 56, 'bloom', Z); K.ember(19, Y_UNDER, 60, 'pile', Z); K.crates(-3, 60, Y_UNDER, 3);
  K.L.water.push({ x0: 10, z0: 64, x1: 22, z1: 76, y: Y_UNDER + 0.05, kind: 'puddle' });
  // 藏经窖
  K.ember(-66, Y_UNDER, -8, 'vein', Z); K.ember(-48, Y_UNDER, 9, 'bloom', Z); K.ember(-60, Y_UNDER, 6, 'cache', Z); K.crates(-64, 4, Y_UNDER, 3);
  for (const z of [-9, -5.5, 5.5, 9]) K.B(-62, Y_UNDER, z - 0.6, -50, Y_UNDER + 2.4, z + 0.6, 'books', { tint: 0x6a5a4a });
  // 四角梯厅
  K.nest(-50, Y_UNDER, -64, Z); K.nest(61, Y_UNDER, -55, Z); K.nest(50, Y_UNDER, 64, Z); K.nest(-61, Y_UNDER, 55, Z);
  K.lamp(-50, Y_SLAB - 0.5, -64, Z, 'red'); K.lamp(61, Y_SLAB - 0.5, -55, Z, 'red'); K.lamp(50, Y_SLAB - 0.5, 64, Z, 'red'); K.lamp(-61, Y_SLAB - 0.5, 55, Z, 'red');
  K.crates(-55, -61, Y_UNDER, 2); K.crates(56, -59, Y_UNDER, 3); K.crates(46, 61, Y_UNDER, 2); K.crates(-56, 59, Y_UNDER, 3);
  // 壁龛里的东西
  const niche = [[-31, -58.5, 'bloom'], [33, -50.5, 'vein'], [-31, 63.5, 'vein'], [31, 58.5, 'bloom'], [-48.5, -37, 'cache'], [65, -27, 'bloom'], [48.5, 33, 'cache'], [-66, 29, 'bloom'], [6, -37, 'vein'], [-6, 37, 'vein'], [33, 6, 'bloom'], [-33, -6, 'pile']];
  for (const [x, z, k] of niche) { K.ember(x, Y_UNDER, z, k, Z); K.lamp(x, Y_UNDER + 1.2, z + 0.8, Z, 'bio'); }
  K.nest(-48.5, Y_UNDER, -36, Z); K.nest(48.5, Y_UNDER, 32, Z); K.nest(33, Y_UNDER, -49, Z); K.nest(-31, Y_UNDER, 62, Z);
  // 辐道与外环的应急灯、菌光
  const reds = [[0, -30], [0, -45], [0, 30], [0, 45], [30, 0], [40, 0], [-30, 0], [-40, 0], [-25, -64], [38, -56], [60, -30], [54, 35], [32, 64], [-30, 58], [-62, 30], [-54, -35], [-18.5, -18.5], [18.5, 18.5], [18.5, -18.5], [-18.5, 18.5]];
  for (const [x, z] of reds) K.lamp(x, Y_SLAB - 0.45, z, Z, 'red');
  const bios = [[-12, -64], [45, -56], [60, -20], [54, 48], [28, 64], [-40, 58], [-62, 20], [-54, -48], [1.8, -38], [-1.8, 38], [36, 1.8], [-36, -1.8], [12, -66], [58, 6], [8, 66], [-58, -6]];
  for (const [x, z] of bios) { K.lamp(x, Y_UNDER + 0.8, z, Z, 'bio'); K.L.plants.push({ x, y: Y_UNDER, z, kind: 'fungus', s: 1 }); }
  // 外环杂物
  for (const [x, z] of [[-20, -64.8], [-21, -63.4], [40, -57], [59, -40], [55.2, 40], [-40, 59.2], [-63, 40]]) K.barrel(x, z, Y_UNDER);
  K.ammo(0.5, Y_UNDER, -50, Z); K.ammo(-0.5, Y_UNDER, 50, Z); K.heal(42, Y_UNDER, 0.8, Z); K.heal(-42, Y_UNDER, -0.8, Z);
  // 暗渠闸撤离点
  K.L.extracts.push({ id: 'sluiceA', kind: 'sluice', name: '暗渠闸 · 甲', x: 66, y: Y_UNDER, z: -72, r: 3.2, zone: Z });
  K.L.extracts.push({ id: 'sluiceB', kind: 'sluice', name: '暗渠闸 · 乙', x: -66, y: Y_UNDER, z: 72, r: 3.2, zone: Z });
  K.B(61, Y_UNDER, -76, 71, Y_UNDER + 0.12, -74.5, 'hazard', { f: 0 }); K.B(-71, Y_UNDER, 74.5, -61, Y_UNDER + 0.12, 76, 'hazard', { f: 0 });
  K.sign(66, Y_UNDER + 3.3, -75.95, 's', '暗渠闸 · 甲', { sub: '闭目时开闸', w: 5, h: 1.1, style: 'warn' });
  K.sign(-66, Y_UNDER + 3.3, 75.95, 'n', '暗渠闸 · 乙', { sub: '闭目时开闸', w: 5, h: 1.1, style: 'warn' });
  K.poi(66, -71, '暗渠闸·甲', 0); K.poi(-66, 71, '暗渠闸·乙', 0);
}
