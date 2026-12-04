/**
 * v56.99 — المرحلة 2 من «البيان ومركز التكلفة لكل سطر» (docs/design/JE_MEMO_COSTCENTER_SPEC.md §12):
 * ت5، ت6، ت7 (بالطلب المعتمد)، ت8(هـ)، ت13، ت14، ت15، ت18 + الأثر على التقارير والموصل المقيّد والتوافق الرجعي.
 * فرعان: b1 (العليا) وb2 (الملز)، والضريبة مطفأة. التواريخ نسبية إلى اليوم (نافذة الأشهر بتاريخ الجهاز). كل الأرقام والأسماء وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { runTool, mcpScope } from '../server-mcp.js';

let E;
before(async () => { E = await buildEngine(); });

const r2 = (n) => Math.round(n * 100) / 100;
const p2 = (n) => String(n).padStart(2, '0');
const now = new Date(); const TD = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
const ymAdd = (ym, k) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + k; return Math.floor(t / 12) + '-' + p2((t % 12) + 1); };
const CUR = TD.slice(0, 7), PREV = ymAdd(CUR, -1), PREV2 = ymAdd(CUR, -2);
let tick = 0; const AT = () => new Date(Date.now() + (tick++)).toISOString();   // وقت حقيقي فريد (الحارس يقبل ± 10 دقائق)

const BR = [{ id: 'b1', name: 'العليا', isActive: true }, { id: 'b2', name: 'الملز', isActive: true }];
const ON = { on: true, lineCc: true, postEdit: true };
const org0 = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: BR, taxCfg: { enabled: false }, expenseCats: [{ id: 'c1', n: 'تشغيل' }], jeMemo: ON, ...x });
const U = {
  a1: { id: 'u1', name: 'محاسب أ', role: 'accountant' }, a2: { id: 'u2', name: 'محاسب ب', role: 'accountant' }, fd: { id: 'u3', name: 'مالية ج', role: 'finance_department' },
  ho: { id: 'u4', name: 'مكتب رئيسي', role: 'head_office' }, bm: { id: 'u5', name: 'مدير فرع', role: 'branch_manager', branchId: 'b1' }, ca: { id: 'u6', name: 'كاشير', role: 'cashier', branchId: 'b1' },
  cc: { id: 'u7', name: 'مراقب تكاليف', role: 'cost_controller' }, vc: { id: 'u9', name: 'منشئ السند', role: 'accountant' }
};
const tb = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = r2((t[l.code] || 0) + l.debit - l.credit); })); return t; };
const ccNet = (A, code, cid) => { const x = (E.ccAggOf(A.entries, BR.map(b => b.id)).m[code] || {})[cid] || { debit: 0, credit: 0 }; return r2(x.debit - x.credit); };
const shape = (A) => A.entries.map(e => [e.id, e.no, e.date, e.lines.map(l => [l.code, l.debit, l.credit])]);
const pv = (id, date, amt, x = {}) => ({ id, no: 'PV-' + id, kind: 'pv', amount: amt, date, fund: '1201', party: { t: 'acc', acc: '5901', name: 'مصروف' }, by: U.vc.name, byId: U.vc.id, ...x });
const man = (id, date, br, lines, x = {}) => ({ id, date, title: 'قيد يدوي', ...(br ? { branchId: br } : {}), status: 'posted', by: U.a1.name, byId: U.a1.id, lines, ...x });
/** خطوة كاملة كما في الواجهة: jaPut داخل دالة الحفظ على أحدث نسخة، ثم الحارس jaBlock على (قبل، بعد) */
const step = (org, ops, me, eid, act, n0) => {
  const A = E.buildAccounting(org, ops); const r = E.jaPut(ops, A, org, me, eid, act, n0, AT(), TD);
  if (r.err) return r;
  return { ...r, block: E.jaBlock(org, me.role, me, ops, r.d, A, TD) };
};
const ok = (r) => { assert.ok(!r.err, 'jaPut: ' + (r.msg || r.err)); assert.deepEqual(r.block, [], 'jaBlock: ' + JSON.stringify(r.block)); return r.d; };

test('توافق رجعي: بلا jeAnnots (أو مصفوفة فارغة) ⇒ مخرجات المحرك مطابقة حرفيًا لـ v56.98 والمفتاح مطفأ أو مشغّل، ولا حقول جديدة', () => {
  const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)], journalManual: [man('j1', CUR + '-05', 'b1', [{ code: '5901', debit: 100, credit: 0 }, { code: '1201', debit: 0, credit: 100 }])] };
  const A0 = E.buildAccounting(org0({ jeMemo: undefined }), ops), A1 = E.buildAccounting(org0(), ops), A2 = E.buildAccounting(org0(), { ...ops, jeAnnots: [] });
  assert.equal(JSON.stringify(A0), JSON.stringify(A1)); assert.equal(JSON.stringify(A1), JSON.stringify(A2));
  for (const k of ['annotStale', 'ccPending', 'ccChangedAfter']) assert.ok(!(k in A1), k);
  A1.entries.forEach(e => assert.ok(!('annot' in e)));
  assert.deepEqual(E.jaBlock(org0(), 'accountant', U.a1, ops, { ...ops }, null, TD), [], 'لا تغيير في jeAnnots ⇒ لا رفض');
  assert.deepEqual(E.jaBlock(org0(), 'accountant', U.a1, ops, { ...ops, jeAnnots: [] }, null, TD), [], 'غائب ⇒ فارغ: لا تغيير');
  assert.equal(E.closeAutoChecks(A1, ops, CUR, org0()).some(c => c.k === 'ccpend'), false, 'لا بند طلبات معلّقة بلا jeAnnots');
});

test('ت5 — طلب مركز على سند صرف 5901 بـ500.00: معلّق ⇒ لا أثر؛ معتمد من شخص ثانٍ ⇒ b2 = 500.00، والمبالغ والرموز والترتيب والميزان كما هي', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const A0 = E.buildAccounting(org, ops); const eid = 'cv:v1';
  assert.equal(ccNet(A0, '5901', 'central'), 500);
  // الطلب
  const s1 = step(org, ops, U.a1, eid, { kind: 'ccReq', why: 'تصحيح توزيع الصيانة', lines: [{ i: 0, to: 'b2' }] }, 0); const ops1 = ok(s1);
  const A1 = E.buildAccounting(org, ops1);
  assert.equal(ccNet(A1, '5901', 'central'), 500, 'المعلّق لا يدخل التقارير'); assert.equal(ccNet(A1, '5901', 'b2'), 0);
  assert.deepEqual(A1.ccPending.map(x => [x.eid, x.rid, x.st]), [[eid, 'r1', 'live']]);
  assert.equal(A1.entries.find(e => e.id === eid).annot.pend, 1);
  const rq = ops1.jeAnnots[0]; assert.equal(rq.id, E.jaId(eid)); assert.equal(rq.n, 1); assert.deepEqual(rq.cc[0].lines, [{ i: 0, k: '5901:50000:0', from: 'central', to: 'b2' }]);
  assert.ok(!JSON.stringify(rq).match(/"(debit|credit|amount)"/), 'لا مبالغ في السجل غير البصمات');
  // الطالب لا يعتمد طلبه، ومنشئ السند لا يعتمد
  assert.equal(step(org, ops1, U.a1, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'self');
  assert.equal(step(org, ops1, U.vc, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'owner');
  // معتمد ثالث
  const ops2 = ok(step(org, ops1, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const A2 = E.buildAccounting(org, ops2);
  assert.equal(ccNet(A2, '5901', 'b2'), 500); assert.equal(ccNet(A2, '5901', 'central'), 0);
  assert.deepEqual(shape(A2), shape(A0), 'المدين والدائن والرموز والترتيب والترقيم كما هي');
  assert.deepEqual(tb(A2), tb(A0)); assert.equal(A2.balanced, true); assert.equal(A2.totalDebit, A0.totalDebit);
  assert.deepEqual(A2.ccPending, []); assert.ok(A2.ccChangedAfter[eid]);
  const e2 = A2.entries.find(e => e.id === eid); assert.equal(e2.lines[0].branchId, 'b2'); assert.equal(e2.annot.n, 2); assert.ok(e2.annot.ccAt);
  // الأثر على التقارير بفرع السطر: الموازنة ومنشئ التقارير واللقطة وفرق التوزيع والدفتر المخزّن
  assert.deepEqual(E.budActualOf(A2, CUR, 'b2'), { 5901: 500 }); assert.deepEqual(E.budActualOf(A2, CUR, ''), { 1201: -500 });
  const K = (c) => (A2.accounts.find(a => a.code === c) || {}).kind;
  assert.equal(E.lnCcPL(e2, e2.lines[0], K('5901')), 'b2'); assert.equal(E.lnCcPL(e2, e2.lines[1], K('1201')), '');
  assert.deepEqual(E.monthLedger(A2, CUR).cc, { b2: { rev: 0, exp: 50000 } }); assert.equal(E.monthLedger(A2, CUR).sig, E.monthLedger(A0, CUR).sig, 'بصمة اللقطة كما هي');
  assert.deepEqual(E.ccShiftOf(A2.entries, K), { b2: { rev: 0, exp: 500 }, '': { rev: 0, exp: -500 } });
  assert.deepEqual(E.flLines(e2), [['5901', 50000, 0, 'b2'], ['1201', 0, 50000, '']]);
  // الرفض يُبقي الأثر صفرًا
  const opsR = ok(step(org, ops1, U.fd, eid, { kind: 'ccDecide', rid: 'r1', st: 'rejected', why: 'لا مستند يؤيد النقل' }, 1));
  assert.equal(ccNet(E.buildAccounting(org, opsR), '5901', 'central'), 500);
  assert.equal(step(org, ops1, U.fd, eid, { kind: 'ccDecide', rid: 'r1', st: 'rejected', why: 'لا' }, 1).err, 'why', 'سبب الرفض إلزامي ≥ 5');
});

test('ت6 — اليتيم: تغيّر المبلغ ⇒ changed، والتاريخ ⇒ date، وحذف المستند ⇒ gone؛ لا تطبيق، وسطر تدقيق «تعليق أصبح يتيمًا»', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)] }; const eid = 'cv:v1';
  let o = ok(step(org, ops, U.a1, eid, { kind: 'memo', why: 'توضيح البيان', memo: 'صيانة المكيف' }));
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 1));
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 2));
  const Ab = E.buildAccounting(org, o); const eb = Ab.entries.find(e => e.id === eid);
  assert.equal(eb.memo, 'صيانة المكيف'); assert.equal(eb.lines[0].branchId, 'b2'); assert.deepEqual(Ab.annotStale, []);
  const cases = [['changed', { ...o, cashVouchers: [pv('v1', CUR + '-05', 450)] }], ['date', { ...o, cashVouchers: [pv('v1', CUR + '-06', 500)] }], ['gone', { ...o, cashVouchers: [] }]];
  for (const [why, o2] of cases) {
    const A = E.buildAccounting(org, o2), e = A.entries.find(x => x.id === eid);
    assert.deepEqual(A.annotStale.map(x => [x.eid, x.why]), [[eid, why]], why);
    if (e) { assert.ok(!('memo' in e) && !('annot' in e), 'لا تطبيق للبيان: ' + why); assert.ok(!('branchId' in e.lines[0]), 'لا تطبيق للمركز: ' + why); }
    const nw = E.jaNewStale(Ab, A); assert.equal(nw.length, 1);
    const [lg] = E.jaStaleAudit(nw, o2.jeAnnots); assert.equal(lg.title, 'تعليق أصبح يتيمًا'); assert.equal(lg.targetType, 'journal_entry'); assert.equal(lg.targetId, eid + ' @ ' + CUR + '-05');
  }
  // طلب معلّق على تعليق يتيم ⇒ منتهٍ محسوب (لا يُكتب)
  const p = ok(step(org, ops, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const Ax = E.buildAccounting(org, { ...p, cashVouchers: [pv('v1', CUR + '-05', 450)] });
  assert.deepEqual(Ax.ccPending.map(x => [x.st, x.exp]), [['expired', 'changed']]); assert.equal(p.jeAnnots[0].cc[0].st, 'pending');
  // قرار المالك: اليتيم يتوقف ويُنبَّه — لا ربط تلقائي، والمعتمد لا يعود على القيد المتغيّر، والتغيير الجديد بطلب جديد
  const o3 = { ...o, cashVouchers: [pv('v1', CUR + '-05', 450)] };
  const A3 = E.buildAccounting(org, o3); assert.deepEqual(A3.annotStale.map(x => x.why), ['changed'], 'يظهر للصيانة');
  assert.deepEqual(E.jaHealth(o3, [], A3, 0).orphans.map(x => x.eid), [eid]);
  const o4 = ok(step(org, o3, U.a1, eid, { kind: 'memo', why: 'بيان بعد المراجعة', memo: 'جديد' }, 3));   // حفظ صريح من المستخدم
  const A4 = E.buildAccounting(org, o4), e4 = A4.entries.find(x => x.id === eid);
  assert.equal(e4.memo, 'جديد'); assert.ok(!('branchId' in e4.lines[0]), 'الطلب المعتمد السابق لا يُطبَّق على القيد المتغيّر'); assert.equal(ccNet(A4, '5901', 'central'), 450);
  assert.equal(o4.jeAnnots[0].cc[0].st, 'approved', 'يبقى للأثر'); assert.deepEqual(A4.annotStale, []);
  // كتابة مباشرة تعيد ربط السجل وتُبقي المعتمد القديم: لا أثر (بصمة الطلب r.ek)، والحارس يرفض نقل البيان السابق
  const forged = { ...o3, jeAnnots: [{ ...o3.jeAnnots[0], edate: e4.date, ek: E.jaEk(e4) }] };
  assert.ok(!('branchId' in E.buildAccounting(org, forged).entries.find(x => x.id === eid).lines[0]));
  const fg2 = JSON.parse(JSON.stringify(forged)); fg2.jeAnnots[0].n = 4; fg2.jeAnnots[0].hist = [{ n: 4, at: 'q', by: U.a1.name, d: 'memo' }, ...o3.jeAnnots[0].hist.slice(0, 2)];
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a1, o3, fg2, null, TD).map(x => x.why), ['stale']);
  // طلب جديد بعد المراجعة: يُعتمد ويُطبَّق
  let o5 = ok(step(org, o4, U.a1, eid, { kind: 'ccReq', why: 'نقل بعد المراجعة', lines: [{ i: 0, to: 'b1' }] }, 4));
  o5 = ok(step(org, o5, U.a2, eid, { kind: 'ccDecide', rid: 'r2', st: 'approved' }, 5));
  assert.equal(ccNet(E.buildAccounting(org, o5), '5901', 'b1'), 450);
  // طلب معلّق قبل التغيّر: منتهٍ بعد إعادة الربط، ولا يُقرَّر
  const q1 = ok(step(org, ops, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const q2 = ok(step(org, { ...q1, cashVouchers: [pv('v1', CUR + '-05', 450)] }, U.a2, eid, { kind: 'memo', why: 'بيان بعد المراجعة', memo: 'م' }, 1));
  assert.deepEqual(E.buildAccounting(org, q2).ccPending.map(x => [x.rid, x.st, x.exp]), [['r1', 'expired', 'changed']]);
  assert.equal(step(org, q2, U.fd, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 2).err, 'stale');
});

test('ت7 — علّق ثم اعكس: طلب معتمد ينقل سطر 600.00 من b1 إلى b2 في يدوي، والعكس من القيد الفعّال يحمل b2 ⇒ صافي كل مركز لـ5901 = 0', () => {
  const org = org0(); const j = man('j7', CUR + '-03', 'b1', [{ code: '5901', debit: 600, credit: 0 }, { code: '1201', debit: 0, credit: 600 }]);
  let o = { journalManual: [j] }; const eid = 'man:j7';
  o = ok(step(org, o, U.a2, eid, { kind: 'ccReq', why: 'المصروف يخص الملز', lines: [{ i: 0, to: 'b2' }] }, 0));
  assert.equal(step(org, o, U.a1, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'owner', 'منشئ القيد لا يعتمد');
  o = ok(step(org, o, U.fd, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const A = E.buildAccounting(org, o); assert.equal(ccNet(A, '5901', 'b2'), 600); assert.equal(ccNet(A, '5901', 'b1'), 0);
  const rev = { id: 'j7r', date: CUR + '-04', title: 'عكس', branchId: 'b1', reverses: 'j7', status: 'posted', by: U.a2.name, byId: U.a2.id, lines: E.jeRevLines(E.jeEffLines(A, j)) };
  assert.equal(rev.lines[0].branchId, 'b2'); assert.equal(rev.lines[0].credit, 600);
  const o2 = { ...o, journalManual: [j, rev] }; const A2 = E.buildAccounting(org, o2);
  for (const c of ['b1', 'b2', 'central']) assert.equal(ccNet(A2, '5901', c), 0, 'صافي ' + c);
  assert.equal(A2.balanced, true);
  // لا طلب مركز لقيد معكوس ولا لعكسه، والمعلّق عليه منتهٍ
  const ctx = { org, ops: o2, A: A2, td: TD };
  assert.equal(E.jaCanEdit(U.a2, A2.entries.find(e => e.id === eid), 'ccReq', ctx).why, 'reversed');
  assert.equal(E.jaCanEdit(U.a1, A2.entries.find(e => e.id === 'man:j7r'), 'ccReq', ctx).why, 'reversed');
  const p = ok(step(org, { journalManual: [j] }, U.a2, eid, { kind: 'ccReq', why: 'المصروف يخص الملز', lines: [{ i: 0, to: 'b2' }] }, 0));
  assert.deepEqual(E.buildAccounting(org, { ...p, journalManual: [j, { ...rev, status: 'pending' }] }).ccPending.map(x => [x.st, x.exp]), [['expired', 'reversed']], 'عكس بانتظار الاعتماد يكفي');
});

test('ت8 (هـ) — طلب «approved» مُدخَل مباشرة في jeAnnots لقيد مقفل ⇒ lockedLedgerChanged === true، وjaBlock يرفض', () => {
  const org = org0({ periodLocks: { lockedThrough: PREV } }); const ops = { cashVouchers: [pv('v8', PREV + '-10', 300)] };
  const A = E.buildAccounting(org, ops); const e = A.entries.find(x => x.id === 'cv:v8');
  const forged = { id: E.jaId('cv:v8'), eid: 'cv:v8', edate: e.date, ek: E.jaEk(e), n: 1, hist: [{ n: 1, at: 'x', by: U.a2.name, d: 'approved:r1' }],
    cc: [{ rid: 'r1', ek: E.jaEk(e), lines: [{ i: 0, k: E.jaLineK(e.lines[0]), from: 'central', to: 'b1' }], why: 'تزوير مباشر', by: U.a1.name, byId: U.a1.id, at: 'x', st: 'approved', dBy: U.a2.name, dById: U.a2.id, dAt: 'y' }] };
  forged.cc[0].dk = E.jaReqK(forged.cc[0]);   // كاتب مباشر يستطيع حساب البصمة (حد §10.1)
  const after = { ...ops, jeAnnots: [forged] };
  assert.equal(E.lockedLedgerChanged(org, ops, org, after), true, 'البصمة بعد jaApply تكشف المركز المعتمد');
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a2, ops, after, null, TD).map(x => x.why), ['locked']);
  // البيان وحده في شهر مقفل: البصمة كما هي (يحرسه jaBlock)
  const memoOnly = { ...forged, cc: undefined, memo: { v: 'بيان', by: U.a2.name, byId: U.a2.id, at: 'x', why: 'سبب كاف' } }; delete memoOnly.cc;
  assert.equal(E.lockedLedgerChanged(org, ops, org, { ...ops, jeAnnots: [memoOnly] }), false);
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a2, ops, { ...ops, jeAnnots: [memoOnly] }, null, TD).map(x => x.why), ['locked']);
});

test('ت13 — jaCanEdit بقوائم أدوار صريحة، وcanEditRec (editPerms.jeAnn) يقيّد ولا يمنح، والمصادر الممنوعة وCC_EXCL', () => {
  const org = org0(); const j = man('j1', CUR + '-03', 'b1', [{ code: '5901', debit: 100, credit: 0 }, { code: '5701', debit: 50, credit: 0 }, { code: '1201', debit: 0, credit: 150 }]);
  const ops = { journalManual: [j], cashVouchers: [pv('v1', CUR + '-05', 500)] }; const A = E.buildAccounting(org, ops);
  const ctx = { org, ops, A, td: TD }; const ej = A.entries.find(e => e.id === 'man:j1'), ev = A.entries.find(e => e.id === 'cv:v1');
  const can = (me, e, k, x = {}) => E.jaCanEdit(me, e, k, { ...ctx, ...x }).ok;
  // البيان
  assert.equal(can(U.a2, ej, 'memo'), true, 'المحاسب ✓'); assert.equal(can(U.ho, ej, 'memo'), true, 'المكتب الرئيسي ✓');
  assert.equal(can(U.bm, ej, 'memo'), false, 'مدير الفرع ✗'); assert.equal(can(U.ca, ej, 'memo'), false, 'الكاشير ✗');
  assert.equal(E.jaCanEdit(U.a1, ej, 'memo', ctx).why, 'creator', 'منشئ اليدوي المعتمد ✗ (س1ب)');
  assert.equal(can(U.a1, ev, 'memo'), true, 'منشئ قيد آخر يعدّل بيان السند');
  // المركز
  assert.equal(can(U.a2, ej, 'ccReq'), true, 'المحاسب ✓'); assert.equal(can(U.ho, ej, 'ccReq'), false, 'head_office ✗ (س7)');
  assert.equal(can(U.a2, ej, 'ccReq', { i: 1 }), false, 'سطر 5701 في يدوي ✗ (CC_EXCL)'); assert.equal(can(U.a2, ej, 'ccReq', { i: 2 }), false, 'سطر 1201 ✗ (أصل)');
  // القرار
  const req = { rid: 'r1', st: 'pending', by: U.a2.name, byId: U.a2.id, lines: [] };
  assert.equal(E.jaCanEdit(U.a2, ej, 'ccDecide', { ...ctx, req }).why, 'self', 'الطالب ✗');
  assert.equal(E.jaCanEdit(U.a1, ej, 'ccDecide', { ...ctx, req }).why, 'owner', 'منشئ القيد ✗');
  assert.equal(can(U.fd, ej, 'ccDecide', { req }), true, 'معتمد ثالث ✓');
  assert.equal(can(U.ho, ej, 'ccDecide', { req }), false, 'head_office لا يعتمد');
  // editPerms.jeAnn: يقيّد ولا يمنح
  assert.equal(can({ ...U.ca, editPerms: { jeAnn: { mode: 'allow' } } }, ej, 'memo'), false, 'allow لكاشير ✗');
  assert.equal(can({ ...U.cc, editPerms: { jeAnn: { mode: 'allow' } } }, ej, 'memo'), false, 'cost_controller مع allow ✗ (بيان)');
  assert.equal(can({ ...U.cc, editPerms: { jeAnn: { mode: 'allow' } } }, ej, 'ccReq'), false, 'cost_controller مع allow ✗ (مركز)');
  assert.equal(E.jaCanEdit({ ...U.a2, editPerms: { jeAnn: { mode: 'deny' } } }, ej, 'memo', ctx).why, 'perm', 'deny لمحاسب ✗');
  assert.equal(E.jaCanEdit({ ...U.a2, editPerms: { jeAnn: { mode: 'role', own: true } } }, ev, 'memo', ctx).why, 'perm', '«ما أدخله فقط» لغير منشئه ✗');
  // إقفال السنة والمصادر الممنوعة (س2)
  assert.equal(E.jaCanEdit(U.a2, { id: 'yearend', date: CUR + '-01', closing: true, lines: [{ code: '5901', debit: 0, credit: 1 }] }, 'memo', ctx).why, 'closing');
  const syn = (id, code) => ({ id, date: CUR + '-02', branchId: 'b1', lines: [{ code, debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] });
  for (const [id, code] of [['rev:c1', '4101'], ['exp:c1:e1', '5101'], ['pp:p1:' + CUR, '5901'], ['ecl:x1', '5901'], ['sal-acc:2026-11', '5201'], ['inv:i1:rcm', '5901'], ['dsp:d1', '5901']])
    assert.equal(E.jaCanEdit(U.a2, syn(id, code), 'ccReq', ctx).why, 'line', id + ' مركز ✗');
  for (const [id, code] of [['rev:c1', '4101'], ['exp:c1:e1', '5101'], ['sal-acc:2026-11', '5201']]) assert.equal(E.jaCanEdit(U.a2, syn(id, code), 'memo', ctx).ok, true, id + ' بيان ✓');
  // المسموح من القيود الآلية
  const C = E.jaCtxA(org, ops, A, TD); assert.equal(E.jaLineOk(ev, 0, C), true, 'سند: حساب الطرف'); assert.equal(E.jaLineOk(ev, 1, C), false, 'سند: الصندوق ✗');
  assert.equal(E.jaLineOk({ id: 'astl:s1', lines: [{ code: '1201', debit: 1, credit: 0 }, { code: '5302', debit: 1, credit: 0 }] }, 1, C), true);
  assert.equal(E.jaLineOk({ id: 'si:s1', lines: [{ code: '1380', debit: 1, credit: 0 }, { code: '4102', debit: 0, credit: 1 }] }, 1, C), true);
  assert.equal(E.jaLineOk({ id: 'dis:d1', lines: [{ code: '5901', debit: 1, credit: 0 }, { code: '1101', debit: 0, credit: 1 }] }, 0, C), true);
  assert.equal(E.jaLineOk({ id: 'man:j1', lines: [{ code: '9999', debit: 1, credit: 0 }] }, 0, C), false, '9999 ✗');
  // المفتاح: postEdit مطفأ ⇒ لا شيء؛ lineCc مطفأ ⇒ البيان فقط
  assert.equal(E.jaCanEdit(U.a2, ej, 'memo', { ...ctx, org: org0({ jeMemo: { on: true, lineCc: true } }) }).why, 'off');
  assert.equal(E.jaCanEdit(U.a2, ej, 'memo', { ...ctx, org: org0({ jeMemo: { on: true, postEdit: 'true' } }) }).why, 'off', 'true صريحة فقط');
  assert.equal(E.jaCanEdit(U.a2, ej, 'ccReq', { ...ctx, org: org0({ jeMemo: { on: true, postEdit: true } }) }).why, 'off');
  assert.equal(E.jaCanEdit(U.a2, ej, 'memo', { ...ctx, org: org0({ jeMemo: { on: true, postEdit: true } }) }).ok, true);
});

test('ت14 — jaBlock يرفض كل محاولة غير مشروعة ويمرّر المقبول', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500), pv('vOld', PREV2 + '-10', 70)] }; const eid = 'cv:v1';
  const base = ok(step(org, ops, U.a1, eid, { kind: 'memo', why: 'توضيح البيان', memo: 'أول' }));   // n=1
  const withReq = ok(step(org, base, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 1));   // n=2
  const decided = ok(step(org, withReq, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'rejected', why: 'غير مؤيد بمستند' }, 2));   // n=3
  const A = E.buildAccounting(org, base);
  const blk = (bf, af, me = U.a1) => E.jaBlock(org, me.role, me, bf, af, null, TD).map(x => x.why);
  const rec = (o) => JSON.parse(JSON.stringify(o.jeAnnots[0]));
  const mod = (o, f) => { const r = rec(o); f(r); return { ...o, jeAnnots: [r] }; };
  const nextMemo = (f) => { const r = ok(step(org, base, U.a2, eid, { kind: 'memo', why: 'تعديل ثان', memo: 'ثان' }, 1)); const x = rec(r); f(x); return { ...base, jeAnnots: [x] }; };
  assert.deepEqual(blk(base, { ...base, jeAnnots: [] }), ['delete'], 'حذف سجل');
  assert.deepEqual(blk(base, nextMemo(x => { x.n = 0; x.hist[0].n = 0; })), ['shape'], 'إنقاص n');
  assert.deepEqual(blk(base, nextMemo(x => { x.n = 3; x.hist[0].n = 3; }), U.a2), ['n'], 'قفز n بـ2');
  assert.deepEqual(blk(base, nextMemo(x => { x.hist[1] = { ...x.hist[1], by: 'آخر' }; }), U.a2), ['hist'], 'تعديل hist في غير أوله');
  assert.deepEqual(blk(decided, mod(decided, r => { r.cc[0].st = 'approved'; r.n += 1; r.hist = [{ n: r.n, at: AT(), by: U.fd.name, d: 'x' }, ...r.hist.slice(0, 2)]; }), U.fd), ['decided'], 'تعديل طلب مقرَّر');
  // تاريخ عميل مزوّر داخل النافذة لقيد تاريخه الفعلي خارجها
  const Ao = E.buildAccounting(org, ops), eo = Ao.entries.find(e => e.id === 'cv:vOld');
  const fake = { id: E.jaId('cv:vOld'), eid: 'cv:vOld', edate: CUR + '-01', ek: E.jaEk({ ...eo, date: CUR + '-01' }), n: 1, hist: [{ n: 1, at: 'x', by: U.a1.name, d: 'memo' }], memo: { v: 'م', by: U.a1.name, byId: U.a1.id, at: 'x', why: 'سبب كاف' } };
  assert.deepEqual(blk(ops, { ...ops, jeAnnots: [fake] }), ['window'], 'التاريخ من المحرك لا من edate (ن5)');
  assert.deepEqual(blk(ops, { ...ops, jeAnnots: [{ ...fake, edate: eo.date, ek: E.jaEk(eo) }] }), ['window'], 'شهر قبل السابق');
  assert.equal(step(org, ops, U.a1, 'cv:vOld', { kind: 'memo', why: 'سبب كاف', memo: 'م' }).err, 'window');
  // السبب والطول والوجهة
  assert.deepEqual(blk(ops, mod(base, r => { r.memo.why = 'قصير'.slice(0, 4); })), ['why'], 'سبب 4 أحرف');
  assert.deepEqual(blk(ops, mod(base, r => { r.memo.v = 'ب'.repeat(301); })), ['memo'], 'بيان 301 حرف');
  assert.equal(step(org, ops, U.a1, eid, { kind: 'memo', why: 'قصر', memo: 'م' }).err, 'why');
  assert.equal(step(org, base, U.a1, eid, { kind: 'ccReq', why: 'سبب كاف', lines: [{ i: 0, to: 'bX' }] }, 1).err, 'to');
  assert.deepEqual(blk(base, mod(withReq, r => { r.cc[0].lines[0].to = 'bX'; })), ['to'], '`to` غير معرّف');
  assert.deepEqual(blk(base, mod(withReq, r => { r.cc[0].lines[0].i = 1; r.cc[0].lines[0].k = '1201:0:50000'; })), ['line'], 'سطر غير مسموح (الصندوق)');
  // التزامن المتفائل: n0 قديم
  assert.equal(step(org, withReq, U.a2, eid, { kind: 'memo', why: 'تعديل متأخر', memo: 'ج' }, 1).err, 'conc');
  // الهوية: طلب جديد by ≠ المستخدم الحالي، وقرار dBy ≠ المستخدم الحالي
  assert.deepEqual(blk(base, withReq, U.a2), ['hist'], 'سجل الفرق باسم غيري');
  assert.deepEqual(blk(base, mod(withReq, r => { r.hist[0].by = U.a2.name; }), U.a2), ['who'], 'طلب جديد by ≠ المستخدم الحالي');
  const appr = ok(step(org, withReq, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 2));
  assert.deepEqual(blk(withReq, mod(appr, r => { r.hist[0].by = U.fd.name; }), U.fd), ['who'], 'قرار dBy ≠ المستخدم الحالي');
  // «منتهٍ» لا يُكتب، والطالب لا يعتمد عبر الحارس أيضًا
  assert.deepEqual(blk(withReq, mod(appr, r => { r.cc[0].st = 'expired'; }), U.a2), ['expired']);
  const selfAppr = mod(appr, r => { r.cc[0].dBy = U.a1.name; r.cc[0].dById = U.a1.id; r.hist[0].by = U.a1.name; });
  assert.deepEqual(blk(withReq, selfAppr, U.a1), ['self'], 'الطالب يعتمد طلبه ✗');
  // الدور لكل نوع: head_office يعدّل البيان ولا يطلب مركزًا، وفرع/كاشير لا شيء
  assert.equal(step(org, ops, U.ho, eid, { kind: 'memo', why: 'سبب كاف', memo: 'م' }).block.length, 0, 'head_office البيان ✓');
  assert.equal(step(org, base, U.ho, eid, { kind: 'ccReq', why: 'سبب كاف', lines: [{ i: 0, to: 'b2' }] }, 1).err, 'role');
  const hoReq = mod(withReq, r => { r.cc[0].by = U.ho.name; r.cc[0].byId = U.ho.id; r.hist[0].by = U.ho.name; });
  assert.deepEqual(blk(base, hoReq, U.ho), ['role'], 'الحارس: head_office لا يطلب مركزًا');
  for (const u of [U.bm, U.ca, U.cc]) assert.deepEqual(blk(ops, mod(base, r => { r.hist[0].by = u.name; r.memo.by = u.name; r.memo.byId = u.id; }), u), ['role'], u.role + ' ✗');
  // المفتاح مطفأ ⇒ أي تغيير مرفوض
  assert.deepEqual(E.jaBlock(org0({ jeMemo: { on: true, lineCc: true } }), 'accountant', U.a1, ops, base, null, TD).map(x => x.why), ['off']);
  // المقبول يمر (كل الخطوات السابقة مرّت عبر ok())، وhist ≤ 3 والأحدث أولًا
  let o = base; for (let k = 0; k < 4; k++) o = ok(step(org, o, k % 2 ? U.a1 : U.a2, eid, { kind: 'memo', why: 'تعديل رقم ' + (k + 1), memo: 'نص ' + k }, 1 + k));
  const R = o.jeAnnots[0]; assert.equal(R.n, 5); assert.deepEqual(R.hist.map(h => h.n), [5, 4, 3]);
  assert.equal(A.entries.length, 2);
});

test('ت15 — سجل التدقيق: 11 سطر تغيير ⇒ إدخالان (8 + 3)، وtargetId = eid @ date، والقيم مقتطعة عند 120، والآيبان الوهمي مُخفى', () => {
  const ch = Array.from({ length: 11 }, (_, i) => ['بيان سطر ' + (i + 1), i === 0 ? 'SA0380000000608010167519' : 'قديم', i === 1 ? 'ط'.repeat(200) : 'جديد ' + i]);
  const L = E.jaAuditOf('cv:abc', '2026-12-10', 'عدّل بيان قيد مرحّل', 'تصحيح توزيع فاتورة الصيانة', ch, 4);
  assert.equal(L.length, 2);
  const cnt = (d) => d.split(' · ').filter(x => x.startsWith('بيان سطر')).length;
  assert.deepEqual(L.map(x => cnt(x.details)), [8, 3]);
  assert.match(L[0].details, /\(جزء 1\/2\)$/); assert.match(L[1].details, /n=4 \(جزء 2\/2\)$/);
  L.forEach(x => { assert.equal(x.targetId, 'cv:abc @ 2026-12-10'); assert.equal(x.targetType, 'journal_entry'); assert.equal(x.actionType, 'update'); assert.ok(x.details.length <= 1000); assert.ok(x.details.startsWith('السبب: تصحيح توزيع فاتورة الصيانة')); });
  assert.doesNotMatch(L[0].details, /SA0380000000608010167519/); assert.match(L[0].details, /•••7519/);
  const long = L[0].details.split(' · ').find(x => x.startsWith('بيان سطر 2:')); assert.equal(Array.from(long.split(' → ')[1]).length, 120); assert.ok(long.endsWith('…'));
  // من مسار الحفظ: الإدخال يحمل eid @ date والمركز باسم الفرع، ورقم الطلب
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const s = step(org, ops, U.a1, 'cv:v1', { kind: 'ccReq', why: 'تصحيح توزيع فاتورة الصيانة', lines: [{ i: 0, to: 'b2' }] }, 0);
  assert.deepEqual(s.logs.map(x => [x.title, x.targetId]), [['طلب تغيير مركز تكلفة', 'cv:v1 @ ' + CUR + '-05']]);
  assert.equal(s.logs[0].details, 'السبب: تصحيح توزيع فاتورة الصيانة · طلب r1 · مركز سطر 1 (5901): المركز الرئيسي → الملز · n=1 (جزء 1/1)');
  // فحص الصيانة (§10.2): n مقابل السجل، والمقسّم يُعدّ مرة، والمعتمد بلا «اعتمد»
  const o1 = s.d, s2 = step(org, o1, U.a2, 'cv:v1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1); const o2 = ok(s2);
  // كما يكتبها commit: اسم الكاتب من الجلسة
  const lgReq = s.logs.map(x => ({ ...x, userName: U.a1.name })), lgAp = s2.logs.map(x => ({ ...x, userName: U.a2.name }));
  const H = E.jaHealth(o2, [...lgReq, ...lgAp, { ...lgReq[0], title: 'تعليق أصبح يتيمًا' }], E.buildAccounting(org, o2), 4000);
  assert.deepEqual(H.rows.map(r => [r.eid, r.n, r.logs, r.ok, r.noEmail]), [['cv:v1', 2, 2, false, ['r1']]], 'الوضع المحلي وطلب بلا بريد ⇒ «غير محسوم» (إعادة المراجعة)'); assert.equal(H.bad.length, 0); assert.ok(H.kb > 0); assert.equal(typeof H.pct, 'number');
  const H2 = E.jaHealth(o2, lgReq, null, 0); assert.deepEqual(H2.bad.map(r => r.eid), ['cv:v1']); assert.deepEqual(H2.noApprLog[0].noApprLog, ['r1']);
  const H3 = E.jaHealth(o2, [...L.map(x => ({ ...x, targetId: 'cv:v1 @ ' + CUR + '-05', title: 'عدّل بيان قيد مرحّل' })), lgReq[0]], null, 0);
  assert.equal(H3.rows[0].logs, 2, 'إدخال مقسّم (جزء 1/2، 2/2) يُعدّ مرة واحدة');
});

test('ت18 — نافذة الأشهر: الجاري ✓، والسابق غير المقفل ✓، والسابق المقفل ✗، وما قبله ✗؛ وطلب خرج شهره من النافذة ⇒ expired محسوب', () => {
  const o = org0(), oL = org0({ periodLocks: { lockedThrough: PREV } });
  assert.equal(E.jaWin(o, CUR + '-01', TD).ok, true); assert.equal(E.jaWin(o, PREV + '-15', TD).ok, true);
  assert.equal(E.jaWin(oL, PREV + '-15', TD).why, 'locked'); assert.equal(E.jaWin(o, PREV2 + '-28', TD).why, 'window');
  assert.equal(E.jaWin(o, ymAdd(CUR, 1) + '-01', TD).ok, true, 'قرار المالك: الشهر المستقبلي كالجاري');
  assert.equal(E.jaWin(o, ymAdd(CUR, 3) + '-15', TD).ok, true); assert.equal(E.jaWin(org0({ periodLocks: { lockedThrough: ymAdd(CUR, 1) } }), ymAdd(CUR, 1) + '-05', TD).why, 'locked', 'والقفل يسري عليه');
  assert.equal(E.jaWin(o, '2027-01-05', '2026-12-15').ok, true);
  // مثال المواصفة بتواريخ ثابتة: اليوم في 2026-12
  assert.equal(E.jaWin(o, '2026-12-10', '2026-12-15').ok, true); assert.equal(E.jaWin(o, '2026-11-10', '2026-12-15').ok, true);
  assert.equal(E.jaWin(org0({ periodLocks: { lockedThrough: '2026-11' } }), '2026-11-10', '2026-12-15').ok, false); assert.equal(E.jaWin(o, '2026-10-31', '2026-12-15').ok, false);
  // طلب من 2026-11 ثم صار اليوم 2027-01 ⇒ منتهٍ (يُحسب ولا يُكتب)
  const ops = { cashVouchers: [pv('v1', '2026-11-20', 500)] }; const A = E.buildAccounting(o, ops); const e = A.entries[0];
  const r = E.jaPut(ops, A, o, U.a1, 'cv:v1', { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0, 'x', '2026-12-15'); assert.ok(!r.err);
  const P = (td) => E.jaApply(A.entries, r.d.jeAnnots, E.jaCtxA(o, r.d, A, td)).pending.map(x => [x.st, x.exp || '']);
  assert.deepEqual(P('2026-12-15'), [['live', '']]); assert.deepEqual(P('2027-01-02'), [['expired', 'window']]);
  assert.equal(r.d.jeAnnots[0].cc[0].st, 'pending', 'الحالة المخزّنة لا تتغير');
  assert.equal(E.jaPut(r.d, A, o, U.a2, 'cv:v1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1, 'y', '2027-01-02').err, 'window', 'النافذة تُفحص عند الاعتماد أيضًا');
  assert.deepEqual(E.jaBlock(o, 'accountant', U.a2, r.d, E.jaPut(r.d, A, o, U.a2, 'cv:v1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1, 'y', '2026-12-15').d, A, '2027-01-02').map(x => x.why), ['window']);
  assert.equal(e.date, '2026-11-20');
});

test('قبل القفل (§7.2): بند «طلبات مراكز معلّقة» تحذير لا منع، ونص مسار القفل؛ والشارة §6.7 لاعتماد بعد نهاية الفترة', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const o1 = ok(step(org, ops, U.a1, 'cv:v1', { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const A1 = E.buildAccounting(org, o1); const c = E.closeAutoChecks(A1, o1, CUR, org).find(x => x.k === 'ccpend');
  assert.ok(c); assert.equal(c.n, 1); assert.equal(c.ok, true, 'تحذير لا منع'); assert.equal(c.warn, true);
  assert.match(E.jaLockWarn(A1, PREV, CUR), /1 طلبًا/); assert.equal(E.jaLockWarn(A1, CUR, CUR), '');
  // الشارة: اعتماد بتاريخ بعد نهاية الفترة
  const o2 = ok(step(org, o1, U.a2, 'cv:v1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const A2 = E.buildAccounting(org, o2); const dAt = String(o2.jeAnnots[0].cc[0].dAt).slice(0, 10);
  assert.equal(E.jaCcBadge(A2, CUR + '-01', CUR + '-31'), dAt > CUR + '-31' ? dAt : '');
  const A2b = { ...A2, ccChangedAfter: { 'cv:v1': ymAdd(CUR, 1) + '-03T10:00:00Z' } };
  assert.equal(E.jaCcBadge(A2b, CUR + '-01', CUR + '-31'), ymAdd(CUR, 1) + '-03'); assert.equal(E.jaCcBadge(A2b, PREV + '-01', PREV + '-31'), '', 'قيد خارج الفترة');
  assert.equal(E.jaCcBadge({ ...A2, ccChangedAfter: { 'cv:v1': CUR + '-20T00:00:00Z' } }, CUR + '-01', CUR + '-31'), '', 'اعتماد داخل الفترة لا شارة');
  assert.match(E.jaCcBadgeTxt('2027-01-03'), /تغيّرت مراكز تكلفة بعد/);
  // قرار المنسق: «انتهت مهلة طلب مركز تكلفة» للطلبات الحية التي يُنهيها القفل
  const L = E.jaLockExpiredAudit(A1, PREV, CUR); assert.deepEqual(L.map(x => [x.title, x.targetId]), [['انتهت مهلة طلب مركز تكلفة', 'cv:v1 @ ' + CUR + '-05']]);
  assert.match(L[0].details, /طلب r1/); assert.deepEqual(E.jaLockExpiredAudit(A1, CUR, CUR), []); assert.deepEqual(E.jaLockExpiredAudit(A2, PREV, CUR), [], 'المعتمد لا يُنهى');
});

test('البيان بعد الترحيل: يُطبَّق فورًا بلا اعتماد، بالإخفاء والتنظيف، والعنوان الأصلي لا يُستبدل، و«الإزالة» قيمة فارغة؛ والبيان لا يدخل البصمة', () => {
  const org = org0({ jeMemo: { ...ON, lineCc: false } }); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500, { note: 'دفعة صيانة' })] };
  const A0 = E.buildAccounting(org, ops), e0 = A0.entries[0]; assert.equal(e0.memo, 'دفعة صيانة');
  const o1 = ok(step(org, ops, U.a1, 'cv:v1', { kind: 'memo', why: 'إضافة رقم العقد', memo: 'عقد ‮صيانة 0551234567', lmemo: { 0: 'مكيف الصالة' } }));
  const e1 = E.buildAccounting(org, o1).entries[0];
  assert.equal(e1.memo, 'عقد صيانة •••4567'); assert.equal(e1.lines[0].memo, 'مكيف الصالة'); assert.equal(e1.title, e0.title); assert.equal(E.jeDesc(e1), e0.title + ' — عقد صيانة •••4567');
  assert.equal(o1.jeAnnots[0].memo.why, 'إضافة رقم العقد');
  const o2 = ok(step(org, o1, U.a2, 'cv:v1', { kind: 'memo', why: 'إزالة البيان', memo: '' }, 1));
  const e2 = E.buildAccounting(org, o2).entries[0]; assert.ok(!('memo' in e2), 'الإزالة'); assert.equal(e2.lines[0].memo, 'مكيف الصالة', 'بيان السطر باقٍ');
  assert.equal(step(org, o1, U.a2, 'cv:v1', { kind: 'ccReq', why: 'سبب كاف', lines: [{ i: 0, to: 'b2' }] }, 1).err, 'off', 'lineCc مطفأ ⇒ لا طلب مركز');
  const L = org0({ jeMemo: ON, periodLocks: { lockedThrough: CUR } });
  assert.equal(E.lockedLedgerChanged(L, ops, L, o1), false, 'البيان خارج بصمة الإقفال');
  // إطفاء المفتاح بعد الاستعمال: التعليق المعتمد (فئة أ) يبقى نافذًا
  assert.equal(E.buildAccounting(org0({ jeMemo: { on: false } }), o1).entries[0].lines[0].memo, 'مكيف الصالة');
});

test('الموصل المقيّد: سطر نُقل باعتماد إلى b2 لا يراه رابط b1 (ولا بيانه)، ويراه رابط b2 بنص عام؛ والمعلّق بلا أثر', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500, { branchId: 'b1', note: 'سند العليا' })] }; const eid = 'cv:v1';
  let o = ok(step(org, ops, U.a1, eid, { kind: 'memo', why: 'بيان السطر', lmemo: { 0: 'SECRET-LINE' } }));
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'المصروف يخص الملز', lines: [{ i: 0, to: 'b2' }] }, 1));
  const P = { from: CUR + '-01', to: CUR + '-31' };
  const pend = mcpScope({ org, ops: o }, ['b1']);
  assert.equal(runTool(E, pend, 'account_ledger', { code: '5901', ...P }).debit, 500, 'المعلّق: السطر ما زال للعليا');
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 2));
  const D = { org, ops: o };
  const S1 = mcpScope(D, ['b1']); const out1 = JSON.stringify([runTool(E, S1, 'journal_entries', P), runTool(E, S1, 'account_ledger', { code: '5901', ...P })]);
  assert.equal(runTool(E, S1, 'account_ledger', { code: '5901', ...P }).debit, 0, 'رابط العليا لا يرى السطر المنقول');
  assert.doesNotMatch(out1, /SECRET-LINE|الملز|"b2"/);
  const S2 = mcpScope({ org, ops: o }, ['b2']); assert.equal(runTool(E, S2, 'account_ledger', { code: '5901', ...P }).debit, 500, 'رابط الملز يراه');
  const J2 = runTool(E, S2, 'journal_entries', P); assert.doesNotMatch(JSON.stringify(J2), /سند العليا/, 'بلا بيان قيد العليا');
  assert.equal(runTool(E, D, 'account_ledger', { code: '5901', ...P }).debit, 500, 'الرابط الكامل');
});

test('ت7ب (بالطلب المعتمد) — فاتورة مورد 5901 بـ1,000.00 على b1 نُقلت باعتماد إلى b2، ثم إشعار دائن appliesTo يرث b2 ⇒ صافي كل مركز = 0', () => {
  const org = org0(); const inv = { id: 'p1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'F-1', amount: 1000, date: CUR + '-04', branchId: 'b1', accCode: '5901', by: U.vc.name, byId: U.vc.id };
  let o = { invoices: [inv] };
  o = ok(step(org, o, U.a1, 'inv:p1', { kind: 'ccReq', why: 'الصيانة تخص الملز', lines: [{ i: 0, to: 'b2' }] }, 0));
  assert.equal(step(org, o, U.a1, 'inv:p1', { kind: 'ccReq', why: 'سطر الذمة', lines: [{ i: 1, to: 'b2' }] }, 1).err, 'line', 'سطر 2101 ممنوع');
  o = ok(step(org, o, U.a2, 'inv:p1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const cn = { id: 'n1', creditNote: true, supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'CN-1', amount: -1000, date: CUR + '-06', branchId: 'b1', appliesTo: 'p1', accCode: '5901' };
  const A = E.buildAccounting(org, { ...o, invoices: [inv, cn] });
  for (const c of ['b1', 'b2', 'central']) assert.equal(ccNet(A, '5901', c), 0, 'صافي ' + c);
  assert.equal(A.entries.find(e => e.id === 'inv:n1').lines.find(l => l.code === '5901').branchId, 'b2', 'الإرث حي من القيد الفعّال');
  assert.equal(A.balanced, true);
});

test('jaPreview (§11.1) — صافي الفرع بعد التحميل قبل/بعد بأرقام محسوبة يدويًا: نقل مصروف المركز الرئيسي 1,000.00 إلى b2', () => {
  // المبيعات: b1 = 6,000.00، b2 = 4,000.00 ⇒ النسب 60% / 40%. مصروف المركز 1,000.00 ⇒ التحميل b1 600.00، b2 400.00
  const org = org0(); const rv = (id, br, amt) => man(id, CUR + '-02', br, [{ code: '1201', debit: amt, credit: 0 }, { code: '4101', debit: 0, credit: amt }]);
  const ops = { journalManual: [rv('s1', 'b1', 6000), rv('s2', 'b2', 4000)], cashVouchers: [pv('v1', CUR + '-05', 1000)] };
  const A = E.buildAccounting(org, ops); const snap = JSON.stringify(A);
  const P = E.jaPreview(A, org, 'cv:v1', [{ i: 0, to: 'b2' }]);
  assert.equal(JSON.stringify(A), snap, 'نقية: لا تعدّل A');
  assert.equal(P.from, CUR + '-01'); assert.equal(P.to, CUR + '-31');
  const R = Object.fromEntries(P.rows.map(r => [r.cid, r]));
  assert.deepEqual(Object.keys(R).sort(), ['b1', 'b2', 'central']);
  assert.deepEqual(R.b1.before, { rev: 6000, exp: 0, net: 6000, alloc: 600, after: 5400 });
  assert.deepEqual(R.b1.after, { rev: 6000, exp: 0, net: 6000, alloc: 0, after: 6000 }, 'أثر مزدوج: لم يعد للمركز مصروف يُحمَّل');
  assert.deepEqual(R.b2.before, { rev: 4000, exp: 0, net: 4000, alloc: 400, after: 3600 });
  assert.deepEqual(R.b2.after, { rev: 4000, exp: 1000, net: 3000, alloc: 0, after: 3000 });
  assert.deepEqual(R.central.before, { rev: 0, exp: 1000, net: -1000, alloc: 1000, after: 0 });
  assert.deepEqual(R.central.after, { rev: 0, exp: 0, net: 0, alloc: 0, after: 0 });
  assert.equal(R.b2.name, 'الملز'); assert.equal(R.central.name, 'المركز الرئيسي');
  // Σ صافي بعد التحميل محفوظ = 9,000.00 قبل وبعد
  const tot = (k) => P.rows.reduce((t, r) => t + r[k].after, 0); assert.equal(tot('before'), 9000); assert.equal(tot('after'), 9000);
  // نقل إيراد يغيّر نسب التوزيع: 1,000.00 من مبيعات b1 إلى b2 ⇒ 50% / 50% ⇒ التحميل 500.00 لكل فرع
  const Q2 = E.jaPreview(E.buildAccounting(org, { ...ops, journalManual: [man('s1', CUR + '-02', 'b1', [{ code: '1201', debit: 6000, credit: 0 }, { code: '4101', debit: 0, credit: 5000 }, { code: '4101', debit: 0, credit: 1000 }]), rv('s2', 'b2', 4000)] }), org, 'man:s1', [{ i: 2, to: 'b2' }]);
  const W = Object.fromEntries(Q2.rows.map(r => [r.cid, r]));
  assert.deepEqual(W.b1.after, { rev: 5000, exp: 0, net: 5000, alloc: 500, after: 4500 }); assert.deepEqual(W.b2.after, { rev: 5000, exp: 0, net: 5000, alloc: 500, after: 4500 });
  assert.equal(W.central, undefined, 'المركز لم يتغير');
  // الأساس اليدوي (70/30): نقل المصروف إلى b1 ⇒ لا تحميل
  const M = Object.fromEntries(E.jaPreview(A, org0({ ccAlloc: { enabled: true, basis: 'manual', manual: { b1: 70, b2: 30 } } }), 'cv:v1', [{ i: 0, to: 'b1' }]).rows.map(r => [r.cid, r]));
  assert.deepEqual([M.b1.before.alloc, M.b1.before.after, M.b1.after.after, M.b2.before.after, M.b2.after.after], [700, 5300, 5000, 3700, 4000]);
  assert.equal(E.jaPreview(A, org, 'cv:none', []), null);
});

test('jaFollowers و jaPreview — «سيتبعه الإشعار رقم …»: الإشعار يرث المركز الجديد حيًّا (§5.5)', () => {
  const org = org0(); const inv = { id: 'p1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'F-1', amount: 1000, date: CUR + '-04', branchId: 'b1', accCode: '5901', by: U.vc.name, byId: U.vc.id };
  const cn = { id: 'n1', creditNote: true, supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'CN-1', amount: -400, date: CUR + '-06', branchId: 'b1', appliesTo: 'p1', accCode: '5901' };
  let o = { invoices: [inv, cn] };
  const A0 = E.buildAccounting(org, o); assert.equal(JSON.stringify(A0), JSON.stringify(JSON.parse(JSON.stringify(A0))), '_ccLinks غير قابلة للعدّ');
  assert.ok(!Object.keys(A0).includes('_ccLinks'));
  const F = E.jaFollowers(A0, 'inv:p1'); const nE = A0.entries.find(e => e.id === 'inv:n1');
  assert.deepEqual(F.map(f => [f.id, f.no, f.ref]), [['inv:n1', nE.no, 'CN-1']]); assert.deepEqual(F[0].lines, [{ i: 1, code: '5901', cc: 'b1' }]);
  assert.deepEqual(E.jaFollowers(A0, 'inv:n1'), []); assert.deepEqual(E.jaFollowers({ ...A0 }, 'inv:p1', o).map(f => f.id), ['inv:n1'], 'نسخة منشورة + ops');
  // قبل أي طلب: نقل الفاتورة إلى b2 ⇒ الإشعار يتبعها: b1 مصروف 600.00 ⇒ 0، وb2 0 ⇒ 600.00 (لا 1,000.00 و−400.00)
  const P = E.jaPreview(A0, org, 'inv:p1', [{ i: 0, to: 'b2' }]); const R = Object.fromEntries(P.rows.map(r => [r.cid, r]));
  assert.deepEqual(P.followers, ['inv:n1']);
  assert.deepEqual([R.b1.before.exp, R.b1.after.exp, R.b2.before.exp, R.b2.after.exp], [600, 0, 0, 600]);
  // بعد اعتماد النقل إلى b2: الإرجاع إلى b1 ⇒ الإشعار الموروث b2 يعود معها
  o = ok(step(org, o, U.a1, 'inv:p1', { kind: 'ccReq', why: 'الصيانة تخص الملز', lines: [{ i: 0, to: 'b2' }] }, 0));
  o = ok(step(org, o, U.a2, 'inv:p1', { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const A1 = E.buildAccounting(org, o); assert.equal(E.jaFollowers(A1, 'inv:p1')[0].lines[0].cc, 'b2');
  const R2 = Object.fromEntries(E.jaPreview(A1, org, 'inv:p1', [{ i: 0, to: 'b1' }]).rows.map(r => [r.cid, r]));
  assert.deepEqual([R2.b2.before.exp, R2.b2.after.exp, R2.b1.before.exp, R2.b1.after.exp], [600, 0, 0, 600]);
});

test('المراجعة 1 (قرار المالك): تغيّر فرع المستند وحده يوقف التعليق — سند b1→b3 بالمبلغ نفسه ⇒ يتيم، والمعلّق منتهٍ لا يُعتمد، والمعتمد لا يُطبَّق', () => {
  const org = org0({ branches: [...BR, { id: 'b3', name: 'النسيم', isActive: true }] }); const eid = 'cv:v1';
  const ops = { cashVouchers: [pv('v1', CUR + '-05', 500, { branchId: 'b1' })] };
  // معلّق
  const p1 = ok(step(org, ops, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const moved = (o) => ({ ...o, cashVouchers: [pv('v1', CUR + '-05', 500, { branchId: 'b3' })] });
  const A1 = E.buildAccounting(org, moved(p1));
  assert.deepEqual(A1.annotStale.map(x => [x.eid, x.why]), [[eid, 'changed']]);
  assert.deepEqual(A1.ccPending.map(x => [x.st, x.exp]), [['expired', 'changed']]);
  assert.equal(step(org, moved(p1), U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'stale');
  // معتمد
  const p2 = ok(step(org, p1, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  assert.equal(E.buildAccounting(org, p2).entries.find(e => e.id === eid).lines[0].branchId, 'b2');
  const e3 = E.buildAccounting(org, moved(p2)).entries.find(e => e.id === eid);
  assert.ok(!('branchId' in e3.lines[0]), 'المعتمد متوقف'); assert.equal(E.lnCc(e3, e3.lines[0]), 'b3');
  // مركز السطر الصريح في مستند القيد اليدوي يدخل البصمة
  const j = man('jx', CUR + '-03', 'b1', [{ code: '5901', debit: 100, credit: 0 }, { code: '1201', debit: 0, credit: 100 }]);
  const q = ok(step(org, { journalManual: [j] }, U.a2, 'man:jx', { kind: 'memo', why: 'توضيح البيان', memo: 'م' }));
  const j2 = { ...j, lines: [{ ...j.lines[0], branchId: 'b2' }, j.lines[1]] };
  assert.deepEqual(E.buildAccounting(org, { ...q, journalManual: [j2] }).annotStale.map(x => x.why), ['changed']);
});

test('المراجعة 2 (قرار المالك): العودة إلى القيم الأصلية لا تُحيي التعليق (500→510→500) — وسم اليُتم داخل الحفظ', () => {
  const org = org0(); const eid = 'cv:v1'; const amt = (o, a) => ({ ...o, cashVouchers: [pv('v1', CUR + '-05', a)] });
  let o = ok(step(org, { cashVouchers: [pv('v1', CUR + '-05', 500)] }, U.a1, eid, { kind: 'memo', why: 'توضيح البيان', memo: 'بيان أول' }));
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 1));
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 2));
  // الحفظ الذي سبّب اليُتم (500→510) يسِم السجل — كما يفعل commit
  const T1 = AT(); const M = E.jaMarkOrphans(org, o, amt(o, 510), T1);
  assert.deepEqual(M.list.map(x => [x.eid, x.why]), [[eid, 'changed']]); const R = M.ops.jeAnnots[0];
  assert.deepEqual([R.g, R.orphan, R.n], [1, { why: 'changed', at: T1 }, 3], 'n لا يتغير (ليس تعديل مستخدم)');
  assert.deepEqual(E.jaBlock(org, 'cashier', U.ca, o, M.ops, null, TD), [], 'الوسم مسموح لأي حفظ');
  assert.deepEqual(E.jaBlock(org0({ jeMemo: { on: false } }), 'accountant', U.a1, o, M.ops, null, TD), [], 'والمفتاح مطفأ');
  assert.equal(E.jaStaleAudit(M.list, M.ops.jeAnnots)[0].title, 'تعليق أصبح يتيمًا');
  // وسم مزوّر على تعليق سليم ⇒ مرفوض
  const fake = { ...o, jeAnnots: [{ ...o.jeAnnots[0], g: 1, orphan: { why: 'changed', at: 'x' } }] };
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a1, o, fake, null, TD).map(x => x.why), ['stale']);
  // العودة إلى 500: يبقى متوقفًا
  const back = amt(M.ops, 500); const A = E.buildAccounting(org, back); const e = A.entries.find(x => x.id === eid);
  assert.ok(!('branchId' in e.lines[0]) && e.memo !== 'بيان أول' && !('annot' in e), 'لا إحياء'); assert.deepEqual(A.annotStale.map(x => x.why), ['changed']);
  assert.deepEqual(E.jaMarkOrphans(org, M.ops, back).list, [], 'لا وسم مكرر');
  assert.equal(step(org, back, U.fd, eid, { kind: 'ccDecide', rid: 'r1', st: 'rejected', why: 'سبب كاف للرفض' }, 3).err, 'decided');
  // طلب جديد صريح: يزيل اليُتم، والمعتمد القديم (بصمته مطابقة الآن) لا يعود — الجيل g
  let n = ok(step(org, back, U.a1, eid, { kind: 'ccReq', why: 'نقل بعد المراجعة', lines: [{ i: 0, to: 'b1' }] }, 3));
  assert.ok(!('orphan' in n.jeAnnots[0])); assert.equal(n.jeAnnots[0].cc[1].g, 1);
  let A2 = E.buildAccounting(org, n); assert.ok(!('branchId' in A2.entries.find(x => x.id === eid).lines[0]), 'المعتمد القديم لا يعود'); assert.deepEqual(A2.annotStale, []);
  n = ok(step(org, n, U.a2, eid, { kind: 'ccDecide', rid: 'r2', st: 'approved' }, 4));
  A2 = E.buildAccounting(org, n); assert.equal(A2.entries.find(x => x.id === eid).lines[0].branchId, 'b1');
  assert.equal(ccNet(A2, '5901', 'b1'), 500); assert.equal(ccNet(A2, '5901', 'b2'), 0);
});

test('المراجعة 3: ccAlloc بلا enabled ⇒ لا توزيع (كالشاشة)، والغائب كله ⇒ مفعّل بالمبيعات؛ والمعاينة تطابق التقرير', () => {
  const org = org0(); const rv = (id, br, a) => man(id, CUR + '-02', br, [{ code: '1201', debit: a, credit: 0 }, { code: '4101', debit: 0, credit: a }]);
  const ops = { journalManual: [rv('s1', 'b1', 6000), rv('s2', 'b2', 4000)], cashVouchers: [pv('v1', CUR + '-05', 1000)] };
  const A = E.buildAccounting(org, ops), es = A.entries.filter(e => !e.closing);
  assert.equal(E.ccAllocOf(es, A.accounts, org).b1.alloc, 600, 'الغائب ⇒ مفعّل');
  const off = org0({ ccAlloc: { basis: 'sales' } });
  assert.deepEqual(E.ccAllocOf(es, A.accounts, off).b1, { rev: 6000, exp: 0, net: 6000, alloc: 0, after: 6000 }, 'بلا enabled ⇒ مطفأ كالشاشة (!!enabled)');
  assert.deepEqual(E.ccAllocOf(es, A.accounts, off), E.ccAllocOf(es, A.accounts, { ...off, ccAlloc: { ...off.ccAlloc, enabled: !!off.ccAlloc.enabled } }), 'مطابق تطبيع الشاشة');
  const R = Object.fromEntries(E.jaPreview(A, off, 'cv:v1', [{ i: 0, to: 'b2' }]).rows.map(r => [r.cid, r]));
  assert.deepEqual(R.b2.before, { rev: 4000, exp: 0, net: 4000, alloc: 0, after: 4000 }); assert.equal(R.b1, undefined, 'بلا توزيع لا يتأثر b1');
});

test('المراجعة الأمنية 1، 4، 5، 6 — الحارس: editPerms تصل إليه، و«من» = المركز الفعّال، والوقت ± 10 دقائق، والسبب منظّف ومُخفى', () => {
  const org = org0(); const ops = { cashVouchers: [pv('v1', CUR + '-05', 500)] }; const eid = 'cv:v1';
  const base = ok(step(org, ops, U.a1, eid, { kind: 'memo', why: 'توضيح البيان', memo: 'أول' }));
  const blk = (me, af, bf = ops) => E.jaBlock(org, me.role, me, bf, af, null, TD).map(x => x.why);
  const mod = (o, f) => { const r = JSON.parse(JSON.stringify(o.jeAnnots[0])); f(r); return { ...o, jeAnnots: [r] }; };
  assert.deepEqual(blk({ ...U.a1, editPerms: { jeAnn: { mode: 'deny' } } }, base), ['perm'], '«ممنوع»');
  assert.deepEqual(blk({ ...U.a1, editPerms: { jeAnn: { mode: 'role', own: true } } }, base), ['perm'], '«ما أدخله فقط» لغير منشئ السند');
  const opsP = { cashVouchers: [pv('vp', PREV + '-20', 70)] }, bP = ok(step(org, opsP, U.a1, 'cv:vp', { kind: 'memo', why: 'توضيح البيان', memo: 'م' }));
  assert.deepEqual(E.jaBlock(org, 'accountant', { ...U.a1, editPerms: { jeAnn: { mode: 'role', days: 1 } } }, opsP, bP, null, TD).map(x => x.why), ['perm'], '«آخر يوم واحد» لقيد أقدم');
  // (4) «من»
  const req = ok(step(org, base, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 1));
  assert.deepEqual(blk(U.a1, mod(req, r => { r.cc[0].lines[0].from = 'b1'; }), base), ['from']);
  // (5) الوقت
  const old = new Date(Date.now() - 3600e3).toISOString();
  assert.deepEqual(blk(U.a1, mod(base, r => { r.memo.at = old; })), ['who'], 'memo.at قبل ساعة');
  assert.deepEqual(blk(U.a1, mod(base, r => { r.hist[0].at = old; })), ['hist']);
  assert.deepEqual(blk(U.a1, mod(req, r => { r.cc[0].at = old; }), base), ['who'], 'at الطلب');
  // (6) السبب غير مُخفى
  assert.deepEqual(blk(U.a1, mod(base, r => { r.memo.why = 'تحويل SA0380000000608010167519'; })), ['why']);
  assert.deepEqual(blk(U.a1, mod(req, r => { r.cc[0].why = 'جوال 0551234567 للتواصل'; }), base), ['why']);
  const appr = (f) => mod(ok(step(org, req, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved', why: 'موافق بعد المراجعة' }, 2)), f);
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a2, req, appr(r => { r.cc[0].dWhy = 'هوية 1012345678 مرفقة'; }), null, TD).map(x => x.why), ['why']);
  assert.deepEqual(E.jaBlock(org, 'accountant', U.a2, req, appr(r => { r.cc[0].dk = 'x'; }), null, TD).map(x => x.why), ['edit'], 'بصمة القرار');
});

test('المراجعة الأمنية 2 — jaApply دفاعي: لا تطبيق لطلب «معتمد» يخالف فصل المهام أو تغيّر بعد قراره، وتكرار rid أول ظهور وحده', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const pend = JSON.parse(JSON.stringify(o.jeAnnots[0].cc[0]));
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const br = (cc) => { const A = E.buildAccounting(org, { ...o, jeAnnots: [{ ...o.jeAnnots[0], cc }] }); return E.lnCc(A.entries[0], A.entries[0].lines[0]); };
  const R = o.jeAnnots[0].cc[0]; assert.equal(br([R]), 'b2', 'السليم يُطبَّق');
  assert.equal(br([{ ...R, lines: [{ ...R.lines[0], to: 'b1' }] }]), '', '«to» تغيّر بعد القرار ⇒ لا تطبيق');
  const self = { ...R, dBy: U.a1.name, dById: U.a1.id }; assert.equal(br([self]), '', 'المعتمِد = الطالب');
  const own = { ...R, dBy: U.vc.name, dById: U.vc.id }; assert.equal(br([own]), '', 'المعتمِد = منشئ السند');
  const reK = (x) => ({ ...x, dk: E.jaReqK(x) }); assert.equal(br([reK({ ...self })]), '', 'حتى ببصمة معاد حسابها');
  assert.equal(br([pend, R]), '', 'تكرار r1: الأول (معلّق) وحده');
  assert.equal(br([{ ...R, dk: undefined }]), '', 'بلا بصمة قرار');
});

test('المراجعة الأمنية 3 (+ ل-2، ل-3) — jaHealth: الموثّق وحده، و«طلب r1» لا يطابق r10، وبريد الإدخال = بريد الطالب/المعتمِد', () => {
  const org = org0(); let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] }; const eid = 'cv:v1', tid = eid + ' @ ' + CUR + '-05';
  const A1 = { ...U.a1, email: 'a1@example.test' }, A2 = { ...U.a2, email: 'a2@example.test' };
  o = ok(step(org, o, A1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  o = ok(step(org, o, A2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const L = (title, why, rid, em, x = {}) => ({ targetType: 'journal_entry', targetId: tid, title, details: E.jaAuditHead(why, rid) + ' · مركز سطر 1 · n=1 (جزء 1/1)', userName: 'أي اسم', email: em, verified: true, ...x });
  const RQ = 'طلب تغيير مركز تكلفة', AP = 'اعتمد تغيير مركز تكلفة', W = 'نقل للفرع الصحيح', N = '(بلا سبب)';
  const good = [L(RQ, W, 'r1', A1.email), L(AP, N, 'r1', A2.email)];
  assert.equal(E.jaHealth(o, good, null, 0).rows[0].ok, true);
  assert.equal(E.jaHealth(o, good.map(x => ({ ...x, email: x.email.toUpperCase() })), null, 0).rows[0].ok, true, 'البريد بلا حساسية لحالة الأحرف');
  assert.deepEqual(E.jaHealth(o, [good[0], L(AP, N, 'r10', A2.email)], null, 0).rows[0].noApprLog, ['r1'], 'r1 لا يطابق r10');
  assert.deepEqual(E.jaHealth(o, [good[0], L(AP, N, 'r1', A2.email, { verified: undefined, legacy: true })], null, 0).rows[0].noApprLog, ['r1'], 'إدخال legacy مزوّر لا يُعدّ');
  assert.deepEqual(E.jaHealth(o, [good[0], L(AP, N, 'r1', A2.email, { verified: false })], null, 0).rows[0].noApprLog, ['r1'], 'غير موثّق');
  // ل-2: الاسم حر — إدخال باسم المعتمِد وبريد غيره لا يُعدّ، وبريده باسم آخر يُعدّ
  assert.deepEqual(E.jaHealth(o, [good[0], L(AP, N, 'r1', 'fd@example.test', { userName: A2.name })], null, 0).rows[0].noApprLog, ['r1'], 'بريد غير المعتمِد');
  assert.equal(E.jaHealth(o, [good[0], { ...good[1], userName: 'اسم مختلف' }], null, 0).rows[0].ok, true, 'الاسم لا يحكم');
  assert.deepEqual(E.jaHealth(o, [good[1]], null, 0).rows[0].noReqLog, ['r1'], 'طلب بلا إدخال «طلب»');
  // ل-3: «طلب r1» داخل نص السبب لا يُعدّ — الرأس الثابت وحده
  const fake = { ...good[1], details: 'السبب: انظر · طلب r1 · مركز سطر 1 · n=1 (جزء 1/1)' };
  assert.deepEqual(E.jaHealth(o, [good[0], fake], null, 0).rows[0].noApprLog, ['r1'], 'سبب يحوي «· طلب r1 ·»');
  const fake2 = { ...good[1], details: E.jaAuditHead('x · طلب r1', 'r9') + ' · n=1 (جزء 1/1)' };
  assert.deepEqual(E.jaHealth(o, [good[0], fake2], null, 0).rows[0].noApprLog, ['r1'], 'إدخال r9 بسبب يحوي «طلب r1»');
  // سجل jaPut الفعلي يطابق نفسه
  const s = step(org, o, A1, eid, { kind: 'ccReq', why: 'سبب فيه طلب r1 للتمويه', lines: [{ i: 0, to: 'b1' }] }, 2); const o2 = ok(s);
  const logs2 = [...good, L(AP, N, 'r1', A2.email), ...s.logs.map(x => ({ ...x, email: A1.email, verified: true }))];
  const h2 = E.jaHealth(o2, logs2, null, 0).rows[0]; assert.deepEqual([h2.noReqLog, h2.noApprLog], [[], []]);
  const dup = { ...o, jeAnnots: [{ ...o.jeAnnots[0], cc: [...o.jeAnnots[0].cc, o.jeAnnots[0].cc[0]] }] };
  assert.equal(E.jaHealth(dup, good, null, 0).rows[0].dupRid, true);
  // التوافق: طلب بلا بريد (قبل القرار) ⇒ «غير محسوم» لا «سليم» في السجل المحصّن، وبالاسم في الوضع المحلي (بلا verified)
  let p = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  p = ok(step(org, p, U.a1, eid, { kind: 'ccReq', why: W, lines: [{ i: 0, to: 'b2' }] }, 0)); p = ok(step(org, p, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  assert.ok(!('byEmail' in p.jeAnnots[0].cc[0]) && !('dByEmail' in p.jeAnnots[0].cc[0]), 'بلا بريد للمستخدم ⇒ لا حقل');
  const hv = E.jaHealth(p, [L(RQ, W, 'r1', 'x@example.test', { userName: U.a1.name }), L(AP, N, 'r1', 'y@example.test', { userName: U.a2.name })], null, 0);
  // إعادة المراجعة (بند 2): في وضع Firestore بلا بريد ⇒ «مخالف» (noReqLog/noApprLog) لا «غير محسوم»
  assert.deepEqual([hv.rows[0].ok, hv.rows[0].noEmail, hv.noEmail.length, hv.rows[0].noReqLog, hv.rows[0].noApprLog], [false, [], 0, ['r1'], ['r1']]);
  const loc = (t, w, who) => ({ targetType: 'journal_entry', targetId: tid, title: t, details: E.jaAuditHead(w, 'r1') + ' · n=1 (جزء 1/1)', userName: who });
  const hl = E.jaHealth(p, [loc(RQ, W, U.a1.name), loc(AP, N, U.a2.name)], null, 0).rows[0];
  assert.deepEqual([hl.ok, hl.noEmail, hl.noReqLog, hl.noApprLog], [false, ['r1'], [], []], 'الوضع المحلي: بالاسم، وبلا بريد «غير محسوم»');
  const hlo = E.jaHealth(o, [loc(RQ, W, U.a1.name), loc(AP, N, U.a2.name)], null, 0).rows[0];
  assert.deepEqual([hlo.ok, hlo.noEmail], [true, []], 'الوضع المحلي ومعه البريد ⇒ سليم بالاسم');
  assert.deepEqual(E.jaHealth(p, [loc(RQ, W, U.a1.name), loc(AP, N, U.fd.name)], null, 0).rows[0].noApprLog, ['r1']);
});

test('ل-2 (قرار المالك) — byEmail/dByEmail في الطلب والقرار، والحارس يطابقهما ببريد المستخدم الحالي، والبريد يمنع اعتماد الطالب لنفسه', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const A1 = { ...U.a1, email: 'A1@Example.test' }, A2 = { ...U.a2, email: 'a2@example.test' };
  const o1 = ok(step(org, o, A1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  assert.equal(o1.jeAnnots[0].cc[0].byEmail, 'a1@example.test', 'بحروف صغيرة');
  const blk = (me, af, bf) => E.jaBlock(org, me.role, me, bf, af, null, TD).map(x => x.why);
  const mod = (x, f) => { const r = JSON.parse(JSON.stringify(x.jeAnnots[0])); f(r); return { ...x, jeAnnots: [r] }; };
  assert.deepEqual(blk(A1, mod(o1, r => { r.cc[0].byEmail = 'other@example.test'; }), o), ['who'], 'بريد غير بريدي');
  assert.deepEqual(blk(A1, mod(o1, r => { delete r.cc[0].byEmail; }), o), ['who'], 'حذف البريد ولي بريد');
  assert.deepEqual(blk(U.a1, o1, o), ['who'], 'مستخدم بلا بريد لا يكتب بريدًا');
  const o2 = ok(step(org, o1, A2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  assert.equal(o2.jeAnnots[0].cc[0].dByEmail, 'a2@example.test');
  assert.deepEqual(blk(A2, mod(o2, r => { r.cc[0].dByEmail = 'z@example.test'; }), o1), ['who']);
  // الطالب نفسه بمعرّف واسم آخرين وبريده نفسه ⇒ self (في jaPut وفي الحارس)
  const twin = { id: 'u99', name: 'حساب آخر', role: 'accountant', email: 'a1@example.test' };
  assert.equal(step(org, o1, twin, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'self');
  const forged = mod(o2, r => { const c = r.cc[0]; c.dBy = twin.name; c.dById = twin.id; c.dByEmail = twin.email; r.hist[0].by = twin.name; });
  assert.deepEqual(blk(twin, forged, o1), ['self']);
  // المحرك: معتمِد ببريد الطالب لا يُطبَّق
  const A = E.buildAccounting(org, { ...o2, jeAnnots: [{ ...o2.jeAnnots[0], cc: [{ ...o2.jeAnnots[0].cc[0], dByEmail: 'a1@example.test' }] }] });
  assert.equal(E.lnCc(A.entries[0], A.entries[0].lines[0]), '', 'البريد نفسه ⇒ لا تطبيق');
  // تغيير بريد الطالب بعد القرار يغيّر البصمة ⇒ لا تطبيق
  const B = E.buildAccounting(org, { ...o2, jeAnnots: [{ ...o2.jeAnnots[0], cc: [{ ...o2.jeAnnots[0].cc[0], byEmail: 'q@example.test' }] }] });
  assert.equal(E.lnCc(B.entries[0], B.entries[0].lines[0]), '');
  const C = E.buildAccounting(org, o2); assert.equal(E.lnCc(C.entries[0], C.entries[0].lines[0]), 'b2', 'السليم يُطبَّق');
});

test('المراجعة الأمنية 7 (قرار المالك) — انتهاء الطلب نهائي: يُكتب في الطلب عند القفل وعند خروج شهره من النافذة، ولا يعيده الفتح الاستثنائي', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', PREV + '-20', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const locked = org0({ periodLocks: { lockedThrough: PREV } });
  assert.deepEqual(E.jaExpireDue(org, o, TD, AT()).list, [], 'في النافذة: لا انتهاء');
  const X = E.jaExpireDue(locked, o, TD, AT()); const r = X.ops.jeAnnots[0].cc[0];
  assert.deepEqual([r.st, r.xWhy, X.ops.jeAnnots[0].n], ['expired', 'locked', 1], 'n لا يتغير');
  assert.deepEqual(E.jaBlock(locked, 'cashier', U.ca, o, X.ops, null, TD), [], 'كتابة النظام مقبولة');
  assert.deepEqual(E.jaBlock(org0({ jeMemo: { on: false }, periodLocks: { lockedThrough: PREV } }), 'accountant', U.a1, o, X.ops, null, TD), [], 'والمفتاح مطفأ');
  assert.notDeepEqual(E.jaBlock(org, 'accountant', U.a1, o, X.ops, null, TD), [], 'كتابة «منتهٍ» وهو في النافذة ⇒ مرفوضة');
  const diff = E.jaExpDiff(o.jeAnnots, X.ops.jeAnnots); assert.equal(diff.length, 1);
  const [lg] = E.jaExpiredAudit(diff); assert.equal(lg.title, 'انتهت مهلة طلب مركز تكلفة'); assert.equal(lg.targetId, eid + ' @ ' + PREV + '-20'); assert.match(lg.details, /قُفل شهر القيد · طلب r1/);
  // الفتح الاستثنائي: لا يعود
  const A = E.buildAccounting(org, X.ops); assert.deepEqual(A.ccPending, [], 'لا يظهر معلّقًا'); assert.ok(!('branchId' in A.entries[0].lines[0]));
  assert.equal(step(org, X.ops, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1).err, 'decided');
  assert.deepEqual(E.jaExpireDue(org, X.ops, TD).list, [], 'لا انتهاء مكرر');
  // تعديل لاحق للسجل يُبقي «منتهٍ» كما هو، وتغييره مرفوض
  const m = ok(step(org, X.ops, U.a2, eid, { kind: 'memo', why: 'بيان بعد الفتح', memo: 'م' }, 1)); assert.equal(m.jeAnnots[0].cc[0].st, 'expired');
  const back = JSON.parse(JSON.stringify(X.ops)); back.jeAnnots[0].cc[0].st = 'pending'; delete back.jeAnnots[0].cc[0].xWhy; delete back.jeAnnots[0].cc[0].xAt;
  assert.notDeepEqual(E.jaBlock(org, 'accountant', U.a1, X.ops, back, null, TD), [], 'لا عودة إلى «معلّق»');
  // ل-4 (قرار المالك 2026-12-03): الخروج من النافذة دون قفل يوقف الطلب حسابًا ولا يُكتب «منتهٍ»
  const TD2 = ymAdd(CUR, 1) + '-02'; const W = E.jaExpireDue(org, o, TD2, AT());
  assert.deepEqual(W.list, []); assert.equal(W.ops, o, 'لا كتابة'); assert.equal(o.jeAnnots[0].cc[0].st, 'pending');
  const AW = E.buildAccounting(org, o); assert.ok(AW.ccPending.length);
  const forcedW = JSON.parse(JSON.stringify(o)); Object.assign(forcedW.jeAnnots[0].cc[0], { st: 'expired', xWhy: 'window', xAt: AT() });
  assert.notDeepEqual(E.jaBlock(org, 'accountant', U.a1, o, forcedW, null, TD2), [], 'كتابة «منتهٍ/window» مرفوضة');
});

test('ل-4 (قرار المالك) — الخروج من النافذة محسوب لا يُعتمد ولا يُكتب، والقفل وحده يكتب الانتهاء النهائي', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', PREV + '-20', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const TD2 = ymAdd(CUR, 1) + '-02';   // PREV صار قبل السابق ⇒ خارج النافذة، وغير مقفل
  const A = E.buildAccounting(org, o); E.jaCtx(org, o); const pend = E.jaApply(A.entries, o.jeAnnots, E.jaCtxA(org, o, A, TD2)).pending;
  assert.deepEqual(pend.map(x => [x.st, x.exp]), [['expired', 'window']], 'محسوب: متوقف');
  const r = E.jaPut(o, A, org, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1, AT(), TD2); assert.equal(r.err, 'window', 'لا يُعتمد');
  const S = E.jaOnSave(org, o, o, TD2, AT()); assert.equal(S.ops, o); assert.deepEqual([S.exp, S.orph], [[], []], 'حفظ مركزي لا يكتب شيئًا');
  // القفل ⇒ نهائي مع إدخال التدقيق
  const L = org0({ periodLocks: { lockedThrough: PREV } }); const S2 = E.jaOnSave(L, o, o, TD2, AT());
  assert.deepEqual([S2.ops.jeAnnots[0].cc[0].st, S2.ops.jeAnnots[0].cc[0].xWhy], ['expired', 'locked']);
  assert.equal(S2.exp.length, 1); assert.match(E.jaExpiredAudit(S2.exp)[0].details, /قُفل شهر القيد/);
  assert.deepEqual(E.jaBlock(L, 'cashier', U.ca, o, S2.ops, null, TD2), []);
});

test('م-1 — الحالة H: يُتم وانتهاء بالقفل في الحفظ نفسه ⇒ الوسم وحده، والحارس [] والمفتاح مشغّل أو مطفأ', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', PREV + '-20', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const changed = { ...o, cashVouchers: [pv('v1', PREV + '-20', 510)] };
  for (const jm of [ON, { on: false }]) {
    const L = org0({ jeMemo: jm, periodLocks: { lockedThrough: PREV } }); const S = E.jaOnSave(L, o, changed, TD, AT());
    const a = S.ops.jeAnnots[0]; assert.deepEqual([a.orphan.why, a.g, a.cc[0].st], ['changed', 1, 'pending'], 'يُوسم ولا يُكتب الانتهاء');
    assert.deepEqual([S.orph.length, S.exp.length], [1, 0]);
    assert.deepEqual(E.jaBlock(L, 'cashier', U.ca, o, S.ops, null, TD), [], 'الحارس: ' + JSON.stringify(jm));
    assert.deepEqual(E.jaBlock(L, 'accountant', U.a1, o, S.ops, null, TD), []);
    // والترتيب القديم (انتهاء ثم وسم) كان يُرفض
    const old = E.jaMarkOrphans(L, o, E.jaExpireDue(L, changed, TD, AT()).ops, AT()).ops;
    assert.notDeepEqual(E.jaBlock(L, 'cashier', U.ca, o, old, null, TD), [], 'الترتيب القديم مرفوض');
  }
  // تعليقان: أحدهما يتيم والآخر ينتهي بالقفل ⇒ مقبول
  let q = { cashVouchers: [pv('v1', PREV + '-20', 500), pv('v2', PREV + '-21', 300)] };
  q = ok(step(org, q, U.a1, 'cv:v1', { kind: 'memo', why: 'توضيح البيان', memo: 'أ' }, 0));
  q = ok(step(org, q, U.a1, 'cv:v2', { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const q2 = { ...q, cashVouchers: [pv('v1', PREV + '-20', 510), q.cashVouchers[1]] };
  const L = org0({ periodLocks: { lockedThrough: PREV } }); const S = E.jaOnSave(L, q, q2, TD, AT());
  assert.deepEqual([S.orph.map(x => x.eid), S.exp.map(x => x.eid)], [['cv:v1'], ['cv:v2']]);
  assert.deepEqual(E.jaBlock(L, 'cashier', U.ca, q, S.ops, null, TD), []);
});

test('م-2 — الوسم في كل حفظ مركزي: تغيير من الفرع (لم يغيّره هذا الحفظ) يُوسم في أول حفظ مركزي، فلا تُحيي العودة إلى القيم الأصلية التعليق', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  // الفرع غيّر السند إلى 510 (بلا وسم — لا يحمّل core). المحرك قبل الوسم لا يطبّق (ek مختلف)
  const br = { ...o, cashVouchers: [pv('v1', CUR + '-05', 510)] };
  const A1 = E.buildAccounting(org, br); assert.equal(E.lnCc(A1.entries[0], A1.entries[0].lines[0]), '', 'قبل الوسم: لا تطبيق');
  assert.deepEqual(A1.annotStale.map(x => x.why), ['changed']);
  // حفظ مركزي لا يمس المصادر (d === r في المصادر) — يسم
  const other = { ...br, notes: [{ id: 'n1' }] }; const S = E.jaOnSave(org, br, other, TD, AT());
  assert.deepEqual(S.orph.map(x => x.why), ['changed']); assert.equal(S.ops.jeAnnots[0].orphan.why, 'changed');
  assert.deepEqual(E.jaBlock(org, 'cashier', U.ca, br, S.ops, null, TD), []);
  // ثم عاد الفرع إلى 500 ⇒ يبقى متوقفًا
  const back = { ...S.ops, cashVouchers: [pv('v1', CUR + '-05', 500)] }; const A2 = E.buildAccounting(org, back);
  assert.equal(E.lnCc(A2.entries[0], A2.entries[0].lines[0]), '', 'العودة لا تحيي');
  // سجل سليم ⇒ لا وسم، ولا تعليق غير موسوم ⇒ لا بناء (يُعاد المدخل نفسه)
  const S0 = E.jaOnSave(org, o, o, TD, AT()); assert.equal(S0.ops, o); assert.deepEqual(S0.orph, []);
});

test('ل-1 — piiMask ثابتة عند التكرار (20000 نص عشوائي)، والمثال المبلَّغ عنه، و_jaTxtOk يقبل ما كتبته jaPut', () => {
  const ex = 'سبب 12 05120551231567 890 123'; const m1 = E.piiMask(ex);
  assert.equal(E.piiMask(m1), m1, 'المثال');
  let seed = 20261203; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const parts = ['0', '1', '2', '3', '5', '9', '05', '966', '+966', '00966', 'SA', 'sa', ' ', ' ', '-', '.', '٠', '٥', '۹', '０', '٣', 'سبب', 'x', '•••', '\n', '  ', '3', '34', '37'];
  for (let k = 0; k < 20000; k++) {
    let s = ''; const n = 1 + Math.floor(rnd() * 40); for (let i = 0; i < n; i++) s += rnd() < 0.55 ? String(Math.floor(rnd() * 10)).repeat(1 + Math.floor(rnd() * 4)) : parts[Math.floor(rnd() * parts.length)];
    const m = E.piiMask(s); if (E.piiMask(m) !== m) assert.fail('غير ثابتة: ' + JSON.stringify(s));
    const w = E.piiMask(E.memoClean(s)); if (w !== E.piiMask(E.memoClean(w))) assert.fail('_jaTxtOk يرفض: ' + JSON.stringify(s));
  }
  // jaPut ⇒ الحارس يقبل السبب
  const org = org0(); const o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const r = ok(step(org, o, U.a1, 'cv:v1', { kind: 'memo', why: ex, memo: 'بيان' }, 0)); assert.equal(r.jeAnnots[0].memo.why, m1);
});

test('ل-7 — بناء واحد للمحرك في الحفظ: jaOnSave يبني مرة، والحارس يعيد استعمالها (وبناء jaPut يُعاد استعماله)', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)], journalManual: [] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  const changed = { ...o, cashVouchers: [pv('v1', CUR + '-05', 510)] };
  const A = E.jaSrcA(org, changed); assert.equal(E.jaSrcA(org, changed), A, 'الخانة نفسها');
  assert.equal(E.jaSrcA(org, { ...changed, jeAnnots: [] }), A, 'jeAnnots لا تدخل المفتاح');
  assert.equal(E.jaSrcA(org, { ...changed, cashVouchers: changed.cashVouchers.map(x => x) }), A, 'مصفوفة بالعناصر نفسها');
  assert.notEqual(E.jaSrcA(org, { ...changed, cashVouchers: [pv('v1', CUR + '-05', 520)] }), A, 'مصدر مختلف ⇒ بناء جديد');
  assert.notEqual(E.jaSrcA(org0(), changed), E.jaSrcA(org, changed), 'منشأة أخرى ⇒ بناء جديد');
});

test('المراجعة الأمنية 9 — وسم اليُتم لا يغيّر غير orphan/g ولا يمس الطلبات المعتمدة، ولا يُقبل لتعليق سليم', () => {
  const org = org0(); const eid = 'cv:v1'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  o = ok(step(org, o, U.a1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  o = ok(step(org, o, U.a2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const changed = { ...o, cashVouchers: [pv('v1', CUR + '-05', 510)] }; const M = E.jaMarkOrphans(org, o, changed, AT());
  assert.deepEqual(E.jaBlock(org0({ jeMemo: { on: false } }), 'cashier', U.ca, o, M.ops, null, TD), []);
  const t1 = JSON.parse(JSON.stringify(M.ops)); t1.jeAnnots[0].cc[0].lines[0].to = 'b1';
  assert.notDeepEqual(E.jaBlock(org0({ jeMemo: { on: false } }), 'cashier', U.ca, o, t1, null, TD), [], 'وسم يغيّر طلبًا معتمدًا ⇒ مرفوض');
  const t2 = JSON.parse(JSON.stringify(M.ops)); t2.jeAnnots[0].g = 2;
  assert.notDeepEqual(E.jaBlock(org0({ jeMemo: { on: false } }), 'cashier', U.ca, o, t2, null, TD), [], 'قفز الجيل');
  const t3 = { ...o, jeAnnots: [{ ...M.ops.jeAnnots[0] }] };
  assert.notDeepEqual(E.jaBlock(org0({ jeMemo: { on: false } }), 'cashier', U.ca, o, t3, null, TD), [], 'السند لم يتغير ⇒ الوسم مرفوض');
});

test('إعادة المراجعة الأمنية (b2f8557) — بريد صاحب المعرّف، و«مخالف» في Firestore، ووقت الوسم، والنبض legacy في Firestore', () => {
  const org = org0(); const eid = 'cv:v1', tid = eid + ' @ ' + CUR + '-05'; let o = { cashVouchers: [pv('v1', CUR + '-05', 500)] };
  const A1 = { ...U.a1, email: 'a1@example.test' }, A2 = { ...U.a2, email: 'a2@example.test' };
  o = ok(step(org, o, A1, eid, { kind: 'ccReq', why: 'نقل للفرع الصحيح', lines: [{ i: 0, to: 'b2' }] }, 0));
  o = ok(step(org, o, A2, eid, { kind: 'ccDecide', rid: 'r1', st: 'approved' }, 1));
  const L = (title, why, em) => ({ targetType: 'journal_entry', targetId: tid, title, details: E.jaAuditHead(why, 'r1') + ' · n=1 (جزء 1/1)', email: em, verified: true });
  const logs = [L('طلب تغيير مركز تكلفة', 'نقل للفرع الصحيح', A1.email), L('اعتمد تغيير مركز تكلفة', '(بلا سبب)', A2.email)];
  const users = [A1, A2, { ...U.fd, email: 'fd@example.test' }];
  assert.equal(E.jaHealth(o, logs, null, 0, { fs: true, users }).rows[0].ok, true, 'السليم');
  // (1) معرّف/اسم شخص آخر مع بريد صحيح ⇒ مخالف
  const sw = (f) => { const x = JSON.parse(JSON.stringify(o)); f(x.jeAnnots[0].cc[0]); return x; };
  assert.deepEqual(E.jaHealth(sw(c => { c.dById = U.fd.id; c.dBy = U.fd.name; }), logs, null, 0, { fs: true, users }).rows[0].noApprLog, ['r1'], 'dById لشخص آخر');
  assert.deepEqual(E.jaHealth(sw(c => { c.byId = U.fd.id; }), logs, null, 0, { fs: true, users }).rows[0].noReqLog, ['r1'], 'byId لشخص آخر');
  // قرار المالك 2026-12-03: في Firestore المعرّف غير الموجود، أو الاسم غير المطابق لصاحب المعرّف، أو صاحب بلا بريد ⇒ مخالف
  assert.deepEqual(E.jaHealth(sw(c => { c.byId = 'u-غير-معروف'; }), logs, null, 0, { fs: true, users }).rows[0].noReqLog, ['r1'], 'byId غير موجود');
  assert.deepEqual(E.jaHealth(sw(c => { c.dById = 'u-غير-معروف'; }), logs, null, 0, { fs: true, users }).rows[0].noApprLog, ['r1'], 'dById غير موجود');
  assert.deepEqual(E.jaHealth(sw(c => { c.by = 'اسم منتحل'; }), logs, null, 0, { fs: true, users }).rows[0].noReqLog, ['r1'], 'by لا يطابق اسم صاحب byId');
  assert.deepEqual(E.jaHealth(sw(c => { c.dBy = U.fd.name; }), logs, null, 0, { fs: true, users }).rows[0].noApprLog, ['r1'], 'dBy لا يطابق اسم صاحب dById');
  assert.deepEqual(E.jaHealth(o, logs, null, 0, { fs: true, users: [A1, { ...A2, email: '' }] }).rows[0].noApprLog, ['r1'], 'صاحب المعرّف بلا بريد');
  const hp = E.jaHealth(sw(c => { c.st = 'pending'; delete c.dBy; delete c.dById; delete c.dByEmail; delete c.dAt; delete c.dk; c.byId = 'u-غير-معروف'; }), logs, null, 0, { fs: true, users }).rows[0];
  assert.deepEqual([hp.noReqLog, hp.ok], [['r1'], false], 'المعلّق أيضًا');
  // الوضع المحلي كما هو: المعرّف والاسم لا يُفحصان مقابل المستخدمين (المطابقة بالاسم في السجل)
  const loc = logs.map(x => { const y = { ...x, userName: x.email === A1.email ? A1.name : A2.name }; delete y.verified; delete y.email; return y; });
  const hl = E.jaHealth(sw(c => { c.byId = 'u-غير-معروف'; }), loc, null, 0, { users }).rows[0];
  assert.deepEqual([hl.noReqLog, hl.noApprLog, hl.noEmail], [[], [], []], 'محليًا لا حكم بالمعرّف');
  assert.equal(E.jaHealth(o, logs, null, 0, { fs: true, users: [{ ...A1, email: 'A1@EXAMPLE.TEST' }, A2] }).rows[0].ok, true, 'حالة الأحرف');
  // (2) Firestore صراحةً: بلا بريد ⇒ مخالف حتى لو لم يحمل أي إدخال verified
  const nb = sw(c => { delete c.dByEmail; });
  const h2 = E.jaHealth(nb, logs.map(x => { const y = { ...x }; delete y.verified; return y; }), null, 0, { fs: true, users }).rows[0];
  assert.deepEqual([h2.noApprLog, h2.noEmail], [['r1'], []]);
  // (3) وقت الوسم خارج سماح الساعة ⇒ الوسم مرفوض
  const changed = { ...o, cashVouchers: [pv('v1', CUR + '-05', 510)] };
  const M = E.jaMarkOrphans(org, o, changed, new Date().toISOString());
  const off = org0({ jeMemo: { on: false } });
  assert.deepEqual(E.jaBlock(off, 'cashier', U.ca, o, M.ops, null, TD), [], 'وقت حاضر');
  const M2 = E.jaMarkOrphans(org, o, changed, new Date(Date.now() - 3600e3).toISOString());
  assert.notDeepEqual(E.jaBlock(off, 'cashier', U.ca, o, M2.ops, null, TD), [], 'قبل ساعة');
  const M3 = E.jaMarkOrphans(org, o, changed, 'ليس وقتًا');
  assert.notDeepEqual(E.jaBlock(off, 'cashier', U.ca, o, M3.ops, null, TD), [], 'وقت غير صالح');
  // (4) النبض في Firestore legacy دائمًا — قبل وصول السجل المحصّن وبعده؛ ولغير القارئ لا شيء؛ وخارج Firestore كما هو
  const pulse = { presence: {}, audit: [{ ...logs[1], verified: undefined, email: undefined, userName: U.a2.name }] };
  const v0 = E.auditView(pulse, null, true, true); assert.equal(v0.audit[0].legacy, true);
  assert.deepEqual(E.jaHealth(o, [logs[0], ...v0.audit], null, 0, { fs: true, users }).rows[0].noApprLog, ['r1'], 'إدخال نبض لا يُعدّ');
  assert.deepEqual(E.auditView(pulse, null, true, false).audit, []);
  const v1 = E.auditView(pulse, [logs[0]], true, true); assert.deepEqual(v1.audit.map(x => !!x.legacy), [false, true]);
  assert.equal(E.auditView(pulse, null, false, false), pulse, 'خارج Firestore كما هو');
});
