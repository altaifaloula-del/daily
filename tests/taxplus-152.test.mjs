/** v56.152 — الأدوات الضريبية الجاهزة: TX-04 التصنيف، TX-05 الاستيراد، TX-06 مطابقة فاتورة، TX-07 فحص الاستقطاع. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { vatCatBoxes, vatImportErr, vatImportRec, vatImpBox, fatooraMap, fatooraRows, fatooraRecon, whtCheck, taxPlusOn } from '../tax-plus.js';
let E; before(async () => { E = await buildEngine(); });
const org = { branches: [{ id: 'b1', name: 'ف' }], company: {}, taxCfg: { enabled: true, rate: 15 } };
test('TX-04: ما بلا ضريبة يتوزع على البنود بتصنيفه، وغير المصنف يُذكر، وخارج النطاق يُستبعد', () => {
  const rows = [{ id: 'a', k: 's', net: 100, vat: 0 }, { id: 'b', k: 's', net: 50, vat: 0 }, { id: 'c', k: 'p', net: 70, vat: 0 }, { id: 'd', k: 'p', net: 30, vat: 0 }, { id: 'e', k: 's', net: 999, vat: 150 }, { id: 'f', k: 'p', net: 20, vat: 0 }];
  const R = vatCatBoxes(rows, [{ id: 'a', cat: 'Z' }, { id: 'b', cat: 'X' }, { id: 'c', cat: 'E' }, { id: 'd', cat: 'O' }, { id: 'f', cat: 'X' }]);
  assert.deepEqual(R.B, { 3: 100, 4: 50, 5: 0, 10: 0, 11: 70 }); assert.deepEqual(R.out.map(r => r.id), ['d']); assert.deepEqual(R.un.map(r => r.id), ['f']); assert.equal(R.bad, 1);
});
test('TX-05: مستند الاستيراد يدخل البند 8 من سجل الضريبة ويبقى القيد متوازنًا', () => {
  assert.match(vatImportErr({ date: '2026-05-01', decl: '', base: 1000, vat: 150, acc: '1201' }), /البيان/); assert.match(vatImportErr({ date: '2026-05-01', decl: 'D1', base: 100, vat: 150, acc: '1201' }), /أقل/);
  const f = { date: '2026-05-01', decl: 'D-77', base: 10000, vat: 1500, acc: '1201', party: 'مورد خارجي' }; assert.equal(vatImportErr(f), '');
  const ops = { journalManual: [{ ...vatImportRec(f, { name: 'x', id: 'u' }, 'imp1', 't'), status: 'posted' }] };
  const R = E.vatRegister(org, ops, { from: '2026-05-01', to: '2026-05-31' }); assert.deepEqual(vatImpBox(R.purch), { n: 1, net: 10000, vat: 1500 });
  assert.equal(R.purch[0].doc, 'استيراد — ضريبة مدفوعة في الجمارك'); const A = E.buildAccounting(org, ops); const e = A.entries.find(x => x.id === 'man:imp1');
  assert.equal(e.lines.reduce((t, l) => t + l.debit - l.credit, 0), 0);
});
test('TX-06: ملف فاتورة: الأعمدة من الترويسة، والمطابقة بالرقم ثم باليوم', () => {
  const grid = [['تقرير'], ['رقم الفاتورة', 'تاريخ الإصدار', 'الإجمالي', 'ضريبة القيمة المضافة'], ['INV-1', '01/05/2026', '115.00', '15.00'], ['INV-2', '2026-05-02', '230', '30'], ['INV-9', '2026-05-03', '11.5', '1.5'], ['', '2026-05-04', '1150', '150']];
  const m = fatooraMap(grid); assert.deepEqual([m.no, m.date, m.total, m.vat, m.start], [0, 1, 2, 3, 2]);
  const F = fatooraRows(grid, m); assert.equal(F.length, 4); assert.equal(F[0].date, '2026-05-01');
  const reg = [{ no: 'INV-1', date: '2026-05-01', vat: 15 }, { no: 'INV-2', date: '2026-05-02', vat: 31 }, { no: 'INV-3', date: '2026-05-02', vat: 7 }, { no: '', date: '2026-05-04', vat: 150 }];
  const R = fatooraRecon(reg, F, '2026-05-01', '2026-05-31');
  assert.deepEqual(R.noDiff.map(x => [x.no, x.diff]), [['INV-2', 1]]); assert.deepEqual(R.onlyBooks.map(x => x.no), ['INV-3']); assert.deepEqual(R.onlyFile.map(x => x.no), ['INV-9']);
  assert.deepEqual(R.days, []); assert.equal(R.diff, 6.5); assert.equal(R.ok, false); assert.equal(fatooraMap([['x', 'y']]), null);
});
test('TX-07: فحص الاستقطاع: المجموع مع 2107، والنسبة لكل سند', () => {
  const W = { rows: [{ id: 'v1', no: 'PV-1', gross: 1000, rate: 5, wht: 50, net: 950, country: 'EG' }, { id: 'v2', no: 'PV-2', gross: 2000, rate: 15, wht: 200, net: 1800, country: '' }], tot: { gross: 3000, wht: 250, net: 2750 } };
  const ent = [{ date: '2026-05-10', lines: [{ code: '2107', debit: 0, credit: 50 }] }, { date: '2026-05-12', lines: [{ code: '2107', debit: 0, credit: 200 }] }];
  const C = whtCheck(W, ent, '2026-05'); assert.equal(C.led, 250); assert.ok(C.issues.some(i => /PV-2: الاستقطاع 200.00 لا يساوي 15%/.test(i.t))); assert.ok(C.issues.some(i => /PV-2: دولة/.test(i.t))); assert.equal(C.ok, false);
  const ok = whtCheck({ rows: [W.rows[0]], tot: { wht: 50 } }, [ent[0]], '2026-05'); assert.equal(ok.ok, true); assert.equal(ok.issues.length, 0);
  assert.equal(taxPlusOn({}), false); assert.equal(taxPlusOn({ taxPlus: { on: true } }), true);
});
