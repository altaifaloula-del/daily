// v56.211 — BU-05: تنبيه الموازنة في فاتورة المورد (حسابات المصروف فقط، فرع الفاتورة ثم الشركة، الشهر ومن أول السنة)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = (on = true) => ({ company: {}, branches: [{ id: 'b1', name: 'فرع 1' }, { id: 'b2', name: 'فرع 2' }], suppliers: [{ id: 's1', name: 'مورد' }],
  budgetV: { on: true }, ...(on ? { budAlert: { on: true } } : {}) });
const svc = (id, date, branchId, net, acc = '5198') => ({ id, supplierId: 's1', invoiceNo: id, date, branchId, amount: net, vatAmt: 0, expLines: [{ desc: 'خدمة', accCode: acc, net, vat: 0 }] });
const ops = (lines) => ({ budgets: [{ id: 'bg', year: '2026', ver: 1, status: 'approved', lines }],
  invoices: [svc('old1', '2026-02-10', 'b1', 300), svc('old2', '2026-03-05', 'b1', 200), svc('old3', '2026-03-06', 'b2', 1000)] });
const run = (o, g, rec, excl) => E.budInvAlert(g, o, E.buildAccounting(g, o), rec, excl);

test('المفتاح مُطفأ افتراضيًا ويتطلب الموازنات', () => {
  assert.equal(E.budAlertOn({}), false); assert.equal(E.budAlertOn({ budAlert: { on: true } }), false); assert.equal(E.budAlertOn(org()), true);
});

test('موازنة الفرع: المتبقي للشهر ومن أول السنة قبل الفاتورة وبعدها', () => {
  const L = [1, 2, 3].map(m => ({ code: '5198', month: m, amount: 1000, branchId: 'b1' }));
  const [r] = run(ops(L), org(), svc('n', '2026-03-20', 'b1', 150));
  assert.equal(r.code, '5198'); assert.equal(r.scope, 'branch'); assert.equal(r.amt, 150);
  assert.deepEqual(r.mon, { bud: 1000, act: 200, before: 800, after: 650 });
  assert.deepEqual(r.ytd, { bud: 3000, act: 500, before: 2500, after: 2350 }, 'فعلي الفرع وحده — فاتورة الفرع 2 مستبعدة');
});

test('بلا سطر للفرع ⇒ موازنة الشركة مقابل فعلي الشركة كله', () => {
  const L = [{ code: '5198', month: 3, amount: 1500, branchId: '' }];
  const [r] = run(ops(L), org(), svc('n', '2026-03-20', 'b1', 400));
  assert.equal(r.scope, 'company'); assert.deepEqual(r.mon, { bud: 1500, act: 1200, before: 300, after: -100 });
});

test('حساب بلا موازنة يُوسم، وتعديل الفاتورة يستبعد أصلها من الفعلي', () => {
  const L = [{ code: '5198', month: 3, amount: 1000, branchId: 'b1' }];
  const o = ops(L);
  const [a] = run(o, org(), svc('n', '2026-04-02', 'b1', 50)); assert.equal(a.none, false, 'أشهر سابقة فيها موازنة');
  const [b] = run({ ...o, budgets: [] }, org(), svc('n', '2026-03-20', 'b1', 50)); assert.equal(b, undefined, 'لا موازنة معتمدة ⇒ لا تنبيه');
  const [c] = run(o, org(), svc('old2', '2026-03-05', 'b1', 260), 'old2');
  assert.deepEqual(c.mon, { bud: 1000, act: 0, before: 1000, after: 740 }, 'الأصل 200 لا يُحسب مرتين');
});

test('ما يُرسمل مخزونًا أو ليس مصروفًا لا يدخل التنبيه', () => {
  const L = [{ code: '5198', month: 3, amount: 1000, branchId: 'b1' }];
  const r = run(ops(L), org(), svc('n', '2026-03-20', 'b1', 100, '1601'));
  assert.equal(r.length, 0);
});

test('صلاحية الرؤية: شاشة المحاسبة وعدم حجب الموازنات', () => {
  assert.equal(E.budSeeOk({ role: 'cashier' }), false);
  const fin = Object.keys(E.ROLES).find(k => (E.ROLES[k].tabs || []).includes('acct'));
  assert.ok(fin); assert.equal(E.budSeeOk({ role: fin }), true);
  assert.equal(E.budSeeOk({ role: fin, appDeny: ['acctsec:bud'] }), false);
});
