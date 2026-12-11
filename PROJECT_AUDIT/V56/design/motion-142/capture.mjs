// v56.124 — لقطات ترتيب «صيانة النظام» (Playwright حقيقي، بيانات الـfixture الاصطناعية). التشغيل: node capture.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/motion-142-build'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', define: { 'import.meta.env.VITE_ZATCA_ENDPOINT': JSON.stringify('http://zatca.test') },
  build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const base = await new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(tmp, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });

const browser = await chromium.launch(); const report = [];
const ROUTES = [['accounting', 'live/Accounting/admin'], ['admin', 'live/Admin/admin']];
const metrics = async (p) => p.evaluate(() => new Promise(res => { let lcp = 0, cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => res({ lcp: Math.round(lcp), cls: +cls.toFixed(4) }), 1500); }));
for (const [name, route] of ROUTES) for (const motion of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'ar-SA', recordVideo: motion ? { dir: path.join(OUT, '..', 'video'), size: { width: 1280, height: 800 } } : undefined });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
  await p.goto(base + route); await p.waitForTimeout(600);
  if (motion) await p.evaluate(() => document.body.classList.add('mz-motion'));
  const m = await metrics(p);
  const inp = await p.evaluate(() => new Promise(res => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && !x.disabled); if (!b) return res(-1); const t0 = performance.now(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); requestAnimationFrame(() => requestAnimationFrame(() => res(Math.round(performance.now() - t0)))); }));
  if (motion) { const btns = p.locator('button:visible'); const n = Math.min(await btns.count(), 6);
    for (let i = 0; i < n; i++) { await btns.nth(i).hover().catch(() => {}); await p.waitForTimeout(220); } await p.mouse.move(10, 10); await p.waitForTimeout(300); }
  await p.screenshot({ path: path.join(OUT, `${name}-${motion ? 'on' : 'off'}.png`) });
  report.push({ name, motion, ...m, inp, errs, hScroll: await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth) }); await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 1)); await browser.close();
console.log(report.map(r => `${r.name} motion=${r.motion}: LCP=${r.lcp}ms CLS=${r.cls} click→frame=${r.inp}ms errs=${r.errs.length} hScroll=${r.hScroll}`).join('\n')); process.exit(0);
