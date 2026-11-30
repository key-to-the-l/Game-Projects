// 主立绘按如意棒、尾巴、身体、握棒左臂的顺序叠放；四层各有一张由骨骼驱动的网格。
import { manifest, rigCanvas } from './art.js';

const PAD = { l: 330, r: 330, t: 440, b: 40 }; // 动作会超出立绘本身的范围
const VS = `attribute vec2 aPos; attribute vec4 aW0; attribute vec3 aW1;
uniform vec3 uM[14]; uniform vec4 uView; uniform vec2 uSize; varying vec2 vUV;
vec2 b(vec3 r0, vec3 r1, vec3 p) { return vec2(dot(r0, p), dot(r1, p)); }
void main() {
  vec3 p = vec3(aPos, 1.0);
  vec2 o = aW0.x * b(uM[0], uM[1], p) + aW0.y * b(uM[2], uM[3], p) + aW0.z * b(uM[4], uM[5], p) + aW0.w * b(uM[6], uM[7], p)
         + aW1.x * b(uM[8], uM[9], p) + aW1.y * b(uM[10], uM[11], p) + aW1.z * b(uM[12], uM[13], p);
  gl_Position = vec4((o.x + uView.x) / uView.z * 2.0 - 1.0, 1.0 - (o.y + uView.y) / uView.w * 2.0, 0.0, 1.0);
  vUV = aPos / uSize;
}`;
const FS = `precision mediump float; uniform sampler2D uTex; varying vec2 vUV; void main() { gl_FragColor = texture2D(uTex, vUV); }`;

let state, gl, canvas, prog, loc, posBuf, posCPU, layers, W, H, CW, CH, J, raf = 0, done = null, sprite = null;
const boxCache = new WeakMap();
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// 2×3 仿射矩阵 [a, b, c, d, e, f]：x' = a x + b y + c，y' = d x + e y + f
const mul = (A, B) => [A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2],
  A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5]];
const T = (x, y) => [1, 0, x, 0, 1, y];
const R = (deg) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [c, -s, 0, s, c, 0]; };
const S = (sx, sy) => [sx, 0, 0, 0, sy, 0];
const about = (p, M) => mul(T(p[0], p[1]), mul(M, T(-p[0], -p[1])));

function compile(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function init(container) {
  const rig = manifest().rig; if (!rig) return false;
  canvas = document.createElement('canvas'); canvas.className = 'rigview'; canvas.hidden = true; container.appendChild(canvas);
  // 角色边缘的半透明墨线已由贴图提供；画布无需再对网格边缘做多重采样。
  gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return false;
  prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
  loc = Object.fromEntries(['aPos', 'aW0', 'aW1'].map((n) => [n, gl.getAttribLocation(prog, n)]));
  for (const n of ['uM', 'uView', 'uSize', 'uTex']) loc[n] = gl.getUniformLocation(prog, n);
  [W, H] = rig.size; CW = W + PAD.l + PAD.r; CH = H + PAD.t + PAD.b; J = rig.joints;
  const { cols, rows, grid: G } = rig, nv = cols * rows;
  const pos = new Float32Array(nv * 2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const v = j * cols + i; pos[v * 2] = Math.min(i * G, W - 1); pos[v * 2 + 1] = Math.min(j * G, H - 1); }
  posCPU = pos; posBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  layers = rig.layers.map((l) => {
    const w = b64(l.weights), w0 = new Float32Array(nv * 4), w1 = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) {
      let s = 0; for (let k = 0; k < 7; k++) s += w[v * 7 + k];
      const f = s ? 1 / s : 0;
      for (let k = 0; k < 4; k++) w0[v * 4 + k] = w[v * 7 + k] * f;
      for (let k = 0; k < 3; k++) w1[v * 3 + k] = w[v * 7 + 4 + k] * f;
      if (!s) w0[v * 4] = 1;
    }
    const cells = b64(l.cells), idx = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      if (!cells[j * (cols - 1) + i]) continue;
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1; idx.push(a, b, d, a, d, c);
    }
    const buf = (data, target = gl.ARRAY_BUFFER) => { const x = gl.createBuffer(); gl.bindBuffer(target, x); gl.bufferData(target, data, gl.STATIC_DRAW); return x; };
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { id: l.id, cw0: w0, cw1: w1, verts: [...new Set(idx)], w0: buf(w0), w1: buf(w1), ib: buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER), n: idx.length, tex, src: null };
  });
  return true;
}

export const rigReady = (container) => (state ??= (() => { try { return init(container); } catch (e) { console.warn('骨骼动画不可用：', e); return false; } })());

function bones(ch, fit) {
  const g = (k, d = 0) => ch[k] ?? d;
  let root = mul(T(g('x'), g('y')), about(J.feet, mul(R(g('rot')), S(g('sx', 1), g('sy', 1)))));
  if (fit) root = mul(fit, root);
  root = mul(root, about(J.center || [575, 700], R(g('spin'))));
  const torso = mul(root, about(J.hip, R(g('torso'))));
  const leg = (side) => mul(root, mul(T(g('leg' + side + 'x'), g('leg' + side + 'y')), about(J['hip' + side], R(g('leg' + side)))));
  return [torso, mul(torso, about(J.neck, R(g('head')))), mul(torso, about(J.shoulderL, R(g('armL')))),
    mul(torso, about(J.shoulderR, R(g('armR')))), mul(torso, about(J.tail, R(g('tail')))), leg('L'), leg('R')];
}

// 一个动作全程会占到的范围（原图像素）：每隔 1/25 取一帧，把各层可见网格顶点蒙皮后求外接框
function motionBox(clip) {
  let b = boxCache.get(clip); if (b) return b;
  b = [1e9, 1e9, -1e9, -1e9];
  for (let k = 0; k <= 25; k++) {
    const Ms = bones(clip(k / 25));
    for (const L of layers) for (let n = 0; n < L.verts.length; n += 2) {
      const v = L.verts[n], x = posCPU[v * 2], y = posCPU[v * 2 + 1];
      let ox = 0, oy = 0;
      for (let i = 0; i < 7; i++) {
        const w = i < 4 ? L.cw0[v * 4 + i] : L.cw1[v * 3 + i - 4]; if (!w) continue;
        const M = Ms[i]; ox += w * (M[0] * x + M[1] * y + M[2]); oy += w * (M[3] * x + M[4] * y + M[5]);
      }
      if (ox < b[0]) b[0] = ox; if (oy < b[1]) b[1] = oy; if (ox > b[2]) b[2] = ox; if (oy > b[3]) b[3] = oy;
    }
  }
  boxCache.set(clip, b); return b;
}
// 让整段动作留在 area（相对舞台角色区域的 CSS 像素）里：以脚底为中心缩小，再左右挪
function fitFor(clip, el, area) {
  if (!area) return null;
  const s = el.offsetHeight / H, ox = el.offsetLeft, oy = el.offsetTop, [L, Tp, Rt, B] = motionBox(clip), [px, py] = J.feet;
  let f = Math.min(1, (area.r - area.l) / ((Rt - L) * s));
  if (Tp < py) f = Math.min(f, (oy + py * s - area.t) / ((py - Tp) * s));
  if (B > py) f = Math.min(f, (area.b - oy - py * s) / ((B - py) * s));
  f = Math.max(0.4, f);
  const l = ox + (px + (L - px) * f) * s, r = ox + (px + (Rt - px) * f) * s;
  const dx = l < area.l ? area.l - l : r > area.r ? area.r - r : 0;
  return { f, dx: dx / s };
}
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function fitAt(fit, u) {
  if (!fit || (fit.f === 1 && !fit.dx)) return null;
  const w = Math.min(ease(u / 0.12), ease((1 - u) / 0.12)), f = 1 + (fit.f - 1) * w;
  return mul(T(fit.dx * w, 0), about(J.feet, S(f, f)));
}

function draw(ch, fit) {
  const m = new Float32Array(42);
  bones(ch, fit).forEach((M, i) => m.set(M, i * 6));
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(prog);
  gl.uniform3fv(loc.uM, m); gl.uniform4f(loc.uView, PAD.l, PAD.t, CW, CH); gl.uniform2f(loc.uSize, W, H); gl.uniform1i(loc.uTex, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);
  for (const L of layers) {
    gl.bindBuffer(gl.ARRAY_BUFFER, L.w0); gl.enableVertexAttribArray(loc.aW0); gl.vertexAttribPointer(loc.aW0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, L.w1); gl.enableVertexAttribArray(loc.aW1); gl.vertexAttribPointer(loc.aW1, 3, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.tex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ib); gl.drawElements(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0);
  }
}

// 贴图先按显示大小用高质量缩放缩好再上传：WebGL1 的非 2 次幂贴图没有 mipmap，直接缩小会让线稿起锯齿
function upload(colors, face) {
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const k = Math.min(1, (canvas.width / CW) * 1.15), tw = Math.round(W * k), th = Math.round(H * k);
  for (const L of layers) {
    const src = rigCanvas(L.id, colors, face);
    if (src === L.src && L.tw === tw) continue;
    const c = document.createElement('canvas'); c.width = tw; c.height = th;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, tw, th);
    gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); L.src = src; L.tw = tw;
  }
}

// 和舞台上的主立绘对齐：脚底位置、显示大小都一样
function place(el) {
  const s = el.offsetHeight / H, dpr = Math.min(window.devicePixelRatio || 1, 2);
  Object.assign(canvas.style, { left: el.offsetLeft - PAD.l * s + 'px', top: el.offsetTop - PAD.t * s + 'px', width: CW * s + 'px', height: CH * s + 'px' });
  const w = Math.min(Math.round(CW * s * dpr), 2400);
  if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * CH) / CW); }
}

export function stopRig() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  if (canvas) canvas.hidden = true;
  if (sprite) sprite.style.visibility = '';
  const d = done; done = null; sprite = null; if (d) d();
}

// clip(u, ms) 返回各骨骼的参数；el 是当前显示主立绘的 canvas
export function playRig(clip, ms, colors, face, el, area) {
  stopRig();
  place(el); upload(colors, face);
  const fit = fitFor(clip, el, area);
  return new Promise((resolve) => {
    done = resolve; sprite = el;
    const t0 = performance.now();
    const frame = (now) => {
      const u = Math.min(1, (now - t0) / ms);
      draw(clip(u), fitAt(fit, u));
      if (canvas.hidden) { canvas.hidden = false; el.style.visibility = 'hidden'; }
      if (u < 1) raf = requestAnimationFrame(frame); else stopRig();
    };
    raf = requestAnimationFrame(frame);
  });
}
// 测试用：直接画某一帧
export function rigFrame(clip, u, colors, face, el, area) { place(el); upload(colors, face); draw(clip(u), fitAt(fitFor(clip, el, area), u)); canvas.hidden = false; el.style.visibility = 'hidden'; }

// 测试用：拿到各层，便于单独渲染某一层
export const __rigLayers = () => layers;
