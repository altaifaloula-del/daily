/**
 * v56.103 — توحيد قائمة الدخل «من الدفاتر» (التقارير المالية) مع قائمة الدخل في تبويب المحاسبة بفلتر الفرع (قرار المالك 2026-12-04).
 * القاعدة (docs/design/JE_MEMO_COSTCENTER_SPEC.md §6.2): الإيراد والمصروف بمركز السطر (lnCcPL)، وغيرهما بفرع القيد.
 * الدالة المشتركة plAggOf يستعملها الموضعان، وglPnlOf تبني قائمة التقارير المالية منها.
 * فرعان b1 وb2، والضريبة مطفأة. كل الأرقام والأسماء وهمية ومحسوبة يدويًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const BR = [{ id: 'b1', name: 'الفرع الأول', isActive: true }, { id: 'b2', name: 'الفرع الثاني', isActive: true }];
const org0 = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: BR, taxCfg: { enabled: false }, expenseCats: [{ id: 'c1', n: 'إيجار' }], ...x });
const man = (id, br, lines, x = {}) => ({ id, date: '2026-11-10', title: 'قيد ' + id, ...(br ? { branchId: br } : {}), status: 'posted', by: 'محاسب', byId: 'u1', lines, ...x });
const P = { from: '2026-11-01', to: '2026-11-31' };

/* مثال المدقق:
   مبيعات 2,000 (b1) · خصم مسموح به 50 — حساب إيراد عكسي 4103 مدين (b1) · إيجار 300 (b2)
   وسند مصروف 500: قيده على المركز الرئيسي (بلا فرع) وسطر المصروف موزّع إلى b2.
   split=false ⇒ القيود نفسها بلا مركز على السطر (بيانات قديمة). */
const auditOps = (split = true) => ({ journalManual: [
  man('s1', 'b1', [{ code: '1201', debit: 2000, credit: 0 }, { code: '4101', debit: 0, credit: 2000 }]),
  man('d1', 'b1', [{ code: '4103', debit: 50, credit: 0 }, { code: '1201', debit: 0, credit: 50 }]),
  man('r1', 'b2', [{ code: '5101', debit: 300, credit: 0 }, { code: '1201', debit: 0, credit: 300 }]),
  man('v1', '', [{ code: '5901', debit: 500, credit: 0, ...(split ? { branchId: 'b2' } : {}) }, { code: '1201', debit: 0, credit: 500 }]) ] });

/* الحساب السابق في التقارير المالية (قبل v56.103) حرفيًا: حركة الحسابات بفرع القيد ثم isLayout */
const oldGl = (A, o) => { const T = E.acctActivity(A, o); const mv = {};
  T.rows.forEach(r => { const n = (r.kind === 'asset' || r.kind === 'exp') ? 1 : -1; mv[r.code] = n * (r.debit - r.credit); });
  const Y = E.isLayout(A.accounts, a => mv[a.code] || 0); Y._any = Object.values(mv).some(v => Math.abs(v) > 0.004); return Y; };
/* حساب تبويب المحاسبة (Accounting.jsx: fsEntries ثم isAgg ثم balOf ثم isLayout) — التجميع بالدالة المشتركة plAggOf */
const tabPl = (A, bf, o = P) => { const kd = {}; A.accounts.forEach(a => { kd[a.code] = a.kind; });
  const fs = A.entries.filter(e => (!o.from || (e.date || '') >= o.from) && (!o.to || (e.date || '') <= o.to) && !e.closing);
  const agg = E.plAggOf(fs, c => kd[c], bf);
  const balOf = (a) => { const x = agg[a.code] || { debit: 0, credit: 0 }; return (a.kind === 'asset' || a.kind === 'exp') ? x.debit - x.credit : x.credit - x.debit; };
  return E.isLayout(A.accounts, balOf); };
/* تجميع تبويب المحاسبة قبل v56.103 حرفيًا (plLnOk + aggPL) — مرجع مستقل عن plAggOf */
const tabAggBefore = (A, bf, o = P) => { const kd = {}; A.accounts.forEach(a => { kd[a.code] = a.kind; });
  const fs = A.entries.filter(e => (!o.from || (e.date || '') >= o.from) && (!o.to || (e.date || '') <= o.to) && !e.closing);
  const ok = (e, l) => { const c = E.lnCcPL(e, l, kd[l.code]); return bf === 'central' ? !c : c === bf; };
  const m = {}; fs.forEach(e => e.lines.forEach(l => { if (bf && !ok(e, l)) return; const a = m[l.code] || (m[l.code] = { debit: 0, credit: 0 }); a.debit += l.debit; a.credit += l.credit; })); return { m, fs, kd }; };
const core = (Y) => ({ sales: Y.sales, cogs: Y.cogs, opexG: Y.opexG, other: Y.other, netSales: Y.netSales, cogsT: Y.cogsT, gross: Y.gross, opexT: Y.opexT, oper: Y.oper, otherT: Y.otherT, net: Y.net });
const amt = (Y, code) => { const l = [...Y.sales, ...Y.cogs, ...(Y.opexG || []).flatMap(g => g.lines), ...Y.other].find(x => x.code === code); return l ? l.amt : 0; };

test('مثال المدقق: بفلتر b2 صافي الربح −800 (لا −300)، وبالمركز الرئيسي 0 (لا −500)، ومجموع الفلاتر = الإجمالي 1,150', () => {
  const A = E.buildAccounting(org0({ jeMemo: { on: true, lineCc: true } }), auditOps());
  for (const c of ['4101', '4103', '5101', '5901']) assert.ok(A.accounts.find(a => a.code === c), 'الحساب ' + c + ' في الدليل');
  assert.equal(A.accounts.find(a => a.code === '4103').kind, 'rev', '4103 حساب إيراد عكسي');
  const all = E.glPnlOf(A, { ...P }), b1 = E.glPnlOf(A, { ...P, bf: 'b1' }), b2 = E.glPnlOf(A, { ...P, bf: 'b2' }), hq = E.glPnlOf(A, { ...P, bf: 'central' });
  // الإجمالي: 2,000 − 50 − 300 − 500 = 1,150
  assert.equal(all.netSales, 1950); assert.equal(all.net, 1150);
  // b1: 2,000 − 50 = 1,950
  assert.equal(b1.netSales, 1950); assert.equal(amt(b1, '4101'), 2000); assert.equal(amt(b1, '4103'), -50); assert.equal(b1.net, 1950);
  // b2: −300 (إيجار) − 500 (سطر السند الموزّع) = −800
  assert.equal(b2.netSales, 0); assert.equal(amt(b2, '5101'), -300); assert.equal(amt(b2, '5901'), -500); assert.equal(b2.net, -800);
  // المركز الرئيسي: سطر المصروف خرج منه ⇒ 0
  assert.equal(hq.net, 0); assert.equal(amt(hq, '5901'), 0);
  assert.equal(Math.round((b1.net + b2.net + hq.net) * 100) / 100, all.net, 'Σ الفلاتر = الإجمالي');
  // قبل التغيير (فرع القيد): b2 = −300 والمركز الرئيسي = −500 — هذا هو الخلل
  assert.equal(oldGl(A, { ...P, bf: 'b2' }).net, -300); assert.equal(oldGl(A, { ...P, bf: 'central' }).net, -500);
  // تنبيه فرق التوزيع بالمبلغ (§6.4): المصروف خرج 500 من المركز الرئيسي ودخل b2
  assert.deepEqual(all.shift, { b2: { rev: 0, exp: 500 }, '': { rev: 0, exp: -500 } });
  assert.deepEqual(b2.shift, all.shift, 'التنبيه لقيود الفترة كلها مهما كان الفلتر — كما في تبويب المحاسبة');
});

test('التقارير المالية = تبويب المحاسبة لكل فلتر (بعد التوزيع)، والدالة المشتركة = تجميع التبويب السابق حرفيًا', () => {
  const A = E.buildAccounting(org0({ jeMemo: { on: true, lineCc: true } }), auditOps());
  for (const bf of ['b1', 'b2', 'central']) {
    assert.deepEqual(core(E.glPnlOf(A, { ...P, bf })), core(tabPl(A, bf)), 'قائمة التقارير = قائمة التبويب — ' + bf);
    const o = tabAggBefore(A, bf); assert.deepEqual(E.plAggOf(o.fs, c => o.kd[c], bf), o.m, 'plAggOf = aggPL السابق — ' + bf);
  }
  // bf فارغ: كل السطور (aggOf)
  const o = tabAggBefore(A, ''); assert.deepEqual(E.plAggOf(o.fs, c => o.kd[c], ''), o.m);
  assert.deepEqual(core(E.glPnlOf(A, { ...P })), core(tabPl(A, '')));
  // سطر غير الإيراد والمصروف يتبع فرع القيد ولو حمل مركزًا: الأصل 1201 في القيد المركزي لا ينتقل إلى b2
  const fs = [{ id: 'x', branchId: '', lines: [{ code: '5901', debit: 500, credit: 0, branchId: 'b2' }, { code: '1201', debit: 0, credit: 500, branchId: 'b2' }] }];
  const K = (c) => c === '5901' ? 'exp' : 'asset';
  assert.deepEqual(E.plAggOf(fs, K, 'b2'), { 5901: { debit: 500, credit: 0 } });
  assert.deepEqual(E.plAggOf(fs, K, 'central'), { 1201: { debit: 0, credit: 500 } });
  // 'central' صراحةً على السطر = المركز الرئيسي ولو كان القيد لفرع
  const fs2 = [{ id: 'y', branchId: 'b1', lines: [{ code: '5901', debit: 70, credit: 0, branchId: E.CC_HQ }, { code: '1201', debit: 0, credit: 70 }] }];
  assert.deepEqual(E.plAggOf(fs2, K, 'central'), { 5901: { debit: 70, credit: 0 } });
  assert.deepEqual(E.plAggOf(fs2, K, 'b1'), { 1201: { debit: 0, credit: 70 } });
});

test('التوافق الرجعي: بلا مراكز على السطور (المفتاح مطفأ) ⇒ مطابقة حرفية لما قبل التغيير لكل فلتر، ولا تنبيه', () => {
  for (const org of [org0(), org0({ jeMemo: { on: false, lineCc: false } }), org0({ jeMemo: { on: true, lineCc: true } })]) {
    const A = E.buildAccounting(org, auditOps(false));
    for (const bf of ['', 'b1', 'b2', 'central']) {
      const Y = E.glPnlOf(A, { ...P, bf }), O = oldGl(A, { ...P, bf });
      assert.deepEqual(core(Y), core(O), 'الأرقام كما كانت — ' + (bf || 'كل الفروع')); assert.equal(Y._any, O._any);
      assert.deepEqual(Y.shift, {}, 'لا فرق توزيع');
    }
    assert.equal(E.glPnlOf(A, { ...P, bf: 'b2' }).net, -300); assert.equal(E.glPnlOf(A, { ...P, bf: 'central' }).net, -500); assert.equal(E.glPnlOf(A, { ...P }).net, 1150);
  }
});

test('«كل الفروع» لا يتغير بعد التوزيع (بلا قيد إقفال في الفترة)، وفترة بلا حركة فارغة', () => {
  const A = E.buildAccounting(org0({ jeMemo: { on: true, lineCc: true } }), auditOps());
  assert.deepEqual(core(E.glPnlOf(A, { ...P })), core(oldGl(A, { ...P })));
  assert.deepEqual(core(E.glPnlOf(A, { ...P, bf: '' })), core(oldGl(A, { ...P, bf: '' })));
  const Z = E.glPnlOf(A, { from: '2026-10-01', to: '2026-10-31', bf: 'b2' }); assert.equal(Z._any, false); assert.equal(Z.net, 0); assert.deepEqual(Z.shift, {});
  assert.equal(E.glPnlOf(null, { bf: 'b1' }).net, 0);
});

test('الطباعة وExcel وCSV من المصدر نفسه: صافي الربح −800 للفرع b2 في المخرجات الثلاثة', () => {
  const org = org0({ jeMemo: { on: true, lineCc: true } }); const A = E.buildAccounting(org, auditOps());
  const Y = E.glPnlOf(A, { ...P, bf: 'b2' });
  const X = E.glPnlXRows(Y); assert.deepEqual(X[X.length - 1], ['صافي الربح', -800]);
  assert.ok(X.some(r => /^ {2}5901 /.test(r[0]) && r[1] === -500), 'سطر 5901 بـ−500 في Excel');
  const csv = E.glPnlCsv(Y, ['قائمة الدخل من الدفاتر']); assert.ok(/صافي الربح,-800(\.0+)?\s*$/.test(csv), csv.slice(-60));
  const html = E.glPnlHtml(org, Y, { periodType: 'شهرية', periodLabel: '2026-11', scopeLabel: 'الفرع الثاني' });
  assert.ok(html.includes('(800.00)'), 'المطبوع: السالب بين قوسين'); assert.ok(!html.includes('(300.00)</bdi>'), 'لا يظهر الرقم القديم −300 صافيًا');
});

/* قرار المالك 2026-12-04 (2): قائمة الدخل من الدفاتر تستثني قيد الإقفال السنوي لكل الفلاتر ومنها «كل الفروع» — كتبويب المحاسبة.
   الإقفال بتاريخ 2026-11-30 يُصفّر: 4101 (2,000) و4103 (50) و5101 (300) و5901 (500) ويرحّل 1,150 إلى 3201.
   قبل القرار: «كل الفروع» لشهر نوفمبر = 0 (القيد يمحو الإيراد والمصروف). بعده: 1,150 كما في التبويب. */
test('قيد الإقفال السنوي مستثنى من قائمة الدخل لكل الفلاتر: «كل الفروع» 1,150 (كان 0) = تبويب المحاسبة، وacctActivity بلا تغيير', () => {
  const org = org0({ jeMemo: { on: true, lineCc: true }, yearEnd: { enabled: true, closeDate: '2026-11-30' } });
  const A = E.buildAccounting(org, auditOps());
  const cl = A.entries.filter(e => e.closing); assert.equal(cl.length, 1, 'قيد إقفال واحد');
  assert.deepEqual(cl[0].lines.filter(l => l.code === '3201').map(l => [l.debit, l.credit]), [[0, 1150]], 'الربح المدوّر 1,150');
  for (const bf of ['', 'b1', 'b2', 'central']) assert.deepEqual(core(E.glPnlOf(A, { ...P, bf })), core(tabPl(A, bf)), 'التقارير = التبويب — ' + (bf || 'كل الفروع'));
  const all = E.glPnlOf(A, { ...P });
  assert.equal(all.netSales, 1950); assert.equal(all.net, 1150); assert.equal(all._any, true);
  assert.equal(E.glPnlOf(A, { ...P, bf: 'b2' }).net, -800); assert.equal(E.glPnlOf(A, { ...P, bf: 'b1' }).net, 1950); assert.equal(E.glPnlOf(A, { ...P, bf: 'central' }).net, 0);
  // الحساب السابق كان يُظهر صفرًا لكل الفروع في فترة تحوي تاريخ الإقفال
  assert.equal(oldGl(A, { ...P }).net, 0); assert.equal(oldGl(A, { ...P }).netSales, 0);
  // حركة الحسابات والميزان كما هما: يشملان قيد الإقفال ويتوازنان
  const T = E.acctActivity(A, { ...P }); assert.equal(T.balanced, true);
  const r = (c) => T.rows.find(x => x.code === c);
  assert.deepEqual([r('4101').debit, r('4101').credit, r('4101').close], [2000, 2000, 0]); assert.equal(r('3201').close, 1150);
  // فترة بلا تاريخ الإقفال: لا فرق عن السابق
  const Q = { from: '2026-11-01', to: '2026-11-29' }; assert.deepEqual(core(E.glPnlOf(A, { ...Q })), core(oldGl(A, { ...Q })));
});

/* قرار المالك 2026-12-04 (1): من لا يرى كل الفروع يرى في تنبيه فرق التوزيع مبالغ فروعه فقط.
   القيد المركزي: 500 إلى b2 · وقيد b1: 70 إلى b2 ⇒ b1 −70 · b2 +570 · المركز الرئيسي −500 */
test('تنبيه فرق التوزيع لمستخدم الفرع: مبالغ فرعه فقط — لا فرع آخر ولا المركز الرئيسي', () => {
  const ops = auditOps(); ops.journalManual.push(man('x1', 'b1', [{ code: '5901', debit: 70, credit: 0, branchId: 'b2' }, { code: '1201', debit: 0, credit: 70 }]));
  const S = E.glPnlOf(E.buildAccounting(org0({ jeMemo: { on: true, lineCc: true } }), ops), { ...P, bf: 'b1' }).shift;
  assert.deepEqual(S, { b2: { rev: 0, exp: 570 }, '': { rev: 0, exp: -500 }, b1: { rev: 0, exp: -70 } });
  assert.deepEqual(E.ccShiftFor(S, null), S, 'من يرى كل الفروع: التنبيه كاملًا');
  assert.deepEqual(E.ccShiftFor(S, ['b1']), { b1: { rev: 0, exp: -70 } });
  assert.deepEqual(E.ccShiftFor(S, ['b2']), { b2: { rev: 0, exp: 570 } });
  assert.deepEqual(E.ccShiftFor(S, []), {}, 'بلا فروع: لا شيء');
  assert.deepEqual(E.ccShiftFor(S, ['']), {}, 'المعرّف الفارغ لا يكشف المركز الرئيسي');
  assert.deepEqual(E.ccShiftFor(null, ['b1']), {});
});
