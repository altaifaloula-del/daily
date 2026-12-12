// v56.201 — الصلاحيات والرقابة الداخلية (IC-01..04)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const sa = { id: 'u1', name: 'مسؤول', email: 'it@x.sa', role: 'system_admin' }, gm = { id: 'u2', name: 'المالك', email: 'o@x.sa', role: 'general_management' }, acc = { id: 'u3', name: 'محاسب', role: 'accountant' };

test('IC-01: بلا المفتاح يرحّل مسؤول النظام مباشرة كما كان، ومعه يمر بالاعتماد؛ الإدارة العليا كما هي', () => {
  E.icSetOn({}); assert.equal(E.jePoster(sa), true); assert.equal(E.jeAutoSt(sa).status, 'posted');
  E.icSetOn({ icCtl: { on: true } });
  assert.equal(E.jePoster(sa), false); assert.equal(E.jeAutoSt(sa).status, 'pending');
  assert.equal(E.jePoster(gm), true); assert.equal(E.jePoster(acc), false);
  assert.equal(E.jeOwner(sa), true, 'صلاحيات الاعتماد والإدارة باقية');
  assert.equal(E.canApproveJe(sa, { byId: 'u3' }), true); assert.equal(E.canApproveJe(sa, { byId: 'u1' }), false);
  E.icSetOn({});
});

test('IC-03: سجل منح الدور المميّز — الجديد والترقية فقط، والتنبيه لغير المانح حتى الاطلاع', () => {
  const g = E.icGrantRec({ id: 'u3', role: 'accountant' }, { id: 'u3', name: 'محاسب', role: 'head_office' }, sa, '2026-12-12T01:00:00Z');
  assert.deepEqual([g.role, g.prevRole, g.by, g.byEmail], ['head_office', 'accountant', 'مسؤول', 'it@x.sa']);
  assert.equal(E.icGrantRec(null, { id: 'n', name: 'ج', role: 'system_admin' }, sa).prevRole, '', 'مستخدم جديد مميّز');
  assert.equal(E.icGrantRec({ role: 'head_office' }, { role: 'head_office' }, sa), null, 'بلا تغيير');
  assert.equal(E.icGrantRec({ role: 'head_office' }, { role: 'cashier' }, sa), null, 'تخفيض لا يُنبَّه');
  const org = { icGrants: [g] };
  assert.equal(E.icPendingGrants(org, gm).length, 1); assert.equal(E.icPendingGrants(org, sa).length, 0, 'لا يُنبَّه المانح');
  assert.equal(E.icPendingGrants({ icGrants: [{ ...g, ackAt: 'x' }] }, gm).length, 0);
});

test('IC-02: المراجعة الربع سنوية وتقرير الوصول', () => {
  assert.deepEqual(E.icReviewState({}, '2026-12-12'), { q: '2026-Q4', last: '', due: true });
  assert.equal(E.icReviewState({ icReviews: [{ at: '2026-10-01T08:00:00Z' }] }, '2026-12-12').due, false);
  assert.equal(E.icReviewState({ icReviews: [{ at: '2026-09-30T08:00:00Z' }] }, '2026-12-12').due, true);
  const R = E.icAccessRows({ branches: [{ id: 'b1', name: 'ف1' }], users: [acc, { ...sa }, { id: 'c', name: 'كاشير', role: 'cashier', branchId: 'b1', isActive: false }] });
  assert.deepEqual(R.map(r => [r.name, r.priv, r.active, r.scope]), [['مسؤول', true, true, 'كل الفروع'], ['محاسب', false, true, 'كل الفروع'], ['كاشير', false, false, 'ف1']]);
});

test('IC-04: الهوية بالمعرّف ثم البريد ثم الاسم', () => {
  assert.equal(E.icSame({ id: 'u1', name: 'أحمد' }, { id: 'u9', name: 'أحمد' }), false, 'اسم متطابق ومعرّف مختلف');
  assert.equal(E.icSame({ email: 'A@x.sa', name: 'س' }, { email: 'a@x.sa', name: 'ص' }), true);
  assert.equal(E.icSame({ name: 'أحمد' }, { id: 'u1', name: 'أحمد' }), true, 'السجل القديم بالاسم');
});
