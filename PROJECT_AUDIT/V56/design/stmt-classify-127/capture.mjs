// v56.124 — لقطات ترتيب «صيانة النظام» (Playwright حقيقي، بيانات الـfixture الاصطناعية). التشغيل: node capture.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/stmt-classify-127-build'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
  build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const base = await new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(tmp, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });

const browser = await chromium.launch();
const csv = ['Date,Description,Debit,Credit', ...[1,2,3,4,5,6,7].map(i => `2026-10-0${i},رسوم شهرية ${i}${i},${i}.00,`), ...[1,2,3].map(i => `2026-10-1${i},حوالة غير معروفة ${i},,${i}00.00`), '2026-10-20,حركة فريدة,,9.00'].join('\n');
const report = [];
for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) for (const [vn, vp] of Object.entries({ m390: { width: 390, height: 844 }, d1440: { width: 1440, height: 1000 } })) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: 6000 }, deviceScaleFactor: 1, locale: lang === 'en' ? 'en-US' : 'ar-SA' });
  if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
  await p.goto(base.replace('fixture.html#', 'fixture.html#') + 'live/Accounting/admin/bank' + (theme === 'dark' ? '&dark' : '')); await p.waitForTimeout(1200);
  await p.evaluate(() => window.setOrg(g => ({ ...g, stmtRulesV: { on: true }, stmtRules: [{ id: 'sr1', text: 'رسوم', dir: 'out', acc: '5901', kind: 'رسوم بنكية' }] }))); await p.waitForTimeout(300);
  await p.locator('.card:has(#stfile) input[type="month"]').fill('2026-10');
  await p.setInputFiles('#stfile', { name: 'k.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await p.waitForTimeout(500);
  await p.locator('button:has-text("مطابقة شاملة لكل الحركات"), button:has-text("Full reconciliation of all lines")').first().click(); await p.waitForTimeout(700);
  const tag = `${vn}-${lang}-${theme}`; const el = p.locator('[data-stmt-groups]'); await el.screenshot({ path: path.join(OUT, 'groups-' + tag + '.png') });
  const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  report.push({ tag, errs, hScroll: info.sw > info.cw }); await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(report.map(r => `${r.tag}: errs=${r.errs.length} hScroll=${r.hScroll}`).join('\n')); process.exit(0);
