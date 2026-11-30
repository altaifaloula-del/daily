/**
 * v56.73 — المرحلة 3 الخطوة 1 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §3.2 §3.4 §4):
 *   ١) مكتبة السجلات العامة rec-core: اختبار تكافؤ حرفي مع الدوال القائمة clr، posr، fj، fd، mkc، lyt على بيانات مشتركة
 *      (ثابتة + مولّدة بمولّد عشوائي ثابت البذرة) — الدوال القائمة لا تتغير في هذا الإصدار.
 *   ٢) ربط حسابات الفروع الثابت seedBranchAccounts + org.acctMap (مطفأ افتراضيًا): البذر = رموز المحرك اليوم حرفيًا،
 *      والتفعيل بعد البذر لا يغيّر قيدًا ولا رصيدًا بالهللة، وإعادة الترتيب أو إزالة فرع من الوسط لا تنقل رصيد فرع،
 *      والفرع الجديد يأخذ رمزًا لم يُستعمل، والتصادم يُرفض.
 *   ٣) بطاقتا صيانة النظام (عرض فقط + للمدير) مربوطتان بالدوال النقية.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import * as RC from '../rec-core.js';

let E;
before(async () => { E = await buildEngine(); });

// ── مولّد ثابت البذرة (لا عشوائية بين التشغيلات) ──
const rng = (seed) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clone = (x) => JSON.parse(JSON.stringify(x));

// ── بيانات مشتركة ──
const cl = (id, o) => ({ id, branchId: 'b1', date: '2026-11-10', status: 'submitted', totalRevenue: 1000, cashSales: 600, cardSales: 400, expenses: [{ amount: 50, paymentMethod: 'cash', categoryId: 'c1' }], totalExpenses: 50, actualCashCount: 550, variance: 0, ...(o || {}) });
const po = (id, o) => ({ id, branchId: 'b1', date: '2026-11-10', no: 'F1-' + id, dev: 'd1', total: 23, vat: 3, status: 'paid', lines: [{ productId: 'p1', qty: 1, price: 23 }], ...(o || {}) });
const je = (id, o) => ({ id, date: '2026-11-05', memo: 'قيد ' + id, lines: [{ code: '5901', debit: 100, credit: 0 }, { code: '1101', debit: 0, credit: 100 }], ...(o || {}) });
const pi = (id, o) => ({ id, supplierId: 's1', invoiceNo: 'T-' + id, date: '2026-11-15', amount: 115, paidAmount: 0, ...(o || {}) });
const si = (id, o) => ({ id, no: 'SI-' + id, customerId: 'c1', date: '2026-11-16', total: 230, ...(o || {}) });
const cv = (id, o) => ({ id, no: 'CV-' + id, date: '2026-11-17', amount: 75, kind: 'pay', ...(o || {}) });
const mc = (id, o) => ({ id, phone: '0500000' + id.slice(-3).padStart(3, '0'), status: 'in', ch: 'sms', src: 'pos', branchId: 'b1', ...(o || {}) });
const lt = (id, o) => ({ id, phone: '0511111' + String(id).slice(-3).padStart(3, '0'), pts: 10, ord: 'o' + id, br: 'b1', ...(o || {}) });

// ═══ ١) تكافؤ rec-core مع الدوال القائمة ═══
test('rec-core: الأوصاف تغطي كل نوع قائم، والمكتبة نقية بلا اعتماد على App.jsx', () => {
  assert.deepEqual(Object.keys(E.REC_SPECS).sort(), ['closing', 'cv', 'je', 'lyt', 'mkc', 'pi', 'pos', 'si']);
  const src = fs.readFileSync(new URL('../rec-core.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /^\s*import /m, 'rec-core بلا استيراد');
  for (const f of ['recRecord', 'recDiff', 'recPlan', 'recCompare', 'recDiffers']) assert.equal(typeof RC[f], 'function', f);
  for (const f of ['recRecord', 'recDiff', 'recPlan', 'recCompare', 'recDiffers']) assert.equal(typeof E[f], 'function', 'يُعاد تصديرها من App.jsx للمحرك: ' + f);
});

test('تكافؤ الإغلاقات: recRecord/recDiff/recCompare == clrRecord/clrDiff/clrCompare', () => {
  const S = E.REC_SPECS.closing;
  const before = [cl('c1'), cl('c2', { status: 'approved', sigAudit: 'sg1' }), cl('c3'), cl('bad id'), cl('c9', { branchId: '' })];
  const after = [cl('c1'), cl('c2', { status: 'approved', sigAudit: 'sg1', gmApprovalStatus: 'approved', sigGm: 'sg2' }), cl('c4', { status: 'rejected', sigReject: 'sr' }),
    cl('bad id', { variance: 5 }), cl('c9', { branchId: '', variance: 3 }), cl('c5', { note: 'x'.repeat(5000) })];
  assert.deepEqual(E.recLegacyDiff('closing', E.recDiff(S, before, after)), E.clrDiff(before, after));
  for (const [x, p] of [[after[1], before[1]], [after[2], null], [cl('c6', { status: 'approved', sigAudit: 'a' }), cl('c6')], [cl('c7', { status: 'weird' }), null], [after[5], null]])
    assert.deepEqual(E.recRecord(S, x, p), E.clrRecord(x, p));
  const recs = [{ id: 'c1', ...E.clrRecord(cl('c1')) }, { id: 'c2', ...E.clrRecord(cl('c2', { variance: 9 })) }, { id: 'c4', ...E.clrRecord(after[2]), gm: 'pending' }, { id: 'zz', ...E.clrRecord(cl('zz')) }];
  for (const L of [after, before, [], after.slice(0, 2)]) for (const R of [recs, [], recs.slice(0, 1)]) assert.deepEqual(E.recCompare(S, L, R), E.clrCompare(L, R));
});

test('تكافؤ فواتير نقطة البيع: posrRecord/posrDiff/posrCompare (والزائد لا يُفشل المطابقة)', () => {
  const S = E.REC_SPECS.pos;
  const before = [po('o1'), po('o2'), po('o3', { status: 'void', voidBy: 'm', voidReason: 'خطأ' })];
  const after = [po('o1'), po('o2', { status: 'void', voidBy: 'm', voidAt: '2026-11-10T10:00', voidReason: 'إرجاع', voidNote: 'ن' }), po('o3', { status: 'void', voidBy: 'm', voidReason: 'خطأ', total: 1 }),
    po('o4'), po('o5', { status: 'void', voidReason: 'x'.repeat(5000) }), po('o4', { total: 99 }), null, po('bad id'), po('o6', { branchId: '' }), po('o7', { kind: 'return', _tmp: 1, pending: true })];
  assert.deepEqual(E.recLegacyDiff('pos', E.recDiff(S, before, after)), E.posrDiff(before, after));
  for (const o of after.filter(Boolean)) assert.deepEqual(E.recRecord(S, o), E.posrRecord(o, o.status === 'void'));
  const recs = [{ id: 'o1', ...E.posrRecord(po('o1'), false) }, { id: 'o2', ...E.posrRecord(po('o2'), false) }, { id: 'o4', ...E.posrRecord(po('o4', { total: 5 }), false) }, { id: 'arch', ...E.posrRecord(po('arch'), false) }];
  const live = after.filter(Boolean);
  for (const R of [recs, [], recs.slice(0, 1)]) { const g = E.recCompare(S, live, R); assert.deepEqual(g, E.posrCompare(live, R)); }
  assert.equal(E.recCompare(S, [po('o1')], [{ id: 'o1', ...E.posrRecord(po('o1'), false) }, { id: 'arch', ...E.posrRecord(po('arch'), false) }]).ok, true, 'الزائد (أرشفة) لا يُفشل');
});

test('تكافؤ القيود اليدوية: fjRecord/fjDiff/fjCompare', () => {
  const S = E.REC_SPECS.je;
  const before = [je('j1', { status: 'pending' }), je('j2', { status: 'pending' }), je('j3'), je('j4'), je('bad id')];
  const after = [je('j1', { status: 'posted', approvedBy: 'x' }), je('j2', { status: 'pending', memo: 'معدّل' }), je('j3'), je('j5', { reverses: 'j3' }), je('j6', { date: '2026/11/05' }), je('bad id', { memo: 'm' }), je('j7', { status: 'rejected', _ui: 1 })];
  assert.deepEqual(E.recLegacyDiff('je', E.recDiff(S, before, after)), E.fjDiff(before, after));
  for (const x of [after[0], after[3], after[6], je('j8', { status: '??' })]) assert.deepEqual(E.recRecord(S, x), E.fjRecord(x));
  const recs = [{ id: 'j1', ...E.fjRecord(je('j1', { status: 'pending' })) }, { id: 'j3', ...E.fjRecord(je('j3')) }, { id: 'j5', ...E.fjRecord(je('j5', { date: '2026-11-06', reverses: 'j3' })) }, { id: 'jx', ...E.fjRecord(je('jx')) }];
  const lists = [after, before, [...after, je('j9', { date: undefined })], []];
  for (const L of lists) for (const R of [recs, [], recs.slice(1)]) assert.deepEqual(E.recCompare(S, L, R), E.fjCompare(L, R));
});

test('تكافؤ الفواتير والسندات (pi/si/cv): fdRecord/fdDiff/fdCompare مع الأرقام المرجعية والسند غير المرحَّل', () => {
  const sets = {
    pi: { mk: pi, before: [pi('a'), pi('b'), pi('c'), pi('d')], after: [pi('a', { paidAmount: 50, payments: [{ amount: 50, date: '2026-11-20' }] }), pi('b', { amount: 999 }), pi('c', { jeNo: 'JV-1', importNo: 'IM-2' }), pi('e'), pi('f', { date: '' }), pi('bad id'), pi('g', { _x: 1 })] },
    si: { mk: si, before: [si('a'), si('b')], after: [si('a', { receipts: [{ amount: 30 }] }), si('b', { total: 1 }), si('c', { createdAt: '2026-11-18T10:00:00' })] },
    cv: { mk: cv, before: [cv('a'), cv('b', { status: 'pending' }), cv('c')], after: [cv('a', { memo: 'x' }), cv('b', { status: 'posted' }), cv('d', { status: 'rejected' }), cv('e')] },
  };
  for (const [k, T] of Object.entries(sets)) {
    const S = E.REC_SPECS[k];
    assert.deepEqual(E.recLegacyDiff(k, E.recDiff(S, T.before, T.after)), E.fdDiff(k, T.before, T.after), k + ' diff');
    for (const x of [...T.before, ...T.after]) assert.deepEqual(E.recRecord(S, x), E.fdRecord(k, x), k + ' record ' + x.id);
    const rec = (x, o) => ({ id: k + '_' + x.id, ...E.fdRecord(k, x), ...(o || {}) });
    const recs = [rec(T.before[0]), rec(T.after[1] || T.before[1]), rec(T.mk('zz')), rec(T.mk('zz')), { id: 'pi_q', kind: 'pi', data: '{}', digest: '' }, { id: 'si_q', kind: 'si', data: '{}', digest: '' },
      rec(T.mk('dg'), { digest: 'bad' }), rec(T.mk('dt'), { date: '2020-01-01' })];
    if (k === 'pi') recs.push(rec(pi('c')));   // c: أُضيف jeNo/importNo بعد السجل ⇒ refOnly لا مختلف
    const lists = [T.after, T.before, [...T.after, T.mk('dg'), T.mk('dt')], []];
    for (const L of lists) for (const R of [recs, [], recs.slice(2)]) assert.deepEqual(E.recCompare(S, L, R), E.fdCompare(k, L, R), k + ' compare');
  }
  const c = E.recCompare(E.REC_SPECS.pi, [pi('c', { jeNo: 'JV-1' })], [{ id: 'pi_c', ...E.fdRecord('pi', pi('c')) }]);
  assert.equal(c.refOnly, 1); assert.equal(c.differ.length, 0);
});

test('تكافؤ النمو: mkcRecord/mkcDiff/mkcCompare و lytRecord/lytCompare (المعرّف المشفّر وتسامح النقاط)', () => {
  const M = E.REC_SPECS.mkc, L = E.REC_SPECS.lyt;
  const before = [mc('m001'), mc('m002')];
  const after = [mc('m001', { status: 'out' }), mc('m003', { note: 'ن', by: 'كاشير' }), mc('m004', { phone: '12' }), mc('bad id'), mc('m003'), mc('m005', { ch: 'fax', src: '' })];
  assert.deepEqual(E.recLegacyDiff('mkc', E.recDiff(M, before, after)), E.mkcDiff(before, after));
  for (const x of after) assert.deepEqual(E.recRecord(M, x), E.mkcRecord(x));
  const mrecs = [{ id: 'm001', ...E.mkcRecord(mc('m001')) }, { id: 'm003', ...E.mkcRecord(mc('m003')), branchId: undefined }, { id: 'm005', ...E.mkcRecord(mc('m005')), branchId: '' }, { id: 'old', ...E.mkcRecord(mc('old')) }];
  for (const Ls of [after, before, []]) for (const R of [mrecs, []]) assert.deepEqual(E.recCompare(M, Ls, R), E.mkcCompare(Ls, R));
  const txs = [lt('t1'), lt('t2', { pts: 10.004 }), lt('weird/id#1'), lt('t4', { phone: 'x' }), lt('t5', { pts: 3.333, name: 'ع', byName: 'ك' }), lt('t6', { pts: 7 })];
  for (const t of txs) assert.deepEqual(E.recRecord(L, t), E.lytRecord(t));
  const lrecs = [{ id: 't1', ...E.lytRecord(lt('t1')) }, { id: 't2', ...E.lytRecord(lt('t2')) }, { id: E.lytDocId('weird/id#1'), ...E.lytRecord(lt('weird/id#1')) }, { id: 't6', ...E.lytRecord(lt('t6', { pts: 7.5 })) }, { id: 'tx', pts: 1 }];
  for (const Ts of [txs, []]) for (const R of [lrecs, []]) assert.deepEqual(E.recCompare(L, Ts, R), E.lytCompare(Ts, R));
});

test('تكافؤ مولّد (400 حالة لكل نوع، بذرة ثابتة): تعديل/إلغاء/حذف/إضافة/معرّف خاطئ/تكرار — المكتبة == الدالة القائمة', () => {
  const kinds = {
    closing: { mk: cl, mut: [(x) => ({ ...x, variance: 7 }), (x) => ({ ...x, status: 'approved', sigAudit: 's' }), (x) => ({ ...x, gmApprovalStatus: 'approved', sigGm: 'g' }), (x) => ({ ...x, branchId: '' })],
      diff: (b, a) => E.clrDiff(b, a), cmp: (l, r) => E.clrCompare(l, r), rec: (x) => E.clrRecord(x) },
    pos: { mk: po, mut: [(x) => ({ ...x, status: 'void', voidBy: 'm' }), (x) => ({ ...x, total: 5 }), (x) => ({ ...x, _ui: 1 }), (x) => ({ ...x, branchId: '' })],
      diff: (b, a) => E.posrDiff(b, a), cmp: (l, r) => E.posrCompare(l, r), rec: (x) => E.posrRecord(x, x.status === 'void') },
    je: { mk: je, mut: [(x) => ({ ...x, status: 'posted' }), (x) => ({ ...x, status: 'pending' }), (x) => ({ ...x, memo: 'm2' }), (x) => ({ ...x, date: 'bad' })],
      diff: (b, a) => E.fjDiff(b, a), cmp: (l, r) => E.fjCompare(l, r), rec: (x) => E.fjRecord(x) },
    pi: { mk: pi, mut: [(x) => ({ ...x, paidAmount: 10, payments: [{ amount: 10, date: '2026-11-20' }] }), (x) => ({ ...x, amount: 1 }), (x) => ({ ...x, jeNo: 'JV-9' }), (x) => ({ ...x, date: '' })],
      diff: (b, a) => E.fdDiff('pi', b, a), cmp: (l, r) => E.fdCompare('pi', l, r), rec: (x) => E.fdRecord('pi', x) },
    cv: { mk: cv, mut: [(x) => ({ ...x, status: 'pending' }), (x) => ({ ...x, status: 'posted' }), (x) => ({ ...x, amount: 2 }), (x) => ({ ...x, date: '' })],
      diff: (b, a) => E.fdDiff('cv', b, a), cmp: (l, r) => E.fdCompare('cv', l, r), rec: (x) => E.fdRecord('cv', x) },
    mkc: { mk: (id, o) => mc('m' + id.slice(1).padStart(3, '0'), o), mut: [(x) => ({ ...x, status: 'out' }), (x) => ({ ...x, phone: '1' }), (x) => ({ ...x, ch: 'email' }), (x) => ({ ...x, branchId: 'b2' })],
      diff: (b, a) => E.mkcDiff(b, a), cmp: (l, r) => E.mkcCompare(l, r), rec: (x) => E.mkcRecord(x) },
  };
  let n = 0;
  for (const [k, K] of Object.entries(kinds)) {
    const S = E.REC_SPECS[k], r = rng(7300 + k.length);
    for (let t = 0; t < 400; t++) {
      const base = Array.from({ length: 1 + Math.floor(r() * 6) }, (_, i) => K.mk('x' + i));
      const before = base.map(x => r() < 0.3 ? pick(r, K.mut)(x) : x);
      let after = clone(before).filter(() => r() > 0.15).map(x => r() < 0.4 ? pick(r, K.mut)(x) : x);
      if (r() < 0.4) after.push(K.mk('x' + (10 + Math.floor(r() * 3))));
      if (r() < 0.1) after.push(K.mk('bad id'));
      if (k === 'pos' && r() < 0.15 && after.length) after.push({ ...after[0], total: 77 });   // تكرار معرّف في القائمة
      assert.deepEqual(E.recLegacyDiff(k, E.recDiff(S, before, after)), K.diff(before, after), k + ' diff #' + t);
      const recs = clone(before).filter(() => r() > 0.2).map(x => ({ id: (k === 'pi' || k === 'cv' ? k + '_' : '') + x.id, ...K.rec(r() < 0.2 ? pick(r, K.mut)(x) : x) }));
      if (r() < 0.3) recs.push({ id: (k === 'pi' || k === 'cv' ? k + '_' : '') + 'ex' + t, ...K.rec(K.mk('ex' + t)) });
      assert.deepEqual(E.recCompare(S, after, recs), K.cmp(after, recs), k + ' compare #' + t);
      n++;
    }
  }
  assert.equal(n, 2400);
});

test('recPlan (السياسة العامة للأنواع الجديدة): المحتوى ثابت بعد الإنشاء، الإلغاء انتقال حالة، التقدم تحديث، والحذف يُبلَّغ', () => {
  const S = { ok: (x) => !!(x && x.id), data: (x) => JSON.stringify({ a: x.a }), state: (x) => x.status || 'posted', prog: (x) => JSON.stringify(x.paid || 0), delOk: () => true, lift: (x) => ({ status: x.status || 'posted' }) };
  const before = [{ id: '1', a: 1 }, { id: '2', a: 2 }, { id: '3', a: 3 }, { id: '4', a: 4 }, { id: '5', a: 5 }];
  const after = [{ id: '1', a: 9 }, { id: '2', a: 2, status: 'void' }, { id: '3', a: 3, paid: 5 }, { id: '5', a: 5 }, { id: '6', a: 6 }, { a: 7 }];
  const P = RC.recPlan(S, RC.recDiff(S, before, after));
  assert.deepEqual(P.create.map(x => x.id), ['6']); assert.deepEqual(P.void.map(x => x.id), ['2']); assert.deepEqual(P.upd.map(x => x.id), ['3']);
  assert.deepEqual(P.del.map(x => x.id), ['4'], 'الحذف من المصدر يُبلَّغ فقط ولا يحذف السجل');
  assert.deepEqual(P.skip.map(s => s.why), ['content', 'id/date']);
  assert.deepEqual(RC.recPlan({ ...S, mutable: true }, RC.recDiff(S, before, after)).upd.map(x => x.id), ['1', '3']);
  // إعادة المحاولة لا تكرر: الفرق بين قائمة ونفسها فارغ
  assert.deepEqual(RC.recDiff(S, after, clone(after)), { ops: [], del: [] });
});

// ═══ ٢) ربط حسابات الفروع ═══
const brs = (n) => Array.from({ length: n }, (_, i) => ({ id: 'b' + (i + 1), name: 'فرع ' + (i + 1), isActive: true }));
const mkOrg = (x) => ({ company: { name: 'اختبار' }, taxCfg: { enabled: true, rate: 15 }, expenseCats: [{ id: 'c1', n: 'مشتريات' }], ...x });
const bigOrg = () => mkOrg({ branches: [{ id: 'b1', name: 'الأول', isActive: true, bankName: 'بنك أ' }, { id: 'b2', name: 'الثاني', isActive: true }, { id: 'b3', name: 'الثالث', isActive: true, bankIban: 'SA00TEST' },
  { id: 'b4', name: 'الرابع', isActive: false, bankName: 'بنك ب' }, { id: 'b5', name: 'الخامس', isActive: true, bankAcc: '1201', bankName: 'بنك ج' }] });
const bigOps = () => {
  const c = (id, b, d, v, o) => ({ id, branchId: b, date: d, status: 'approved', totalRevenue: v, cashSales: v * .5, cardSales: v * .3, bankTransferSales: v * .2, expenses: [{ amount: 33.33, paymentMethod: 'cash', categoryId: 'c1', isTaxable: true }], totalExpenses: 33.33,
    actualCashCount: v * .5 - 33.33, variance: 0, transferredToMainTreasury: 100, ...(o || {}) });
  return { closings: [c('k1', 'b1', '2026-09-03', 1000), c('k2', 'b2', '2026-09-04', 777.77), c('k3', 'b3', '2026-10-05', 1234.56), c('k4', 'b4', '2026-10-06', 500), c('k5', 'b5', '2026-11-07', 999.99), c('k6', 'b1', '2026-11-08', 450.45)],
    transfers: [{ id: 't1', closingId: 'k1', date: '2026-09-04', branchId: 'b1', amount: 100, status: 'received' }, { id: 't3', closingId: 'k3', date: '2026-10-06', branchId: 'b3', amount: 100, status: 'pending' }],
    advances: [{ id: 'a1', employeeId: 'e1', branchId: 'b2', date: '2026-10-10', month: '2026-10', type: 'advance', amount: 200, paymentMethod: 'cash' }] };
};
const lines = (A) => A.entries.map(e => [e.id, e.date, e.branchId || '', e.lines.map(l => [l.code, Math.round((l.debit || 0) * 100), Math.round((l.credit || 0) * 100)])]);
const bal = (A) => Object.fromEntries(A.accounts.map(a => [a.code, Math.round(((a.debit || 0) - (a.credit || 0)) * 100)]).filter(x => x[1]));
const cashOf = (A, name) => (A.accounts.find(a => a.name === 'صندوق ' + name) || {}).code;
const balByName = (A) => Object.fromEntries(A.accounts.map(a => [a.name, Math.round(((a.debit || 0) - (a.credit || 0)) * 100)]));

test('seedBranchAccounts: الرموز التي يستعملها buildAccounting اليوم فقط (قرار المجلس: الربط الصريح وبلا بنك ⇒ null) — والمفتاح مطفأ افتراضيًا', () => {
  const org = bigOrg(), T = E.seedBranchAccounts(org);
  assert.deepEqual(T, { b1: { cash: '1111', bank: '1211', clr: '1911' }, b2: { cash: '1112', bank: null, clr: null }, b3: { cash: '1113', bank: '1213', clr: '1913' },
    b4: { cash: '1114', bank: '1214', clr: '1914' }, b5: { cash: '1115', bank: null, clr: '1915' } });
  const A = E.buildAccounting(org, bigOps()), codes = new Set(A.accounts.map(a => a.code));
  const branchCodes = new Set(A.accounts.filter(a => /^1[129]\d\d$/.test(a.code) && !['1101', '1201'].includes(a.code)).map(a => a.code));
  assert.deepEqual([...branchCodes].sort(), Object.values(T).flatMap(e => [e.cash, e.bank, e.clr]).filter(Boolean).sort(), 'كل رمز في البذر مستعمل اليوم وكل رمز فرع مستعمل في البذر');
  org.branches.forEach(b => assert.equal(cashOf(A, b.name), T[b.id].cash, 'صندوق ' + b.name));
  assert.ok(!codes.has('1215') && !codes.has('1212') && !codes.has('1912'));
  assert.equal(E.bankOfBranch(org, 'b5'), '1201');
  assert.equal(E.acctMapOn(org), false); assert.equal(E.acctMapOn({ acctMap: {} }), false); assert.equal(E.acctMapOn({ acctMap: { on: true } }), true);
  assert.deepEqual(E.branchAcctErrors(org, T), [], 'البذر صالح للحفظ');
});

test('التفعيل بعد البذر على بيانات متعددة الفروع ⇒ القيود والأرصدة متطابقة بالهللة، ومطفأ = السلوك القائم حرفيًا', () => {
  const org = bigOrg(), ops = bigOps();
  const A0 = E.buildAccounting(org, ops);
  for (const off of [{ ...org, acctMap: { on: false } }, { ...org, acctMap: { on: false }, branchAccounts: { b1: { cash: '1199', bank: '1299', clr: '1999' } } }])
    assert.deepEqual(E.buildAccounting(off, ops), A0, 'المطفأ لا يغيّر شيئًا ولو وُجد جدول');
  const on = { ...org, branchAccounts: E.seedBranchAccounts(org), acctMap: { on: true } };
  const A1 = E.buildAccounting(on, ops);
  assert.deepEqual(lines(A1), lines(A0)); assert.deepEqual(bal(A1), bal(A0));
  assert.deepEqual(A1.accounts.map(a => [a.code, a.name]), A0.accounts.map(a => [a.code, a.name]));
  { const Ah = E.buildAccounting({ ...org, acctMap: { on: true } }, ops);   // مفعّل بلا جدول (كتابة مباشرة) ⇒ رموز تعليق لكل فرع لا رموز موضع
    assert.deepEqual(bal(Ah)['11~b1'], bal(A0)['1111']); assert.equal(Ah.balanced, true); assert.equal(Ah.accounts.some(a => a.code === '1111'), false); }
  assert.deepEqual(E.branchBanks(on), E.branchBanks(org)); org.branches.forEach(b => assert.equal(E.bankOfBranch(on, b.id), E.bankOfBranch(org, b.id)));
  const lt = { ...org, periodLocks: { lockedThrough: '2026-10' } };
  assert.equal(E.lockedLedgerChanged(lt, ops, { ...lt, branchAccounts: E.seedBranchAccounts(org), acctMap: { on: true } }, ops), false, 'lockedLedgerChanged: لا تغيير');
});

test('إعادة ترتيب الفروع أو إزالة فرع من الوسط مع التفعيل ⇒ رصيد كل فرع ورمزه لا يتغيران (ومطفأ: ينتقل — الخطر القائم)', () => {
  const org = bigOrg(), ops = bigOps(), T = E.seedBranchAccounts(org);
  const on = (o) => ({ ...o, branchAccounts: T, acctMap: { on: true } });
  const B0 = balByName(E.buildAccounting(on(org), ops)), A0 = E.buildAccounting(on(org), ops);
  const rev = { ...org, branches: [...org.branches].reverse() };
  const Ar = E.buildAccounting(on(rev), ops);
  assert.deepEqual(balByName(Ar), B0); assert.deepEqual(bal(Ar), bal(A0));
  org.branches.forEach(b => assert.equal(cashOf(Ar, b.name), T[b.id].cash, 'رمز ' + b.name + ' ثابت'));
  const Aoff = E.buildAccounting(rev, ops);
  assert.notEqual(cashOf(Aoff, 'الأول'), '1111', 'مطفأ: الترتيب ينقل الرمز (سبب الميزة)');
  // إزالة الفرع الثاني (محاكاة استعادة/استيراد) — عملياته تُزال أيضًا
  const mid = { ...org, branches: org.branches.filter(b => b.id !== 'b2') }, ops2 = { ...ops, closings: ops.closings.filter(c => c.branchId !== 'b2'), advances: [] };
  const Am = E.buildAccounting(on(mid), ops2), Bm = balByName(Am);
  mid.branches.forEach(b => { assert.equal(cashOf(Am, b.name), T[b.id].cash); assert.equal(Bm['صندوق ' + b.name], B0['صندوق ' + b.name], 'رصيد ' + b.name); });
  assert.notEqual(cashOf(E.buildAccounting(mid, ops2), 'الثالث'), T.b3.cash, 'مطفأ: الفرع الثالث يأخذ رمز الثاني');
});

test('فرع جديد بعد فرع معطّل أو محذوف ⇒ أول رمز لم يُستعمل أبدًا (لا يُعاد رمز قديم)، ولا حذف ولا تعديل لرمز محفوظ', () => {
  const org = mkOrg({ branches: brs(3) }), T = E.seedBranchAccounts(org);
  assert.deepEqual(T.b3, { cash: '1113', bank: null, clr: null });
  const saved = { ...org, branches: [org.branches[0], { ...org.branches[1], isActive: false }], branchAccounts: T };   // الثالث أُزيل من القائمة ورمزه في الجدول
  const withNew = { ...saved, branches: [...saved.branches, { id: 'bN', name: 'جديد', isActive: true }] };
  const F = E.branchAcctFill(withNew);
  assert.deepEqual(F.bN, { cash: '1114', bank: null, clr: null }, 'ليس 1113 (رمز الفرع الثالث المحفوظ)');
  assert.deepEqual(E.branchAcctUnsaved(withNew), ['bN']);
  assert.deepEqual(E.branchAcctErrors(withNew, F), []);
  assert.ok(E.branchAcctErrors(withNew, withNew.branchAccounts).some(e => /«جديد» بلا ربط/.test(e)), 'التفعيل يُرفض ما لم يُحفظ صف لكل فرع');
  assert.equal(E.branchAcctSync(withNew), withNew, 'مطفأ ⇒ لا مزامنة');
  const S = E.branchAcctSync({ ...withNew, acctMap: { on: true } });   // مفعّل: الحفظ نفسه يكتب الصف
  assert.deepEqual(S.branchAccounts.bN, { cash: '1114', bank: null, clr: null }); assert.deepEqual(S.branchAccounts.b3, T.b3, 'المحفوظ لا يُمس');
  assert.equal(cashOf(E.buildAccounting(S, {}), 'جديد'), '1114');
  assert.equal(E.branchAcctSync(S), S, 'لا تغيير ⇒ المنشأة نفسها');
  assert.equal(E.branchAcctNext('cash', new Set(['1111', '1112', '1114'])), '1113');
  // مخصص يشغل الرمز التالي ⇒ يتخطاه
  assert.equal(E.branchAcctFill({ ...withNew, customAccounts: [{ code: '1114', name: 'صندوق مستورد', kind: 'asset' }] }).bN.cash, '1115');
  const del = { ...F }; delete del.b3;
  assert.ok(E.branchAcctErrors(withNew, del).some(e => /لا يُحذف/.test(e)), 'لا حذف');
  assert.ok(E.branchAcctErrors(withNew, { ...F, b1: { ...F.b1, cash: '1150' } }).some(e => /لا يُعدَّل رمز محفوظ/.test(e)), 'لا تعديل');
});

test('مراجعة المجلس: حساب مخصّص 1212 مربوط صراحةً كبنك الفرع الثاني، و1213 مخصّص والفرع الثالث بلا بنك ⇒ البذر صالح، والتفعيل لا يغيّر شيئًا', () => {
  const org = mkOrg({ branches: [{ id: 'b1', name: 'أ', isActive: true, bankName: 'بنك' }, { id: 'b2', name: 'ب', isActive: true, bankName: 'بنك', bankAcc: '1212' }, { id: 'b3', name: 'ج', isActive: true }],
    customAccounts: [{ code: '1212', name: 'بنك ب المستورد', kind: 'asset' }, { code: '1213', name: 'حساب مستورد', kind: 'asset' }] });
  const T = E.seedBranchAccounts(org);
  assert.deepEqual(T, { b1: { cash: '1111', bank: '1211', clr: '1911' }, b2: { cash: '1112', bank: null, clr: '1912' }, b3: { cash: '1113', bank: null, clr: null } });
  assert.deepEqual(E.branchAcctErrors(org, T), [], 'لا تصادم مع رمز غير مخصّص فعلًا');
  const ops = { closings: [{ id: 'k1', branchId: 'b2', date: '2026-05-01', status: 'approved', totalRevenue: 100, cashSales: 40, cardSales: 60, expenses: [], totalExpenses: 0, actualCashCount: 40, variance: 0 }] };
  const A0 = E.buildAccounting(org, ops), A1 = E.buildAccounting({ ...org, branchAccounts: T, acctMap: { on: true } }, ops);
  assert.deepEqual(lines(A1), lines(A0)); assert.deepEqual(bal(A1), bal(A0)); assert.equal(bal(A1)['1212'], 6000, 'بطاقات الفرع الثاني في بنكه المربوط صراحةً');
});

test('مراجعة المجلس: حذف فرع غير محفوظ قبل الحفظ لا ينقل رمزًا، والحساب المخصّص برمز مخصّص لفرع يُرفض، وبنك يُضاف لفرع والربط مفعّل ⇒ رمز جديد وأرصدة منفصلة', () => {
  const org = mkOrg({ branches: [{ id: 'b1', name: 'أ', isActive: true, bankName: 'بنك' }, { id: 'b2', name: 'ب', isActive: true }, { id: 'b3', name: 'ج', isActive: true }] });
  const on = { ...org, branchAccounts: E.seedBranchAccounts(org), acctMap: { on: true } };
  // فرع رابع أُنشئ والربط مفعّل ⇒ صفه كُتب في الحفظ نفسه؛ ثم حُذف الثاني ⇒ لا ينتقل أي رمز
  const c4 = E.branchAcctSync({ ...on, branches: [...on.branches, { id: 'b4', name: 'د', isActive: true }] });
  assert.equal(c4.branchAccounts.b4.cash, '1114');
  const del = { ...c4, branches: c4.branches.filter(b => b.id !== 'b2') }, Ad = E.buildAccounting(del, {});
  assert.deepEqual(['ج', 'د'].map(n => cashOf(Ad, n)), ['1113', '1114']);
  assert.deepEqual(E.branchAcctErrors(del, del.branchAccounts), [], 'المحذوف يحتفظ بصفه');
  // الحساب المخصّص: الرمز المخصّص لفرع محجوز (صندوق/بنك/وسيط)، وغير المخصّص حر
  const M = E.braAssignedCodes(on);
  assert.match(M.get('1211'), /البنك «أ»/); assert.match(M.get('1112'), /الصندوق «ب»/); assert.equal(M.has('1212'), false, 'لا بنك للثاني ⇒ 1212 حر');
  assert.equal(E.braAssignedCodes(org).size, 0, 'بلا جدول محفوظ ⇒ لا حجز');
  const acc = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(acc, /braAssignedCodes\(org\)\.get\(code\)/); assert.match(acc, /braAssignedCodes\(d\)\.get\(code\)[\s\S]{0,80}throw new Error\('الرمز ' \+ code \+ ' مخصّص لـ '/);
  // بنك يُضاف للفرع الثالث والربط مفعّل ⇒ أول رمز لم يُستعمل (1212 لا 1213) ووسيط جديد، وأرصدة البنكين منفصلة
  const bk = E.branchAcctSync({ ...on, branches: on.branches.map(b => b.id === 'b3' ? { ...b, bankName: 'بنك ج' } : b) });
  assert.deepEqual(bk.branchAccounts.b3, { cash: '1113', bank: '1212', clr: '1912' }); assert.deepEqual(bk.branchAccounts.b1, on.branchAccounts.b1);
  const cl = (id, b, v) => ({ id, branchId: b, date: '2026-05-02', status: 'approved', totalRevenue: v, cashSales: 0, cardSales: v, expenses: [], totalExpenses: 0, actualCashCount: 0, variance: 0 });
  const B = bal(E.buildAccounting(bk, { closings: [cl('k1', 'b1', 100), cl('k3', 'b3', 250)] }));
  assert.equal(B['1211'], 10000); assert.equal(B['1212'], 25000);
  const adm = fs.readFileSync(new URL('../mods/admin/Admin.jsx', import.meta.url), 'utf8');
  assert.match(adm, /if \(braWillAlloc\(put\(org\)\)\) \{ lr = await braLedgerLoad\(org\);/, 'حفظ الفرع: تحميل الدفتر قبل الحفظ'); assert.match(adm, /commitOrg\(d => \{ const r = braSyncWith\(put\(d\), ops, lr\); if \(r\.err\) throw/, 'حفظ الفرع: المزامنة في الحفظ نفسه');
  assert.match(fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), /next = mutator\([^\n]*\n(?:[^\n]*\n){2}\s*if \(braWillAlloc\(next\)\) \{ const r = braSyncWith\(next, opsNow\.current, await braLedgerLoad\(next\)\); if \(r\.err\) \{ say\('لم يُحفظ: ' \+ r\.err, 'no'\); return false; \} next = r\.org; \}/, 'commitOrg يزامن كل حفظ (ومنه إضافة فرع من وحدة تقييم العملاء) بعد تحميل الدفتر');
});

test('التصادم يُرفض برسالة عربية: مكرر داخل الجدول، حساب مخصّص، حساب ثابت، وعائلة خاطئة', () => {
  const org = mkOrg({ branches: brs(2), customAccounts: [{ code: '1112', name: 'حساب مستورد', kind: 'asset' }], deliveryApps: [{ id: 'j', n: 'تطبيق' }] });
  const T = E.seedBranchAccounts(org);
  assert.ok(E.branchAcctErrors(org, T, {}).some(e => /1112 .*يصطدم بحساب مخصّص/.test(e)), 'صندوق الفرع الثاني اليوم يصطدم بالمخصص');
  const dup = { b1: { cash: '1111', bank: '1211', clr: '1911' }, b2: { cash: '1111', bank: '1212', clr: '1912' } };
  assert.ok(E.branchAcctErrors({ ...org, customAccounts: [] }, dup, {}).some(e => /1111 مكرر/.test(e)));
  assert.ok(E.braFixedCodes(org).has('1101') && E.braFixedCodes(org).has('1301'));
  const fx = { b1: { cash: '1101', bank: '1201', clr: '1911' }, b2: { cash: '1112', bank: '1212', clr: '1912' } };
  const ers = E.branchAcctErrors({ ...org, customAccounts: [] }, fx, {});
  assert.ok(ers.some(e => /1101 .*حساب ثابت/.test(e)) && ers.some(e => /1201 .*حساب ثابت/.test(e)));
  assert.ok(E.branchAcctErrors({ ...org, customAccounts: [] }, { ...T, b1: { ...T.b1, clr: '1211x' } }, {}).some(e => /يجب أن يكون أرقامًا تبدأ بـ 19/.test(e)));
  assert.ok(E.branchAcctErrors({ ...org, customAccounts: [] }, { b1: T.b1 }, {}).some(e => /بلا ربط/.test(e)), 'كل فرع قائم له ربط');
});

test('branchAcctRows: جدول المراجعة (الاسم ← الصندوق/البنك/الوسيط) مع الربط الصريح وحالة الحفظ', () => {
  const org = bigOrg(), R = E.branchAcctRows(org);
  assert.deepEqual(R.map(r => [r.name, r.cash, r.bank, r.clr, r.bankLink, r.hasBank, r.saved, r.samePos]), [
    ['الأول', '1111', '1211', '1911', '', true, false, true], ['الثاني', '1112', '', '', '', false, false, true], ['الثالث', '1113', '1213', '1913', '', true, false, true],
    ['الرابع', '1114', '1214', '1914', '', true, false, true], ['الخامس', '1115', '', '1915', '1201', true, false, true]]);
  const sv = { ...org, branchAccounts: E.seedBranchAccounts(org) };
  assert.equal(E.branchAcctRows(sv).every(r => r.saved), true);
  const nb = { ...sv, branches: sv.branches.map(b => b.id === 'b2' ? { ...b, bankName: 'بنك' } : b) };
  assert.deepEqual(E.branchAcctUnsaved(nb), ['b2'], 'بنك أُضيف بعد الحفظ ⇒ الصف ناقص');
  assert.deepEqual(E.branchAcctFill(nb).b2, { cash: '1112', bank: '1212', clr: '1912' }, 'مطفأ: يُقترح رمز الموضع الذي يستعمله المحرك اليوم إن كان حرًّا');
});

// ═══ ٣) بطاقة سجلات العمليات (عرض فقط) ═══
test('opsRecInventory: كل مجموعات الملفات مرة واحدة بعددها وطبقتها، والمنسوخ ومفتاح قراءته من المفاتيح القائمة', () => {
  const ops = { closings: [{ id: 'a' }, { id: 'b' }], posOrders: [{ id: 'p' }], invoices: [{ id: 'i' }], whMoves: [{ id: 'w' }, { id: 'w2' }, { id: 'w3' }] };
  const I0 = E.opsRecInventory({}, ops);
  assert.equal(I0.rows.length, new Set([...E.CORE_COLS, ...E.BR_COLS]).size);
  const row = (I, c) => I.rows.find(r => r.col === c);
  assert.deepEqual([row(I0, 'closings').n, row(I0, 'closings').tier, row(I0, 'closings').where], [2, 'A0', 'br']);
  assert.deepEqual(row(I0, 'closings').mirror, { to: 'closings', on: true, read: 'off', flag: 'closingRecords' }, 'الإغلاقات منسوخة افتراضيًا منذ v46.9');
  assert.deepEqual(row(I0, 'posOrders').mirror, { to: 'pos_orders', on: false, read: 'off', flag: 'posRecords' });   // v56.75: مفتاح القراءة (POS 2b) مبني — مطفأ افتراضيًا
  assert.deepEqual([row(I0, 'whMoves').n, row(I0, 'whMoves').tier, row(I0, 'whMoves').mirror], [3, 'A1', { to: 'ops_rec', on: false, read: 'off', flag: 'opsRecords.inv' }]);   // v56.76: سجلات المخزون (نسخ موازٍ) — مطفأ افتراضيًا؛ v56.77: مفتاح القراءة (الفترة المفتوحة) مبني — مطفأ
  assert.deepEqual(row(I0, 'transfers').mirror, { to: 'ops_rec', on: false, read: 'none', flag: 'opsRecords.trs' }, 'v56.78: الخزينة نسخ موازٍ فقط — مطفأ افتراضيًا');
  assert.equal(row(I0, 'attendanceEvents').tier, 'B'); assert.equal(row(I0, 'rfqs').tier, 'C'); assert.equal(row(I0, 'invoices').where, 'core');
  assert.deepEqual(I0.tot, { cols: I0.rows.length, n: 7, mirrored: 27, mirrorOn: 1, readOn: 0 });   // v56.76: + 6 أنواع مخزون (ops_rec) — v56.78: + 9 أنواع خزينة ورواتب — v56.83: + 4 أنواع موارد بشرية
  const I1 = E.opsRecInventory({ closingRecords: { on: true, read: true }, posRecords: { on: true }, finRecords: { on: true }, growthRecords: { on: true } }, ops);
  assert.equal(row(I1, 'closings').mirror.read, 'on'); assert.equal(row(I1, 'invoices').mirror.on, true); assert.equal(row(I1, 'journalManual').mirror.to, 'fin_journal');
  assert.equal(I1.tot.readOn, 1);
});

test('صيانة النظام: البطاقتان موجودتان — الأولى عرض فقط، والثانية للمدير بتأكيد وتدقيق وحارس الشهر المقفل، والمفتاح مطفأ افتراضيًا', () => {
  const src = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  const a = src.slice(src.indexOf('function OpsRecordsCard'), src.indexOf('/* v56.73 — المرحلة 3 (§4)'));
  assert.match(a, /سجلات العمليات — المرحلة 3/); assert.doesNotMatch(a, /commitOrg|commit\(|cloud\.|setDoc|onClick=\{[^}]*save/, 'عرض فقط: لا كتابة');
  const b = src.slice(src.indexOf('function BranchAcctCard'));
  assert.match(b, /ربط حسابات الفروع/);
  assert.match(b, /lockedLedgerChanged\(/); assert.match(b, /window\.confirm/); assert.match(b, /targetType: 'system_settings'/);
  assert.match(b, /isAdm && /, 'الأزرار للمدير فقط');
  assert.match(src, /<OpsRecordsCard /); assert.match(src, /<BranchAcctCard /);
});

test('قرار المجلس: «لم يُستعمل أبدًا» يشمل رموز قيود التاريخ كله — بنك قديم 1213 له قيود ثم أُزيل قبل البذر ⇒ لا يُعاد تخصيصه أبدًا', () => {
  const org = mkOrg({ branches: [{ id: 'b1', name: 'أ', isActive: true, bankName: 'بنك' }, { id: 'b2', name: 'ب', isActive: true, bankName: 'بنك' }, { id: 'b3', name: 'ج', isActive: true }] });   // ج: كان له بنك (1213) وأُزيل
  const T = E.seedBranchAccounts(org);
  assert.deepEqual(T.b3, { cash: '1113', bank: null, clr: null }, 'البذر لا يعرف 1213 (لا يستعمله المحرك اليوم)');
  const on = { ...org, branchAccounts: T, acctMap: { on: true } };
  const withBank = (o) => ({ ...o, branches: [...o.branches, { id: 'b4', name: 'د', isActive: true, bankName: 'بنك د' }] });
  assert.equal(E.branchAcctSync(withBank(on)).branchAccounts.b4.bank, '1213', 'بلا تاريخ: 1213 أول رمز حر (الخطر)');
  // ١) سطور الدفتر المخزّن fin_ledger تحمل 1213 (قيود الفرع الثالث قبل إزالة بنكه)
  const fl = [{ id: 'JV-1', date: '2026-02-01', lines: JSON.stringify([['1213', 25000, 0, 'b3'], ['4101', 0, 25000, 'b3']]) }];
  const H1 = E.braHistCodes(on, {}, fl);
  assert.ok(H1.has('1213') && H1.has('4101'));
  const s1 = E.branchAcctSync(withBank(on), () => E.braHistCodes(withBank(on), {}, fl));
  assert.deepEqual(s1.branchAccounts.b4, { cash: '1114', bank: '1214', clr: '1913' }, 'لا يُعاد 1213 (و1913 لا قيود عليه فهو حر)');
  assert.equal(E.branchAcctFill({ ...withBank(on), acctMap: { on: false } }, H1).b4.bank, '1214', 'والاقتراح في البطاقة كذلك');
  // ٢) قيود المحرك نفسها (التاريخ كله لا الفترة): قيد يدوي قديم على 1213
  const ops = { journalManual: [{ id: 'j1', date: '2024-01-15', status: 'posted', memo: 'تحويل قديم', lines: [{ code: '1213', debit: 50, credit: 0 }, { code: '1101', debit: 0, credit: 50 }] }] };
  const H2 = E.braHistCodes(on, ops, null);
  assert.ok(H2.has('1213'), 'رمز ورد في قيد قديم من المحرك');
  assert.equal(E.branchAcctSync(withBank(on), H2).branchAccounts.b4.bank, '1214');
  // الصندوق كذلك: رمز صندوق قديم في الدفتر لا يُعطى لفرع جديد
  const fl2 = [{ lines: JSON.stringify([['1114', 100, 0, 'bX'], ['1101', 0, 100, '']]) }];
  assert.equal(E.branchAcctSync(withBank(on), E.braHistCodes(on, {}, fl2)).branchAccounts.b4.cash, '1115');
  // والمطفأ: رمز الموضع لفرعه نفسه يبقى مقترحًا وإن ورد في قيوده (المحرك يقيّد عليه اليوم) — لا تغيير عند التفعيل
  const off = { ...org, branchAccounts: T, branches: org.branches.map(b => b.id === 'b3' ? { ...b, bankName: 'بنك' } : b) };
  assert.equal(E.branchAcctFill(off, new Set(['1213'])).b3.bank, '1213');
});

test('قرار المجلس (ضمان كامل): الدفتر المخزّن مفعّل ⇒ لا تخصيص ولا حفظ دون تحميل fin_ledger؛ خطأ التحميل ⇒ رفض؛ النجاح ⇒ رموزه مستبعدة؛ والدفتر مطفأ ⇒ رموز المحرك تكفي', () => {
  const org = mkOrg({ branches: [{ id: 'b1', name: 'أ', isActive: true, bankName: 'بنك' }, { id: 'b2', name: 'ب', isActive: true, bankName: 'بنك' }, { id: 'b3', name: 'ج', isActive: true }] });
  const on = { ...org, branchAccounts: E.seedBranchAccounts(org), acctMap: { on: true } };
  const nb = (o) => ({ ...o, branches: [...o.branches, { id: 'b4', name: 'د', isActive: true, bankName: 'بنك د' }] });
  const led = (o) => ({ ...o, ledger: { on: true } });
  assert.equal(E.braWillAlloc(nb(on)), true); assert.equal(E.braWillAlloc(on), false, 'لا شيء يُخصَّص ⇒ لا تحميل');
  // الدفتر مفعّل + خطأ تحميل (أو خارج Firestore = null) ⇒ رفض برسالة عربية
  for (const bad of [{ err: 'unavailable' }, null, undefined]) {
    const r = E.braSyncWith(led(nb(on)), {}, bad);
    assert.equal(r.err, 'تعذّر التحقق من رموز الدفتر المخزّن — أعد المحاولة'); assert.equal(r.org, undefined, 'لا تخصيص بدونه');
    assert.deepEqual(E.braLedgerGate(led(on), bad), { ok: false, msg: E.BRA_FL_MSG });
  }
  // الدفتر مفعّل + تحميل ناجح ⇒ رموز الدفتر مستبعدة (1213 و1913 قيود قديمة)
  const fl = [{ id: 'JV-1', date: '2026-02-01', lines: JSON.stringify([['1213', 100, 0, 'b3'], ['1913', 0, 100, 'b3']]) }];
  const ok = E.braSyncWith(led(nb(on)), {}, fl);
  assert.deepEqual(ok.org.branchAccounts.b4, { cash: '1114', bank: '1214', clr: '1914' });
  assert.deepEqual(E.braLedgerGate(led(on), fl), { ok: true, recs: fl });
  // الدفتر مطفأ ⇒ لا تحميل مطلوب، ورموز المحرك وحدها تكفي (هنا 1213 حر)
  assert.deepEqual(E.braLedgerGate(on, null), { ok: true, recs: null });
  assert.deepEqual(E.braSyncWith(nb(on), {}, null).org.branchAccounts.b4, { cash: '1114', bank: '1213', clr: '1913' });
  // لا شيء يُخصَّص ⇒ المنشأة كما هي ولو تعذّر التحميل
  const same = led(on); assert.equal(E.braSyncWith(same, {}, { err: 'x' }).org, same);
  // بطاقة صيانة النظام: الحفظ يحمّل الدفتر أولًا ويرفض عند الخطأ
  const sm = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(sm, /const g = braLedgerGate\(org, await braLedgerLoad\(org\)\);\s*if \(!g\.ok\) return say\('لم يُحفظ: ' \+ g\.msg, 'no'\);/);
});

test('قرار المجلس (N5): الربط مفعّل، حُذف الفرع B، وأُضيف D بلا صف في الموضع 3 ⇒ لا اندماج: D على رمز تعليق، ورصيد C على رمزه، وتحذير', () => {
  const org = mkOrg({ branches: [{ id: 'A', name: 'أ', isActive: true }, { id: 'B', name: 'ب', isActive: true }, { id: 'C', name: 'ج', isActive: true }] });
  const T = E.seedBranchAccounts(org);   // A 1111، B 1112، C 1113
  const n5 = { ...org, branchAccounts: T, acctMap: { on: true }, branches: [org.branches[0], org.branches[2], { id: 'D', name: 'د', isActive: true }] };   // جهاز أقدم: حذف B وأضاف D بلا صف — D في الموضع 3 ⇒ رمز موضعه 1113 = رمز C
  const cl = (id, b, v) => ({ id, branchId: b, date: '2026-06-01', status: 'approved', totalRevenue: v, cashSales: v, cardSales: 0, expenses: [], totalExpenses: 0, actualCashCount: v, variance: 0 });
  const A = E.buildAccounting(n5, { closings: [cl('k1', 'C', 300), cl('k2', 'D', 70)] }), B = bal(A);
  assert.equal(cashOf(A, 'ج'), '1113'); assert.equal(B['1113'], 30000, 'رصيد C وحده');
  assert.equal(B['11~D'], 7000, 'D على رمز تعليق'); assert.match(A.accounts.find(a => a.code === '11~D').name, /معلّق — الصندوق فرع د بلا ربط محفوظ/);
  assert.equal(A.accounts.filter(a => a.code === '1113').length, 1, 'لا حسابان بالرمز نفسه'); assert.equal(A.balanced, true);
  assert.deepEqual(E.branchAcctHolding(n5), [{ id: 'D', name: 'د', fams: ['cash'] }]);
  assert.deepEqual(E.branchAcctHolding({ ...n5, acctMap: { on: false } }), [], 'مطفأ ⇒ لا تعليق');
  // بنك D كذلك: لا يأخذ بنك فرع محفوظ
  const n5b = { ...n5, branches: n5.branches.map(b => b.id === 'D' ? { ...b, bankName: 'بنك' } : b) };
  assert.equal(E.bankOfBranch(n5b, 'D'), '12~D'); assert.deepEqual(E.branchAcctHolding(n5b)[0].fams, ['cash', 'bank', 'clr']);
  // التحذير: فحوص سلامة البيانات + البطاقة
  const chk = E.integrityChecks(n5, {}).find(c => c.id === 'braHold');
  assert.equal(chk.st, 'bad'); assert.match(chk.detail, /1 فرع بلا رمز محفوظ/); assert.deepEqual(chk.items, ['د (الصندوق)']); assert.match(chk.fix, /حفظ الجدول/);
  assert.equal(E.integrityChecks({ ...n5, branchAccounts: E.branchAcctFill(n5) }, {}).find(c => c.id === 'braHold').st, 'ok', 'بعد حفظ الجدول');
  assert.equal(E.branchAcctFill(n5).D.cash, '1114', 'الحفظ يعطي D أول رمز لم يُستعمل');
  assert.match(fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8'), /data-bra-hold>[\s\S]{0,80}تحذير: الربط مفعّل/);
});

test('قرار المجلس: تفعيل الربط يتطلب كل الأجهزة على v56.73 فأحدث — يُرفع الإصدار الإلزامي القائم ضمن التفعيل أو يُرفض', () => {
  assert.equal(E.BRA_MIN_CV, 567300); assert.ok(E.APP_CV >= E.BRA_MIN_CV, 'هذا الإصدار يحقق الشرط فيرفعه raiseRelease إليه');
  assert.equal(E.braReleasePlan(null), 'local'); assert.equal(E.braReleasePlan({ minCv: 0 }), 'raise'); assert.equal(E.braReleasePlan({ minCv: 567200 }), 'raise');
  assert.equal(E.braReleasePlan({ minCv: 567300 }), 'ok'); assert.equal(E.braReleasePlan({ minCv: 570000 }), 'ok');
  const sm = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  const t = sm.slice(sm.indexOf('function BranchAcctCard'), sm.indexOf('function BranchAcctCard') + 6000);
  assert.match(t, /if \(!on && \(await qrFs\(\)\)\) \{\s*const plan = braReleasePlan\(await loadRelease\(\)\);/);
  assert.match(t, /plan === 'local'\) return say\('لم يُفعَّل: تعذّر قراءة الإصدار الإلزامي/);
  assert.match(t, /plan === 'raise'\) \{\s*if \(!window\.confirm\('الأجهزة التي تعمل بإصدار أقدم من v56\.73[\s\S]*const r = await raiseRelease\(me\);\s*if \(braReleasePlan\(r\) !== 'ok'\) return say\('لم يُفعَّل: تعذّر رفع الإصدار الإلزامي/);
  assert.ok(t.indexOf('raiseRelease(me)') < t.indexOf("on: true, at: nowISO()"), 'الرفع قبل كتابة المفتاح');
  assert.match(sm, /<BranchAcctCard org=\{org\} ops=\{ops\} me=\{me\}/);
});
