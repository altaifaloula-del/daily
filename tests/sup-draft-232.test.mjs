/**
 * v56.232 — مسودة فاتورة المورد ثم الترحيل (قرارات المالك D1–D11 في 2026-12-13، docs/design/SUP_INV_DRAFT_SPEC.md):
 *   ١) المسودة لا أثر لها: ميزان المراجعة والقيود وكشف المورد كما هي بلا مسودات حرفيًا.
 *   ٢) المفتاح مطفأ افتراضيًا.
 *   ٣) سجل المسودة: بلا الصورة الخام، والقيمة مقرّبة، ويحفظ المُعِدّ الأصلي عند التعديل.
 *   ٤) الترحيل يعلّم المسودة «مرحّلة» ويربطها بالفاتورة أو بطلب الاعتماد، ولا يمس غيرها.
 *   ٥) كشف التكرار يشمل المسودات (رقم فاتورة المورد نفسه للمورد نفسه)، ويستثني المسودة نفسها.
 *   ٦) مسودة بتاريخ داخل الفترة تمنع قفلها، والمرحّلة أو المحذوفة لا تمنع.
 *   ٧) ربط الواجهة: الحفظ والترحيل ومنع القفل والمفتاح في الإعدادات.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const org0 = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  suppliers: [{ id: 's1', name: 'مورد أ' }], ...x });
const inv = { id: 'inv1', source: 'stored', kind: 'svc', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'A-100', date: '2026-11-05', dueDate: '2026-11-05',
  amount: 115, vatAmt: 15, taxable: true, paidAmount: 0, branchId: 'b1', branchName: 'الأول', expLines: [{ desc: 'صيانة', accCode: '5301', net: 100, vat: 15 }], createdAt: '2026-11-05T08:00:00Z' };
const draft = (id, x = {}) => ({ id, kind: 'svc', status: 'draft', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'B-7', date: '2026-11-20', amount: 230, by: 'محاسب', byId: 'u1', at: '2026-11-20T08:00:00Z',
  form: { supplierId: 's1', invoiceNo: 'B-7', date: '2026-11-20', dueDate: '2026-11-20', branchId: 'b1', lines: [{ desc: 'إيجار معدات', acc: '5301', amount: 200 }] }, ...x });
const tb = (A) => JSON.stringify((A.entries || []).map(e => [e.id, e.date, (e.lines || []).map(l => [l.code, l.debit || 0, l.credit || 0])]));

test('١) المسودة لا تغيّر القيود ولا كشف المورد', () => {
  const base = { invoices: [inv] };
  const withDraft = { invoices: [inv], apDrafts: [draft('d1'), draft('d2', { kind: 'inv', invoiceNo: 'C-1', form: { supplierId: 's1', invoiceNo: 'C-1', date: '2026-11-21', lines: [{ itemId: 'x', qty: 5, price: 10 }] } })] };
  assert.equal(tb(E.buildAccounting(org0(), withDraft)), tb(E.buildAccounting(org0(), base)));
  assert.equal(JSON.stringify(E.buildPartners(org0(), withDraft)), JSON.stringify(E.buildPartners(org0(), base)));
});

test('٢) المفتاح مطفأ افتراضيًا ويُفعَّل بـ on === true فقط', () => {
  assert.equal(E.apDraftOn(org0()), false);
  assert.equal(E.apDraftOn(org0({ apDraftV: { on: 'yes' } })), false);
  assert.equal(E.apDraftOn(org0({ apDraftV: { on: true } })), true);
});

test('٣) سجل المسودة بلا صورة خام، والقيمة مقرّبة، والمُعِدّ الأصلي باقٍ عند التعديل', () => {
  const me = { id: 'u1', name: 'محاسب' };
  const r = E.sdMake({ id: 'd9', kind: 'svc', form: { supplierId: 's1', invoiceNo: ' X-1 ', date: '2026-11-03T10:00', img: { url: 'data:image/png;base64,AAAA' }, draftId: 'old', lines: [] },
    supplierName: 'مورد أ', amount: 10.005 + 0.001, me, at: 'T1', docId: 'doc1' });
  assert.equal(r.status, 'draft'); assert.equal(r.form.img, undefined); assert.equal(r.form.draftId, undefined); assert.equal(r.form.docId, 'doc1');
  assert.equal(r.invoiceNo, 'X-1'); assert.equal(r.date, '2026-11-03'); assert.equal(r.amount, 10.01); assert.equal(r.by, 'محاسب');
  const r2 = E.sdMake({ id: 'd9', kind: 'svc', form: r.form, supplierName: 'مورد أ', amount: 20, me: { id: 'u2', name: 'آخر' }, at: 'T2', prev: r });
  assert.equal(r2.by, 'محاسب'); assert.equal(r2.at, 'T1'); assert.equal(r2.editedBy, 'آخر'); assert.equal(r2.amount, 20);
});

test('٤) الترحيل يعلّم المسودة نفسها فقط، وبلا draftId لا شيء', () => {
  const d = { apDrafts: [draft('d1'), draft('d2'), { id: 'p1', status: 'pending', rec: {} }] };
  assert.deepEqual(E.sdPosted(d, '', { invoiceId: 'i' }, {}, 'T'), {});
  const out = E.sdPosted(d, 'd1', { invoiceId: 'inv9' }, { name: 'محاسب' }, 'T');
  assert.equal(out.apDrafts[0].status, 'posted'); assert.equal(out.apDrafts[0].invoiceId, 'inv9'); assert.equal(out.apDrafts[0].postedBy, 'محاسب');
  assert.equal(out.apDrafts[1].status, 'draft'); assert.equal(out.apDrafts[2].status, 'pending');
  const out2 = E.sdPosted(d, 'p1', { invoiceId: 'x' }, {}, 'T');   // لا يمس طلب اعتماد
  assert.equal(out2.apDrafts[2].status, 'pending');
  assert.equal(E.sdList({ apDrafts: out.apDrafts }).length, 1);
});

test('٥) كشف التكرار يشمل المسودات ويستثني المسودة نفسها', () => {
  const ops = { invoices: [inv], apDrafts: [draft('d1')] };
  assert.equal(E.apDraftDup(ops, { supplierId: 's1', invoiceNo: 'B-7' }), true);
  assert.equal(E.apDraftDup(ops, { supplierId: 's1', invoiceNo: 'B-7' }, 'd1'), false);
  assert.equal(E.apDraftDup(ops, { supplierId: 's2', invoiceNo: 'B-7' }), false);
  assert.equal(E.apDraftDup(ops, { supplierId: 's1', invoiceNo: 'A-100' }), true);
  assert.equal(E.apDraftDup(ops, { supplierId: 's1', invoiceNo: '' }), false);
  const posted = { invoices: [], apDrafts: [draft('d1', { status: 'posted' })] };
  assert.equal(E.apDraftDup(posted, { supplierId: 's1', invoiceNo: 'B-7' }), false);
});

test('٦) مسودة بتاريخ داخل الفترة تمنع قفلها', () => {
  const ops = { apDrafts: [draft('d1'), draft('d2', { status: 'posted' }), draft('d3', { form: { date: '2026-12-02' } })] };
  assert.equal(E.sdMonthBlock(ops, '2026-10').length, 0);
  assert.equal(E.sdMonthBlock(ops, '2026-11').length, 1);   // d1 فقط (d2 مرحّلة، d3 في ديسمبر)
  assert.equal(E.sdMonthBlock(ops, '2026-12').length, 2);
  assert.match(E.SD_LOCK_MSG(2), /2 مسودة/);
  // قرار المالك بعد المراجعة: المرحّلة من مسودة وتنتظر الاعتماد تمنع القفل، وطلب الاعتماد المباشر (بلا مسودة) كما كان
  const ops2 = { apDrafts: [draft('d1', { status: 'posted', pendingId: 'p1' }), { id: 'p1', status: 'pending', rec: { date: '2026-11-25' } }, { id: 'p2', status: 'pending', rec: { date: '2026-11-25' } }] };
  assert.deepEqual(E.sdMonthBlock(ops2, '2026-11').map(x => x.id), ['p1']);
  assert.equal(E.sdMonthBlock(ops2, '2026-10').length, 0);
});

test('٨) رفض طلب جاء من مسودة يعيدها مسودة، وطلب بلا مسودة لا يتأثر', () => {
  const a = [draft('d1', { status: 'posted', pendingId: 'p1', postedBy: 'م', postedAt: 'T' }), draft('d2', { status: 'posted', invoiceId: 'i2' }), { id: 'p1', status: 'rejected' }];
  const out = E.sdOnReject(a, 'p1');
  assert.equal(out[0].status, 'draft'); assert.equal(out[0].pendingId, undefined); assert.equal(out[0].rejectedOnce, true);
  assert.equal(out[1].status, 'posted'); assert.deepEqual(E.sdOnReject(a, 'zz'), a);
});

test('٩) فصل المهام: من أعدّ المسودة لا يعتمد طلبها ولو رحّلها غيره', () => {
  const org = org0({ apApprV: { on: true, limit: 0 } });
  const rec = { ...inv, id: 'inv7', invoiceNo: 'Q-1' };
  const d = { invoices: [], whMoves: [], stockMoves: [], apDrafts: [{ id: 'p1', kind: 'svc', rec, amount: 115, by: 'المرحّل', byId: 'u2', at: 'T', status: 'pending', prepById: 'u1', prepBy: 'المعدّ' }] };
  assert.match(E.apDraftApprove(org, d, 'p1', { id: 'u1', name: 'المعدّ', role: 'accountant' }).err || '', /أعدّ مسودتها/);
  assert.match(E.apDraftApprove(org, d, 'p1', { id: 'u2', name: 'المرحّل', role: 'accountant' }).err || '', /سجّلها/);
});

test('١٠) التكرار بين المسودات بعد تطبيع الرقم كفواتير الموردين', () => {
  const ops = { invoices: [], apDrafts: [draft('d1', { form: { supplierId: 's1', invoiceNo: '١٢٣', date: '2026-11-20' } })] };
  assert.ok(E.sdNoTaken(ops, 's1', '123'));
  assert.equal(E.apDraftDup(ops, { supplierId: 's1', invoiceNo: '123' }), true);
});

test('٧) ربط الواجهة', () => {
  const s = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(s, /asDraft === true && apDraftOn\(org\) && !f\.replaces\) \{ const k0 = invCalc\(f\); return saveDraft\('inv'/);
  assert.match(s, /asDraft === true && apDraftOn\(org\)\) return saveDraft\('svc'/);
  assert.equal((s.match(/sdPosted\(d, f\.draftId/g) || []).length, 4, 'الترحيل المباشر وطريق الاعتماد في التوريد والخدمات');
  assert.match(s, /data-sdsave onClick=\{\(\) => saveInv\(true\)\}/); assert.match(s, /data-sdsave onClick=\{\(\) => saveSvc\(true\)\}/);
  assert.match(s, /onClick=\{\(\) => saveInv\(false\)\}/); assert.match(s, /onClick=\{\(\) => saveSvc\(false\)\}/);
  assert.match(s, /data-sdlist/); assert.match(s, /data-sdreset/);
  // المراجعة: حارس الإعادة، والحماية من التسابق، وفصل المهام، وصلاحية الحذف
  for (const k of ['مرتبطة بأمر شراء أو استلام', 'عليها دفعات ملغاة', 'عليها سداد مركزي موزَّع', 'عليها سداد في إغلاق فرع', 'عليها إشعار دائن أو مدين مطبّق', 'وُزّعت عليها تكاليف إضافية']) assert.ok(s.includes(k), k);
  assert.equal((s.match(/if \(f\.draftId && !sdLive\(d, f\.draftId\)\) \{ sdGone = true; return d; \}/g) || []).length, 4);
  assert.equal((s.match(/dr\.prepById = sd0\.byId/g) || []).length, 2);
  assert.match(s, /if \(!sdCanDel\(x\)\) return say/);
  const a = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(a, /const sd = sdMonthBlock\(ops, m\); if \(sd\.length\) return SD_LOCK_MSG\(sd\.length\);/);   // v56.248: في lockGate
  assert.match(a, /const g = lockGate\(m\); if \(g\) return say\(/, 'ومسار القفل يرفض بسببه');
  const st = fs.readFileSync(new URL('../mods/admin/AppSettings.jsx', import.meta.url), 'utf8');
  assert.match(st, /b6\('apDraftV'/);
  const sm = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(sm, /'apApprV', 'apDraftV'/);
});
