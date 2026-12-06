/** v56.107 (ت4) — جولة سداد الموردين: معطّلة افتراضيًا، الاقتراح بالمستحق، خصم المعلّق، سندات تتبع قاعدة سند الصرف اليدوي (v56.111: مالك ⇒ مباشرة، غيره ⇒ معلّق)، واستثناء غير المقيم. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const me = { id: 'u1', name: 'المحاسب', role: 'accountant' };
const org = (x = {}) => ({ company: { name: 'ت' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  suppliers: [{ id: 's1', name: 'أ' }, { id: 's2', name: 'ب' }, { id: 's3', name: 'ج', nonResident: true }], ...x });
const inv = [
  { id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 1150, taxable: true, date: '2026-03-01', dueDate: '2026-03-10', paidAmount: 150, pm: 'bank', payments: [{ id: 'p1', amount: 150, date: '2026-03-02', fund: '1201', pm: 'bank' }] },
  { id: 'i2', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-2', amount: 460, vatAmt: 60, taxable: true, date: '2026-03-05', dueDate: '2026-05-01', paidAmount: 0 },
  { id: 'i3', supplierId: 's2', supplierName: 'ب', invoiceNo: 'B-1', amount: 690, taxable: true, date: '2026-03-03', dueDate: '2026-03-05', paidAmount: 0 },
  { id: 'i4', supplierId: 's3', supplierName: 'ج', invoiceNo: 'C-1', amount: 575, taxable: true, date: '2026-03-04', dueDate: '2026-03-05', paidAmount: 0 }];
const O = (x = {}) => ({ date: '2026-03-31', pm: 'bank_transfer', fund: '1201', note: 'مارس', runId: 'pr-1', at: '2026-03-31T09:00:00Z', ...x });
const picksOf = (P) => P.rows.map(r => ({ key: r.key, name: r.name, docs: r.docs }));

test('معطّلة افتراضيًا', () => { assert.equal(E.payRunOn({}), false); assert.equal(E.payRunOn(null), false); assert.equal(E.payRunOn({ payRun: { on: true } }), true); });

test('الاقتراح: المستحق بتاريخ الاستحقاق فقط، بعد المسدَّد؛ وغير المقيم يُستثنى عند تفعيل الاستقطاع', () => {
  const o = org({ wht: { on: true } }); const P = E.payRunPropose(o, { invoices: inv }, '2026-03-31');
  assert.deepEqual(P.rows.map(r => [r.name, r.total]), [['أ', 1000], ['ب', 690]], 'أ: المتبقي 1000 (i2 مستحقة لاحقًا)');
  assert.equal(P.total, 1690); assert.equal(P.skipped.length, 1); assert.match(P.skipped[0].why, /غير مقيم/); assert.equal(P.skipped[0].name, 'ج');
  assert.equal(E.payRunPropose(org(), { invoices: inv }, '2026-03-31').rows.length, 3, 'بلا استقطاع: ج عادي');
  assert.equal(E.payRunPropose(o, { invoices: inv }, '2026-02-28').rows.length, 0, 'قبل أي استحقاق');
  assert.equal(E.payRunPropose(o, { invoices: inv }, '2026-05-01').total, 2150, 'مع i2: 1000+460+690');
});

test('ما بانتظار الاعتماد يُخصم من الاقتراح (لا اقتراح مزدوج)', () => {
  const ops = { invoices: inv, cashVouchers: [{ id: 'v0', kind: 'pv', status: 'pending', party: { t: 'sup', key: 'sup:s1' }, alloc: [{ id: 'i1', no: 'A-1', amount: 400 }] }] };
  const P = E.payRunPropose(org(), ops, '2026-03-31'); assert.equal(P.rows.find(r => r.name === 'أ').total, 600);
});

const OWN = { id: 'o1', name: 'المالك', role: 'system_admin' }, APPR = { cvAppr: { ranges: [{ from: '2026-01-01' }] } };
test('الإنشاء (v56.111): حيث يلزم اعتماد السند — المالك يُرحَّل سنده مباشرة (selfPosted) وغيره بانتظار الاعتماد بلا أثر؛ بتوزيع على الفواتير', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(APPR); const P = E.payRunPropose(o, ops, '2026-03-31');
  const RA = E.payRunMake(o, ops, me, picksOf(P), O()); assert.deepEqual(RA.errs, []); assert.equal(RA.vouchers.length, 3);
  const v = RA.vouchers.find(x => x.party.name === 'أ');
  assert.equal(v.status, 'pending'); assert.equal(v.kind, 'pv'); assert.equal(v.amount, 1000); assert.equal(v.fund, '1201'); assert.equal(v.pm, 'bank_transfer'); assert.equal(v.payRun, 'pr-1'); assert.deepEqual(v.alloc, [{ id: 'i1', no: 'A-1', amount: 1000 }]);
  assert.equal(v.approvedBy, undefined); assert.equal(v.selfPosted, undefined);
  assert.equal(E.payRunMake(o, ops, me, picksOf(P), O({ pm: 'cash' })).vouchers[0].fund, '1101');
  let d = ops; RA.vouchers.forEach(x => { d = E.applyCashVoucher(d, { ...x, no: E.cvNextNo(d, 'pv') }, me); });
  assert.equal(d.cashVouchers.length, 3); assert.deepEqual(d.invoices, ops.invoices, 'المعلَّق: الفواتير كما هي');
  assert.equal(JSON.stringify(E.buildAccounting(o, d).entries), JSON.stringify(E.buildAccounting(o, ops).entries), 'المعلَّق: لا قيد ولا أثر');
  assert.equal(E.payRunPropose(o, d, '2026-03-31').rows.length, 0, 'لا اقتراح مزدوج بعد إنشاء السندات');
  const RO = E.payRunMake(o, ops, OWN, picksOf(P), O()); assert.equal(RO.vouchers.length, 3);
  RO.vouchers.forEach(x => { assert.equal(x.status, 'posted'); assert.equal(x.approvedBy, 'المالك'); assert.equal(x.approvedAt, '2026-03-31T09:00:00Z'); assert.equal(x.selfPosted, true); });
});

test('الترحيل المباشر (v56.111): أثره الفعلي — الفواتير تُسدَّد بالتوزيع، وقيد الدفاتر يخرج من البنك، ولا اقتراح مزدوج بعدها', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(APPR); const P = E.payRunPropose(o, ops, '2026-03-31');
  const R = E.payRunMake(o, ops, OWN, picksOf(P), O()); let d = ops; R.vouchers.forEach(x => { d = E.applyCashVoucher(d, { ...x, no: E.cvNextNo(d, 'pv') }, OWN); });
  assert.notDeepEqual(d.invoices, ops.invoices, 'الفواتير تغيّرت (سُدِّدت)');
  const paid = (i) => i.payments.reduce((t, p) => t + p.amount, 0);
  assert.equal(paid(d.invoices.find(i => i.id === 'i1')), 1150, 'أ: 150 سابقة + 1000 = السداد الكامل لـA-1'); assert.equal(paid(d.invoices.find(i => i.id === 'i3')), 690); assert.equal(paid(d.invoices.find(i => i.id === 'i4')), 575);
  assert.ok(d.invoices.find(i => i.id === 'i1').payments.some(p => p.cv && p.amount === 1000 && p.fund === '1201'), 'الدفعة مربوطة برقم السند');
  const bank = (x) => E.buildAccounting(o, x).entries.reduce((t, e) => t + (e.lines || []).filter(l => l.code === '1201').reduce((a, l) => a + l.debit - l.credit, 0), 0);
  assert.equal(Math.round((bank(d) - bank(ops)) * 100) / 100, -2265, 'خرج 2265 من البنك (1000 + 690 + 575 لثلاثة موردين)'); assert.equal(E.payRunPropose(o, d, '2026-03-31').rows.length, 0);
});

test('حيث لا يلزم اعتماد (بلا cvAppr): تُرحَّل كالسند اليدوي لأي مستخدم، بلا حقول اعتماد', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(); const P = E.payRunPropose(o, ops, '2026-03-31');
  const R = E.payRunMake(o, ops, me, picksOf(P), O()); R.vouchers.forEach(x => { assert.equal(x.status, undefined); assert.equal(x.approvedBy, undefined); });
  let d = ops; R.vouchers.forEach(x => { d = E.applyCashVoucher(d, { ...x, no: E.cvNextNo(d, 'pv') }, me); });
  assert.equal(d.invoices.find(i => i.id === 'i1').payments.reduce((t, p) => t + p.amount, 0), 1150);
});

test('التزامن (مراجعة مستقلة): جولتان من النسخة نفسها — الثانية تُرفض بإعادة الفحص على أحدث نسخة فلا سداد زائد ولا خروج نقد مضاعف', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(APPR); const P = E.payRunPropose(o, ops, '2026-03-31');
  const R1 = E.payRunMake(o, ops, OWN, picksOf(P), O()), R2 = E.payRunMake(o, ops, OWN, picksOf(P), O({ runId: 'pr-2' }));   // الشاشتان قرأتا النسخة نفسها
  const run = (d, R) => { let x = d, made = 0; R.vouchers.forEach(v => { const lb = E.cvLegacyBlock(x, v) || E.payRunStale(x, v); if (lb) return; x = E.applyCashVoucher(x, { ...v, no: E.cvNextNo(x, 'pv') }, OWN); made++; }); return { x, made }; };
  const a = run(ops, R1); assert.equal(a.made, 3);
  const b = run(a.x, R2); assert.equal(b.made, 0, 'الجولة الثانية: كلها تُتخطّى'); assert.deepEqual(b.x.invoices, a.x.invoices);
  const paid = (i) => i.payments.reduce((t, p) => t + p.amount, 0);
  assert.equal(paid(b.x.invoices.find(i => i.id === 'i1')), 1150, 'لا سداد زائد');
  assert.equal(E.payRunStale(ops, R1.vouchers[0]), '', 'النسخة الأصلية سليمة');
  assert.match(E.payRunStale(a.x, R2.vouchers.find(v => v.party.name === 'أ')), /تغيّر متبقي|لم تعد قائمة/);
  // سداد يدوي جزئي بين الشاشتين: يُرفض ما يتجاوز المتبقي الجديد
  const manual = E.applyCashVoucher(ops, { id: 'mv1', kind: 'pv', date: '2026-03-20', amount: 600, fund: '1201', pm: 'bank_transfer', party: { t: 'sup', key: R1.vouchers.find(v => v.party.name === 'أ').party.key, name: 'أ' }, alloc: [{ id: 'i1', no: 'A-1', amount: 600 }], by: 'م', byId: 'u9', at: '2026-03-20T09:00:00Z', no: 'PV-X' }, OWN);
  assert.match(E.payRunStale(manual, R1.vouchers.find(v => v.party.name === 'أ')), /تغيّر متبقي/);
});

test('المالك: فترة مقفلة أو تاريخ قبل بداية الاعتماد يُرفضان قبل أي ترحيل مباشر', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(APPR); const P = E.payRunPropose(o, ops, '2026-03-31');
  assert.match(E.payRunMake({ ...o, periodLocks: { lockedThrough: '2026-03' } }, ops, OWN, picksOf(P), O()).errs[0], /مقفل|الإقفال|مغلق/);
  const o2 = org({ cvAppr: { ranges: [{ from: '2026-04-01' }] } });
  assert.match(E.payRunMake(o2, ops, OWN, picksOf(P), O()).errs[0], /يسبق بداية اعتماد/);
});

test('الرفض: مبلغ فوق المتبقي، فاتورة لغير المقيم المستثنى، فترة مقفلة، تاريخ سيئ، طريقة غير مسموحة', () => {
  const ops = { invoices: inv }; const o = org({ wht: { on: true } });
  const over = E.payRunMake(o, ops, me, [{ key: 'sup:s1', name: 'أ', docs: [{ id: 'i1', no: 'A-1', amt: 1000.5 }] }], O());
  assert.equal(over.vouchers.length, 0); assert.match(over.errs[0], /يتجاوز المتبقي/);
  const sk = E.payRunMake(o, ops, me, [{ key: 'sup:s3', name: 'ج', docs: [{ id: 'i4', no: 'C-1', amt: 575 }] }], O());
  assert.equal(sk.vouchers.length, 0, 'غير المقيم لا يُسدَّد بالجولة'); assert.match(sk.errs[0], /يتجاوز|لم تعد/);
  assert.match(E.payRunMake({ ...o, periodLocks: { lockedThrough: '2026-03' } }, ops, me, [], O()).errs[0], /مقفل|الإقفال|مغلق/);
  assert.match(E.payRunMake(o, ops, me, [], O({ date: '31/03/2026' })).errs[0], /غير صالح/);
  assert.match(E.payRunMake(o, ops, me, [], O({ pm: 'cheque' })).errs[0], /تحويل بنكي أو نقدًا/);
});

test('تجاوز أرقام سالبة/صفرية: لا سند لجهة بلا مبلغ موجب', () => {
  const R = E.payRunMake(org(), { invoices: inv }, me, [{ key: 'sup:s1', name: 'أ', docs: [{ id: 'i1', no: 'A-1', amt: 0 }, { id: 'i2', no: 'A-2', amt: -5 }] }], O());
  assert.equal(R.vouchers.length, 0); assert.deepEqual(R.errs, []);
});
