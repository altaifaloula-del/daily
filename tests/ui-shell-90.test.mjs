/* v56.90 «واجهة العمل v2» الدفعة 1 (shell-batch1-90، قرار المالك 2026-12-01) — اختبارات المنطق النقي (ui-shell.js):
   اشتقاق المراحل لكل نوع سجل (أمر شراء، طلب عروض، سند مخزني، صنف) بحالاته الحدّية، والبحث/التجميع/المرشحات، وسجل النشاط، والعرض الافتراضي (س6)،
   وحراسة التوافق الرجعي في الكود (المفتاح مطفأ = الشكل القديم حرفيًا، ولا كتابة ولا حقل ولا قاعدة جديدة). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellOn, shellHub, shellApp, SHELL_APPS, PO_ST, poState, poHadApproval, poStepsOf, poTotalOf, poLineRem, poRecvPct, poRecvNotBilled, poGrnsNotBilled, RFQ_STS, rfqState, rfqStepsOf, rfqQuoted,
  VCH_ST, vchState, vchStepsOf, vchIds, ITEM_ST, itemStateOf, recChatter, defaultView, withinDays, applySearch, groupRows } from '../ui-shell.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const ids = (S) => S.steps.map(s => s.id + (s.cur ? '*' : s.done ? '+' : ''));

test('المفتاح: المخزون بالمفتاح نفسه وحده، ولا يُفتح بأي قيمة غير true، ولا يمس مراكز Hub', () => {
  const on = { uiShell: { v2: true } };
  assert.equal(shellApp(on, 'inv'), true); assert.equal(shellApp({}, 'inv'), false); assert.equal(shellApp(on, 'purchasing'), false, 'المشتريات عبر shellHub لا shellApp');
  for (const o of [null, {}, { uiShell: { v2: 'true' } }, { uiShell: { v2: 1 } }, { uiShell: true }]) assert.equal(shellApp(o, 'inv'), false, JSON.stringify(o));
  assert.equal(shellHub(on, 'inv'), false, 'لا مركز Hub باسم inv'); assert.equal(shellHub(on, 'purchasing'), true);
  assert.deepEqual(Object.keys(SHELL_APPS), ['inv', 'treasury', 'acct'], 'v56.92 الدفعة 2 أضافت الخزينة والمحاسبة بالمفتاح نفسه (tests/ui-shell-92.test.mjs)'); assert.equal(shellOn(on), true);
});

test('أمر الشراء: المراحل من status/decidedBy/approvals القائمة فقط — [بانتظار الاعتماد ←] مفتوح ← جزئي ← مستلم | أُقفل المتبقي', () => {
  assert.deepEqual(ids(poStepsOf({ status: 'pending' })), ['appr*', 'open', 'partial', 'received']);
  assert.deepEqual(ids(poStepsOf({ status: 'open' })), ['open*', 'partial', 'received'], 'أُنشئ «open» مباشرة (لم يحتج اعتمادًا) ⇒ لا مرحلة اعتماد وهمية');
  assert.deepEqual(ids(poStepsOf({ status: 'open', decidedBy: 'س' })), ['appr+', 'open*', 'partial', 'received'], 'اعتُمد ⇒ الاعتماد منجز');
  assert.deepEqual(ids(poStepsOf({ status: 'partial', approvals: [{ tier: 't0' }] })), ['appr+', 'open+', 'partial*', 'received']);
  assert.deepEqual(ids(poStepsOf({ status: 'received' })), ['open+', 'partial+', 'received*']);
  const rj = poStepsOf({ status: 'rejected', decidedBy: 'س' }); assert.deepEqual(ids(rj), ['appr*', 'open', 'partial', 'received']); assert.equal(rj.exc, 'rejected', 'المرفوض استثناء لا مرحلة');
  // قرار المالك 2026-12-01: «أُقفل المتبقي» مرحلة نهائية موازية تحل محل «مستلم» — «جزئي» منجزة لا حالية، و«مستلم» لا تظهر قادمة
  const cl = poStepsOf({ status: 'closed' }); assert.deepEqual(ids(cl), ['open+', 'partial+', 'closed*']); assert.equal(cl.exc, null);
  assert.deepEqual(ids(poStepsOf({ status: 'closed', decidedBy: 'س' })), ['appr+', 'open+', 'partial+', 'closed*']);
  assert.equal(cl.steps.find(s => s.id === 'closed').ar, 'أُقفل المتبقي'); assert.equal(cl.steps.some(s => s.id === 'received'), false);
  // حالات حدّية: غائبة أو مجهولة ⇒ «مفتوح» كما تعرضها الشاشة القائمة (الفرع الأخير «بانتظار التوريد»)
  for (const p of [{}, { status: '' }, { status: 'weird' }, null]) assert.equal(poState(p), 'open', JSON.stringify(p));
  assert.equal(poHadApproval(null), false);
  // مستويات مسار الاعتماد (wfState القائم) ⇒ «المستوى n/m» وهو بانتظار الاعتماد فقط
  const wf = { req: [{ id: 'a', label: 'المالية' }, { id: 'b', label: 'المدير' }], done: [{ id: 'a' }], next: { id: 'b', label: 'المدير' } };
  assert.deepEqual(poStepsOf({ status: 'pending' }, wf).tier, { n: 2, of: 2, label: 'المدير' }); assert.equal(poStepsOf({ status: 'open', decidedBy: 'x' }, wf).tier, null);
  assert.equal(poStepsOf({ status: 'pending' }, { req: [], done: [] }).tier, null, 'بلا مسار مهيّأ ⇒ لا مستوى');
  // الشارات مطابقة لعمود «الاستلام» في الجدول القديم
  assert.deepEqual(Object.fromEntries(Object.entries(PO_ST).map(([k, v]) => [k, v.ar])), { pending: 'بانتظار الاعتماد', rejected: 'مرفوض', open: 'بانتظار التوريد', partial: 'جزئي', received: 'مستلم كاملاً', closed: 'أُقفل المتبقي' });
  const sup = rd('mods/inv/Suppliers.jsx'); for (const v of Object.values(PO_ST)) assert.ok(sup.includes(v.ar), 'الشارة موجودة في الشاشة القائمة: ' + v.ar);
});

test('أمر الشراء: المجموع والمتبقي ونسبة الاستلام بمعادلات الشاشة القائمة (poTotal/remOfLine)', () => {
  const po = { lines: [{ qty: 10, price: 4.5, received: 4, inQc: 2 }, { qty: '5', price: '2', received: 9 }, { qty: 0, price: 9 }] };
  assert.equal(poTotalOf(po), 55); assert.equal(poLineRem(po.lines[0]), 4); assert.equal(poLineRem(po.lines[1]), 0, 'لا متبقٍ سالب');
  assert.equal(poRecvPct(po), 60, 'المستلم فوق المطلوب لا يُحتسب زيادة');
  assert.equal(poTotalOf({ lines: [{ qty: 100, price: 100, received: 40 }] }), 10000);
  assert.equal(poRecvPct({ lines: [] }), 0); assert.equal(poTotalOf(null), 0);
  const src = rd('mods/inv/Suppliers.jsx');
  assert.match(src, /const poTotal = \(p2\) => sum\(p2\.lines \|\| \[\], l => \(Number\(l\.qty\) \|\| 0\) \* \(Number\(l\.price\) \|\| 0\)\);/, 'المعادلة القائمة كما هي');
  assert.match(src, /const remOfLine = \(l\) => Math\.max\(0, \(Number\(l\.qty\) \|\| 0\) - \(Number\(l\.received\) \|\| 0\) - \(Number\(l\.inQc\) \|\| 0\)\);/);
});

test('shell-batch1-90 «مستلَم غير مفوتر» لكل استلام (قرار المالك 2026-12-01 بملاحظة رئيس الحسابات): المقبول × سعر الأمر قبل الضريبة للاستلامات المكتملة غير المربوطة بفاتورة مرحّلة', () => {
  // استلام (GRN) بالشكل الذي تكتبه الشاشة القائمة: lines[k].price = سعر بند الأمر، qc.lines[k].acc = المقبول
  const grn = (id, acc, price, x) => ({ id, grn: 'GRN-' + id, status: 'done', lines: [{ li: 0, qty: acc, price }], qc: { lines: [{ acc, rej: 0 }] }, ...(x || {}) });
  const po = (grns, x) => ({ id: 'po1', lines: [{ qty: 100, price: 100, received: 0 }], grns, ...(x || {}) });
  assert.equal(poTotalOf(po([])), 10000);
  // 1) أمر 10,000 استُلم منه 4,000 بلا فاتورة ⇒ 4,000
  assert.equal(poRecvNotBilled(po([grn('a', 40, 100)])), 4000, 'أمر 10,000 استُلم منه 4,000 بلا فاتورة ⇒ 4,000');
  // 2) استلام 4,000 فُوتر ثم استلام 3,000 لم يُفوتر ⇒ 3,000 (لا يُصفَّر الأمر كله لوجود فاتورة)
  assert.equal(poRecvNotBilled(po([grn('a', 40, 100, { invoiceId: 'inv1' }), grn('b', 30, 100)], { invoiceId: 'inv1', invoiceIds: ['inv1'] })), 3000, 'المفوتر 4,000 ثم 3,000 بلا فاتورة ⇒ 3,000');
  // 3) استلام مطابق فُوتر آليًا: في الاستلام المباشر لا يُنشأ سجل استلام أصلًا، وبعد الفحص يُكتب invoiceId على الاستلام ⇒ 0
  assert.equal(poRecvNotBilled(po([], { invoiceId: 'inv2', invoiceIds: ['inv2'], lines: [{ qty: 100, price: 100, received: 100 }] })), 0, 'مطابق مباشر ⇒ 0');
  assert.equal(poRecvNotBilled(po([grn('a', 100, 100, { invoiceId: 'inv2' })], { invoiceId: 'inv2' })), 0, 'مطابق بعد الفحص ⇒ 0');
  // 4) ما زال قيد الفحص (status 'qc'، لم يُقبل) ⇒ لا يُحسب؛ والمرفوض كله في الفحص (acc = 0) ⇒ لا يُحسب
  assert.equal(poRecvNotBilled(po([{ id: 'q', grn: 'GRN-q', status: 'qc', lines: [{ li: 0, qty: 25, price: 100 }] }, grn('b', 10, 100)])), 1000, 'قيد الفحص لا يُحسب');
  assert.equal(poRecvNotBilled(po([{ id: 'r', status: 'done', lines: [{ li: 0, qty: 5, price: 100 }], qc: { lines: [{ acc: 0, rej: 5 }] } }])), 0, 'المرفوض في الفحص لا يُحسب');
  assert.equal(poRecvNotBilled(po([{ id: 'p', status: 'done', lines: [{ li: 0, qty: 10, price: 100 }, { li: 0, qty: 4, price: 2.5 }], qc: { lines: [{ acc: 6, rej: 4 }, { acc: 4, rej: 0 }] } }])), 610, 'المقبول وحده × السعر (6×100 + 4×2.5)');
  // 5) فاتورة بفرق سعر بانتظار الاعتماد (po.pinv، varHold — ليست في الفواتير بعد ولا invoiceId على الاستلام) ⇒ تُحسب (2105 مفتوح حتى الترحيل)
  const pend = po([grn('a', 40, 100)], { pinv: { id: 'invP', invoiceNo: 'S-9', varHold: true, varPct: 12, grnRefs: ['a'] } });
  assert.equal(poRecvNotBilled(pend), 4000, 'بانتظار اعتماد الفرق ⇒ يُحسب'); assert.deepEqual(poGrnsNotBilled(pend).map(g => g.id), ['a']);
  // 6) فاتورة مرحّلة برقم فارغ: الربط بالمعرّف (grn.invoiceId) لا بالرقم ⇒ مربوطة ⇒ 0
  const invs = [{ id: 'invE', invoiceNo: '', amount: 4600 }];
  assert.equal(poRecvNotBilled(po([grn('a', 40, 100, { invoiceId: invs[0].id })], { invoiceId: 'invE', invoiceIds: ['invE'] })), 0, 'فاتورة مرحّلة بلا رقم ⇒ مربوطة');
  // قبل الضريبة وبالتقريب لهللتين، ومدخلات ناقصة
  assert.equal(poRecvNotBilled(po([grn('a', 3, 3.25), { id: 'x', status: 'done', lines: [{ qty: 2, price: '7' }], qc: { lines: [{ acc: '2' }] } }])), 23.75);
  assert.equal(poRecvNotBilled(null), 0); assert.equal(poRecvNotBilled({ lines: [{ qty: 9, price: 4, received: 9 }] }), 0, 'بلا سجلات استلام ⇒ 0 (لا يُشتق من received)');
  assert.equal(poRecvNotBilled(po([{ id: 'z', status: 'done', lines: [{ qty: 3, price: 5 }] }])), 0, 'استلام بلا فحص مسجّل ⇒ المقبول 0 (كما في الشاشة القائمة)');
  // الربط نفسه في الشاشة القائمة (grnsToBill) — ونستبعد منه فقط شرط pinv عمدًا
  const src = rd('mods/inv/Suppliers.jsx');
  assert.match(src, /const grnsToBill = \(p2\) => \(p2\.grns \|\| \[\]\)\.filter\(g => g\.status === 'done' && !g\.invoiceId && !\(p2\.pinv && \(p2\.pinv\.grnRefs \|\| \[\]\)\.includes\(g\.id\)\) && g\.lines\.some\(\(l, k\) => \(\(g\.qc\.lines\[k\] \|\| \{\}\)\.acc \|\| 0\) > 0\)\);/, 'ربط الاستلام بالفاتورة في الشاشة القائمة كما هو');
  assert.match(src, /grns: \(x\.grns \|\| \[\]\)\.map\(g => inv\.grnRefs\.includes\(g\.id\) \? \{ \.\.\.g, invoiceId: inv\.id \} : g\)/, 'invoiceId يُكتب على الاستلام عند ترحيل الفاتورة (postInv)');
  assert.match(src, /let pv = \{ \.\.\.inv, varHold: true, submittedEmail: me\.email \|\| '' \};/, 'فاتورة فرق السعر المعلّقة تُحفظ على الأمر (pinv) لا في الفواتير');
  assert.ok(src.includes('const r = pmHold(d, pv)'));
  assert.match(rd('po-merge-core.js'), /ids\.has\(x\.id\) \? \{ \.\.\.x, pinv: pv \}/);
  assert.match(src, /invN: invs\.length/, 'عدد الفواتير المربوطة بالمعرّف (ولو بلا رقم)');
  const app = rd('mods/shell/PoApp.jsx'); assert.match(app, /_rnb: poRecvNotBilled\(p\)/); assert.doesNotMatch(app, /Received not invoiced/); assert.match(app, /en: 'Received, not billed', info: \[/);
});
test('طلب عروض الأسعار: مفتوح ← مُرسى، و«ملغى» استثناء — من RFQ_ST القائمة', () => {
  assert.deepEqual(ids(rfqStepsOf({ status: 'open' })), ['open*', 'awarded']); assert.deepEqual(ids(rfqStepsOf({ status: 'awarded' })), ['open+', 'awarded*']);
  const c = rfqStepsOf({ status: 'cancelled' }); assert.deepEqual(ids(c), ['open*', 'awarded']); assert.equal(c.exc, 'cancelled');
  assert.equal(rfqState({}), 'open'); assert.equal(rfqState({ status: 'x' }), 'open');
  assert.deepEqual(rfqQuoted({ quotes: { a: {}, b: {} }, suppliers: ['a', 'b', 'c'] }), { n: 2, of: 3 }); assert.deepEqual(rfqQuoted(null), { n: 0, of: 0 });
  const app = rd('App.jsx'); assert.match(app, /const RFQ_ST = \{ open: \{ ar: 'مفتوح'[^}]*\}, awarded: \{ ar: 'مُرسى'[^}]*\}, cancelled: \{ ar: 'ملغى'[^}]*\} \};/, 'الحالات الثلاث القائمة وحدها');
  for (const k of ['open', 'awarded', 'cancelled']) assert.ok(RFQ_STS[k]);
});

test('السند المخزني: سندات الحركة بلا مراحل (تُسجَّل عند الحفظ)، والتحويل وحده: في الطريق ← مستلَم', () => {
  for (const t of ['rcv', 'iss', 'wst', 'adj', 'opn', 'prd']) { const S = vchStepsOf({ type: t }); assert.equal(S.steps, null, t); assert.equal(S.state, 'posted'); }
  assert.deepEqual(ids(vchStepsOf({ type: 'trf', st: 'sent' })), ['sent*', 'received']); assert.deepEqual(ids(vchStepsOf({ type: 'trf', st: 'received' })), ['sent+', 'received*']);
  assert.equal(vchState({ type: 'trf' }), 'sent', 'تحويل بلا st ⇒ في الطريق (كما في voucherHtml)'); assert.equal(vchStepsOf(null).steps, null);
  const ops = { stockMoves: [{ id: 'm1', vno: 'RCV-M-00001' }, { id: 'm2', vno: 'RCV-M-00001' }, { id: 'm3', vno: 'ISS-M-00001' }], whMoves: [{ id: 'w1', vno: 'RCV-M-00001' }], whTransfers: [{ id: 't1', no: 'TR-0001' }, { id: 't2' }] };
  assert.deepEqual(vchIds({ type: 'rcv', no: 'RCV-M-00001' }, ops), ['m1', 'm2', 'w1']); assert.deepEqual(vchIds({ type: 'trf', no: 'TR-0001' }, ops), ['t1']);
  assert.deepEqual(vchIds({ type: 'trf', no: 't2' }, ops), ['t2'], 'تحويل بلا رقم ⇒ معرّفه (كما في voucherList)'); assert.deepEqual(vchIds(null, ops), []);
  const app = rd('App.jsx'); assert.match(app, /if \(t\.kind === 'b2b-in' \|\| !\['sent', 'received'\]\.includes\(t\.status\)\) return;/, 'voucherList تُدرج المرسَل والمستلَم فقط');
  assert.ok(VCH_ST.sent && VCH_ST.received && VCH_ST.posted);
});

test('الصنف: لا مراحل؛ الحالة كما في stateOf القائمة (اطلب الآن ≤ الحد، قارب الحد ≤ 130%)', () => {
  assert.equal(itemStateOf({ minQty: 10 }, 10, true), 'low'); assert.equal(itemStateOf({ minQty: 10 }, 13, true), 'near'); assert.equal(itemStateOf({ minQty: 10 }, 13.01, true), 'ok');
  assert.equal(itemStateOf({}, -5, true), 'ok', 'بلا حد ⇒ جيد (الرصيد السالب يظهر رقمًا أحمر لا حالة)'); assert.equal(itemStateOf({ isActive: false, minQty: 10 }, 0, true), 'off');
  assert.equal(itemStateOf({ type: 'service' }, 0, false), 'nostock'); assert.equal(itemStateOf(null, 0, true), 'ok');
  const inv = rd('mods/inv/Inventory.jsx'); assert.match(inv, /if \(mn > 0 && b <= mn\) return \['b-rose', 'اطلب الآن'\];\s*if \(mn > 0 && b <= mn \* 1\.3\) return \['b-amber', 'قارب الحد'\];/);
  assert.equal(ITEM_ST.low.ar, 'اطلب الآن'); assert.equal(ITEM_ST.near.ar, 'قارب الحد');
});

test('سجل النشاط: من حقول السجل + سجل التدقيق بـ targetId (ومنه المفصول بفواصل)، الأحدث أولًا، وبلا تكرار للإنشاء', () => {
  const po = { id: 'p1', by: 'منى', at: '2026-11-01T09:00:00', reqNo: 'PR-3', approvals: [{ tier: 't1', label: 'المالية', by: 'سارة', at: '2026-11-02T09:00:00' }], decidedBy: 'سارة', decidedAt: '2026-11-02T10:00:00', status: 'partial',
    grns: [{ grn: 'GRN-1', by: 'ليلى', at: '2026-11-03T09:00:00', qc: { by: 'ريم', at: '2026-11-03T12:00:00' } }, null], closedBy: '' };
  const audit = [{ id: 'x', targetId: 'p1,p2', actionType: 'create', title: 'ترسية', timestamp: '2026-11-01T08:00:00' }, { id: 'y', targetId: 'p11', title: 'غيره' }];
  const L = recChatter('po', po, audit); assert.deepEqual(L.map(e => e.k), ['q0', 'g0', 'dc', 'ap0', 'ax']);
  assert.equal(L.some(e => e.k === 'cr'), false, 'الإنشاء من سجل التدقيق وحده'); assert.equal(L.find(e => e.k === 'dc').ar, 'اعتمد أمر الشراء');
  assert.equal(recChatter('po', { id: 'p', status: 'rejected', decidedBy: 'س', rejectNote: 'غالي', by: 'م' }, []).find(e => e.k === 'dc').ar, 'رفض أمر الشراء — غالي');
  assert.equal(recChatter('po', { id: 'p', grns: [{ grn: 'G', by: 'م', qc: { direct: true, by: 'م' } }] }, []).some(e => e.k === 'q0'), false, 'الاستلام المباشر بلا فحص منفصل');
  const r = recChatter('rfq', { id: 'r1', by: 'م', at: '2026-11-01', quotes: { s1: { by: 'س', at: '2026-11-02' } }, award: { by: 'ل', at: '2026-11-03', poNos: ['PO-1', 'PO-2'] } }, [], { supName: (x) => x === 's1' ? 'مورد أ' : x });
  assert.deepEqual(r.map(e => e.k), ['aw', 'qs1', 'cr']); assert.equal(r[1].ar, 'أدخل عرض مورد أ'); assert.match(r[0].ar, /PO-1، PO-2/); assert.match(r[0].en, /PO-1, PO-2/);
  const c = recChatter('rfq', { id: 'r2', status: 'cancelled', cancelledBy: 'م', cancelledAt: '2026-11-05', cancelReason: 'لا حاجة' }, []); assert.equal(c[0].ar, 'ألغى الطلب — لا حاجة');
  const v = recChatter('vch', { type: 'trf', by: 'س', at: '2026-11-01T10:00:00', st: 'received', recvBy: 'ل', recvDate: '2026-11-02' }, [{ id: 'a', targetId: 't1', title: 'استلم', timestamp: '2026-11-02T11:00:00' }], { ids: ['t1'] });
  assert.deepEqual(v.map(e => e.src), ['audit', 'rec', 'rec']);
  assert.deepEqual(recChatter('vch', { type: 'rcv', by: 'س' }, [{ targetId: 'm1', actionType: 'create', title: 'أصدر' }], { ids: ['m1'] }).map(e => e.k), ['a0'], 'إنشاء السند من سجل التدقيق وحده');
  assert.deepEqual(recChatter('item', { id: 'i1', archivedAt: '2026-11-01', archivedBy: 'م' }, []).map(e => e.k), ['ar']);
  assert.deepEqual(recChatter('item', null, audit), []); assert.deepEqual(recChatter('po', { id: '' }, audit, { ids: [] }), [], 'بلا معرّف ⇒ لا مطابقة لسجل التدقيق');
});

test('البحث والتجميع والمرشحات الافتراضية (س4) على صفوف الأوامر — «أو» داخل المجموعة و«و» بينها', () => {
  const rows = [{ id: 1, s: 'pending', a: 1 }, { id: 2, s: 'open' }, { id: 3, s: 'partial', a: 1 }, { id: 4, s: 'received' }, { id: 5, s: 'closed' }, { id: 6, s: 'rejected' }];
  const defs = { fields: {}, filters: [{ id: 'live', grp: 'st', test: r => ['pending', 'open', 'partial'].includes(r.s) }, { id: 'received', grp: 'st', test: r => r.s === 'received' }, { id: 'alert', grp: 'fl', test: r => !!r.a }] };
  assert.deepEqual(applySearch(rows, { flt: ['live'] }, defs).map(r => r.id), [1, 2, 3], 'الافتراضي: غير المكتملة');
  assert.deepEqual(applySearch(rows, { flt: ['live', 'received'] }, defs).map(r => r.id), [1, 2, 3, 4]);
  assert.deepEqual(applySearch(rows, { flt: ['live', 'alert'] }, defs).map(r => r.id), [1, 3]);
  assert.deepEqual(groupRows(rows, r => ({ k: r.s }), ['pending', 'open', 'partial', 'received', 'closed', 'rejected']).map(g => g.k), ['pending', 'open', 'partial', 'received', 'closed', 'rejected']);
  // السندات: «آخر 30 يومًا» كفترة الشاشة القائمة الافتراضية
  assert.equal(withinDays('2026-11-01', '2026-12-01', 30), true); assert.equal(withinDays('2026-10-31', '2026-12-01', 30), false); assert.equal(withinDays('2026-12-02', '2026-12-01', 30), false, 'المستقبل خارجها');
  assert.equal(withinDays('', '2026-12-01', 30), false); assert.equal(withinDays('2026-12-01T23:00:00', '2026-12-01', 0), true);
  assert.match(rd('mods/inv/StockVouchers.jsx'), /d\.setDate\(d\.getDate\(\) - 30\)/, 'الشاشة القائمة: آخر 30 يومًا');
});

test('س6: قائمة على الحاسوب وبطاقات على الجوال، والمحفوظ على الجهاز يغلب', () => {
  assert.equal(defaultView(null, false), 'list'); assert.equal(defaultView(null, true), 'kanban');
  assert.equal(defaultView('list', true), 'list'); assert.equal(defaultView('kanban', false), 'kanban'); assert.equal(defaultView('evil', true), 'kanban');
});

test('حراسة الكود: المفتاح مطفأ ⇒ الشكل القديم حرفيًا في الشاشات الأربع، ولا كتابة ولا لون ولا قاعدة جديدة', () => {
  const sup = rd('mods/inv/Suppliers.jsx');
  assert.match(sup, /\{shell && tab === 'po' && <PoApp /); assert.match(sup, /\{tab === 'po' && !shell && \(/); assert.match(sup, /\{!\(shell && \(tab === 'inv' \|\| tab === 'po'\)\) && <div className="grid g4">/);
  const rfq = rd('mods/inv/Rfq.jsx'); assert.match(rfq, /\{!shell && <>/); assert.match(rfq, /\{shell && <RfqApp /);
  assert.match(rfq, /\{cur && C && <div className="card" data-rfqview>\s*\{rfqHead\}\s*\{rfqMain\}\s*<\/div>\}/, 'التفاصيل كما كانت (رأس + تفاصيل)');
  const inv = rd('mods/inv/Inventory.jsx'); assert.match(inv, /const shell = shellApp\(org, 'inv'\)/); assert.match(inv, /\{!shell && <div className="abar">/); assert.match(inv, /\{view === 'items' && !shell && \(/);
  assert.match(inv, /\{shell && view === 'items' && <ItemsApp /); assert.match(inv, /\{\.\.\.\(shell \? \{ shell: true, pulse, /, 'السندات: shell يُمرَّر مع المفتاح فقط');
  const sv = rd('mods/inv/StockVouchers.jsx'); assert.match(sv, /if \(shell\) return \(<>/); assert.match(sv, /\{vfModal\}\n    <\/div>\);/, 'نافذة «سند جديد» نفسها في الشكلين');
  const hub = rd('mods/shell/ShellHub.jsx'); assert.match(hub, /cur === 'rfq' \? <Cur \{\.\.\.rest\} shell=\{\{\}\} \/>/);
  for (const f of ['ui-shell.js', 'mods/shell/ShellV2.jsx', 'mods/shell/ShellHub.jsx', 'mods/shell/PoApp.jsx', 'mods/shell/RfqApp.jsx', 'mods/shell/ItemsApp.jsx', 'mods/shell/VchApp.jsx']) {
    const s = rd(f); assert.doesNotMatch(s, /\bcommit(Org)?\(|collection\(|setDoc\(|addDoc\(|updateDoc\(|fetch\(/, f + ': لا كتابة ولا قراءة خادم');
    assert.doesNotMatch(s, /#[0-9A-Fa-f]{3,6}\b(?![-\w])/, f + ': لا لون مكتوب يدويًا'); assert.doesNotMatch(s, /odoo/i, f);
  }
  for (const r of ['firestore.rules', 'firestore.tenant.rules']) assert.doesNotMatch(rd(r), /uiShell/, r);
  // الإجراءات في الواجهة الجديدة تُبنى بشروط الشاشة القديمة نفسها (لا مسار كتابة جديد)
  assert.match(sup, /const poActs = \(p2\) =>/); for (const fn of ['decidePo(p2, true)', 'decidePo(p2, false)', 'openCv(p2)', 'decidePinv(p2, true)', 'closeRest(p2)', 'retOpen(p2)', 'printPO(p2)']) assert.ok(sup.split(fn).length >= 3, fn + ' في الشكلين');
});
