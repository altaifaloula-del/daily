// v56.182 — الأطراف ذات العلاقة الدفعة أ (RP-01، RP-02؛ القسم 33): إيضاح رقمي من دفتر الشركاء ومكافآت كبار الإدارة من الاستحقاقات
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const base = { branches: [{ id: 'b1', name: 'ف1' }], company: {}, suppliers: [{ id: 's1', name: 'مورد الأقارب' }, { id: 's2', name: 'مورد عادي' }],
  employees: [{ id: 'e1', name: 'المدير العام', branchId: 'b1' }, { id: 'e2', name: 'طاهٍ', branchId: 'b1' }] };
const ops = {
  invoices: [
    { id: 'i0', supplierId: 's1', supplier: 'مورد الأقارب', date: '2025-12-20', total: 500, amount: 500, invNo: 'X0', branchId: 'b1' },
    { id: 'i1', supplierId: 's1', supplier: 'مورد الأقارب', date: '2026-03-01', total: 1150, amount: 1150, invNo: 'X1', branchId: 'b1' },
    { id: 'i2', supplierId: 's2', supplier: 'مورد عادي', date: '2026-03-02', total: 9999, amount: 9999, invNo: 'Y1', branchId: 'b1' }],
  ledgerEntries: [
    { id: 'a1', partnerKey: 'emp:e1', date: '2026-03-28', month: '2026-03', kind: 'salary_accrual', credit: 20000, debit: 0 },
    { id: 'a2', partnerKey: 'emp:e1', date: '2026-04-28', month: '2026-04', kind: 'salary_accrual', credit: 20000, debit: 0, status: 'void' },
    { id: 'a3', partnerKey: 'emp:e2', date: '2026-03-28', month: '2026-03', kind: 'salary_accrual', credit: 6000, debit: 0 },
    { id: 'a4', partnerKey: 'emp:e1', date: '2025-12-28', month: '2025-12', kind: 'salary_accrual', credit: 18000, debit: 0 }] };
const org = { ...base, relParty: { on: true, parties: [{ key: 'sup:s1', relation: 'شركة يملكها أحد الشركاء' }], kmp: ['e1'] } };

test('معطّل افتراضيًا: لا إيضاح رقمي ولا تغيير في الحزمة', () => {
  assert.equal(E.rpOn(base), false);
  const A = E.buildAccounting(base, ops);
  assert.equal(E.notesPack(base, ops, A, '2026-01-01', '2026-12-31').notes.some(x => x.key === 'relnum'), false);
});

test('حركة الفترة والرصيد في آخرها للطرف المعلَّم وحده (33.9)', () => {
  const R = E.rpNote(org, ops, '2026-01-01', '2026-12-31');
  assert.equal(R.rows.length, 1);
  const r = R.rows[0]; assert.equal(r.label, 'مورد الأقارب'); assert.equal(r.rel, 'شركة يملكها أحد الشركاء');
  assert.equal(r.cr, 1150, 'فاتورة 2025 خارج الفترة'); assert.equal(r.dr, 0);
  assert.equal(r.bal, -1650, 'الرصيد آخر الفترة يشمل ما قبلها: دائن 1,650');
  assert.equal(r.missing, false);
});

test('مكافآت كبار الإدارة من الاستحقاقات غير الملغاة داخل الفترة فقط (33.7)', () => {
  const R = E.rpNote(org, ops, '2026-01-01', '2026-12-31');
  assert.equal(R.kmpN, 1); assert.equal(R.kmpComp, 20000, 'الملغى وما قبل الفترة وغير المعلَّم خارج المجموع');
});

test('الطرف الذي لم يعد في الدفتر يُنبَّه عليه، والإيضاح في الحزمة بالمفتاح', () => {
  const o2 = { ...org, relParty: { ...org.relParty, parties: [...org.relParty.parties, { key: 'sup:gone', name: 'محذوف', relation: 'قريب' }] } };
  const A = E.buildAccounting(o2, ops);
  const n = E.notesPack(o2, ops, A, '2026-01-01', '2026-12-31').notes.find(x => x.key === 'relnum');
  assert.ok(n); assert.equal(n.kind, 'rp'); assert.equal(n.ok, false); assert.match(n.warn, /لم يعد في دفتر الشركاء/);
  assert.equal(n.rp.rows[1].label, 'محذوف'); assert.equal(n.rp.rows[1].bal, 0);
  const n1 = E.notesPack(org, ops, E.buildAccounting(org, ops), '2026-01-01', '2026-12-31').notes.find(x => x.key === 'relnum');
  assert.equal(n1.ok, true);
});

test('بلا أطراف ولا كبار إدارة: لا إيضاح رقمي', () => {
  const o3 = { ...base, relParty: { on: true } };
  assert.equal(E.notesPack(o3, ops, E.buildAccounting(o3, ops), '2026-01-01', '2026-12-31').notes.some(x => x.key === 'relnum'), false);
});
