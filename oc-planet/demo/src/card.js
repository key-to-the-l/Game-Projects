// 档案卡：OC DNA + 原画立绘 -> PNG（Canvas 合成）
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif';
const INK = '#3a2018', MUTE = '#8a7260';

function box(g, x, y, w, h, r, fill, stroke) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.lineWidth = 1.35; g.strokeStyle = stroke; g.stroke(); }
}
function wrap(g, text, x, y, maxW, lh, maxLines = 3) {
  let line = '', n = 0;
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxW) {
      g.fillText(line, x, y + n * lh); line = ch; n++;
      if (n >= maxLines) return y + n * lh;
    } else line += ch;
  }
  if (line) { g.fillText(line, x, y + n * lh); n++; }
  return y + n * lh;
}
const label = (g, text, x, y) => { g.fillStyle = MUTE; g.font = `700 15px ${FONT}`; g.fillText(text, x, y); };

// portrait：按当前造型画好的主立绘；swatches：这套造型的主要颜色
export function makeCard(dna, portrait, swatches) {
  const W = 750, H = 1080;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);

  g.fillStyle = '#f8f0df'; g.fillRect(0, 0, W, H);
  box(g, 24, 24, W - 48, 84, 18, INK);
  g.fillStyle = '#fff'; g.font = `900 32px ${FONT}`; g.fillText('OC FILE · 角色档案', 52, 78);
  g.font = '700 18px Consolas, monospace'; g.textAlign = 'right'; g.fillText('No.' + dna.oc_id.toUpperCase(), W - 52, 76); g.textAlign = 'left';

  box(g, 40, 132, 410, 512, 12, '#fbf5e6', '#c9b592');
  g.strokeStyle = 'rgba(120,96,70,.28)'; g.lineWidth = 1;
  for (const gy of [214, 352, 598]) { g.beginPath(); g.moveTo(52, gy); g.lineTo(438, gy); g.stroke(); }
  g.fillStyle = MUTE; g.font = 'italic 700 15px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('character design', 56, 160);
  const k = Math.min(380 / portrait.width, 470 / portrait.height); // 等比放进画框，不裁切
  g.imageSmoothingQuality = 'high';
  g.drawImage(portrait, 245 - (portrait.width * k) / 2, 634 - portrait.height * k, portrait.width * k, portrait.height * k);

  let x = 474, y = 172;
  g.fillStyle = INK; g.font = `900 46px ${FONT}`; y = wrap(g, dna.meta.name, x, y, 240, 52, 2) - 6;
  g.fillStyle = MUTE; g.font = `700 18px ${FONT}`; g.fillText('物种 · ' + dna.appearance.body.species, x, y); y += 30;
  label(g, 'PERSONALITY 性格', x, y); y += 14;
  for (const t of dna.persona.tags) {
    g.font = `800 20px ${FONT}`; const tw = g.measureText(t).width + 28;
    box(g, x, y, tw, 36, 18, '#fbe2a6', INK); g.fillStyle = INK; g.fillText(t, x + 14, y + 25); y += 46;
  }
  y += 10; label(g, 'PALETTE 配色', x, y); y += 12;
  swatches.slice(0, 6).forEach((col, i) => box(g, x + i * 38, y, 32, 32, 8, col, INK));
  y += 62; label(g, 'SIGNATURE 标志特征', x, y); y += 30;
  g.fillStyle = INK; g.font = `700 19px ${FONT}`;
  const sig = dna.appearance.signature_features;
  for (const [i, s] of sig.entries()) { if (y > 610) { g.fillText(`…等 ${sig.length - i} 项`, x, y); break; } g.fillText('✦ ' + s, x, y); y += 28; }

  y = 690;
  box(g, 40, y - 26, W - 80, 86, 18, '#fff', INK);
  g.fillStyle = INK; g.font = `800 26px ${FONT}`; wrap(g, `「${dna.persona.catchphrase}」`, 64, y + 26, W - 128, 32, 2);
  y += 100;
  label(g, 'STORY 背景', 44, y); y += 32;
  g.fillStyle = INK; g.font = `500 21px ${FONT}`; y = wrap(g, dna.persona.backstory, 44, y, W - 88, 32, 3) + 16;
  label(g, 'LIKE 喜欢', 44, y); label(g, 'DISLIKE 讨厌', 400, y); y += 32;
  g.fillStyle = INK; g.font = `600 21px ${FONT}`;
  g.fillText(dna.persona.likes.join('、'), 44, y); g.fillText(dna.persona.dislikes.join('、'), 400, y);

  g.fillStyle = MUTE; g.font = `600 15px ${FONT}`;
  g.fillText(`OC 星球 · ${dna.schema} · creator ${dna.meta.creator}`, 44, H - 36);
  g.textAlign = 'right'; g.fillText(new Date().toLocaleDateString('zh-CN'), W - 44, H - 36);
  return cv.toDataURL('image/png');
}
