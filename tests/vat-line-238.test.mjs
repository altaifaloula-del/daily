/**
 * v56.238 — ضريبة القيمة المضافة لكل سطر في فواتير الموردين (قرارات المالك 2026-12-13):
 *   التقريب لكل فئة على مجموع الفاتورة، وضريبة المورد المطبوعة ضمن ريال، و«خارج النطاق» لا تظهر في الإقرار.
 *   ١) الحساب والتقريب والفرق المقبول والمرفوض.
 *   ٢) الإقرار: S في 7، Z في 10، E في 11، O خارج الإقرار، والقيد كما هو (1501 = الضريبة).
 *   ٣) بلا فئات: بنود الإقرار كما كانت حرفيًا.
 *   ٤) المفتاح مطفأ افتراضيًا، ويتطلب تفعيل الضريبة.
 *   ٥) ربط الواجهة.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org0 = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }], taxCfg: { enabled: true, rate: 15 }, suppliers: [{ id: 's1', name: 'مورد', vatNo: '300000000000003' }], ...x });

test('١) الحساب: تقريب واحد لكل فئة، والفرق ضمن ريال', () => {
  // ثلاثة بنود خاضعة 0.10 ⇒ على المجموع 0.30 × 15% = 0.045 ⇒ 0.05 (لكل سطر كانت 0.06)
  let r = E.vlCalc([{ net: 0.1 }, { net: 0.1 }, { net: 0.1 }], 0.15, '');
  assert.equal(r.vat, 0.05); assert.equal(r.adj, 0); assert.equal(r.err, '');
  r = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '150.40');
  assert.deepEqual(r.cats, { S: { net: 1000, vat: 150.4 }, Z: { net: 200 }, E: { net: 300 }, O: { net: 50 } });
  assert.equal(r.calc, 150); assert.equal(r.adj, 0.4); assert.equal(r.vat, 150.4);
  r = E.vlCalc([{ net: 1000 }], 0.15, '152');
  assert.match(r.err, /بأكثر من ريال/); assert.equal(r.vat, 150); assert.equal(r.adj, 0);
  r = E.vlCalc([{ net: 100, vc: 'Z' }], 0.15, '0.5'); assert.match(r.err, /لا بند خاضعًا/);
  assert.equal(E.vlCode('x'), 'S'); assert.equal(E.vlCode('O'), 'O');
});

test('٢) الإقرار والقيد بفئات السطر', () => {
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '');
  const inv = { id: 'i1', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-1', date: '2026-12-05', dueDate: '2026-12-05', amount: 1700, vatAmt: 150, taxable: true, paidAmount: 0,
    expLines: [{ desc: 'أ', accCode: '5301', net: 1000, vat: 150, vc: 'S' }, { desc: 'ب', accCode: '5301', net: 200, vat: 0, vc: 'Z' }, { desc: 'ج', accCode: '5301', net: 300, vat: 0, vc: 'E' }, { desc: 'د', accCode: '5301', net: 50, vat: 0, vc: 'O' }],
    vatCats: vl.cats };
  const A = E.buildAccounting(org0(), { invoices: [inv] });
  const e = A.entries.find(x => x.id === 'inv:i1');
  assert.equal(e.lines.find(l => l.code === '1501').debit, 150);
  assert.equal(e.lines.find(l => l.code === '2101').credit, 1700);
  const R = E.vatRegister(org0(), { invoices: [inv] }, { A });
  const b = Object.fromEntries(R.boxes.map(x => [x.n, x]));
  assert.equal(b['7'].net, 1000); assert.equal(b['7'].vat, 150);
  assert.equal(b['10'].net, 200); assert.equal(b['11'].net, 300);
  assert.equal(b['10–11'], undefined, 'لا بند غير مصنف');
  assert.equal(b['12'].net, 1500, 'الإجمالي يستبعد خارج النطاق'); assert.equal(b['12'].vat, 150); assert.match(b['12'].note, /خارج نطاق/);
  assert.ok(R.checks.some(c => c.sev === 'ok'), 'السجل مطابق للدفاتر');
});

test('٣) بلا فئات: بنود الإقرار كما كانت', () => {
  const inv = { id: 'i2', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-2', date: '2026-12-05', amount: 1150, vatAmt: 150, taxable: true, paidAmount: 0, expLines: [{ desc: 'أ', accCode: '5301', net: 1000, vat: 150 }] };
  const R = E.vatRegister(org0(), { invoices: [inv] });
  assert.deepEqual(R.boxes.map(x => x.n), ['1', '3–5', '6', '7', '10–11', '12', '13']);
  // مزيج قديم ومصنّف: القديم بلا ضريبة يبقى في «10–11 غير مصنفة»
  const old0 = { id: 'i3', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'O-1', date: '2026-12-06', amount: 80, vatAmt: 0, paidAmount: 0 };
  const vl = E.vlCalc([{ net: 100, vc: 'Z' }], 0.15, '');
  const nw = { id: 'i4', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'N-1', date: '2026-12-06', amount: 100, vatAmt: 0, paidAmount: 0, expLines: [{ desc: 'ص', accCode: '5301', net: 100, vat: 0, vc: 'Z' }], vatCats: vl.cats };
  const R2 = E.vatRegister(org0(), { invoices: [old0, nw] }); const b = Object.fromEntries(R2.boxes.map(x => [x.n, x]));
  assert.equal(b['10'].net, 100); assert.equal(b['10–11'].net, 80); assert.equal(b['12'].net, 180);
});

test('٤) المفتاح', () => {
  assert.equal(E.vlOn(org0()), false);
  assert.equal(E.vlOn(org0({ vatLineV: { on: true } })), true);
  assert.equal(E.vlOn(org0({ vatLineV: { on: true }, taxCfg: { enabled: false } })), false);
});

test('٥) ربط الواجهة', () => {
  const s = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(s, /const vlAct = \(f\) => !!f && vlOn\(org\) && !isFx\(f\.cur\) && !rcmSupOf\(org, f\.supplierId\);/);
  assert.equal((s.match(/if \(k\.vl && k\.vl\.err\) return say\(k\.vl\.err, 'no'\);/g) || []).length, 2);
  assert.equal((s.match(/vatCats: k\.vl\.cats/g) || []).length, 2);
  assert.match(s, /\.\.\.\(l\.vc \? \{ vc: l\.vc \} : \{\}\) \}; \}\), \.\.\.\(i\.vatAdj \? \{ vatPrinted: String\(i\.vatAmt\) \} : \{\}\)/, 'التعديل والنسخ يحملان الفئة وضريبة المورد');
  const st = fs.readFileSync(new URL('../mods/admin/AppSettings.jsx', import.meta.url), 'utf8'); assert.match(st, /b6\('vatLineV'/);
});
