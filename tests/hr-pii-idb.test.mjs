/**
 * v56.239 (H2a، مدقق الأمن 3أ): في متصفح Chromium حقيقي — hrpDropIdb من storage.js نفسه يحذف قواعد Firestore الدائمة (firestore/*)
 * التي تبقى من جلسة انتهت دون خروج، ولا يمس لقطات المنصة (rms8-snaps). ويتخطى نفسه بلا Playwright مع ذكر السبب.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import http from 'node:http';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pw = null; try { pw = await import('playwright'); } catch { }

test('H2a-IDB حذف نسخة Firestore الدائمة قبل التهيئة دون المساس بلقطات المنصة', { skip: pw ? false : 'لم يُشغَّل: يتطلب Playwright' }, async () => {
  const r = await build({ entryPoints: [path.join(root, 'storage.js')], bundle: true, format: 'esm', write: false, platform: 'browser', logLevel: 'error',
    define: { 'import.meta.env': '{}' }, external: ['firebase/*'] });
  const code = r.outputFiles[0].text;
  const srv = http.createServer((q, s) => { if (q.url === '/s.js') { s.writeHead(200, { 'content-type': 'text/javascript' }); s.end(code); } else { s.writeHead(200, { 'content-type': 'text/html' }); s.end('<!doctype html><title>t</title>'); } });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const b = await pw.chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:' + srv.address().port + '/');
  const out = await p.evaluate(async () => {
    const mk = (n) => new Promise(res => { const q = indexedDB.open(n, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => { q.result.close(); res(); }; });
    await mk('firestore/[DEFAULT]/demo/main'); await mk('firestore/[DEFAULT]/demo2/main'); await mk('rms8-snaps');
    const m = await import('/s.js');
    await m.hrpDropIdb();
    return (await indexedDB.databases()).map(d => d.name).sort();
  });
  await b.close(); srv.close();
  assert.deepEqual(out, ['rms8-snaps']);
});
