// 用本机 Chrome 打开页面、执行脚本、截图。用法：node tools/shot.mjs <job.json>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const browser = await chromium.launch({
  channel: 'chrome', headless: job.headless !== false,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const page = await browser.newPage({ viewport: { width: job.width || 1600, height: job.height || 900 }, deviceScaleFactor: job.dpr || 1 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (logs.length < 400) logs.push('[' + m.type() + '] ' + t.slice(0, 600)); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + String(e.stack || e).slice(0, 1200)));
await page.goto(job.url, { waitUntil: 'load', timeout: 60000 });
for (const st of job.steps || []) {
  try {
    if (st.goto) await page.goto(st.goto, { waitUntil: 'load', timeout: 60000 });
    if (st.wait) await page.waitForTimeout(st.wait);
    if (st.waitFor) await page.waitForFunction(st.waitFor, null, { timeout: st.timeout || 60000 });
    if (st.eval) { const r = await page.evaluate(st.eval); if (r !== undefined && r !== null) logs.push('[eval] ' + JSON.stringify(r).slice(0, 4000)); }
    if (st.key) await page.keyboard.press(st.key);
    if (st.down) await page.keyboard.down(st.down);
    if (st.up) await page.keyboard.up(st.up);
    if (st.click) await page.mouse.click(st.click[0], st.click[1]);
    if (st.clickSel) await page.click(st.clickSel, { timeout: 8000 });
    if (st.shot) { fs.mkdirSync(path.dirname(st.shot), { recursive: true }); await page.screenshot({ path: st.shot, type: st.shot.endsWith('.jpg') ? 'jpeg' : 'png', quality: st.shot.endsWith('.jpg') ? 88 : undefined, clip: st.clip }); logs.push('[shot] ' + st.shot); }
  } catch (e) { logs.push('[step-error] ' + JSON.stringify(st).slice(0, 200) + ' :: ' + String(e.message).slice(0, 500)); }
}
await browser.close();
console.log(logs.join('\n'));
