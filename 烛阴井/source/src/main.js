import { Game } from './game/game.js';
(async () => {
  const g = new Game(); window.game = g;
  try { await g.init(); }
  catch (e) { console.error(e); const el = document.getElementById('err'); el.style.display = 'block'; el.textContent = '启动失败：' + (e.stack || e) + '\n\n请使用新版 Chrome / Edge，并确认已开启硬件加速。'; }
})();
