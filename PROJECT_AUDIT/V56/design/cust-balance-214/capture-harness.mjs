// لقطات حقيقية لمكوّنات الهوية الجديدة. التشغيل: node capture-harness.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/cust-214-harness'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'PROJECT_AUDIT/V56/design/cust-balance-214/harness.html') } } });
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : [path.join(d, e.name)]);
const html = find(tmp).find(f => f.endsWith('harness.html')); const base = tmp, rel = '/' + path.relative(tmp, html);
const sv = http.createServer((q, r) => { const f = path.join(base, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '')); fs.readFile(fs.existsSync(f) && fs.statSync(f).isFile() ? f : html, (e, d) => { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
await new Promise(ok => sv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch(); const errs = [];
for (const [name, w, t, l] of [['d-ar-light',1000,'light','ar'],['d-ar-dark',1000,'dark','ar'],['m-ar-light',390,'light','ar'],['m-en-light',390,'light','en']]) { const reduced='no-preference';
  const p = await b.newPage({ viewport: { width: w, height: 900 }, reducedMotion: reduced }); p.on('pageerror', e => errs.push(e.message)); 
  await p.goto('http://127.0.0.1:' + sv.address().port + rel + '?t=' + t + '&l=' + l + '&w=' + w); await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true }); console.log(name);
  await p.close();
}
console.log('errs', JSON.stringify(errs)); await b.close(); sv.close(); process.exit(0);
