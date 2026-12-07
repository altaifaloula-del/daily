// v56.123 — لقطات مفتاح «البقاء في التطبيق بعد تحديث الصفحة» في «إعدادات التطبيق ← المنصة — كل التطبيقات» (Playwright حقيقي، بيانات الـfixture الاصطناعية).
// التشغيل: node PROJECT_AUDIT/V56/design/keep-tab-122/capture.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('/home/user/daily/node_modules/vite/dist/node/index.js');
const { chromium } = await import('/home/user/daily/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = '/home/user/daily', tmp = path.join('/tmp', 'keep-tab-card-123-build'); fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
  build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const base = await new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(tmp, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });
const browser = await chromium.launch(); const report = [];
const VPS = { m390: { width: 390, height: 844 }, d1440: { width: 1440, height: 900 } };
for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) for (const [vn, vp] of Object.entries(VPS)) for (const state of ['off', 'on']) {
  const tag = `${state}-${vn}-${lang}-${theme}`;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, locale: lang === 'en' ? 'en-US' : 'ar-SA', timezoneId: 'Asia/Riyadh' });
  if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
  await p.goto(base + 'live/Admin/admin' + (theme === 'dark' ? '&dark' : '')); await p.waitForTimeout(900);
  await p.waitForFunction(() => !document.querySelector('.mod-loading'), null, { timeout: 15000 }).catch(() => { });
  await p.evaluate(() => window.setOrg(g => ({ ...g, uiCfg: { infoTips: true } }))); await p.waitForTimeout(300);
  await p.locator('button').filter({ hasText: /صيانة النظام|System maintenance/ }).first().click(); await p.waitForSelector('[data-keeptab-card]');
  if (state === 'on') { await p.locator('[data-keeptab-card] [data-keeptab-toggle]').click(); await p.waitForTimeout(300); }
  const el = p.locator('[data-infotips-card], [data-keeptab-card]'); await p.locator('[data-keeptab-card]').scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, checked: document.querySelector('[data-keeptab-card] [data-keeptab-toggle]').checked, txt: document.querySelector('[data-keeptab-card] [data-keeptab-row]').innerText.replace(/\s+/g, ' ').slice(0, 90) }));
  await p.locator('[data-keeptab-card]').screenshot({ path: path.join(OUT, tag + '.png') }); await p.locator('[data-infotips-card]').screenshot({ path: path.join(OUT, 'beside-' + tag + '.png') });
  report.push({ tag, errs, hScroll: info.sw > info.cw, checked: info.checked, txt: info.txt }); await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(report.map(r => `${r.tag}: errs=${r.errs.length} hScroll=${r.hScroll} checked=${r.checked} | ${r.txt}`).join('\n')); process.exit(0);
