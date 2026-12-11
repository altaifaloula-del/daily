/** v56.116 — إلغاء دفعة مورد وتعديلها (المرحلة 1): معطّل افتراضيًا، للمالك بسبب إلزامي، يُبقي السجل ظاهرًا، يضبط paidAmount، لا يمس الدفاتر إلا بما أُلغي، ويرفض غير البسيط والفترة المقفلة. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const OWN = { id: 'o1', name: 'المالك', role: 'system_admin' }, ACC = { id: 'a1', name: 'المحاسب', role: 'accountant' };
const org = (x = {}) => ({ company: { name: 't' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: false }, suppliers: [{ id: 's1', name: 'أ' }], ...x });
const pay = (x = {}) => ({ id: 'p1', amount: 400, date: '2026-12-01', fund: '1201', by: 'م', at: '2026-12-01T09:00:00Z', ...x });
const inv = (x = {}) => ({ id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 1000, date: '2026-11-01', paidAmount: 400, payments: [pay()], ...x });
const bal = (o, d, code) => Math.round(E.buildAccounting(o, d).entries.reduce((t, e) => t + (e.lines || []).filter(l => l.code === code).reduce((a, l) => a + l.debit - l.credit, 0), 0) * 100) / 100;
const AT = '2026-12-07T08:00:00Z';

test('معطّل افتراضيًا', () => { assert.equal(E.payVoidOn({}), false); assert.equal(E.payVoidOn(null), false); assert.equal(E.payVoidOn({ payVoid: { on: true } }), true); });

test('الضوابط: للمالك فقط، سبب إلزامي، فاتورة/دفعة موجودة، ولا إلغاء مرتين', () => {
  const d = { invoices: [inv()] };
  assert.match(E.payVoidCheck(org(), d, 'i1', 'p1', ACC, 'خطأ إدخال'), /للمالك/); assert.match(E.payVoidCheck(org(), d, 'i1', 'p1', null, 'خطأ إدخال'), /للمالك/);
  assert.match(E.payVoidCheck(org(), d, 'i1', 'p1', OWN, ''), /سبب الإلغاء إلزامي/); assert.match(E.payVoidCheck(org(), d, 'i1', 'p1', OWN, '  '), /سبب الإلغاء إلزامي/); assert.match(E.payVoidCheck(org(), d, 'i1', 'p1', OWN, 'ab'), /سبب الإلغاء إلزامي/);
  assert.match(E.payVoidCheck(org(), d, 'zz', 'p1', OWN, 'خطأ إدخال'), /الفاتورة غير موجودة/); assert.match(E.payVoidCheck(org(), d, 'i1', 'zz', OWN, 'خطأ إدخال'), /الدفعة غير موجودة/);
  assert.equal(E.payVoidCheck(org(), d, 'i1', 'p1', OWN, 'خطأ إدخال'), '');
  const once = E.payVoidApply(org(), d, 'i1', 'p1', OWN, 'خطأ إدخال', AT); assert.ok(once.next);
  assert.match(E.payVoidApply(org(), once.next, 'i1', 'p1', OWN, 'خطأ إدخال', AT).err, /غير موجودة أو أُلغيت/, 'لا إلغاء مرتين');
});

test('الإلغاء: الدفعة تُنقل إلى voidedPayments بالسبب ومن ألغاها ومتى، paidAmount يُنقَص، المتبقي يعود، والفاتورة الأخرى لا تتأثر', () => {
  const d = { invoices: [inv(), inv({ id: 'i2', invoiceNo: 'B-1', paidAmount: 0, payments: undefined })] }; const snap = JSON.stringify(d);
  const r = E.payVoidApply(org(), d, 'i1', 'p1', OWN, 'دُفعت بالخطأ', AT); assert.equal(JSON.stringify(d), snap, 'المدخل لا يتغير');
  const i = r.next.invoices.find(x => x.id === 'i1');
  assert.deepEqual(i.payments, []); assert.equal(i.paidAmount, 0);
  assert.equal(i.voidedPayments.length, 1); const v = i.voidedPayments[0];
  assert.equal(v.id, 'p1'); assert.equal(v.amount, 400); assert.equal(v.voidedBy, 'المالك'); assert.equal(v.voidedById, 'o1'); assert.equal(v.voidedAt, AT); assert.equal(v.voidReason, 'دُفعت بالخطأ');
  assert.equal(E.invPaidSum(i), 0); assert.equal(E.invOpenRem(i, E.invRemCtx(r.next)), 1000, 'المتبقي يعود كاملًا');
  assert.deepEqual(r.next.invoices.find(x => x.id === 'i2'), d.invoices[1], 'الأخرى كما هي');
});

test('الدفاتر: الإلغاء يزيل أثر الدفعة وحدها (بنك 1201 وذمم 2101 بمقدار 400) والقيود متوازنة', () => {
  const o = org(), d = { invoices: [inv()], cashVouchers: [] }, r = E.payVoidApply(o, d, 'i1', 'p1', OWN, 'دُفعت بالخطأ', AT);
  const dBank = Math.round((bal(o, r.next, '1201') - bal(o, d, '1201')) * 100) / 100, dAp = Math.round((bal(o, r.next, '2101') - bal(o, d, '2101')) * 100) / 100;
  assert.equal(dBank, 400, 'البنك: عاد 400 (كان خرج بالدفعة)'); assert.equal(dAp, -400, 'ذمم الموردين 2101 (رصيدها دائن): زادت 400 — الرصيد مدين−دائن صار أسالب بـ400 لأن الدفعة التي كانت تخفضها أُلغيت');
  E.buildAccounting(o, r.next).entries.forEach(e => assert.ok(e.balanced !== false, 'قيد غير متوازن: ' + JSON.stringify(e.id)));
});

test('paidAmount مع سداد قديم وسند صرف: يُنقَص بمبلغ الدفعة المباشرة فقط، والقديم والسند لا يتأثران', () => {
  const legacy = { id: 'legacy', amount: 300, date: '2026-11-05', fund: '' };
  const d = { invoices: [inv({ amount: 2000, paidAmount: 400, payments: [legacy, pay({ id: 'p1', amount: 100 }), pay({ id: 'pc', amount: 600, cv: 'PV-1' })] })] };
  const before = d.invoices[0], r = E.payVoidApply(org(), d, 'i1', 'p1', OWN, 'خطأ', AT), after = r.next.invoices[0];
  assert.equal(after.paidAmount, 300, '400 − 100'); assert.deepEqual(after.payments.map(x => x.id), ['legacy', 'pc']);
  assert.equal(Math.round((E.invPaidSum(before) - E.invPaidSum(after)) * 100) / 100, 100, 'المسدَّد نقص 100 بالضبط');
});

test('المرحلة 1: ترفض (فشل آمن) سند الصرف، العملة الأجنبية، الاستقطاع، الخصم المرتبط، الإشعار الدائن، والفترة المقفلة', () => {
  const chk = (invoices, o = org(), id = 'p1') => E.payVoidCheck(o, { invoices }, 'i1', id, OWN, 'خطأ إدخال');
  assert.match(chk([inv({ payments: [pay({ cv: 'PV-1' })] })]), /سند صرف/);
  assert.match(chk([inv({ payments: [pay({ fc: 100, rate: 3.75 })] })]), /عملة أجنبية/); assert.match(chk([inv({ cur: 'USD', payments: [pay()] })]), /عملة أجنبية/);
  assert.match(chk([inv({ payments: [pay({ wht: 20 })] })]), /استقطاع/); assert.match(chk([inv({ payments: [pay({ paid: 380 })] })]), /استقطاع|عملة/);
  assert.match(chk([inv(), { id: 'dn1', appliesTo: 'i1', disc: true, creditNote: true, amount: -50 }]), /خصم تعجيل/);
  assert.equal(chk([inv(), { id: 'dn2', appliesTo: 'i1', creditNote: true, amount: -50 }]), '', 'إشعار عادي (ليس خصم تعجيل) لا يمنع');
  assert.match(chk([inv({ creditNote: true })]), /إشعار دائن/);
  assert.match(chk([inv()], org({ periodLocks: { lockedThrough: '2026-12' } })), /مقفل/); assert.equal(chk([inv()], org({ periodLocks: { lockedThrough: '2026-11' } })), '', 'فترة أقدم من الدفعة: مسموح');
});

test('مراجعة مستقلة: لا إلغاء داخل تسوية بنكية معتمدة لحساب الدفعة، ولا دفعة بلا معرّف أو «legacy»، ولا حذف فاتورة عليها دفعات ملغاة', () => {
  const chk = (d, id = 'p1') => E.payVoidCheck(org(), d, 'i1', id, OWN, 'خطأ إدخال');
  const rec = (date, acc) => ({ bankRecs: [{ id: 'r1', date, ...(acc ? { acc } : {}) }] });
  assert.match(chk({ invoices: [inv()], ...rec('2026-12-31') }), /تسوية بنكية معتمدة/, 'التسوية حتى 12-31 والدفعة 12-01');
  assert.match(chk({ invoices: [inv()], ...rec('2026-12-01', '1201') }), /تسوية بنكية معتمدة/, 'يوم التسوية نفسه');
  assert.equal(chk({ invoices: [inv()], ...rec('2026-11-30') }), '', 'الدفعة بعد آخر تسوية: مسموح');
  assert.equal(chk({ invoices: [inv()], ...rec('2026-12-31', '1202') }), '', 'تسوية لحساب بنكي آخر: لا تمنع');
  assert.equal(chk({ invoices: [inv()] }), '', 'بلا تسويات: مسموح');
  assert.match(E.payVoidCheck(org(), { invoices: [inv()] }, 'i1', undefined, OWN, 'خطأ إدخال'), /غير محدَّدة/); assert.match(E.payVoidCheck(org(), { invoices: [inv()] }, 'i1', '', OWN, 'خطأ إدخال'), /غير محدَّدة/);
  assert.match(E.payVoidCheck(org(), { invoices: [inv({ payments: [pay({ id: 'legacy' })] })] }, 'i1', 'legacy', OWN, 'خطأ إدخال'), /سداد قديم مجمّع/);
  const src = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8'); const i = src.indexOf('const delInv = async (inv) => {'); const b = src.slice(i, i + 900);
  assert.match(b, /\(inv\.voidedPayments \|\| \[\]\)\.length\) return say\(/); assert.ok(b.indexOf('voidedPayments') < b.indexOf('periodLocked(org, d0)'), 'قبل بقية الفحوص');
});

test('مراجعة مستقلة 2: التاريخ والحساب الفعليان كالقيد — دفعة بلا تاريخ تأخذ تاريخ الفاتورة (فترة مقفلة/تسوية)، وحساب غير موجود في الدليل يُفحص على 1201', () => {
  const noDate = { invoices: [inv({ date: '2026-10-15', payments: [pay({ date: undefined })] })] };
  assert.match(E.payVoidCheck(org({ periodLocks: { lockedThrough: '2026-10' } }), noDate, 'i1', 'p1', OWN, 'خطأ إدخال'), /مقفل/, 'بلا تاريخ ⇒ تاريخ الفاتورة 10-15 في فترة مقفلة');
  assert.match(E.payVoidCheck(org(), { ...noDate, bankRecs: [{ id: 'r1', date: '2026-10-31' }] }, 'i1', 'p1', OWN, 'خطأ إدخال'), /تسوية بنكية معتمدة/, 'بلا تاريخ ⇒ يُفحص على تاريخ الفاتورة');
  assert.equal(E.payVoidCheck(org(), noDate, 'i1', 'p1', OWN, 'خطأ إدخال'), '', 'بلا قفل ولا تسوية: مسموح');
  const ghost = { invoices: [inv({ payments: [pay({ fund: '9999' })] })], bankRecs: [{ id: 'r1', date: '2026-12-31', acc: '1201' }] };
  assert.match(E.payVoidCheck(org(), ghost, 'i1', 'p1', OWN, 'خطأ إدخال'), /تسوية بنكية معتمدة للحساب 1201/, 'حساب 9999 غير موجود ⇒ القيد على 1201 فيُفحص عليه');
  assert.match(E.payVoidCheck(org(), { invoices: [inv({ date: '', createdAt: '', dueDate: '', payments: [pay({ date: undefined })] })] }, 'i1', 'p1', OWN, 'خطأ إدخال'), /تاريخ الدفعة غير معروف/);
});

test('v56.118 تاريخ الدفعة المختار: يُفحص (صيغة، قفل، قبل الفاتورة، تسوية بنكية بحساب القيد)، والافتراضي لا يُفحص', () => {
  const o = org(), i = inv({ date: '2026-11-01', payments: [] }), chk = (d, fund, date, org2 = o) => E.payDateCheck(org2, d, i, fund, date);
  const d0 = { invoices: [i] };
  assert.equal(chk(d0, '1201', '2026-11-20'), '', 'تاريخ سليم');
  assert.match(chk(d0, '1201', '20/11/2026'), /غير صالح/); assert.match(chk(d0, '1201', ''), /غير صالح/); assert.match(chk(d0, '1201', '2026-02-31'), /غير صالح/, 'يوم غير موجود'); assert.match(chk(d0, '1201', '2026-13-01'), /غير صالح/);
  assert.match(chk(d0, '1201', '2026-10-31'), /قبل تاريخ الفاتورة/, 'قبل الفاتورة 11-01'); assert.equal(chk(d0, '1201', '2026-11-01'), '', 'يوم الفاتورة نفسه مسموح');
  assert.match(chk(d0, '1201', '2026-11-20', org({ periodLocks: { lockedThrough: '2026-11' } })), /مقفل/);
  const rec = (date, acc) => ({ invoices: [i], bankRecs: [{ id: 'r1', date, ...(acc ? { acc } : {}) }] });
  assert.match(chk(rec('2026-11-30'), '1201', '2026-11-20'), /تسوية بنكية معتمدة/); assert.match(chk(rec('2026-11-20'), '1201', '2026-11-20'), /تسوية بنكية معتمدة/, 'يوم التسوية نفسه');
  assert.equal(chk(rec('2026-11-30'), '1201', '2026-12-01'), '', 'بعد آخر تسوية'); assert.equal(chk(rec('2026-11-30', '1202'), '1201', '2026-11-20'), '', 'تسوية حساب آخر لا تمنع');
  assert.match(chk(rec('2026-11-30'), '9999', '2026-11-20'), /للحساب 1201/, 'مصدر غير موجود في الدليل ⇒ 1201');
  assert.equal(chk(d0, '1101', '2026-12-30'), '', 'تاريخ مستقبلي: لا قاعدة (كسندات الصرف)');
});
test('v56.118 الربط في Suppliers.jsx: الحقل بالمفتاح فقط، الفحص على النسخة الأحدث داخل commit، و«تعديل» يحمل تاريخ الدفعة الأصلي', () => {
  const src = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(src, /payVoidOn\(org\) && <Field label="تاريخ الدفعة">/); assert.match(src, /const pdate0 = payVoidOn\(org\) && payDate \? payDate : today\(\)/);
  assert.match(src, /payVoidOn\(org\) && payDate \? payDateCheck\(org, d, li, payFund, payDate\) : ''/); assert.match(src, /date: String\(p\.date \|\| ''\)\.slice\(0, 10\) \}\);/); assert.match(src, /setPayDate\(copyReq\.date \|\| ''\)/);
  const j = src.indexOf('let cpErr = \'\';'); const cb = src.slice(j, j + 900); assert.match(cb, /payDateCheck\(org, d, inv, payFund, payDate\)/); assert.ok(cb.indexOf('payDateCheck(org, d') < cb.indexOf('closingPayStale(org, d'), 'السداد المركزي: فحص التاريخ على أحدث نسخة داخل commit');
});
