from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'shots').mkdir(exist_ok=True)
# 初始表情：把设定稿里战斗 / 思考 / 贪吃三张脸的眉眼和嘴，对位到主立绘的脸上。
# 五官全部取自原画像素，只做擦除、相似变换和合成；输出脸部补丁和对应的分区图。
import cv2, numpy as np, json, os, sys
OUT = str(ROOT / 'demo' / 'assets' / 'sheet')
SHOTS = str(ROOT / 'shots')
DEBUG = '-d' in sys.argv
man = json.load(open(os.path.join(OUT, 'sprites.json'), encoding='utf-8'))
STEP = man['map_step']
INK = np.array((5, 6, 29), np.float32)  # BGR
ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
grow = lambda m, r: cv2.dilate(m.astype(np.uint8), ell(2 * r + 1)) > 0

def load(sid):
    im = cv2.imdecode(np.fromfile(os.path.join(OUT, sid + '.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    lab = cv2.imdecode(np.fromfile(os.path.join(OUT, sid + '_map.png'), dtype=np.uint8), cv2.IMREAD_GRAYSCALE) // STEP
    return im[..., :3].copy(), im[..., 3].copy(), lab
def hsv(bgr):
    p = bgr.astype(np.float32); b, g, r = p[..., 0], p[..., 1], p[..., 2]
    mx, mn = p.max(-1), p.min(-1); d = mx - mn; dd = np.maximum(d, 1e-6)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    h = np.where(d == 0, 0, h)
    return np.where(h > 300, h - 360, h), np.where(mx > 0, d / np.maximum(mx, 1), 0), mx / 255
def poly(shape, pts):
    m = np.zeros(shape, np.uint8); cv2.fillPoly(m, [np.round(np.array(pts, np.float32) * 8).astype(np.int32)], 1, shift=3); return m > 0
def fill_holes(m):
    pad = cv2.copyMakeBorder((~m).astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(pad, None, (0, 0), 2); return m | (pad[1:-1, 1:-1] == 1)

def analyse(bgr, a, P, big, r=4):
    """skin 肤色（含腮红）；feat 多边形里的五官色块；prot 毛发 / 头箍 / 画外这些不能动的色块"""
    hh, s, v = hsv(bgr); opaque = a > 0
    p = bgr.astype(np.float32)
    pink = opaque & (v > .78) & (s > .22) & (s < .64) & (hh > -16) & (hh < 13) & (p[..., 1] / np.maximum(p[..., 2], 1) < .715)
    skin = (opaque & (hh >= -2) & (hh < 40) & (s >= .1) & (s < .62) & (v >= .68)) | pink
    ink = opaque & ~skin & (v < .2)
    fill = opaque & ~skin & ~ink
    n, lab, st, _ = cv2.connectedComponentsWithStats(fill.astype(np.uint8), connectivity=4)
    area = st[:, cv2.CC_STAT_AREA]; inside = np.bincount(lab[P], minlength=n)
    isfeat = inside / np.maximum(area, 1) >= .6; isfeat[0] = False
    isbig = (area >= big) & ~isfeat; isbig[0] = False
    prot = isbig[lab] | ~opaque
    # 贴着毛发的深棕色轮廓线也会连成小色块：大半都挨着毛发的，算轮廓不算五官
    hug = np.bincount(lab[grow(prot, r)], minlength=n) / np.maximum(area, 1) >= .55
    line = (isfeat & hug)[lab]; isfeat &= ~hug
    feat = isfeat[lab]; prot = prot | line
    return dict(skin=skin, ink=ink, feat=feat, prot=prot, opaque=opaque, blush=pink, hh=hh, s=s, v=v)

def overlay(name, bgr, a, tints, polys, box, k=4):
    x0, y0, x1, y1 = box; al = (a[..., None] / 255.0)
    img = (bgr * al + np.array((200, 200, 200), np.float32) * (1 - al))
    for m, col in tints: img[m] = img[m] * .45 + np.array(col, np.float32) * .55
    big = cv2.resize(img[y0:y1, x0:x1].astype(np.uint8), None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST)
    for pts in polys: cv2.polylines(big, [np.int32([((x - x0) * k, (y - y0) * k) for x, y in pts])], True, (0, 255, 255), 1)
    step = 20 if (x1 - x0) > 200 else 10
    for g in range((x0 // step + 1) * step, x1, step): cv2.putText(big, str(g), ((g - x0) * k, 10), cv2.FONT_HERSHEY_SIMPLEX, .35, (255, 0, 0), 1); cv2.line(big, ((g - x0) * k, 12), ((g - x0) * k, 20), (255, 0, 0), 1)
    for g in range((y0 // step + 1) * step, y1, step): cv2.putText(big, str(g), (0, (g - y0) * k), cv2.FONT_HERSHEY_SIMPLEX, .35, (255, 0, 0), 1)
    cv2.imencode('.png', big)[1].tofile(os.path.join(SHOTS, '_dbg_%s.png' % name))

# ---------- 主立绘：把脸内侧整块换成干净的肤色 ----------
main, main_a, main_lab = load('main')
MH, MW = main_a.shape
MAIN_EYES = [(579, 347), (701, 355)]
MAIN_FACE = [(522, 300), (540, 272), (600, 270), (660, 285), (700, 280), (748, 290), (750, 330), (741, 345), (741, 392), (748, 400), (748, 440), (700, 480), (660, 492), (610, 490), (570, 470), (545, 440), (522, 400)]
MAIN_NOSE = [(634, 374), (648, 364), (668, 366), (678, 382), (685, 396), (680, 404), (664, 408), (640, 400)]
P = poly((MH, MW), MAIN_FACE); nose = poly((MH, MW), MAIN_NOSE)
A = analyse(main, main_a, P & ~nose, 150, 5)
edge = ~A['skin'] & ~A['feat'] & grow(A['prot'], 5)          # 贴着毛发的那圈轮廓线
E = P & ~nose & ~A['prot'] & ~edge
E |= grow(A['blush'] & grow(P, 14) & ~grow(nose, 3), 4) & A['skin'] & ~nose   # 腮红跟着表情走，原来的整块擦掉
n, lab, st, _ = cv2.connectedComponentsWithStats(E.astype(np.uint8), connectivity=4)
E = lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
# 贴着脸部轮廓的大块阴影（下颌、发际）是脸本身的明暗，留着；眉眼之间的小阴影跟着旧表情一起擦掉
vbase = np.median(A['v'][A['skin'] & P])
shade = A['skin'] & E & (A['v'] < vbase - .035) & ~grow(A['blush'], 3)
n, lab, st, _ = cv2.connectedComponentsWithStats(shade.astype(np.uint8), connectivity=8)
touch = np.bincount(lab[grow((~E & ~A['skin']) | ~P, 3)], minlength=n)
keep = (st[:, cv2.CC_STAT_AREA] >= 250) & (touch >= 25); keep[0] = False
E &= ~grow(keep[lab], 1)
# 肤色底：用脸上原有的基础肤色拟合一个平面，再把边界外的原肤色差值平滑地带进来
ok = A['skin'] & P & ~grow(A['blush'], 4)
vmed = np.median(A['v'][ok]); smed = np.median(A['s'][ok])
ok &= (np.abs(A['v'] - vmed) < .025) & (np.abs(A['s'] - smed) < .06)
ys, xs = np.where(ok); G = np.stack([xs, ys, np.ones_like(xs)], 1).astype(np.float64)
coef = np.linalg.lstsq(G, main[ys, xs].astype(np.float64), rcond=None)[0]
yy, xx = np.mgrid[:MH, :MW]
plane = (xx[..., None] * coef[0] + yy[..., None] * coef[1] + coef[2]).astype(np.float32)
known = (A['skin'] & ~E).astype(np.float32)
resid = (main.astype(np.float32) - plane) * known[..., None]
rb = cv2.GaussianBlur(resid, (0, 0), 3) / np.maximum(cv2.GaussianBlur(known, (0, 0), 3), 1e-3)[..., None]
dist = cv2.distanceTransform((known == 0).astype(np.uint8), cv2.DIST_L2, 5)
rng = np.random.default_rng(7); noise = cv2.GaussianBlur(rng.normal(0, float(np.std(main[ys, xs].astype(np.float32) - plane[ys, xs])), (MH, MW, 1)).astype(np.float32), (0, 0), .6)[..., None]
fillc = plane + rb * np.exp(-dist / 4)[..., None] * (cv2.GaussianBlur(known, (0, 0), 3) > .02)[..., None] + noise * .6
Ea = cv2.GaussianBlur(cv2.erode(E.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .9)[..., None]  # 边缘留 1-2 像素原画的柔边
base = main.astype(np.float32) * (1 - Ea) + fillc * Ea
base_lab = main_lab.copy(); base_lab[E] = 0
print('main face px', int(E.sum()), 'skin', [int(c) for c in coef[2][::-1]])
if DEBUG: overlay('main', main, main_a, [(E, (0, 0, 255)), (edge, (255, 0, 0))], [MAIN_FACE, MAIN_NOSE], (500, 250, 780, 510), 3)

# ---------- 三个表情来源（坐标都是各自原图上的） ----------
FACES = [
    dict(id='angry', name='咬牙生气', src='fight', mirror=False, eyes=[(233, 216), (311, 204)], nose=[(268, 226), (280, 220), (296, 222), (300, 236), (290, 246), (272, 244)], parts=[
        dict(pts=[(196, 232), (193, 195), (204, 180), (230, 174), (262, 180), (282, 196), (296, 176), (310, 172), (326, 182), (328, 220), (318, 226), (300, 224), (296, 221), (280, 219), (262, 230), (258, 236), (210, 237)]),
        dict(pts=[(232, 256), (250, 246), (274, 248), (300, 242), (314, 236), (315, 258), (308, 271), (296, 279), (250, 280), (238, 270)])]),
    dict(id='pout', name='嘟嘴思考', src='think', mirror=True, eyes=[(161, 217), (80, 220)], nose=[(92, 240), (104, 234), (126, 240), (128, 252), (112, 260), (96, 256)], parts=[
        dict(pts=[(61, 242), (59, 200), (57, 180), (62, 170), (88, 176), (104, 192), (126, 177), (156, 177), (182, 173), (190, 190), (193, 234), (180, 241), (138, 241), (128, 234), (100, 233), (97, 242)]),
        dict(pts=[(84, 266), (114, 266), (116, 284), (104, 294), (88, 290)])]),
    dict(id='laugh', name='眯眼大笑', src='eat', mirror=True, eyes=[(182, 168), (113, 173)], dy=6, nose=[(124, 181), (136, 176), (148, 182), (148, 194), (136, 199), (124, 194)], parts=[
        dict(pts=[(99, 181), (98, 142), (103, 129), (114, 127), (134, 143), (156, 122), (176, 118), (196, 122), (209, 134), (207, 178), (154, 179), (150, 176), (124, 176), (120, 181)]),
        dict(pts=[(112, 200), (124, 199), (148, 199), (166, 190), (170, 183), (178, 185), (194, 196), (194, 208), (186, 226), (174, 240), (158, 243), (140, 238), (128, 226), (116, 212)], to=(641, 444), at=(152, 214), scale=1.45)]),
]
def rigid(p, q):  # 把 p[0],p[1] 对到 q[0],q[1] 的相似变换
    p, q = np.array(p, np.float64), np.array(q, np.float64)
    return complex(*(q[1] - q[0])) / complex(*(p[1] - p[0]))
def affine(z, src_pt, dst_pt):
    t = complex(*dst_pt) - z * complex(*src_pt)
    return np.float32([[z.real, -z.imag, t.real], [z.imag, z.real, t.imag]])

out_faces, tiles = [], [main.copy()]
for F in FACES:
    src, a, lab = load(F['src']); H, W = a.shape
    fx = (lambda pts: [(W - 1 - x, y) for x, y in pts]) if F['mirror'] else (lambda pts: list(pts))
    if F['mirror']: src, a, lab = src[:, ::-1].copy(), a[:, ::-1].copy(), lab[:, ::-1].copy()
    nose = poly((H, W), fx(F['nose'])); eyes = fx(F['eyes'])
    target = [(x, y + F.get('dy', 0)) for x, y in MAIN_EYES]
    z0 = rigid(eyes, target)
    res = base.copy(); L = base_lab.copy(); dbg = np.zeros((H, W), bool); dprot = np.zeros((H, W), bool)
    for part in F['parts']:
        Pp = poly((H, W), fx(part['pts'])) & ~nose
        S = analyse(src, a, Pp, 40)
        m = (Pp & ~S['skin'] & S['opaque'] & ~grow(S['prot'], 4)) | S['feat'] | (S['ink'] & grow(S['feat'], 3))
        m = fill_holes(m & ~nose)
        # 去掉碎屑：太小的，以及贴着多边形边、又不带五官色块的轮廓线残段
        rim = Pp & ~(cv2.erode(Pp.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
        n, cl, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
        area = st[:, cv2.CC_STAT_AREA]; hasfeat = np.bincount(cl[S['feat']], minlength=n) > 0; onrim = np.bincount(cl[rim], minlength=n) > 0
        keep = (area >= 6) & ~(onrim & ~hasfeat & (area < 60)); keep[0] = False
        m = keep[cl]
        dbg |= m; dprot |= S['prot'] & grow(Pp, 6)
        if 'to' in part: z = z0 / abs(z0) * part['scale']; M = affine(z, fx([part['at']])[0], part['to'])
        else: M = affine(z0, eyes[0], target[0])
        size = (MW, MH)
        col = cv2.warpAffine(src.astype(np.float32), M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        col = np.clip(col + .5 * (col - cv2.GaussianBlur(col, (0, 0), 1.3)), 0, 255)  # 放大后补一点锐度
        al = cv2.warpAffine(grow(m, 1).astype(np.float32), M, size, flags=cv2.INTER_LINEAR)
        al = np.clip(cv2.GaussianBlur(al, (0, 0), .7), 0, 1) * Ea[..., 0]
        res = res * (1 - al[..., None]) + col * al[..., None]
        lw = cv2.warpAffine(lab, M, size, flags=cv2.INTER_NEAREST); L[al > .5] = lw[al > .5]
    allpts = np.array([p for part in F['parts'] for p in fx(part['pts'])], np.float32)
    facezone = grow(poly((H, W), cv2.convexHull(allpts)[:, 0]), 14) & ~grow(nose, 3) & ~grow(dbg, 2)
    S = analyse(src, a, facezone, 40)
    n, cl, st, cen = cv2.connectedComponentsWithStats(grow(S['blush'], 1).astype(np.uint8), connectivity=8)
    bl = np.zeros((H, W), bool)
    for i in range(1, n):  # 面积上限把仙桃这类大块粉色挡在外面
        if 14 <= st[i, cv2.CC_STAT_AREA] <= 700 and facezone[int(cen[i][1]), int(cen[i][0])]: bl |= cl == i
    M = affine(z0, eyes[0], target[0])
    col = cv2.warpAffine(src.astype(np.float32), M, (MW, MH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    onskin = cv2.erode(S['skin'].astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)   # 腮红只取皮肤上的像素，不带旁边的毛发
    ab = cv2.warpAffine(cv2.GaussianBlur(grow(bl, 2).astype(np.float32), (0, 0), 1.6) * cv2.GaussianBlur(onskin, (0, 0), .8), M, (MW, MH), flags=cv2.INTER_LINEAR) * Ea[..., 0]
    under = res.copy(); under = base * (1 - ab[..., None]) + col * ab[..., None]      # 腮红垫在五官下面
    keepf = np.abs(res - base).max(2) > 6                                              # 已经贴上五官的像素不动
    res = np.where(keepf[..., None], res, under); dbg_bl = bl
    if DEBUG:
        allp = np.array([p for part in F['parts'] for p in fx(part['pts'])]); x0, y0 = (allp.min(0) - 14).astype(int); x1, y1 = (allp.max(0) + 14).astype(int)
        overlay(F['id'], src, a, [(dbg, (0, 220, 0)), (dprot, (255, 0, 0)), (dbg_bl, (255, 0, 255))], [fx(part['pts']) for part in F['parts']] + [fx(F['nose'])], (max(x0, 0), max(y0, 0), min(x1, W), min(y1, H)), 6)
    ys, xs = np.where(E); pad = 4
    x0, y0 = (xs.min() - pad) // 10 * 10, (ys.min() - pad) // 10 * 10          # 对齐到 10 像素，缩略图按 0.4 倍缩小时位置仍是整数
    x1, y1 = -(-(xs.max() + pad + 1) // 10) * 10, -(-(ys.max() + pad + 1) // 10) * 10
    res8 = np.clip(res, 0, 255).astype(np.uint8)
    cv2.imencode('.png', np.dstack([res8, main_a])[y0:y1, x0:x1])[1].tofile(os.path.join(OUT, 'face_%s.png' % F['id']))
    cv2.imencode('.png', (L[y0:y1, x0:x1] * STEP).astype(np.uint8))[1].tofile(os.path.join(OUT, 'face_%s_map.png' % F['id']))
    out_faces.append({'id': F['id'], 'name': F['name'], 'from': F['src'], 'src': 'assets/sheet/face_%s.png' % F['id'], 'map': 'assets/sheet/face_%s_map.png' % F['id'], 'rect': [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]})
    tiles.append(res8)
    print(F['id'], 'scale %.2f' % abs(z0), 'rect', out_faces[-1]['rect'])
man['faces'] = out_faces
json.dump(man, open(os.path.join(OUT, 'sprites.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

bg = np.array((222, 240, 249), np.float32); al3 = (main_a[..., None] / 255.0)
show = [(t * al3 + bg * (1 - al3)).astype(np.uint8) for t in tiles + [np.clip(base, 0, 255)]]
crop = lambda t: cv2.resize(t[240:510, 480:780], None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
cv2.imencode('.png', np.vstack([np.hstack([crop(show[0]), crop(show[1]), crop(show[4])]), np.hstack([crop(show[2]), crop(show[3]), crop(show[0])])]))[1].tofile(os.path.join(SHOTS, 'faces_zoom.png'))
cv2.imencode('.png', np.hstack([cv2.resize(t[90:640, 300:860], None, fx=.62, fy=.62, interpolation=cv2.INTER_AREA) for t in show[:4]]))[1].tofile(os.path.join(SHOTS, 'faces_heads.png'))