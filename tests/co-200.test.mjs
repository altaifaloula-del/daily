// v56.200 — تعدد المنشآت (CO-01..04): بائع الإيصال من منشأة الفرع، لقطة البائع في الفاتورة، منع الحذف، تحذير الرقم الضريبي، والمنشآت من الدفاتر
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org0 = { company: { name: 'شركة أ', taxNumber: '300000000000003', address: 'جدة' }, entities: [{ id: 'eB', name: 'شركة ب', taxNumber: '311111111111113', commercialReg: '4030', address: 'مكة' }],
  branches: [{ id: 'b1', name: 'ف1' }, { id: 'b2', name: 'ف2', entityId: 'eB' }] };
const on = { ...org0, coEnt: { on: true } };
const inv = (o) => ({ id: 'i1', kind: 'invoice', type: 'simplified', entityId: 'eB', branchId: 'b2', date: '2026-05-01', time: '10:00', customerKey: '', buyer: {}, lines: [{ desc: 'وجبة', qty: 1, price: 100, vatRate: 15, net: 100, vat: 15 }], net: 100, vat: 15, total: 115, terms: 'cash', fund: '1101', ...o });

test('المفتاح معطّل افتراضيًا، وبلا مفتاح لا لقطة ولا تغيير في الإيصال', () => {
  assert.equal(E.coOn(org0), false);
  assert.equal(E.siStamp([], inv(), org0).seller, undefined);
  assert.equal(E.coBranchSeller(org0, org0.branches[1]).taxNumber, '300000000000003');
});

test('CO-01: إيصال فرع المنشأة ب يحمل اسمها ورقمها، وفرع الرئيسية كما كان', () => {
  assert.equal(E.coBranchSeller(on, on.branches[1]).taxNumber, '311111111111113');
  assert.equal(E.coBranchSeller(on, on.branches[0]).taxNumber, '300000000000003');
  const h = E.posReceiptHtml(on, { no: 'P1', at: '2026-05-01T10:00:00', total: 115, vat: 15, lines: [], payments: [] }, on.branches[1]);
  assert.match(h, /311111111111113/); assert.match(h, /شركة ب/); assert.doesNotMatch(h, /300000000000003/);
});

test('CO-02: لقطة البائع عند الإصدار تبقى بعد تعديل المنشأة أو حذفها، والإشعار يرث بائع الأصل، والبصمة سليمة', () => {
  const a = E.siStamp([], inv(), on); assert.deepEqual(a.seller, { entityId: 'eB', name: 'شركة ب', vat: '311111111111113', cr: '4030', addr: 'مكة' });
  const changed = { ...on, entities: [] };
  const h = E.salesInvoiceHtml(changed, a); assert.match(h, /311111111111113/); assert.match(h, /شركة ب/);
  const cn = E.siStamp([a], inv({ id: 'c1', kind: 'credit', refId: 'i1', entityId: 'eB' }), { ...on, entities: [{ ...on.entities[0], name: 'اسم جديد', taxNumber: '399999999999993' }] });
  assert.equal(cn.seller.vat, '311111111111113', 'الإشعار ببائع الفاتورة الأصلية');
  assert.equal(E.siVerify([a, cn]).ok, true);
  assert.equal(E.siVerify([{ ...a, seller: { ...a.seller, vat: '1' } }, cn]).ok, false, 'تغيير البائع يكسر البصمة');
  const old = E.siStamp([], inv(), org0); assert.match(E.salesInvoiceHtml(on, old), /311111111111113/, 'الفاتورة القديمة بلا لقطة تقرأ المنشأة الحالية كما كان');
});

test('منع حذف منشأة لها فواتير أو فروع، وتحذير الرقم الضريبي المختلف', () => {
  assert.match(E.coDelBlock(on, { salesInvoices: [inv()] }, 'eB'), /فاتورة/);
  assert.match(E.coDelBlock(on, {}, 'eB'), /فرع/);
  assert.equal(E.coDelBlock({ ...on, branches: [] }, {}, 'eB'), '');
  assert.equal(E.coDelBlock(org0, { salesInvoices: [inv()] }, 'eB'), '', 'بلا مفتاح كما كان');
  assert.deepEqual(E.coVatWarn(on), ['شركة ب']); assert.deepEqual(E.coVatWarn({ ...on, entities: [{ id: 'x', name: 'س', taxNumber: '300000000000003' }] }), []);
});

test('CO-04: ربحية المنشآت من الدفاتر = مجموع فروعها، والمركز للرئيسية، والمجموع = قائمة الدخل', () => {
  const A = { accounts: [{ code: '4101', kind: 'rev' }, { code: '5101', kind: 'exp' }, { code: '1201', kind: 'asset' }], entries: [
    { id: 's1', date: '2026-05-02', branchId: 'b1', lines: [{ code: '1201', debit: 60, credit: 0 }, { code: '4101', debit: 0, credit: 60 }] },
    { id: 's2', date: '2026-05-02', branchId: 'b2', lines: [{ code: '1201', debit: 40, credit: 0 }, { code: '4101', debit: 0, credit: 40 }] },
    { id: 'h', date: '2026-05-03', lines: [{ code: '5101', debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] }] };
  const R = E.coEntityPL(on, A, '2026-05-01', '2026-05-31');
  assert.deepEqual([R.by.primary.rev, R.by.primary.exp, R.by.primary.net], [60, 6, 54]); assert.deepEqual([R.by.eB.rev, R.by.eB.exp, R.by.eB.net], [40, 4, 36]);
  assert.equal(R.by.primary.net + R.by.eB.net, R.tot.net);
});
