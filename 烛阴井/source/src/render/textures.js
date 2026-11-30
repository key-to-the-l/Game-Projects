// 程序化 PBR 贴图：全部在浏览器里现算（颜色 / 法线 / 粗糙度+金属度），不依赖任何外部图片
import * as THREE from 'three';

function hashP(x, y, per, seed) {
  x = ((x % per) + per) % per; y = ((y % per) + per) % per;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// 可平铺的 value noise
function pn(x, y, per, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hashP(xi, yi, per, seed), b = hashP(xi + 1, yi, per, seed), c = hashP(xi, yi + 1, per, seed), d = hashP(xi + 1, yi + 1, per, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(u, v, per, oct = 5, seed = 0) {
  let s = 0, a = 0.5, n = 0, f = per;
  for (let i = 0; i < oct; i++) { s += a * pn(u * f, v * f, f, seed + i * 17); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const fr = (x) => x - Math.floor(x);

// 每种贴图：f(u,v,o) 往 o 里写 h(高度) c(灰度或 rgb) r(粗糙) m(金属)
const KINDS = {
  conc(u, v, o) {
    const n = pfbm(u, v, 4, 6, 1), n2 = pfbm(u, v, 16, 4, 5), st = pfbm(u, v * 0.25, 3, 4, 9);
    const gu = Math.abs(fr(u * 2) - 0.5), gv = Math.abs(fr(v * 2) - 0.5);
    const seam = Math.min(ss(0.492, 0.5, 0.5 - Math.min(gu, gv) + 0.492) , 1);
    const sd = Math.min(gu, gv), groove = 1 - ss(0.0, 0.012, sd);
    const hx = fr(u * 2) - 0.5, hy = fr(v * 2) - 0.5;
    let hole = 0;
    for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) hole = Math.max(hole, 1 - ss(0.012, 0.022, Math.hypot(hx - a, hy - b)));
    // 麻面小坑：原先又大又深，打上法线后整面墙像“豹纹”；现在缩小、变浅、变稀，只留一点混凝土的颗粒感
    const pit = ss(0.8, 0.88, pfbm(u, v, 96, 2, 3));
    o.h = n * 0.34 + n2 * 0.1 - groove * 0.5 - hole * 0.6 - pit * 0.07;
    const g = 0.5 + (n - 0.5) * 0.3 + (n2 - 0.5) * 0.13 - ss(0.5, 0.75, st) * 0.1 - groove * 0.22 - hole * 0.3 - pit * 0.03;
    o.c0 = g * 1.0; o.c1 = g * 0.985; o.c2 = g * 0.96;
    o.r = 0.86 - ss(0.5, 0.8, st) * 0.22 + (n2 - 0.5) * 0.15; o.m = 0;
  },
  plaster(u, v, o) {
    const n = pfbm(u, v, 5, 6, 21), n2 = pfbm(u, v, 24, 3, 25), cr = Math.abs(pfbm(u, v, 6, 5, 29) - 0.5);
    // 剥落的灰皮：面积减小、边缘放软、颜色只比墙面深一点（原先像一块块黑斑）
    const crack = 1 - ss(0.0, 0.012, cr), peel = ss(0.66, 0.74, pfbm(u, v, 5, 5, 33));
    o.h = n * 0.3 + n2 * 0.1 - crack * 0.22 - peel * 0.16;
    const g = 0.62 + (n - 0.5) * 0.22 - crack * 0.16 - peel * 0.1;
    o.c0 = g; o.c1 = g * 0.97; o.c2 = g * 0.92; o.r = 0.9; o.m = 0;
  },
  tile(u, v, o) {
    const T = 4, tu = u * T, tv = v * T, iu = Math.floor(tu), iv = Math.floor(tv), fu = fr(tu), fv = fr(tv);
    const e = Math.min(fu, 1 - fu, fv, 1 - fv), grout = 1 - ss(0.012, 0.03, e);
    const id = hashP(iu, iv, T, 3), n = pfbm(u, v, 8, 5, 7), dirt = pfbm(u, v, 3, 5, 11);
    const cr = (id > 0.8) ? 1 - ss(0, 0.01, Math.abs(pfbm(u, v, 10, 4, 13 + iu) - 0.5)) : 0;
    o.h = (1 - grout) * (0.6 + ss(0.03, 0.06, e) * 0.1) + n * 0.06 - cr * 0.25;
    const g = mix(0.5 + (id - 0.5) * 0.16 + (n - 0.5) * 0.1, 0.16, grout) - ss(0.5, 0.8, dirt) * 0.14 - cr * 0.15;
    o.c0 = g; o.c1 = g * 0.99; o.c2 = g * 0.97;
    o.r = mix(0.22 + ss(0.45, 0.8, dirt) * 0.4 + (n - 0.5) * 0.1, 0.9, grout); o.m = 0;
  },
  plate(u, v, o) {
    // 花纹钢板
    const T = 10, a = (u + v) * T, b = (u - v) * T;
    const ia = Math.floor(a), ib = Math.floor(b), fa = fr(a) - 0.5, fb = fr(b) - 0.5;
    const alt = ((ia + ib) & 1) === 0;
    const lx = alt ? fa : fb, ly = alt ? fb : fa;
    const loz = 1 - ss(0.5, 1.0, Math.abs(lx) / 0.36 + Math.abs(ly) / 0.11);
    const n = pfbm(u, v, 6, 5, 41), sc = pfbm(u * 0.2, v, 24, 3, 43), wear = pfbm(u, v, 3, 4, 47);
    o.h = loz * 0.55 + n * 0.08;
    const g = 0.42 + loz * 0.12 * ss(0.3, 0.6, wear) + (n - 0.5) * 0.14 + (sc - 0.5) * 0.06 - ss(0.55, 0.8, wear) * 0.12;
    o.c0 = g; o.c1 = g; o.c2 = g * 1.02;
    o.r = 0.5 - loz * 0.15 * ss(0.3, 0.6, wear) + ss(0.5, 0.8, wear) * 0.3; o.m = 1 - ss(0.6, 0.85, wear) * 0.6;
  },
  panel(u, v, o) {
    const T = 2, fu = fr(u * T), fv = fr(v * T), e = Math.min(fu, 1 - fu, fv, 1 - fv);
    const groove = 1 - ss(0.006, 0.018, e), bev = ss(0.018, 0.05, e);
    let riv = 0;
    for (const [a, b] of [[0.07, 0.07], [0.93, 0.07], [0.07, 0.93], [0.93, 0.93], [0.5, 0.07], [0.5, 0.93]]) riv = Math.max(riv, 1 - ss(0.016, 0.026, Math.hypot(fu - a, fv - b)));
    const br = pfbm(u * 0.1, v, 64, 3, 51), n = pfbm(u, v, 5, 5, 53), wear = pfbm(u, v, 3, 5, 57);
    const drip = ss(0.55, 0.9, pfbm(u, v * 0.15, 12, 3, 59)) * ss(0.3, 0.9, 1 - fv);
    o.h = bev * 0.4 - groove * 0.4 + riv * 0.5 + (br - 0.5) * 0.05;
    const g = 0.46 + (br - 0.5) * 0.1 + (n - 0.5) * 0.14 - groove * 0.3 + riv * 0.08 - drip * 0.14 - ss(0.6, 0.8, wear) * 0.1;
    o.c0 = g; o.c1 = g; o.c2 = g * 1.01;
    o.r = 0.42 + (br - 0.5) * 0.2 + drip * 0.3 + ss(0.6, 0.8, wear) * 0.25; o.m = 0.92 - drip * 0.4;
  },
  grate(u, v, o) {
    const T = 8, fu = fr(u * T), fv = fr(v * T);
    const bu = Math.abs(fu - 0.5), bv = Math.abs(fv - 0.5);
    const bar = Math.max(ss(0.3, 0.36, bu), ss(0.38, 0.44, bv));
    const n = pfbm(u, v, 8, 4, 61);
    o.h = bar * 0.9 + n * 0.05;
    const g = mix(0.02, 0.4 + (n - 0.5) * 0.2, bar);
    o.c0 = g; o.c1 = g; o.c2 = g * 1.03; o.r = mix(1, 0.45 + (n - 0.5) * 0.3, bar); o.m = bar;
  },
  brick(u, v, o) {
    const R = 16, C = 8, row = Math.floor(v * R), off = (row & 1) * 0.5;
    const bu = u * C + off, col = Math.floor(bu), fu = fr(bu), fv = fr(v * R);
    const e = Math.min(fu * 2, (1 - fu) * 2, fv, 1 - fv), mortar = 1 - ss(0.05, 0.12, e);
    const id = hashP(col, row, 64, 7), n = pfbm(u, v, 12, 5, 71), big = pfbm(u, v, 3, 4, 73);
    const chip = ss(0.7, 0.78, pfbm(u, v, 24, 3, 77)) * (1 - mortar);
    o.h = (1 - mortar) * (0.6 + (id - 0.5) * 0.2) + n * 0.15 - chip * 0.3;
    const base = 0.42 + (id - 0.5) * 0.22 + (n - 0.5) * 0.16 - ss(0.5, 0.8, big) * 0.12;
    const g = mix(base, 0.3 + (n - 0.5) * 0.1, mortar);
    o.c0 = g * mix(1.08, 1, mortar); o.c1 = g * mix(0.9, 0.98, mortar); o.c2 = g * mix(0.82, 0.95, mortar);
    o.r = 0.9; o.m = 0;
  },
  rock(u, v, o) {
    const n = pfbm(u, v, 4, 7, 81), rg = 1 - Math.abs(pfbm(u, v, 6, 5, 83) - 0.5) * 2, cr = 1 - ss(0, 0.015, Math.abs(pfbm(u, v, 5, 5, 87) - 0.5));
    const wet = ss(0.5, 0.7, pfbm(u, v, 3, 4, 89));
    o.h = n * 0.6 + rg * rg * 0.3 - cr * 0.4;
    const g = 0.36 + (n - 0.5) * 0.4 + (rg - 0.7) * 0.12 - cr * 0.18 - wet * 0.08;
    o.c0 = g; o.c1 = g * 0.97; o.c2 = g * 0.94; o.r = 0.92 - wet * 0.5; o.m = 0;
  },
  wood(u, v, o) {
    const PL = 4, pu = u * PL, ip = Math.floor(pu), fu = fr(pu);
    const id = hashP(ip, 0, PL, 5), gap = 1 - ss(0.012, 0.035, Math.min(fu, 1 - fu));
    const vo = v + id * 3.1, seg = Math.floor(vo * 2), fs2 = fr(vo * 2), end = 1 - ss(0.004, 0.012, Math.min(fs2, 1 - fs2));
    const grain = pfbm(u * 6, v * 0.35, 8, 5, 91 + ip), ring = Math.sin((grain * 9 + u * 30) * 3.0) * 0.5 + 0.5;
    const knot = ss(0.86, 0.9, pfbm(u, v, 9, 3, 95));
    let nail = 0; for (const a of [0.15, 0.85]) nail = Math.max(nail, 1 - ss(0.02, 0.035, Math.hypot((fu - a) * 0.25, (fs2 - 0.04) * 0.5)));
    o.h = 0.5 + ring * 0.12 + (grain - 0.5) * 0.2 - gap * 0.6 - end * 0.5 - knot * 0.1 + nail * 0.1;
    const g = 0.5 + (id - 0.5) * 0.2 + (ring - 0.5) * 0.12 + (grain - 0.5) * 0.25 - gap * 0.35 - end * 0.3 - knot * 0.2 - nail * 0.2;
    o.c0 = g * 1.1; o.c1 = g * 0.9; o.c2 = g * 0.72; o.r = 0.7 + (grain - 0.5) * 0.2; o.m = nail * 0.8;
  },
  corr(u, v, o) {
    const rib = Math.sin(u * Math.PI * 2 * 12), rb = rib * 0.5 + 0.5;
    const n = pfbm(u, v, 6, 5, 101), rust = ss(0.56, 0.7, pfbm(u, v, 4, 6, 103) + ss(0.7, 1, 1 - fr(v)) * 0.12), chip = ss(0.7, 0.76, pfbm(u, v, 20, 3, 107));
    const drip = ss(0.6, 0.9, pfbm(u * 2, v * 0.1, 10, 3, 109));
    o.h = ss(0.1, 0.9, rb) * 0.9 + n * 0.05 - chip * 0.08;
    const g = 0.78 + (n - 0.5) * 0.14 - (1 - rb) * 0.1 - drip * 0.12;
    o.c0 = mix(g, 0.42, rust) - chip * 0.2; o.c1 = mix(g, 0.22, rust) - chip * 0.2; o.c2 = mix(g, 0.12, rust) - chip * 0.2;
    o.r = mix(0.5, 0.92, Math.max(rust, drip * 0.5)); o.m = mix(0.55, 0.25, rust);
  },
  rust(u, v, o) {
    const n = pfbm(u, v, 4, 6, 111), n2 = pfbm(u, v, 14, 4, 113), fl = ss(0.5, 0.62, pfbm(u, v, 7, 5, 117));
    const band = 1 - ss(0.0, 0.02, Math.abs(fr(v * 2) - 0.5));
    o.h = n * 0.3 + n2 * 0.2 + fl * 0.25 + band * 0.5;
    const g = 0.4 + (n - 0.5) * 0.3 + (n2 - 0.5) * 0.2;
    o.c0 = mix(g * 0.9, 0.52, fl); o.c1 = mix(g * 0.82, 0.25, fl); o.c2 = mix(g * 0.78, 0.1, fl);
    o.r = mix(0.55, 0.95, fl); o.m = mix(0.85, 0.2, fl);
  },
  paint(u, v, o) {
    // 掉漆：更少、更小，露出来的是锈褐色而不是黑色（原先罐体像斑点狗）
    const n = pfbm(u, v, 5, 5, 121), chip = ss(0.72, 0.78, pfbm(u, v, 14, 5, 123)), sc = pfbm(u * 0.15, v, 40, 2, 127);
    o.h = 0.5 - chip * 0.14 + (n - 0.5) * 0.08;
    const g = 0.8 + (n - 0.5) * 0.16 + (sc - 0.5) * 0.06;
    o.c0 = mix(g, 0.5, chip); o.c1 = mix(g, 0.36, chip); o.c2 = mix(g, 0.27, chip); o.r = mix(0.45, 0.85, chip); o.m = mix(0.3, 0.7, chip);
  },
  books(u, v, o) {
    const R = 5, rv = v * R, row = Math.floor(rv), fv = fr(rv);
    const shelf = fv < 0.07 ? 1 : 0;
    // 每排 26 本宽窄不一的书
    const NB = 26, bu = u * NB + hashP(row, 1, R, 3) * 5, ib = Math.floor(bu), fb = fr(bu);
    const id = hashP(ib, row, NB * 4, 9), id2 = hashP(ib, row, NB * 4, 15), id3 = hashP(ib, row, NB * 4, 21);
    const hgt = 0.6 + id * 0.36, top = fv > 0.07 + hgt * 0.93 ? 1 : 0, gap = 1 - ss(0.02, 0.1, Math.min(fb, 1 - fb));
    const missing = id3 > 0.93 ? 1 : 0;
    const dark = Math.max(top, missing);
    const n = pfbm(u, v, 20, 3, 131);
    const pal = [[0.42, 0.16, 0.1], [0.14, 0.26, 0.2], [0.46, 0.36, 0.2], [0.14, 0.18, 0.32], [0.3, 0.12, 0.16], [0.5, 0.46, 0.36], [0.2, 0.2, 0.2]];
    const pc = pal[Math.floor(id2 * pal.length)];
    const fvb = (fv - 0.07) / (hgt * 0.93), band = (Math.abs(fvb - 0.2) < 0.03 || Math.abs(fvb - 0.8) < 0.03) ? 1 : 0, label = (fvb > 0.45 && fvb < 0.62 && fb > 0.25 && fb < 0.75 && id3 < 0.4) ? 1 : 0;
    const round = Math.sin(fb * Math.PI);
    o.h = shelf ? 0.9 : dark ? 0.0 : 0.45 + round * 0.3 - gap * 0.3 + band * 0.05;
    if (shelf) { const g = 0.3 + (n - 0.5) * 0.2; o.c0 = g * 1.1; o.c1 = g * 0.85; o.c2 = g * 0.65; o.r = 0.7; o.m = 0; return; }
    if (dark) { o.c0 = 0.03; o.c1 = 0.025; o.c2 = 0.02; o.r = 1; o.m = 0; return; }
    const sh = (0.75 + round * 0.3 - gap * 0.4) * (0.85 + (n - 0.5) * 0.3);
    o.c0 = mix(pc[0], 0.75, Math.max(band * 0.6, label * 0.8)) * sh; o.c1 = mix(pc[1], 0.6, Math.max(band * 0.6, label * 0.8)) * sh; o.c2 = mix(pc[2], 0.3, Math.max(band * 0.6, label * 0.75)) * sh;
    o.r = 0.6 - band * 0.25; o.m = band * 0.7;
  },
  cloth(u, v, o) {
    const T = 48, wu = Math.sin(u * T * Math.PI * 2) * 0.5 + 0.5, wv = Math.sin(v * T * Math.PI * 2) * 0.5 + 0.5;
    const w = ((Math.floor(u * T) + Math.floor(v * T)) & 1) ? wu : wv;
    const n = pfbm(u, v, 5, 5, 141), fold = Math.sin((u * 6 + pfbm(u, v, 3, 3, 143) * 2) * Math.PI * 2) * 0.5 + 0.5;
    o.h = w * 0.25 + fold * 0.6;
    const g = 0.6 + (w - 0.5) * 0.12 + (n - 0.5) * 0.25 + (fold - 0.5) * 0.2;
    o.c0 = g; o.c1 = g; o.c2 = g; o.r = 0.95; o.m = 0;
  },
  rooftile(u, v, o) {
    const R = 8, C = 10, row = Math.floor(v * R), fu = fr(u * C + (row & 1) * 0.5), fv = fr(v * R);
    const arc = Math.sin(fu * Math.PI), lip = ss(0.0, 0.2, fv);
    const n = pfbm(u, v, 8, 5, 151), id = hashP(Math.floor(u * C + (row & 1) * 0.5), row, 80, 3), moss = ss(0.6, 0.75, pfbm(u, v, 5, 5, 153));
    o.h = arc * 0.6 + (1 - fv) * 0.4 - (1 - lip) * 0.3;
    const g = 0.4 + (id - 0.5) * 0.15 + (n - 0.5) * 0.2 - (1 - lip) * 0.2 + arc * 0.08;
    o.c0 = mix(g, 0.22, moss); o.c1 = mix(g * 0.98, 0.3, moss); o.c2 = mix(g * 0.98, 0.18, moss); o.r = 0.6 + moss * 0.3; o.m = 0;
  },
  hazard(u, v, o) {
    const s = fr((u + v) * 4), st = ss(0.48, 0.52, Math.abs(s - 0.5) * 2);
    const n = pfbm(u, v, 6, 5, 161), wear = ss(0.55, 0.68, pfbm(u, v, 8, 5, 163));
    o.h = 0.5 - wear * 0.3 + (n - 0.5) * 0.1;
    const y = [0.85, 0.6, 0.06], k = [0.05, 0.05, 0.05];
    const d = 0.8 + (n - 0.5) * 0.3;
    o.c0 = mix(mix(k[0], y[0], st) * d, 0.32, wear); o.c1 = mix(mix(k[1], y[1], st) * d, 0.3, wear); o.c2 = mix(mix(k[2], y[2], st) * d, 0.28, wear);
    o.r = mix(0.5, 0.75, wear); o.m = wear * 0.8;
  },
  belt(u, v, o) {
    const rib = ss(0.35, 0.5, Math.abs(fr(u * 16) - 0.5) * 2), n = pfbm(u, v, 8, 5, 171);
    o.h = rib * 0.6 + n * 0.1; const g = 0.09 + rib * 0.04 + (n - 0.5) * 0.06;
    o.c0 = g; o.c1 = g; o.c2 = g; o.r = 0.8; o.m = 0;
  },
  soil(u, v, o) {
    const n = pfbm(u, v, 5, 7, 181), peb = ss(0.76, 0.84, pfbm(u, v, 30, 2, 183)), leaf = ss(0.72, 0.8, pfbm(u, v, 14, 3, 187));
    o.h = n * 0.7 + peb * 0.2;
    const g = 0.2 + (n - 0.5) * 0.22 + peb * 0.07;
    o.c0 = mix(g * 1.1, 0.1, leaf); o.c1 = mix(g * 0.85, 0.2, leaf); o.c2 = mix(g * 0.6, 0.08, leaf); o.r = 0.95 - peb * 0.2; o.m = 0;
  },
};

const cache = new Map();
const GAIN = 1.45;
export function makeTex(kind, size = 512, normalStrength = 2.2, aniso = 8) {
  const key = kind + size;
  if (cache.has(key)) return cache.get(key);
  const f = KINDS[kind];
  const H = new Float32Array(size * size);
  const cA = new Uint8ClampedArray(size * size * 4), cR = new Uint8ClampedArray(size * size * 4), cN = new Uint8ClampedArray(size * size * 4);
  const o = { h: 0, c0: 0, c1: 0, c2: 0, r: 0, m: 0 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    f((x + 0.5) / size, (y + 0.5) / size, o);
    const i = y * size + x, j = i * 4;
    H[i] = o.h;
    cA[j] = o.c0 * GAIN * 255; cA[j + 1] = o.c1 * GAIN * 255; cA[j + 2] = o.c2 * GAIN * 255; cA[j + 3] = 255;
    cR[j] = 255; cR[j + 1] = sat(o.r) * 255; cR[j + 2] = sat(o.m) * 255; cR[j + 3] = 255;
  }
  const k = normalStrength * (size / 512);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const xm = (x + size - 1) % size, xp = (x + 1) % size, ym = (y + size - 1) % size, yp = (y + 1) % size;
    const dx = (H[y * size + xp] - H[y * size + xm]) * k, dy = (H[yp * size + x] - H[ym * size + x]) * k;
    const l = 1 / Math.hypot(dx, dy, 1), j = (y * size + x) * 4;
    cN[j] = (-dx * l * 0.5 + 0.5) * 255; cN[j + 1] = (-dy * l * 0.5 + 0.5) * 255; cN[j + 2] = (l * 0.5 + 0.5) * 255; cN[j + 3] = 255;
  }
  const mk = (data, srgb) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    return t;
  };
  const res = { map: mk(cA, true), normalMap: mk(cN, false), ormMap: mk(cR, false) };
  cache.set(key, res);
  return res;
}
export const TEX_KINDS = Object.keys(KINDS);

// 文字 / 图形画布贴图
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// 柔光圆斑（粒子 / 光晕）
export function glowTex(size = 128, power = 2) {
  return canvasTex(size, size, (g, w) => {
    const im = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - w / 2 + 0.5, y - w / 2 + 0.5) / (w / 2), a = Math.pow(sat(1 - d), power);
      const j = (y * w + x) * 4; im.data[j] = im.data[j + 1] = im.data[j + 2] = 255; im.data[j + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
  }, false);
}
// 枪口焰：一个小亮核 + 几道长短不一的火舌（比一个圆球更像火，也更小）
export function flashTex(size = 128) {
  return canvasTex(size, size, (g, w) => {
    const im = g.createImageData(w, w), N = 5, len = [], wid = [], ang = [];
    for (let i = 0; i < N; i++) { ang.push((i / N) * 6.2832 + ((i * 37) % 11) * 0.05); len.push(0.55 + ((i * 53) % 7) * 0.065); wid.push(0.1 + ((i * 29) % 5) * 0.025); }
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const px = (x - w / 2 + 0.5) / (w / 2), py = (y - w / 2 + 0.5) / (w / 2), d = Math.hypot(px, py), th = Math.atan2(py, px);
      let a = Math.pow(sat(1 - d / 0.34), 2.2) * 0.9;
      for (let i = 0; i < N; i++) { let da = Math.abs(th - ang[i]); if (da > Math.PI) da = 6.2832 - da; const k = sat(1 - da / (wid[i] * (1.15 - d * 0.6))) * sat(1 - d / len[i]); a = Math.max(a, k * k * 0.8); }
      a *= sat((1 - d) * 4);
      const j = (y * w + x) * 4; im.data[j] = im.data[j + 1] = im.data[j + 2] = 255; im.data[j + 3] = sat(a) * 255;
    }
    g.putImageData(im, 0, 0);
  }, false);
}
export function smokeTex(size = 128) {
  return canvasTex(size, size, (g, w) => {
    const im = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / w, d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const n = pfbm(u, v, 4, 5, 201);
      const a = sat((1 - d) * 1.6) * sat(n * 1.8 - 0.35);
      const j = (y * w + x) * 4; im.data[j] = im.data[j + 1] = im.data[j + 2] = 255; im.data[j + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
  }, false);
}
