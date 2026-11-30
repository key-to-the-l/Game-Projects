from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'shots').mkdir(exist_ok=True)
# 四层按绘制顺序叠回去，与原画逐像素比较；列出差异集中的区域。
from pathlib import Path
import sys, cv2, numpy as np
SHEET = Path(str(ROOT / 'demo' / 'assets' / 'sheet'))
D = Path(sys.argv[1]) if len(sys.argv) > 1 else SHEET
def read(n): return cv2.imdecode(np.fromfile(D / n, np.uint8), cv2.IMREAD_UNCHANGED).astype(np.float32)
orig = cv2.imdecode(np.fromfile(SHEET / 'main.png', np.uint8), cv2.IMREAD_UNCHANGED).astype(np.float32); H, W = orig.shape[:2]
def over(dst, im): k = im[..., 3:4] / 255; return dst * (1 - k) + im[..., :3] * k
comp = np.full((H, W, 3), 255, np.float32); cover = np.zeros((H, W), bool)
for lid in [k for k in ('staff', 'tail', 'body', 'front') if (D / ('rig_%s.png' % k)).exists()]:
    im = read('rig_%s.png' % lid); comp = over(comp, im); cover |= im[..., 3] > 5
ref = over(np.full((H, W, 3), 255, np.float32), orig)
err = np.abs(comp - ref).max(-1)
bad = err > 8
print(D.name, end=': ')
print('px>8 %d | px>24 %d | max %.0f | missing alpha %d | extra alpha %d' % (bad.sum(), (err > 24).sum(), err.max(), ((orig[..., 3] > 0) & ~cover).sum(), (cover & (orig[..., 3] == 0)).sum()))
blob = cv2.dilate(bad.astype(np.uint8), np.ones((25, 25), np.uint8))
n, cc, st, _ = cv2.connectedComponentsWithStats(blob, 8)
rows = []
for i in range(1, n):
    m = (cc == i) & bad
    ys, xs = np.where(m)
    rows.append((int(m.sum()), int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), float(err[m].mean()), float(err[m].max())))
for r in sorted(rows, reverse=True)[:12]:
    print('  %5d px  box x %d..%d y %d..%d  mean %.0f max %.0f' % (r[0], r[1], r[3], r[2], r[4], r[5], r[6]))
