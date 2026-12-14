/**
 * v56.249 — AC-1 (مراجعة 2026-12-14): موضع حساب المصروف في قائمة الدخل صريح لا بتخمين الاسم.
 * قرار المجلس واعتماد المالك: يسري للجميع، ولا يتغير أي رقم — التخمين يبقى قيمة العرض «مقترحًا» حتى يُعتمد في org.accCls.
 * أرقام القبول: مبيعات 10,000 ومصروف 3,000 على 5101.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org = (cat, x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], taxCfg: { enabled: false }, expenseCats: [{ id: 'c1', n: cat, acc: '5101', taxable: false }], ...x });
const L = (code, debit, credit) => ({ code, debit, credit });
const ops = (d = '2026-11-10') => ({ journalManual: [
  { id: 's', date: d, status: 'posted', memo: 'مبيعات', lines: [L('1101', 10000, 0), L('4101', 0, 10000)] },
  { id: 'e', date: d, status: 'posted', memo: 'مصروف', lines: [L('5101', 3000, 0), L('1101', 0, 3000)] }] });
const gross = (o, p = ops()) => { const A = E.buildAccounting(o, p), a = A.accounts.find(x => x.code === '5101'); return { cogs: E.isCogsAcc ? E.isCogsAcc(a) : null, A, a }; };
const GP = (o, p = ops()) => { const A = E.buildAccounting(o, p), L = E.isLayout(A.accounts, a => a.balance); assert.equal(L.net, 7000, 'الصافي 7,000 دائمًا'); return { gp: L.gross, unconf: E.cogsUnconfirmed(A, o) }; };

test('AC-1: بلا تصنيف صريح — الأرقام كما هي اليوم حرفيًا، والحساب «مقترح غير مؤكد» بالاقتراح من اسمه', () => {
  const want = { 'لحوم': 7000, 'مواد التنظيف': 7000, 'ذبائح': 10000, 'تغليف وتعبئة': 10000, 'مشتريات مواد خام': 7000, 'نظافة ومستهلكات': 10000 };
  for (const [n, gp] of Object.entries(want)) {
    const r = GP(org(n)); assert.equal(r.gp, gp, n);
    const u = r.unconf.find(x => x.code === '5101'); assert.ok(u, n + ': غير مؤكد');
    assert.equal(u.sugg, gp === 7000 ? 'pur' : 'exp', n + ': الاقتراح = موضع العرض الحالي');
    assert.equal((r.unconf.find(x => x.code === '5199') || {}).sugg, 'exp', '5199 «مصروفات وردية غير مصنّفة» حساب منصة يُعتمد أيضًا (تشغيل)');
  }
});

test('AC-1: الاعتماد الصريح يحسم الموضع ولا يعتمد على الاسم بعده', () => {
  assert.equal(GP(org('مواد التنظيف', { accCls: { 5101: 'exp' } })).gp, 10000, 'مواد التنظيف تشغيل ⇒ مجمل 10,000');
  assert.equal(GP(org('ذبائح', { accCls: { 5101: 'pur' } })).gp, 7000, 'ذبائح تكلفة مبيعات ⇒ مجمل 7,000');
  assert.ok(!GP(org('ذبائح', { accCls: { 5101: 'pur' } })).unconf.some(x => x.code === '5101'), 'مؤكد');
  // بعد التأكيد: إعادة التسمية لا تقلب الموضع
  assert.equal(GP(org('ذبائح', { accCls: { 5101: 'pur' } })).gp, GP(org('لحوم', { accCls: { 5101: 'pur' } })).gp);
});

test('AC-1: الحارس المركزي — اعتماد المقترح لحساب له حركة في شهر مقفل يُقبل، والمخالف يُرفض، وإعادة التسمية بعد التأكيد تُقبل', () => {
  const lk = { periodLocks: { lockedThrough: '2026-11' } }, p = ops('2026-11-10');
  const a0 = org('لحوم', lk);
  assert.equal(E.lockedLedgerChanged(a0, p, org('لحوم', { ...lk, accCls: { 5101: 'pur' } }), p), false, 'اعتماد المقترح لا يغيّر شيئًا');
  assert.equal(E.lockedLedgerChanged(a0, p, org('لحوم', { ...lk, accCls: { 5101: 'exp' } }), p), true, 'المخالف يغيّر شهرًا مقفلًا ⇒ مرفوض');
  const c1 = org('لحوم', { ...lk, accCls: { 5101: 'pur' } });
  assert.equal(E.lockedLedgerChanged(c1, p, org('ذبائح', { ...lk, accCls: { 5101: 'pur' } }), p), false, 'بعد التأكيد إعادة التسمية مقبولة');
  assert.equal(E.lockedLedgerChanged(a0, p, org('ذبائح', lk), p), true, 'قبل التأكيد كانت إعادة التسمية تقلب التخمين ⇒ مرفوضة');
});

test('AC-1: الحسابات الثابتة وخارج 51xx والتبويب الصريح في الدليل المتقدم ليست «غير مؤكدة»', () => {
  const A = E.buildAccounting(org('لحوم'), ops());
  const u = E.cogsUnconfirmed(A, org('لحوم')).map(x => x.code);
  assert.ok(!u.some(c => E.COGS_FIXED.includes(c)), 'الثابتة');
  assert.ok(u.every(c => /^51/.test(c)), 'خارج 51xx برمزه');
  const v2 = org('لحوم', { coaV2: { on: true, meta: { 5101: { sub: 'opex' } } } });
  assert.deepEqual(E.cogsUnconfirmed(E.buildAccounting(v2, ops()), v2).map(x => x.code).filter(c => c === '5101'), [], 'تبويب صريح ⇒ مؤكد');
  const v2d = org('لحوم', { coaV2: { on: true, meta: {} } });
  assert.deepEqual(E.cogsUnconfirmed(E.buildAccounting(v2d, ops()), v2d).map(x => x.code).filter(c => c === '5101'), ['5101'], 'الافتراضي من الدليل ⇒ غير مؤكد');
});

test('AC-1 (v56.251، قرار المالك «يمنع»): حساب غير مؤكد حرّك الشهر يمنع القفل دائمًا، ويزول المنع بعد التأكيد، وبلا حركة لا يمنع', () => {
  const on = (x = {}) => org('لحوم', { closeList: { on: true, from: '2026-11' }, ...x });
  const p = ops('2026-11-10'), tasks = { closeTasks: ['cash', 'bank', 'apps', 'stock', 'vat'].map(k => ({ id: k, month: '2026-11', key: k, doneBy: 'أ', doneById: 'u1', doneAt: 'x', apBy: 'ب', apById: 'u2', apAt: 'y' })) };
  const P = { ...p, ...tasks };
  const chk = (o) => E.closeAutoChecks(E.buildAccounting(o, P), P, '2026-11', o).find(c => c.k === 'cogscls');
  const c0 = chk(on()); assert.ok(c0 && !c0.soft && c0.ok === false, 'فحص مانع في القائمة'); assert.match(c0.ar, /5101/);
  assert.match(E.closeLockBlock(on(), E.buildAccounting(on(), P), P, '2026-11', '2026-10'), /موضعه في قائمة الدخل/, 'القائمة المفعّلة تمنع');
  // المنع الدائم بلا قائمة الإقفال (closeHardBlock بالمنشأة)
  const off = org('لحوم'), Aoff = E.buildAccounting(off, p);
  assert.match(E.closeHardBlock(Aoff, p, '2026-11', '2026-10', off), /1 حساب مصروف حرّك الفترة وموضعه في قائمة الدخل غير مؤكد \(5101 لحوم\) — اعتمده من الإدارة ← بنود المصروفات/);
  assert.equal(E.closeHardBlock(Aoff, p, '2026-11', '2026-10'), '', 'بلا منشأة (المسار القديم) لا فحص');
  assert.equal(E.closeHardBlock(Aoff, p, '2026-11', '2026-11', off), '', 'الحركة داخل شهر مقفل أصلًا لا تمنع');
  assert.equal(E.closeHardBlock(Aoff, p, '2026-10', '2026-09', off), '', 'حركة بعد الشهر المطلوب قفله لا تمنع');
  const ok = on({ accCls: { 5101: 'pur' } });
  assert.equal(chk(ok), undefined, 'بعد التأكيد لا فحص');
  assert.equal(E.closeHardBlock(E.buildAccounting(ok, p), p, '2026-11', '2026-10', ok), '', 'بعد التأكيد يُقفل');
  assert.deepEqual(E.cogsUnconfirmedIn(E.buildAccounting(on(), P), on(), '2026-12'), [], 'لا حركة في ديسمبر');
});

test('AC-1: الواجهة — البند الجديد يلزمه الاختيار ويُكتب accCls في الحفظ نفسه، وزر اعتماد المقترح ووسم «تقدير» (فحص المصدر)', () => {
  const cp = fs.readFileSync(new URL('../mods/admin/CategoriesPanel.jsx', import.meta.url), 'utf8');
  assert.match(cp, /if \(isNew && needCls && !c\.cls\) return say\('اختر موضع البند في قائمة الدخل/);
  assert.match(cp, /accCls: \{ \.\.\.\(d\.accCls \|\| \{\}\), \[code\]: cls \}/);
  assert.match(cp, /data-cogscls-all/);
  const ac = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(ac, /data-cogscls-est/);
});
