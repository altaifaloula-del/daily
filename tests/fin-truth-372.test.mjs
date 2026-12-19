/**
 * v56.372 — قرار المجلس 2 (FIN-01/SEC-03): «السجل المحمي مصدر الحقيقة» (finRecords.truth، مطفأ، يشترط القراءة من السجلات).
 * كل البيانات وهمية. البيانات المساعدة منسوخة من phase3-75.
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


const TRUTH = (o) => ({ ...o, finRecords: { on: true, read: true, truth: true } });
const READ = (o) => ({ ...o, finRecords: { on: true, read: true } });

test('المفتاح: يشترط القراءة من السجلات، ومطفأ افتراضيًا', () => {
  const o = org0();
  assert.equal(E.finTruthOn(o), false); assert.equal(E.finTruthOn({ ...o, finRecords: { on: true, truth: true } }), false, 'بلا قراءة');
  assert.equal(E.finTruthOn(READ(o)), false); assert.equal(E.finTruthOn(TRUTH(o)), true);
});

test('المستند = السجل: النتيجة نفسها بالهللة مع المفتاح وبدونه', () => {
  const raw = raw0(), R = recsOf(raw);
  const a = E.p3ReadOps(READ(org0()), raw, R, null, DAY), b = E.p3ReadOps(TRUTH(org0()), raw, R, null, DAY);
  assert.equal(J(E.p3Unflag(b.ops.journalManual)), J(E.p3Unflag(a.ops.journalManual)));
  assert.equal(acc(org0(), b.ops), acc(org0(), a.ops));
});

test('تعديل مباشر على المستند المركزي (تجاوز الواجهة): بلا المفتاح يدخل الدفاتر بعلامة، ومع المفتاح يبقى ما في السجل المحمي', () => {
  const raw = raw0(), R = recsOf(raw);   // السجلات من النسخة السليمة
  const bad = clone(raw);
  bad.journalManual[0].lines = [{ code: '5901', debit: 2500, credit: 0 }, { code: '1201', debit: 0, credit: 2500 }];   // رسوم بنك 25 ⇒ 2500
  bad.invoices[1].amount = 23;   // فاتورة المورد 230 ⇒ 23
  const sum = (ops, code) => { const A = E.buildAccounting(org0(), ops); let t = 0; A.entries.forEach(e => e.lines.forEach(l => { if (l.code === code) t += Math.round((l.debit - l.credit) * 100); })); return t; };
  const a = E.p3ReadOps(READ(org0()), bad, R, null, DAY), b = E.p3ReadOps(TRUTH(org0()), bad, R, null, DAY);
  assert.equal(sum(a.ops, '5901'), 250000, 'السلوك السابق: المعروض المستند (يكشف ولا يمنع)');
  assert.equal(sum(b.ops, '5901'), 2500, 'مع المفتاح: 25 من السجل المحمي');
  assert.equal(b.ops.journalManual[0]._fjDocDiff, true); assert.equal(b.ops.invoices[1].amount, 230); assert.equal(b.ops.invoices[1]._fdDocDiff, true);
  assert.equal(acc(org0(), b.ops), acc(org0(), E.p3ReadOps(TRUTH(org0()), raw, R, null, DAY).ops).replace(/_fj[A-Za-z]+|_fd[A-Za-z]+/g, ''), 'الدفاتر كأن التعديل لم يحدث');
  assert.equal(b.view.fin.je.fromTruth, 1); assert.equal(b.view.fin.pi.fromTruth, 1);
  assert.ok(b.view.finReview.some(r => r.why === 'content'), 'والاختلاف في قائمة المراجعة');
});

test('حذف مباشر من المستند: القيد المرحّل والفاتورة يُستعادان من السجل، والقيد المعلّق لا يُستعاد، والملغى بقرار المالك لا يُعرض', () => {
  const raw = raw0(), R = recsOf(raw);
  const del = clone(raw); del.journalManual = []; del.salesInvoices = []; del.invoices = [];
  const b = E.p3ReadOps(TRUTH(org0()), del, R, null, DAY);
  assert.deepEqual(b.ops.journalManual.map(x => [x.id, !!x._fjRestored]), [['j1', true]], 'المرحّل فقط');
  assert.deepEqual(b.ops.salesInvoices.map(x => [x.id, !!x._fdRestored]), [['si1', true]]);
  assert.deepEqual(b.ops.invoices.map(x => [x.id, !!x._fdRestored]), [['i1', true]], 'المسددة تُستعاد (الخادم يرفض حذفها)، وغير المسددة حذفها مشروع فلا تُستعاد');
  assert.equal(b.view.fin.pi.extra, 2, 'وتبقى الاثنتان في قائمة المراجعة');
  const a = E.p3ReadOps(READ(org0()), del, R, null, DAY); assert.equal(a.ops.journalManual.length, 0, 'بلا المفتاح: خارج الدفاتر كما كان');
  const v = E.p3ReadOps({ ...TRUTH(org0()), fdVoided: [{ key: 'pi_i1' }] }, del, R, null, DAY);
  assert.ok(!v.ops.invoices.some(x => x.id === 'i1'), 'الملغى بقرار المالك لا يُستعاد');
  const R2 = clone(R); R2.journal[0].digest = 'x'; R2.docs.find(r => r.id === 'si_si1').digest = 'x';
  const d = E.p3ReadOps(TRUTH(org0()), del, R2, null, DAY);
  assert.equal(d.ops.journalManual.length, 0, 'بصمة لا تطابق ⇒ لا استعادة'); assert.equal(d.ops.salesInvoices.length, 0);
});

test('العلامات الجديدة لا تُحفظ (p3Unflag)', () => {
  const L = [{ id: 'a', _fjDocDiff: true, _fjRestored: true, _fdDocDiff: true, _fdRestored: true, x: 1 }];
  assert.deepEqual(E.p3Unflag(L), [{ id: 'a', x: 1 }]);
});

test('مراجعة مستقلة: إعادة التصنيف الموثّقة تبقى من المستند، والسداد من المستند دائمًا', () => {
  const raw = raw0(); raw.invoices[1].expLines = [{ accCode: '5901', amount: 200 }];
  const R = recsOf(raw);
  const rc = clone(raw); rc.invoices[1].expLines = [{ accCode: '5902', amount: 200 }]; rc.invoices[1].reclass = [{ from: '5901', to: '5902', at: 't', by: 'm', via: 'claude' }];
  const anon = clone(rc); anon.invoices[1].reclass = [{ from: '5901', to: '5902' }];
  assert.equal(E.fdReclassOk('pi', R.docs.find(r => r.id === 'pi_i2').data, anon.invoices[1]), false, 'بلا من/متى ليست موثّقة');
  assert.equal(E.fdReclassOk('pi', R.docs.find(r => r.id === 'pi_i2').data, rc.invoices[1]), true);
  const b = E.p3ReadOps(TRUTH(org0()), rc, R, null, DAY);
  assert.equal(b.ops.invoices[1].expLines[0].accCode, '5902', 'التصنيف من المستند'); assert.ok(!b.ops.invoices[1]._fdDocDiff);
  assert.equal(b.view.fin.pi.reclassKeep, 1);
  const bad = clone(rc); bad.invoices[1].amount = 23;   // تصنيف + تغيير مبلغ ⇒ ليس تصنيفًا فقط
  assert.equal(E.fdReclassOk('pi', R.docs.find(r => r.id === 'pi_i2').data, bad.invoices[1]), false);
  const nochain = clone(rc); nochain.invoices[1].reclass = [{ from: '5100', to: '5902', at: 't', by: 'm' }];
  assert.equal(E.fdReclassOk('pi', R.docs.find(r => r.id === 'pi_i2').data, nochain.invoices[1]), false, 'السلسلة لا تبدأ من حساب السجل');
  // دفعة جديدة لم تُنسخ بعد + تعديل مبلغ: المبلغ من السجل والسداد من المستند
  const pay = clone(raw); pay.invoices[1].amount = 23; pay.invoices[1].paidAmount = 100; pay.invoices[1].payments = [{ id: 'p9', date: '2026-11-21', amount: 100, fund: '1101' }];
  const c = E.p3ReadOps(TRUTH(org0()), pay, R, null, DAY);
  assert.equal(c.ops.invoices[1].amount, 230); assert.equal(c.ops.invoices[1].paidAmount, 100); assert.equal(c.ops.invoices[1].payments.length, 1);
});

test('مراجعة مستقلة: التعديل على مستعاد يُرفض (p3RestoredTouch)، وغيره يمر', () => {
  const ops = { invoices: [{ id: 'a', amount: 1 }, { id: 'b', amount: 2, _fdRestored: true }], journalManual: [] };
  assert.equal(E.p3RestoredTouch(ops, d => ({ ...d, invoices: d.invoices.map(x => x.id === 'b' ? { ...x, paidAmount: 2 } : x) })), 'restored');
  assert.equal(E.p3RestoredTouch(ops, d => ({ ...d, invoices: d.invoices.filter(x => x.id !== 'b') })), 'restored');
  const dd = { invoices: [{ id: 'c', amount: 230, _fdDocDiff: true }] };
  assert.equal(E.p3RestoredTouch(dd, d => ({ ...d, invoices: d.invoices.map(x => ({ ...x, paidAmount: 230 })) })), 'diff', 'المعروض من السجل بدل مستند مختلف لا يُعدَّل أيضًا');
  assert.equal(E.p3RestoredTouch(ops, d => ({ ...d, invoices: d.invoices.map(x => x.id === 'a' ? { ...x, amount: 5 } : x) })), false);
  assert.equal(E.p3RestoredTouch({ invoices: [{ id: 'a' }] }, () => { throw new Error('x'); }), false, 'لا مستعاد ⇒ لا تجربة');
});

test('مراجعة (ج2): إفساد تاريخ المستند مع تعديل محتواه لا يتجاوز السجل المحمي', () => {
  const raw = raw0(), R = recsOf(raw);
  const bad = clone(raw); bad.invoices[1].amount = 23; bad.invoices[1].date = 'x';
  const b = E.p3ReadOps(TRUTH(org0()), bad, R, null, DAY);
  const v = b.ops.invoices.filter(x => x.id === 'i2');
  assert.equal(v.length, 1, 'مرة واحدة'); assert.equal(v[0].amount, 230); assert.equal(v[0]._fdDocDiff, true);
  assert.ok(b.view.finReview.some(r => r.why === 'date'));
  const a = E.p3ReadOps(READ(org0()), bad, R, null, DAY); assert.equal(a.ops.invoices.filter(x => x.id === 'i2')[0]._fdUnrec, true, 'بلا المفتاح كما كان');
});
