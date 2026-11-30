// 游戏主体：把世界、渲染、光、角色、物件、界面接在一起；负责一局的开始、推进与结算
import * as THREE from 'three';
import { buildLevel, ZONE_BY_ID, zoneAt, F_SHOT } from '../world/level.js';
import { World } from '../world/physics.js';
import { Nav } from '../world/nav.js';
import { Engine } from '../render/engine.js';
import { shared } from '../render/materials.js';
import { glowTex } from '../render/textures.js';
import { LightSys } from './light.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { Actors } from './actors.js';
import { Items, EMBER } from './items.js';
import { HUD, drawEye } from './hud.js';
import { RNG, clamp, damp, fmtTime } from '../core/util.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'zhuyinjing.save.v1';
const DIFF = { easy: { acc: 0.55, dmg: 0.7, cnt: 0.75, name: '初探' }, normal: { acc: 0.85, dmg: 1, cnt: 1, name: '老手' }, hard: { acc: 1.1, dmg: 1.3, cnt: 1.3, name: '噩梦' } };
const UPS = [
  { k: 'hp', name: '厚衬', desc: '生命上限 +15' }, { k: 'bag', name: '宽囊', desc: '背囊容量 +3' },
  { k: 'oil', name: '深油壶', desc: '灯油上限 +40' }, { k: 'pulse', name: '灵耳', desc: '叩壁冷却 −2.5 秒' },
];
const UP_COST = [150, 320, 600];
const _pr = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dz: 0, lum: 0, sun: 0 }, _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export class Game {
  constructor() {
    this.canvas = $('c'); this.state = 'loading'; this.time = 0; this.raidT = 0; this.god = false; this.mode = 'pvpve'; this.nightAt = 420;
    this.camF = { x: 0, y: 0, z: -1 }; this.diff = DIFF.normal; this.stats = {};
    this.save = { stash: 0, up: {}, runs: 0, wins: 0, best: 0, set: { q: 'high', sens: 1, vol: 0.8, diff: 'normal', mode: 'pvpve' } };
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s) { Object.assign(this.save, s); this.save.set = Object.assign({ q: 'high', sens: 1, vol: 0.8, diff: 'normal', mode: 'pvpve' }, s.set || {}); this.save.up = s.up || {}; } } catch (e) { /* 存档不可用就用默认值 */ }
    this.params = new URLSearchParams(location.search); this.testMode = !!this.params.get('test');
    if (this.params.get('q')) this.save.set.q = this.params.get('q');
    this.settings = this.save.set;
    this.flash = null; this.lanK = 0; this.lanDyn = null; this.deadT = 0; this.endT = 0; this.tips = []; this.waveT = 0; this.menuA = 0.6; this.fade = 0; this.fadeTo = 0; this.white = 0;
  }
  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* 忽略 */ } }

  async init() {
    const bar = $('loadBar').firstChild, txt = $('loadTxt'), eyeC = $('loadEye').getContext('2d');
    const prog = (p, s) => { bar.style.width = Math.round(p * 100) + '%'; if (s) txt.textContent = s; drawEye(eyeC, 300, 148, p, p * 6, false); };
    const tick = () => new Promise((r) => setTimeout(r, 16));
    prog(0.02, '下井'); await tick();
    const L = this.L = buildLevel(); this.world = new World(L);
    for (const s of L.solids) if (s.door) s.off = true;
    prog(0.06, '丈量井道'); await tick();
    this.nav = new Nav(this.world); this.nav.markMain(this.nav.nearest(16, 0, 0.5, false));
    prog(0.12, '砌墙'); await tick();
    this.eng = new Engine(this.canvas, this.settings.q);
    await this.eng.init(L, this.world, (p, s) => prog(0.12 + p * 0.8, s));
    this.glowTex = glowTex();
    this.lights = new LightSys(L, this.world, this.eng.view);
    this.fx = new FX(this.eng.scene); this.audio = new Audio(); this.input = new Input(this.canvas);
    this.hud = new HUD(this); this.items = new Items(this); this.actors = new Actors(this); this.player = new Player(this); this.player.glowP = 0; this.weapons = new Weapons(this);
    this.items.reset(1); this.actors.reset(1);
    prog(1, '烛阴睁目'); await tick();
    this.bindUI();
    this.input.onLockChange = (locked) => { if (!locked && this.state === 'raid' && !this.player.dead) this.pause(); };
    this.canvas.addEventListener('click', () => { if (this.state === 'raid' && !this.input.locked) this.input.lock(); });
    window.addEventListener('resize', () => this.eng.resize());
    $('loading').classList.add('off'); $('loading').classList.remove('on');
    this.toMenu();
    this.last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); try { this.frame(now); } catch (e) { if (!this.crashed) { this.crashed = true; console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = '出错了：' + (e.stack || e); } } };
    requestAnimationFrame(loop);
    const auto = this.params.get('auto'); if (auto) this.startRaid(auto, this.settings.diff, +this.params.get('seed') || 7);
    this.ready = true;
  }

  // ———————————— 菜单 ————————————
  bindUI() {
    const set = this.settings;
    const seg = (id, key, cb) => { const el = $(id); const upd = () => { for (const b of el.children) b.classList.toggle('sel', b.dataset.v === set[key]); }; el.addEventListener('click', (e) => { const v = e.target.dataset.v; if (!v || v === set[key]) return; set[key] = v; upd(); this.persist(); this.audio.play('ui'); if (cb) cb(v); }); upd(); };
    seg('oDiff', 'diff'); seg('oQ', 'q', () => { $('fade').style.opacity = 1; setTimeout(() => location.reload(), 350); });
    const modes = document.querySelectorAll('.card[data-mode]'), updM = () => modes.forEach((c) => c.classList.toggle('sel', c.dataset.mode === set.mode));
    modes.forEach((c) => c.addEventListener('click', () => { set.mode = c.dataset.mode; updM(); this.persist(); this.audio.init(); this.audio.play('ui'); })); updM();
    const sens = $('oSens'), vol = $('oVol'); sens.value = set.sens; vol.value = set.vol;
    { const bri = $('oBri'); if (bri) { bri.value = set.bri || 1; this.eng.userBright = +bri.value; bri.addEventListener('input', () => { set.bri = +bri.value; this.eng.userBright = set.bri; this.persist(); }); } }
    sens.addEventListener('input', () => { set.sens = +sens.value; this.persist(); }); vol.addEventListener('input', () => { set.vol = +vol.value; this.audio.setVol(set.vol); this.persist(); });
    $('go').addEventListener('click', () => this.startRaid(set.mode, set.diff));
    $('pResume').addEventListener('click', () => this.resume()); $('pQuit').addEventListener('click', () => { $('pause').classList.remove('on'); this.finish(false, '你放弃了这一趟，背囊留在了井里。'); });
    $('resAgain').addEventListener('click', () => { $('result').classList.remove('on'); this.startRaid(set.mode, set.diff); }); $('resMenu').addEventListener('click', () => { $('result').classList.remove('on'); this.toMenu(); });
    $('ups').addEventListener('click', (e) => { const k = e.target.dataset.k; if (!k) return; const lv = this.save.up[k] || 0, cost = UP_COST[lv]; if (lv >= 3 || this.save.stash < cost) { this.audio.play('deny'); return; } this.save.stash -= cost; this.save.up[k] = lv + 1; this.persist(); this.audio.init(); this.audio.play('pick'); this.drawMenu(); });
  }
  drawMenu() {
    const s = this.save; $('stashN').textContent = s.stash; $('recRuns').textContent = s.runs; $('recWins').textContent = s.wins; $('recBest').textContent = s.best;
    $('ups').innerHTML = UPS.map((u) => { const lv = s.up[u.k] || 0, cost = UP_COST[lv]; let pips = ''; for (let i = 0; i < 3; i++) pips += '<i class="' + (i < lv ? 'f' : '') + '"></i>'; return '<div class="up"><h4>' + u.name + '<span class="pips">' + pips + '</span></h4><p>' + u.desc + '</p><button data-k="' + u.k + '"' + (lv >= 3 || s.stash < cost ? ' disabled' : '') + '>' + (lv >= 3 ? '已满' : cost + ' 烬') + '</button></div>'; }).join('');
  }
  toMenu() { this.state = 'menu'; this.hud.show(false); $('menu').classList.add('on'); this.drawMenu(); this.input.unlock(); this.fadeTo = 0; this.white = 0; this.eng.lantern.intensity = 0; this.eng.post.volMat.uniforms.uHaze.value.set(0, 0, 0, 0); const f = this.eng.post.finalMat.uniforms; f.uDamage.value = 0; f.uLowHp.value = 0; f.uFlash.value = 0; f.uGlowSelf.value = 0; }
  pause() { if (this.state !== 'raid') return; this.state = 'pause'; $('pause').classList.add('on'); this.hud.setMap(false); }
  resume() { if (this.state !== 'pause') return; this.state = 'raid'; $('pause').classList.remove('on'); this.input.lock(); this.last = performance.now(); }

  // ———————————— 开局 ————————————
  startRaid(mode, diffName, seed) {
    const L = this.L; this.audio.init(); this.audio.setVol(this.settings.vol);
    seed = seed || (Date.now() % 100000) + 1; const rng = this.rng = new RNG(seed);
    this.mode = mode === 'pve' ? 'pve' : 'pvpve'; this.diff = DIFF[diffName] || DIFF.normal; const pve = this.mode === 'pve';
    this.stats = { shades: 0, rivals: 0, burned: 0, lamps: 0, breakers: 0, pulses: 0 };
    this.raidT = 0; this.nightAt = pve ? 360 : 420; this.deadT = 0; this.endT = 0; this.flash = null; this.lanK = 0; this.lanDyn = null; this.waveT = 30; this.joinT = 40; this.wickTaken = false; this.result = null; this.white = 0;
    this.lights = new LightSys(L, this.world, this.eng.view);
    this.player.reset(this.save.up); this.player.glowP = 0;
    const order = rng.shuffle(L.spawns.map((s, i) => i)), ps = L.spawns[this.params.get('spawn') ? +this.params.get('spawn') : order[0]];
    this.player.spawn(ps); this.player.yaw = Math.atan2(ps.x, ps.z);
    this.weapons.reset(); this.actors.reset(seed); this.items.reset(seed); this.hud.clear();
    // 蚀：睡在各个巢穴里
    let brutes = 0;
    for (const n of L.nests) {
      if (Math.hypot(n.x - ps.x, n.z - ps.z) < 17 && Math.abs(n.y - ps.y) < 3) continue;
      let c = (n.big ? 2 : 1) + (rng.chance(0.35 * this.diff.cnt + (pve ? 0.25 : 0)) ? 1 : 0);
      for (let i = 0; i < c; i++) this.spawnNear('crawler', n, 3.2);
      if (n.big && brutes < (pve ? 3 : 2) && rng.chance(pve ? 0.8 : 0.55)) { this.spawnNear('brute', n, 2); brutes++; }
    }
    const surf = rng.shuffle(L.nests.filter((n) => n.y > -2 && Math.hypot(n.x - ps.x, n.z - ps.z) > 30));
    for (let i = 0; i < (pve ? 5 : 3) && i < surf.length; i++) { const a = this.spawnNear('eater', surf[i], 2.5); if (a) { a.state = 'roam'; a.t = 4 + i * 3; } }
    // 拾光人
    if (!pve) for (let i = 0; i < 4; i++) { const s = L.spawns[order[1 + i]]; const a = this.actors.spawnRival(i, s); a.yaw = Math.atan2(s.x, s.z); a.skill *= 0.85 + this.diff.acc * 0.2; }
    this.tips = this.save.runs < 3 ? [[2.5, '按住 E 拾取发光的「烬」。背得越多，你自己就越亮 —— 这叫负光。'], [11, 'Q 叩壁：一圈回声会标出墙后的活物。F 开关手提灯，光能灼伤蚀。'], [21, '每个分区都有一台黄色的灯闸。拉下它：你藏进黑暗，蚀也会更凶。'], [32, '屏幕上方是烛阴之目：睁目去天光梯，阖目去暗渠闸，烛芯直升随时可用但最危险。'], [44, 'Tab 查看三层地图。带着烬活着撤离，才算数。']] : [];
    this.state = 'raid'; $('menu').classList.remove('on'); $('result').classList.remove('on'); $('pause').classList.remove('on'); this.hud.show(true);
    this.fade = 1; this.fadeTo = 0; this.input.lock(); this.last = performance.now();
    this.hud.msg(ZONE_BY_ID[ps.zone].name, 'big'); this.hud.msg(pve ? '独行：带上尽可能多的烬，活着撤离' : '争光：4 名拾光人已经下井', 'info', 5);
    this.audio.play('eyeopen');
  }
  spawnNear(kind, n, R) {
    let node = -1; for (let i = 0; i < 4 && node < 0; i++) node = this.nav.randomIn(this.rng, n.x - R, n.z - R, n.x + R, n.z + R, n.y - 1.2, n.y + 1.2);
    if (node < 0) node = this.nav.nearest(n.x, n.y, n.z, true, 4); if (node < 0) return null;
    return this.actors.spawnShade(kind, this.nav.x[node], this.nav.y[node], this.nav.z[node], { x: n.x, y: n.y, z: n.z });
  }
  shadeCount() { let c = 0; for (const a of this.actors.list) if (a.alive && a.type === 'shade') c++; return c; }
  wave(n, hunt) {
    const P = this.player, L = this.L, cap = this.mode === 'pve' ? 58 : 48; let made = 0;
    const nests = this.rng.shuffle(L.nests.filter((q) => { const d = Math.hypot(q.x - P.x, q.z - P.z); return d > 24 && (!hunt || d < 75); }));
    for (let i = 0; i < n && i < nests.length && this.shadeCount() < cap; i++) {
      const a = this.spawnNear(this.rng.chance(0.12) ? 'eater' : 'crawler', nests[i], 3); if (!a) continue; made++;
      a.state = 'roam'; a.t = this.rng.range(0.5, 3);
      if (hunt && a.kind === 'crawler') { a.state = 'hunt'; a.huntT = 26; a.lastSeen = { x: P.x, y: P.y, z: P.z }; this.actors.setGoal(a, P.x, P.y, P.z, true); }
    }
    return made;
  }

  // ———————————— 供其他模块调用 ————————————
  noise(x, y, z, radius, src, gun) { this.actors.hear(x, y, z, radius, src, gun); }
  breakLamp(i) {
    const l = this.L.lamps[i]; if (!this.lights.kill(i)) return false;
    this.audio.play('lampbreak', l.x, l.y, l.z); this.fx.spark(l.x, l.y, l.z, 22, [3, 2.4, 1.4], 4, 0.6, 0.05, 9); this.fx.smoke(l.x, l.y, l.z, 2, 0.2, 0.3, 0.9, 0.3, 0.3, 0.2);
    this.stats.lamps++; this.items.relightT = 0.8; return true;
  }
  shoot(ox, oy, oz, dx, dy, dz, def, shooter, first) {
    const h = this.world.raycast(ox, oy, oz, dx, dy, dz, def.range, F_SHOT);
    let t = h ? h.t : def.range, nx = 0, ny = 0, nz = 0, wall = !!h, metal = false;
    if (h) { nx = h.nx; ny = h.ny; nz = h.nz; const m = h.solid.mat; metal = m === 'plate' || m === 'grate' || m === 'cont' || m === 'machine' || m === 'rail' || m === 'shutter'; }
    const ah = this.actors.rayHit(ox, oy, oz, dx, dy, dz, t, shooter);
    const lp = this.lights.rayLamp(ox, oy, oz, dx, dy, dz, (ah ? ah.t : t) + (ah ? 0 : 0.45));
    if (lp) { this.breakLamp(lp.i); t = Math.min(t, lp.t); const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; return { x, y, z, wall: true, lamp: true }; }
    if (ah) {
      t = ah.t; const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, f = def.fall;
      let k = 1; if (f) k = t <= f[0] ? 1 : t >= f[1] ? f[2] : 1 + (f[2] - 1) * ((t - f[0]) / (f[1] - f[0]));
      this.actors.hurt(ah.actor, def.dmg * k * (ah.head ? def.head : 1), shooter, ah.head, x, y, z);
      return { x, y, z, wall: false, actor: ah.actor };
    }
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
    if (wall) {
      this.fx.spark(x, y, z, metal ? 7 : 4, metal ? [3, 2.2, 1.0] : [1.6, 1.3, 1.0], metal ? 4 : 2.2, 0.3, 0.04, 9, nx, ny, nz); this.fx.smoke(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, 1, 0.3, 0.22, 0.7, 0.3, 0.3, 0.05);
      if (first) this.audio.play(metal ? 'ric' : 'hit', x, y, z, 0.7);
    }
    return { x, y, z, wall };
  }
  onPlayerDead(src) { this.deadCause = src || '黑暗'; this.deadT = 0.001; this.audio.play('fail'); this.hud.setMap(false); this.items.dropBag(this.player.x, this.player.y, this.player.z, this.player.value, '你的遗烬', false); }
  onExtract(ex) { if (this.endT > 0 || this.player.dead) return; this.endT = 0.001; this.exName = ex.name; this.audio.play('extract'); this.god = true; this.fx.spark(ex.x, ex.y + 1, ex.z, 80, [3, 2.4, 1.2], 6, 1.6, 0.08, -4); }
  onWick(actor) {
    this.wickTaken = true; const P = this.player, me = actor === P;
    this.hud.msg('烛芯被拔走了', 'big'); this.hud.msg(me ? '整口井都醒了 —— 永夜提前降临，快走' : (actor.name || '有人') + ' 拔走了烛芯 —— 永夜提前降临', 'warn', 6);
    if (!me) this.hud.feed(actor.name + ' 拔走了烛芯', 'warn');
    this.audio.play('shriek', 0, 1, 0, 1.4); this.audio.play('eyeclose');
    if (!this.lights.forever) this.lights.closeForever();
    for (const a of this.actors.list) if (a.alive && a.type === 'shade' && a.state !== 'attack') { a.state = 'hunt'; a.huntT = 30; a.lastSeen = { x: 0, y: 0, z: 0 }; if (Math.hypot(a.x, a.z) < 70) this.actors.setGoal(a, this.rng.range(-6, 6), 0, this.rng.range(-6, 6), true); }
    this.waveT = 8;
  }
  finish(win, why) {
    if (this.state === 'result') return;
    const P = this.player, s = this.save; this.state = 'result'; this.god = false; this.input.unlock(); this.hud.show(false); $('pause').classList.remove('on');
    s.runs++; if (win) { s.wins++; s.stash += P.value; s.best = Math.max(s.best, P.value); } this.persist();
    $('resBox').className = 'box' + (win ? '' : ' fail'); $('resTitle').textContent = win ? '生还' : '殒没'; $('resWhy').textContent = why;
    const cell = (v, l, hl) => '<div' + (hl ? ' class="hl"' : '') + '><b>' + v + '</b><span>' + l + '</span></div>';
    $('resGrid').innerHTML = cell(win ? '+' + P.value : '0', win ? '带出的烬' : '带出的烬（背囊遗失 ' + P.value + '）', true) + cell(fmtTime(this.raidT), '井下时间') + cell(this.stats.shades, '击杀蚀' + (this.stats.burned ? '（光灼 ' + this.stats.burned + '）' : '')) + cell(this.mode === 'pve' ? '—' : this.stats.rivals, '击倒拾光人')
      + cell(P.pickN, '拾取次数') + cell(this.stats.lamps, '打灭的灯') + cell(this.stats.breakers, '拉动灯闸') + cell(s.stash, '烬库结余', true);
    const cnt = {}; for (const b of P.bag) { const c = cnt[b.kind] = cnt[b.kind] || { n: 0, v: 0 }; c.n++; c.v += b.value; }
    let list = Object.keys(cnt).map((k) => '<div>' + EMBER[k].name + ' ×' + cnt[k].n + '<b>' + cnt[k].v + '</b></div>').join('');
    if (this.mode !== 'pve') { const rows = this.actors.extracted.slice().sort((a, b) => b.carry - a.carry); list += rows.map((r) => '<div style="color:#ffb38a">' + r.name + ' 生还<b>' + Math.round(r.carry) + '</b></div>').join(''); const left = this.actors.rivalsLeft; if (left > 0) list += '<div style="color:#9a917e">仍在井中的拾光人<b>' + left + '</b></div>'; }
    $('resList').innerHTML = list || '<div>背囊是空的。</div>';
    this.result = { win, value: P.value, why }; $('result').classList.add('on'); this.fadeTo = 0.55;
  }

  // ———————————— 每帧 ————————————
  frame(now) {
    // 帧间隔做一次平滑：浏览器给的时间戳本身会抖，直接拿来算位移，匀速走路也会一顿一顿
    const raw = Math.min(0.05, Math.max(0.0005, (now - this.last) / 1000)); this.last = now;
    const ring = this.dtRing || (this.dtRing = [raw, raw, raw, raw, raw]); ring[this.dtI = ((this.dtI || 0) + 1) % 5] = raw;
    let dSum = 0, dMax = 0, dMin = 1; for (const v of ring) { dSum += v; if (v > dMax) dMax = v; if (v < dMin) dMin = v; }
    const dAvg = (dSum - dMax - dMin) / 3, dt = Math.abs(raw - dAvg) < dAvg * 0.6 ? dAvg : raw;
    this.fade = damp(this.fade, this.fadeTo, 3, dt);
    const fin = this.eng.post.finalMat.uniforms; fin.uFade.value = this.fade;
    if (this.state === 'raid') this.raid(dt);
    else if (this.state === 'menu' || this.state === 'result') this.idle(dt);
    else if (this.state === 'pause') { this.eng.render(0, true); }
    this.input.endFrame();
    this.fpsN = (this.fpsN || 0) + 1; this.fpsT = (this.fpsT || 0) + dt; if (this.fpsT > 1) { this.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = 0; this.fpsT = 0; }
  }
  // 菜单 / 结算背景：绕着瞳井缓慢盘旋
  idle(dt) {
    const eng = this.eng, cam = eng.camera; this.time += dt; this.menuA += dt * 0.035;
    this.lights.update(dt); this.lights.events.length = 0; eng.eye = this.lights.eye;
    if (this.state === 'menu') { const a = this.menuA; cam.position.set(Math.sin(a) * 19, 8.2 + Math.sin(a * 1.7) * 0.8, Math.cos(a) * 19); cam.lookAt(-Math.cos(a) * 5, 2.4, Math.sin(a) * 5); cam.fov = 62; cam.updateProjectionMatrix(); }
    this.actors.update(dt); this.items.update(dt, this.input); this.fx.update(dt, eng.viewH / (2 * Math.tan((cam.fov * Math.PI) / 360)));
    eng.exposureTarget = 1.1; eng.lantern.intensity = 0;
    eng.render(dt, false);
  }
  raid(dt) {
    const G = this, eng = this.eng, P = this.player, inp = this.input, Ls = this.lights, hud = this.hud, cam = eng.camera;
    this.time += dt; this.raidT += dt;
    // —— 输入：道具与能力 ——
    if (!P.dead && this.endT <= 0) {
      if (inp.hit('KeyF')) { if (P.oil > 0) { P.lantern = !P.lantern; this.audio.play('lantern'); } else { this.audio.play('deny'); hud.msg('灯油耗尽 —— 去补给箱加油', 'warn'); } }
      if (inp.hit('KeyQ')) { if (P.pulseCd <= 0) this.pulse(); else this.audio.play('deny'); }
      if (inp.hit('KeyG')) { if (P.flares > 0) { P.flares--; this.items.toss('flare'); } else this.audio.play('deny'); }
      if (inp.hit('KeyX')) { if (P.inks > 0) { P.inks--; this.items.toss('ink'); } else this.audio.play('deny'); }
      if (inp.hit('KeyH') || inp.hit('Digit4')) { if (P.stims > 0 && P.hp < P.maxHp - 1 && P.healLeft <= 0) { P.stims--; P.healLeft += 55; this.audio.play('stim'); hud.msg('治疗针 · 缓慢恢复 55 生命', 'info'); } else this.audio.play('deny'); }
      hud.setMap(inp.down('Tab') || inp.down('KeyM'));
    }
    // —— 角色与相机 ——
    P.update(dt, inp);
    const b = P.b, W = this.weapons, bobK = P.bobAmt * (1 - P.ads * 0.7) * (P.sprinting ? 1.25 : 1), bobY = -(0.5 - 0.5 * Math.cos(P.bob)) * 0.022 * bobK;
    cam.position.set(b.x, b.y + P.eyeH + bobY - P.landDip + P.stepOff, b.z);
    const pitch = clamp(P.pitch + P.kick, -1.55, 1.55), yaw = P.yaw + P.kickYaw;
    cam.rotation.set(pitch, yaw, P.roll + Math.sin(P.bob * 0.5) * 0.0025 * bobK);
    const zoom = 1 + (W.def.zoom - 1) * W.ads, fov = (74 + (P.sprinting ? 3 : 0) + (P.slideT > 0 ? 2 : 0)) / zoom;
    if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = damp(cam.fov, fov, W.ads > 0.02 || zoom > 1.01 ? 12 : 5, dt); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    this.camF.x = -Math.sin(yaw) * Math.cos(pitch); this.camF.y = Math.sin(pitch); this.camF.z = -Math.cos(yaw) * Math.cos(pitch);
    W.update(dt, inp);
    // —— 光 ——
    Ls.update(dt); eng.eye = Ls.eye;
    for (const ev of Ls.events) this.eyeEvent(ev);
    Ls.events.length = 0;
    if (!Ls.forever && this.raidT > this.nightAt) { Ls.closeForever(); hud.msg('永　夜', 'big'); hud.msg('烛阴之目不会再睁开。天光梯永久收起。', 'warn', 6); this.audio.play('shriek', P.x, P.y + 6, P.z, 0.9); this.waveT = 12; }
    // 争光：有人撤走或倒下后，隔一阵会有新的拾光人下井（最多 7 人次），保证整局都有对手压力
    if (this.mode !== 'pve' && !Ls.forever && this.raidT < this.nightAt - 100 && this.actors.rivalsLeft < 4 && this.actors.rivalsTotal < 7) {
      this.joinT -= dt;
      if (this.joinT <= 0) {
        this.joinT = this.rng.range(38, 60);
        let best = null, bd = 0;
        for (const s of this.L.spawns) { let d = Math.hypot(s.x - P.x, s.z - P.z); for (const o of this.actors.list) if (o.alive && o.type === 'rival') d = Math.min(d, Math.hypot(s.x - o.x, s.z - o.z) * 1.5); if (d > bd) { bd = d; best = s; } }
        if (best && bd > 40) { const a = this.actors.spawnRival(this.actors.rivalsTotal, best); a.yaw = Math.atan2(best.x, best.z); a.skill *= 0.85 + this.diff.acc * 0.2; hud.feed(a.name + ' 下井了', 'warn'); }
      }
    }
    if (Ls.forever) { this.waveT -= dt; if (this.waveT <= 0) { this.waveT = 22; this.wave(Math.round(5 * this.diff.cnt), true); } }
    // 手提灯：真实的聚光 + 一盏参与规则的光（会让夜昙合拢、灼蚀）
    this.lanK = damp(this.lanK, P.lantern && !P.dead ? 1 : 0, 14, dt);
    const lan = eng.lantern;
    if (this.lanK > 0.01) {
      _v.set(-0.22, -0.2, -0.25).applyQuaternion(cam.quaternion).add(cam.position); lan.position.copy(_v);
      lan.target.position.set(cam.position.x + this.camF.x * 10, cam.position.y + this.camF.y * 10, cam.position.z + this.camF.z * 10); lan.target.updateMatrixWorld();
      lan.intensity = 64 * this.lanK * (0.97 + 0.03 * Math.sin(this.time * 9) * Math.sin(this.time * 3.7)) * (P.oil < 12 ? 0.82 + 0.18 * Math.sin(this.time * 11) : 1);
      const h9 = this.world.raycast(cam.position.x, cam.position.y, cam.position.z, this.camF.x, this.camF.y, this.camF.z, 9, F_SHOT); let near = h9 ? h9.t : 9;
      for (const a of this.actors.list) { if (!a.alive) continue; const ax = a.x - cam.position.x, ay = a.y + 1 - cam.position.y, az = a.z - cam.position.z, ad = Math.hypot(ax, ay, az); if (ad < near && (ax * this.camF.x + ay * this.camF.y + az * this.camF.z) / (ad + 1e-4) > 0.9) near = ad; }
      this.lanNear = damp(this.lanNear === undefined ? 1 : this.lanNear, clamp(Math.pow(near / 7.5, 1.35), 0.13, 1), 7, dt); lan.intensity *= this.lanNear;   // 贴脸照东西时自动收光，避免近处一片死白
      const d = Math.min(near, 4.5) - 0.5;
      if (!this.lanDyn) this.lanDyn = Ls.addDyn({ x: 0, y: 0, z: 0, r: 9, p: 0.42, c: [1, 0.86, 0.66], keep: true });
      this.lanDyn.x = cam.position.x + this.camF.x * d; this.lanDyn.y = cam.position.y + this.camF.y * d; this.lanDyn.z = cam.position.z + this.camF.z * d; this.lanDyn.p = 0.42 * this.lanK;
    } else { lan.intensity = 0; if (this.lanDyn) { this.lanDyn.until = 0; this.lanDyn = null; } }
    // 枪口光：不再是“一枪一道闪电”。每一枪只给一团很弱的暖光添一点亮，再在零点几秒里缓缓退掉 ——
    // 连射时它是一团稳定的、微微起伏的火光，而不是每秒十次的频闪；并且按当前曝光反向缩放，暗处也不会被放大成白屏
    if (eng.flashReq) { const f = eng.flashReq; eng.flashReq = null; const m = this.flash || (this.flash = { k: 0, c: f.c }); m.c = f.c; m.k = Math.min(1, m.k + f.k); }
    if (this.flash) {
      const m = this.flash; _v.set(0.1, -0.12, -0.75).applyQuaternion(cam.quaternion).add(cam.position);
      eng.light(_v.x, _v.y, _v.z, m.c, (1.7 * m.k) / Math.max(1, eng.exposure), 8.5, 3);
      m.k *= Math.exp(-dt / 0.15); if (m.k < 0.03) this.flash = null;
    }
    // 负光：身上的烬把周围照亮
    if (P.glowP > 0.02 && !P.dead) eng.light(b.x, b.y + 1.1, b.z, [1, 0.6, 0.24], P.glowP * 9, 7, 1);
    // —— 活物 / 物件 / 粒子 ——
    this.actors.update(dt);
    this.items.update(dt, inp);
    for (const a of this.actors.list) { const dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz; a.mesh.visible = d2 < 5200 && (d2 < 900 || Math.abs(a.y - b.y) < 9); }
    this.ambientFx(dt);
    this.fx.update(dt, eng.viewH / (2 * Math.tan((cam.fov * Math.PI) / 360)));
    // —— 提示 ——
    while (this.tips.length && this.raidT > this.tips[0][0]) hud.msg(this.tips.shift()[1], 'tip');
    // —— 画面 ——
    const under = b.y < -1.7, lum = P.pr.lum + (P.lantern ? 0.5 : 0) + (P.pr.sun > 0 ? 0.2 + P.pr.sun * 0.55 : 0);
    eng.exposureTarget = clamp(1.15 / (0.42 + lum * 0.55), 0.55, 1.6);
    eng.scene.fog.density = damp(eng.scene.fog.density, under ? 0.0125 : 0.0085, 2, dt);
    // 雾色：不再是纯黑（远处会糊成一团死黑），而是一层有深浅的冷灰；睁目时带一点天光的暖意
    { const e = under ? 0 : Ls.eye; eng.scene.fog.color.setRGB(0.0075 + e * 0.012, 0.0105 + e * 0.011, 0.0165 + e * 0.006); }
    const fin = eng.post.finalMat.uniforms, low = clamp(1 - P.hp / (P.maxHp * 0.38), 0, 1);
    fin.uDamage.value = P.hurtT * 0.7; fin.uLowHp.value = P.dead ? 1 : low; fin.uDark.value = (1 - Ls.eye) * 0.45; fin.uGlowSelf.value = clamp(P.glowP * 2, 0, 1);
    fin.uHeat.value = damp(fin.uHeat.value, zoneAt(b.x, b.y, b.z) === 'N' && !under ? 0.5 : 0, 2, dt);
    const hz = eng.post.volMat.uniforms.uHaze.value, ink = this.items.inInk(cam.position.x, cam.position.y, cam.position.z);
    hz.x = 0.004; hz.y = 0.004; hz.z = 0.007; hz.w = damp(hz.w, ink ? 0.5 : 0, ink ? 6 : 2.5, dt);
    // —— 声音 ——
    let danger = 0; for (const a of this.actors.list) if (a.alive && a.target === P && a.state !== 'sleep') danger += a.type === 'rival' ? 0.5 : a.kind === 'brute' ? 0.6 : 0.25;
    this.audio.listener(cam.position.x, cam.position.y, cam.position.z, yaw); this.audio.ambient(dt, Ls.eye, Math.min(1, danger), P.dead ? 0 : low, under);
    // —— 结束条件 ——
    if (this.deadT > 0) { this.deadT += dt; this.fadeTo = Math.min(0.7, this.deadT * 0.3); if (this.deadT > 2.8) this.finish(false, '你倒在了' + ZONE_BY_ID[zoneAt(b.x, b.y, b.z)].name + ' —— ' + this.deadCause + '。背囊留在了井里。'); }
    if (this.endT > 0) { this.endT += dt; this.white = Math.min(1, this.endT / 1.1); if (this.endT > 1.25) { this.white = 0; fin.uFlash.value = 0; this.finish(true, '经「' + this.exName + '」撤离。'); return; } }
    fin.uFlash.value = this.white;
    eng.render(dt, !P.dead);
    hud.update(dt);
  }
  eyeEvent(ev) {
    const hud = this.hud, Ls = this.lights, P = this.player;
    if (ev === 'eye:closing') { this.audio.play('eyeclose'); if (!Ls.forever) { hud.msg('烛阴阖目', 'big'); hud.msg('天光梯正在收起；日烬消散。黑暗里蚀会更快。', 'warn', 5); } }
    else if (ev === 'eye:closed') {
      if (!Ls.forever) hud.msg('阖目：暗渠闸开启 · 夜昙绽放', 'info', 5);
      for (const a of this.actors.list) if (a.alive && a.type === 'shade' && a.state === 'sleep' && this.rng.chance(0.55)) { a.state = 'roam'; a.t = this.rng.range(0, 4); }
      const n = this.wave(Math.round((this.mode === 'pve' ? 8 : 7) * this.diff.cnt), false); if (n) this.audio.play('growl', P.x + 20, P.y, P.z, 0.8);
    } else if (ev === 'eye:opening') { this.audio.play('eyeopen'); hud.msg('烛阴睁目', 'big'); hud.msg('暗渠闸正在落锁；天光会灼烧暴露在井口下的蚀。', 'info', 5); }
    else if (ev === 'eye:open') hud.msg('睁目：天光梯放下 · 日烬凝结', 'info', 5);
  }
  pulse() {
    const P = this.player, c = this.eng.camera.position; P.pulseCd = P.pulseMax; this.stats.pulses++;
    shared.uPulse.value.set(c.x, c.y - 0.4, c.z, this.eng.time);
    this.audio.play('pulse'); this.noise(P.x, P.y, P.z, 20, P);
    let n = 0;
    for (const a of this.actors.list) { if (!a.alive) continue; const d = Math.hypot(a.x - P.x, a.y - P.y, a.z - P.z); if (d > 46) continue; n++; this.hud.addEcho(a.x, a.y + (a.type === 'rival' ? 1.1 : a.d.eye * 0.7), a.z, a.type === 'rival' ? 'rival' : a.kind, d / 26); }
    this.hud.msg(n ? '回声里有 ' + n + ' 个活物' : '回声干净', n ? 'warn' : 'info', 2.4);
  }
  ambientFx(dt) {
    const P = this.player, fx = this.fx, cam = this.eng.camera.position;
    // 天光里的浮尘
    if (this.lights.eye > 0.3 && Math.random() < dt * 14) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 15; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x - cam.x, z - cam.z) < 40) fx.mote(x, Math.random() * 9, z, [0.9, 0.75, 0.5], 0.035, 4, -0.08); }
    for (const s of this.L.steam) { if (Math.abs(s.x - cam.x) > 34 || Math.abs(s.z - cam.z) > 34) continue; if (Math.random() < dt * (s.big ? 9 : 5)) fx.smoke(s.x, s.y, s.z, 1, 0.5, s.big ? 1.1 : 0.5, 2.6, 1.2, 0.1, 0.3); }
    // 根渠里的孢子微光
    if (P.y < -1.7 && Math.random() < dt * 8) fx.mote(cam.x + (Math.random() - 0.5) * 16, -6 + Math.random() * 3, cam.z + (Math.random() - 0.5) * 16, [0.3, 1.2, 0.9], 0.03, 3.5, 0.12);
  }
}
