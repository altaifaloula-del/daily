/**
 * v56.66 — تشخيص اختلاف الفواتير والسندات عن سجلاتها المحمية (قراءة فقط)، وضابط «المسدَّدة بسند صرف»،
 * والسجل الكشفي لإخفاق النسخ أو تخطّيه. كل الأرقام وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const inv = (id, extra) => ({ id, supplierId: 's1', supplierName: 'مورد', invoiceNo: 'T-' + id, date: '2026-11-10', amount: 115, vatAmt: 15, paidAmount: 0, lines: [{ itemId: 'i', qty: 2, price: 50 }], ...(extra || {}) });
const rec = (k, x, over) => ({ id: k + '_' + x.id, ...E.fdRecord(k, x), ...(over || {}) });
const pv = { id: 'v1', no: 'PV-1', kind: 'pv', date: '2026-11-12', amount: 115, fund: '1101', pm: 'cash', party: { t: 'sup', key: 'sup:s1', name: 'مورد' }, alloc: [{ id: 'a', no: 'T-a', amount: 115 }], by: 'أ', byId: 'a', at: '2026-11-12T10:00:00Z' };
const me = { name: 'ب', id: 'b', role: 'accountant' };

test('fdDiffFields: يجمّع المختلف حسب الحقول المختلفة مع أمثلة، ويقرأ الزائد من بياناته — ولا يغيّر المدخلات', () => {
  const base = ['a', 'b', 'c', 'd', 'e'].map(id => inv(id));
  const recs = [...base.map(x => rec('pi', x)), rec('pi', inv('gone', { invoiceNo: 'T-gone', amount: 230 }), { paid: 50 }), rec('si', { id: 'x', date: '2026-11-10' })];
  const now = [
    { ...base[0], jeNo: 'PJ-1', importNo: 'IMP-1' }, { ...base[1], jeNo: 'PJ-2', importNo: 'IMP-2' },   // ترقيم بعد الختم
    { ...base[2], expLines: [{ accCode: '5101', net: 100 }], reclass: { at: '2026-11-20' } },             // إعادة تصنيف
    { ...base[3], paidAmount: 50, payments: [{ amount: 50, date: '2026-11-12' }] },                        // سداد غير منسوخ
    base[4],                                                                                               // مطابق
  ];
  const snap = JSON.stringify([now, recs]);
  const g = E.fdDiffFields('pi', now, recs);
  assert.equal(JSON.stringify([now, recs]), snap, 'قراءة فقط');
  assert.deepEqual([g.differ, g.missing, g.extra.length], [4, 0, 1]);
  assert.deepEqual(g.groups.map(x => [x.n, x.fields]), [[2, ['importNo', 'jeNo']], [1, ['expLines', 'reclass']], [1, ['prog.paidAmount', 'prog.payments']]]);
  assert.deepEqual(g.groups[0].samples, ['T-a', 'T-b']);
  assert.deepEqual(g.extra[0], { id: 'gone', no: 'T-gone', date: '2026-11-10', amount: 230, paid: 50 });
  assert.equal(E.fdDiagSummary(g), '4 مختلفة: 2 بسبب [importNo، jeNo] فقط · 1 بسبب [expLines، reclass] فقط · 1 بسبب [السداد: paidAmount، السداد: payments] فقط');
  const rows = E.fdDiagRows({ pi: g });
  assert.equal(rows.length, 5); assert.deepEqual(rows[0], ['فواتير الموردين', 'مختلف', 'a', 'T-a', '2026-11-10', 115, 'importNo، jeNo']);
  assert.equal(rows[4][1], 'زائد (سجل بلا مستند)');
  // العيّنات حتى 10 فقط
  const many = Array.from({ length: 13 }, (_, k) => inv('m' + k));
  const gm = E.fdDiffFields('pi', many.map(x => ({ ...x, jeNo: 'J' })), many.map(x => rec('pi', x)));
  assert.deepEqual([gm.groups.length, gm.groups[0].n, gm.groups[0].samples.length], [1, 13, 10]);
});

test('fdDiffFields: التاريخ والبصمة وترتيب الحقول والسجل غير المقروء تُسمّى صراحة', () => {
  const x = inv('a');
  const g1 = E.fdDiffFields('pi', [{ ...x, date: '2026-11-11' }], [rec('pi', x)]);
  assert.deepEqual(g1.rows[0].fields, ['date', '(date)']);
  const r = rec('pi', x); const g2 = E.fdDiffFields('pi', [x], [{ ...r, digest: 'bad' }]);
  assert.deepEqual(g2.rows[0].fields, ['(digest)']);
  const { invoiceNo, ...rest } = x; const reordered = { invoiceNo, ...rest };
  assert.deepEqual(E.fdDiffFields('pi', [reordered], [rec('pi', x)]).rows[0].fields, ['(order)']);
  assert.deepEqual(E.fdDiffFields('pi', [x], [{ ...r, data: '{bad', digest: E.sha256Hex('{bad') }]).rows[0].fields, ['(data)']);
  assert.deepEqual(E.fdDiffFields('pi', [x], [r]), { kind: 'pi', differ: 0, missing: 0, rows: [], groups: [], extra: [] }, 'المتطابق بلا تشخيص');
  assert.equal(E.fdDiagSummary(E.fdDiffFields('pi', [x], [r])), '');
  assert.equal(E.fdDiffFields('cv', [{ id: 'v1', no: 'PV-1', date: '2026-11-10', amount: 5, note: 'ب' }], [rec('cv', { id: 'v1', no: 'PV-1', date: '2026-11-10', amount: 5, note: 'أ' })]).groups[0].fields.join(), 'note');
});

test('ضابط: سند الصرف يضيف دفعة دون paidAmount — invPaidSum وfdPaid يحتسبانها', () => {
  const i = inv('a');
  const d = E.applyCashVoucher({ invoices: [i], cashVouchers: [] }, pv, me);
  const paid = d.invoices[0];
  assert.deepEqual([paid.paidAmount, paid.payments.length], [0, 1], 'شكل البيانات كما كان: payments فقط');
  assert.equal(E.invPaidSum(paid), 115);
  assert.equal(E.fdPaid('pi', paid), 115, 'السجل الجديد أو المحدّث يحمل المسدَّد بالسند');
  // توافق رجعي: paidAmount وحده، أو paidAmount مع payments المطابقة — كما كان
  assert.equal(E.fdPaid('pi', { ...i, paidAmount: 50 }), 50);
  assert.equal(E.fdPaid('pi', { ...i, paidAmount: 50, payments: [{ amount: 50 }] }), 50);
  assert.equal(E.fdPaid('pi', { ...i, paidAmount: 80, payments: [{ amount: 50 }] }), 80, 'القديم المجمّع جزء منه دفعة legacy');
  assert.equal(E.fdPaid('pi', { ...i, paidAmount: -5 }), 0);
  assert.deepEqual([E.invPaidSum(i), E.invPaidSum({}), E.invPaidSum(null)], [0, 0, 0]);
  // السداد بالسند تحديث تقدم لا تخطٍّ
  const D = E.fdDiff('pi', [i], [paid]); assert.deepEqual([D.upd.length, D.skip.length], [1, 0]);
});

test('توافق رجعي: تغيير fdPaid لا يجعل السجلات القائمة «مختلفة» — المطابقة لا تقارن paid', () => {
  const i = inv('a'); const paid = E.applyCashVoucher({ invoices: [i], cashVouchers: [] }, pv, me).invoices[0];
  const old = rec('pi', paid, { paid: 0 });   // سجل كُتب بالمعادلة القديمة (paidAmount وحده = 0)
  assert.equal(E.fdCompare('pi', [paid], [old]).ok, true);
  assert.equal(E.fdDiffFields('pi', [paid], [old]).differ, 0);
});

test('ضابط: حراسة حذف وتعديل فاتورة المورد تقرأ كل الدفعات (ومنها سند الصرف)', () => {
  const src = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(src, /if \(invPaidSum\(inv\) > 0 \|\| branchPaid\(inv\.id\) > 0\) return say\(/, 'الحذف');
  assert.match(src, /&& !\(invPaidSum\(i\) > 0\) && !\(branchPaid\(i\.id\) > 0\)/, 'التعديل');
  assert.match(src, /const invPaid = \(i\) => invPaidSum\(i\) \+ branchPaid/, 'المتبقي في شاشة الموردين');
  assert.doesNotMatch(src, /\(inv\.paidAmount \|\| 0\) > 0 \|\| branchPaid/, 'لا حراسة بـ paidAmount وحده');
});

test('السجل الكشفي لإخفاق النسخ أو تخطّيه: سطر موجز بلا مبالغ، وحد سطر في الدقيقة مع تراكم ما بينهما', () => {
  const T = 1_000_000;
  let r = E.fdMirrorAudit(null, { fail: 0, skip: 0 }, T); assert.equal(r.entry, null, 'لا شيء يُسجَّل بلا إخفاق أو تخطٍّ');
  r = E.fdMirrorAudit(r.st, { fail: 1, skip: 2, lastErr: 'permission-denied', failIds: ['pi_a'], skipIds: ['pi_b', 'pi_c'], why: { content: 2 } }, T);
  assert.ok(r.entry); assert.equal(r.entry.actionType, 'mirror'); assert.equal(r.entry.targetId, 'fin_docs');
  assert.match(r.entry.details, /تعذّر 1 \(permission-denied\)/); assert.match(r.entry.details, /لم يُنسخ 2: تغيّر محتوى مستند بعد إنشاء سجله 2/);
  assert.match(r.entry.details, /pi_a، pi_b، pi_c/);
  assert.ok(Object.keys(r.entry).every(k => ['actionType', 'targetType', 'targetId', 'title', 'details'].includes(k)), 'لا حقول خارج سجل التدقيق');
  // داخل الدقيقة: لا سطر، ويتراكم
  let s = r.st;
  r = E.fdMirrorAudit(s, { skip: 3, skipIds: ['pi_d', 'pi_e', 'pi_f', 'pi_g'], why: { content: 3 } }, T + 30_000); assert.equal(r.entry, null);
  r = E.fdMirrorAudit(r.st, { fail: 1, lastErr: 'unavailable', failIds: ['si_h'] }, T + 59_999); assert.equal(r.entry, null);
  r = E.fdMirrorAudit(r.st, { skip: 0 }, T + E.FD_LOG_MS); assert.ok(r.entry, 'بعد الدقيقة يُكتب ما تراكم');
  assert.match(r.entry.details, /تعذّر 1 \(unavailable\)/); assert.match(r.entry.details, /لم يُنسخ 3/);
  assert.equal(r.entry.details.split('المعرّفات: ')[1].split('، ').length, 5, 'حتى 5 معرّفات');
  assert.equal(r.st.fail + r.st.skip, 0, 'يُصفَّر بعد الكتابة');
  assert.equal(E.fdMirrorAudit(r.st, { fail: 1 }, T + E.FD_LOG_MS + 1000).entry, null, 'الحد من آخر سطر مكتوب');
});

test('fdMirror يستدعي السجل الكشفي، والطابور يسجّل الاستثناء', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const m = src.slice(src.indexOf('async function fdMirror('), src.indexOf('const fdQueue = '));
  assert.match(m, /fdMirrorLog\(\{ fail, skip: skipN, lastErr, failIds, skipIds, why \}\)/);
  const q = src.slice(src.indexOf('const fdQueue = '), src.indexOf('async function fdLoad('));
  assert.match(q, /catch\(\(e\) => \{ fdMirrorLog\(/);
});

test('المتبقي في التنبيهات ولوحة المشتريات يحتسب دفعات سند الصرف (لا paidAmount وحده)', () => {
  const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false } };
  const td = '2026-11-20';
  const base = { supplierId: 's1', supplierName: 'مورد', amount: 100, date: '2026-11-01', dueDate: '2026-11-10', paidAmount: 0, branchId: 'b1' };
  const ops = { invoices: [
    { ...base, id: 'vp', invoiceNo: 'VP-1', payments: [{ id: 'cv1', amount: 100, date: '2026-11-12' }] },
    { ...base, id: 'pt', invoiceNo: 'PT-1', payments: [{ id: 'cv2', amount: 40, date: '2026-11-12' }] },
    { ...base, id: 'op', invoiceNo: 'OP-1' }] };
  const D = E.roleDash(org, ops, 'purchasing', { td, allowed: ['purchasing'] }); const k = Object.fromEntries(D.kpis.map(x => [x.id, x]));
  assert.deepEqual([k.due.v, k.dueAmt.v], [2, 160], 'المسدَّدة بسند ليست مستحقة، والجزئية متبقيها 60');
  const A = E.computeSmartAlerts(org, ops, org.branches).filter(a => /^(ovd|due|dtm)-/.test(a.id)).map(a => a.id).sort();
  assert.deepEqual(A, ['ovd-op', 'ovd-pt']);
  assert.match(E.computeSmartAlerts(org, ops, org.branches).find(a => a.id === 'ovd-pt').msg, /متبقٍّ 60\.00/);
});

test('لا قراءة لـ paidAmount وحده كـ«مسدَّد» في الشاشات المعالجة', () => {
  for (const f of ['mods/closing/ClosingForm.jsx', 'mods/acct/Accounting.jsx', 'mods/acct/AiCenter.jsx']) {
    const src = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\(i\.paidAmount \|\| 0\)/, f);
  }
  // Suppliers.jsx: الموضع الباقي يكتب الحقل paidAmount نفسه عند السداد اليدوي (معناه الحقل لا «المسدَّد») — مقصود
  assert.equal((fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8').match(/\(i\.paidAmount \|\| 0\)/g) || []).length, 1);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.equal((app.match(/\(i\.paidAmount \|\| 0\)/g) || []).length, 1, 'الموضع الوحيد الباقي داخل invPayments (دفعة legacy)');
});
