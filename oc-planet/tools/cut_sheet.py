from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'shots').mkdir(exist_ok=True)
# 从设定稿原图裁出各姿势的透明底精灵：只裁切和去底，不改动任何角色像素。
import cv2, numpy as np, json, os, shutil
SRC = str(ROOT / 'demo' / 'assets' / 'sheet' / 'sheet.png')
OUT = str(ROOT / 'demo' / 'assets' / 'sheet')
img = cv2.imdecode(np.fromfile(SRC, dtype=np.uint8), cv2.IMREAD_COLOR)
H, W = img.shape[:2]
K = W / 1600
T = 88  # 亮度低于它算墨线
BOX = [  # id, 名称, 1600 宽预览图上的粗框
    ('main', '主立绘', (85, 45, 662, 852)),
    ('turn_front', '转面 · 侧前', (755, 40, 929, 395)),
    ('turn_side', '转面 · 正侧', (929, 40, 1108, 395)),
    ('turn_back', '转面 · 正背', (1108, 40, 1322, 395)),
    ('turn_back2', '转面 · 背侧', (1322, 40, 1572, 395)),
    ('fight', '战斗 / 生气', (775, 395, 1048, 768)),
    ('think', '思考 / 搞怪', (1068, 568, 1268, 893)),
    ('eat', '贪吃 / 开心', (1283, 395, 1575, 738)),
]
ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
def biggest(mask):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    return (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)

sprites = []
for sid, label, box in BOX:
    x0, y0, x1, y1 = [int(round(v * K)) for v in box]; x1 = min(x1, W); y1 = min(y1, H)
    c = img[y0:y1, x0:x1]
    Y = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY)
    passable = (cv2.dilate((Y <= T).astype(np.uint8), np.ones((3, 3), np.uint8)) == 0).astype(np.uint8)
    if sid == 'think':  # 半身像下缘没有收口的墨线，衣服直接接着画纸：只允许沿画纸颜色往里灌
        passable &= ((c.min(2) > 215) & (c.max(2).astype(int) - c.min(2) < 34)).astype(np.uint8)
    n, lab = cv2.connectedComponents(passable, connectivity=4)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    m = biggest((~np.isin(lab, edge[edge > 0])).astype(np.uint8))
    # 被手臂、尾巴围住的纸面空隙：均匀的米白色，和绷带、牙齿、背后圆标都能分开
    n3, lab3, st3, _ = cv2.connectedComponentsWithStats(passable & m, connectivity=4)
    holes = 0
    for i in range(1, n3):
        if st3[i, cv2.CC_STAT_AREA] < 40: continue
        px = c[lab3 == i].astype(np.float32); b, g, r = px.mean(0)
        if r > 247 and g > 243 and 230 < b < 247 and r - b > 8 and px.std(0).mean() < 4.5:
            m[cv2.dilate((lab3 == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = 0; holes += 1
    m = cv2.erode(m, np.ones((3, 3), np.uint8))
    # 贴着轮廓的红蓝铅笔线：比任何角色部位都细，开运算去掉后只把深色的尖端长回来
    core = biggest(cv2.morphologyEx(m, cv2.MORPH_OPEN, ell(9)))
    grow = cv2.dilate(core, ell(15)) & m & (c.max(2) < 150).astype(np.uint8)
    m = biggest(core | grow)
    ys, xs = np.where(m > 0); pad = 3
    a0, b0, a1, b1 = max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + pad + 1, m.shape[1]), min(ys.max() + pad + 1, m.shape[0])
    alpha = cv2.GaussianBlur(m[b0:b1, a0:a1] * 255, (3, 3), 0)
    rgba = np.dstack([c[b0:b1, a0:a1], alpha])
    cv2.imencode('.png', rgba)[1].tofile(os.path.join(OUT, sid + '.png'))
    sprites.append({'id': sid, 'name': label, 'src': 'assets/sheet/%s.png' % sid, 'rect': [int(x0 + a0), int(y0 + b0), int(a1 - a0), int(b1 - b0)]})
    print(sid, sprites[-1]['rect'], 'paper holes removed:', holes)

sw = [(1357, 770), (1417, 770), (1477, 770), (1538, 770), (1357, 835), (1417, 835), (1477, 835), (1538, 835)]
palette = []
for x, y in sw:
    px = img[int(y * K) - 6:int(y * K) + 7, int(x * K) - 6:int(x * K) + 7].reshape(-1, 3)
    b, g, r = np.median(px, 0).astype(int); palette.append('#%02x%02x%02x' % (r, g, b))

json.dump({'sheet': {'src': 'assets/sheet/sheet.png', 'w': W, 'h': H}, 'palette': palette, 'sprites': sprites}, open(os.path.join(OUT, 'sprites.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('palette', palette)
# 检查用拼图：深色底看白边，纸色底看实际观感
tiles = []
for s in sprites:
    im = cv2.imdecode(np.fromfile(os.path.join(OUT, s['id'] + '.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    f = 520 / im.shape[0]; im = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    a = im[:, :, 3:4].astype(np.float32) / 255
    for bgc in ((60, 40, 90), (220, 239, 248)):
        tiles.append((im[:, :, :3] * a + np.array(bgc, np.float32) * (1 - a)).astype(np.uint8))
row = lambda ts: np.hstack(ts)
cv2.imencode('.png', row(tiles[0:8:2] + tiles[1:2]))[1].tofile(str(ROOT / 'shots' / 'cut_check_a.png'))
cv2.imencode('.png', row(tiles[8:16:2]))[1].tofile(str(ROOT / 'shots' / 'cut_check_b.png'))