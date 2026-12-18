// v56.365 — قالب منشأة جديدة (tpl-core.js) — دوال نقية: قائمة سماح، تنظيف، إضافة فقط
import test from 'node:test'; import assert from 'node:assert/strict';
import { tplBuild, tplParse, tplPlan, tplClean, TPL_KIND, TPL_PARTS, TPL_MAX_BYTES } from '../tpl-core.js';

const SRC = {
  company: { name: 'منشأة المصدر', vat: '300000000000003', cr: '1010000000' }, branches: [{ id: 'b1', name: 'فرع' }], employees: [{ id: 'e1' }],
  einvCfg: { on: true }, gosiCfg: { no: '1' },
  customAccounts: [{ code: '5701', name: 'صيانة', kind: 'exp', mizanBatch: 'm1' }, { code: '1205', name: 'بنك', kind: 'asset', cash: true }],
  accCls: { '5701': 'exp', '5101': 'pur' }, costClass: { '5701': 'fixed' }, coaV2: { on: true, meta: { '5701': { sub: 'opex' } } },
  expenseCats: [{ id: 'c1', name: 'كهرباء', account: '5501', budgetLimitMonthly: 900, req: { by: 'x' } }],
  departments: [{ id: 'd1', name: 'المبيعات', managerId: 'e1' }], hrPolicies: { leaveFlow: true }
};

test('التصدير قائمة سماح: لا بيانات منشأة ولا فروع ولا موظفين ولا أرقام نظامية', () => {
  const t = tplBuild(SRC, TPL_PARTS.map(p => p.id), { ver: 'v56.365', from: 'default', at: '2026-12-19' });
  const s = JSON.stringify(t);
  assert.equal(t.kind, TPL_KIND);
  for (const bad of ['منشأة المصدر', '300000000000003', '1010000000', 'branches', 'employees', 'einvCfg', 'gosiCfg', 'mizanBatch', 'budgetLimitMonthly', 'managerId', '"req"']) assert.ok(!s.includes(bad), bad);
  assert.deepEqual(t.parts.coa.customAccounts[0], { code: '5701', name: 'صيانة', kind: 'exp' });
  assert.deepEqual(t.parts.cats.expenseCats[0], { id: 'c1', name: 'كهرباء', account: '5501' });
  assert.deepEqual(t.parts.hr.departments[0], { id: 'd1', name: 'المبيعات' });
});

test('التصدير يأخذ الأجزاء المختارة فقط', () => {
  const t = tplBuild(SRC, ['coa', 'nope']);
  assert.deepEqual(Object.keys(t.parts), ['coa']);
});

test('القراءة ترفض الملفات غير الصالحة', () => {
  assert.ok(tplParse('xx').error); assert.ok(tplParse('{"kind":"other"}').error);
  assert.ok(tplParse(JSON.stringify({ kind: TPL_KIND, v: 9, parts: {} })).error);
  assert.ok(tplParse(JSON.stringify({ kind: TPL_KIND, v: 1, parts: { zzz: {} } })).error);
  assert.ok(tplParse('x'.repeat(TPL_MAX_BYTES + 1)).error);
});

test('القراءة تُسقط المفاتيح غير المسموحة والمفاتيح الخطرة', () => {
  const raw = '{"kind":"' + TPL_KIND + '","v":1,"parts":{"coa":{"customAccounts":[{"code":"5701","name":"أ","__proto__":{"x":1},"branchId":"b1"}],"company":{"name":"x"}},"cats":{"employees":[1]}}}';
  const r = tplParse(raw); assert.ok(r.tpl);
  assert.deepEqual(r.tpl.parts.coa, { customAccounts: [{ code: '5701', name: 'أ' }] });
  assert.deepEqual(r.tpl.parts.cats, {});
  assert.equal(({}).x, undefined);
});

test('tplClean: رموز التحكم والطول والعمق', () => {
  assert.equal(tplClean('a\u0000b'), 'a b'); assert.equal(tplClean('x'.repeat(900)).length, 500);
  let deep = {}; let p = deep; for (let i = 0; i < 12; i++) { p.n = {}; p = p.n; }
  assert.ok(JSON.stringify(tplClean(deep)).split('n').length < 12);
  assert.equal(tplClean(NaN), undefined);
});

test('الاستيراد إضافة فقط: لا يستبدل ولا يحذف، ويذكر ما تخطّاه', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ['coa', 'cats', 'hr']))).tpl;
  const dst = { company: { name: 'منشأة جديدة' }, customAccounts: [{ code: '5701', name: 'اسم محلي', kind: 'exp' }], accCls: { '5701': 'pur' }, hrPolicies: { x: 1 } };
  const plan = tplPlan(dst, t, ['coa', 'cats', 'hr']);
  const row = (k) => plan.rows.find(r => r.key === k);
  assert.deepEqual([row('customAccounts').add, row('customAccounts').skip], [1, 1]);
  assert.deepEqual([row('accCls').add, row('accCls').skip], [1, 1]);
  assert.deepEqual([row('hrPolicies').add, row('hrPolicies').skip], [0, 1]);
  assert.deepEqual([row('coaV2').add, row('expenseCats').add], [1, 1]);
  const out = plan.apply(dst);
  assert.equal(out.company.name, 'منشأة جديدة');
  assert.deepEqual(out.customAccounts.map(a => a.code + ':' + a.name), ['5701:اسم محلي', '1205:بنك']);
  assert.deepEqual(out.accCls, { '5701': 'pur', '5101': 'pur' });
  assert.deepEqual(out.hrPolicies, { x: 1 });
  assert.equal(out.coaV2.on, true);
  assert.equal(plan.total, plan.rows.reduce((s, r) => s + r.add, 0));
});

test('الاستيراد مرتين لا يكرر شيئًا', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ['coa', 'cats', 'hr']))).tpl;
  const once = tplPlan({}, t, ['coa', 'cats', 'hr']).apply({});
  const again = tplPlan(once, t, ['coa', 'cats', 'hr']);
  assert.equal(again.total, 0);
  assert.deepEqual(again.apply(once), once);
});

test('apply على مستند تغيّر بعد المعاينة لا يكرر ولا يستبدل', () => {
  const t = tplParse(JSON.stringify(tplBuild(SRC, ['coa']))).tpl;
  const plan = tplPlan({}, t, ['coa']);
  const moved = { customAccounts: [{ code: '1205', name: 'أُضيف للتو' }], coaV2: { on: false } };
  const out = plan.apply(moved);
  assert.deepEqual(out.customAccounts.map(a => a.name), ['أُضيف للتو', 'صيانة']);
  assert.deepEqual(out.coaV2, { on: false });
});

test('لكل إعداد في القالب اسم عربي', async () => {
  const { TPL_KEY_AR } = await import('../tpl-core.js');
  TPL_PARTS.flatMap(p => p.keys).forEach(k => assert.ok(TPL_KEY_AR[k], k));
});
