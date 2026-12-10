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
for (const [tag, motion, reduced] of [['off', false, false], ['on', true, false], ['reduced', true, true]]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'ar-SA', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
  await p.goto(base + 'hub/analytics/exec'); await p.waitForSelector('.exec-dash .kpi', { timeout: 8000 });
  if (motion) await p.evaluate(() => document.body.classList.add('mz-motion'));
  // أعد بناء اللوحة لرؤية حركة الدخول: غادر ثم عد
  await p.evaluate(() => { const g = document.querySelector('.exec-dash'); const c = g.cloneNode(true); g.parentNode.replaceChild(c, g); });
  const anims = await p.evaluate(() => document.getAnimations().filter(a => a.animationName && /^mo(Up|Grow)$/.test(a.animationName)).length);
  const props = await p.evaluate(() => [...new Set(document.getAnimations().flatMap(a => (a.effect.getKeyframes ? a.effect.getKeyframes() : []).flatMap(k => Object.keys(k).filter(x => !['offset','easing','composite','computedOffset'].includes(x)))))]);
  await p.waitForTimeout(90); await p.screenshot({ path: path.join(OUT, `exec-${tag}-90ms.png`) });
  await p.waitForTimeout(1000); await p.screenshot({ path: path.join(OUT, `exec-${tag}-end.png`) });
  const hov = await p.evaluate(() => { const k = document.querySelector('.exec-dash .kpi'); return getComputedStyle(k).transform; });
  await p.hover('.exec-dash .kpi'); await p.waitForTimeout(300);
  const hov2 = await p.evaluate(() => getComputedStyle(document.querySelector('.exec-dash .kpi')).transform);
  const bars = await p.evaluate(() => document.querySelectorAll('.exec-dash .mo-grow').length);
  report.push({ tag, anims, props, hov, hov2, bars, errs, hScroll: await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth) });
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(JSON.stringify(report)); process.exit(0);
