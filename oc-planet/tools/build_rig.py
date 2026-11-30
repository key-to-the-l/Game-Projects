from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'shots').mkdir(exist_ok=True)
# 主立绘 2D 骨骼：如意棒（后）/ 尾巴 / 身体 / 握棒左臂（前）四层，每层带分区图和网格骨骼权重。
# 尾巴是独立的一整根：原画两段可见尾巴 + 按原画中心线补出的遮挡段，全部只受尾骨驱动；手臂和棒子始终盖在它前面。
import cv2, numpy as np, json, os, base64
OUT = str(ROOT / 'demo' / 'assets' / 'sheet')
man = json.load(open(os.path.join(OUT, 'sprites.json'), encoding='utf-8'))
STEP = man['map_step']
im = cv2.imdecode(np.fromfile(os.path.join(OUT, 'main.png'), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
lab = cv2.imdecode(np.fromfile(os.path.join(OUT, 'main_map.png'), dtype=np.uint8), cv2.IMREAD_GRAYSCALE) // STEP
H, W = lab.shape; bgr = im[..., :3]; alpha = im[..., 3]; a = alpha > 0
yy, xx = np.mgrid[:H, :W].astype(np.float32)
ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
grow = lambda m, r: cv2.dilate(m.astype(np.uint8), ell(2 * r + 1)) > 0
def poly(pts):
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(pts)], 1); return m > 0
BODY_LABELS = [1, 2, 3, 4, 5, 6, 8]
BONES = ['torso', 'head', 'armL', 'armR', 'tail', 'legL', 'legR']
J = dict(hip=[575, 1000], neck=[590, 500], shoulderL=[462, 565], shoulderR=[718, 562], tail=[420, 925], hipL=[478, 1010], hipR=[668, 1010], feet=[575, 1320])

# ---------- 如意棒 ----------
ys, xs = np.where(lab == 7)
vx, vy, x0, y0 = [float(t) for t in cv2.fitLine(np.stack([xs, ys], 1).astype(np.float32), cv2.DIST_L2, 0, .01, .01).ravel()]
if vy > 0: vx, vy = -vx, -vy
U = (xx - x0) * vx + (yy - y0) * vy; V = -(xx - x0) * vy + (yy - y0) * vx
Rc = float(np.percentile(np.abs(V[lab == 7]), 97)); R = Rc + 4; Rcap = 1.9 * Rc + 4
umin = int(np.floor(U[a & (np.abs(V) < R)].min())); ui = np.round(U).astype(int) - umin
nU = int(ui[a].max()) + 1; valid = (ui >= 0) & (ui < nU); uc = np.clip(ui, 0, nU - 1)
def per_slice(mask): return np.bincount(uc[mask & valid], minlength=nU).astype(np.float32)
band = a & (np.abs(V) < .6 * Rc)
tot = per_slice(band); frac = per_slice(band & (lab == 7)) / np.maximum(tot, 1)
shaft = (frac > .35) & (tot > 3)
op = per_slice(a & (np.abs(V) < .5 * Rc))
idx = np.where(shaft)[0]; lo, hi = int(idx.min()), int(idx.max())
lo_e, hi_e = lo, hi
while lo_e - 1 >= 0 and op[lo_e - 1] > .5 * Rc: lo_e -= 1
while hi_e + 1 < nU and op[hi_e + 1] > .5 * Rc: hi_e += 1
cap = np.zeros(nU, bool); cap[lo_e:lo] = True; cap[hi + 1:hi_e + 1] = True
vis = shaft | cap
# 棒两侧黑边的实际位置：在背景透明的干净切片上量，被身体挡住的切片按两端插值。
near_band = valid & (np.abs(V) < R + 6)
busy = per_slice(near_band & a & (np.isin(lab, BODY_LABELS) | (np.abs(V) > R + 1)))
solid = valid & (alpha > 128) & (np.abs(V) < R + 1)
v_lo = np.full(nU, np.inf); v_hi = np.full(nU, -np.inf)
np.minimum.at(v_lo, uc[solid], V[solid]); np.maximum.at(v_hi, uc[solid], V[solid])
free = shaft & (busy == 0) & np.isfinite(v_lo)
def along(v):
    k = np.flatnonzero(free); m = np.array([np.median(v[k[max(i - 4, 0):i + 5]]) for i in range(len(k))])
    return np.interp(np.arange(nU), k, m)
v_lo, v_hi = along(v_lo), along(v_hi)
# 棒压在毛发（尾巴）上的那几段按量出来的黑边收紧：宽了会把尾巴的轮廓线带走，变成棒上的小凸起。
fur_near = np.convolve((per_slice(near_band & a & (lab == 5)) > 0).astype(np.float32), np.ones(25), 'same') > 0
tight = (V > v_lo[uc] - 1.6) & (V < v_hi[uc] + 1.6)
in_staff = a & valid & vis[uc] & np.where(cap[uc], np.abs(V) < Rcap, np.where(fur_near[uc], tight, np.abs(V) < R))
# 分区图把轮廓线也归进相邻色块：棒压在毛发上的地方，棒自己的黑边被算成了毛发，收回来。
staff_edge = in_staff & (lab == 5) & (bgr.max(-1) < 60)
staff_vis = in_staff & (~np.isin(lab, BODY_LABELS) | staff_edge)
staff_vis = cv2.morphologyEx(staff_vis.astype(np.uint8), cv2.MORPH_OPEN, ell(3)) > 0
run, best = 0, (0, 0)
for i in range(nU):
    if shaft[i] and frac[i] > .85: run += 1
    else: run = 0
    if run > best[0]: best = (run, i - run + 1)
L = min(30, best[0]); t0 = best[1] + (best[0] - L) // 2
synth = a & valid & (uc >= lo) & (uc <= hi) & (np.abs(V) < R) & ~staff_vis
Us = umin + t0 + np.mod(ui - t0, L).astype(np.float32)
mapx = (x0 + Us * vx - V * vy).astype(np.float32); mapy = (y0 + Us * vy + V * vx).astype(np.float32)
s_img = cv2.remap(bgr, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
s_a = cv2.remap(alpha, mapx, mapy, cv2.INTER_LINEAR)
s_lab = cv2.remap(lab, mapx, mapy, cv2.INTER_NEAREST)
staff_rgb = np.where(staff_vis[..., None], bgr, s_img)
staff_a = np.where(staff_vis, alpha, np.where(synth, s_a, 0)).astype(np.uint8)
staff_lab = np.where(staff_vis, lab, np.where(synth, s_lab, 0)).astype(np.uint8)
far = lambda u: [float(x0 + (umin + u) * vx), float(y0 + (umin + u) * vy)]
tip, butt = far(hi_e), far(lo_e)

# ---------- 一整根尾巴：原画可见部分 + 被如意棒压住的一段 + 藏在裤子后面的尾根 ----------
dark = bgr.max(-1) < 105
seed0 = (lab == 5) & (((xx < 300) & (yy > 500) & (yy < 1000)) | ((xx < 430) & (yy > 900) & (yy < 1020)))
n, cc, st, _ = cv2.connectedComponentsWithStats(seed0.astype(np.uint8), 8)
tail_seed = np.zeros((H, W), bool)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 2500 and st[i, cv2.CC_STAT_LEFT] < 300: tail_seed |= cc == i
tail_seed &= a & ~staff_vis
# 尾巴周围没有分区的像素（墨线、抗锯齿边）都跟尾巴走；紧贴如意棒、裤子等其他色块的轮廓留给它们自己。
other = a & (lab != 0) & ~tail_seed
d_other = cv2.distanceTransform((~other).astype(np.uint8), cv2.DIST_L2, 5)
tail_ink = a & ~tail_seed & (lab == 0) & grow(tail_seed, 9) & ~staff_vis & (d_other > 5.5)
tail_src = tail_seed | tail_ink
staff_a[tail_ink] = 0; staff_lab[tail_ink] = 0
fill_sel = tail_seed & (bgr.max(-1) >= 70)
ink_sel = tail_ink | (tail_seed & dark)
fill_col = np.median(bgr[fill_sel], 0) if fill_sel.any() else np.array([44, 58, 118], np.float32)
ink_col = np.median(bgr[ink_sel], 0) if ink_sel.any() else np.array([30, 34, 80], np.float32)
armL_poly = poly([(250, 515), (478, 515), (472, 600), (446, 660), (440, 715), (424, 770), (422, 925), (250, 925)])

root_zone_pre = (((xx - 420) / 78) ** 2 + ((yy - 925) / 84) ** 2) <= 1
# 下弯接近一段圆弧：按拟合圆心展开成「角度 × 半径」的直条，尾巴在直条里是一条横带。
ys_, xs_ = np.where(tail_seed & (yy > 905) & (xx < 440))
sol = np.linalg.lstsq(np.stack([2.0 * xs_, 2.0 * ys_, np.ones(len(xs_))], 1), xs_.astype(np.float64) ** 2 + ys_.astype(np.float64) ** 2, rcond=None)[0]
acx, acy = float(sol[0]), float(sol[1]); arad = float(np.sqrt(sol[2] + acx ** 2 + acy ** 2))
TH0, TH1, DTH, DR = -20.0, 175.0, .25, .5
R0 = arad - 75
thv = np.arange(TH0, TH1, DTH); rv = np.arange(R0, arad + 75, DR); nT = len(thv)
TT, RR = np.meshgrid(np.deg2rad(thv), rv)
pmx = (acx + RR * np.cos(TT)).astype(np.float32); pmy = (acy + RR * np.sin(TT)).astype(np.float32)
unwrap = lambda img, mode=cv2.INTER_LINEAR: cv2.remap(img, pmx, pmy, mode, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
ta = np.where(tail_src, alpha, 0).astype(np.float32) / 255
tail_pre = np.dstack([bgr.astype(np.float32) * ta[..., None], ta])          # 预乘的尾巴原画
u_pre = unwrap(tail_pre); u_fur = unwrap(tail_seed.astype(np.float32))
u_tail = unwrap(tail_src.astype(np.uint8), cv2.INTER_NEAREST) > 0
u_block = unwrap((staff_vis | other).astype(np.uint8), cv2.INTER_NEAREST) > 0
u_staff = unwrap(staff_vis.astype(np.uint8), cv2.INTER_NEAREST) > 0
# 每个角度上尾巴的内外沿；附近没有遮挡物、宽度完整的列才算「干净」，可以拿来取样。
m_in = np.full(nT, np.nan); m_out = np.full(nT, np.nan); clean = np.zeros(nT, bool)
for j in range(nT):
    idx = np.flatnonzero(u_tail[:, j])
    if len(idx) < 8: continue
    brk = np.flatnonzero(np.diff(idx) > 1)
    s0 = np.r_[idx[0], idx[brk + 1]]; s1 = np.r_[idx[brk], idx[-1]]
    k = int(np.argmax(s1 - s0)); i0, i1 = int(s0[k]), int(s1[k])
    m_in[j], m_out[j] = rv[i0], rv[i1]
    clean[j] = (i1 - i0) * DR > 28 and len(idx) - (i1 - i0 + 1) < 6 and not u_block[max(i0 - 8, 0):i1 + 9, j].any()
band_rows = (rv > arad - 30) & (rv < arad + 22)
hit = np.flatnonzero(u_staff[band_rows].any(0) & (thv > 80) & (thv < 165))
j1, j2 = int(hit.min()), int(hit.max())
while j1 > 0 and not clean[j1 - 1]: j1 -= 1
while j2 < nT - 1 and not clean[j2 + 1]: j2 += 1
G1, G2 = float(thv[j1]) - 1.0, float(thv[j2]) + 1.0                         # 如意棒压住的角度范围
jc = int(np.flatnonzero(thv >= 70)[0])
while jc > 0 and clean[jc - 1]: jc -= 1
TC = float(thv[jc]) + 1.0                                                   # 小于这个角度的尾巴被裤子挡住
tipj = np.flatnonzero((m_out - m_in > 10) & (thv < TC))
TT_TIP = float(thv[tipj.min()])
def med_fill(v, ok):
    out = np.full(nT, np.nan); h = int(1.0 / DTH)
    for j in np.flatnonzero(ok):
        seg = v[max(j - h, 0):j + h + 1][ok[max(j - h, 0):j + h + 1]]
        out[j] = np.median(seg)
    good = ~np.isnan(out)
    return np.interp(thv, thv[good], out[good])
ok_main = clean & (thv >= TC)
e_in = med_fill(m_in, ok_main | ((thv >= TT_TIP) & (thv < TC) & ~np.isnan(m_in)))
e_out = med_fill(m_out, ok_main)
win = lambda lo_, hi_: clean & (thv >= lo_) & (thv <= hi_)
w_ref = float(np.median((m_out - m_in)[win(TC, TC + 7)]))
fit_sel = (thv >= TT_TIP + 1) & (thv <= TT_TIP + 10)
slope = float(np.polyfit(thv[fit_sel], e_in[fit_sel], 1)[0])
below = thv < TT_TIP
e_in[below] = np.interp(TT_TIP, thv, e_in) + slope * (thv[below] - TT_TIP)
capz = thv < TC
e_out[capz] = e_in[capz] + w_ref
# 取样：把每个干净的列按「内沿 0 → 外沿 1」归一化，得到横截面（外墨线、暗部、亮带、内墨线）。
rho = np.linspace(-.3, 1.3, 129); K = len(rho)
nmx = np.tile(np.arange(nT, dtype=np.float32), (K, 1))
nmy = ((e_in[None] + rho[:, None] * (e_out - e_in)[None] - R0) / DR).astype(np.float32)
N_pre = cv2.remap(u_pre, nmx, nmy, cv2.INTER_LINEAR); N_fur = cv2.remap(u_fur, nmx, nmy, cv2.INTER_LINEAR)
def profile(sel):
    return np.concatenate([np.median(N_pre[:, sel], 1), np.median(N_fur[:, sel], 1)[:, None]], 1)   # (K, 5)
PL, PR, PC = profile(win(G1 - 7, G1 - .5)), profile(win(G2 + .5, G2 + 7)), profile(win(TC + .5, TC + 7))
def sample(Pf, q):
    f = (q - rho[0]) / (rho[1] - rho[0]); i0 = np.clip(np.floor(f).astype(int), 0, K - 2); t = np.clip(f - i0, 0, 1)[:, None]
    return Pf[i0] * (1 - t) + Pf[i0 + 1] * t
ang = np.degrees(np.arctan2(yy - acy, xx - acx)); ang = np.where(ang < -90, ang + 360, ang)
rad_ = np.hypot(xx - acx, yy - acy)
p_in = np.interp(ang, thv, e_in); p_out = np.interp(ang, thv, e_out)
rho_px = (rad_ - p_in) / np.maximum(p_out - p_in, 1)
in_band = (rho_px > -.3) & (rho_px < 1.3)
# 裤子压着尾巴的那一段，裤子自己的轮廓线留在身体层，尾巴层在它下面接着画。
T_END = TT_TIP - 14.0
d_pants = cv2.distanceTransform((~(a & (lab == 4))).astype(np.uint8), cv2.DIST_L2, 5)
pants_ink = a & (bgr.max(-1) < 60) & (d_pants < 6.5) & (lab != 4) & root_zone_pre & (tail_seed | tail_ink)
tail_seed &= ~pants_ink; tail_ink &= ~pants_ink
tail_src = tail_seed | tail_ink; tail_pre[pants_ink] = 0
tail_fur = tail_seed.astype(np.float32)
# 1) 如意棒压住的一段：两侧横截面沿弧向渐变过去，轮廓和明暗都接着原画走。
RAMP = 2.0
gz = in_band & (ang > G1 - RAMP) & (ang < G2 + RAMP)
tq = np.clip((ang[gz] - G1) / (G2 - G1), 0, 1); tq = (tq * tq * (3 - 2 * tq))[:, None]
fill_g = sample(PL, rho_px[gz]) * (1 - tq) + sample(PR, rho_px[gz]) * tq
wg = np.clip(np.minimum(ang[gz] - (G1 - RAMP), (G2 + RAMP) - ang[gz]) / RAMP, 0, 1)
wg = np.where(a[gz] | (wg < 1), wg, 0)[:, None]        # 原画里是透明背景的地方不补，静止时不会多出一块
tail_pre[gz] = tail_pre[gz] * (1 - wg) + fill_g[:, :4] * wg
tail_fur[gz] = tail_fur[gz] * (1 - wg[:, 0]) + fill_g[:, 4] * wg[:, 0]
# 2) 尾根：横截面顺着弧线延伸到裤子后面，尾巴甩开时露出来的是连续的尾巴。
cz = in_band & (ang > T_END) & (ang < TC + RAMP) & root_zone_pre & (tail_src | (alpha >= 250))   # 半透明的边缘像素不补，静止时不会压深
fill_c = sample(PC, rho_px[cz])
fill_c[:, :4] *= np.clip((ang[cz] - T_END) / 4.0, 0, 1)[:, None]
hidden = a & ~tail_src
near_hidden = cv2.GaussianBlur(grow(hidden, 3).astype(np.float32), (0, 0), 1.0)
wc = np.where(tail_src[cz], np.clip(near_hidden[cz] * 1.3, 0, 1), 1.0)
wc = (wc * np.clip((TC + RAMP - ang[cz]) / RAMP, 0, 1))[:, None]
wc = np.where(tail_src[cz][:, None], wc * fill_c[:, 3:4], 1.0)   # 原画尾巴像素只向不透明的补画过渡，不会被抹掉
tail_pre[cz] = tail_pre[cz] * (1 - wc) + fill_c[:, :4] * wc
tail_fur[cz] = tail_fur[cz] * (1 - wc[:, 0]) + fill_c[:, 4] * wc[:, 0]
tail_af = np.clip(tail_pre[..., 3], 0, 1)
tail_rgb = tail_pre[..., :3] / np.maximum(tail_af[..., None], 1e-3)
# 上弯原画里有一道横向明暗线，动起来像接缝：只在尾巴内部把它抹淡，轮廓不动。
vis = tail_seed.astype(np.float32)
acc = cv2.GaussianBlur(bgr.astype(np.float32) * vis[..., None], (0, 0), 8)
wgt = cv2.GaussianBlur(vis, (0, 0), 8)
local_color = np.tile(fill_col, (H, W, 1)).astype(np.float32)
np.divide(acc, wgt[..., None], out=local_color, where=wgt[..., None] > 1e-4)
line_zone = (yy >= 562) & (yy <= 600) & (xx < 270) & tail_seed & (cv2.erode(tail_seed.astype(np.uint8), ell(9)) > 0)
vblur = cv2.GaussianBlur(local_color, (1, 21), 0)
lw = (np.clip(1 - np.abs(yy - 581) / 19, 0, 1) * .95)[..., None]
tail_rgb[line_zone] = tail_rgb[line_zone] * (1 - lw[line_zone]) + vblur[line_zone] * lw[line_zone]
tail_rgb = np.clip(tail_rgb, 0, 255).astype(np.uint8)
tail_a = np.round(tail_af * 255).astype(np.uint8)
tail_shape = tail_a > 8
synth_tail = tail_shape & ~tail_src
tail_lab = np.where(tail_shape & (tail_fur > .5), 5, 0).astype(np.uint8)
# 补画段里不属于如意棒的零碎像素也归尾巴，免得留在别的层里跟着别的骨头跑。
gap_zone = np.zeros((H, W), bool); gap_zone[gz] = True
tail_owned = tail_src | (gap_zone & tail_shape & a & ~staff_vis)
root_zone = root_zone_pre
print('outline px returned to staff %d, to pants %d' % (staff_edge.sum(), pants_ink.sum()))
print('tail arc: center %.1f %.1f r %.1f | staff gap %.1f..%.1f deg, pants from %.1f, tip %.1f | width L/R/root %.1f %.1f %.1f' % (
    acx, acy, arad, G1, G2, TC, TT_TIP, float(np.median((m_out - m_in)[win(G1 - 7, G1 - .5)])), float(np.median((m_out - m_in)[win(G2 + .5, G2 + 7)])), w_ref))

# ---------- 握棒左臂 / 身体 / 压在尾巴前面的棒段 ----------
staff_front = staff_vis & ((yy > 895) | tail_shape)      # 握手以下的棒在尾巴前面；尾巴最多上甩到握手下沿
# 手臂层只留连成一片的手臂：多边形边缘割进来的裤边还给身体，被割掉的手底边并回手臂，贴着尾巴的零碎跟尾巴走。
def parts(mask):
    n, cc, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8)
    return cc, [(i, [int(v) for v in st[i]]) for i in range(1, n)]
cc, comps = parts(a & armL_poly & ~tail_owned & ~staff_vis)
front = np.isin(cc, [i for i, b in comps if b[4] >= 1200])
cc, comps = parts(a & ~front & ~staff_vis & ~tail_owned)
near_front, near_tail = grow(front, 2), grow(tail_src, 2)
gap_ang = (ang > G1 - RAMP) & (ang < G2 + RAMP) & (np.abs(rad_ - arad) < 60)
tail_extra = np.zeros((H, W), bool); dropped = np.zeros((H, W), bool); moved = []
for i, (bx, by, bw, bh, area) in comps:
    if area >= 600: continue
    box = np.s_[by:by + bh, bx:bx + bw]; m = cc[box] == i
    if gap_ang[box][m].all(): dropped[box] |= m; moved.append(('drop', bx, by, bw, bh, area))       # 棒和尾巴交界处的零星墨点，补画后不需要
    elif (m & near_tail[box]).any(): tail_extra[box] |= m; moved.append(('tail', bx, by, bw, bh, area))
    elif (m & near_front[box]).any(): front[box] |= m; moved.append(('front', bx, by, bw, bh, area))
print('fragments reassigned: %s' % moved)
tail_rgb[tail_extra] = bgr[tail_extra]; tail_a[tail_extra] = alpha[tail_extra]; tail_lab[tail_extra] = 0
tail_shape = tail_a > 8; tail_owned |= tail_extra | dropped
armR_poly = poly([(722, 515), (900, 515), (900, 790), (700, 790), (702, 705), (742, 700), (742, 560)])
body = a & ~front & ~staff_vis
closed = cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_CLOSE, ell(71)) > 0
behind = closed & front & ~tail_shape
zone = grow(front, 40)
fill = cv2.inpaint(bgr, ((front | ~body) & zone).astype(np.uint8), 9, cv2.INPAINT_TELEA)
rim = behind & ~(cv2.erode(closed.astype(np.uint8), ell(7)) > 0)
fill[rim] = (5, 6, 29)
dist, near = cv2.distanceTransformWithLabels((~body).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
lut = np.zeros(near.max() + 1, np.uint8); lut[near[body]] = lab[body]
body_rgb = np.where(behind[..., None] & ~body[..., None], fill, bgr)
ba = np.where(body, alpha, 0).astype(np.float32)
ba = np.maximum(ba, cv2.GaussianBlur(behind.astype(np.float32), (0, 0), .8) * 255 * (~body))
body_a = ba.astype(np.uint8); body_lab = np.where(body, lab, np.where(behind, lut[near], 0)).astype(np.uint8)
body_lab[rim] = 0
# 身体层让出完整尾形，根部用椭圆过渡；尾层自己拥有全部尾色和尾线。
cut = tail_shape & ~root_zone
body_a[cut] = 0; body_lab[cut] = 0
body_a[tail_owned] = 0; body_lab[tail_owned] = 0
front_rgb = bgr
front_a = np.where(front | staff_front, alpha, 0).astype(np.uint8)
front_lab = np.where(front | staff_front, lab, 0).astype(np.uint8)
occl_cut = tail_owned
front_a[occl_cut] = 0; front_lab[occl_cut] = 0
# 棒在握手处分成前后两层：两层重叠一段，贴图缩小后接缝处不会透出一道浅线。
back_cut = (staff_front & ((yy > 942) | (alpha < 250))) | occl_cut   # 重叠段里半透明的边缘像素只留前层一份，不叠深
staff_a[back_cut] = 0; staff_lab[back_cut] = 0
# 棒身平铺时偶尔取到尾巴色，改成棒身本色，避免一截尾巴跟着手臂骨跑
bad = (staff_a > 0) & (staff_lab == 5)
if bad.any():
    staff_rgb[bad] = np.median(bgr[a & (lab == 7)], 0).astype(np.uint8); staff_lab[bad] = 7
# 如意棒层在尾巴附近剩下的孤立平铺像素没有来源，去掉；其余各层若还有孤立小块，列出来备查。
def small_parts(al, max_area):
    n, cc, st, _ = cv2.connectedComponentsWithStats((al > 8).astype(np.uint8), 8)
    out = np.zeros((H, W), bool); boxes = []
    for i in range(1, n):
        x, y, w, h, area = [int(v) for v in st[i]]
        if area < max_area and x + w < 470 and y > 500 and y + h < 1100:
            out |= cc == i; boxes.append((x, y, w, h, area))
    return out, boxes
cut, boxes = small_parts(staff_a, 50)
staff_a[cut] = 0; staff_lab[cut] = 0
print('staff specks removed %d px | small parts left: body %s front %s' % (cut.sum(), small_parts(body_a, 600)[1], small_parts(front_a, 1200)[1]))

# ---------- 网格权重：尾巴整根锁到尾骨 ----------
G = 10; cols, rows = W // G + 2, H // G + 2
gx = np.minimum(np.arange(cols) * G, W - 1); gy = np.minimum(np.arange(rows) * G, H - 1)
def b64(arr): return base64.b64encode(np.ascontiguousarray(arr, np.uint8).tobytes()).decode()
def cells(al):
    small = np.zeros((rows - 1, cols - 1), np.uint8)
    for j in range(rows - 1):
        for i in range(cols - 1):
            small[j, i] = (al[j * G:(j + 1) * G + 1, i * G:(i + 1) * G + 1] > 0).any()
    return cv2.dilate(small, np.ones((3, 3), np.uint8))
bodyB = np.zeros((H, W), np.uint8)
bodyB[armR_poly] = 3; bodyB[(yy > 1005) & (xx < 572)] = 5; bodyB[(yy > 1005) & (xx >= 572)] = 6
bodyB[yy < 505] = 1
own = body | behind | tail_shape
d2, near2 = cv2.distanceTransformWithLabels((~own).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
lut2 = np.zeros(near2.max() + 1, np.uint8); lut2[near2[own]] = bodyB[own]; bodyB = lut2[near2]
def soft(Bm, sigma):
    ws = np.stack([cv2.GaussianBlur((Bm == i).astype(np.float32), (0, 0), sigma)[gy][:, gx] for i in range(7)], -1)
    ws /= np.maximum(ws.sum(-1, keepdims=True), 1e-6); return np.round(ws * 255).astype(np.uint8)
w_body = soft(bodyB, 13)
w_tail = np.zeros((rows, cols, 7), np.uint8); w_tail[..., 4] = 255
gX, gY = np.meshgrid(gx, gy)
k = np.clip((np.hypot(gX - J['shoulderL'][0], gY - J['shoulderL'][1]) - 18) / 55, 0, 1)
w_front = np.zeros((rows, cols, 7), np.uint8); w_front[..., 2] = np.round(k * 255); w_front[..., 0] = 255 - w_front[..., 2]
w_staff = np.zeros((rows, cols, 7), np.uint8); w_staff[..., 2] = 255
layers = []
for lid, rgb, al, lb, w in (('staff', staff_rgb, staff_a, staff_lab, w_staff), ('tail', tail_rgb, tail_a, tail_lab, w_tail),
                            ('body', body_rgb, body_a, body_lab, w_body), ('front', front_rgb, front_a, front_lab, w_front)):
    cv2.imencode('.png', np.dstack([rgb, al]))[1].tofile(os.path.join(OUT, 'rig_%s.png' % lid))
    cv2.imencode('.png', (lb * STEP).astype(np.uint8))[1].tofile(os.path.join(OUT, 'rig_%s_map.png' % lid))
    layers.append({'id': lid, 'src': 'assets/sheet/rig_%s.png' % lid, 'map': 'assets/sheet/rig_%s_map.png' % lid, 'weights': b64(w), 'cells': b64(cells(al))})
man['rig'] = {'pose': 'main', 'size': [W, H], 'grid': G, 'cols': cols, 'rows': rows, 'bones': BONES, 'joints': J, 'staff_tip': tip, 'staff_butt': butt, 'layers': layers}
json.dump(man, open(os.path.join(OUT, 'sprites.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

# 自检：四层按实际绘制顺序叠回去，静止帧应和原立绘重合
def over(dst, rgb, al):
    k = al[..., None].astype(np.float32) / 255; return dst * (1 - k) + rgb * k
order = ((staff_rgb, staff_a), (tail_rgb, tail_a), (body_rgb, body_a), (front_rgb, front_a))
comp = np.full((H, W, 3), 255, np.float32)
for rgb, al in order: comp = over(comp, rgb.astype(np.float32), al)
ref = over(np.full((H, W, 3), 255, np.float32), bgr.astype(np.float32), alpha)
err = np.abs(comp - ref).max(-1)
coverage = np.zeros((H, W), bool)
for _, al in order: coverage |= al > 5
n2, tc, ts, _ = cv2.connectedComponentsWithStats((tail_a > 50).astype(np.uint8), 8)
tail_parts = sorted([int(ts[i, cv2.CC_STAT_AREA]) for i in range(1, n2)], reverse=True)
print('tail: seed %d src %d synth %d shape %d parts %s fill %s ink %s' % (tail_seed.sum(), tail_src.sum(), synth_tail.sum(), tail_shape.sum(), tail_parts[:4], fill_col.round().tolist(), ink_col.round().tolist()))
print('staff moved to front %d, bad staff px %d | tail bone joint %s' % (staff_front.sum(), int(bad.sum()), J['tail']))
print('px: staff_vis %d front %d behind %d | recompose max err %.0f, px>8 %d, extra alpha %d, missing alpha %d' %
      (staff_vis.sum(), front.sum(), behind.sum(), err.max(), int((err > 8).sum()), int((coverage & ~a).sum()), int((a & ~coverage).sum())))
COL = np.array([(170, 170, 170), (0, 200, 255), (0, 0, 255), (255, 0, 0), (0, 160, 0), (255, 0, 255), (255, 200, 0)], np.float32)
vis_img = np.full((H, W, 3), 245, np.float32)
bm = body_a > 0; vis_img[bm] = bgr[bm] * .45 + COL[bodyB[bm]] * .55
vis_img[tail_a > 0] = bgr[tail_a > 0] * .5 + np.array((0, 190, 0), np.float32) * .5
vis_img[staff_a > 0] = (0, 230, 230); vis_img[synth] = (0, 120, 120)
vis_img[front_a > 0] = bgr[front_a > 0] * .4 + np.array((60, 60, 255), np.float32) * .6
for (x, y) in J.values(): cv2.circle(vis_img, (int(x), int(y)), 11, (0, 0, 0), -1)
cv2.imencode('.jpg', cv2.resize(vis_img.astype(np.uint8), None, fx=.26, fy=.26, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 55])[1].tofile(str(ROOT / 'shots' / '_rig.jpg'))
