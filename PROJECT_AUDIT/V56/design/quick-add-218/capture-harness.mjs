// لقطات حقيقية لمكوّنات الهوية الجديدة. التشغيل: node capture-harness.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/quick-add-218-harness'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'PROJECT_AUDIT/V56/design/quick-add-218/harness.html') } } });
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : [path.join(d, e.name)]);
const html = find(tmp).find(f => f.endsWith('harness.html')); const base = tmp, rel = '/' + path.relative(tmp, html);
const sv = http.createServer((q, r) => { const f = path.join(base, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '')); fs.readFile(fs.existsSync(f) && fs.statSync(f).isFile() ? f : html, (e, d) => { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
await new Promise(ok => sv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch(); const errs = [];
{
  const p = await b.newPage({ viewport: { width: 420, height: 800 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:' + sv.address().port + rel); await p.waitForTimeout(1500);
  console.log('btn', await p.locator('[data-quickadd]').count());
  await p.locator('[data-quickadd]').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, 'modal-m-ar.png') }); 
  await p.screenshot({ path: path.join(OUT, 'card-top-m-ar.png') }); await p.getByPlaceholder('3XXXXXXXXXXXX03').fill('300000000000003'); await p.locator('.modal input.inp').first().fill('مورد جديد تجريبي'); await p.getByText('السجل التجاري').locator('xpath=..').locator('input').fill('1010123456'); await p.screenshot({ path: path.join(OUT, 'card-filled-m-ar.png'), fullPage: true }); await p.getByText('حفظ الشريك').click(); await p.waitForTimeout(800);
  console.log('rec', await p.locator('[data-rec]').innerText()); console.log('sel', await p.locator('[data-sel]').innerText(), 'n', await p.locator('[data-n]').innerText(), 'log', JSON.stringify(await p.evaluate(() => window.__log)));
  await p.screenshot({ path: path.join(OUT, 'after-save-m-ar.png') }); await p.close();
}
console.log('errs', JSON.stringify(errs)); await b.close(); sv.close(); process.exit(0);
