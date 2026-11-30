// 骨骼动作：u 从 0 到 1；角度单位是度（正值顺时针），位移单位是主立绘原图像素。
const sm = (x) => x * x * (3 - 2 * x);
const key = (u, pts) => {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [t0, v0] = pts[i - 1], [t1, v1] = pts[i]; return v0 + (v1 - v0) * sm((u - t0) / (t1 - t0)); }
  return pts[pts.length - 1][1];
};
const ramp = (u, a, b) => (u <= a ? 0 : u >= b ? 1 : sm((u - a) / (b - a)));
const env = (u, k = 0.12) => Math.min(ramp(u, 0, k), 1 - ramp(u, 1 - k, 1));
const sin = Math.sin, TAU = Math.PI * 2, PI = Math.PI;

export const CLIPS = {
  // 抡棒蓄力（棒子竖起、身子后仰）→ 一步冲出去横扫 → 定格震一下 → 收势
  strike(u) {
    const hit = ramp(u, 0.5, 0.54) - ramp(u, 0.6, 0.72);
    return {
      armL: key(u, [[0, 0], [0.3, -30], [0.44, -34], [0.54, 42], [0.78, 38], [1, 0]]),
      torso: key(u, [[0, 0], [0.3, -6], [0.54, 8], [0.78, 7], [1, 0]]),
      head: key(u, [[0, 0], [0.3, -4], [0.54, 5], [1, 0]]),
      armR: key(u, [[0, 0], [0.3, -8], [0.54, 12], [0.78, 10], [1, 0]]),
      x: key(u, [[0, 0], [0.3, -30], [0.54, 70], [0.78, 62], [1, 0]]) + sin(u * TAU * 28) * 7 * hit,
      y: key(u, [[0, 0], [0.3, 14], [0.46, 6], [0.54, 0], [1, 0]]),
      sx: key(u, [[0, 1], [0.3, 1.035], [0.54, 0.98], [0.62, 1.02], [1, 1]]),
      sy: key(u, [[0, 1], [0.3, 0.95], [0.54, 1.03], [0.62, 0.98], [1, 1]]),
      legL: key(u, [[0, 0], [0.54, 9], [0.78, 9], [1, 0]]),
      legR: key(u, [[0, 0], [0.54, -7], [0.78, -7], [1, 0]]),
      tail: key(u, [[0, 0], [0.3, -10], [0.54, 12], [0.78, 10], [1, 0]]),
    };
  },
  // 走过去再走回来：左右脚交替抬起，手臂反向摆，身子随步子起伏
  patrol(u) {
    const e = env(u, 0.06) * (1 - (ramp(u, 0.42, 0.47) - ramp(u, 0.53, 0.58)));
    const s = sin(u * 10 * PI);
    return {
      x: key(u, [[0, 0], [0.45, -240], [0.55, -240], [1, 0]]),
      y: -Math.abs(s) * 16 * e,
      legLy: -Math.max(0, s) * 36 * e, legRy: -Math.max(0, -s) * 36 * e,
      legL: s * 6 * e, legR: s * 6 * e,
      torso: s * 3 * e, head: -s * 2.5 * e,
      armL: -s * 10 * e, armR: s * 12 * e,
      tail: sin(u * TAU * 3) * 12 * env(u, 0.06),
    };
  },
  // 八拍：每拍一颠，胯左右扭，棒子大幅摆两次，右手跟拍，尾巴甩
  dance(u) {
    const e = env(u, 0.08), beat = Math.abs(sin(u * 8 * PI)), sway = sin(u * 4 * TAU);
    return {
      y: -beat * 24 * e, rot: sway * 2.5 * e,
      sx: 1 - (beat - 0.5) * 0.03 * e, sy: 1 + (beat - 0.5) * 0.03 * e,
      torso: sway * 7 * e, head: (-sway * 6 + sin(u * 8 * TAU) * 2) * e,
      armL: sin(u * 2 * TAU) * 26 * e, armR: -(14 + beat * 22) * e,
      legLy: -Math.max(0, sway) * 28 * e, legRy: -Math.max(0, -sway) * 28 * e, legL: sway * 5 * e, legR: sway * 5 * e,
      tail: sin(u * 6 * TAU) * 14 * e,
    };
  },
  jump(u) {
    const air = ramp(u, 0.22, 0.32) - ramp(u, 0.62, 0.72);
    return {
      y: key(u, [[0, 0], [0.2, 16], [0.3, -50], [0.46, -140], [0.62, -50], [0.7, 12], [0.82, 0]]),
      sx: key(u, [[0, 1], [0.2, 1.05], [0.32, 0.97], [0.62, 0.98], [0.7, 1.05], [0.85, 1]]),
      sy: key(u, [[0, 1], [0.2, 0.92], [0.32, 1.05], [0.62, 1.02], [0.7, 0.93], [0.85, 1]]),
      legLy: -34 * air, legRy: -34 * air, legL: 10 * air, legR: -10 * air,
      armR: -50 * air, armL: -18 * air, tail: 18 * air, head: -4 * air,
    };
  },
  somersault(u) {
    const tuck = ramp(u, 0.2, 0.32) - ramp(u, 0.7, 0.8);
    return {
      spin: key(u, [[0, 0], [0.22, 0], [0.74, -360], [1, -360]]),
      y: key(u, [[0, 0], [0.18, 18], [0.3, -120], [0.48, -220], [0.66, -120], [0.78, 10], [0.9, 0]]),
      sy: key(u, [[0, 1], [0.18, 0.92], [0.3, 1.04], [0.76, 1], [0.8, 0.92], [0.92, 1]]),
      sx: key(u, [[0, 1], [0.18, 1.05], [0.3, 0.98], [0.76, 1], [0.8, 1.05], [0.92, 1]]),
      legLy: -26 * tuck, legRy: -26 * tuck, legL: 18 * tuck, legR: -18 * tuck,
      armR: -30 * tuck, armL: -16 * tuck, tail: 20 * tuck, head: 6 * tuck,
    };
  },
  hello(u) {
    const e = env(u, 0.18), w = sin(u * 3 * TAU);
    return { armR: (-48 + w * 16) * e, torso: (-3 + w * 1.5) * e, head: 6 * e, y: -Math.abs(sin(u * 3 * PI)) * 8 * e, tail: sin(u * 2 * TAU) * 12 * e, armL: -4 * e };
  },
  laugh(u) {
    const e = env(u, 0.1), q = Math.abs(sin(u * 6 * PI)), j = sin(u * 12 * PI);
    return { y: -q * 16 * e, sx: 1 + (1 - q) * 0.03 * e, sy: 1 - (1 - q) * 0.03 * e, torso: (-4 + j * 1.5) * e, head: (-7 + j * 3) * e, armR: (-12 + j * 5) * e, armL: -6 * e, tail: sin(u * 4 * TAU) * 14 * e };
  },
  angry(u) {
    const e = env(u, 0.08), s = sin(u * 4 * PI), land = 1 - Math.abs(s);
    return {
      legLy: -Math.max(0, s) * 30 * e, legRy: -Math.max(0, -s) * 30 * e,
      y: -Math.abs(s) * 6 * e, sx: 1 + land * 0.025 * e, sy: 1 - land * 0.025 * e,
      torso: (4 + s * 2) * e, head: (3 + sin(u * 22 * PI) * 2.5) * e,
      armL: sin(u * 16 * PI) * 3 * e, armR: 8 * e, tail: (-10 + sin(u * 20 * PI) * 3) * e,
    };
  },
  daze(u) {
    const e = env(u, 0.15), s = sin(u * TAU);
    return { head: s * 7 * e, torso: s * 2.5 * e, tail: sin(u * TAU * 1.5) * 12 * e, armL: s * 4 * e, armR: -s * 3 * e, rot: s * e, y: (1 - Math.cos(u * 2 * TAU)) * 3 * e };
  },
};
