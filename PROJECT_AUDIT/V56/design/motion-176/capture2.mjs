// v56.176 — لقطات اللوحة التنفيذية (Playwright حقيقي، بيانات الـfixture الاصطناعية). التشغيل: node capture.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/motion-176-build'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
  build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const base = await new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(tmp, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });

const browser = await chromium.launch(); const report = [];
for (const [tag, hash, en, dark] of [['ar-budget', 'hub/analytics/exec', false, false], ['en-budget', 'hub/analytics/exec', true, false], ['restpro-budget', 'hub/analytics/exec&rp', false, false], ['ar-dark', 'hub/analytics/exec', false, true]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: en ? 'en-US' : 'ar-SA' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
  await p.addInitScript(([e, d]) => { try { localStorage.setItem('rms8:lang', e ? 'en' : 'ar'); if (d) localStorage.setItem('rms8:mode', 'dark'); } catch {} }, [en, dark]);
  await p.goto(base + hash); await p.waitForSelector('.exec-dash .kpi', { timeout: 10000 });
  await p.evaluate(() => { document.body.classList.add('mz-motion');
    const g = document.querySelector('.exec-dash'); const c = g.cloneNode(true); g.parentNode.replaceChild(c, g);
    // الموازنة غير مفعّلة في بيانات الاختبار: نحقن الشريطين بالصنف نفسه (mo-grow) داخل .exec-dash لقياس CSS الفعلي
    const host = document.createElement('div'); host.id = 'mo-probe'; host.style.cssText = 'padding:10px;background:var(--ink2);margin:10px 0';
    host.innerHTML = '<div class="mo-grow" style="height:9px;border-radius:5px;width:70%;background:var(--mint)"></div><div class="mo-grow" style="height:5px;border-radius:3px;width:45%;background:var(--frame-o);margin-top:2px"></div>';
    document.querySelector('.exec-dash').insertBefore(host, document.querySelector('.exec-dash').children[1]); });
  const bars = await p.evaluate(() => [...document.querySelectorAll('.exec-dash .mo-grow')].map(b => getComputedStyle(b).transformOrigin.split(' ')[0] + '|' + (document.getAnimations().filter(a => a.effect && a.effect.target === b).map(a => a.animationName).join(','))));
  const dir = await p.evaluate(() => getComputedStyle(document.querySelector('.exec-dash')).direction);
  await p.waitForTimeout(120); await p.screenshot({ path: path.join(OUT, `exec-${tag}-120ms.png`) });
  await p.waitForTimeout(900); await p.screenshot({ path: path.join(OUT, `exec-${tag}-end.png`) });
  await p.hover('.exec-dash .kpi'); await p.waitForTimeout(350);
  const hov = await p.evaluate(() => getComputedStyle(document.querySelector('.exec-dash .kpi')).transform);
  const rpCls = await p.evaluate(() => !!document.querySelector('.thm-restpro'));
  report.push({ tag, dir, bars, hov, restpro: rpCls, errs, hScroll: await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth) });
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture2-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(JSON.stringify(report)); process.exit(0);
