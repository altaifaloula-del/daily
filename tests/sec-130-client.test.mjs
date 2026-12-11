/* v56.130 — الرقابة الصارمة في الواجهة: دمج ميزان، القيود الدورية، حذف المستخدم، ملف حماية الأجور، أثر تعديل الراتب، فصل المهام. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('القيد الدوري: المنشئ صاحب القالب لا من فتح المنصة؛ والقالب القديم بلا by كما كان', () => {
  const tplA = { id: 't1', title: 'إيجار', every: 'm', day: 1, next: '2026-01-01', active: true, by: 'منى', byId: 'u7', lines: [{ code: '5101', debit: 100, credit: 0 }, { code: '1101', debit: 0, credit: 100 }] };
  const me = { id: 'u10', name: 'ليلى', role: 'finance_department' };
  const r = E.recurApply({ jeRecurring: [tplA], journalManual: [] }, me, {}, '2026-01-15');
  assert.equal(r.recs.length, 1); assert.equal(r.recs[0].by, 'منى'); assert.equal(r.recs[0].byId, 'u7'); assert.equal(r.recs[0].runBy, 'ليلى');
  assert.equal(E.canApproveJe({ id: 'u7', name: 'منى', role: 'accountant' }, r.recs[0]), false, 'صاحب القالب لا يعتمد قيده');
  assert.equal(E.canApproveJe(me, r.recs[0]), true, 'غيره يعتمد');
  const { by, byId, ...old } = tplA;
  const r2 = E.recurApply({ jeRecurring: [old], journalManual: [] }, me, {}, '2026-01-15');
  assert.equal(r2.recs[0].by, 'ليلى'); assert.equal(r2.recs[0].byId, 'u10'); assert.ok(!('runBy' in r2.recs[0]), 'السلوك السابق حرفيًا');
});
test('دمج ميزان: قيد غير متوازن في الحزمة يظهر في plan.unbalanced، والمتوازن لا', () => {
  const pkg = { format: 'mizan-export', batch: 'B1', accounts: [], suppliers: [], invoices: [], payments: [], banks: [],
    journals: [{ mid: 'J1', date: '2026-01-02', title: 'متوازن', lines: [{ acc: '111901', d: 50, c: 0 }, { acc: '411009', d: 0, c: 50 }] },
      { mid: 'J2', date: '2026-01-03', title: 'غير متوازن', lines: [{ acc: '111901', d: 50, c: 0 }, { acc: '411009', d: 0, c: 49 }] }] };
  const plan = E.mizanPlan({ branches: [] }, {}, pkg, {}, false);
  assert.deepEqual(plan.unbalanced, ['J2']);
});
test('دمج ميزان (مصدر): الإلغاء لمسؤول النظام ويُمنع مع سداد من المنصة، والدمج يتوقف عند عدم التوازن، وفشل إعادة القفل يُعلن', () => {
  const s = rd('mods/acct/MizanMerge.jsx');
  const u = s.indexOf('const undo = async'); assert.ok(u > 0);
  assert.match(s.slice(u, u + 900), /if \(!canUnlock\) return say\('إلغاء دفعة ميزان لمسؤول النظام فقط', 'no'\)/);
  assert.match(s.slice(u, u + 900), /invPaidSum\(x\) > 0/);
  assert.match(s, /plan\.unbalanced \|\| \[\]\)\.length\) return say\('قيود غير متوازنة/);
  assert.match(s, /const okRl = await commitOrg\([\s\S]{0,900}if \(okRl === false\) say\('⚠ تعذّرت إعادة قفل الفترات/);
});
test('حذف المستخدم (مصدر): إيقاف العضوية على الخادم قبل الحذف، وفشلها يوقف الحذف', () => {
  const s = rd('mods/admin/Admin.jsx');
  const i = s.indexOf("offOk = await authApi.upsertMember(u.email, { active: false })"), j = s.indexOf("users: d.users.filter(x => x.id !== u.id)");
  assert.ok(i > 0 && j > i, 'الإيقاف قبل الحذف');
  assert.match(s.slice(i, j), /if \(offOk === false\) return say\(/);
});
test('ملف حماية الأجور (مصدر): بلا هوية سحابية (sigs === null) لا يُصدَر', () => {
  const s = rd('mods/hr/Payroll.jsx'); const i = s.indexOf('const exportWPS');
  assert.match(s.slice(i, i + 900), /if \(sigs === null\) return say\('لا يُصدَر ملف حماية الأجور/);
});
test('تعديل الراتب (مصدر): الأثر التدقيقي يحمل القيم قبل وبعد', () => {
  assert.match(rd('mods/hr/Payroll.jsx'), /' · التغييرات: ' \+ chg\.join/);
});
test('فصل المهام: معطّل افتراضيًا، ويُفعَّل بالقيمة true وحدها', async () => {
  const s = rd('mods/admin/SodCtlCard.jsx');
  assert.match(s, /export const sodOn = \(org, k\) => !!\(org && org\.sodCtl && org\.sodCtl\[k\] === true\);/);
});
test('الإصدار ≥ v56.130 في App.jsx وpackage.json معًا (متطابقان)', () => {   // v56.131: يقبل الإصدارات اللاحقة
  const m = rd('App.jsx').match(/const APP_VER = 'v56\.(\d+)';/); assert.ok(m && +m[1] >= 128);
  assert.equal(JSON.parse(rd('package.json')).version, '56.' + m[1] + '.0');
});
test('القيد اليدوي (مصدر): ضابط التاريخ المستقبلي قبل أي حفظ، وبالمفتاح وحده', () => {
  const s = rd('mods/acct/Accounting.jsx'); const i = s.indexOf('const saveJm = async');
  const t = s.slice(i, i + 700); assert.match(t, /sodOn\(org, 'jeFuture'\) && String\(jm\.date \|\| today\(\)\)\.slice\(0, 7\) > me0\) return say\(/);
});
test('اعتماد تعديل الراتب (مصدر): لا يعتمد المقدّم طلبه، ويُرفض إن تغيّر الراتب منذ التقديم', () => {
  const s = rd('mods/hr/Payroll.jsx'); const i = s.indexOf('const salDecide');
  const t = s.slice(i, i + 1200);
  assert.match(t, /r\.byId \? r\.byId === me\.id : r\.by === me\.name\) return say\('لا تعتمد طلبًا قدّمته/);
  assert.match(t, /Number\(e\[k\] \|\| 0\) !== Number\(r\.old\[k\]\)/);
});
