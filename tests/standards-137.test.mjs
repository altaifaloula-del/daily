/** v56.137 — الزكاة وفق لائحة 1445هـ بأمثلة أدلة هيئة الزكاة والضريبة والجمارك، ومطابقة التزامات التمويل (القسم 7). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { zakat1445, zakatRate, zakatDays, zakatLiabilities } from '../zakat-core.js';
const r4 = (n) => Math.round(n * 1e4) / 1e4;
test('الدليل العام، مثالا 19 و20: نسبة 365 يومًا 2.5777% و426 يومًا 3.0085%، والهجرية 2.5%', () => {
  assert.equal(r4(zakatRate(365)), 2.5777); assert.equal(r4(zakatRate(426)), 3.0085); assert.equal(zakatRate(354), 2.5); assert.equal(zakatDays('2026-01-01', '2026-12-31'), 365);
});
test('الدليل العام، أمثلة 7 و16 و17 و18', () => {
  assert.equal(zakat1445({ equity: 200000, book: 0, adj: 10000, added: 30000, dedNca: 30000, und: 1e6 }).base, 210000);
  const x = zakat1445({ equity: 20000, book: 19000, adj: 20000, added: 30000, dedNca: 40000, und: 15000 }); assert.deepEqual([x.raw, x.max, x.min, x.base, x.why], [11000, 21000, 16000, 16000, 'min']);
  const l = zakat1445({ equity: 30000, book: -20000, adj: -18000, added: 20000, dedNca: 55000, und: 15000 }); assert.deepEqual([l.raw, l.base, l.zakat], [-3000, 0, 0]);
  const y = zakat1445({ equity: 30000, book: 0, adj: 4000, added: 30000, dedNca: 45000, und: 15000 }); assert.deepEqual([y.raw, y.max, y.base], [19000, 34000, 19000]);
});
test('دليل مفاهيم الوعاء، مثال 5: الالتزامات 80,000 تُضاف بحد المحسوم 60,000 ⇒ وعاء 220,000', () => {
  const L = zakatLiabilities({ ncl: 80000, nca: 60000, dedNca: 60000, ca: 300000 }); assert.equal(L.added, 60000);
  assert.equal(zakat1445({ equity: 200000, book: 0, adj: 20000, ncl: 80000, nca: 60000, dedNca: 60000, ca: 300000 }).base, 220000);
});
test('التنسيب: أصل غير متداول غير محسوم يستبعد نسبته من الالتزامات، وبحد قيمته', () => {
  assert.equal(zakatLiabilities({ ncl: 100, nca: 200, dedNca: 150 }).exNcl, 25);
  assert.equal(zakatLiabilities({ ncl: 1000, nca: 200, dedNca: 150 }).exNcl, 50);
  assert.equal(zakatLiabilities({ cl: 100, ca: 400, dedCa: 40 }).addCl, 10);
});
test('الوعاء لا ينقص عن ناتجه بالحد الأدنى، وحصة الملكية تُطبَّق', () => {
  assert.equal(zakat1445({ equity: 100, book: 200, adj: 200, dedNca: 10, nca: 10, ca: 20, days: 354 }).base, 90);
  assert.equal(zakat1445({ equity: 1000, book: 0, adj: 0, ca: 1000, days: 354, share: 60 }).zakat, 15);
});
let E; before(async () => { E = await buildEngine(); });
test('القسم 7: افتتاحي + متحصلات − سداد + غير نقدي = ختامي = رصيد الأستاذ', () => {
  const j = (id, date, l) => ({ id, date, title: 'ق', status: 'posted', lines: l.map(([code, debit, credit]) => ({ code, debit, credit })) });
  const org = { branches: [], company: {}, customAccounts: [{ code: '2501', name: 'قرض', kind: 'liab' }, { code: '5610', name: 'فوائد', kind: 'exp' }], coaV2: { on: true, meta: { 2501: { sub: 'loanL' }, 5610: { sub: 'fin' } } } };
  const A = E.buildAccounting(org, { journalManual: [j('a', '2025-12-01', [['1201', 1000, 0], ['2501', 0, 1000]]), j('b', '2026-02-01', [['1201', 500, 0], ['2501', 0, 500]]), j('c', '2026-03-01', [['2501', 200, 0], ['5610', 30, 0], ['1201', 0, 230]]), j('d', '2026-04-01', [['1701', 400, 0], ['2501', 0, 400]]), j('e', '2027-01-01', [['2501', 50, 0], ['1201', 0, 50]])] });
  const F = E.finLiabRecon(A, '2026-01-01', '2026-12-31'); assert.deepEqual(F.total, { open: 1000, inn: 500, out: -200, non: 400, close: 1700 });
  assert.equal(E.finLiabRecon(A, '', '').total.close, A.accounts.find(a => a.code === '2501').balance);
});
