/**
 * v56.279 — نقطة البيع للمعارض، المرحلة 3 (قرار المالك 2026-12-15: «تزويد الشبكة اجعل اكثر من خيار متاح للتسجيل»).
 * سجل أجهزة الشبكة لكل فرع من أكثر من مزوّد. معطّل افتراضيًا (org.posCfg.terminals). بيانات اصطناعية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { POS_TERM_PROVIDERS, posTermOn, posTermProvName, posBranchTerms, posTermsErr, posTermPayFields, posTermApply, posTermTotals, posTermTid } from '../pos-terminals.js';

let E;
before(async () => { E = await buildEngine(); });

const T = [{ tid: '11110001', branchId: 'b1', prov: 'geidea' }, { tid: '22220002', branchId: 'b1', prov: 'other', provName: 'بنك تجريبي', label: 'الكاشير 2' }, { tid: '33330003', branchId: 'b2', prov: 'rajhi' }, { tid: '44440004', branchId: 'b1', prov: 'snb', active: false }];
const ON = { posCfg: { terminals: true, cardTerms: T }, cardTerminals: [{ tid: '0001', branchId: 'b1' }] };

test('معطّل افتراضيًا: لا يتغيّر شيء', () => {
  assert.equal(posTermOn({}), false);
  const parts = [{ m: 'card', amount: '50' }];
  assert.deepEqual(posTermApply({ posCfg: { cardTerms: T } }, 'b1', parts), { parts, err: '' });
});

test('القائمة قابلة للتوسعة وفيها «مزوّد آخر» باسم حر', () => {
  assert.ok(POS_TERM_PROVIDERS.length >= 10);
  assert.ok(POS_TERM_PROVIDERS.some(p => p.k === 'other'));
  assert.equal(new Set(POS_TERM_PROVIDERS.map(p => p.k)).size, POS_TERM_PROVIDERS.length);
  assert.equal(posTermProvName(T[1]), 'بنك تجريبي');
  assert.equal(posTermProvName(T[0]), 'جيديا (Geidea)');
});

test('أجهزة الفرع الفعّالة فقط', () => {
  assert.deepEqual(posBranchTerms(ON, 'b1').map(t => t.tid), ['11110001', '22220002']);
  assert.deepEqual(posBranchTerms(ON, 'b2').map(t => t.tid), ['33330003']);
});

test('فحص السجل: الرقم والتكرار والفرع والمزوّد', () => {
  assert.equal(posTermsErr(T), '');
  assert.match(posTermsErr([{ tid: '', branchId: 'b1', prov: 'geidea' }]), /رقم الجهاز/);
  assert.match(posTermsErr([{ tid: '12', branchId: 'b1', prov: 'geidea' }]), /من 4 إلى 24/);
  assert.match(posTermsErr([T[0], { ...T[0], branchId: 'b2' }]), /مكرر/);
  assert.match(posTermsErr([{ tid: '55550005', prov: 'geidea' }]), /فرع/);
  assert.match(posTermsErr([{ tid: '55550005', branchId: 'b1' }]), /مزوّد/);
  assert.match(posTermsErr([{ tid: '55550005', branchId: 'b1', prov: 'other' }]), /اسم المزوّد/);
  assert.equal(posTermTid(' ١٢٣٤ ab '), '1234AB');
});

test('جهاز واحد يُعبَّأ تلقائيًا، وأكثر من جهاز يلزم الاختيار، والنقد لا يتأثر', () => {
  const r2 = posTermApply(ON, 'b2', [{ m: 'card', amount: '30' }, { m: 'cash', amount: '20' }]);
  assert.equal(r2.err, '');
  assert.deepEqual(r2.parts[0], { m: 'card', amount: '30', tid: '33330003', prov: 'rajhi', provName: 'مصرف الراجحي' });
  assert.deepEqual(r2.parts[1], { m: 'cash', amount: '20' });
  assert.match(posTermApply(ON, 'b1', [{ m: 'card', amount: '30' }]).err, /اختر جهاز الشبكة/);
  const ok = posTermApply(ON, 'b1', [{ m: 'card', amount: '30', tid: '22220002' }]);
  assert.equal(ok.err, ''); assert.equal(ok.parts[0].provName, 'بنك تجريبي');
  assert.match(posTermApply(ON, 'b1', [{ m: 'card', amount: '30', tid: '44440004' }]).err, /اختر/, 'جهاز موقوف لا يُقبل');
  assert.deepEqual(posTermApply(ON, 'b9', [{ m: 'card', amount: '30' }]).parts, [{ m: 'card', amount: '30' }], 'فرع بلا أجهزة كما كان');
});

test('منفصل عن إسنادات تسوية الشبكة: السجل في posCfg ويصل الفروع معه، وتسوية الشبكة لا تتغيّر', () => {
  assert.deepEqual(posBranchTerms({ posCfg: { terminals: true }, cardTerminals: [{ tid: '0001', branchId: 'b1' }] }, 'b1'), []);
  assert.equal(E.dirOf(ON).posCfg.cardTerms.length, 4);
  assert.equal(E.dirOf(ON).cardTerminals, undefined);
});
test('دفعة شبكة بلا مبلغ (صف التقسيم الفارغ) لا تطلب جهازًا', () => {
  assert.equal(posTermApply(ON, 'b1', [{ m: 'cash', amount: '50' }, { m: 'card', amount: '' }]).err, '');
});

test('مجاميع الشبكة لكل جهاز (المرتجع بالسالب، الملغاة مستبعدة)', () => {
  const orders = [
    { payments: [{ m: 'card', amount: 100, ...posTermPayFields(T[0]) }, { m: 'cash', amount: 5 }] },
    { payments: [{ m: 'card', amount: 40.5, ...posTermPayFields(T[0]) }] },
    { kind: 'return', payments: [{ m: 'card', amount: -20, ...posTermPayFields(T[0]) }] },
    { status: 'void', payments: [{ m: 'card', amount: 999, ...posTermPayFields(T[0]) }] },
    { payments: [{ m: 'card', amount: 10 }] },
  ];
  const r = posTermTotals(orders);
  assert.deepEqual(r[0], { tid: '11110001', provName: 'جيديا (Geidea)', n: 3, amount: 120.5 });
  assert.deepEqual(r[1], { tid: '', provName: '', n: 1, amount: 10 });
});

test('الإيصال يذكر المزوّد وآخر 4 أرقام من الجهاز، وبلا جهاز كما كان', () => {
  const o = { no: 'ف1', at: '2026-12-15T10:00:00Z', lines: [{ name: 'سجاد', qty: 1, price: 100 }], total: 100, vat: 13.04, net: 86.96, payments: [{ m: 'card', amount: 100, ...posTermPayFields(T[0]) }] };
  const h = E.posReceiptHtml({ company: { name: 'منشأة تجريبية' } }, o, { name: 'فرع' });
  assert.match(h, /شبكة — جيديا \(Geidea\) \(0001\)/);
  const h0 = E.posReceiptHtml({ company: { name: 'منشأة تجريبية' } }, { ...o, payments: [{ m: 'card', amount: 100 }] }, { name: 'فرع' });
  assert.doesNotMatch(h0, /Geidea/);
});

test('الواجهة: الإعداد لمسؤول النظام، واختيار الجهاز في الدفع', () => {
  const st = fs.readFileSync(new URL('../mods/pos/PosSettings.jsx', import.meta.url), 'utf8');
  assert.match(st, /canCredit && <label[^>]*><input type="checkbox" aria-label="أجهزة الشبكة لكل فرع" data-postermcfg/);
  assert.match(st, /canCredit && \(tm \|\| c\.terminals != null\) \? \{ terminals: tm \}/);
  const app = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(app, /const TA = posTermApply\(org, br\.id, pay\.parts\); if \(TA\.err\) return say/);
  assert.match(app, /x\.m === 'card' && termsBr\.length > 1 && <Field label="جهاز الشبكة"/);
  assert.match(st, /\.\.\.\(termsOut \? \{ cardTerms: termsOut \} : \{\}\)/);
  assert.match(app, /posTermOn\(org\) && x\.m === 'card' && x\.tid/);
});
