/** شكوى العميل ← مهمة موظف: معطّل افتراضيًا، بالصلاحية نفسها، بلا تكرار، وبلا نسخ بيانات العميل. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qrTaskOn, qrTaskCan, qrTaskApply, qrTaskLow, qrTasksOf, qrTaskEmps } from '../qr-task-core.js';
const ROLES = { branch_manager: { scope: 'own' }, system_admin: { scope: 'all' }, cashier: { scope: 'own' }, regional_manager: { scope: 'assigned' }, viewer: { scope: 'all', readOnly: true } };
const org = { qrTasks: { on: true }, employees: [{ id: 'e1', name: 'موظف أ', branchId: 'b1' }, { id: 'e2', name: 'موظف ب', branchId: 'b2' }, { id: 'e3', name: 'موقوف', branchId: 'b1', isActive: false }] };
const c = { id: 'abcdef123', branchId: 'b1', comment: 'نص سري للعميل', invoiceNo: 'INV-9', ratings: { taste: 1, speed: 2, clean: 4 } };
const me = { id: 'u1', name: 'مدير', role: 'branch_manager', branchId: 'b1' }, x = { id: 't1', at: '2026-12-08T10:00:00', today: '2026-12-08' };
const f = { empId: 'e1', title: 'معالجة', dueDate: '2026-12-08', priority: 'high', note: '' };
const go = (o = {}) => qrTaskApply(o.org || org, o.d || {}, { ...c, ...o.c }, { ...f, ...o.f }, o.me || me, ROLES, x);

test('معطّل افتراضيًا', () => { assert.equal(qrTaskOn({}), false); assert.equal(qrTaskOn(null), false); assert.match(go({ org: { ...org, qrTasks: undefined } }).err, /غير مفعّلة/); });
test('الصلاحية: مدير الفرع والمركز فقط', () => {
  for (const [r, v] of [['branch_manager', true], ['system_admin', true], ['cashier', false], ['regional_manager', false], ['viewer', false], ['مجهول', false]]) assert.equal(qrTaskCan({ role: r }, ROLES), v, r);
  assert.match(go({ me: { ...me, role: 'cashier' } }).err, /صلاحية/); assert.match(go({ me: { ...me, branchId: 'b2' } }).err, /فرعًا آخر/);
});
test('تُنشأ المهمة مرتبطة بالشكوى، والمدخل لا يتغير', () => {
  const d = { taskAssignments: [{ id: 'old' }], closings: [1] }, snap = JSON.stringify(d), r = go({ d });
  assert.equal(JSON.stringify(d), snap); assert.equal(r.next.taskAssignments.length, 2); assert.deepEqual(r.next.closings, [1]);
  assert.equal(r.rec.complaintId, c.id); assert.equal(r.rec.branchId, 'b1'); assert.equal(r.rec.status, 'open'); assert.equal(r.rec.employeeName, 'موظف أ');
});
test('تعليق العميل ورقم فاتورته لا يُنسخان', () => { const s = JSON.stringify(go().rec); assert.ok(!s.includes('سري')); assert.ok(!s.includes('INV-9')); });
test('لا مهمتان مفتوحتان لشكوى واحدة، وتُسمح ثانية بعد إنجاز الأولى', () => {
  const d = go().next; assert.match(go({ d }).err, /مهمة مفتوحة لدى موظف أ/);
  const done = { taskAssignments: d.taskAssignments.map(t => ({ ...t, status: 'done' })) }; assert.ok(go({ d: done }).next);
});
test('رفض: موظف فرع آخر أو موقوف أو بلا اختيار، عنوان فارغ، تاريخ ماضٍ أو مستحيل، شكوى محلولة', () => {
  for (const empId of ['e2', 'e3', '']) assert.match(go({ f: { empId } }).err, /موظفًا نشطًا/);
  assert.match(go({ f: { title: '  ' } }).err, /عنوان/); assert.match(go({ f: { dueDate: '2026-12-07' } }).err, /الماضي/);
  for (const dueDate of ['2026-02-30', '', '2026-13-01']) assert.match(go({ f: { dueDate } }).err, /غير صالح/);
  assert.match(go({ c: { status: 'resolved' } }).err, /محلولة/);
});
test('البنود المتدنية 1–2 فقط، وغير المقيّم لا يُعد متدنيًا', () => {
  assert.deepEqual(qrTaskLow(c, [{ key: 'taste', label: 'الطعم' }, { key: 'speed', label: 'السرعة' }, { key: 'clean', label: 'النظافة' }, { key: 'vibe', label: 'الأجواء' }]), ['الطعم', 'السرعة']);
  assert.deepEqual(qrTasksOf([{ id: 1 }], undefined), []); assert.deepEqual(qrTaskEmps({ employees: [{ id: 'z' }] }, undefined), []);
});
