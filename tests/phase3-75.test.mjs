/**
 * v56.75 — المرحلة 3 الخطوة 2 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §3.1 الخطوة 3 و§8.1):
 *   ١) finRecords.read: دمج fin_docs / fin_journal فوق المستند كما يفعل clrMerge — السجل يغلب في المحتوى والحالة والسداد، ما بلا سجل يبقى بعلامة،
 *      الزائد يُعرض بعلامة إلا الملغى بقرار المالك، والأرقام المرجعية (FD_REF) من المستند.
 *   ٢) posRecords.read (POS 2b): نافذة يوم العمل فقط، والأيام الأقدم كما هي.
 *   ٣) التحقق المحاسبي: المفتاحان مطفآن ⇒ المرجع نفسه ونتيجة buildAccounting نفسها؛ ومفعّلان والسجلات = المستند ⇒ النتيجة نفسها بالهللة.
 *   ٤) بوابة التفعيل (مطابقة نظيفة)، وخطة التحميل التزايدي وتكلفة القراءة على SDK وهمي، والتحقق الفردي من الشذوذ.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const clone = (x) => JSON.parse(JSON.stringify(x));
const J = (x) => JSON.stringify(x);

// ── بيانات وهمية ──
const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }, { id: 'b2', name: 'الثاني', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  suppliers: [{ id: 's1', name: 'مورد أ' }, { id: 's2', name: 'مورد ب' }], partners: [{ id: 'c1', key: 'cust:c1', name: 'عميل', type: 'customer', terms: 30 }] });
const DAY = '2026-11-20';
const raw0 = () => ({
  invoices: [
    { id: 'i1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'A-1', amount: 1150, vatAmt: 150, taxable: true, date: '2026-11-02', paidAmount: 400, payments: [{ id: 'p1', date: '2026-11-05', amount: 400, fund: '1101' }], jeNo: 'JE-7', attach: 'x'.repeat(5000) },
    { id: 'i2', supplierId: 's2', supplierName: 'مورد ب', invoiceNo: 'B-9', amount: 230, taxable: true, date: '2026-11-03', paidAmount: 0 }],
  salesInvoices: [{ id: 'si1', no: 'SI-1', kind: 'invoice', type: 'standard', date: '2026-11-04', customerKey: 'cust:c1', buyer: { name: 'عميل' }, net: 600, vat: 90, total: 690, terms: 'credit', receipts: [{ id: 'r1', date: '2026-11-06', amount: 300, fund: '1201' }],
    lines: [{ desc: 'تموين', qty: 10, price: 60, vatRate: 15, net: 600, vat: 90 }] }],
  cashVouchers: [{ id: 'cv1', no: 'RV-1', kind: 'rv', date: '2026-11-07', amount: 120, fund: '1101', pm: 'cash', party: { t: 'other', name: 'إيراد متنوع' }, acc: '4901' },
    { id: 'cv2', no: 'PV-2', kind: 'pv', date: '2026-11-08', amount: 50, fund: '1101', pm: 'cash', status: 'pending', party: { t: 'other', name: 'م' }, acc: '5901' }],
  journalManual: [{ id: 'j1', date: '2026-11-09', title: 'رسوم بنك', lines: [{ code: '5901', debit: 25, credit: 0 }, { code: '1201', debit: 0, credit: 25 }], status: 'posted', approvedBy: 'م' },
    { id: 'j2', date: '2026-11-10', title: 'تسوية', lines: [{ code: '5901', debit: 10, credit: 0 }, { code: '1101', debit: 0, credit: 10 }], status: 'pending' }],
  posOrders: [{ id: 'o1', branchId: 'b1', date: DAY, no: 'F1-1', dev: 'd1', total: 23, vat: 3, lines: [{ productId: 'p1', qty: 1, price: 23 }], status: 'paid' },
    { id: 'o2', branchId: 'b1', date: DAY, no: 'F1-2', dev: 'd1', total: 46, vat: 6, lines: [{ productId: 'p1', qty: 2, price: 23 }], status: 'paid' },
    { id: 'o9', branchId: 'b2', date: '2026-11-19', no: 'F2-9', dev: 'd2', total: 11.5, vat: 1.5, lines: [{ productId: 'p2', qty: 1, price: 11.5 }], status: 'paid' }] });
/** السجلات المحمية كما يكتبها النسخ الموازي (fdRecord / fjRecord / posrRecord) — مطابقة للمستند */
const recsOf = (raw) => ({
  docs: [...raw.invoices.map(x => ({ id: 'pi_' + x.id, ...E.fdRecord('pi', x) })), ...raw.salesInvoices.map(x => ({ id: 'si_' + x.id, ...E.fdRecord('si', x) })),
    ...raw.cashVouchers.filter(E.cvLive).map(x => ({ id: 'cv_' + x.id, ...E.fdRecord('cv', x) }))],
  journal: raw.journalManual.map(x => ({ id: x.id, ...E.fjRecord(x) })) });
const posOf = (raw, day) => ({ day, list: raw.posOrders.filter(o => o.date === day).map(o => ({ id: o.id, ...E.posrRecord(o, o.status === 'void') })) });
const ON = (o) => ({ ...o, finRecords: { on: true, read: true }, posRecords: { on: true, read: true } });
const acc = (org, ops) => { const A = E.buildAccounting(org, ops); return J({ entries: A.entries, accounts: A.accounts, balanced: A.balanced }); };

// ═══ ١) التحقق المحاسبي ═══
test('المفتاحان مطفآن (الافتراضي): ops المعروضة = المستند نفسه (المرجع نفسه) ونتيجة المحرك نفسها — ولو وُجدت سجلات محمّلة', () => {
  const org = org0(), raw = raw0(), R = recsOf(raw), P = posOf(raw, DAY);
  for (const g of [org, { ...org, finRecords: { on: true } }, { ...org, posRecords: { on: true } }, { ...org, finRecords: { read: true }, posRecords: { read: true } }]) {
    assert.equal(E.finReadOn(g), false); assert.equal(E.posrReadOn(g), false);
    const out = E.p3ReadOps(g, raw, R, P, DAY);
    assert.equal(out.ops, raw, 'المرجع نفسه'); assert.deepEqual(out.view, {});
    assert.equal(acc(g, out.ops), acc(g, raw));
  }
  // أرقام معروفة على البيانات الوهمية: الميزان متوازن، وذمة المورد أ = 1150 − 400، والصندوق = 120 − 400 − 10؟ (القيد المعلّق لا يُرحَّل)
  const A = E.buildAccounting(org, raw); assert.equal(A.balanced, true);
  const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.equal(t['5901'], 2500, 'القيد المرحّل فقط (25)، والمعلّق لا يدخل');
});

test('القراءة مفعّلة والسجلات = المستند: المعروض = المستند حرفيًا (الترتيب والحقول والصور المختصرة)، والمحرك بالهللة نفسها', () => {
  const org = ON(org0()), raw = raw0(), R = recsOf(raw), P = posOf(raw, DAY);
  assert.match(R.docs[0].data, /\[ملف\]/, 'السجل يحمل الصورة مختصرة');
  const out = E.p3ReadOps(org, raw, R, P, DAY);
  assert.notEqual(out.ops, raw);
  for (const k of ['invoices', 'salesInvoices', 'cashVouchers', 'journalManual', 'posOrders']) assert.equal(J(out.ops[k]), J(raw[k]), k);
  assert.equal(acc(org, out.ops), acc(org, raw));
  assert.deepEqual(out.view.fin.pi, { fromRec: 2, fixed: 0, unrec: 0, extra: 0, voided: 0, badDigest: 0, bad: 0, statusDiff: 0, contentDiff: 0, progDiff: 0 }); assert.deepEqual(out.view.finReview, []);
  assert.equal(out.view.fin.cv.fromRec, 1, 'السند المعلّق لا يُنسخ أصلًا — يمر كما هو بلا علامة');
  assert.equal(out.view.fin.je.fromRec, 2); assert.equal(out.view.pos.fromRec, 2);
  assert.equal(out.ops.cashVouchers[1]._fdUnrec, undefined);
});

// ═══ ٢) الدمج ═══
test('قرار المجلس: المحتوى والسداد (prog) من المستند ويُعلَّم اختلافهما للمراجعة؛ الأرقام المرجعية لا تُعد اختلافًا', () => {
  const org = ON(org0()), raw = raw0(), R = recsOf(raw);
  // المستند عُدّل بعد إنشاء السجل (المبلغ) ودفعة أُضيفت لم تصل للسجل، ورقم الاستيراد أُضيف بعد الإنشاء
  const bl = clone(raw); bl.invoices[1].amount = 999; bl.invoices[0].payments.push({ id: 'p2', date: '2026-11-09', amount: 100, fund: '1101' }); bl.invoices[0].paidAmount = 500; bl.invoices[0].importNo = 'IMP-3';
  const M = E.fdReadMerge('pi', bl.invoices, R.docs, org);
  assert.equal(M.list[1].amount, 999, 'المحتوى من المستند'); assert.equal(M.list[1]._fdContentDiff, true);
  assert.equal(M.list[0].payments.length, 2, 'السداد من المستند'); assert.equal(M.list[0].paidAmount, 500); assert.equal(M.list[0]._fdProgDiff, true); assert.equal(M.list[0]._fdContentDiff, undefined, 'السداد وحده ليس اختلاف محتوى');
  assert.equal(M.list[0].importNo, 'IMP-3', 'الرقم المرجعي من المستند'); assert.equal(M.list[0].jeNo, 'JE-7');
  assert.equal(M.list[0].attach, 'x'.repeat(5000));
  assert.deepEqual([M.stats.fixed, M.stats.contentDiff, M.stats.progDiff], [0, 1, 1]);
  assert.deepEqual(M.review.map(r => [r.id, r.why]), [['i1', 'prog'], ['i2', 'content']], 'صفا مراجعة: السداد يختلف والمحتوى يختلف — المعروض المستند');
  assert.equal(J(E.p3Unflag(M.list)), J(bl.invoices), 'المعروض = المستند حرفيًا بعد نزع العلامات');
  // الأرقام المرجعية وحدها ⇒ لا اختلاف
  const b2 = clone(raw); b2.invoices[0].jeNo = 'JE-99'; b2.invoices[0].importNo = 'IMP-1';
  const M2 = E.fdReadMerge('pi', b2.invoices, R.docs, org);
  assert.deepEqual([M2.stats.fixed, M2.stats.contentDiff, M2.stats.progDiff, M2.review.length], [0, 0, 0, 0]); assert.equal(M2.list[0].jeNo, 'JE-99');
  assert.equal(E.fdCompare('pi', b2.invoices, R.docs).refOnly, 1, 'المطابقة القائمة تعدّها مرجعية فقط');
  assert.equal(E.p3Unflag(M.list).some(x => '_fdContentDiff' in x || '_fdProgDiff' in x), false, 'العلامات لا تُحفظ');
});

test('قرار المجلس («تأخر السداد»): دفعة في المستند لم تُنسخ بعد إلى السجل ⇒ ذمة المورد 2101 من المستند (550 لا 750)، والفرق للمراجعة', () => {
  const org = ON(org0());
  const inv0 = { id: 'pl1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'L-1', amount: 750, taxable: false, date: '2026-11-15', paidAmount: 0, payments: [] };
  const recs = [{ id: 'pi_pl1', ...E.fdRecord('pi', inv0) }];   // السجل قبل الدفعة
  const inv = { ...inv0, paidAmount: 200, payments: [{ id: 'pp1', date: '2026-11-16', amount: 200, fund: '1101' }] };
  const raw = { invoices: [inv] }, O = E.p3ReadOps(org, raw, { docs: recs, journal: [] }, null, DAY);
  const t = {}; E.buildAccounting(org, O.ops).entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.equal(t['2101'], -55000, 'ذمة المورد 550 (المستند) لا 750 (السجل المتأخر)');
  assert.equal(acc(org, O.ops), acc(org, raw), 'المحرك على المعروض = على المستند');
  assert.equal(O.ops.invoices[0]._fdProgDiff, true); assert.deepEqual(O.view.finReview.map(r => [r.id, r.why]), [['pl1', 'prog']]); assert.equal(O.view.fin.pi.progDiff, 1);
});

test('قرار المجلس (سيناريو إعادة التصنيف بعد التفعيل): 1,000 أُعيد تصنيفها إلى 5201 ونسخها تُخطّي ⇒ تبقى على 5201 في المحرك، وتُدرج للمراجعة', () => {
  const org = ON(org0());
  const inv = { id: 'sv1', kind: 'svc', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'S-1', amount: 1000, taxable: false, date: '2026-11-14', paidAmount: 0, expLines: [{ desc: 'خدمة', accCode: '5203', net: 1000, vat: 0 }] };
  const recs = [{ id: 'pi_sv1', ...E.fdRecord('pi', inv) }];   // السجل أُنشئ قبل إعادة التصنيف
  const rc = E.mcpApplyReclass([inv], [{ id: 'sv1', from: '5203', to: '5201' }], { by: 'م' });
  assert.equal(rc.n, 1);
  const diff = E.fdDiff('pi', [inv], rc.list); assert.equal(diff.skip[0].why, 'content', 'النسخ يتخطاها (المحتوى ثابت في السجل)');
  const raw = { invoices: rc.list }, O = E.p3ReadOps(org, raw, { docs: recs, journal: [] }, null, DAY);
  const t = {}; E.buildAccounting(org, O.ops).entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.equal(t['5201'], 100000, '1,000.00 على 5201'); assert.equal(t['5203'] || 0, 0, 'لا شيء على 5203');
  assert.equal(acc(org, O.ops), acc(org, raw), 'المحرك على المعروض = المحرك على المستند');
  assert.equal(O.ops.invoices[0]._fdContentDiff, true); assert.deepEqual(O.view.finReview.map(r => [r.id, r.why]), [['sv1', 'content']]);
  assert.equal(O.view.fin.pi.contentDiff, 1);
});

test('بلا سجل ⇒ يبقى ظاهرًا بعلامة؛ الزائد (قرار المجلس) خارج القوائم والمحرك — قائمة مراجعة فقط؛ الملغى بقرار المالك لا يُعرض؛ نص السجل التالف ⇒ المستند بعلامة', () => {
  const raw = raw0(), R = recsOf(raw);
  const ghost = { id: 'gx', supplierId: 's1', invoiceNo: 'G-1', amount: 46, date: '2026-11-11', paidAmount: 46, payments: [{ id: 'q', date: '2026-11-11', amount: 46 }] };
  const extra = { id: 'ex', supplierId: 's2', invoiceNo: 'E-1', amount: 70, date: '2026-11-12', paidAmount: 0 };
  const docs = [...R.docs, { id: 'pi_gx', ...E.fdRecord('pi', ghost) }, { id: 'pi_ex', ...E.fdRecord('pi', extra) }];
  const org = ON({ ...org0(), fdVoided: [{ key: 'pi_gx', kind: 'pi', no: 'G-1', reason: 'فاتورة تجريبية', at: 'x' }] });
  const list = [...raw.invoices, { id: 'i3', supplierId: 's1', invoiceNo: 'N-1', amount: 10, date: '2026-11-13', paidAmount: 0 }];
  const M = E.fdReadMerge('pi', list, docs, org);
  assert.deepEqual(M.list.map(x => x.id), ['i1', 'i2', 'i3'], 'الزائد والملغى لا يدخلان القائمة');
  assert.equal(M.list[2]._fdUnrec, true);
  assert.deepEqual(M.review, [{ kind: 'pi', id: 'ex', no: 'E-1', date: '2026-11-12', amount: 70 }], 'الزائد في قائمة المراجعة فقط');
  assert.equal(M.stats.unrec, 1); assert.equal(M.stats.extra, 1); assert.equal(M.stats.voided, 1);
  // قرار المجلس: الزائد لا يدخل buildAccounting — المحرك على المعروض = المحرك على المستند (فاتورة محذوفة لا تعود للدفاتر)
  const og = org, R2 = { ...R, docs }, O = E.p3ReadOps(og, raw, R2, null, DAY);
  assert.equal(O.ops.invoices.some(x => x.id === 'ex' || x.id === 'gx'), false);
  assert.equal(acc(og, O.ops), acc(og, raw), 'الزائد خارج المحرك بالهللة');
  assert.equal(O.view.finReview.length, 1); assert.equal(O.view.finReview[0].id, 'ex');
  const bad = E.fdReadMerge('pi', raw.invoices, [{ ...R.docs[0], data: '{bad' }, R.docs[1]], org);
  assert.equal(bad.list[0]._fdUnrec, true); assert.equal(bad.list[0].amount, 1150); assert.equal(bad.stats.bad, 1);
  // قرار المجلس: بصمة لا تطابق النص ⇒ المستند يُعرض كما هو (ولو اختلف السداد في السجل) والسجل للمراجعة
  const tam = { ...R.docs[0], digest: 'f'.repeat(64), prog: JSON.stringify({ paidAmount: 0, payments: [] }) };
  const dg = E.fdReadMerge('pi', raw.invoices, [tam, R.docs[1]], org);
  assert.equal(dg.list[0]._fdDigestBad, true); assert.equal(dg.stats.badDigest, 1);
  assert.equal(J(E.p3Unflag(dg.list)[0]), J(raw.invoices[0]), 'المستند حرفيًا'); assert.equal(dg.review[0].why, 'digest');
});

test('القيود اليدوية (قرار المجلس): السطور من المستند واختلافها للمراجعة؛ الحالة من السجل واختلافها مُعلَّم بالحالتين ومن قرّر', () => {
  const raw = raw0(), R = recsOf(raw);
  const bl = clone(raw); bl.journalManual[1] = { ...bl.journalManual[1], status: 'posted', approvedBy: 'س' };   // اعتُمد في المستند ولم يصل القرار للسجل
  bl.journalManual[0].lines[0].debit = 2500; bl.journalManual[0].lines[1].credit = 2500;   // عُدّل محتوى قيد مرحّل بعد إنشاء سجله
  const M = E.fjReadMerge(bl.journalManual, R.journal);
  assert.equal(M.list[1].status, 'pending', 'الحالة من السجل'); assert.equal(M.list[1]._fjStatusDiff, true); assert.equal(M.list[1].approvedBy, 'س');
  assert.equal(M.list[0].lines[0].debit, 2500, 'السطور من المستند'); assert.equal(M.list[0]._fjContentDiff, true);
  assert.deepEqual([M.stats.fixed, M.stats.statusDiff, M.stats.contentDiff], [1, 1, 1]);
  const st = M.review.find(r => r.why === 'status');
  assert.deepEqual([st.id, st.doc, st.rec, st.docBy, st.recBy], ['j2', 'posted', 'pending', 'س', '—']);
  assert.equal(M.review.find(r => r.why === 'content').id, 'j1');
  const A = E.buildAccounting(ON(org0()), { ...raw, journalManual: M.list }); const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.equal(t['5901'], 250000, 'المحرك: سطور المستند (2,500)، والمعلّق في السجل خارج القيود'); assert.equal(A.balanced, true);
  const U = E.p3Unflag(M.list); assert.equal(U.some(x => '_fjStatusDiff' in x || '_fjContentDiff' in x), false, 'العلامات لا تُحفظ');
  const dg = E.fjReadMerge(raw.journalManual, [{ ...R.journal[0], digest: '0'.repeat(64), status: 'pending' }, R.journal[1]]);
  assert.equal(dg.list[0].status, 'posted', 'بصمة تالفة ⇒ المستند كما هو'); assert.equal(dg.list[0]._fjDigestBad, true); assert.equal(dg.review[0].why, 'digest');
  const N = E.fjReadMerge([...raw.journalManual, { id: 'j3', date: '2026-11-11', title: 'جديد', lines: [] }], R.journal);
  assert.equal(N.list[2]._fjUnrec, true);
  const X = E.fjReadMerge(raw.journalManual.slice(0, 1), R.journal);
  assert.deepEqual(X.list.map(x => x.id), ['j1'], 'القيد الزائد لا يدخل القائمة ولا المحرك'); assert.equal(X.review[0].id, 'j2'); assert.equal(X.stats.extra, 1);
});

test('POS 2b: نافذة يوم العمل فقط — اختلاف حالة الإلغاء يُعلَّم للمراجعة ولا يُطبَّق (حالة المستند معروضة)، والأيام الأقدم كما هي، وبلا سجل بعلامة، والزائد للمراجعة فقط', () => {
  const raw = raw0(), void2 = { ...raw.posOrders[1], status: 'void', voidBy: 'مدير', voidAt: '2026-11-20T12:00', voidReason: 'خطأ' };
  const recs = [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false) }, { id: 'o2', ...E.posrRecord(void2, true) },
    { id: 'o9', ...E.posrRecord({ ...raw.posOrders[2], total: 999 }, false) }, { id: 'o7', ...E.posrRecord({ ...raw.posOrders[0], id: 'o7', no: 'F1-7' }, false) }];
  const orders = [...raw.posOrders, { id: 'o3', branchId: 'b1', date: DAY, no: 'F1-3', total: 5, vat: 0, lines: [], status: 'paid' }];
  const M = E.posrReadMerge(orders, recs, DAY);
  assert.deepEqual(M.list.map(o => o.id), ['o1', 'o2', 'o9', 'o3'], 'الزائد اليوم (o7) خارج القائمة');
  assert.equal(M.list[1].status, 'paid', 'سجل ملغى ومستند مدفوع ⇒ حالة المستند معروضة'); assert.equal(M.list[1].voidReason, undefined); assert.equal(M.list[1]._posrStatusDiff, 'void');
  assert.equal(M.list[2], orders[2], 'يوم أقدم: المرجع نفسه (السجل لا يُقرأ خارج النافذة)'); assert.equal(M.list[2].total, 11.5);
  assert.equal(M.list[3]._posrUnrec, true);
  assert.deepEqual([M.stats.fromRec, M.stats.fixed, M.stats.unrec, M.stats.extra, M.stats.statusDiff, M.stats.contentDiff], [2, 0, 1, 1, 1, 0]);
  assert.deepEqual(M.review.map(r => [r.id, r.why, r.doc || '', r.rec || '']), [['o2', 'status', 'paid', 'void'], ['o7', 'extra', '', '']]);
  // قرار المجلس (أ): سجل «مدفوع» ومستند «ملغى» ⇒ لا يُرجَّح السجل — المستند الملغى يبقى ملغى بتفاصيله، ويُعلَّم للمراجعة
  const docVoid = [{ ...void2 }], P = E.posrReadMerge(docVoid, [{ id: 'o2', ...E.posrRecord(raw.posOrders[1], false) }], DAY);
  assert.equal(P.list[0].status, 'void'); assert.equal(P.list[0].voidReason, 'خطأ'); assert.equal(P.list[0]._posrStatusDiff, 'paid');
  assert.equal(P.stats.statusDiff, 1); assert.equal(P.review[0].why, 'status');
  // المحرك: حالة المستند هي المعتمدة في العرض — نتيجة المحرك على المعروض = على المستند
  const og = ON(org0()), raw2 = { ...raw, posOrders: [raw.posOrders[0], void2, raw.posOrders[2]] };
  const O = E.p3ReadOps(og, raw2, null, { day: DAY, list: [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false) }, { id: 'o2', ...E.posrRecord(raw.posOrders[1], false) }, { id: 'o7', ...E.posrRecord({ ...raw.posOrders[0], id: 'o7' }, false) }] }, DAY);
  assert.equal(acc(og, O.ops), acc(og, raw2)); assert.equal(O.view.posReview.length, 2);
  assert.equal(E.p3Unflag(O.ops.posOrders).some(o => '_posrStatusDiff' in o), false, 'العلامة لا تُحفظ');
  // قرار المجلس: محتوى فاتورة نقطة البيع من المستند (كالفواتير والقيود) — الاختلاف يُعلَّم للمراجعة ولا يُطبَّق
  const docEd = [{ ...raw.posOrders[0], total: 30, lines: [{ productId: 'p1', qty: 1, price: 30 }] }, raw.posOrders[1]];
  const C = E.posrReadMerge(docEd, [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false) }, { id: 'o2', ...E.posrRecord(raw.posOrders[1], false) }], DAY);
  assert.equal(C.list[0].total, 30, 'المحتوى من المستند'); assert.equal(C.list[0]._posrContentDiff, true); assert.equal(C.list[1]._posrContentDiff, undefined);
  assert.deepEqual([C.stats.contentDiff, C.review.map(r => [r.id, r.why])], [1, [['o1', 'content']]]);
  const OC = E.p3ReadOps(og, { posOrders: docEd }, null, { day: DAY, list: [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false) }] }, DAY);
  assert.equal(acc(og, OC.ops), acc(og, { posOrders: docEd }), 'المحرك على المعروض = على المستند');
  assert.equal(J(E.p3Unflag(C.list)), J(docEd), 'العلامة تُنزع (_posrContentDiff) والمستند حرفيًا');
  // البصمة التالفة ⇒ المستند يُعرض والسجل للمراجعة
  const D = E.posrReadMerge([raw.posOrders[0]], [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false), digest: '0'.repeat(64) }], DAY);
  assert.equal(D.list[0]._posrDigestBad, true); assert.equal(D.review[0].why, 'digest'); assert.equal(J(E.p3Unflag(D.list)[0]), J(raw.posOrders[0]));
  const W = E.p3ReadOps(ON(org0()), raw, null, { day: '2026-11-19', list: recs }, DAY);
  assert.equal(W.ops, raw, 'نافذة يوم آخر (بعد تغيّر يوم العمل) ⇒ المستند وحده');
});

test('علامات العرض لا تُحفظ: p3Unflag يزيلها، والمصفوفة نفسها إن خلت منها', () => {
  const L = [{ id: 'a', x: 1 }, { id: 'b', _clrUnrec: true }];
  assert.equal(E.p3Unflag(L), L); assert.equal(E.p3Unflag(undefined), undefined);
  const F = [{ id: 'a', _fdUnrec: true, amount: 1 }, { id: 'b', _fjExtra: true }, { id: 'c', _posrUnrec: true, _pending: 1 }, { id: 'd' }];
  const U = E.p3Unflag(F);
  assert.deepEqual(U, [{ id: 'a', amount: 1 }, { id: 'b' }, { id: 'c', _pending: 1 }, { id: 'd' }]); assert.equal(U[3], F[3]);
  assert.deepEqual(E.P3_COLS, ['invoices', 'salesInvoices', 'cashVouchers', 'journalManual', 'posOrders']);
});

// ═══ ٣) بوابة التفعيل ═══
/** تقرير المطابقة كما تبنيه بطاقة «صيانة النظام» (fjCompare + fdCompare + fdVoidSplit) */
const repOf = (org, raw, R) => { const docs = {};
  Object.keys(E.FD_KINDS).forEach(k => { const c = E.fdCompare(k, raw[E.FD_KINDS[k].col] || [], R.docs); const vs = E.fdVoidSplit(k, c.extra, org); docs[k] = { ...c, extra: vs.extra, voided: vs.voided }; });
  return { ...E.fjCompare(raw.journalManual || [], R.journal), docs }; };
test('بوابة finRecords.read: مطابقة نظيفة فقط — الأرقام المرجعية والملغى بقرار المالك مسموحان، وأي ناقص/مختلف/زائد يمنع', () => {
  const org = org0(), raw = raw0(), R = recsOf(raw);
  assert.equal(E.finReadGate(null).ok, false); assert.match(E.finReadGate(null).why, /مطابقة/);
  assert.equal(E.finReadGate(repOf(org, raw, R)).ok, true);
  const ref = clone(raw); ref.invoices[0].importNo = 'IMP-1';
  const ghost = { id: 'gx', supplierId: 's1', amount: 46, date: '2026-11-11', paidAmount: 46 };
  const og = { ...org, fdVoided: [{ key: 'pi_gx' }] }, Rg = { ...R, docs: [...R.docs, { id: 'pi_gx', ...E.fdRecord('pi', ghost) }] };
  const rp = repOf(og, ref, Rg); assert.equal(rp.docs.pi.refOnly, 1); assert.equal(rp.docs.pi.voided.length, 1);
  assert.equal(E.finReadGate(rp).ok, true, 'مرجعي فقط + ملغى بقرار المالك');
  assert.equal(E.finReadGate(repOf(org, raw, Rg)).ok, false, 'الزائد غير المعلَّم يمنع');
  const mis = clone(raw); mis.salesInvoices.push({ id: 'si9', no: 'SI-9', date: '2026-11-15', total: 10, receipts: [] });
  assert.match(E.finReadGate(repOf(org, mis, R)).why, /فواتير المبيعات \(ناقص 1/);
  const dif = clone(raw); dif.journalManual[0].title = 'معدّل';
  assert.match(E.finReadGate(repOf(org, dif, R)).why, /القيود اليدوية \(ناقص 0 · مختلف 1/);
  assert.equal(E.finReadGate({ ...repOf(org, raw, R), docsErr: 'permission-denied' }).ok, false);
  assert.equal(E.finReadGate({ ...repOf(org, raw, R), docs: {} }).ok, false, 'المطابقة يجب أن تشمل الأنواع الثلاثة');
});
test('بوابة posRecords.read: الفترة المفتوحة ناقص 0 ومختلف 0 (الزائد المؤرشف طبيعي)', () => {
  const raw = raw0(), recs = raw.posOrders.map(o => ({ id: o.id, ...E.posrRecord(o, false) }));
  assert.equal(E.posrReadGate(null).ok, false); assert.equal(E.posrReadGate({ ok: true }).ok, false, 'بلا مطابقة للفترة المفتوحة');
  assert.equal(E.posrReadGate({ open: E.posrCompare(raw.posOrders, [...recs, { id: 'old', ...E.posrRecord({ ...raw.posOrders[0], id: 'old' }, false) }]) }).ok, true);
  assert.match(E.posrReadGate({ open: E.posrCompare(raw.posOrders, recs.slice(1)) }).why, /ناقص 1/);
  const v = clone(raw.posOrders); v[0].status = 'void';
  assert.match(E.posrReadGate({ open: E.posrCompare(v, recs) }).why, /مختلف 1/);
});

// ═══ ٤) التحميل التزايدي وتكلفة القراءة ═══
test('خطة التحميل: أول مرة/أسبوعيًا/نقص النسخة المحلية/نطاق آخر ⇒ كاملة، وإلا من آخر لحظة − دقيقتان', () => {
  const now = Date.parse('2026-11-20T12:00:00Z'), mk = { n: 10, maxAt: now - 3600e3, full: now - 864e5, scope: DAY + '|b1' };
  assert.deepEqual(E.p3IncPlan(null, 0, now), { full: true, why: 'first' });
  assert.deepEqual(E.p3IncPlan({ ...mk, full: now - 8 * 864e5 }, 10, now), { full: true, why: 'weekly' });
  assert.deepEqual(E.p3IncPlan(mk, 9, now), { full: true, why: 'cache' });
  assert.deepEqual(E.p3IncPlan(mk, 10, now), { full: false, since: mk.maxAt - 120000 });
  assert.deepEqual(E.p3IncPlan(mk, 10, now, DAY + '|b1'), { full: false, since: mk.maxAt - 120000 });
  assert.deepEqual(E.p3IncPlan(mk, 10, now, '2026-11-21|b1'), { full: true, why: 'scope' }, 'يوم عمل جديد ⇒ نافذة جديدة');
  const ts = (ms) => ({ toMillis: () => ms });
  assert.equal(E.p3AtMs({ at: ts(5), updAt: ts(9) }), 9); assert.equal(E.p3AtMs({ at: { seconds: 3 }, decidedAt: ts(2000) }), 3000); assert.equal(E.p3AtMs({}), 0);
  assert.deepEqual(E.p3Marker([{ id: 'a', at: ts(7) }, { id: 'b', at: ts(3), updAt: ts(11) }], 99, 's'), { n: 2, maxAt: 11, full: 99, scope: 's' });
  assert.deepEqual(E.p3IncMerge([{ id: 'a', v: 1 }, { id: 'b', v: 1 }, { id: 'c', v: 1 }], [{ id: 'b', v: 2 }, { id: 'd', v: 1 }], ['c']).map(r => r.id + r.v), ['a1', 'b2', 'd1']);
});

test('التحقق الفردي من الشذوذ: ناقص/مختلف/زائد فقط (لا المرجعي ولا الملغى)، مرة لكل حالة، وبحد أقصى', () => {
  const raw = raw0(), R = recsOf(raw);
  assert.deepEqual(E.finReadAnomalies(raw, R, org0()), [], 'المطابق لا يُعاد التحقق منه');
  const bl = clone(raw); bl.invoices[0].importNo = 'IMP-2'; bl.invoices[1].amount = 1; bl.journalManual.push({ id: 'j9', date: '2026-11-12', lines: [] });
  const Rx = { ...R, docs: [...R.docs, { id: 'pi_gx', kind: 'pi', data: '{}' }, { id: 'pi_ex', kind: 'pi', data: '{}' }] };
  const og = { ...org0(), fdVoided: [{ key: 'pi_gx' }] };
  const A = E.finReadAnomalies(bl, Rx, og);
  assert.deepEqual(A.map(x => x.col + '/' + x.id).sort(), ['fin_docs/pi_ex', 'fin_docs/pi_i2', 'fin_journal/j9']);
  const memo = new Map([['fin_docs/pi_i2', A.find(x => x.id === 'pi_i2').sig]]);
  assert.deepEqual(E.p3VerifyPick(A, memo).map(x => x.id).sort(), ['j9', 'pi_ex'], 'ما تُحقق منه بالبصمة نفسها لا يُعاد');
  assert.equal(E.p3VerifyPick(Array.from({ length: 60 }, (_, i) => ({ col: 'c', id: 'x' + i, sig: 's' }))).length, E.P3_VERIFY_MAX);
  const P = E.posrReadAnomalies(raw.posOrders, [{ id: 'o1', ...E.posrRecord(raw.posOrders[0], false) }, { id: 'oz', date: DAY, digest: 'z', status: 'paid' }], DAY);
  assert.deepEqual(P.map(x => x.id).sort(), ['o2', 'oz'], 'يوم العمل فقط (o9 يوم أقدم خارج النافذة)');
});

/** SDK وهمي يعدّ القراءات كما تُحتسب في Firestore: وثيقة لكل نتيجة، وقراءة واحدة على الأقل لكل استعلام */
function fakeSdk(store) {
  const meter = { reads: 0, queries: 0 }, cache = new Map();
  const ms = (t) => t && t.ms != null ? t.ms : 0;
  const run = (q) => [...store.values()].filter(d => d.col === q.col && q.w.every(([f, op, v]) => op === '==' ? d.data[f] === v : ms(d.data[f]) >= ms(v)));
  const snap = (L) => ({ docs: L.map(d => ({ id: d.id, data: () => d.data })) });
  const f = { db: {}, Timestamp: { fromMillis: (m) => ({ ms: m, toMillis: () => m }) },
    collection: (db, col) => ({ col, w: [] }), where: (f2, op, v) => [f2, op, v], query: (q, ...w) => ({ col: q.col, w: [...q.w, ...w] }),
    getDocs: async (q) => { const L = run(q); meter.queries++; meter.reads += Math.max(1, L.length); L.forEach(d => cache.set(d.col + '/' + d.id, d)); return snap(L); },
    getDocsFromCache: async (q) => snap([...cache.values()].filter(d => d.col === q.col && q.w.every(([f2, op, v]) => op === '==' ? d.data[f2] === v : ms(d.data[f2]) >= ms(v)))) };
  return { c: { f, email: 'a@x.test' }, meter, cache };
}
test('تكلفة القراءة (SDK وهمي): القراءة الأولى كاملة مرة، ثم التزايدي = استعلاما «at/updAt» + المتغير فقط — لا إعادة قراءة للمجموعة', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const T = (m) => ({ ms: m, toMillis: () => m }), now = Date.now(), store = new Map();
  for (let i = 0; i < 500; i++) store.set('d' + i, { col: 'fin_docs', id: 'd' + i, data: { kind: 'pi', at: T(now - 864e5 + i * 60000) } });   // دقيقة بين سجل وآخر
  const { c, meter } = fakeSdk(store);
  const o = { key: 'k1', full: [c.f.collection(null, 'fin_docs')], since: (ts) => [c.f.query(c.f.collection(null, 'fin_docs'), c.f.where('at', '>=', ts)), c.f.query(c.f.collection(null, 'fin_docs'), c.f.where('updAt', '>=', ts))] };
  const r1 = await E.p3IncLoad(c, o);
  assert.deepEqual([r1.full, r1.list.length, meter.reads], [true, 500, 500], 'أول تحميل: كل السجلات مرة واحدة');
  const before = meter.reads;
  const r2 = await E.p3IncLoad(c, o);
  assert.deepEqual([r2.full, r2.list.length], [false, 500]);
  assert.ok(meter.reads - before <= 4, 'بلا تغيير: نحو استعلامين (قراءة لكل استعلام فارغ + ما يقع في نافذة التداخل) — الفعلي ' + (meter.reads - before));
  store.set('d7', { ...store.get('d7'), data: { ...store.get('d7').data, updAt: T(now + 1000), prog: 'x' } });
  store.set('n1', { col: 'fin_docs', id: 'n1', data: { kind: 'si', at: T(now + 2000) } });
  const b3 = meter.reads, r3 = await E.p3IncLoad(c, o);
  assert.equal(r3.list.length, 501); assert.equal(r3.list.find(r => r.id === 'd7').prog, 'x');
  assert.ok(meter.reads - b3 <= 6, 'سجلان متغيران: نحو 2 + 2 قراءة — الفعلي ' + (meter.reads - b3));
  mem.k1 = JSON.stringify({ ...JSON.parse(mem.k1), full: now - 8 * 864e5 });
  const b4 = meter.reads, r4 = await E.p3IncLoad(c, o); assert.equal(r4.full, true); assert.equal(meter.reads - b4, 501, 'أسبوعيًا: قراءة كاملة واحدة');
  // نافذة نقطة البيع: يوم آخر ⇒ قراءة النافذة الجديدة فقط (بلا الأيام الأقدم)
  for (let i = 0; i < 30; i++) store.set('p' + i, { col: 'pos_orders', id: 'p' + i, data: { branchId: 'b1', date: i < 20 ? '2026-11-19' : DAY, at: T(now + i * 60000) } });
  const pos = (day) => ({ key: 'kp', scope: day + '|b1', full: [c.f.query(c.f.collection(null, 'pos_orders'), c.f.where('branchId', '==', 'b1'), c.f.where('date', '==', day))],
    since: (ts) => [c.f.query(c.f.collection(null, 'pos_orders'), c.f.where('branchId', '==', 'b1'), c.f.where('at', '>=', ts))], keep: (r) => r.date === day });
  const b5 = meter.reads, w1 = await E.p3IncLoad(c, pos(DAY)); assert.deepEqual([w1.full, w1.list.length, meter.reads - b5], [true, 10, 10], 'نافذة اليوم: 10 فواتير لا 30');
  const b6 = meter.reads, w2 = await E.p3IncLoad(c, pos(DAY)); assert.equal(w2.full, false); assert.ok(meter.reads - b6 <= 11, 'التزايدي: استعلام واحد + نافذة التداخل');
  delete globalThis.localStorage;
});

test('التكامل: opsRecInventory يعرض مفتاح القراءة المبني (on/off) — والبطاقتان مربوطتان بالبوابة والتراجع والتدقيق', () => {
  const ops = { posOrders: [{ id: 'p' }], invoices: [{ id: 'i' }] };
  const row = (I, c) => I.rows.find(r => r.col === c);
  const I0 = E.opsRecInventory({}, ops);
  assert.equal(row(I0, 'posOrders').mirror.read, 'off'); assert.equal(row(I0, 'invoices').mirror.read, 'off'); assert.equal(I0.tot.readOn, 0);
  const I1 = E.opsRecInventory({ finRecords: { on: true, read: true }, posRecords: { on: true, read: true } }, ops);
  assert.equal(row(I1, 'posOrders').mirror.read, 'on'); assert.equal(row(I1, 'journalManual').mirror.read, 'on'); assert.equal(row(I1, 'cashVouchers').mirror.read, 'on');
  assert.equal(E.opsRecInventory({ finRecords: { read: true } }, ops).tot.readOn, 0, 'القراءة بلا نسخ لا تعمل');
  const src = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  for (const [card, flag, back] of [['JournalRecordsCard', 'finRecords', 'إعادة القراءة إلى المستندات'], ['PosRecordsCard', 'posRecords', 'إعادة القراءة إلى مستندات الفروع']]) {
    const body = src.slice(src.indexOf('export function ' + card), src.indexOf('\n}\n', src.indexOf('export function ' + card)));
    assert.match(body, /القراءة من السجلات المحمية/); assert.ok(body.includes(back), card + ': زر التراجع');
    assert.match(body, /window\.confirm\(/); assert.match(body, new RegExp("targetId: '" + flag + "'")); assert.match(body, /readSince: nowISO\(\)/);
    assert.match(body, /disabled=\{!!busy \|\| \(!reading && !gate\.ok\)\}/, card + ': معطّل قبل مطابقة نظيفة');
    assert.match(body, /p3RawOps\(\)/, card + ': المطابقة على المستند الخام');
    assert.match(body, /if \(!reading\) \{ const g = (fin|posr)ReadGate\(await check\(\)\); if \(!g\.ok\) return say\('أُعيدت المطابقة قبل التفعيل/, card + ': مطابقة حديثة لحظة التفعيل');
    assert.match(body, /<P3Review rows=\{vs\.review\} \/>/, card + ': قائمة «زائد — للمراجعة»'); assert.match(body, /<P3MfaNote /, card + ': ملاحظة التحقق الثنائي');
  }
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /P3_COLS\.forEach\(k => \{ const u = p3Unflag\(r\[k\]\)/, 'commit ينزع علامات العرض قبل الحفظ');
  assert.doesNotMatch(app.slice(app.indexOf('function finRecLoad'), app.indexOf('function finRecLoad') + 1500), /onSnapshot/, 'لا استماع على المجموعة كلها');
});
