// v56.165 — الأصول الثابتة الدفعة ج: الشراء الآجل من فاتورة المورد (FA-04) وضريبة بيع الأصل والتوريد المفترض (FA-05)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const inv = { id: 'iv1', supplierId: 's1', supplierName: 'مورد معدات', invoiceNo: 'S-77', date: '2026-01-08', amount: 69000, vatAmt: 9000, taxable: true, paidAmount: 0,
  expLines: [{ desc: 'فرن', accCode: '1701', net: 60000, vat: 9000 }] };
const ops = { invoices: [inv] };
const sum = (A, code, pfx) => Math.round(A.entries.filter(e => !pfx || String(e.id).startsWith(pfx)).reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('FA-04: أصل مرتبط بفاتورة المورد — لا قيد شراء مكرر، والإهلاك يعمل، و1701 يطابق السجل', () => {
  const org = { branches: [], company: {}, assets: [{ id: 'a1', name: 'فرن', cost: 60000, buyDate: '2026-01-08', lifeYears: 5, fund: 'inv', invId: 'iv1' }] };
  const A = E.buildAccounting(org, ops);
  assert.equal(A.entries.some(e => e.id === 'ast:a1'), false);
  assert.equal(sum(A, '1701'), 60000); assert.equal(sum(A, '1501'), 9000); assert.equal(sum(A, '2101'), -69000);
  assert.ok(sum(A, '1791') < 0, 'الإهلاك يعمل');
  const A2 = E.buildAccounting(org, { invoices: [] }); assert.equal(sum(A2, '1791'), 0, 'حذف الفاتورة يوقف الإهلاك فلا يبقى مجمّع بلا أصل');
});

test('FA-04: الاختيارات والفحص', () => {
  const org = { assets: [{ id: 'a0', cost: 50000, fund: 'inv', invId: 'iv1', buyDate: '2026-01-08' }] };
  const c = E.faInvChoices(org, ops); assert.equal(c.length, 1); assert.equal(c[0].left, 10000);
  assert.match(E.faInvErr(org, ops, { id: 'a1', fund: 'inv', invId: 'iv1', cost: 12000, buyDate: '2026-01-08' }), /تتجاوز المتبقي/);
  assert.equal(E.faInvErr(org, ops, { id: 'a1', fund: 'inv', invId: 'iv1', cost: 10000, buyDate: '2026-01-08' }), '');
  assert.match(E.faInvErr(org, ops, { id: 'a1', fund: 'inv', invId: 'nope', cost: 1, buyDate: '2026-01-08' }), /اختر فاتورة/);
  assert.equal(E.faInvNet({ amount: 1150, vatAmt: 150, accCode: '1701' }), 1000);
});

test('FA-05: بيع خاضع — مثال الأخصائي: تكلفة 48,000، مجمّع 16,000، بيع 23,000 صافٍ', () => {
  assert.deepEqual(E.faSaleVat({}, 23000, false, 'std'), { net: 23000, vat: 3450 });
  assert.deepEqual(E.faSaleVat({}, 26450, true, 'std'), { net: 23000, vat: 3450 });
  assert.deepEqual(E.faSaleVat({}, 23000, false, 'car'), { net: 23000, vat: 0 });
  const a = { id: 'v1', name: 'شاحنة', cost: 48000, buyDate: '2025-01-15', lifeYears: 4, fund: '1201', disposedDate: '2026-06-20', salePrice: 23000, saleVat: 3450, saleTax: 'std', saleFund: '1201', buyer: 'مؤسسة', buyerVat: '300000000000003', saleInvNo: 'F-9' };
  const A = E.buildAccounting({ branches: [], company: {}, assets: [a] }, {});
  const d = A.entries.find(e => e.id === 'disp:v1'); const by = (c) => d.lines.filter(l => l.code === c).reduce((t, l) => t + l.debit - l.credit, 0);
  assert.equal(by('1201'), 26450); assert.equal(by('2301'), -3450); assert.equal(by('1791'), 16000); assert.equal(by('5801'), 9000); assert.equal(by('1701'), -48000);
  assert.equal(d.reg.k, 's'); assert.equal(d.reg.doc, 'فاتورة ضريبية'); assert.equal(d.reg.net, 23000);
  const R = E.vatRegister({ branches: [], company: {}, assets: [a] }, {}, { from: '2026-06-01', to: '2026-06-30' });
  assert.equal(R.boxes[0].vat, 3450); assert.equal(R.checks.find(c => c.sev !== 'warn').sev, 'ok', 'السجل يطابق 2301');
});

test('FA-05: بيع قديم بلا حقل الضريبة لا يتغير، والتوريد المفترض قيد مستقل', () => {
  const old = { id: 'o1', name: 'كرسي', cost: 1200, buyDate: '2025-01-05', lifeYears: 2, fund: '1201', disposedDate: '2026-03-10', salePrice: 300, saleFund: '1201' };
  const d = E.buildAccounting({ branches: [], company: {}, assets: [old] }, {}).entries.find(e => e.id === 'disp:o1');
  assert.equal(d.lines.some(l => l.code === '2301'), false); assert.equal(d.reg, undefined);
  const g = { ...old, id: 'g1', salePrice: 0, saleTax: 'gift', deemedVat: 180 };
  const A = E.buildAccounting({ branches: [], company: {}, assets: [g] }, {}); const v = A.entries.find(e => e.id === 'disp:g1:vat');
  assert.deepEqual(v.lines.map(l => [l.code, l.debit, l.credit]), [['5801', 180, 0], ['2301', 0, 180]]); assert.equal(v.reg.doc, 'توريد مفترض');
});
