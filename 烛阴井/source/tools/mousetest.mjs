import { Input } from '../src/game/input.js';
let T = 0; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
function mk() { const h = {}; globalThis.window = { addEventListener: (t, f) => { h[t] = f; } }; globalThis.document = { addEventListener: () => {}, pointerLockElement: null }; const inp = new Input({ addEventListener: () => {} }); inp.locked = true; inp.h = h; return inp; }
// 按帧推进：frameMs 一帧多长；moves[i] 是第 i 帧里到达的那一拍位移（0 = 这一帧鼠标没动）
function run(name, frameMs, moves) { const inp = mk(); T = 1000; let got = 0, want = 0, worst = 0; for (let i = 0; i < 30; i++) { T += frameMs; inp.endFrame(); }
  for (const m of moves) { T += frameMs; const dx = Array.isArray(m) ? m[0] : m, real = !Array.isArray(m); if (dx) { inp.h.mousemove({ movementX: dx, movementY: 0, timeStamp: T }); if (real) want += dx; } got += inp.mdx; if (Math.abs(inp.mdx) > worst) worst = Math.abs(inp.mdx); inp.endFrame(); }
  console.log(name.padEnd(46), 'want', String(want).padStart(6), 'got', String(got).padStart(6), 'worst/frame', String(worst).padStart(5), 'spikes', inp.spikes); }
const still = (n) => Array(n).fill(0);
run('60fps  静止后孤立假位移 300', 16.7, [...still(40), [300], ...still(20)]);
run('60fps  静止后孤立假位移 700', 16.7, [...still(40), [700], ...still(20)]);
run('60fps  匀速转动中夹一拍假位移 500', 16.7, [...Array(20).fill(6), [-500], ...Array(20).fill(6)]);
run('60fps  静止后真甩枪', 16.7, [...still(40), 60, 180, 300, 300, 200, 80, 20, ...still(5)]);
run('60fps  高速鼠标真甩枪(1600DPI)', 16.7, [...still(40), 250, 700, 900, 600, 200, ...still(5)]);
run('144fps 静止后孤立假位移 300', 6.9, [...still(80), [300], ...still(40)]);
run('144fps 静止后真甩枪', 6.9, [...still(80), 30, 80, 130, 160, 160, 120, 60, 20, ...still(5)]);
run('20fps  静止后真甩枪', 50, [...still(20), 150, 420, 600, 380, 90, ...still(5)]);
run('20fps  静止后孤立假位移 700', 50, [...still(20), [700], ...still(10)]);
run('60fps  转动中同向假位移 500', 16.7, [...Array(20).fill(6), [500], ...Array(20).fill(6)]);
run('60fps  甩枪中夹一拍反向假位移', 16.7, [...still(40), 60, 180, 300, [-900], 300, 200, 80, 20, ...still(5)]);
run('60fps  甩枪后急停再反甩', 16.7, [...still(40), 60, 180, 300, 200, 40, -50, -160, -280, -200, -60, ...still(5)]);
run('30fps  慢速瞄准', 33, [...still(10), ...Array(30).fill(9)]);

