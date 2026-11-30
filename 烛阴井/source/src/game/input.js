// 键鼠输入（也允许测试脚本直接写 keys / 调 look）
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = {}; this.pressed = {}; this.mdx = 0; this.mdy = 0; this.wheel = 0; this.locked = false; this.enabled = false; this.mAvg = 4; this.skipMove = 0; this.spikes = 0; this.pend = null; this.maxM = 0; this.lastT = 0; this.evGap = 16; this.fMs = 16; this.lastF = 0; this.pm = 0; this.pdx = 0; this.pdy = 0; this.pT = 0;
    this.onLockChange = null;
    window.addEventListener('keydown', (e) => {
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) || (this.locked && e.code !== 'F11' && e.code !== 'F12' && e.code !== 'F5')) e.preventDefault();
      if (!e.repeat) this.pressed[e.code] = true;
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousedown', (e) => { if (!this.locked) return; this.keys['Mouse' + e.button] = true; this.pressed['Mouse' + e.button] = true; });
    window.addEventListener('mouseup', (e) => { this.keys['Mouse' + e.button] = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const dx = e.movementX || 0, dy = e.movementY || 0, m = Math.hypot(dx, dy);
      // 指针锁定下浏览器偶尔会报一次离谱的位移（镜头会猛地甩出去）：刚锁定的头两次、以及远超近期手速的单次位移都丢掉
      if (this.skipMove > 0) { this.skipMove--; return; }
      const now = e.timeStamp || 0;
      // 两次鼠标事件的间隔：帧率低时浏览器会把位移攒成一大拍再给，判断“是不是离谱”要按这个间隔放宽，否则低帧率下正常的快甩会被误吞
      const gap = this.lastT ? Math.min(250, Math.max(1, now - this.lastT)) : 16; this.lastT = now; this.evGap += (gap - this.evGap) * 0.2;
      // 但“隔了很久才来一拍”不等于“攒了很多位移”：鼠标停着不动再起手，间隔也很长。能攒多少只取决于一帧有多长，所以放宽幅度按帧长封顶
      const slow = Math.min(6, Math.max(1, Math.min(gap, this.fMs) / 16));
      if (this.mlog) { this.mlog.push([Math.round(now), dx, dy]); if (this.mlog.length > 400) this.mlog.shift(); }
      if (m > this.maxM) this.maxM = m;
      // 先看有没有上一拍被扣下的“可疑位移”：真甩枪会连着几拍同方向的大位移，假尖峰只有孤零零的一拍
      const pd = this.pend; this.pend = null;
      if (pd) {
        const ok = now - pd.t < Math.max(60, this.fMs * 2.5) && m > pd.m * 0.25 && dx * pd.dx + dy * pd.dy > 0;
        if (ok) { this.mdx += pd.dx; this.mdy += pd.dy; this.mAvg += (pd.m - this.mAvg) * 0.3; this.pm = pd.m; this.pdx = pd.dx; this.pdy = pd.dy; this.pT = pd.t; } else this.spikes++;
      }
      if (m > 2400 * slow) { this.spikes++; return; }
      // 正在加速的甩枪不算可疑：紧接着上一拍、方向一致、幅度没有凭空翻几倍，就直接放行（否则甩到一半会被扣一拍，画面顿一下）
      const cont = now - this.pT < Math.max(40, this.fMs * 2.5) && dx * this.pdx + dy * this.pdy > 0 && m <= this.pm * 3 + 32 * slow;
      if (!pd && !cont && m > Math.max(48, this.mAvg * 5 + 24) * slow) { this.pend = { dx, dy, m, t: now }; return; }
      this.mAvg += (m - this.mAvg) * 0.15;
      this.mdx += dx; this.mdy += dy; this.pm = m; this.pdx = dx; this.pdy = dy; this.pT = now;
    });
    window.addEventListener('wheel', (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; this.skipMove = 2; this.mdx = 0; this.mdy = 0; this.pend = null; this.mAvg = 4; this.lastT = 0; this.pm = 0; this.pT = 0; if (!this.locked) this.keys = {}; if (this.onLockChange) this.onLockChange(this.locked); });
  }
  lock() {
    // 优先用“原始输入”（不经过系统的鼠标加速，位移更稳）；浏览器不支持就退回普通锁定
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = this.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* 忽略 */ } }); }
    catch (e) { try { this.canvas.requestPointerLock(); } catch (e2) { /* 测试环境可能不支持 */ } }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(c) { return !!this.keys[c]; }
  hit(c) { return !!this.pressed[c]; }
  endFrame() {
    this.pressed = {}; this.mdx = 0; this.mdy = 0; this.wheel = 0;
    const n = performance.now(); if (this.lastF) this.fMs += (Math.min(250, n - this.lastF) - this.fMs) * 0.2; this.lastF = n;   // 近期一帧多长（给上面的假位移过滤用）
  }
}
