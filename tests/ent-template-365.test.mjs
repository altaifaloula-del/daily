// v56.365 — قالب منشأة جديدة (tpl-core.js) — دوال نقية: قائمة سماح بالحقول، رموز ثابتة، إضافة فقط، تعارضات ظاهرة
import test from 'node:test'; import assert from 'node:assert/strict';
import { tplBuild, tplParse, tplPlan, tplClean, tplHistoryIds, TPL_KIND, TPL_PARTS, TPL_KEY_AR, TPL_MAX_BYTES } from '../tpl-core.js';
import { coaClashes } from '../coa-core.js';

const SRC = {
  company: { name: 'منشأة المصدر', vat: '300000000000003', cr: '1010000000' }, branches: [{ id: 'b1', name: 'فرع', bankAcc: '1290' }], employees: [{ id: 'e1' }],
  einvCfg: { on: true }, gosiCfg: { no: '1' }, coaV2: { on: true, meta: {} }, eosCfg: { prov81: true, by: 'محمد', at: 'x' }, hrPolicies: { leaveFlow: true }, kpiTargets: { b1: 5 },
  customAccounts: [{ code: '5701', name: 'صيانة', kind: 'exp', mizanBatch: 'm1', cash: true, req: 'r1' }, { code: '1205', name: 'بنك', kind: 'asset', cash: true }],
  accCls: { '5701': 'exp', '5101': 'pur', '9999': 'bad' }, costClass: { '5701': 'fixed' },
  expenseCats: [{ id: 'ec1', n: 'مواد خام', taxable: true }, { id: 'c9', n: 'كهرباء', budgetLimitMonthly: 900, acc: '5120' }],
  deliveryApps: [{ id: 'jahez', n: 'جاهز', c: 18, vatNo: '3000' }],
  departments: [{ id: 'd1', name: 'المبيعات', headEmployeeId: 'e1', managerId: 'e1' }],
  positions: [{ id: 'p1', title: 'محاسب', departmentId: 'd1', reportsToId: 'p0', requiredTrainingIds: ['t1'], empId: 'e1' }]
};
const ALL = TPL_PARTS.map(p => p.id);
// محاكاة صغيرة للدليل: الرموز المخصّصة + رموز البنود والتطبيقات + رموز نظامية ثابتة
const ACCTS = (o) => [{ code: '1101', name: 'الصندوق', kind: 'asset' }, { code: '5198', name: 'مشتريات آجلة', kind: 'exp' },
  ...(o.expenseCats || []).map((c, i) => ({ code: c.acc || ('51' + String(i + 1).padStart(2, '0')), name: c.n, kind: 'exp' })),
  ...(o.customAccounts || []).map(c => ({ code: c.code, name: c.name, kind: c.kind, custom: true }))];
const CTX = { accounts: ACCTS, clashes: coaClashes };

test('التصدير قائمة سماح: لا بيانات منشأة ولا أشخاص ولا فروع ولا سياسات ولا مفاتيح تشغيل', () => {
  const t = tplBuild(SRC, ALL, { ver: 'v56.365', from: 'default', at: '2026-12-19' }); const s = JSON.stringify(t);
  assert.equal(t.kind, TPL_KIND);
  for (const bad of ['منشأة المصدر', '300000000000003', '1010000000', 'branches', 'employees', 'einvCfg', 'gosiCfg', 'coaV2', 'eosCfg', 'prov81', 'محمد', 'hrPolicies', 'kpiTargets', 'b1',
    'mizanBatch', 'cash', 'budgetLimitMonthly', 'managerId', 'headEmployeeId', 'requiredTrainingIds', 'empId', '"e1"', 'vatNo', '"c":18', '"req"', '9999']) assert.ok(!s.includes(bad), bad);
  assert.deepEqual(t.parts.coa.customAccounts[0], { code: '5701', name: 'صيانة', kind: 'exp' });
  assert.deepEqual(t.parts.coa.accCls, { '5701': 'exp', '5101': 'pur' });
  assert.deepEqual(t.parts.cats.expenseCats, [{ id: 'ec1', n: 'مواد خام', acc: '5101', taxable: true }, { id: 'c9', n: 'كهرباء', acc: '5120', taxable: false }], 'الرموز مثبّتة');
  assert.equal(t.parts.cats.deliveryApps[0].acc && /^13/.test(t.parts.cats.deliveryApps[0].acc), true);
  assert.deepEqual(t.parts.hr.departments[0], { id: 'd1', name: 'المبيعات', active: true });
  assert.equal(t.parts.hr.positions[0].reportsToId, 'p0');
});

test('التصدير يأخذ الأجزاء المختارة فقط', () => { assert.deepEqual(Object.keys(tplBuild(SRC, ['coa', 'nope']).parts), ['coa']); });

test('القراءة ترفض الملفات غير الصالحة ولا ترمي استثناءً', () => {
  assert.ok(tplParse('xx').error); assert.ok(tplParse('{"kind":"other"}').error); assert.ok(tplParse('null').error);
  assert.ok(tplParse(JSON.stringify({ kind: TPL_KIND, v: 9, parts: {} })).error);
  assert.ok(tplParse(JSON.stringify({ kind: TPL_KIND, v: 1, parts: { zzz: {} } })).error);
  for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) assert.ok(tplParse('{"kind":"' + TPL_KIND + '","v":1,"parts":{"' + id + '":{"x":1}}}').error, id);
  assert.ok(tplParse('x'.repeat(TPL_MAX_BYTES + 1)).error);
});

test('القراءة تُسقط العناصر المشوّهة والحقول غير المسموحة', () => {
  const raw = '{"kind":"' + TPL_KIND + '","v":1,"parts":{"coa":{"customAccounts":[null,"s",[1],{"code":"1101","kind":"zzz","name":"x"},{"code":"a b","name":"x","kind":"exp"},{"code":"5701","name":"أ","kind":"exp","cash":true,"__proto__":{"x":1},"branchId":"b1"}],"accCls":"str","company":{"name":"x"}},"cats":{"employees":[1],"deliveryApps":{"a":1}}}}';
  const r = tplParse(raw); assert.ok(r.tpl);
  assert.deepEqual(r.tpl.parts.coa, { customAccounts: [{ code: '5701', name: 'أ', kind: 'exp' }], accCls: {} });
  assert.deepEqual(r.tpl.parts.cats, { deliveryApps: [] });
  assert.equal(({}).x, undefined);
  assert.equal(tplClean('company', {}), undefined); assert.equal(tplClean('constructor', {}), undefined);
});

test('الاستيراد إضافة فقط، والتعارض يُعرض ولا يُستورد', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ALL))).tpl;
  const dst = { company: { name: 'منشأة جديدة' }, branches: [{ id: 'x', bankAcc: '1205' }], customAccounts: [{ code: '5701', name: 'اسم محلي', kind: 'exp' }], accCls: { '5101': 'exp' },
    expenseCats: [{ id: 'ec1', n: 'مواد خام' }, { id: 'ec2', n: 'رواتب' }], departments: [{ id: 'd1', name: 'قسم محلي' }] };
  const plan = tplPlan(dst, t, ALL, CTX); const row = (k) => plan.rows.find(r => r.key === k);
  assert.deepEqual([row('customAccounts').add, row('customAccounts').conflict], [0, 2], '5701 اسم مختلف، 1205 مربوط ببنك فرع');
  assert.ok(plan.conflicts.some(c => c.id === '5701' && /اسم أو نوع مختلف/.test(c.why)));
  assert.ok(plan.conflicts.some(c => c.id === '1205' && /بنك فرع/.test(c.why)));
  assert.deepEqual([row('expenseCats').same, row('expenseCats').add], [1, 1], 'ec1 بالرمز نفسه 5101');
  assert.equal(row('accCls').conflict, 2, '5101 مصنف مختلفًا، و5701 حساب موجود لم يضفه القالب');
  assert.equal(row('departments').same, 1); assert.equal(row('positions').add, 1);
  assert.equal(plan.blocked, '');
  const out = plan.apply(dst);
  assert.equal(out.company.name, 'منشأة جديدة');
  assert.deepEqual(out.customAccounts, dst.customAccounts, 'لا حساب يُضاف ولا يُستبدل');
  assert.deepEqual(out.accCls, { '5101': 'exp' });
  assert.deepEqual(out.expenseCats.map(c => c.id + ':' + c.acc), ['ec1:5101', 'ec2:5102', 'c9:5120'], 'رموز الموجود تُثبَّت كما هي ثم يُلحق الجديد');
  assert.equal(out.departments[0].name, 'قسم محلي');
  assert.equal(out.coaV2, undefined); assert.equal(out.eosCfg, undefined);
});

test('التصنيف يُضاف لرمز أضافه القالب نفسه فقط', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ['coa']))).tpl;
  const plan = tplPlan({}, t, ['coa'], CTX);
  const out = plan.apply({});
  assert.deepEqual(out.customAccounts.map(a => a.code), ['5701', '1205']);
  assert.deepEqual(out.accCls, { '5701': 'exp' }, '5101 حساب نظامي موجود ← قرار هذه المنشأة');
  assert.deepEqual(out.costClass, { '5701': 'fixed' });
});

test('رمز تستعمله المنصة أو بند برمز مستعمل ← تعارض', () => {
  const t = { parts: { coa: { customAccounts: [{ code: '1101', name: 'صندوق آخر', kind: 'asset' }] }, cats: { expenseCats: [{ id: 'z', n: 'بند', acc: '5102', taxable: false }] } } };
  const dst = { expenseCats: [{ id: 'a', n: 'أ' }, { id: 'b', n: 'ب' }] };
  const plan = tplPlan(dst, t, ['coa', 'cats'], CTX);
  assert.equal(plan.total, 0); assert.equal(plan.conflicts.length, 2);
  assert.match(plan.conflicts[0].why, /تستعمله المنصة/); assert.match(plan.conflicts[1].why, /مستعمل هنا/);
});

test('تعارض رموز جديد على النتيجة يوقف الاستيراد كله', () => {
  const t = { parts: { coa: { customAccounts: [{ code: '7001', name: 'أ', kind: 'exp' }] } } };
  const ctx = { accounts: ACCTS, clashes: (o) => new Map(((o.customAccounts || []).some(a => a.code === '7001')) ? [['7001', ['أ', 'ب']]] : []) };
  const plan = tplPlan({}, t, ['coa'], ctx);
  assert.match(plan.blocked, /7001/); assert.equal(plan.total, 0); assert.deepEqual(plan.apply({ k: 1 }), { k: 1 });
});

test('الاستيراد مرتين لا يكرر شيئًا', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ALL))).tpl;
  const once = tplPlan({}, t, ALL, CTX).apply({});
  const again = tplPlan(once, t, ALL, CTX);
  assert.equal(again.total, 0); assert.equal(again.conflicts.length, 0);
  assert.deepEqual(again.apply(once), once);
});

test('لكل إعداد في القالب اسم عربي', () => { TPL_PARTS.flatMap(p => p.keys).forEach(k => assert.ok(TPL_KEY_AR[k], k)); });

test('بند أو تطبيق محذوف له حركات سابقة، ورمز في قيود سابقة بلا تعريف ← تعارض لا يُستورد', () => {
  const ops = { closings: [{ id: 'c1', deliverySales: [{ appId: 'jahez', amount: 1000 }], expenses: [{ categoryId: 'c9', amount: 50 }] }], appSettlements: [{ appId: 'keeta' }], posOrders: [{ appId: 'zz' }] };
  const ids = tplHistoryIds(ops); assert.deepEqual([...ids].sort(), ['c9', 'jahez', 'keeta'], 'الإغلاقات والتسويات فقط');
  const t = tplParse(JSON.stringify(tplBuild(SRC, ALL))).tpl;
  const plan = tplPlan({ deliveryApps: [], expenseCats: [] }, t, ALL, { ...CTX, histIds: ids, histCodes: new Set(['1205']) });
  const row = (k) => plan.rows.find(r => r.key === k);
  assert.equal(row('deliveryApps').add, 0); assert.equal(row('deliveryApps').conflict, 1);
  assert.deepEqual([row('expenseCats').add, row('expenseCats').conflict], [1, 1], 'ec1 يضاف، c9 له حركات');
  assert.ok(plan.conflicts.some(c => c.id === '1205' && /مستندات أو قيود سابقة/.test(c.why)));
  assert.ok(!plan.apply({}).customAccounts.some(a => a.code === '1205'));
});

test('محارف الاتجاه الخفية تُحذف من الأسماء', () => {
  const r = tplParse(JSON.stringify({ kind: TPL_KIND, v: 1, parts: { hr: { departments: [{ id: 'd', name: 'أ\u202eب' }] } } }));
  assert.equal(r.tpl.parts.hr.departments[0].name, 'أ ب');
});

test('رمز مذكور في مستند سابق (فاتورة برمز حساب محذوف) ← تعارض؛ وتعذّر فحص السجل يوقف الاستيراد', () => {
  const t = { parts: { coa: { customAccounts: [{ code: '6120', name: 'إيجار', kind: 'exp' }, { code: '6121', name: 'كهرباء', kind: 'exp' }] } } };
  const refs = (c) => c === '6120' ? ['فواتير الموردين'] : [];
  const plan = tplPlan({}, t, ['coa'], { ...CTX, refs });
  assert.deepEqual(plan.added, ['6121']); assert.equal(plan.conflicts[0].id, '6120');
  const bad = tplPlan({}, t, ['coa'], { ...CTX, refs: () => { throw new Error('x'); } });
  assert.equal(bad.total, 0, 'الشك = تعارض');
  const err = tplPlan({}, t, ['coa'], { ...CTX, histErr: true });
  assert.match(err.blocked, /تعذّر فحص الحركات/); assert.deepEqual(err.apply({ a: 1 }), { a: 1 });
});
