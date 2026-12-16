// v56.175 — الرواتب الدفعة أ (PY-01): مخصص تذاكر السفر الشهري
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const emps = [{ id: 'e1', name: 'أحمد', branchId: 'b1', hireDate: '2025-01-01', ticketValue: 2400, ticketMonths: 24 },
  { id: 'e2', name: 'خالد', branchId: 'b2', hireDate: '2026-12-15', ticketValue: 1800, ticketMonths: 12 },
  { id: 'e3', name: 'بلا تذكرة', branchId: 'b1', hireDate: '2024-01-01' },
  { id: 'e4', name: 'مستقيل', branchId: 'b1', hireDate: '2024-01-01', ticketValue: 1200, ticketMonths: 12, isActive: false, endDate: '2026-10-31' }];
const org = { branches: [{ id: 'b1', name: 'الشمال' }, { id: 'b2', name: 'الجنوب' }], company: {}, employees: emps, ticketsV: { on: true } };

test('الأسطر: القيمة ÷ الأشهر للمستحقين فقط', () => {
  const L = E.tkLines(org, '2026-11'); assert.deepEqual(L.map(l => [l.empId, l.amt]), [['e1', 100]]);
  assert.deepEqual(E.tkLines(org, '2026-12').map(l => [l.empId, l.amt]), [['e1', 100], ['e2', 150]]);
  assert.deepEqual(E.tkLines(org, '2026-10').map(l => l.empId), ['e1', 'e4'], 'المستقيل يُحمَّل شهر خروجه');
});

test('الترحيل: قيد بالفرع، ومرة واحدة للشهر، ولا شهر مقفل أو مستقبلي', () => {
  const doc = { id: 't1', kind: 'tk_accrual', month: '2026-12', date: '2026-12-31', lines: E.tkLines(org, '2026-12') };
  const A = E.buildAccounting(org, { ledgerEntries: [doc] });
  const es = A.entries.filter(e => String(e.id).startsWith('tk:')).sort((a, b) => a.branchId.localeCompare(b.branchId)); assert.equal(es.length, 2);
  assert.deepEqual(es.map(e => [e.branchId, e.lines.map(l => [l.code, l.debit, l.credit])]), [['b1', [['5205', 100, 0], ['2205', 0, 100]]], ['b2', [['5205', 150, 0], ['2205', 0, 150]]]]);
  assert.match(E.tkCheck(org, { ledgerEntries: [doc] }, '2026-12', '2026-12-31'), /رُحّل/);
  assert.match(E.tkCheck(org, {}, '2027-01', '2026-12-31'), /مستقبلي/);
  assert.match(E.tkCheck({ ...org, periodLocks: { lockedThrough: '2026-11' } }, {}, '2026-11', '2026-12-31'), /مقفل/);
  assert.equal(E.tkCheck(org, {}, '2026-12', '2026-12-31'), '');
  assert.equal(E.buildAccounting({ branches: [], company: {} }, {}).accounts.some(a => a.code === '2205'), false, 'بلا مفتاح الدليل كما هو');
});
