// v56.205 — سند القيد وعروض الأسعار للعملاء
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { company: { name: 'مطعم تجريبي', taxNumber: '300000000000003' }, branches: [{ id: 'b1', name: 'فرع الروضة' }] };

test('المفتاح معطّل افتراضيًا', () => { assert.equal(E.dpOn({}), false); assert.equal(E.dpOn({ docPlus: { on: true } }), true); });

test('سند القيد: الحسابات بأسمائها والفرع والإجماليات والتوازن والمعدّ والمعتمد، ونصوص مهرّبة', () => {
  const A = { accounts: [{ code: '5201', name: 'الرواتب' }, { code: '1201', name: 'البنك' }] };
  const e = { id: 'man:j1', no: 'JV-2026-0007', date: '2026-12-10', title: 'رواتب <نوفمبر>', src: 'قيد يدوي', manual: true, lines: [{ code: '5201', debit: 1000, credit: 0, branchId: 'b1' }, { code: '1201', debit: 0, credit: 1000 }] };
  const h = E.jvHtml(org, A, e, { by: 'المحاسب', approvedBy: 'المالك' });
  for (const t of ['JV-2026-0007', '2026-12-10', 'الرواتب', 'البنك', 'فرع الروضة', '1,000.00', '(متوازن)', 'المحاسب', 'المالك', 'رواتب &lt;نوفمبر&gt;']) assert.ok(h.includes(t), t);
  assert.match(E.jvHtml(org, A, { ...e, lines: [{ code: '5201', debit: 10, credit: 0 }] }), /غير متوازن/);
});

test('عرض السعر: الحساب والترقيم والتحقق والحالة', () => {
  const C = E.sqCalc([{ desc: 'وجبة', qty: '200', price: '30', vatRate: '15' }, { desc: '', qty: '1', price: '5', vatRate: '15' }]);
  assert.deepEqual([C.lines.length, C.net, C.vat, C.total], [1, 6000, 900, 6900]);
  assert.equal(E.sqNext([], '2026-12-12'), 'QT-2026-0001'); assert.equal(E.sqNext([{ no: 'QT-2026-0009' }, { no: 'QT-2025-0040' }], '2026-12-12'), 'QT-2026-0010');
  const q = { buyer: { name: 'شركة' }, date: '2026-12-12', validUntil: '2026-12-26', lines: [{ desc: 'وجبة', qty: 1, price: 10, vatRate: 15 }] };
  assert.equal(E.sqErr(q, '2026-12-12'), ''); assert.match(E.sqErr({ ...q, buyer: {} }, '2026-12-12'), /العميل/);
  assert.match(E.sqErr({ ...q, validUntil: '2026-12-01' }, '2026-12-12'), /الصلاحية/); assert.match(E.sqErr({ ...q, lines: [] }, '2026-12-12'), /بند/);
  assert.equal(E.sqStatus({ status: 'sent', validUntil: '2026-12-01' }, '2026-12-12'), 'expired');
  assert.equal(E.sqStatus({ status: 'accepted', validUntil: '2026-12-01' }, '2026-12-12'), 'accepted');
  assert.equal(E.sqStatus({ status: 'accepted', convertedTo: 'si1' }, '2026-12-12'), 'converted');
});

test('مطبوع عرض السعر: ليس فاتورة ضريبية، وبالقالب ثنائي اللغة شريط Quotation', () => {
  const q = { no: 'QT-2026-0001', date: '2026-12-12', validUntil: '2026-12-26', buyer: { name: 'شركة <س>' }, event: 'حفل', lines: E.sqCalc([{ desc: 'وجبة', qty: 2, price: 50, vatRate: 15 }]).lines, net: 100, vat: 15, total: 115 };
  const h = E.sqHtml(org, q); assert.match(h, /ليس فاتورة ضريبية/); assert.match(h, /شركة &lt;س&gt;/); assert.match(h, /115\.00/);
  const s = E.rptShell({ ...org, branding: { invoiceTpl: 'pro' } }, 'عرض سعر', '', h, { proKind: 'quote', proNo: q.no }); assert.match(s, /Quotation/);
  const j = E.rptShell({ ...org, branding: { invoiceTpl: 'pro' } }, 'سند قيد', '', '<p>x</p>', { proKind: 'je', proNo: 'JV-1' }); assert.match(j, /Journal Voucher/);
});
