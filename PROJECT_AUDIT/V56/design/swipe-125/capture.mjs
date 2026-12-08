// v56.124 — لقطات ترتيب «صيانة النظام» (Playwright حقيقي، بيانات الـfixture الاصطناعية). التشغيل: node capture.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('/home/user/daily/node_modules/vite/dist/node/index.js');
const { chromium } = await import('/home/user/daily/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = '/home/user/daily', tmp = '/tmp/maint-layout-124-build'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
  build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const base = await new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(tmp, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });
const browser = await chromium.launch(); const report = [];
const VPS = { m390: { width: 390, height: 844 }, d1440: { width: 1440, height: 900 } };
const go = async (p, theme) => { await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort()); await p.goto(base + 'live/Admin/admin' + (theme === 'dark' ? '&dark' : '')); await p.waitForTimeout(900);
  await p.waitForFunction(() => !document.querySelector('.mod-loading'), null, { timeout: 15000 }).catch(() => { });
  await p.locator('button').filter({ hasText: /صيانة النظام|System maintenance/ }).first().click(); await p.waitForTimeout(1000); };

/* v56.125 — لقطات السحب للتفعيل: الحالة قبل/أثناء/بعد، عربي وإنجليزي، جوال وحاسوب، فاتح وداكن */
const report2 = [];
for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) for (const [vn, vp] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, locale: lang === 'en' ? 'en-US' : 'ar-SA', hasTouch: vn === 'm390' });
  await ctx.addInitScript(() => { try { sessionStorage.removeItem('mq:mt:expand'); localStorage.setItem('mq:swipe', '1'); } catch { } });
  if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept().catch(() => {})); await go(p, theme);
  await p.locator('[data-mtl-sec="hrmkt"]').click(); await p.locator('[data-mtl-all]').click(); await p.waitForTimeout(900);
  const b = p.locator('button[data-grr-toggle][data-mtl-sw]:visible, button[data-opsh-toggle][data-mtl-sw]:visible').first();
  await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const row = b.locator('xpath=ancestor::div[contains(@class,"mtl-row")][1]');
  const tag = `${vn}-${lang}-${theme}`; const was = await b.getAttribute('data-mtl-sw');
  await row.screenshot({ path: path.join(OUT, 'before-' + tag + '.png') });
  const box = await b.boundingBox(); const rtl = await b.evaluate(el => getComputedStyle(el).direction === 'rtl'); const dir = (rtl ? -1 : 1) * (was === 'off' ? 1 : -1);
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + dir * 36, cy, { steps: 5 }); await p.waitForTimeout(150);
  await row.screenshot({ path: path.join(OUT, 'during-' + tag + '.png') });
  await p.mouse.move(cx + dir * 90, cy, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(1200);
  await row.screenshot({ path: path.join(OUT, 'after-' + tag + '.png') });
  const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  report2.push({ tag, was, now: await b.getAttribute('data-mtl-sw').catch(() => null), h: Math.round(box.height), w: Math.round(box.width), errs, hScroll: info.sw > info.cw }); await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report2, null, 1)); await browser.close();
console.log(report2.map(r => `${r.tag}: ${r.was}→${r.now} ${r.w}x${r.h} errs=${r.errs.length} hScroll=${r.hScroll}`).join('\n')); process.exit(0);
