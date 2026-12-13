// لقطات حقيقية لمكوّنات الهوية الجديدة. التشغيل: node capture-harness.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/acct-pick-223-harness'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'PROJECT_AUDIT/V56/design/acct-pick-223/harness.html') } } });
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : [path.join(d, e.name)]);
const html = find(tmp).find(f => f.endsWith('harness.html')); const base = tmp, rel = '/' + path.relative(tmp, html);
const sv = http.createServer((q, r) => { const f = path.join(base, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '')); fs.readFile(fs.existsSync(f) && fs.statSync(f).isFile() ? f : html, (e, d) => { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
await new Promise(ok => sv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch(); const errs = [];
for (const [nm, w] of [['d', 1000], ['m', 390]]) {
  const p = await b.newPage({ viewport: { width: w, height: 760 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:' + sv.address().port + rel); await p.waitForTimeout(1500);
  console.log(nm, 'oldSelect', await p.locator('select[data-old]').count(), 'pickers', await p.locator('[data-acctpick]').count());
  const q = p.locator('[data-acctpick-q]').first();
  await q.click(); await q.fill('كهر'); await p.waitForTimeout(200);
  console.log(nm, 'كهر =>', JSON.stringify(await p.locator('[data-acctpick-opt]').evaluateAll(els => els.map(e => e.getAttribute('data-acctpick-opt')))));
  await q.fill('01'); await p.waitForTimeout(200);
  console.log(nm, '01 =>', JSON.stringify(await p.locator('[data-acctpick-opt]').evaluateAll(els => els.map(e => e.getAttribute('data-acctpick-opt')))));
  await q.fill('آجلة'); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, 'search-' + nm + '-ar.png') });
  await q.press('ArrowDown'); await q.press('ArrowDown'); await q.press('Enter'); await p.waitForTimeout(200);
  console.log(nm, 'picked', await p.locator('[data-val]').innerText(), 'shown', await q.inputValue());
  await p.screenshot({ path: path.join(OUT, 'picked-' + nm + '-ar.png') }); await p.close();
}
console.log('errs', JSON.stringify(errs)); await b.close(); sv.close(); process.exit(0);
