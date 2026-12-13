/* v56.92 «واجهة العمل v2» الدفعة 2 (shell-batch2-92، spec §7؛ المالك: «المضي بالترتيب») — اختبارات المنطق النقي (ui-shell.js):
   اشتقاق المراحل لسندات القبض والصرف وأوامر الصرف والقيود اليدوية من الحقل status القائم وحده (بحالاته الحدّية)، والمرشحات والمؤشرات،
   وسجل النشاط، وحراسة التوافق الرجعي في الكود (المفتاح مطفأ = الشكل القديم حرفيًا، ولا كتابة من حقول العرض، ولا حقل ولا قاعدة جديدة). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellApp, shellHub, SHELL_APPS, FIN_ST, FIN_ORDER, finState, cvHadAppr, dsHadAppr, jeHadAppr, finStepsOf, cvStepsOf, dsStepsOf, jeStepsOf,
  CV_KINDS, CV_PT, cvPtOf, cvAllocSum, cvPayMonth, DS_METHOD, CV_PM, JE_KIND, jeKind, jeTotals, jeReversalOf, inMonth, withinDays, applySearch, recChatter, finApprBy } from '../ui-shell.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const ids = (S) => (S.steps ? S.steps.map(s => s.id + (s.cur ? '*' : s.done ? '+' : '')) : null);

test('shell-batch2-92 المفتاح: الخزينة والمحاسبة بالمفتاح نفسه وحده (true صريحة)، ولا مركز Hub جديد', () => {
  const on = { uiShell: { v2: true } };
  for (const a of ['treasury', 'acct', 'inv']) { assert.equal(shellApp(on, a), true, a); assert.equal(shellApp({}, a), false, a); }
  for (const o of [null, {}, { uiShell: { v2: 'true' } }, { uiShell: { v2: 1 } }, { uiShell: true }, { uiShell: { v2: false } }]) for (const a of ['treasury', 'acct']) assert.equal(shellApp(o, a), false, a + ' ' + JSON.stringify(o));
  assert.equal(shellHub(on, 'finhub'), false, 'المركز نفسه لا يتحول — التطبيقان يرسمان إطارهما');
  for (const a of ['entities', 'cardrec', 'ibanctl', 'purchasing']) assert.equal(shellApp(on, a), false, a);
  assert.deepEqual(Object.keys(SHELL_APPS).sort(), ['acct', 'inv', 'treasury']);
});

test('الحالة كما تقرؤها cvLive/dsLive/jeLive القائمة: بلا status أو posted ⇒ مرحّل؛ والمجهولة «غير مرحّل» لا مرحّل', () => {
  for (const r of [{}, { status: '' }, { status: null }, { status: 'posted' }]) assert.equal(finState(r), 'posted', JSON.stringify(r));
  for (const s of ['pending', 'rejected', 'withdrawn']) assert.equal(finState({ status: s }), s);
  for (const s of ['void', 'draft', 'POSTED', 'x']) assert.equal(finState({ status: s }), 'other', s + ': الدوال القائمة لا ترحّلها');
  assert.equal(finState(null), 'posted', 'غياب السجل كالقديم بلا حالة');
  // المطابقة مع الدوال القائمة حرفيًا في App.jsx
  const app = rd('App.jsx');
  assert.match(app, /const cvLive = \(v\) => !v\.status \|\| v\.status === 'posted';/); assert.match(app, /const dsLive = \(x\) => !x\.status \|\| x\.status === 'posted';/);
  assert.match(app, /const jeLive = \(j\) => !j \|\| !j\.status \|\| j\.status === 'posted';/);
  assert.deepEqual(Object.keys(FIN_ST).sort(), [...FIN_ORDER].sort());
  assert.equal(FIN_ST.pending.ar, 'بانتظار الاعتماد'); assert.equal(FIN_ST.rejected.ar, 'مرفوض'); assert.equal(FIN_ST.withdrawn.ar, 'مسحوب');
  const cvs = rd('mods/acct/CashVouchers.jsx'); for (const t of ['بانتظار الاعتماد', 'مرفوض', 'مسحوب', 'رحّله المالك بنفسه']) assert.ok(cvs.includes(t), 'الوسم في الشاشة القائمة: ' + t);
});

test('سند القبض/الصرف: بانتظار الاعتماد ← معتمد ومرحّل لما مرّ بالاعتماد فقط؛ القديم وسند المالك المباشر بلا شريط؛ المرفوض والمسحوب استثناء', () => {
  // بلا حالة (القديم، وكل سند خارج نطاق org.cvAppr، وكل سند قبض/مقاصّة/تحويل) ⇒ مسجّل ومرحّل بلا شريط
  for (const v of [{ kind: 'rv' }, { kind: 'pv' }, { kind: 'tv' }, { kind: 'ov', status: 'posted', selfPosted: true }]) { const S = cvStepsOf(v); assert.equal(S.steps, null, JSON.stringify(v)); assert.equal(S.state, 'posted'); assert.equal(S.exc, null); }
  assert.equal(cvHadAppr({ status: 'posted', selfPosted: true, approvedBy: 'م' }), false, 'سند المالك المباشر: لا اعتماد وهمي');
  assert.deepEqual(ids(cvStepsOf({ kind: 'pv', status: 'pending' })), ['appr*', 'posted']);
  // قرار المالك 1: المرحّل بلا selfPosted وبلا دليل صريح ⇒ لا شريط ولا تصنيف، و«اعتمده: <الاسم>» محايد
  assert.equal(cvStepsOf({ kind: 'pv', status: 'posted', approvedBy: 'س', by: 'م' }).steps, null, 'لا استنتاج من اختلاف الأسماء');
  assert.equal(cvStepsOf({ kind: 'pv', status: 'posted', approvedBy: 'س', by: 'س' }).steps, null, 'ولا من تطابقها');
  assert.equal(finApprBy({ kind: 'pv', status: 'posted', approvedBy: 'س' }), 'س'); assert.equal(finApprBy({ status: 'pending', approvedBy: 'س' }), ''); assert.equal(finApprBy({ kind: 'rv' }), ''); assert.equal(finApprBy(null), '');
  assert.deepEqual(ids(cvStepsOf({ kind: 'pv', status: 'posted', approvedBy: 'س', approvals: [{ tier: 't1' }] })), ['appr+', 'posted*'], 'له مستويات اعتماد صريحة ⇒ مرّ بالاعتماد');
  assert.equal(cvStepsOf({ kind: 'pv', status: 'posted', selfPosted: true, approvals: [{ tier: 't1' }] }).steps, null, 'selfPosted صريح يغلب');
  const rj = cvStepsOf({ kind: 'pv', status: 'rejected', rejectReason: 'خطأ' }); assert.deepEqual(ids(rj), ['appr*', 'posted']); assert.equal(rj.exc, 'rejected');
  const wd = cvStepsOf({ kind: 'pv', status: 'withdrawn' }); assert.deepEqual(ids(wd), ['appr*', 'posted']); assert.equal(wd.exc, 'withdrawn');
  const ot = cvStepsOf({ kind: 'pv', status: 'void' }); assert.equal(ot.steps, null); assert.equal(ot.state, 'other');
  assert.equal(cvStepsOf({ status: 'pending' }).tier, null, 'لا مستويات لسندات الصرف');
  // المصدر في الكود: الحالات الأربع وحدها تُكتب
  const src = rd('mods/acct/CashVouchers.jsx');
  assert.match(src, /if \(cvNeedsAppr\(org, v\)\) v = (?:jeOwner|jePoster)\(me\) \? \{ \.\.\.v, status: 'posted', approvedBy: me\.name, approvedAt: nowISO\(\), selfPosted: true \} : \{ \.\.\.v, status: 'pending', byId: me\.id \|\| '' \};/);
  assert.match(src, /status: act === 'wd' \? 'withdrawn' : 'rejected'/); assert.match(rd('App.jsx'), /const posted = \{ \.\.\.v, status: 'posted', approvedBy: me\.name, approvedAt: nowISO\(\) \};/);
  assert.match(rd('App.jsx'), /const cvNeedsAppr = \(org, v\) => v && v\.kind === 'pv' && cvApprAt\(org, v\.date\);/, 'سند الصرف وحده يحتاج اعتمادًا');
});

test('أمر الصرف: النمط نفسه من DisbursementForm/decideDs — والمعلّق الذي سُلِّم نقده يبقى معلّقًا (التسليم وسم لا مرحلة)', () => {
  assert.equal(dsStepsOf({}).steps, null, 'خارج نطاق ضوابط أوامر الصرف ⇒ بلا حالة ⇒ مسجّل ومرحّل');
  assert.equal(dsStepsOf({ status: 'posted', selfPosted: true }).steps, null, 'أمر المالك داخل النطاق ⇒ مرحّل مباشرة');
  assert.deepEqual(ids(dsStepsOf({ status: 'pending', cashAt: '2026-11-01' })), ['appr*', 'posted'], 'سُلِّم النقد قبل الاعتماد: ما زال بانتظار الاعتماد');
  assert.deepEqual(ids(dsStepsOf({ status: 'posted', approvedBy: 'س', lateAppr: true, cashAt: '2026-11-01' })), ['appr+', 'posted*'], 'lateAppr لا تكتبه إلا decideDs عند الاعتماد ⇒ دليل صريح');
  // قرار المالك 1: أوامر الصرف القديمة (v56.29–v56.30) المرحّلة بلا selfPosted ⇒ نص محايد لا «رحّله المالك بنفسه» ولا شريط
  const legacy = { status: 'posted', by: 'م', approvedBy: 'م', postDate: '2026-11-02' };
  assert.equal(dsHadAppr(legacy), false); assert.equal(dsStepsOf(legacy).steps, null); assert.equal(finApprBy(legacy), 'م');
  assert.equal(recChatter('ds', legacy, []).some(e => /المالك/.test(e.ar) || /owner/i.test(e.en)), false, 'لا ادعاء «المالك» بلا وسم selfPosted');
  assert.equal(dsStepsOf({ status: 'posted', approvedBy: 'س', by: 'م' }).steps, null, 'لا استنتاج من اختلاف الأسماء');
  assert.match(rd('mods/acct/Treasury.jsx'), /\.\.\.\(ok \? \{ postDate: td0, \.\.\.\(hd \? \{ lateAppr: true \} : \{\}\) \} : \{\}\)/, 'lateAppr من decideDs وحدها');
  assert.equal(dsStepsOf({ status: 'rejected', cashAt: '2026-11-01' }).exc, 'rejected'); assert.equal(dsStepsOf({ status: 'withdrawn' }).exc, 'withdrawn');
  for (const x of [{}, { status: 'pending' }, { status: 'rejected' }, { status: 'withdrawn' }, { status: 'posted', selfPosted: true }, { status: 'posted', approvals: [{}] }, { status: 'void' }]) assert.equal(dsHadAppr(x), cvHadAppr(x), JSON.stringify(x));
  const app = rd('App.jsx');
  assert.match(app, /\.\.\.\(route \? \{ status: direct \? 'posted' : 'pending', \.\.\.\(direct \? \{ approvedBy: me\.name, approvedAt: nowISO\(\), postDate: today\(\), \.\.\.\((?:jeOwner|jePoster)\(me\) \? \{ selfPosted: true \} : \{\}\) \} : \{\}\) \} : \{\}\) \};/);
  assert.match(rd('mods/acct/Treasury.jsx'), /const st = ok \? 'posted' : withdraw \? 'withdrawn' : 'rejected';/);
});

test('القيد اليدوي: بانتظار الاعتماد ← معتمد ومرحّل؛ المرحّل بلا مستويات بلا شريط ولا حكم من الأسماء (قرار المالك 1)؛ ومستويات wfState القائمة بجانب الشريط', () => {
  assert.equal(jeStepsOf({}).steps, null, 'قديم بلا حالة'); assert.equal(jeStepsOf({ status: 'posted', by: 'م', approvedBy: 'م' }).steps, null, 'قيد المالك المباشر (saveJm direct)');
  assert.deepEqual(ids(jeStepsOf({ status: 'pending', by: 'م' })), ['appr*', 'posted']);
  // قرار المالك 1: سيناريو الاسم نفسه لشخصين مختلفين (byId مختلف عن المعتمد) — لا يُعرض «قيد المالك المباشر»
  const same = { status: 'posted', by: 'سمي', byId: 'u1', approvedBy: 'سمي' };
  assert.equal(jeHadAppr(same), false); assert.equal(finApprBy(same), 'سمي', '«اعتمده: سمي» محايد');
  const sc = recChatter('je', same, []); assert.equal(sc.some(e => /المالك|مباشرة/.test(e.ar) || /owner|directly/i.test(e.en)), false, 'لا «رحّله مباشرة (قيد المالك)»');
  assert.equal(sc.find(e => e.k === 'dc').ar, 'اعتمد القيد'); assert.equal(sc.find(e => e.k === 'dc').who, 'سمي');
  assert.equal(jeStepsOf({ status: 'posted', by: 'م', approvedBy: 'س' }).steps, null, 'ولا استنتاج من اختلاف الأسماء');
  assert.doesNotMatch(rd('ui-shell.js'), /approvedBy\s*(===|!==)\s*\w+\.by\b/, 'لا مقارنة أسماء في الحكم');
  assert.deepEqual(ids(jeStepsOf({ status: 'posted', by: 'م', approvedBy: 'م', approvals: [{ tier: 't1' }] })), ['appr+', 'posted*'], 'له مستويات ⇒ مرّ بالاعتماد');
  const rj = jeStepsOf({ status: 'rejected', by: 'م', rejectedBy: 'س' }); assert.equal(rj.exc, 'rejected'); assert.deepEqual(ids(rj), ['appr*', 'posted']);
  assert.equal(jeStepsOf({ status: 'weird' }).state, 'other'); assert.equal(jeHadAppr(null), false);
  const wf = { req: [{ id: 'a', label: 'المحاسب' }, { id: 'b', label: 'المالية' }], done: [{ id: 'a' }], next: { id: 'b', label: 'المالية' } };
  assert.deepEqual(jeStepsOf({ status: 'pending' }, wf).tier, { n: 2, of: 2, label: 'المالية' }); assert.equal(jeStepsOf({ status: 'posted', approvedBy: 'س', by: 'م' }, wf).tier, null);
  assert.equal(jeStepsOf({ status: 'pending' }, { req: [], done: [] }).tier, null);
  const acc = rd('mods/acct/Accounting.jsx');
  assert.match(acc, /status: direct \? 'posted' : 'pending', \.\.\.\(direct \? \{ approvedBy: me\?\.name \|\| '', approvedAt: nowISO\(\) \} : \{\}\),/, 'قيد المالك: approvedBy = اسمه (= by)');
  assert.match(acc, /status: ok \? 'posted' : 'rejected', \.\.\.\(ok \? \{ approvedBy: me\?\.name \|\| '', approvedAt: nowISO\(\) \} : \{ rejectedBy: me\?\.name \|\| '', rejectedAt: nowISO\(\), rejectReason: reason \}\)/);
  assert.match(rd('App.jsx'), /const canApproveJe = \(me, j\) => [^\n]*\(!j \|\| \(j\.byId \? j\.byId !== me\.id : j\.by !== me\.name\)\);/, 'لا يعتمد أحد قيدًا أدخله');
});

test('القيد: النوع كما يسمّيه المحرك، والمجاميع والتوازن، والقيد العكسي القائم', () => {
  assert.equal(jeKind({ opening: true }), 'open'); assert.equal(jeKind({ vatClose: {} }), 'vatc'); assert.equal(jeKind({ vatPay: {} }), 'vatp'); assert.equal(jeKind({ mizanSales: 1 }), 'mzs'); assert.equal(jeKind({}), 'man'); assert.equal(jeKind(null), 'man');
  assert.match(rd('App.jsx'), /src: j\.opening \? 'قيد افتتاحي' : j\.vatClose \? 'إقفال ضريبي' : j\.vatPay \? 'سداد ضريبة' : \(j\.mizanSales \? 'مبيعات مستوردة' : 'قيد يدوي'\)/);
  for (const k of ['man', 'open', 'vatc', 'vatp', 'mzs']) assert.ok(JE_KIND[k].ar && JE_KIND[k].en);
  assert.deepEqual(jeTotals({ lines: [{ code: '1101', debit: 100.004 }, { code: '5901', credit: '100' }] }), { d: 100, c: 100, ok: true });
  assert.deepEqual(jeTotals({ lines: [{ debit: 10 }, { credit: 9.5 }] }), { d: 10, c: 9.5, ok: false }); assert.deepEqual(jeTotals(null), { d: 0, c: 0, ok: true });
  const L = [{ id: 'a' }, { id: 'r1', reverses: 'a', status: 'rejected' }, { id: 'r2', reverses: 'a', status: 'pending' }];
  assert.equal(jeReversalOf(L, L[0]).id, 'r2', 'المرفوض لا يُعد عكسًا'); assert.equal(jeReversalOf(L, { id: 'zz' }), null);
  assert.match(rd('mods/acct/Accounting.jsx'), /const rv = \(ops\.journalManual \|\| \[\]\)\.find\(x => x\.reverses === jid && x\.status !== 'rejected'\);/);
});

test('السند: نوع الجهة والتوزيع والطرق بأسمائها القائمة', () => {
  assert.equal(cvPtOf({ kind: 'tv' }), 'tv'); assert.equal(cvPtOf({ kind: 'ov' }), 'ov'); assert.equal(cvPtOf({ kind: 'rv', party: { t: 'cust' } }), 'cust'); assert.equal(cvPtOf(null), '');
  assert.equal(cvAllocSum({ alloc: [{ amount: 100.005 }, { amount: '50' }, null] }), 150.01); assert.equal(cvAllocSum({}), 0);
  const app = rd('App.jsx'); for (const [k, v] of Object.entries(CV_KINDS)) assert.ok(app.includes(k + ": { ar: '" + v.ar + "'"), 'CV_KIND: ' + v.ar);
  const cvs = rd('mods/acct/CashVouchers.jsx'); assert.match(cvs, /const PT = \{ cust: 'عميل', sup: 'مورد', acc: 'حساب من الدليل', emp: 'موظف' \};/);
  for (const k of ['cust', 'sup', 'acc', 'emp']) assert.ok(CV_PT[k]);
  assert.match(rd('mods/acct/Treasury.jsx'), /\{ cash: 'نقداً', bank_transfer: 'تحويل بنكي', cheque: 'شيك' \}\[x\.method\]/); assert.deepEqual(Object.keys(DS_METHOD), ['cash', 'bank_transfer', 'cheque']);
  assert.deepEqual(Object.keys(CV_PM), ['cash', 'bank', 'cheque']);
});

test('المرشحات والمؤشرات (س2/س4): الافتراضي «آخر 30 يومًا»، ومعادلات المؤشرات على صفوف حقيقية الشكل', () => {
  const td = '2026-12-15';
  assert.equal(inMonth('2026-12-01', td), true); assert.equal(inMonth('2026-11-30', td), false); assert.equal(inMonth('', td), false);
  const V = [{ id: 1, kind: 'rv', amount: 100, date: '2026-12-02' }, { id: 2, kind: 'rv', amount: 50, date: '2026-12-03', status: 'pending' }, { id: 3, kind: 'pv', amount: 70, date: '2026-12-04', status: 'posted', approvedBy: 'س' },
    { id: 4, kind: 'pv', amount: 30, date: '2026-11-20', status: 'rejected' }, { id: 5, kind: 'pv', amount: 999, date: '2026-10-01' }, { id: 6, kind: 'tv', amount: 500, date: '2026-12-05' }].map(v => ({ ...v, _st: finState(v) }));
  // المعادلات نفسها في CvApp.jsx
  const sumOf = (L) => L.reduce((t, r) => t + r.amount, 0);
  assert.equal(sumOf(V.filter(r => r.kind === 'rv' && r._st === 'posted' && inMonth(r.date, td))), 100, 'قبض مرحّل هذا الشهر: المعلّق لا يُحسب');
  assert.equal(sumOf(V.filter(r => r.kind === 'pv' && r._st === 'posted' && inMonth(r.date, td))), 70);
  assert.deepEqual(V.filter(r => r._st === 'pending').map(r => r.id), [2]); assert.deepEqual(V.filter(r => r._st === 'rejected' || r._st === 'withdrawn').map(r => r.id), [4]);
  const defs = { fields: {}, filters: [{ id: 'recent', grp: 'dt', test: r => withinDays(r.date, td, 30) }, { id: 'pending', grp: 'st', test: r => r._st === 'pending' }] };
  assert.deepEqual(applySearch(V, { flt: ['recent'] }, defs).map(r => r.id), [1, 2, 3, 4, 6], 'آخر 30 يومًا');
  assert.deepEqual(applySearch(V, { flt: ['pending'] }, defs).map(r => r.id), [2], 'مؤشر المعلّق يستبدل المرشح (kpiFlt) فيظهر المعلّق القديم أيضًا');
  const cv = rd('mods/shell/CvApp.jsx'), ds = rd('mods/shell/DsApp.jsx'), je = rd('mods/shell/JeApp.jsx');
  for (const s of [cv, ds, je]) assert.match(s, /initSt: \{ facets: \[\], flt: \['recent'\], gb: '' \}/, 'س4: آخر 30 يومًا');
  assert.match(cv, /RV = rows\.filter\(r => r\.kind === 'rv' && r\._st === 'posted' && inMonth\(r\.date, td\)\)/); assert.match(cv, /PVT = cvPayMonth\(rows, td\), PV = PVT\.rows,/); assert.match(cv, /value: tot\(PV\)[^\n]*\n      sub2: \{ ar: 'الصافي المدفوع', en: 'net paid', n: money\(PVT\.net\) \}/, 'الرقم الكبير الإجمالي والسطر الفرعي الصافي');
  assert.match(ds, /sub2: \{ ar: 'كل طرق الصرف: نقدًا وتحويل وشيك', en: 'all payment methods: cash, transfer, cheque' \}, \.\.\.kpiFlt\(st, setSt, 'postm'\)/, 'قرار المالك: «مرحّلة هذا الشهر» لكل طرق الصرف صراحة');
  assert.match(ds, /M = rows\.filter\(r => r\._st === 'posted' && inMonth\(r\._postD, td\)\)/, 'أوامر الصرف: بتاريخ القيد (dsPostDate القائمة)');
  assert.match(rd('mods/acct/Treasury.jsx'), /const dsInfo = useMemo\(\(\) => \(x\) => \(\{ postD: dsPostDate\(org, x\), unrec: dsPreOpenItem\(org, x\) \}\), \[org\]\);/);
  assert.match(je, /M = rows\.filter\(r => r\._st === 'posted' && inMonth\(r\.date, td\)\)/); assert.match(je, /const tot = \(A0\) => money\(A0\.reduce\(\(t, r\) => t \+ r\._t\.d, 0\)\);/, 'القيود: مجموع المدين (jeAmt)');
  // لا مجموع لعمود يخلط القبض بالصرف أو المعلّق بالمرحّل
  for (const s of [cv, ds, je]) assert.doesNotMatch(s, /\bsum: r =>/, 'لا صف إجمالي مختلط');
  // رصيد الخزينة في مؤشر أوامر الصرف هو رقم الشاشة القائمة نفسه
  assert.match(rd('mods/acct/Treasury.jsx'), /bal=\{\{ balance, pendCash \}\}/); assert.match(rd('mods/acct/Treasury.jsx'), /const balance = inflow - outflow;/);
});

test('shell-batch2-92 قرار المالك 2026-12-01: «صرف مرحّل هذا الشهر» إجمالي قبل الاستقطاع + الصافي المدفوع بمعادلة whtRows القائمة', () => {
  const td = '2026-12-15';
  // سند بلا استقطاع: الصافي = الإجمالي
  assert.deepEqual(cvPayMonth([{ kind: 'pv', amount: 500, date: '2026-12-02' }], td), { rows: [{ kind: 'pv', amount: 500, date: '2026-12-02' }], n: 1, gross: 500, wht: 0, net: 500 });
  // سند باستقطاع: الصافي = الإجمالي − المستقطع (كسور الهللة)
  const w = cvPayMonth([{ kind: 'pv', amount: 1000.1, whtAmt: 50.01, date: '2026-12-03', status: 'posted' }], td); assert.equal(w.gross, 1000.1); assert.equal(w.wht, 50.01); assert.equal(w.net, 950.09);
  // شهر مختلط + غير المرحّل مستبعد + أنواع أخرى وأشهر أخرى مستبعدة + استقطاع صفري/سالب/نصّي كالقائم (> 0 فقط)
  const V = [
    { id: 'a', kind: 'pv', amount: 800, whtAmt: 40, date: '2026-12-01' },                       // قديم بلا حالة = مرحّل
    { id: 'b', kind: 'pv', amount: 120, date: '2026-12-10', status: 'posted', selfPosted: true },
    { id: 'c', kind: 'pv', amount: 333.33, whtAmt: '16.67', date: '2026-12-31', status: 'posted' },
    { id: 'd', kind: 'pv', amount: 2300, whtAmt: 115, date: '2026-12-05', status: 'pending' },
    { id: 'e', kind: 'pv', amount: 75, date: '2026-12-06', status: 'withdrawn' },
    { id: 'f', kind: 'pv', amount: 90, date: '2026-12-07', status: 'rejected' },
    { id: 'g', kind: 'pv', amount: 60, date: '2026-12-07', status: 'void' },
    { id: 'h', kind: 'pv', amount: 999, whtAmt: 9, date: '2026-11-30' },
    { id: 'i', kind: 'rv', amount: 1500, date: '2026-12-02' }, { id: 'j', kind: 'ov', amount: 250, date: '2026-12-02' }, { id: 'k', kind: 'tv', amount: 5000, date: '2026-12-02' },
    { id: 'l', kind: 'pv', amount: 10, whtAmt: 0, date: '2026-12-08' }, { id: 'm', kind: 'pv', amount: 20, whtAmt: -3, date: '2026-12-08' }, null,
  ];
  const T = cvPayMonth(V, td);
  assert.deepEqual(T.rows.map(r => r.id), ['a', 'b', 'c', 'l', 'm'], 'المرحّل من سندات الصرف في الشهر وحده');
  assert.equal(T.n, 5); assert.equal(T.gross, 1283.33); assert.equal(T.wht, 56.67); assert.equal(T.net, 1226.66);
  assert.equal(T.net, Math.round((T.gross - T.wht) * 100) / 100, 'الصافي = الإجمالي − المستقطع');
  assert.deepEqual(cvPayMonth([], td), { rows: [], n: 0, gross: 0, wht: 0, net: 0 }); assert.equal(cvPayMonth(null, td).n, 0);
  // المعادلة مأخوذة حرفيًا من الكود القائم (لا معادلة جديدة)
  const app = rd('App.jsx');
  assert.ok(app.includes('const g = r2(v.amount), w = r2(v.whtAmt);'), 'whtRows: الإجمالي والاستقطاع'); assert.ok(app.includes('gross: g, wht: w, net: r2(g - w)'), 'whtRows: الصافي');
  assert.ok(app.includes('L(fund, 0, Math.round((amt - wr) * 100) / 100), L(WHT_ACC, 0, wr)'), 'قيد السند: دائن النقدية الصافي ودائن 2107 الاستقطاع');
  assert.match(rd('ui-shell.js'), /const net = r2\(rows\.reduce\(\(t, r\) => t \+ r2\(r2\(r\.amount\) - whtOf\(r\)\), 0\)\);/);
});

test('سجل النشاط: من حقول السجل القائمة + سجل التدقيق بـ targetId (ومنه «الأصل → الجديد» والمفصول بفواصل)، بلا تكرار للإنشاء', () => {
  const v = { id: 'c1', kind: 'pv', by: 'منى', at: '2026-12-01T09:00:00', status: 'posted', approvedBy: 'سارة', approvedAt: '2026-12-02T09:00:00' };
  assert.deepEqual(recChatter('cv', v, []).map(e => e.k), ['ap', 'cr']); assert.equal(recChatter('cv', v, []).find(e => e.k === 'ap').ar, 'اعتمد السند', 'صياغة محايدة');
  assert.deepEqual(recChatter('cv', v, [{ id: 'x', targetId: 'c1', actionType: 'create', title: 'أصدر سند صرف', timestamp: '2026-12-01T09:00:01' }]).map(e => e.k), ['ap', 'ax'], 'الإنشاء من سجل التدقيق وحده');
  assert.equal(recChatter('cv', { ...v, selfPosted: true, approvedBy: 'م' }, []).find(e => e.k === 'sp').ar, 'رحّله المالك بنفسه');
  assert.equal(recChatter('cv', { id: 'c2', status: 'rejected', rejectedBy: 'س', rejectReason: 'مكرر' }, []).find(e => e.k === 'rj').ar, 'رفض السند — مكرر');
  const d = recChatter('ds', { id: 'd1', by: 'م', createdAt: '2026-12-01T08:00:00', cashAt: '2026-12-01', cashBy: 'ل', cashRecAt: '2026-12-01T10:00:00', status: 'rejected', rejectedBy: 'س', rejectedAt: '2026-12-02T08:00:00', recAt: '2026-12-03', recBy: 'ل' }, []);
  assert.deepEqual(d.map(e => e.k), ['rc', 'rj', 'ch', 'cr']); assert.match(d.find(e => e.k === 'ch').ar, /2026-12-01/);
  const j = recChatter('je', { id: 'j1', by: 'م', createdAt: '2026-12-01T08:00:00', status: 'posted', approvedBy: 'م', approvedAt: '2026-12-01T08:00:00' }, []);
  assert.equal(j.find(e => e.k === 'dp'), undefined, 'قرار المالك 1: لا «قيد المالك» من تطابق الأسماء'); assert.equal(j.find(e => e.k === 'dc').ar, 'اعتمد القيد');
  const j2 = recChatter('je', { id: 'j2', by: 'م', status: 'posted', approvedBy: 'س', approvals: [{ tier: 't1', label: 'المحاسب', by: 'ل', at: '2026-12-01T09:00:00' }] }, [{ id: 'e', targetId: 'j0 → j2', actionType: 'update', title: 'عدّل', timestamp: '2026-12-01T07:00:00' }, { id: 'f', targetId: 'j9,j2', title: 'دوري' }, { id: 'g', targetId: 'j22', title: 'غيره' }]);
  assert.deepEqual(j2.map(e => e.k).sort(), ['ae', 'af', 'ap0', 'cr', 'dc'].sort(), 'targetId «الأصل → الجديد» والمفصول بفواصل يطابقان، و j22 لا');
  assert.equal(recChatter('je', { id: 'j3', status: 'rejected', rejectedBy: 'س', rejectReason: 'خطأ حساب' }, []).find(e => e.k === 'rj').ar, 'رفض القيد — خطأ حساب');
  assert.deepEqual(recChatter('cv', null, []), []);
});

test('حراسة الكود: المفتاح مطفأ ⇒ الشكل القديم حرفيًا في الشاشات الثلاث، ولا كتابة من حقول العرض، ولا لون ولا قاعدة جديدة', () => {
  const tr = rd('mods/acct/Treasury.jsx'), cv = rd('mods/acct/CashVouchers.jsx'), acc = rd('mods/acct/Accounting.jsx'), app = rd('App.jsx');
  assert.match(tr, /const shell = shellApp\(org, 'treasury'\);/); assert.match(tr, /\{!shell && <div className="abar">/); assert.match(tr, /\{!shell && <div className="row">/);
  assert.match(tr, /\{tab === 'out' && isCentral && !shell && \(/, 'جدول أوامر الصرف القديم كما هو بلا المفتاح'); assert.match(tr, /\{shell && tab === 'out' && isCentral && <DsApp /);
  assert.match(tr, /<CashVouchers org=\{org\} ops=\{ops\} me=\{me\} commit=\{commit\} commitOrg=\{commitOrg\} say=\{say\} \{\.\.\.\(shell \? \{ shell: true, pulse, canAudit \} : \{\}\)\} \/>/, 'shell يُمرَّر مع المفتاح فقط');
  assert.match(cv, /if \(shell\) return \(<>/); assert.match(cv, /\{cvModal\}\n    <\/div>\);/, 'نافذة السند نفسها في الشكلين'); assert.equal(cv.split('{cvModal}').length, 3);
  assert.match(acc, /const shell = shellApp\(org, 'acct'\);/); assert.match(acc, /\{!shell && <div className="abar">/); assert.match(acc, /if \(shell\) return shellRec \|\| !manualBtn \? null :/);
  assert.match(acc, /const viewOK = \(v\) => \(v === 'jm' \? shell && !acctDeny\.has\(acctSecKey\('jr'\)\) : !acctDeny\.has\(acctSecKey\(v\)\)\);/, '«القيود اليدوية» بصلاحية «القيود اليومية» ومع المفتاح فقط');
  assert.match(app, /if \(hubId === 'finhub' && Cur && shellApp\(rest\.org, cur\)\)/);
  // الإجراءات بشروط الشاشة القديمة ونفس الدوال (لا مسار كتابة جديد) — كل دالة في الشكلين
  for (const fn of ["decideCv(v, 'ok')", "decideCv(v, 'no')", "decideCv(v, 'wd')", 'print(v)']) assert.ok(cv.split(fn).length >= 3, fn + ' في الشكلين');
  for (const fn of ['decideDs(x, true)', 'decideDs(x, false)', 'decideDs(x, false, true)', 'handDs(x)', 'recDs(x)']) assert.ok(tr.split(fn).length >= 3, fn + ' في الشكلين');
  for (const fn of ['decideJe(j, true)', 'decideJe(j, false)', 'delPendJe(j)', 'reverseJe(jid)', 'copyJm(jj)', 'editJm(jj)']) assert.ok(acc.split(fn).length >= 3, fn + ' في الشكلين');
  // الإجراء يعمل على السجل الأصلي لا على صف العرض (حقول _*)
  for (const f of ['mods/shell/CvApp.jsx', 'mods/shell/DsApp.jsx', 'mods/shell/JeApp.jsx']) { const s = rd(f); assert.match(s, /const A = \(acts\(orig\) \|\| \[\]\)\.filter\(Boolean\);/, f); assert.match(s, /\(list \|\| \[\]\)\.find\(\w+ => \w+\.id === rec\.id\) \|\| rec;/, f); }
  for (const f of ['ui-shell.js', 'mods/shell/ShellV2.jsx', 'mods/shell/ShellHub.jsx', 'mods/shell/CvApp.jsx', 'mods/shell/DsApp.jsx', 'mods/shell/JeApp.jsx']) {
    const s = rd(f); assert.doesNotMatch(s, /\bcommit(Org)?\(|collection\(|setDoc\(|addDoc\(|updateDoc\(|fetch\(/, f + ': لا كتابة ولا قراءة خادم');
    assert.doesNotMatch(s, /#[0-9A-Fa-f]{3,6}\b(?![-\w])/, f + ': لا لون مكتوب يدويًا'); assert.doesNotMatch(s, /odoo/i, f);
  }
  for (const f of ['mods/shell/CvApp.jsx', 'mods/shell/DsApp.jsx', 'mods/shell/JeApp.jsx']) assert.doesNotMatch(rd(f), /<(input|textarea|select)\b|contentEditable/, f + ': لا حقل قابل للكتابة في العرض (الكتابة بنوافذ الشاشة القائمة وحدها)');
  for (const r of ['firestore.rules', 'firestore.tenant.rules']) assert.doesNotMatch(rd(r), /uiShell/, r);
  // الترجمة: P60 مسجّلة ومولّدة من نصوص الشاشات
  assert.ok(rd('i18n-en/index.js').includes("import * as P60 from './b56-shell-batch2.js'")); assert.match(rd('i18n-en/index.js'), /P58, P59, P60[,\]]/);
});

test('shell-batch2-92 قرار المالك 3 ومراجعة التصميم: «قيود عكسية» المرحّلة وحدها، وتعليق أوامر الصرف المعلّقة، ووسوم القائمة نصًا ظاهرًا، و.shv-code', () => {
  const je = rd('mods/shell/JeApp.jsx'), ds = rd('mods/shell/DsApp.jsx'), cv = rd('mods/shell/CvApp.jsx');
  // المؤشر والمرشح بالمعادلة نفسها: finState posted && reverses
  assert.match(je, /V = rows\.filter\(r => r\._st === 'posted' && !!r\.reverses\);/);
  assert.match(je, /\{ id: 'rev', grp: 'fl', ar: 'قيود عكسية مرحّلة', en: 'Posted reversing entries', test: r => r\._st === 'posted' && !!r\.reverses \}/);
  assert.match(je, /\{ id: 'rev', ar: 'قيود عكسية', en: 'Reversing entries', value: String\(V\.length\), tone: 'sky', sub: \{ ar: 'مرحّلة', en: 'posted' \}/);
  const L0 = [{ id: 'a' }, { id: 'r1', reverses: 'a', status: 'pending' }, { id: 'r2', reverses: 'a', status: 'rejected' }, { id: 'r3', reverses: 'b', status: 'posted' }, { id: 'r4', reverses: 'c' }, { id: 'r5', reverses: 'd', status: 'void' }];
  assert.deepEqual(L0.map(j => ({ ...j, _st: finState(j) })).filter(r => r._st === 'posted' && !!r.reverses).map(r => r.id), ['r3', 'r4'], 'المعلّق والمرفوض وغير المعروف مستبعدة');
  assert.match(ds, /sub: \{ n: tot\(P\), ar: 'ر\.س · لا يُخصم قبل الاعتماد إلا ما سُلِّم نقده', en: 'SAR · not deducted before approval, except cash already handed' \}/);
  // الوسوم في صف القائمة: نص ظاهر بلا ⚠ ولا title وحده، التحذير بنبرة تحذير والمعلوماتي محايد
  assert.doesNotMatch(ds, /data-shv-flag="any"/); assert.doesNotMatch(ds, /title=\{L\('وسوم/);
  for (const k of ['unrec', 'handed', 'blocked']) assert.match(ds, new RegExp('className="shv-late" data-shv-flagtx="' + k + '"'), k + ': تحذير');
  for (const k of ['late', 'self']) assert.match(ds, new RegExp('className="shv-dim" data-shv-flagtx="' + k + '"'), k + ': معلوماتي محايد');
  assert.ok(ds.indexOf('data-shv-flagtx="unrec"') < ds.indexOf('data-shv-flagtx="handed"') && ds.indexOf('data-shv-flagtx="blocked"') < ds.indexOf('data-shv-flagtx="late"'), 'الأهم أولًا');
  // رقم المستند/المرجع بـ .shv-code (محاذاة البداية) في القوائم الثلاث، و«جديد» في نموذج القيد بأيقونة +
  for (const s of [cv, ds, je]) { assert.match(s, /<span className="shv-no"><span className="shv-code">/); assert.doesNotMatch(s, /<span className="shv-no"><span className="num">/); }
  assert.match(je, /data-shv-new><Plus size=\{16\} \/>\{L\('قيد يدوي \/ افتتاحي'/);
  assert.match(rd('styles.js'), /\.shv-no \.shv-code\{[^}]*text-align:start/);
  // الترجمة
  const en = rd('i18n-en/b56-shell-batch2.js');
  for (const k of ['ر.س · لا يُخصم قبل الاعتماد إلا ما سُلِّم نقده', 'قيود عكسية مرحّلة', 'اعتمده:', 'اعتمد القيد', 'اعتمد السند', 'اعتمد أمر الصرف', 'يحتاج مراجعة']) assert.ok(en.includes('"' + k + '":'), 'P60: ' + k);
  // «اعتمده:» محايد في النماذج الثلاثة
  for (const s of [cv, ds, je]) assert.match(s, /data-shv-apprby>\{L\('اعتمده: ', 'Approved by: '\)\}<bdi>\{finApprBy\(rec\)\}<\/bdi>/);
});
