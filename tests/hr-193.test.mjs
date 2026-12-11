// v56.193 — الموارد البشرية الدفعة أ (HR-01 الشهادات الصحية، HR-02 فترة التجربة بالمادة 53 المعدّلة)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const emp = (id, x) => ({ id, name: 'م' + id, branchId: 'b1', ...x });
const org = { branches: [{ id: 'b1', name: 'ف1' }], hrHealth: { on: true }, hrProb: { on: true, holidays: [{ label: 'عيد الفطر', from: '2027-03-09', to: '2027-03-12' }] },
  employees: [
    emp('a', { needsHealth: true }),
    emp('b', { needsHealth: true, docs: [{ kind: 'health', expiryDate: '2026-12-01' }] }),
    emp('c', { needsHealth: true, docs: [{ kind: 'health', expiryDate: '2026-12-20' }, { kind: 'health', expiryDate: '2025-01-01' }] }),
    emp('d', { needsHealth: true, docs: [{ kind: 'health', expiryDate: '2027-06-01' }, { kind: 'id', expiryDate: '2026-12-15' }] }),
    emp('e', {}), emp('f', { needsHealth: true, status: 'terminated' })] };
const td = '2026-12-11';

test('المفتاحان معطّلان افتراضيًا', () => {
  assert.deepEqual(E.hlStatus({ employees: org.employees }, td), []);
  assert.deepEqual(E.prDue({ employees: [emp('x', { hireDate: '2026-12-01', probationDays: 15 })] }, {}, td), []);
});

test('HR-01: حالة الشهادة لمن يتطلبها وحده، بأحدث شهادة صحية', () => {
  const H = Object.fromEntries(E.hlStatus(org, td).map(x => [x.e.id, x]));
  assert.deepEqual(Object.keys(H).sort(), ['a', 'b', 'c', 'd'], 'غير المعلَّم والمنتهية خدمته خارج القائمة');
  assert.equal(H.a.st, 'none'); assert.equal(H.b.st, 'expired'); assert.equal(H.b.left, -10);
  assert.equal(H.c.st, 'soon'); assert.equal(H.c.doc.expiryDate, '2026-12-20', 'الأحدث لا الأقدم');
  assert.equal(H.d.st, 'ok', 'الهوية ليست شهادة صحية');
});

test('HR-02: نهاية التجربة تستبعد اليوم الوطني ويوم التأسيس والعيدين والمرضية المعتمدة، وسقف 180', () => {
  // تعيين 2026-09-20 وتجربة 10 أيام: 20..29 سبتمبر، و23 سبتمبر (اليوم الوطني) مستبعد ⇒ تنتهي 30 سبتمبر
  assert.deepEqual(E.prEnd(org, {}, emp('x', { hireDate: '2026-09-20', probationDays: 10 })), { end: '2026-09-30', days: 10, excluded: 1 });
  // مرضية معتمدة 3 أيام تمدّ النهاية، وغير المعتمدة لا
  const ops = { leaveRequests: [{ employeeId: 'y', type: 'sick', status: 'approved', from: '2027-03-01', to: '2027-03-03' }, { employeeId: 'y', type: 'sick', status: 'pending', from: '2027-03-05', to: '2027-03-05' }] };
  const p = E.prEnd(org, ops, emp('y', { hireDate: '2027-02-20', probationDays: 30 }));
  // أيام مستبعدة: 22 فبراير (التأسيس) + 1..3 مارس (مرضية) + 9..12 مارس (العيد) = 8 ⇒ 38 يومًا تقويميًا من 20 فبراير = 29 مارس
  assert.deepEqual(p, { end: '2027-03-29', days: 30, excluded: 8 });
  assert.equal(E.prEnd(org, {}, emp('z', { hireDate: '2026-01-01', probationDays: 400 })).days, 180, 'السقف 180');
  assert.equal(E.prEnd(org, {}, emp('z', { hireDate: '', probationDays: 90 })), null);
  assert.equal(E.prEnd(org, {}, emp('z', { hireDate: '2026-01-01' })), null, 'بلا مدة ⇒ بلا تجربة');
});

test('HR-02: التنبيه لما ينتهي خلال 14 يومًا من اليوم فقط', () => {
  const o = { ...org, employees: [emp('p1', { hireDate: '2026-11-20', probationDays: 30 }), emp('p2', { hireDate: '2026-10-01', probationDays: 30 }), emp('p3', { hireDate: '2026-12-10', probationDays: 90 })] };
  const D = E.prDue(o, {}, td);
  assert.deepEqual(D.map(x => [x.e.id, x.end, x.left]), [['p1', '2026-12-19', 8]]);
});
