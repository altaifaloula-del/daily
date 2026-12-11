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
// قياس الصفحة القديمة (وضع التوسيع الكامل) مقابل الجديدة — مجموع ارتفاعات عناصر الصفحة
for (const [vn, vp] of Object.entries(VPS)) {
  const c = await browser.newContext({ viewport: vp, locale: 'ar-SA' }); await c.addInitScript(() => { try { sessionStorage.setItem('mq:mt:expand', '1'); } catch { } });
  const p = await c.newPage(); await go(p, 'light');
  const legacyH = await p.evaluate(() => [...document.querySelectorAll('.card')].filter(x => !x.parentElement.closest('.card')).reduce((s, x) => s + x.getBoundingClientRect().height + 12, 0)); await c.close();
  const c2 = await browser.newContext({ viewport: vp, locale: 'ar-SA' }); await c2.addInitScript(() => { try { sessionStorage.removeItem('mq:mt:expand'); } catch { } });
  const p2 = await c2.newPage(); await go(p2, 'light'); const newH = await p2.evaluate(() => document.querySelector('[data-mtl]').getBoundingClientRect().height); await c2.close();
  report.push({ measure: vn, legacyH: Math.round(legacyH), newSection1H: Math.round(newH) });
}
for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) for (const [vn, vp] of Object.entries(VPS)) for (const state of ['section', 'open', 'search']) {
  const tag = `${state}-${vn}-${lang}-${theme}`;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, locale: lang === 'en' ? 'en-US' : 'ar-SA', timezoneId: 'Asia/Riyadh' });
  await ctx.addInitScript(() => { try { sessionStorage.removeItem('mq:mt:expand'); sessionStorage.removeItem('mq:mt:sec'); } catch { } });
  if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await go(p, theme);
  if (state === 'open') { await p.locator('[data-mtl-sec="ui"]').click(); await p.waitForTimeout(250); await p.locator('[data-mtl-item="keeptab"] .mtl-hd').click(); await p.waitForTimeout(500); }
  if (state === 'search') { await p.locator('[data-mtl-search]').fill(lang === 'en' ? 'depreciation' : 'الإهلاك'); await p.waitForTimeout(400); }
  const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, rows: document.querySelectorAll('[data-mtl-item]').length, open: document.querySelectorAll('.mtl-hd[aria-expanded=true]').length }));
  await p.locator('[data-mtl]').screenshot({ path: path.join(OUT, tag + '.png') });
  report.push({ tag, errs, hScroll: info.sw > info.cw, rows: info.rows, open: info.open }); await ctx.close();
}


/* v56.124 (بعد مراجعة التصميم): «فتح الكل» لكل قسم — بطاقات حقيقية بجداولها وأزرارها على 390px و1440px */
for (const [lang, theme] of [['ar', 'light'], ['en', 'dark']]) for (const [vn, vp] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, locale: lang === 'en' ? 'en-US' : 'ar-SA', timezoneId: 'Asia/Riyadh' });
  await ctx.addInitScript(() => { try { sessionStorage.removeItem('mq:mt:expand'); sessionStorage.removeItem('mq:mt:sec'); } catch { } });
  if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await go(p, theme);
  await p.setViewportSize({ width: vp.width, height: 6000 }); await p.waitForTimeout(400);   // المحتوى يتمرر داخل حاوية الصفحة: نرفع الارتفاع ليظهر كاملًا في اللقطة
  for (const sec of ['status', 'ui', 'acct', 'trs', 'prot', 'hrmkt']) {
    await p.locator(`[data-mtl-sec="${sec}"]`).click(); await p.waitForTimeout(200);
    if (await p.locator('[data-mtl-all]').innerText().then(t => /فتح الكل|Open all|Expand all/i.test(t)).catch(() => true)) await p.locator('[data-mtl-all]').click();
    await p.waitForTimeout(900);
    const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, open: document.querySelectorAll('.mtl-hd[aria-expanded=true]').length }));
    const tag = `all-${sec}-${vn}-${lang}-${theme}`;
    await p.locator('[data-mtl]').screenshot({ path: path.join(OUT, tag + '.png') });
    report.push({ tag, errs: [...errs], hScroll: info.sw > info.cw, rows: 0, open: info.open });
  }
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(report.map(r => r.measure ? `قياس ${r.measure}: قديم ${r.legacyH}px ← جديد (القسم الأول) ${r.newSection1H}px` : `${r.tag}: errs=${r.errs.length} hScroll=${r.hScroll} rows=${r.rows} open=${r.open}`).join('\n')); process.exit(0);
