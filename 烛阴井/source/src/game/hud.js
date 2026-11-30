// 局内界面：状态条、烛阴之目、撤离点、罗盘、准星、回声标记、三层地图
import * as THREE from 'three';
import { ZONES, ZONE_BY_ID, zoneAt } from '../world/level.js';
import { WEAPONS, WORDER } from './weapons.js';
import { fmtTime, clamp, wrapAngle } from '../core/util.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();
const layerOf = (y) => (y < -1.7 ? 0 : y < 4 ? 1 : 2);
const PH = { open: '睁目', closing: '阖目中', closed: '阖目', opening: '睁目中' };

// 烛阴之目的图标（加载页与局内共用）
export function drawEye(c, w, h, open, t, forever) {
  c.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.56, hw = w * 0.42, hh = Math.max(0.035, open) * h * 0.4;
  const shape = () => { c.beginPath(); c.moveTo(cx - hw, cy); c.quadraticCurveTo(cx, cy - hh * 2, cx + hw, cy); c.quadraticCurveTo(cx, cy + hh * 2, cx - hw, cy); c.closePath(); };
  // 光芒
  if (open > 0.05) { c.save(); c.globalAlpha = open * 0.55; c.strokeStyle = '#ffd89a'; c.lineWidth = Math.max(1, w / 160); for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.3, r0 = h * 0.44, r1 = h * (0.52 + 0.04 * Math.sin(t * 2 + i)); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0 * 1.5, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1 * 1.5, cy + Math.sin(a) * r1); c.stroke(); } c.restore(); }
  c.save(); shape(); c.clip();
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, hw);
  g.addColorStop(0, forever ? '#5a3a8a' : '#fff0c0'); g.addColorStop(0.35, forever ? '#2a1a4a' : '#f2a03a'); g.addColorStop(1, '#2a1404');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#0a0604'; c.beginPath(); c.ellipse(cx, cy, w * 0.022 + w * 0.03 * (1 - open), h * 0.36, 0, 0, 6.283); c.fill();
  c.restore();
  c.strokeStyle = forever ? '#b98cff' : '#ffd89a'; c.lineWidth = Math.max(1.5, w / 90); shape(); c.stroke();
}

export class HUD {
  constructor(G) {
    this.G = G; this.root = $('hud'); this.cv = $('hc'); this.ctx = this.cv.getContext('2d');
    this.eyeC = $('eyeC').getContext('2d');
    this.el = {}; for (const id of ['zone', 'zoneSt', 'exlist', 'eyeLabel', 'eyeTime', 'eyeHint', 'feed', 'msgs', 'prompt', 'promptText', 'exbox', 'exText', 'visFill', 'visTxt', 'oilFill', 'oilNum', 'stFill', 'hpFill', 'hpNum', 'bagVal', 'bagW', 'bagFill', 'clock', 'wName', 'wSub', 'wMag', 'wRes', 's0', 's1', 's2', 'iLan', 'iPulse', 'iFlare', 'iInk', 'iStim', 'map', 'clickhint']) this.el[id] = $(id);
    this.promptFill = $('promptBar').firstChild; this.exFill = $('exBar').firstChild; this.pulseFill = this.el.iPulse.querySelector('i');
    this.exRows = G.L.extracts.map((ex) => { const d = document.createElement('div'); d.className = 'exr'; d.innerHTML = '<i></i><span>' + ex.name + '</span><em></em><u></u>'; this.el.exlist.appendChild(d); return { ex, d, em: d.querySelector('em'), u: d.querySelector('u') }; });
    this.echo = []; this.dmg = []; this.hitT = 0; this.acc = 1; this.mapOn = false; this.last = {}; this.cache = {};
    this.maps = [0, 1, 2].map((i) => ({ box: $('mc' + i), cv: $('mc' + i).querySelector('canvas'), base: null }));
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  resize() { const d = Math.min(window.devicePixelRatio || 1, 2); this.w = window.innerWidth; this.h = window.innerHeight; this.cv.width = Math.floor(this.w * d); this.cv.height = Math.floor(this.h * d); this.ctx.setTransform(d, 0, 0, d, 0, 0); this.mapBuilt = false; }
  show(v) { this.root.classList.toggle('on', v); if (!v) this.setMap(false); }
  clear() { this.el.msgs.innerHTML = ''; this.el.feed.innerHTML = ''; this.echo.length = 0; this.dmg.length = 0; this.hitT = 0; this.last = {}; this.cache = {}; this.acc = 1; }
  set(id, prop, v) { const k = id + prop; if (this.cache[k] === v) return; this.cache[k] = v; const e = this.el[id]; if (prop === 'text') e.textContent = v; else if (prop === 'html') e.innerHTML = v; else if (prop === 'cls') e.className = v; else e.style[prop] = v; }
  line(box, text, type, dur, max) {
    const now = performance.now(); if (this.last[text] && now - this.last[text] < 1500) return; this.last[text] = now;
    const d = document.createElement('div'); d.className = type || ''; d.textContent = text; box.appendChild(d);
    while (box.children.length > max) box.removeChild(box.firstChild);
    setTimeout(() => { d.style.opacity = 0; setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 520); }, dur * 1000);
  }
  msg(text, type = 'info', dur = 3.6) { this.line(this.el.msgs, text, type, type === 'big' ? 5 : type === 'tip' ? 7 : dur, 5); }
  feed(text, type) { this.line(this.el.feed, text, type, 7, 6); }
  hitmark(head, kill) { this.hitT = kill ? 0.4 : 0.2; this.hitHead = head; this.hitKill = kill; }
  addEcho(x, y, z, type, delay) { this.echo.push({ x, y, z, type, t: -delay }); }
  setMap(on) { if (on === this.mapOn) return; this.mapOn = on; this.el.map.classList.toggle('on', on); if (on && !this.mapBuilt) this.buildMaps(); }

  update(dt) {
    const G = this.G, P = G.player, Ls = G.lights, W = G.weapons, It = G.items, cam = G.eng.camera;
    // 受伤方向
    if (P.hurtSrc) { this.dmg.push({ x: P.hurtSrc[0], z: P.hurtSrc[1], t: 1.3 }); P.hurtSrc = null; if (this.dmg.length > 6) this.dmg.shift(); }
    this.hitT -= dt;
    for (let i = this.echo.length - 1; i >= 0; i--) { this.echo[i].t += dt; if (this.echo[i].t > 5) this.echo.splice(i, 1); }
    for (let i = this.dmg.length - 1; i >= 0; i--) { this.dmg[i].t -= dt; if (this.dmg[i].t <= 0) this.dmg.splice(i, 1); }
    this.draw();
    if (this.mapOn) this.drawMaps();
    // 交互提示（每帧，进度条要顺）
    const f = It.focus;
    if (f) { this.set('prompt', 'display', 'block'); this.set('prompt', 'cls', 'panel' + (f.ok ? '' : ' no')); this.set('promptText', 'html', (f.ok ? '<kbd>按住 E</kbd>' : '') + f.label); this.promptFill.style.width = (f.ok && It.hold > 0 ? (f.p || 0) * 100 : 0) + '%'; }
    else this.set('prompt', 'display', 'none');
    this.set('clickhint', 'display', !G.input.locked && !G.testMode && G.state === 'raid' ? 'block' : 'none');
    const en = It.exNow;
    if (en) { this.set('exbox', 'display', 'block'); this.set('exbox', 'cls', 'panel' + (en.open ? '' : ' no')); this.set('exText', 'text', en.open ? '撤离中 · ' + en.ex.name : en.ex.kind === 'sky' ? '天光梯收着 —— 只在烛阴之目睁开时放下' : '暗渠闸锁着 —— 只在阖目时开启'); this.exFill.style.width = (en.open ? clamp(en.p || 0, 0, 1) * 100 : 0) + '%'; }
    else this.set('exbox', 'display', 'none');
    this.acc += dt; if (this.acc < 0.1) return; this.acc = 0;
    // —— 低频刷新 ——
    drawEye(this.eyeC, 192, 92, Ls.eye, G.time, Ls.forever);
    this.set('eyeLabel', 'text', Ls.forever ? '永夜' : PH[Ls.phase]); this.set('eyeLabel', 'color', Ls.forever ? '#b98cff' : Ls.phase === 'open' ? '#ffd89a' : Ls.phase === 'closed' ? '#8ab6ff' : '#ffb070');
    this.set('eyeTime', 'text', Ls.forever && Ls.phase === 'closed' ? '' : fmtTime(Ls.phaseT));
    this.set('eyeHint', 'text', Ls.forever ? '目不再睁开 · 只剩暗渠闸与烛芯直升' : Ls.phase === 'open' ? '天光梯可撤 · 日烬凝结' : Ls.phase === 'closed' ? '暗渠闸可撤 · 夜昙绽放 · 蚀群苏醒' : Ls.phase === 'closing' ? '天光梯正在收起' : '暗渠闸正在落锁');
    const zid = zoneAt(P.x, P.y, P.z), z = ZONE_BY_ID[zid];
    this.set('zone', 'html', z.name + '<small>' + z.en + '</small>');
    this.set('zoneSt', 'html', '灯闸 <b style="color:' + (Ls.zoneOn[zid] ? '#7fe08a">亮' : '#ff6a55">灭') + '</b> · ' + z.role);
    for (const r of this.exRows) { const inf = It.extractInfo(r.ex), d = Math.hypot(r.ex.x - P.x, r.ex.z - P.z); const cls = 'exr' + (inf.open ? ' open' : ''); if (r.d.className !== cls) r.d.className = cls; r.em.textContent = r.ex.kind === 'wick' ? '常开 · 12秒' : inf.next < 0 ? (inf.open ? '开' : '永久关闭') : (inf.open ? '开 ' : '关 ') + fmtTime(inf.next); r.u.textContent = Math.round(d) + 'm'; }
    const vis = P.vis; this.set('visFill', 'width', Math.round(vis * 100) + '%'); this.set('visTxt', 'text', vis < 0.22 ? '隐匿' : vis < 0.55 ? '可见' : '暴露'); this.set('visTxt', 'color', vis < 0.22 ? '#8ad0ff' : vis < 0.55 ? '#ffd27a' : '#ff6a55');
    this.set('oilFill', 'width', Math.round((P.oil / P.oilMax) * 100) + '%'); this.set('oilNum', 'text', '' + Math.round(P.oil));
    this.set('stFill', 'width', Math.round(P.stamina) + '%'); this.set('hpFill', 'width', Math.round((P.hp / P.maxHp) * 100) + '%'); this.set('hpNum', 'text', '' + Math.ceil(P.hp));
    this.set('bagVal', 'html', P.value + '<small>烬</small>'); this.set('bagW', 'text', '背囊 ' + P.weight + ' / ' + P.cap + ' · 负光 ' + Math.round((P.glowP || 0) * 200) + '%'); this.set('bagFill', 'width', Math.min(100, Math.round((P.weight / P.cap) * 100)) + '%');
    const d = W.def, s = W.state; this.set('wName', 'text', d.name); this.set('wSub', 'text', d.sub); this.set('wMag', 'text', W.reloadT > 0 ? '··' : '' + s.mag); this.set('wMag', 'cls', s.mag <= d.mag * 0.25 ? 'low' : ''); this.set('wRes', 'text', '/ ' + s.reserve);
    WORDER.forEach((k, i) => this.set('s' + i, 'cls', 'slot' + (k === W.cur ? ' sel' : '')));
    this.set('iLan', 'cls', 'item' + (P.lantern ? '' : ' zero')); this.set('iLan', 'borderColor', P.lantern ? '#f2b45a' : '');
    this.set('iFlare', 'html', '<kbd>G</kbd>照明弹<b>' + P.flares + '</b>'); this.set('iFlare', 'cls', 'item' + (P.flares ? '' : ' zero'));
    this.set('iInk', 'html', '<kbd>X</kbd>墨雾<b>' + P.inks + '</b>'); this.set('iInk', 'cls', 'item' + (P.inks ? '' : ' zero'));
    this.set('iStim', 'html', '<kbd>H</kbd>针<b>' + P.stims + '</b>'); this.set('iStim', 'cls', 'item' + (P.stims ? '' : ' zero'));
    this.pulseFill.style.width = (1 - P.pulseCd / P.pulseMax) * 100 + '%'; this.set('iPulse', 'cls', 'item' + (P.pulseCd > 0 ? ' zero' : ''));
    this.set('clock', 'text', '下井 ' + fmtTime(G.raidT) + (G.mode === 'pvpve' ? ' · 井中拾光人 ' + G.actors.rivalsLeft : '') + (Ls.forever ? '' : ' · 永夜 ' + fmtTime(Math.max(0, G.nightAt - G.raidT))));
  }

  draw() {
    const G = this.G, P = G.player, c = this.ctx, W = this.w, H = this.h, cx = W / 2, cy = H / 2, cam = G.eng.camera, Wp = G.weapons;
    c.clearRect(0, 0, W, H);
    if (P.dead) return;
    const heading = -P.yaw, pxr = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
    // 准星
    const ads = Wp.ads, gap = Math.max(3.5, Math.tan((Wp.spreadNow * Math.PI) / 180) * pxr), al = Wp.cur === 'bolt' ? 1 - ads * 0.5 : 1 - ads * 0.92;
    if (al > 0.03 && !this.mapOn) {
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,236,200,' + (0.9 * al) + ')'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 3;
      c.beginPath(); c.moveTo(cx - gap - 8, cy); c.lineTo(cx - gap, cy); c.moveTo(cx + gap, cy); c.lineTo(cx + gap + 8, cy); c.moveTo(cx, cy + gap); c.lineTo(cx, cy + gap + 8);
      if (Wp.cur !== 'bolt') { c.moveTo(cx, cy - gap - 8); c.lineTo(cx, cy - gap); }
      c.stroke(); c.fillStyle = 'rgba(255,236,200,' + (0.9 * al) + ')'; c.fillRect(cx - 1, cy - 1, 2, 2); c.shadowBlur = 0;
    }
    // 显形弧：准星下方的一小段，越亮越红
    { const v = P.vis, r = 34; c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.3, Math.PI * 0.7); c.stroke(); c.strokeStyle = v < 0.22 ? 'rgba(138,208,255,.9)' : v < 0.55 ? 'rgba(255,210,122,.95)' : 'rgba(255,100,80,1)'; c.beginPath(); c.arc(cx, cy, r, Math.PI * (0.5 - 0.2 * v), Math.PI * (0.5 + 0.2 * v)); c.stroke(); }
    // 命中标记
    if (this.hitT > 0) { const k = Math.min(1, this.hitT / 0.15), s = this.hitKill ? 13 : 9, o = 5; c.lineWidth = this.hitKill ? 2.6 : 1.8; c.strokeStyle = this.hitKill ? 'rgba(255,90,70,' + k + ')' : this.hitHead ? 'rgba(255,210,120,' + k + ')' : 'rgba(255,255,255,' + k + ')'; c.beginPath(); for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(cx + sx * o, cy + sy * o); c.lineTo(cx + sx * s, cy + sy * s); } c.stroke(); }
    // 受伤方向
    for (const d of this.dmg) { const a = wrapAngle(Math.atan2(d.x - P.x, -(d.z - P.z)) - heading) - Math.PI / 2; c.strokeStyle = 'rgba(255,60,40,' + Math.min(1, d.t) * 0.85 + ')'; c.lineWidth = 7; c.beginPath(); c.arc(cx, cy, 120, a - 0.22, a + 0.22); c.stroke(); }
    // 叩壁回声
    c.font = '12px Bahnschrift, "Segoe UI", sans-serif'; c.textAlign = 'center';
    for (const e of this.echo) {
      if (e.t < 0) continue;
      _v.set(e.x, e.y, e.z).applyMatrix4(cam.matrixWorldInverse); if (_v.z > -0.3) continue;
      const dist = -_v.z; _v.applyMatrix4(cam.projectionMatrix); const sx = (_v.x * 0.5 + 0.5) * W, sy = (-_v.y * 0.5 + 0.5) * H; if (sx < 10 || sx > W - 10 || sy < 10 || sy > H - 10) continue;
      const a = Math.min(1, (5 - e.t) / 1.5) * Math.min(1, e.t * 6 + 0.2), col = e.type === 'rival' ? '255,122,80' : e.type === 'brute' ? '255,80,160' : '185,140,255', s = e.type === 'brute' ? 13 : 8;
      c.strokeStyle = 'rgba(' + col + ',' + a + ')'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(sx, sy - s); c.lineTo(sx + s, sy); c.lineTo(sx, sy + s); c.lineTo(sx - s, sy); c.closePath(); c.stroke();
      const rr = s + 4 + e.t * 7; c.strokeStyle = 'rgba(' + col + ',' + a * 0.3 + ')'; c.beginPath(); c.arc(sx, sy, rr, 0, 6.283); c.stroke();
      c.fillStyle = 'rgba(' + col + ',' + a + ')'; c.fillText(Math.round(Math.hypot(e.x - P.x, e.y - P.y, e.z - P.z)) + 'm', sx, sy + s + 14);
    }
    // 罗盘
    { const y = 128, half = 250, span = 1.25, k = half / span;
      c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(cx - half, y); c.lineTo(cx + half, y); c.stroke();
      c.fillStyle = 'rgba(242,180,90,.95)'; c.beginPath(); c.moveTo(cx, y + 3); c.lineTo(cx - 4, y + 9); c.lineTo(cx + 4, y + 9); c.fill();
      c.font = '12px "Microsoft YaHei UI", "PingFang SC", sans-serif';
      for (let i = 0; i < 24; i++) { const b = (i * Math.PI) / 12, r = wrapAngle(b - heading); if (Math.abs(r) > span) continue; const x = cx + r * k, fade = 1 - Math.pow(Math.abs(r) / span, 3); if (i % 6 === 0) { c.fillStyle = 'rgba(255,236,200,' + fade + ')'; c.fillText('北东南西'[i / 6], x, y - 7); c.fillRect(x - 0.5, y - 4, 1, 8); } else { c.fillStyle = 'rgba(255,255,255,' + 0.35 * fade + ')'; c.fillRect(x - 0.5, y - 2, 1, 4); } }
      c.font = '11px Bahnschrift, "Segoe UI", sans-serif';
      for (const xr of this.exRows) { const ex = xr.ex, open = G.items.extractOpen(ex), r = clamp(wrapAngle(Math.atan2(ex.x - P.x, -(ex.z - P.z)) - heading), -span, span), x = cx + r * k, dy = ex.y - P.y; c.fillStyle = open ? 'rgba(111,230,196,1)' : 'rgba(190,80,66,.9)'; c.save(); c.translate(x, y + 17); c.rotate(Math.PI / 4); c.fillRect(-4, -4, 8, 8); c.restore(); c.fillText(Math.round(Math.hypot(ex.x - P.x, ex.z - P.z)) + (dy > 2.5 ? '▲' : dy < -2.5 ? '▼' : ''), x, y + 37); }
    }
  }

  // ———————————— 地图 ————————————
  buildMaps() {
    const G = this.G, L = G.L, nav = G.nav, size = Math.floor(Math.max(260, Math.min((window.innerWidth - 90) / 3, window.innerHeight - 150))), S = size / 168;
    this.mapS = S; this.mapSize = size; this.mapBuilt = true;
    const X = (x) => (x + 84) * S;
    this.maps.forEach((m, layer) => {
      m.cv.width = size; m.cv.height = size; m.ctx = m.cv.getContext('2d');
      const b = m.base = document.createElement('canvas'); b.width = size; b.height = size; const c = b.getContext('2d');
      c.fillStyle = '#0b0d12'; c.fillRect(0, 0, size, size);
      for (let i = 0; i < nav.n; i++) { if (!nav.main[i]) continue; const ly = layerOf(nav.y[i]); if (ly !== layer && !(layer === 2 && ly === 1)) continue; const z = ZONE_BY_ID[zoneAt(nav.x[i], nav.y[i], nav.z[i])]; c.globalAlpha = ly !== layer ? 0.08 : layer === 1 ? 0.3 : 0.5; c.fillStyle = nav.y[i] < -0.3 && layer === 1 ? '#3aa0c8' : z.color; c.fillRect(X(nav.x[i] - 0.5), X(nav.z[i] - 0.5), S + 0.6, S + 0.6); }
      c.globalAlpha = 1;
      const range = layer === 0 ? [-6, -1.7] : layer === 1 ? [0, 4.4] : [5, 9];
      for (const s of L.solids) {
        if (!s.f || s.tag === 'ceil' || s.tag === 'stair' || s.door) continue;
        const lo = s.y - s.hy, hi = s.y + s.hy; if (hi <= range[0] + 0.5 || lo >= range[1] - 0.3) continue;
        if (hi - Math.max(lo, range[0]) < 0.75 && s.mat !== 'rail') continue; if (layer === 2 && lo < 4.4 && hi < 5.6) continue;
        const tall = hi - Math.max(lo, range[0]) >= 1.7;
        c.fillStyle = s.mat === 'glass' ? 'rgba(127,224,255,.75)' : s.mat === 'rail' ? 'rgba(224,176,80,.6)' : tall ? '#c9ced8' : '#6f7684';
        c.save(); c.translate(X(s.x), X(s.z)); c.rotate(-(s.yaw || 0)); c.fillRect(-s.hx * S, -s.hz * S, Math.max(1, s.hx * 2 * S), Math.max(1, s.hz * 2 * S)); c.restore();
      }
      c.textAlign = 'center';
      if (layer === 1) { c.font = '600 ' + Math.round(S * 4.4) + 'px "Microsoft YaHei UI", sans-serif'; for (let i = 0; i < 9; i++) { const z = ZONES[i]; c.fillStyle = z.color; c.globalAlpha = 0.85; c.fillText(z.name, X((z.x0 + z.x1) / 2), X(z.z0 + 6)); } c.globalAlpha = 1; }
      c.font = Math.round(Math.max(9, S * 2.6)) + 'px "Microsoft YaHei UI", sans-serif';
      for (const a of L.ammo) if (layerOf(a.y) === layer) { c.fillStyle = '#f2b45a'; c.fillRect(X(a.x) - 2, X(a.z) - 2, 4, 4); }
      for (const a of L.heals) if (layerOf(a.y) === layer) { c.fillStyle = '#58e0a0'; c.fillRect(X(a.x) - 3, X(a.z) - 1, 6, 2); c.fillRect(X(a.x) - 1, X(a.z) - 3, 2, 6); }
    });
  }
  drawMaps() {
    const G = this.G, L = G.L, P = G.player, Ls = G.lights, S = this.mapS, X = (x) => (x + 84) * S, pl = layerOf(P.y + 0.5), size = this.mapSize;
    this.maps.forEach((m, layer) => {
      const c = m.ctx; c.drawImage(m.base, 0, 0);
      const cls = 'mapc' + (layer === pl ? ' cur' : ''); if (m.box.className !== cls) m.box.className = cls;
      // 熄灯的分区涂暗
      c.fillStyle = 'rgba(0,0,8,.62)';
      if (layer === 0) { if (!Ls.zoneOn.U) c.fillRect(0, 0, size, size); } else for (let i = 0; i < 9; i++) { const z = ZONES[i]; if (!Ls.zoneOn[z.id]) c.fillRect(X(z.x0), X(z.z0), (z.x1 - z.x0) * S, (z.z1 - z.z0) * S); }
      c.textAlign = 'center'; c.font = Math.round(Math.max(10, S * 2.7)) + 'px "Microsoft YaHei UI", sans-serif';
      for (const s of G.items.sw) { if (layerOf(s.y - 1.4) !== layer) continue; const on = s.type === 'breaker' ? Ls.zoneOn[s.b.zone] : !G.items.door.open; c.fillStyle = s.type === 'vault' ? '#f2b45a' : on ? '#58e070' : '#ff5040'; c.fillRect(X(s.x) - 3.5, X(s.z) - 3.5, 7, 7); c.strokeStyle = '#000'; c.lineWidth = 1; c.strokeRect(X(s.x) - 3.5, X(s.z) - 3.5, 7, 7); }
      if (layer === 1) { const d = G.items.door; c.strokeStyle = d.open ? '#58e070' : '#ff5040'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(d.def.x), X(d.def.z - 2)); c.lineTo(X(d.def.x), X(d.def.z + 2)); c.stroke(); }
      for (const ex of L.extracts) { if (layerOf(ex.y) !== layer) continue; const open = G.items.extractOpen(ex); c.fillStyle = open ? '#6fe6c4' : '#8a3a30'; c.save(); c.translate(X(ex.x), X(ex.z)); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore(); c.fillStyle = open ? '#c8fff0' : '#d09a90'; c.fillText(ex.name, X(ex.x), X(ex.z) - 10); }
      c.fillStyle = 'rgba(233,226,210,.8)'; for (const p of L.pois) if (p.layer === layer && !/天光梯|暗渠闸|烛芯/.test(p.name)) c.fillText(p.name, X(p.x), X(p.z) + 4);
      for (const f of G.items.flares) if (layerOf(f.y) === layer) { c.fillStyle = '#ff9a40'; c.beginPath(); c.arc(X(f.x), X(f.z), 3, 0, 6.283); c.fill(); }
      for (const e of this.echo) { if (e.t < 0 || layerOf(e.y) !== layer) continue; c.globalAlpha = Math.min(1, (5 - e.t) / 2); c.fillStyle = e.type === 'rival' ? '#ff7a50' : '#b98cff'; c.beginPath(); c.arc(X(e.x), X(e.z), e.type === 'brute' ? 5 : 3.2, 0, 6.283); c.fill(); c.globalAlpha = 1; }
      // 你
      const px = X(P.x), pz = X(P.z);
      if (layer === pl) { c.save(); c.translate(px, pz); c.rotate(-P.yaw); c.fillStyle = '#f2b45a'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); c.strokeStyle = 'rgba(242,180,90,.5)'; c.beginPath(); c.arc(px, pz, 13 + Math.sin(G.time * 4) * 2, 0, 6.283); c.stroke(); }
      else { c.strokeStyle = 'rgba(242,180,90,.45)'; c.setLineDash([3, 3]); c.beginPath(); c.arc(px, pz, 7, 0, 6.283); c.stroke(); c.setLineDash([]); }
    });
  }
}
