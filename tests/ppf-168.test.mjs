// v56.168 — الإقفال الدفعة ب (CL-03): تصحيح خطأ جوهري في سنة سابقة على الأرباح المبقاة دون فتح المقفل
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const org = { branches: [], company: {}, priorFix: { on: true }, periodLocks: { lockedThrough: '2025-12' } };
// خطأ 2025: فاتورة مورد بـ 4,000 لم تُسجَّل (مصروف 2025 مُغفل) ⇒ دائن الموردين 2101، والفرق مدين الأرباح المبقاة
const doc = { id: 'p1', no: 'PPA-0001', year: '2025', date: '2026-01-01', material: true, reason: 'فاتورة صيانة ديسمبر 2025 لم تُسجَّل', lines: [{ code: '2101', debit: 0, credit: 4000 }], status: 'pending', by: prep.name, byId: prep.id };
const accounts = () => E.buildAccounting(org, {}).accounts;
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('الفحوص', () => {
  const A = accounts(), td = '2026-12-10';
  assert.equal(E.ppfCheck(org, {}, doc, A, td), '');
  assert.match(E.ppfCheck(org, {}, { ...doc, year: '2026' }, A, td), /لسنة سابقة فقط/);
  assert.match(E.ppfCheck(org, {}, { ...doc, year: '2024', date: '2025-12-31' }, A, td), /مقفل/);
  assert.match(E.ppfCheck(org, {}, { ...doc, material: false }, A, td), /الجوهري فقط/);
  assert.match(E.ppfCheck(org, {}, { ...doc, reason: '' }, A, td), /طبيعة الخطأ/);
  assert.match(E.ppfCheck(org, {}, { ...doc, lines: [{ code: '5701', debit: 4000 }] }, A, td), /لا حسابات إيراد أو مصروف/);
  assert.match(E.ppfCheck(org, {}, { ...doc, lines: [{ code: '3201', debit: 4000 }] }, A, td), /تُحتسب آليًا/);
  assert.match(E.ppfCheck(org, {}, { ...doc, lines: [{ code: '2101', credit: 100 }, { code: '1201', debit: 100 }] }, A, td), /إعادة تبويب/);
  assert.match(E.ppfCheck(org, {}, { ...doc, lines: [{ code: '9999', credit: 100 }] }, A, td), /غير موجود/);
});

test('المعتمد يقيّد على 3201 بتاريخ مفتوح، والمعلّق لا، ولا يعتمده معدّه', () => {
  assert.equal(bal(E.buildAccounting(org, { priorFixes: [doc] }), '3201'), 0);
  assert.match(E.ppfApprove(org, { priorFixes: [doc] }, 'p1', prep, accounts()).err, /من أنشأه/);
  const r = E.ppfApprove(org, { priorFixes: [doc] }, 'p1', appr, accounts()); assert.ok(r.next);
  const A = E.buildAccounting(org, r.next); const e = A.entries.find(x => x.id === 'ppa:p1');
  assert.equal(e.date, '2026-01-01'); assert.equal(e.prior, true);
  assert.equal(bal(A, '2101'), -4000); assert.equal(bal(A, '3201'), 4000);
});

test('قائمة التغيرات في حقوق الملكية: سطر «تصحيح أخطاء فترات سابقة»، ولا يمس ربح الفترة، ولا يتغير المقفل', () => {
  const ops = { priorFixes: [{ ...doc, status: 'approved' }] };
  const A = E.buildAccounting(org, ops); const S = E.equityStatement(A, '2026-01-01', '2026-12-31');
  assert.equal(S.rows.prior['3201'], -4000); assert.equal(S.total.prior, -4000); assert.equal(S.total.profit, 0);
  assert.equal(E.EQS_ROWS[1][0], 'prior');
  assert.equal(E.lockedLedgerChanged(org, { priorFixes: [] }, org, ops), false);
});
