from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'shots').mkdir(exist_ok=True)
﻿# 给原画精灵做分区图：上衣 / 滚边 / 腰带 / 裤子 / 毛发 / 头箍 / 棒身 / 瞳色。只生成标签，不改原画像素。
import cv2, numpy as np, json, os, sys
OUT = str(ROOT / 'demo' / 'assets' / 'sheet')
SHOTS = str(ROOT / 'shots')
man = json.load(open(os.path.join(OUT, 'sprites.json'), encoding='utf-8'))
man['sprites'] = [s for s in man['sprites'] if s['id'] != 'swatches']
R = {'keep': 0, 'top': 1, 'trim': 2, 'sash': 3, 'pants': 4, 'fur': 5, 'band': 6, 'staff': 7, 'eyes': 8}
NAMES = [k for k in R if k != 'keep']
STEP = 28  # 标签图灰度 = 分区号 * 28
NECK = {'main': 450, 'turn_front': 185, 'turn_side': 185, 'turn_back': 200, 'turn_back2': 200, 'fight': 245, 'think': 300, 'eat': 190}
HUE0 = {1: 11.7, 2: 25, 3: 40, 4: 215, 5: 12, 6: 3, 7: 5, 8: 42}
FALSE = {0: (235, 235, 235), 1: (0, 0, 255), 2: (0, 140, 255), 3: (0, 255, 255), 4: (255, 80, 0), 5: (40, 110, 60), 6: (255, 0, 255), 7: (120, 0, 120), 8: (0, 255, 0)}

def hsv(bgr):
    p = bgr.astype(np.float32); b, g, r = p[..., 0], p[..., 1], p[..., 2]
    mx, mn = p.max(-1), p.min(-1); d = mx - mn; dd = np.maximum(d, 1e-6)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    h = np.where(d == 0, 0, h)
    return h, np.where(mx > 0, d / np.maximum(mx, 1), 0), mx / 255

def classify(bgr):
    h, s, v = hsv(bgr); hh = np.where(h > 300, h - 360, h)
    c = np.zeros(v.shape, np.uint8)
    c[(s < .2) & (v >= .6)] = 11
    c[(hh >= 10) & (hh < 40) & (s >= .2) & (s < .6) & (v >= .7)] = 10
    c[(hh >= -5) & (hh < 24) & (s >= .38) & (s <= .82) & (v >= .2) & (v < .62)] = 5
    c[(hh >= -10) & (hh < 7) & (s >= .68) & (v >= .55)] = 6
    c[(hh >= 7) & (hh < 20) & (s >= .72) & (v >= .6)] = 1
    c[(hh >= 20) & (hh < 32) & (s >= .68) & (v >= .55)] = 2
    c[(hh >= 32) & (hh < 52) & (s >= .55) & (v >= .6)] = 3
    c[(h >= 190) & (h < 250) & (s >= .2) & (v >= .2)] = 4
    c[v < .2] = 255
    return c, hh, s, v

def opened(mask, k=3):
    return cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
def comps(mask):
    n, lab, st, cen = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    return [(lab == i, st[i, cv2.CC_STAT_AREA], cen[i]) for i in range(1, n)]
def ring(comp, k=11):
    return (cv2.dilate(comp.astype(np.uint8), np.ones((k, k), np.uint8)) > 0) & ~comp

samples = {k: [] for k in R.values()}
maps = {}
for sp in man['sprites']:
    sid = sp['id']
    im = cv2.imdecode(np.fromfile(os.path.join(OUT, sid + '.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    bgr, opaque = im[..., :3], im[..., 3] > 0
    c, hh, s, v = classify(bgr); c[~opaque] = 254
    H, W = c.shape; yy, xx = np.mgrid[:H, :W]
    head = yy < NECK[sid]
    m1, m2, m3, m4, m6 = [opened(c == k) for k in (1, 2, 3, 4, 6)]
    m5 = opened(c == 5, 5)
    L = np.full((H, W), 255, np.uint8)  # 255 = 待定
    L[opened(c == 10) | opened(c == 11)] = 0
    L[m4] = R['pants']
    staff = np.zeros((H, W), bool)
    if sid == 'main':  # 如意棒只在主立绘里：两端金箍的中心连成一条线，沿线的窄带就是棒子
        p0 = np.argwhere(m3 & (xx < 220) & (yy > 1000)).mean(0)[::-1]; p1 = np.argwhere(m3 & (xx > 800) & (yy < 460)).mean(0)[::-1]
        d = p1 - p0; dist = np.abs((xx - p0[0]) * d[1] - (yy - p0[1]) * d[0]) / np.hypot(*d)
        zone = dist < 30; body = np.zeros((H, W), np.uint8)
        for comp, area, _ in comps(m1 | m2 | m3 | m6):
            along = ((_[0] - p0[0]) * d[0] + (_[1] - p0[1]) * d[1]) / (d ** 2).sum()  # 0 = 棒尾，1 = 棒头
            if zone[comp].mean() > .85 and (m3[comp].mean() < .5 or along < .22 or along > .78): staff |= comp
            else: body |= comp.astype(np.uint8)
        body = cv2.dilate(body, np.ones((7, 7), np.uint8)) > 0
    L[(m1 | m6) & ~head & ~staff] = R['top']
    L[m1 & head & ~staff] = 0
    L[m6 & head & ~staff] = R['band']
    L[m2 & ~head & ~staff] = R['trim']
    L[m3 & ~head & ~staff] = R['sash']
    L[(m2 | m3) & head & ~staff] = 0
    L[staff] = 0
    # 滚边里夹着的零星上衣色（或反过来）：按周围的分区归并
    for a_ in (R['top'], R['trim'], R['sash']):
        for comp, area, cen in comps(L == a_):
            if area > 260: continue
            rg = L[ring(comp, 7)]; rg = rg[(rg > 0) & (rg < 4) & (rg != a_)]
            if len(rg) > 12: L[comp] = np.bincount(rg).argmax()
    for comp, area, cen in comps((m2 | m3) & head & ~staff):  # 虹膜：金色，周围是眼白而不是红箍带
        rg = ring(comp)
        white, red = (c == 11)[rg].sum(), (c == 6)[rg].sum()
        if area < .02 * H * W and white > red and white > .1 * rg.sum(): L[comp] = R['eyes']
    L[m5] = R['fur']
    for comp, area, cen in comps(m5):  # 口腔内侧的暗红和毛色接近：保持原样
        if area > .03 * H * W: continue
        mh, ms = np.median(hh[comp]), np.median(s[comp])
        if mh < 7 and ms > .66: L[comp] = 0
    if sid == 'main':  # 棒身连同高光、暗面一起算；两端金箍头保持原色
        L[(dist < 22) & (hh < 24) & (s >= .6) & (v >= .5) & ~m3 & ~body & (L != R['fur'])] = R['staff']
    core = L.copy()
    # 墨线和抗锯齿边缘：归到最近的分区，运行时用锚定墨色的明度映射，所以墨线仍是墨线
    src = ((L == 255) | ~opaque).astype(np.uint8)
    dist, near = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lut = np.zeros(near.max() + 1, np.uint8); lut[near[src == 0]] = L[src == 0]
    cand = lut[near]
    hue0 = np.zeros(9, np.float32)
    for k, hv in HUE0.items(): hue0[k] = hv
    dh = np.abs(((np.where(hh < 0, hh + 360, hh) - hue0[cand] + 180) % 360) - 180)
    ok = (dist <= 5) & ((v < .62) | ((dh < 14) & (s > .5)))
    todo = (L == 255) & opaque
    L[todo] = np.where(ok, cand, 0)[todo]
    L[~opaque] = 0
    maps[sid] = L
    h_, s_, v_ = hsv(bgr)
    for k in R.values():
        if k:
            m = (core == k) & (v_ > .25)
            samples[k].append(np.stack([h_[m], s_[m], v_[m]], 1))
    cv2.imencode('.png', (L * STEP).astype(np.uint8))[1].tofile(os.path.join(OUT, sid + '_map.png'))
    sp['map'] = 'assets/sheet/%s_map.png' % sid
    print(sid, {n: int((L == R[n]).sum()) for n in NAMES})

regions = {}
for n in NAMES:
    a = np.concatenate(samples[R[n]]); hcirc = np.where(a[:, 0] > 300, a[:, 0] - 360, a[:, 0])
    hb, sb, vb = float(np.median(hcirc)) % 360, float(np.median(a[:, 1])), float(np.median(a[:, 2]))
    hsv1 = np.uint8([[[hb / 2, sb * 255, vb * 255]]]); b, g, r = cv2.cvtColor(hsv1, cv2.COLOR_HSV2BGR)[0, 0]
    regions[n] = {'id': R[n], 'base': [round(hb, 2), round(sb, 4), round(vb, 4)], 'hex': '#%02x%02x%02x' % (r, g, b)}
    print(n, regions[n])

# 设定稿右下角的 8 个色卡圆也做成一张可换色的小图，设定稿视图才能和角色同步
sheet = cv2.imdecode(np.fromfile(os.path.join(OUT, 'sheet.png'), dtype=np.uint8), cv2.IMREAD_COLOR)
K = sheet.shape[1] / 1600; x0, y0, x1, y1 = [int(v * K) for v in (1318, 738, 1580, 872)]
blk = sheet[y0:y1, x0:x1]; paper = np.median(blk[:6].reshape(-1, 3), 0)
discs = [c_ for c_ in comps(opened(np.abs(blk.astype(np.float32) - paper).max(2) > 22, 5)) if c_[1] > 3000]
discs.sort(key=lambda t: (round(t[2][1] / 60), t[2][0]))
assert len(discs) == 8, len(discs)
order = ['fur', 'fur', 'top', 'trim', 'band', 'pants', 'keep', 'sash']
Lm = np.zeros(blk.shape[:2], np.uint8); al = np.zeros(blk.shape[:2], np.uint8)
for (comp, area, cen), n in zip(discs, order):
    hull = cv2.convexHull(np.argwhere(comp)[:, ::-1].astype(np.int32)); filled = np.zeros_like(al); cv2.fillConvexPoly(filled, hull, 1)
    al[filled > 0] = 255; Lm[filled > 0] = R[n]
cv2.imencode('.png', np.dstack([blk, cv2.GaussianBlur(al, (3, 3), 0)]))[1].tofile(os.path.join(OUT, 'swatches.png'))
cv2.imencode('.png', (Lm * STEP).astype(np.uint8))[1].tofile(os.path.join(OUT, 'swatches_map.png'))
man['swatches'] = {'src': 'assets/sheet/swatches.png', 'map': 'assets/sheet/swatches_map.png', 'rect': [x0, y0, x1 - x0, y1 - y0]}
man['regions'] = regions; man['map_step'] = STEP; man['ink_v'] = 0.11
json.dump(man, open(os.path.join(OUT, 'sprites.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

# ---- 检查图：分区假色 + 一组刻意刺眼的换色，用来找串色 ----
def recolor(bgr, L, pal):
    h, s, v = hsv(bgr); out_h, out_s, out_v = h.copy(), s.copy(), v.copy()
    for n, hexc in pal.items():
        rb = regions[n]['base']; t = np.uint8([[[int(hexc[5:7], 16), int(hexc[3:5], 16), int(hexc[1:3], 16)]]])
        th, ts, tv = [float(x[0, 0]) for x in hsv(t)]; m = L == R[n]; iv = .11
        out_h[m] = (h[m] + th - rb[0]) % 360
        out_s[m] = np.clip(s[m] * ts / rb[1], 0, 1)
        out_v[m] = np.where(v[m] <= iv, v[m], np.clip(iv + (v[m] - iv) * (max(tv, .16) - iv) / (rb[2] - iv), 0, 1))
    hs = np.dstack([out_h / 2, out_s * 255, out_v * 255]).astype(np.uint8)
    return cv2.cvtColor(hs, cv2.COLOR_HSV2BGR)
TEST = {'fur': '#f2ede6', 'top': '#2f6fd0', 'trim': '#e9eef5', 'sash': '#3aa655', 'pants': '#6a3fa0', 'band': '#19a7b8', 'staff': '#3c3c46', 'eyes': '#35c26b'}
def tile(sid, mode, hgt=620):
    im = cv2.imdecode(np.fromfile(os.path.join(OUT, sid + '.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED); L = maps[sid]
    if mode == 'seg':
        vis = np.zeros(im.shape[:2] + (3,), np.uint8)
        for k, col in FALSE.items(): vis[L == k] = col
        vis[im[..., 3] == 0] = (120, 120, 120); f = hgt / vis.shape[0]
        return cv2.resize(vis, None, fx=f, fy=f, interpolation=cv2.INTER_NEAREST)
    rgb = recolor(im[..., :3], L, TEST); a = im[..., 3:4].astype(np.float32) / 255
    vis = (rgb * a + np.array((222, 240, 249), np.float32) * (1 - a)).astype(np.uint8); f = hgt / vis.shape[0]
    return cv2.resize(vis, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
for mode in ('seg', 'test'):
    cv2.imencode('.png', np.hstack([tile(s, mode) for s in ('main', 'fight', 'eat')]))[1].tofile(os.path.join(SHOTS, 'region_%s_a.png' % mode))
    cv2.imencode('.png', np.hstack([tile(s, mode, 560) for s in ('turn_front', 'turn_side', 'turn_back', 'turn_back2', 'think')]))[1].tofile(os.path.join(SHOTS, 'region_%s_b.png' % mode))
im = cv2.imdecode(np.fromfile(os.path.join(OUT, 'main.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
rgb = recolor(im[..., :3], maps['main'], TEST); a = im[..., 3:4].astype(np.float32) / 255
big = (rgb * a + np.array((222, 240, 249), np.float32) * (1 - a)).astype(np.uint8)
im2 = cv2.imdecode(np.fromfile(os.path.join(OUT, 'eat.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED); a2 = im2[..., 3:4].astype(np.float32) / 255
eat = (recolor(im2[..., :3], maps['eat'], TEST) * a2 + np.array((222, 240, 249), np.float32) * (1 - a2)).astype(np.uint8)
cv2.imencode('.png', np.hstack([big[380:900, 380:900], big[812:1332, 0:520], cv2.resize(eat[60:380, 40:360], (520, 520))]))[1].tofile(os.path.join(SHOTS, 'region_test_zoom.png'))
