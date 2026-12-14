/**
 * v56.248 — حارس الإقفال (AC-3 وAC-4 من مراجعة 2026-12-14، قرار المجلس واعتماد المالك: يسري للجميع بلا مفتاح).
 * AC-4: قفل الشهر يُمنع دائمًا بقيد غير متوازن، أو قيد يدوي معلّق، أو سند/أمر صرف معلّق، أو رصيد 9999 أو رمز غير معرّف.
 * AC-3: إقفال السنة (الحفظ والاعتماد) يقفل الفترات حتى شهره في الإجراء نفسه وبعد موانع القفل كلها.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], taxCfg: { enabled: false }, ...x });
const je = (id, date, lines, x = {}) => ({ id, date, status: 'posted', memo: 'اختبار', lines, ...x });
const L = (code, debit, credit) => ({ code, debit, credit });

test('AC-4 (قبل الإصلاح): قائمة الإقفال المطفأة لا تمنع شيئًا — هذه هي الثغرة', () => {
  const ops = { journalManual: [je('p', '2026-10-05', [L('1101', 100, 0), L('4101', 0, 100)], { status: 'pending' }), je('s', '2026-10-06', [L('9999', 50, 0), L('1101', 0, 50)])] };
  const A = E.buildAccounting(org(), ops);
  assert.equal(E.closeLockBlock(org(), A, ops, '2026-10', '2026-09'), '', 'الدالة القديمة وحدها لا تمنع');
});

test('AC-4: كل مانع دائم بلا مفتاح يمنع القفل وحده، وبعد التصحيح يُقبل', () => {
  const ok = { journalManual: [je('a', '2026-10-03', [L('1101', 1000, 0), L('4101', 0, 1000)])] };
  assert.equal(E.closeHardBlock(E.buildAccounting(org(), ok), ok, '2026-10', '2026-09'), '', 'شهر سليم');
  // قيد معلّق
  const pj = { journalManual: [...ok.journalManual, je('p', '2026-10-05', [L('1101', 100, 0), L('4101', 0, 100)], { status: 'pending' })] };
  assert.match(E.closeHardBlock(E.buildAccounting(org(), pj), pj, '2026-10', '2026-09'), /1 قيد يدوي ينتظر الاعتماد/);
  // رصيد 9999 بمبلغ 50
  const su = { journalManual: [...ok.journalManual, je('s', '2026-10-06', [L('9999', 50, 0), L('1101', 0, 50)])] };
  assert.match(E.closeHardBlock(E.buildAccounting(org(), su), su, '2026-10', '2026-09'), /حتى 2026-10: 9999 = 50/);
  // إعادة التصنيف تصفّر 9999 ⇒ يُقبل
  const su2 = { journalManual: [...su.journalManual, je('r', '2026-10-20', [L('5401', 50, 0), L('9999', 0, 50)])] };
  assert.equal(E.closeHardBlock(E.buildAccounting(org(), su2), su2, '2026-10', '2026-09'), '');
  // سند صرف معلّق، وأمر صرف معلّق
  const cv = { ...ok, cashVouchers: [{ id: 'v', date: '2026-10-08', status: 'pending', amount: 10 }] };
  assert.match(E.closeHardBlock(E.buildAccounting(org(), ok), cv, '2026-10', '2026-09'), /1 سند صرف أو أمر صرف/);
  const ds = { ...ok, disbursements: [{ id: 'd', date: '2026-10-09', status: 'pending', amount: 10 }] };
  assert.match(E.closeHardBlock(E.buildAccounting(org(), ok), ds, '2026-10', '2026-09'), /1 سند صرف أو أمر صرف/);
});

test('AC-4: قيد غير متوازن (مدين 100 دائن 90) يمنع القفل', () => {
  const A = { entries: [{ id: 'x', date: '2026-10-04', balanced: false, lines: [L('1101', 100, 0), L('4101', 0, 90)] }], unknownCodes: [] };
  assert.match(E.closeHardBlock(A, {}, '2026-10', '2026-09'), /1 قيد غير متوازن/);
  // ومن محرك القيود الحقيقي
  const ops = { journalManual: [je('u', '2026-10-04', [L('1101', 100, 0), L('4101', 0, 90)])] };
  const RA = E.buildAccounting(org(), ops), e = RA.entries.find(x => x.lines.some(l => l.debit === 100));
  assert.equal(e.balanced, false, 'المحرك يوسم القيد غير المتوازن');
  assert.match(E.closeHardBlock(RA, ops, '2026-10', '2026-09'), /1 قيد غير متوازن/);
});

test('AC-4: النطاق — المعلّق داخل شهر مقفل أصلًا لا يمنع، وكل شهر غير مقفل حتى الهدف يُفحص بلا سقف', () => {
  const old = { journalManual: [je('p', '2026-08-05', [L('1101', 100, 0), L('4101', 0, 100)], { status: 'pending' })] };
  assert.equal(E.closeHardBlock(E.buildAccounting(org(), old), old, '2026-10', '2026-09'), '', 'معلّق في أغسطس المقفل');
  assert.match(E.closeHardBlock(E.buildAccounting(org(), old), old, '2026-10', '2026-07'), /قيد يدوي ينتظر/, 'أغسطس غير مقفل ⇒ يمنع');
  assert.match(E.closeHardBlock(E.buildAccounting(org(), old), old, '2026-10', ''), /قيد يدوي ينتظر/, 'لا قفل سابق ⇒ يفحص كل ما قبله');
  const later = { journalManual: [je('p', '2026-11-05', [L('1101', 100, 0), L('4101', 0, 100)], { status: 'pending' })] };
  assert.equal(E.closeHardBlock(E.buildAccounting(org(), later), later, '2026-10', '2026-09'), '', 'معلّق بعد الشهر المستهدف لا يمنع');
});

test('AC-4: فحوص قائمة الإقفال الاختيارية (مسودات الإغلاق) تبقى خلف المفتاح', () => {
  const ops = { closings: [{ id: 'c', branchId: 'b1', date: '2026-10-03', status: 'draft' }] };
  const A = E.buildAccounting(org(), ops);
  assert.equal(E.closeHardBlock(A, ops, '2026-10', '2026-09'), '');
  assert.equal(E.closeLockBlock(org(), A, ops, '2026-10', '2026-09'), '');
});

test('AC-3: بعد قفل شهر نهاية السنة، قيد متأخر بتاريخ داخلها يرفضه الحارس المركزي فلا تتغير الأرباح المبقاة', () => {
  const base = { journalManual: [je('r', '2025-06-10', [L('1101', 1000, 0), L('4101', 0, 1000)]), je('x', '2025-07-10', [L('5401', 600, 0), L('1101', 0, 600)])] };
  const ye = { yearEnd: { enabled: true, closeDate: '2025-12-31' } };
  const bal = (o, ops, c) => { const a = E.buildAccounting(o, ops).accounts.find(x => x.code === c); return a ? Math.round(a.balance * 100) / 100 : 0; };
  const o1 = org({ ...ye, periodLocks: { lockedThrough: '2025-12' } });
  assert.equal(bal(o1, base, '3201'), 400, 'صافي 400 إلى الأرباح المبقاة');
  const late = { journalManual: [...base.journalManual, je('l', '2025-12-20', [L('5401', 100, 0), L('1101', 0, 100)])] };
  assert.equal(E.lockedLedgerChanged(o1, base, o1, late), true, 'مقفل ⇒ يُرفض');
  // دون قفل (السلوك قبل الإصلاح): القيد نفسه يمر ويغيّر 3201 من 400 إلى 300 بصمت
  const o0 = org({ ...ye, periodLocks: { lockedThrough: '2025-11' } });
  assert.equal(E.lockedLedgerChanged(o0, base, o0, late), false);
  assert.equal(bal(o0, late, '3201'), 300);
});

test('AC-3: حفظ إقفال السنة واعتماده يمرّان بموانع القفل ويقفلان الفترات في الحفظ نفسه (فحص المصدر)', () => {
  const src = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  const body = (name) => { const i = src.indexOf('const ' + name + ' = async'); assert.ok(i > 0, name); return src.slice(i, src.indexOf('\n  };\n', i)); };
  const y = body('yeLockAndSave');
  assert.match(y, /lockGate\(ym, o2\)/, 'كل موانع القفل');
  assert.match(y, /opsrAck\(ym\)/, 'إقرار سجلات المخزون');
  assert.match(y, /periodLocks: \{ \.\.\.cur, lockedThrough: ym, log \}/, 'القفل في الحفظ نفسه');
  assert.match(body('saveYearEnd'), /yeLockAndSave\(cd,/);
  assert.match(body('approveYearEnd'), /yeLockAndSave\(cd,/);
  const g = body('doLock'); assert.match(g, /lockGate\(m\)/);
  assert.match(src.slice(src.indexOf('const lockGate'), src.indexOf('const opsrAck')), /closeHardBlock\(A, ops, m, plCfg\.lockedThrough, o\)/);   // v56.251: ومعه المنشأة لفحص موضع بنود المصروفات
});

test('AC-4 (بعد المراجعة المستقلة): رمز غير معرّف، وأمر صرف بتاريخ تسليم النقد وحده، وقيد معلّق بلا تاريخ، ورصيد كل رمز وحده', () => {
  const uk = { journalManual: [je('k', '2026-10-06', [L('1199', 70, 0), L('1101', 0, 70)])] };
  const A1 = E.buildAccounting(org(), uk); assert.ok((A1.unknownCodes || []).includes('1199'));
  assert.match(E.closeHardBlock(A1, uk, '2026-10', '2026-09'), /1199 = 70/);
  const ok = E.buildAccounting(org(), {});
  assert.match(E.closeHardBlock(ok, { disbursements: [{ id: 'd', date: '2026-11-02', cashAt: '2026-10-20', status: 'pending', amount: 5 }] }, '2026-10', '2026-09'), /أمر صرف/, 'سُلّم نقده في أكتوبر');
  assert.equal(E.closeHardBlock(ok, { disbursements: [{ id: 'd', date: '2026-11-02', status: 'pending', amount: 5 }] }, '2026-10', '2026-09'), '', 'بعد الشهر وبلا تسليم');
  assert.match(E.closeHardBlock(ok, { journalManual: [{ id: 'x', date: '', status: 'pending', lines: [] }] }, '2026-10', '2026-09'), /قيد يدوي ينتظر/, 'بلا تاريخ ⇒ يمنع');
  const pm = { journalManual: [je('a', '2026-10-06', [L('9999', 50, 0), L('1101', 0, 50)]), je('b', '2026-10-07', [L('1101', 50, 0), L('1199', 0, 50)])] };
  const msg = E.closeHardBlock(E.buildAccounting(org(), pm), pm, '2026-10', '2026-09');
  assert.match(msg, /9999 = 50(،|$| )/); assert.match(msg, /1199 = -50/, 'كل رمز وحده ولا «صفر» مضلِّل');
});

test('AC-3 (بعد المراجعة المستقلة): إقفال السنة لا يخفّض قفلًا أحدث كتبه مستخدم آخر (فحص المصدر)', () => {
  const src = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  const y = src.slice(src.indexOf('const yeLockAndSave = async'), src.indexOf('const saveYearEnd = async'));
  assert.match(y, /if \(cur\.lockedThrough && cur\.lockedThrough >= ym\) return out;/);
  assert.ok(y.indexOf('cur.lockedThrough >= ym') < y.indexOf('lockedThrough: ym, log'));
});
