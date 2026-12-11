/** v56.139 — COA-06 تثبيت رموز البنود، COA-10 تعارض الرموز، COA-08 طلبات الحسابات. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { catAccCode, catsFrozen, freezeCats, nextCatCode, coaClashes, coaReqState, coaNewErr } from '../coa-core.js';
import { nextAppCode } from '../delivery-core.js';
let E; before(async () => { E = await buildEngine(); });
const CATS = [{ id: 'a', n: 'صيانة' }, { id: 'b', n: 'سلف موظفين' }, { id: 'c', n: 'كهرباء' }];
const OPS = { closings: [{ id: 'x', branchId: 'b1', date: '2026-01-05', status: 'approved', totalRevenue: 1000, cashSales: 1000, cardSales: 0, deliverySales: [], variance: 0, expenses: [{ id: 'e1', categoryId: 'a', amount: 100 }, { id: 'e2', categoryId: 'c', amount: 40 }, { id: 'e3', categoryId: 'b', amount: 25 }] }] };
const org = (x) => ({ branches: [{ id: 'b1', name: 'ف', isActive: true }], company: {}, expenseCats: CATS, ...x });
const bal = (o) => { const A = E.buildAccounting(o, OPS); return ['5101', '5103', '1401'].map(c => (A.accounts.find(a => a.code === c) || {}).balance); };
const ents = (o) => JSON.stringify(E.buildAccounting(o, OPS).entries);
test('التثبيت لا يغيّر قيدًا واحدًا', () => { assert.equal(ents(org()), ents(org({ expenseCats: freezeCats(CATS) }))); assert.deepEqual(freezeCats(CATS).map(c => c.acc), ['5101', '1401', '5103']); });
test('COA-06: بعد التثبيت إعادة الترتيب أو الحذف أو تغيير الاسم لا تنقل رصيدًا، وقبله تنقله', () => {
  const f = freezeCats(CATS), b = bal(org()); assert.deepEqual(b, [100, 40, 25]);
  assert.deepEqual(bal(org({ expenseCats: [f[2], f[1], f[0]] })), b); assert.deepEqual(bal(org({ expenseCats: f.map(c => c.id === 'b' ? { ...c, n: 'أخرى' } : c.id === 'a' ? { ...c, n: 'مسحوبات' } : c) })), b);
  assert.notDeepEqual(bal(org({ expenseCats: [CATS[2], CATS[1], CATS[0]] })), b, 'الخلل قائم بلا تثبيت');
  assert.ok(catsFrozen(f) && !catsFrozen(CATS) && !catsFrozen([]) && !catsFrozen([...f, { id: 'z', n: 'ج' }])); assert.equal(catAccCode({ n: 'x', acc: '9<b>' }, 0), '5101');
});
test('الرمز التالي يتخطى الدليل والتاريخ والمحجوز، ويتوقف عند النفاد', () => {
  assert.equal(nextCatCode(freezeCats(CATS), ['5102', '5104']), '5105'); const all = Array.from({ length: 49 }, (_, i) => String(5101 + i)); assert.equal(nextCatCode([], all), '5151'); assert.equal(nextCatCode([], Array.from({ length: 97 }, (_, i) => String(5101 + i))), ''); assert.equal(nextAppCode([], ['1301']), '1302');
});
test('COA-10: بند جديد على رمز حساب مخصّص يُرفض، والقائم سابقًا لا يمنع الحفظ', () => {
  const o = org({ customAccounts: [{ code: '5104', name: 'حسابي', kind: 'exp' }] }), n = { ...o, expenseCats: [...CATS, { id: 'd', n: 'جديد' }] };
  assert.match(E.coaClashNew(o, n), /5104.*حسابي.*جديد/); assert.equal(E.coaClashNew(n, { ...n, x: 1 }), ''); assert.equal(E.coaClashNew(o, { ...o, x: 1 }), '');
});
test('COA-10: البند الخمسون على 5150 النظامي، والفرع والتطبيق، ونوع مختلف', () => {
  const many = (k) => org({ expenseCats: Array.from({ length: k }, (_, i) => ({ id: 'c' + i, n: 'بند' + i })) }); assert.match(E.coaClashNew(many(49), many(50)), /5150/);
  const b = org({ customAccounts: [{ code: '1112', name: 'صندوق يدوي', kind: 'asset' }, { code: '1301', name: 'ذمة يدوية', kind: 'asset' }] });
  assert.match(E.coaClashNew(b, { ...b, branches: [...b.branches, { id: 'b2', name: 'ف2' }] }), /1112/); assert.match(E.coaClashNew(b, { ...b, deliveryApps: [{ id: 'j', n: 'تطبيق' }] }), /1301/);
  const k = org({ customAccounts: [{ code: '5501', name: 'خاص', kind: 'asset' }] }), same = org({ customAccounts: [{ code: '5501', name: 'خاص', kind: 'exp' }] }), on = { purchaseCfg: { perpetualFrom: '2026-01' } };
  assert.match(E.coaClashNew(k, { ...k, ...on }), /5501/); assert.equal(E.coaClashNew(same, { ...same, ...on }), '', 'ميزة نظامية بالنوع نفسه لا تُمنع');
});
test('الوضع الافتراضي وبنك الفرع المربوط بحساب مخصّص بلا تعارض', () => { assert.equal(coaClashes(org(), E.buildAccounting(org(), {}).accounts).size, 0); const o = org({ customAccounts: [{ code: '1211', name: 'بنكي', kind: 'asset' }], branches: [{ id: 'b1', name: 'ف', bankAcc: '1211' }] }); assert.equal(coaClashes(o, E.buildAccounting(o, {}).accounts).size, 0); });
test('COA-08: الحالة من الدليل لا من الحقل — حالة مزوّرة لا تعني اعتمادًا', () => {
  assert.equal(coaReqState({}, { id: 'r', st: 'ok' }), 'pending'); assert.equal(coaReqState({ customAccounts: [{ code: '6', req: 'r' }] }, { id: 'r', st: 'pending' }), 'ok'); assert.equal(coaReqState({}, { id: 'r', st: 'no' }), 'no');
});
test('COA-08: فحص الطلب', () => {
  const n = { code: '6105', name: 'تسويق', kind: 'exp', reason: 'حملة رمضان' }, e = (x, a, p) => coaNewErr({ ...n, ...x }, a, p, true); assert.equal(e({}), ''); assert.match(e({ code: 'ا' }), /الرمز/); assert.match(e({ name: ' ' }), /أدخل/); assert.match(e({ kind: 'z' }), /نوع/); assert.match(e({ reason: '' }), /سبب/); assert.match(e({}, [{ code: '6105' }]), /مستعمل/); assert.equal(e({}, [{ code: '6105', susp: true }]), ''); assert.match(e({}, [], [{ code: '6105' }]), /معلّق/);
});
