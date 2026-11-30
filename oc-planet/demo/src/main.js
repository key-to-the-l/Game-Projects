import { SLOTS, VARIANTS, CAST, originOf } from './looks.js';
import { TAGS, castDNA, randomDNA, normalize, refresh, getPartId, setPart, colorsOf, isOrigin, faceIdOf, speak } from './dna.js';
import { FACES, FX, ACTIONS, actionOf, durationOf } from './actions.js';
import { loadArt, spriteCanvas, mainThumb, drawSheet, colorOf } from './art.js';
import { makeCard } from './card.js';
import { rigReady, playRig, stopRig } from './rig.js';
import { CLIPS } from './clips.js';

const $ = (s) => document.querySelector(s);
const escapeHTML = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const KEY = 'oc-demo-dna-v3'; // 更早的存档留在旧键里，不再读取
// 各姿势在原稿里画的大小不同，这里只调显示高度，让角色上台后个头一致
const POSE_SCALE = { main: 1, turn_front: .95, turn_side: .95, turn_back: .95, turn_back2: .95, fight: .8, think: .82, eat: .76 };
const POSE_SHORT = { main: '主立绘', turn_front: '转面', turn_side: '转面', turn_back: '转面', turn_back2: '转面', fight: '战斗姿势', think: '思考姿势', eat: '贪吃姿势' };
const SWATCH = ['fur', 'top', 'trim', 'sash', 'pants', 'band'];
const HEAD = [340, 80, 520]; // 主立绘上的头部取景
const GROUPS = [...new Set(ACTIONS.map((a) => a.group))];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let art, dna;
let tab = 'look', view = 'sheet', pose = 'main', playing = 0;

function load() {
  try { const s = localStorage.getItem(KEY); if (s) return normalize(JSON.parse(s)); } catch { /* 忽略 */ }
  return castDNA(0);
}
function save() {
  refresh(dna);
  dna.meta.updated_at = new Date().toISOString();
  localStorage.setItem(KEY, JSON.stringify(dna));
}
const allOrigin = () => isOrigin(dna) && faceIdOf(dna) === 'grin';

// 把一张画好的图等比画进小画布
function fit(canvas, src, w, h) {
  const k = Math.min(w / src.width, h / src.height), dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(src.width * k * dpr); canvas.height = Math.round(src.height * k * dpr);
  const g = canvas.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, canvas.width, canvas.height);
}

function say(text) {
  const b = $('#bubble'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

// ---------- 舞台 ----------
function animate(fx) {
  const cv = $('#sprite'), f = FX[fx];
  cv.getAnimations().filter((a) => !(a instanceof CSSAnimation)).forEach((a) => a.cancel());
  if (!f || calm.matches) return;
  cv.animate(f.frames, { duration: f.ms, iterations: f.iterations || 1, direction: f.direction || 'normal', easing: f.easing || 'ease-in-out', fill: f.hold ? 'forwards' : 'none' });
}
// face 只对主立绘有效；不传就用这个角色的初始表情
function showPose(id, fx = 'pop', face) {
  const s = art.sprites.find((x) => x.id === id) || art.sprites[0], cv = $('#sprite');
  pose = s.id;
  const src = spriteCanvas(s.id, colorsOf(dna), s.id === 'main' ? face || faceIdOf(dna) : null);
  cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
  cv.style.height = POSE_SCALE[s.id] * 100 + '%';
  cv.style.aspectRatio = `${src.width} / ${src.height}`;
  $('#pose-name').textContent = s.name;
  document.querySelectorAll('.pose').forEach((b) => b.classList.toggle('on', b.dataset.pose === s.id));
  animate(fx);
}
// 骨骼动作可以用的范围：舞台内、姿势栏左边，留一点边距；坐标相对 #actor
function stageArea() {
  const a = $('#actor').getBoundingClientRect(), st = $('#stage').getBoundingClientRect(), pb = document.querySelector('.posebar').getBoundingClientRect(), m = 10;
  return { l: st.left + m - a.left, t: st.top + m - a.top, r: pb.left - m - a.left, b: st.bottom - 4 - a.top };
}
function markPlaying(id) {
  document.querySelectorAll('[data-act]').forEach((b) => b.classList.toggle('playing', b.dataset.act === id));
}
const stop = () => { playing += 1; stopRig(); markPlaying(null); };

async function play(id) {
  const a = actionOf(id); if (!a) return;
  if (view !== 'stage') { view = 'stage'; renderStage(); }
  stopRig(); const my = ++playing; markPlaying(id);
  for (const st of a.steps) {
    const rig = st.clip && CLIPS[st.clip] && !calm.matches && rigReady($('#actor'));
    showPose(st.pose, rig ? null : st.fx, st.face);
    if (st.say) say(st.say === 'catch' ? dna.persona.catchphrase : st.say === 'line' ? speak(dna) : st.say);
    if (rig) await playRig(CLIPS[st.clip], st.ms, colorsOf(dna), st.face || faceIdOf(dna), $('#sprite'), stageArea());
    else await wait(durationOf(st));
    if (my !== playing) return;
  }
  showPose('main'); markPlaying(null);
}

function renderStage() {
  const colors = colorsOf(dna), face = faceIdOf(dna), sig = dna.motion_style.signature;
  $('#stage').dataset.view = view;
  document.querySelectorAll('[data-view-btn]').forEach((b) => b.classList.toggle('on', b.dataset.viewBtn === view));
  if (view === 'sheet') drawSheet($('#sheet-canvas'), colors, face);
  else {
    showPose(pose);
    document.querySelectorAll('.pose canvas').forEach((c) => { const id = c.parentElement.dataset.pose; fit(c, spriteCanvas(id, colors, id === 'main' ? face : null), 96, 96); });
    $('#swatch').innerHTML = SWATCH.map((r) => `<i style="background:${colorOf(colors, r)}"></i>`).join('');
  }
  $('#hint').textContent = view === 'sheet' ? `${allOrigin() ? '这一页是设定稿原图。' : '这一页是按当前造型和表情更新后的设定稿，线稿和明暗沿用原图。'}点任意一个姿势，让它上台。` : '点角色听一句台词；点下面的动作让 Ta 动起来。';
  $('#actions').innerHTML = GROUPS.map((g) => `<div class="grp"><small>${g}</small>${ACTIONS.filter((a) => a.group === g).map((a) => `<button class="btn ghost ${a.id === sig ? 'sig-act' : ''}" data-act="${a.id}" title="${a.desc}">${a.id === sig ? '★ ' : ''}${a.name}</button>`).join('')}</div>`).join('');
  $('#oc-name').textContent = dna.meta.name || '未命名';
  $('#oc-species').textContent = dna.appearance.body.species;
  $('#oc-tags').innerHTML = dna.persona.tags.map((t) => `<span class="tag">${escapeHTML(t)}</span>`).join('');
  $('#oc-sig').innerHTML = dna.appearance.signature_features.map((s) => `<span class="sig">✦ ${s}</span>`).join('');
  $('#btn-reset').disabled = allOrigin();
  document.querySelectorAll('.member').forEach((b) => b.classList.toggle('on', b.dataset.name === dna.meta.name));
  if (tab === 'dna') $('#dna-json').textContent = JSON.stringify(dna, null, 2);
}

// ---------- 造型手册 ----------
function panelLook() {
  return `<p class="muted note-rig">每个造型都是在设定稿原画上换色：线稿、明暗和姿势不变，8 个姿势和设定稿会一起换。</p>` + SLOTS.map((s) => {
    const cur = getPartId(dna, s.id);
    const items = VARIANTS[s.id].map((v) => `<button class="part ${cur === v.id ? 'on' : ''}" data-slot="${s.id}" data-id="${v.id}" title="${v.tags.join(' / ')}">
        <canvas></canvas><span>${v.name}</span>${v.origin ? '<em>原版</em>' : ''}</button>`).join('');
    return `<section class="slot"><h4>${s.name}<small>${String(VARIANTS[s.id].length).padStart(2, '0')} 款</small></h4><div class="parts">${items}</div></section>`;
  }).join('');
}

function timeline(a) {
  const seq = a.steps.map((st) => POSE_SHORT[st.pose] + (st.pose === 'main' && st.face ? '·' + FACES.find((f) => f.id === st.face).name : ''));
  return seq.filter((s, i) => s !== seq[i - 1]).join(' → ');
}
function panelAct() {
  const cur = faceIdOf(dna), sig = dna.motion_style.signature;
  const faces = FACES.map((f) => `<button class="part ${cur === f.id ? 'on' : ''}" data-face="${f.id}" title="${f.from}"><canvas></canvas><span>${f.name}</span>${f.origin ? '<em>原版</em>' : ''}</button>`).join('');
  return `<section class="slot"><h4>初始表情<small>04 款 · 主立绘、设定稿、档案卡都用它</small></h4><div class="parts faces">${faces}</div>
      <p class="muted">眉眼、嘴和腮红取自设定稿里另外三个姿势的脸，对位到主立绘上。</p></section>`
    + GROUPS.map((g) => {
      const list = ACTIONS.filter((a) => a.group === g);
      return `<section class="slot"><h4>${g}动作<small>${String(list.length).padStart(2, '0')} 个</small></h4><div class="acts">${list.map((a) => `<button class="act-card" data-act="${a.id}">
        <b>${a.name}${a.id === sig ? '<em>★ 招牌动作</em>' : ''}</b><span>${a.desc}</span><small>${timeline(a)}</small></button>`).join('')}</div></section>`;
    }).join('')
    + `<p class="muted">招牌动作由性格标签决定，记在 OC DNA 的 motion_style.signature 里。</p>`;
}
function paintThumbs() {
  const base = Object.fromEntries(SLOTS.map((s) => [s.id, getPartId(dna, s.id)])), face = faceIdOf(dna);
  document.querySelectorAll('.part[data-slot]').forEach((b) => {
    const slot = SLOTS.find((s) => s.id === b.dataset.slot);
    const colors = Object.assign({}, ...SLOTS.map((s) => VARIANTS[s.id].find((v) => v.id === (s.id === slot.id ? b.dataset.id : base[s.id])).colors));
    fit(b.querySelector('canvas'), mainThumb(colors, slot.crop, face), 68, 68);
  });
  document.querySelectorAll('.part[data-face]').forEach((b) => fit(b.querySelector('canvas'), mainThumb(colorsOf(dna), HEAD, b.dataset.face), 92, 92));
}

function panelPersona() {
  const ps = dna.persona;
  return `<section class="slot"><h4>名字</h4><input class="field" data-meta="name" value="${escapeHTML(dna.meta.name)}" maxlength="10"></section>
    <section class="slot"><h4>性格标签<small>选 3 个，决定台词和招牌动作</small></h4><div class="chips">${TAGS.map((t) => `<button class="chip ${ps.tags.includes(t) ? 'on' : ''}" data-tag="${t}">${t}</button>`).join('')}</div></section>
    <section class="slot"><h4>口头禅</h4><input class="field" data-persona="catchphrase" value="${escapeHTML(ps.catchphrase)}" maxlength="24"></section>
    <section class="slot"><h4>喜欢 / 讨厌<small>用逗号分隔</small></h4><input class="field" data-list="likes" value="${escapeHTML(ps.likes.join('，'))}"><input class="field" data-list="dislikes" value="${escapeHTML(ps.dislikes.join('，'))}"></section>
    <section class="slot"><h4>背景故事</h4><textarea class="field" data-persona="backstory" rows="3" maxlength="80">${escapeHTML(ps.backstory)}</textarea></section>`;
}

function panelDNA() {
  return `<p class="muted">OC DNA 是角色的唯一数据源：原画资产、各分区的造型、初始表情、招牌动作和人设都记在这里。</p>
    <div class="row"><button class="btn" id="dna-download">下载 JSON</button><label class="btn ghost">导入 JSON<input type="file" id="dna-import" accept=".json" hidden></label></div>
    <pre id="dna-json">${JSON.stringify(dna, null, 2).replace(/</g, '&lt;')}</pre>`;
}

function renderPanel() {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  $('#panel').innerHTML = { look: panelLook, act: panelAct, persona: panelPersona, dna: panelDNA }[tab]();
  paintThumbs();
}

function update(full = true) { stop(); save(); renderStage(); if (full) renderPanel(); }
function download(name, href) { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); }

function buildStatic() {
  const { w, h } = art.sheet, pc = (v, total) => ((v / total) * 100).toFixed(3) + '%';
  $('#sheet-hot').innerHTML = art.sprites.map((s) => `<button class="hot" data-pose="${s.id}" aria-label="让「${s.name}」上台"
    style="left:${pc(s.rect[0], w)};top:${pc(s.rect[1], h)};width:${pc(s.rect[2], w)};height:${pc(s.rect[3], h)}"><span>${s.name} · 上台</span></button>`).join('');
  $('#poses').innerHTML = art.sprites.map((s) => `<button class="pose" data-pose="${s.id}" title="${s.name}" aria-label="${s.name}"><canvas></canvas></button>`).join('');
  $('#cast').innerHTML = CAST.map((c, i) => `<button class="member" data-cast="${i}" data-name="${c.name}"><canvas></canvas><b>${c.name}</b><small>${VARIANTS.fur.find((v) => v.id === (c.parts.fur || originOf('fur').id)).species}</small></button>`).join('');
  document.querySelectorAll('.member').forEach((b) => { const d = castDNA(+b.dataset.cast); fit(b.querySelector('canvas'), spriteCanvas('main', colorsOf(d), faceIdOf(d)), 120, 150); });
}

function bind() {
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; renderPanel(); }));
  document.querySelectorAll('[data-view-btn]').forEach((b) => b.addEventListener('click', () => { stop(); view = b.dataset.viewBtn; renderStage(); }));
  $('#sheet-hot').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pose]'); if (!b) return;
    stop(); view = 'stage'; pose = b.dataset.pose; renderStage();
  });
  $('#poses').addEventListener('click', (e) => { const b = e.target.closest('[data-pose]'); if (b) { stop(); showPose(b.dataset.pose); } });
  $('#actor').addEventListener('click', () => { say(speak(dna)); if (!document.querySelector('[data-act].playing')) animate('nod'); });
  $('#actions').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) play(b.dataset.act); });
  $('#cast').addEventListener('click', (e) => { const b = e.target.closest('[data-cast]'); if (b) { dna = castDNA(+b.dataset.cast); pose = 'main'; update(); } });
  $('#btn-random').addEventListener('click', () => { dna = randomDNA(); pose = 'main'; update(); if (view === 'stage') animate('jump'); });
  $('#btn-reset').addEventListener('click', () => { for (const s of SLOTS) setPart(dna, s.id, originOf(s.id).id); dna.expression.default = 'grin'; update(); });
  $('#btn-card').addEventListener('click', () => {
    const colors = colorsOf(dna), url = makeCard(dna, spriteCanvas('main', colors, faceIdOf(dna)), SWATCH.map((r) => colorOf(colors, r)));
    $('#card-img').src = url; $('#card-dl').onclick = () => download(`${dna.meta.name}_档案卡.png`, url); $('#modal').hidden = false;
  });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.id === 'card-close') $('#modal').hidden = true; });

  const panel = $('#panel');
  panel.addEventListener('click', (e) => {
    const part = e.target.closest('.part[data-slot]');
    if (part) { setPart(dna, part.dataset.slot, part.dataset.id); return update(); }
    const face = e.target.closest('[data-face]');
    if (face) { dna.expression.default = face.dataset.face; if (view === 'stage') pose = 'main'; return update(); }
    const actBtn = e.target.closest('[data-act]');
    if (actBtn) return play(actBtn.dataset.act);
    const chip = e.target.closest('[data-tag]');
    if (chip) {
      const t = chip.dataset.tag, tags = dna.persona.tags;
      if (tags.includes(t)) tags.splice(tags.indexOf(t), 1); else { tags.push(t); if (tags.length > 3) tags.shift(); }
      return update();
    }
    if (e.target.id === 'dna-download') download(`${dna.meta.name}_${dna.oc_id}.json`, URL.createObjectURL(new Blob([JSON.stringify(dna, null, 2)], { type: 'application/json' })));
  });
  panel.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.meta) dna.meta[t.dataset.meta] = t.value;
    if (t.dataset.persona) dna.persona[t.dataset.persona] = t.value;
    if (t.dataset.list) dna.persona[t.dataset.list] = t.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
    update(false);
  });
  panel.addEventListener('change', async (e) => {
    if (e.target.id === 'dna-import' && e.target.files[0]) { dna = normalize(JSON.parse(await e.target.files[0].text())); update(); }
  });
}

try {
  art = await loadArt();
  dna = load();
  buildStatic();
  bind();
  update();
} catch (err) {
  $('#stage').insertAdjacentHTML('beforeend', `<p class="load-error">原画没有加载出来：${err.message}。请确认本地服务在 demo 目录下运行。</p>`);
  throw err;
}
