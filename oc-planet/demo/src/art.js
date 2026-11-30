// 原画换色：只读设定稿里裁出的原画和分区图，按分区平移色相、缩放饱和度和明度。
// 墨线（明度低于 ink）保持不动，明暗关系沿用原画，所以换出来的造型和原画是同一套笔触。
let man, step, ink, sheetImg, swatchLayer, mainSmall;
const layers = {}, faceLayers = {}, faceSmall = {}, composed = new Map(), rigLayers = {}, rigComposed = new Map();
const SMALL = .4;

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('图片加载失败：' + src)); i.src = src; });

function read(image, w, h, smooth) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = smooth; g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}

function makeLayer(srcImg, mapImg, scale = 1, keep = 2) {
  const w = Math.round(srcImg.naturalWidth * scale), h = Math.round(srcImg.naturalHeight * scale);
  const px = read(srcImg, w, h, true).data, mp = read(mapImg, w, h, false).data, lab = new Uint8Array(w * h);
  for (let i = 0; i < lab.length; i++) lab[i] = Math.round(mp[i * 4] / step);
  return { w, h, px, lab, keep, cache: new Map() };
}

function hsvOf(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) h = (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return [(h + 360) % 360, mx ? d / mx : 0, mx / 255];
}

export const keyOf = (colors) => Object.keys(man.regions).map((n) => colors[n] || '').join('|').replace(/^\|+$/, '');

function transforms(colors) {
  const tf = new Array(16).fill(null);
  for (const [name, reg] of Object.entries(man.regions)) {
    const hex = colors[name]; if (!hex) continue;
    const [hb, sb, vb] = reg.base, [th, ts, tv] = hsvOf(hex);
    const span = Math.max(tv, .16) - ink, gain = span / (vb - ink);
    // 提亮幅度大时压一点对比，避免深色布料换成浅色后明暗过硬
    tf[reg.id] = { dh: th - hb, ks: ts / sb, inv: 1 / (vb - ink), span, gamma: gain > 1 ? Math.max(.55, 1 / Math.sqrt(gain)) : 1 };
  }
  return tf;
}

function recolor(d, lab, w, tf, x0, y0, x1, y1) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
      const t = tf[lab[i]]; if (!t) continue;
      const p = i * 4, r = d[p], g = d[p + 1], b = d[p + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b), dl = mx - mn;
      let v = mx / 255; if (v <= ink) continue;
      let h = 0;
      if (dl) h = (mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4) * 60;
      h = (h + t.dh) % 360; if (h < 0) h += 360;
      let s = (dl / mx) * t.ks; if (s > 1) s = 1;
      let q = (v - ink) * t.inv; if (t.gamma !== 1) q = Math.pow(q, t.gamma);
      v = ink + q * t.span; if (v > 1) v = 1;
      const c = v * s, hp = h / 60, xx = c * (1 - Math.abs((hp % 2) - 1)), m = v - c;
      let R = 0, G = 0, B = 0;
      if (hp < 1) { R = c; G = xx; } else if (hp < 2) { R = xx; G = c; } else if (hp < 3) { G = c; B = xx; }
      else if (hp < 4) { G = xx; B = c; } else if (hp < 5) { R = xx; B = c; } else { R = c; B = xx; }
      d[p] = (R + m) * 255; d[p + 1] = (G + m) * 255; d[p + 2] = (B + m) * 255;
    }
  }
}

function paint(L, colors, rect) {
  const base = keyOf(colors), key = rect ? base + '@' + rect.join(',') : base;
  let c = L.cache.get(key); if (c) return c;
  const [x, y, w, h] = rect || [0, 0, L.w, L.h];
  const data = new ImageData(new Uint8ClampedArray(L.px), L.w, L.h);
  if (base) recolor(data.data, L.lab, L.w, transforms(colors), x, y, x + w, y + h);
  c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(data, -x, -y, x, y, w, h);
  if (L.cache.size >= L.keep) L.cache.delete(L.cache.keys().next().value);
  L.cache.set(key, c);
  return c;
}

export async function loadArt(url = 'assets/sheet/sprites.json') {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('原画清单加载失败');
  man = await r.json(); step = man.map_step; ink = man.ink_v;
  const [sheet, sw, swMap, ...pairs] = await Promise.all([
    loadImg(man.sheet.src), loadImg(man.swatches.src), loadImg(man.swatches.map),
    ...[...man.sprites, ...man.faces].flatMap((s) => [loadImg(s.src), loadImg(s.map)]),
  ]);
  sheetImg = sheet; swatchLayer = makeLayer(sw, swMap);
  man.sprites.forEach((s, i) => { layers[s.id] = makeLayer(pairs[i * 2], pairs[i * 2 + 1]); });
  mainSmall = makeLayer(pairs[0], pairs[1], SMALL, 400);
  man.faces.forEach((f, i) => {
    const k = (man.sprites.length + i) * 2;
    faceLayers[f.id] = makeLayer(pairs[k], pairs[k + 1]); faceSmall[f.id] = makeLayer(pairs[k], pairs[k + 1], SMALL, 60);
  });
  if (man.rig) {
    const imgs = await Promise.all(man.rig.layers.flatMap((l) => [loadImg(l.src), loadImg(l.map)]));
    man.rig.layers.forEach((l, i) => { rigLayers[l.id] = makeLayer(imgs[i * 2], imgs[i * 2 + 1]); });
  }
  return man;
}

export const manifest = () => man;
// 四层骨骼素材共用当前角色的配色；表情补丁贴在身体层上。
export function rigCanvas(id, colors, face) {
  const base = paint(rigLayers[id], colors), rect = id === 'body' && faceRect(face);
  if (!rect) return base;
  const key = keyOf(colors) + '#' + face;
  let c = rigComposed.get(key);
  if (!c) {
    c = overlay(base, paint(faceLayers[face], colors), rect[0], rect[1]);
    if (rigComposed.size >= 4) rigComposed.delete(rigComposed.keys().next().value);
    rigComposed.set(key, c);
  }
  return c;
}
const faceRect = (id) => man.faces.find((f) => f.id === id)?.rect;
function overlay(under, patchCanvas, dx, dy) {  // 不直接画在缓存的画布上
  const c = document.createElement('canvas'); c.width = under.width; c.height = under.height;
  const g = c.getContext('2d'); g.drawImage(under, 0, 0); g.drawImage(patchCanvas, dx, dy);
  return c;
}
// 某个姿势按当前配色画出的整图；表情只作用在主立绘上，face 省略或为 grin 时就是原版的脸
export function spriteCanvas(id, colors, face) {
  const base = paint(layers[id] || layers.main, colors), rect = id === 'main' && faceRect(face);
  if (!rect) return base;
  const key = keyOf(colors) + '#' + face;
  let c = composed.get(key);
  if (!c) {
    c = overlay(base, paint(faceLayers[face], colors), rect[0], rect[1]);
    if (composed.size >= 6) composed.delete(composed.keys().next().value);
    composed.set(key, c);
  }
  return c;
}
// 主立绘的小图：造型手册的缩略图（crop 用原图像素坐标 [x, y, 边长]）
export function mainThumb(colors, crop, face) {
  const [x, y, size] = crop.map((v) => Math.round(v * SMALL));
  const under = paint(mainSmall, colors, [x, y, Math.min(size, mainSmall.w - x), Math.min(size, mainSmall.h - y)]), rect = faceRect(face);
  return rect ? overlay(under, paint(faceSmall[face], colors), Math.round(rect[0] * SMALL) - x, Math.round(rect[1] * SMALL) - y) : under;
}
// 整张设定稿：原图打底，再把换过色的各个姿势和色卡盖回原位
export function drawSheet(canvas, colors, face) {
  const g = canvas.getContext('2d'), recolored = !!keyOf(colors);
  g.drawImage(sheetImg, 0, 0);
  for (const s of man.sprites) if (recolored || (s.id === 'main' && faceRect(face))) g.drawImage(spriteCanvas(s.id, colors, face), s.rect[0], s.rect[1]);
  if (recolored) g.drawImage(paint(swatchLayer, colors), man.swatches.rect[0], man.swatches.rect[1]);
}
export const colorOf = (colors, region) => colors[region] || man.regions[region].hex;
