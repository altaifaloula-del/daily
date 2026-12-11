// v56.121 — لقطات قبل/بعد لشاشة «تطبيقات التوصيل» (Playwright حقيقي، بيانات الـfixture الاصطناعية)
// التشغيل: node PROJECT_AUDIT/V56/design/delivery-codes-121/capture.mjs <before-root> <after-root> <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('/home/user/daily/node_modules/vite/dist/node/index.js');
const { chromium } = await import('/home/user/daily/node_modules/playwright/index.mjs');
const [BEFORE, AFTER, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const tmp = path.join(OUT, '..', '.build-delivery-codes'); fs.mkdirSync(tmp, { recursive: true });
async function mk(root, name) { const out = path.join(tmp, name);
  await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
    build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
  return new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(out, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
    sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); }); }
const bases = { before: await mk(BEFORE, 'before'), after: await mk(AFTER, 'after') };
const browser = await chromium.launch(); const report = [];
const VPS = { m390: { width: 390, height: 844 }, d1440: { width: 1440, height: 900 } };
for (const ver of ['before', 'after']) for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) for (const [vn, vp] of Object.entries(VPS))
  for (const state of ver === 'before' ? ['legacy'] : ['legacy', 'frozen', 'cancel']) {
    const tag = `${ver}-${state}-${vn}-${lang}-${theme}`;
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, locale: lang === 'en' ? 'en-US' : 'ar-SA', timezoneId: 'Asia/Riyadh' });
    if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const dialogs = []; p.on('dialog', d => { dialogs.push(d.message()); d.accept().catch(() => { }); });
    await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
    await p.goto(bases[ver] + 'live/Admin/admin' + (theme === 'dark' ? '&dark' : '')); await p.waitForTimeout(900);
    await p.waitForFunction(() => !document.querySelector('.mod-loading'), null, { timeout: 15000 }).catch(() => { });
    await p.locator('button.btn.sm').filter({ hasText: /تطبيقات التوصيل|Delivery apps|Delivery/ }).first().click(); await p.waitForTimeout(700);
    if (state === 'cancel') { p.removeAllListeners('dialog'); p.on('dialog', d => { dialogs.push('CANCEL: ' + d.message()); d.dismiss().catch(() => { }); }); await p.locator('button').filter({ hasText: /تثبيت أكواد الذمم|Lock receivable codes/ }).first().click(); await p.waitForTimeout(600); }
    if (state === 'frozen') { await p.locator('button').filter({ hasText: /تثبيت أكواد الذمم|Fix|Lock/ }).first().click(); await p.waitForTimeout(600); }
    const info = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      codes: (document.body.textContent.match(/13[0-7]\d/g) || []).slice(0, 12),
      frozenNote: !!document.body.textContent.match(/أكواد الذمم ثابتة|Receivable codes are locked/), btn: !!document.body.textContent.match(/تثبيت أكواد الذمم|Lock receivable codes/),
      accs: (window.curOrg.deliveryApps || []).map(a => a.acc || '').join(',') }));
    await p.screenshot({ path: path.join(OUT, tag + '.png'), fullPage: true });
    report.push({ tag, errs, dialogs, hScroll: info.sw > info.cw, ...info }); await ctx.close();
  }
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(report.map(r => `${r.tag}: errs=${r.errs.length} dialogs=${r.dialogs.length} hScroll=${r.hScroll} btn=${r.btn} frozenNote=${r.frozenNote} codes=[${r.codes.join(' ')}] accs=${r.accs}`).join('\n')); process.exit(0);
