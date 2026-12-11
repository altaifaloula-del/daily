/** v56.117 — نسخ سند مطابق: معطّل افتراضيًا، يعبّئ النموذج فقط بتاريخ السند نفسه، ولا ينسخ التوزيع ولا مرجع الشيك/التحويل. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const blank = (k) => ({ kind: k, date: '2026-01-01', amount: '', fund: '1101', pm: 'cash', ref: '', note: '', pt: k === 'rv' ? 'cust' : 'sup', key: '', acc: '', empPurpose: 'custody', alloc: {}, supKey: '', custKey: '' });
const TD = '2026-12-07';

test('معطّل افتراضيًا', () => { assert.equal(E.cvCopyOn({}), false); assert.equal(E.cvCopyOn(null), false); assert.equal(E.cvCopyOn({ cvCopy: { on: true } }), true); });

test('سند صرف لمورد: يُنسخ النوع والجهة والمبلغ والمصدر وطريقة الدفع والبيان والأبعاد بتاريخ السند نفسه؛ بلا توزيع ولا مرجع', () => {
  const v = { id: 'cv1', no: 'PV-000007', kind: 'pv', date: '2026-11-03', amount: 1250.5, fund: '1201', pm: 'bank_transfer', ref: 'TRF-77', note: 'دفعة شهرية', party: { t: 'sup', key: 'sup:s1', name: 'أ' }, alloc: [{ id: 'i1', no: 'A-1', amount: 1250.5 }], branchId: 'b2', projectId: 'pj1', deptId: 'd1', status: 'posted', by: 'م' };
  const f = E.cvCopyForm(v, blank('pv'), TD);
  assert.equal(f.kind, 'pv'); assert.equal(f.date, '2026-11-03', 'تاريخ السند نفسه لا تاريخ اليوم'); assert.equal(f.amount, '1250.5'); assert.equal(f.fund, '1201'); assert.equal(f.pm, 'bank_transfer'); assert.equal(f.note, 'دفعة شهرية');
  assert.equal(f.pt, 'sup'); assert.equal(f.key, 'sup:s1'); assert.equal(f.branchId, 'b2'); assert.equal(f.projectId, 'pj1'); assert.equal(f.deptId, 'd1');
  assert.equal(f.ref, '', 'مرجع التحويل لا يُنسخ'); assert.deepEqual(f.alloc, {}, 'لا توزيع على الفواتير'); assert.equal(f.id, undefined); assert.equal(f.no, undefined); assert.equal(f.status, undefined); assert.equal(f.by, undefined);
  assert.equal(v.ref, 'TRF-77', 'المصدر لم يتغيّر'); assert.equal(v.status, 'posted');
});

test('أنواع أخرى: قبض من عميل، صرف على حساب/موظف (غرض السلفة)، مقاصّة، تحويل', () => {
  assert.deepEqual([E.cvCopyForm({ kind: 'rv', amount: 300, fund: '1101', pm: 'cash', note: '', party: { t: 'cust', key: 'cust:c1', name: 'ع' } }, blank('rv'), TD)].map(f => [f.kind, f.pt, f.key, f.amount]), [['rv', 'cust', 'cust:c1', '300']]);
  const acc = E.cvCopyForm({ kind: 'pv', amount: 80, fund: '1101', pm: 'cash', party: { t: 'acc', acc: '5301', name: 'إيجار' } }, blank('pv'), TD); assert.equal(acc.pt, 'acc'); assert.equal(acc.acc, '5301'); assert.equal(acc.key, '');
  const emp = E.cvCopyForm({ kind: 'pv', amount: 500, fund: '1101', pm: 'cash', empPurpose: 'advance', party: { t: 'emp', key: 'emp:e1', name: 'ن' } }, blank('pv'), TD); assert.equal(emp.empPurpose, 'advance'); assert.equal(emp.pt, 'emp');
  const ov = E.cvCopyForm({ kind: 'ov', amount: 200, supKey: 'sup:s1', custKey: 'cust:c1', supName: 'أ', custName: 'ع' }, blank('ov'), TD); assert.equal(ov.supKey, 'sup:s1'); assert.equal(ov.custKey, 'cust:c1'); assert.equal(ov.amount, '200');
  const tv = E.cvCopyForm({ kind: 'tv', amount: 1000, fund: '1101', toFund: '1201', note: 'إيداع' }, blank('tv'), TD); assert.equal(tv.fund, '1101'); assert.equal(tv.toFund, '1201'); assert.equal(tv.note, 'إيداع');
  assert.equal(E.cvCopyForm(null, blank('pv'), TD), null);
});

test('الربط في CashVouchers.jsx: زر النسخ في الجدول القديم وفي إجراءات واجهة v2 بشرط المفتاح، ويفتح النموذج فقط (setF) دون commit', () => {
  const src = fs.readFileSync(new URL('../mods/acct/CashVouchers.jsx', import.meta.url), 'utf8');
  assert.match(src, /cvCopyOn\(org\) && \{ k: 'copy'/); assert.match(src, /cvCopyOn\(org\) && <button className="btn sm gh" data-cvcopy/);
  const i = src.indexOf('const copyCv = (v) =>'); assert.ok(i > 0); const body = src.slice(i, i + 420); assert.match(body, /setF\(nf\)/); assert.doesNotMatch(body, /commit\(/);
});

test('مراجعة مستقلة: ما لم يعد صالحًا (مشروع مغلق، قسم محذوف، مصدر دفع محذوف) يُسقط عند النسخ بدل أن يُحفظ صامتًا', () => {
  const v = { kind: 'pv', amount: 90, fund: '1205', pm: 'bank_transfer', note: 'ن', party: { t: 'sup', key: 'sup:s1', name: 'أ' }, projectId: 'pj-closed', deptId: 'd-gone', branchId: 'b1' };
  const ok = { projects: ['pj1'], depts: ['d1'], funds: ['1101', '1201'] };
  const f = E.cvCopyForm(v, blank('pv'), TD, ok);
  assert.equal(f.projectId, undefined, 'المشروع المغلق يُسقط'); assert.equal(f.deptId, undefined, 'القسم المحذوف يُسقط'); assert.equal(f.fund, '1101', 'المصدر المحذوف يعود للافتراضي'); assert.equal(f.branchId, 'b1', 'الفرع كما هو (save يفحصه)'); assert.equal(f.key, 'sup:s1');
  const g = E.cvCopyForm({ ...v, projectId: 'pj1', deptId: 'd1', fund: '1201' }, blank('pv'), TD, ok); assert.equal(g.projectId, 'pj1'); assert.equal(g.deptId, 'd1'); assert.equal(g.fund, '1201', 'الصالح يُنسخ');
  const t = E.cvCopyForm({ kind: 'tv', amount: 5, fund: '1101', toFund: '1299' }, blank('tv'), TD, ok); assert.equal(t.fund, '1101'); assert.equal(t.toFund, blank('tv').toFund, 'الوجهة المحذوفة تعود للافتراضي');
  const nolist = E.cvCopyForm(v, blank('pv'), TD); assert.equal(nolist.projectId, 'pj-closed', 'بلا قوائم: كما كان (سلوك دالة نقية)');
});

test('تاريخ السند نفسه: يُنسخ لكل الأنواع، ويُستعمل تاريخ اليوم فقط إن غاب تاريخ السند', () => {
  for (const [k, x] of [['rv', { party: { t: 'cust', key: 'cust:c1' } }], ['ov', { supKey: 's', custKey: 'c' }], ['tv', { toFund: '1201' }]]) assert.equal(E.cvCopyForm({ kind: k, amount: 5, date: '2026-09-09', ...x }, blank(k), TD).date, '2026-09-09', k);
  assert.equal(E.cvCopyForm({ kind: 'pv', amount: 5, party: { t: 'sup', key: 'sup:s1' } }, blank('pv'), TD).date, TD, 'بلا تاريخ على السند ⇒ اليوم');
});
