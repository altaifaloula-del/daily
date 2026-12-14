/**
 * v56.77 — المرحلة 3: تحويل قراءة سجلات المخزون (ops_rec) للفترة المفتوحة فقط
 *   (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §2.5 «فخ التكلفة»، §3.1 الخطوة 3، §3.4، §8.2):
 *   ١) المفتاح opsRecords.inv.read مطفأ (الافتراضي) ⇒ ops المعروضة = الملف نفسه (المرجع نفسه) والمحرك نفسه.
 *   ٢) مفعّل والسجلات = الملف ⇒ المحرك (buildAccounting والمخزون والتكلفة) نفسه بالهللة.
 *   ٣) قواعد المجلس (نمط v56.75): المحتوى والحالة من الملف وتُعلَّم الفروق للمراجعة؛ البصمة التالفة ⇒ الملف؛ الزائد خارج المحرك؛ بلا سجل ⇒ علامة.
 *   ٤) حركات خصم المبيعات التلقائية لا تُمس، والفترة المقفلة لا تأتي من السجلات أبدًا، والعلامات تُنزع قبل الحفظ.
 *   ٥) التحميل التزايدي على SDK وهمي يعدّ القراءات: النافذة المفتوحة فقط، ثم المتغير فقط؛ ونطاق الفرع؛ والخطأ ⇒ الملف وحده.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const J = (x) => JSON.stringify(x);
const clone = (x) => JSON.parse(JSON.stringify(x));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// ── بيانات وهمية: أكتوبر مقفل (lt = 2026-10-31) ونوفمبر مفتوح ──
const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }, { id: 'b2', name: 'الثاني', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', active: true }, { id: 'wh-b1', name: 'مستودع الأول', kind: 'branch', branchId: 'b1', parentId: 'wh-main', active: true },
    { id: 'wh-b2', name: 'مستودع الثاني', kind: 'branch', branchId: 'b2', parentId: 'wh-main', active: true }],
  items: [{ id: 'i1', name: 'لحم', unit: 'كجم', cost: 40, isActive: true }, { id: 'i2', name: 'طماطم', unit: 'كجم', cost: 4, isActive: true }],
  purchaseCfg: { perpetualFrom: '2020-01' }, periodLocks: { lockedThrough: '2026-10' } });
const LT = '2026-10-31';
const ON = (o) => ({ ...o, opsRecords: { inv: { on: true, read: true } } });
const raw0 = () => ({
  stockMoves: [{ id: 'sm0', date: '2026-10-12', itemId: 'i1', kind: 'in', qty: 50, unitCost: 38, whId: 'wh-main', by: 'م', at: '2026-10-12T08:00:00Z' },
    { id: 'sm1', date: '2026-11-02', itemId: 'i1', kind: 'in', qty: 10, unitCost: 40, whId: 'wh-main', by: 'م', at: '2026-11-02T08:00:00Z' }],
  whMoves: [{ id: 'wm0', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'in', qty: 30, unitCost: 4, date: '2026-10-20', at: '2026-10-20T09:00:00Z' },
    { id: 'wm1', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'in', qty: 20, unitCost: 4, date: '2026-11-03', at: '2026-11-03T09:00:00Z' },
    { id: 'wm2', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 5, date: '2026-11-04', grnRef: 'g1', at: '2026-11-04T09:00:00Z' },
    { id: 'wm3', whId: 'wh-b2', branchId: 'b2', itemId: 'i2', kind: 'in', qty: 7, unitCost: 4.5, date: '2026-11-05', at: '2026-11-05T09:00:00Z' },
    { id: 'sl_b1_2026-11-05_i1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -0.8, date: '2026-11-05', at: '2026-11-05T23:59:00', by: 'تلقائي', auto: true }],
  whTransfers: [{ id: 'wtr1', no: 'REQ-1', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 0, qtyRecv: 0 }], status: 'requested', requestedBy: 'خالد', at: '2026-11-06T07:00:00Z' }],
  wasteRequests: [{ id: 'wr1', col: 'whMoves', whId: 'wh-b1', branchId: 'b1', reason: 'expired', note: 'تالف', by: 'خالد', at: '2026-11-07T10:00:00Z', date: '2026-11-07', lines: [{ itemId: 'i2', qty: 2, val: 8 }], value: 8, photo: 'data:image/jpeg;base64,' + 'A'.repeat(6000), status: 'pending' }],
  countSessions: [{ id: 'cs1', whId: 'wh-b1', branchId: 'b1', col: 'whMoves', scope: 'all', date: '2026-11-08', countedBy: 'نورة', at: '2026-11-08T10:00:00Z', lines: [{ itemId: 'i2', c1: 17, final: 17, book: 18, cost: 4 }], status: 'submitted' }],
  stockCounts: [],
  invoices: [{ id: 'pi1', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'A-1', amount: 460, vatAmt: 60, taxable: true, date: '2026-11-02', paidAmount: 0 }] });
/** السجلات كما يكتبها النسخ الموازي (recRecord) — للأنواع الستة كلها، بما فيها المقفل (موجود على الخادم لكنه خارج النافذة) */
const recsOf = (raw) => E.OPSR_KINDS.flatMap(k => E.OPSR_SPECS[k].live(raw[k] || []).filter(E.OPSR_SPECS[k].ok).map(x => ({ id: E.opsrKey(k, x.id), ...E.recRecord(E.OPSR_SPECS[k], x), upd: 1 })));
const winOf = (raw, o = {}) => ({ lt: LT, central: true, brs: [], list: recsOf(raw).filter(r => r.date > LT), reads: 0, ...o });
const acc = (org, ops) => { const A = E.buildAccounting(org, ops); return J({ e: A.entries, a: A.accounts, b: A.balanced }); };
const stock = (org, ops) => J({ wh: E.stockByWh(org, ops), cost: E.stockCosting(org, ops) });
const flagsOf = (L) => (L || []).flatMap(x => Object.keys(x || {}).filter(k => k.startsWith('_opsr')).map(k => x.id + ':' + k));

// ═══ ١) المطفأ = اليوم حرفيًا ═══
test('المفتاح مطفأ (الافتراضي) أو بلا نسخ: ops المعروضة = الملف نفسه (المرجع نفسه) ونتيجة المحرك والمخزون نفسها — ولو وُجدت نافذة محمّلة', () => {
  const org = org0(), raw = raw0(), W = winOf(raw);
  assert.equal(E.fpLockedTo(org), LT);
  for (const g of [org, { ...org, opsRecords: { inv: { on: true } } }, { ...org, opsRecords: { inv: { read: true } } }, { ...org, opsRecords: { inv: { on: false, read: true } } }, { ...org, opsRecords: {} }]) {
    assert.equal(E.opsrReadOn(g), false);
    const out = E.opsrReadOps(g, raw, W);
    assert.equal(out.ops, raw, 'المرجع نفسه'); assert.equal(out.view, null);
    assert.equal(acc(g, out.ops), acc(org, raw)); assert.equal(stock(g, out.ops), stock(org, raw));
  }
  assert.equal(E.opsrReadOn(ON(org)), true);
  assert.equal(E.opsRecMirrorOf(org, 'whMoves').read, 'off'); assert.equal(E.opsRecMirrorOf(ON(org), 'whMoves').read, 'on');
  assert.equal(E.opsRecMirrorOf({ opsRecords: { inv: { read: true } } }, 'stockCounts').read, 'off', 'القراءة بلا نسخ لا تعمل');
  const A = E.buildAccounting(org, raw); assert.equal(A.balanced, true);
});

// ═══ ٢) التكافؤ ═══
test('مفعّل والسجلات = الملف: المعروض = الملف حرفيًا (بلا علامة) والمحرك والمخزون والتكلفة نفسها بالهللة', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const out = E.opsrReadOps(org, raw, W);
  for (const k of E.OPSR_KINDS) assert.equal(out.ops[k], raw[k], k + ': المصفوفة نفسها (لا علامة)');
  assert.equal(out.ops, raw, 'لا شيء تغيّر ⇒ المرجع نفسه');
  assert.equal(acc(org, out.ops), acc(org0(), raw)); assert.equal(stock(org, out.ops), stock(org0(), raw));
  assert.deepEqual({ ...out.view, kinds: undefined, review: undefined }, { fromRec: 7, unrec: 0, unrecLocked: 0, extra: 0, voided: 0, badDigest: 0, bad: 0, statusDiff: 0, contentDiff: 0, metaDiff: 0, kinds: undefined, review: undefined },
    'sm1 + wm1..wm3 + wtr1 + wr1 + cs1 — والمقفل والتلقائي خارج المقابلة');
  assert.deepEqual(out.view.review, []);
  // بالأرقام: رصيد مستودع الفرع الأول من الطماطم = 30 + 20 (الهدر المعلّق لا يُرحَّل)
  const SB = E.stockByWh(org, out.ops); assert.equal(Math.round(((SB.byWh['wh-b1'] || {}).i2 || 0) * 1000), 50000);
});

test('قرار المجلس: المحتوى من الملف — اختلافه يُعلَّم ويُدرج للمراجعة، والمحرك على الملف (بالهللة) لا على السجل', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const bl = clone(raw); bl.whMoves[1].qty = 25;   // عُدّل في الملف بعد النسخ (نسخه تخطّى أو لم يصل بعد)
  const out = E.opsrReadOps(org, bl, W);
  const m = out.ops.whMoves.find(x => x.id === 'wm1');
  assert.equal(m.qty, 25, 'المحتوى من الملف'); assert.equal(m._opsrContentDiff, true);
  assert.equal(out.view.contentDiff, 1); assert.deepEqual(out.view.review.map(r => r.kind + '/' + r.id + '/' + r.why), ['whMoves/wm1/content']);
  assert.equal(acc(org, out.ops), acc(org0(), bl), 'المحرك = الملف (العلامات لا تغيّر رقمًا)');
  assert.equal(stock(org, out.ops), stock(org0(), bl));
  assert.equal(Math.round(E.stockByWh(org, out.ops).byWh['wh-b1'].i2 * 1000), 55000, '30 + 25 من الملف');
  assert.deepEqual(flagsOf(out.ops.whMoves), ['wm1:_opsrContentDiff']);
});

test('الحالة (اجتهاد موثّق): حالة الملف لكل الأنواع، واختلاف حالة السجل يُعلَّم بالحالتين ويُدرج للمراجعة — والسجل الملغى وعنصره قائم يُعلَّم', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const bl = clone(raw); bl.wasteRequests[0].status = 'approved';   // الملف «معتمد» والسجل «معلّق» (مثلًا رُفض نسخ الاعتماد بفصل المهام)
  bl.whMoves.push({ id: 'ww1', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'waste', qty: -2, date: '2026-11-07', at: '2026-11-07T11:00:00Z', ref: 'wr1' });
  const W2 = { ...W, list: [...W.list.map(r => r.id === 'whTransfers_wtr1' ? { ...r, status: 'void' } : r), { id: 'whMoves_ww1', ...E.recRecord(E.OPSR_SPECS.whMoves, bl.whMoves.at(-1)) }] };
  const out = E.opsrReadOps(org, bl, W2);
  const wr = out.ops.wasteRequests[0], tr = out.ops.whTransfers[0];
  assert.equal(wr.status, 'approved', 'حالة الملف معروضة'); assert.equal(wr._opsrStatusDiff, 'pending');
  assert.equal(tr.status, 'requested'); assert.equal(tr._opsrStatusDiff, 'void');
  assert.equal(out.view.statusDiff, 2);
  const rv = out.view.review.filter(r => r.why === 'status').map(r => [r.kind, r.id, r.doc, r.rec]);
  assert.deepEqual(rv.sort(), [['wasteRequests', 'wr1', 'approved', 'pending'], ['whTransfers', 'wtr1', 'requested', 'void']].sort());
  assert.equal(acc(org, out.ops), acc(org0(), bl), 'حركة الهدر المعتمدة تبقى في المحرك من الملف');
});

test('البصمة التالفة ⇒ الملف كما هو + مراجعة؛ ونص السجل غير المقروء ⇒ «بلا سجل»', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const W2 = { ...W, list: W.list.map(r => r.id === 'countSessions_cs1' ? { ...r, digest: '0'.repeat(64) } : r.id === 'whMoves_wm3' ? { ...r, data: null } : r) };
  const out = E.opsrReadOps(org, raw, W2);
  const cs = out.ops.countSessions[0];
  assert.equal(cs._opsrDigestBad, true); assert.equal(J(E.p3Unflag([cs])[0]), J(raw.countSessions[0]), 'الملف حرفيًا');
  assert.equal(out.ops.whMoves.find(x => x.id === 'wm3')._opsrUnrec, true);
  assert.equal(out.view.badDigest, 1); assert.equal(out.view.bad, 1);
  assert.deepEqual(out.view.review.map(r => r.why), ['digest']);
  assert.equal(acc(org, out.ops), acc(org0(), raw));
});

test('الزائد (سجل بلا عنصر في الملف) خارج المحرك والقوائم — قائمة مراجعة فقط؛ والملغى (حُذف من الملف) يُحصى ولا يُعرض؛ وبلا سجل يُعرض بعلامة', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const ghost = { id: 'wm9', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'in', qty: 1000, unitCost: 40, date: '2026-11-09', at: '2026-11-09T09:00:00Z' };
  const gone = { id: 'wm8', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'in', qty: 9, unitCost: 40, date: '2026-11-09', at: '2026-11-09T09:00:00Z' };
  const W2 = { ...W, list: [...W.list.filter(r => r.id !== 'whMoves_wm2'), { id: 'whMoves_wm9', ...E.recRecord(E.OPSR_SPECS.whMoves, ghost) }, { id: 'whMoves_wm8', ...E.recRecord(E.OPSR_SPECS.whMoves, gone), status: 'void' }] };
  const out = E.opsrReadOps(org, raw, W2);
  assert.equal(out.ops.whMoves.length, raw.whMoves.length, 'لا يُضاف شيء إلى القائمة');
  assert.equal(out.ops.whMoves.some(x => x.id === 'wm9' || x.id === 'wm8'), false);
  assert.equal(out.ops.whMoves.find(x => x.id === 'wm2')._opsrUnrec, true, 'بلا سجل ⇒ علامة');
  assert.deepEqual([out.view.extra, out.view.voided, out.view.unrec], [1, 1, 1]);
  const ex = out.view.review.find(r => r.why === 'extra'); assert.deepEqual([ex.kind, ex.id, ex.date, ex.branchId, ex.rec], ['whMoves', 'wm9', '2026-11-09', 'b1', 'posted']);
  assert.equal(acc(org, out.ops), acc(org0(), raw), 'الزائد (1000 كجم) لا يدخل المحرك');
  assert.equal(stock(org, out.ops), stock(org0(), raw));
  // صفوف Excel للمراجعة
  const rows = E.opsrRevRows(out.view.review); assert.deepEqual(rows[0], ['حركات مستودعات الفروع', 'wm9', 'i1', '2026-11-09', 'b1', '', 'posted', E.OPSR_REV_AR.extra]);
});

// ═══ ٣) حدود النافذة ═══
test('حركات خصم المبيعات التلقائية لا تُمس: الكائن نفسه بلا علامة — ولو وُجد سجل ينتحل مفتاحها (يُدرج زائدًا للمراجعة فقط)', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const sale = raw.whMoves.find(x => x.auto);
  assert.equal(E.opsrReadable('whMoves', sale, W), false);
  const fake = { id: E.opsrKey('whMoves', sale.id), kind: 'whMoves', src: sale.id, branchId: 'b1', date: '2026-11-05', status: 'active', data: '{}', digest: sha('{}') };
  const out = E.opsrReadOps(org, raw, { ...W, list: [...W.list, fake] });
  assert.equal(out.ops.whMoves.find(x => x.auto), sale, 'الكائن نفسه');
  assert.deepEqual(flagsOf(out.ops.whMoves), []);
  // syncSaleMoves يعيد اشتقاقها من فواتير نقطة البيع كما اليوم — المعروض لا يغيّر مدخله
  assert.equal(acc(org, out.ops), acc(org0(), raw));
});

test('الفترة المقفلة لا تأتي من السجلات أبدًا: عناصرها الكائنات نفسها بلا علامة ولو اختلف سجلها أو غاب، وسجلاتها لا تُعد زائدة', () => {
  const org = ON(org0()), raw = raw0();
  const all = recsOf(raw).map(r => r.id === 'stockMoves_sm0' ? { ...r, data: '{"qty":1}', digest: sha('{"qty":1}') } : r);   // سجل مقفل مختلف
  const W = { lt: LT, central: true, brs: [], list: [...all, { id: 'whMoves_old', kind: 'whMoves', src: 'old', branchId: 'b1', date: '2026-10-02', status: 'posted', data: '{}', digest: sha('{}') }] };
  const bl = clone(raw); bl.whMoves[0].qty = 31;   // عنصر مقفل عُدّل في الملف — لا مقابلة له
  const out = E.opsrReadOps(org, bl, W);
  assert.equal(out.ops.stockMoves[0], bl.stockMoves[0]); assert.equal(out.ops.whMoves[0], bl.whMoves[0]);
  assert.deepEqual(flagsOf(out.ops.stockMoves).concat(flagsOf(out.ops.whMoves)), []);
  assert.deepEqual([out.view.extra, out.view.contentDiff], [0, 0], 'سجلات ما قبل الإقفال خارج النافذة');
  assert.equal(E.opsrReadable('stockMoves', bl.stockMoves[0], W), false);
  // تغيّر تاريخ الإقفال بعد التحميل ⇒ الملف وحده حتى إعادة التحميل
  const org2 = { ...org, periodLocks: { lockedThrough: '2026-11' } };
  assert.equal(E.opsrReadOps(org2, bl, W).ops, bl);
  assert.equal(E.opsrReadOps(org, bl, W, '2026-11-30').ops, bl);
});

test('نطاق الفرع: سجلات فرعه فقط — حركات المستودع الرئيسي (سجلات المركز) والفرع الآخر من الملف بلا علامة', () => {
  const org = ON(org0()), raw = raw0();
  const W = { lt: LT, central: false, brs: ['b1'], list: recsOf(raw).filter(r => r.date > LT && r.branchId === 'b1') };
  const out = E.opsrReadOps(org, raw, W);
  assert.equal(out.ops.stockMoves, raw.stockMoves, 'المستودع الرئيسي لا يُقابَل للفرع');
  assert.equal(out.ops.whMoves, raw.whMoves, 'wm3 للفرع الثاني بلا علامة «بلا سجل»');
  assert.equal(out.view.kinds.stockMoves, undefined); assert.equal(out.view.unrec, 0); assert.equal(out.view.fromRec, 5);
});

test('علامات العرض لا تُحفظ: p3Unflag ينزع _opsr* (والمصفوفة نفسها إن خلت منها)، وcommit ينزعها من الأنواع الستة قبل الحفظ والنسخ', () => {
  const L = [{ id: 'a', _opsrUnrec: true, qty: 1 }, { id: 'b', _opsrStatusDiff: 'void' }, { id: 'c', _opsrContentDiff: true, _opsrMetaDiff: true, _opsrDigestBad: true, _pending: 1 }, { id: 'd' }];
  const U = E.p3Unflag(L);
  assert.deepEqual(U, [{ id: 'a', qty: 1 }, { id: 'b' }, { id: 'c', _pending: 1 }, { id: 'd' }]); assert.equal(U[3], L[3]);
  const K = [{ id: 'x', _opsrx: 1 }]; assert.equal(E.p3Unflag(K), K, 'البادئة وحدها بلا حرف كبير ليست علامة');
  // دورة كاملة: المعروض بعلامات ⇒ نزعها ⇒ = الملف حرفيًا، وخطة النسخ لا ترى فرقًا
  const org = ON(org0()), raw = raw0(), bl = clone(raw); bl.whMoves[1].qty = 25;
  const out = E.opsrReadOps(org, bl, { ...winOf(raw), list: winOf(raw).list.filter(r => r.id !== 'whMoves_wm2') });
  const saved = Object.fromEntries(E.OPSR_KINDS.map(k => [k, E.p3Unflag(out.ops[k])]));
  for (const k of E.OPSR_KINDS) assert.equal(J(saved[k]), J(bl[k]), k);
  assert.deepEqual(E.opsrPlan(bl, saved), { W: [], skip: [] });
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /if \(r\) OPSR_KINDS\.forEach\(k => \{ const u = p3Unflag\(r\[k\]\); if \(u !== r\[k\]\) r = \{ \.\.\.r, \[k\]: u \}; \}\);/, 'commit ينزع علامات المخزون');
  const cm = app.slice(app.indexOf('const commit = useCallback'), app.indexOf('const commit = useCallback') + 4000);
  assert.ok(cm.indexOf('OPSR_KINDS.forEach(k => { const u = p3Unflag') < cm.indexOf('opB = {}; opA = {};'), 'النزع قبل التقاط ما يُنسخ إلى ops_rec');
});

test('بوابة التفعيل: مطابقة نظيفة للفترة المفتوحة لكل الأنواع (ناقص 0 · مختلف 0) — والزائد يذهب للمراجعة', () => {
  const raw = raw0(), recs = recsOf(raw);
  assert.equal(E.opsrReadGate(null).ok, false); assert.match(E.opsrReadGate(null).why, /مطابقة/);
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT) }).ok, true);
  const ex = { id: 'whMoves_wz', kind: 'whMoves', src: 'wz', branchId: 'b1', date: '2026-11-20', status: 'posted', data: '{}', digest: sha('{}') };
  // (D2 قرار المالك) الأنواع المالية: الزائد يمنع التفعيل؛ وغيرها يذهب زائدها لقائمة المراجعة
  assert.match(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, [...recs, ex], LT) }).why, /حركات مستودعات الفروع \(ناقص 0 · مختلف 0 · زائد 1\)/, 'زائد مالي يمنع');
  const exW = { id: 'wasteRequests_wz', kind: 'wasteRequests', src: 'wz', branchId: 'b1', date: '2026-11-20', status: 'pending', data: '{}', digest: sha('{}') };
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, [...recs, exW], LT) }).ok, true, 'زائد غير مالي لا يمنع (قائمة المراجعة)');
  const exV = { ...ex, id: 'whMoves_wv', src: 'wv', status: 'void' };
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, [...recs, exV], LT) }).ok, true, 'الملغى ليس زائدًا');
  // (S1) بلا تاريخ إقفال ⇒ لا تفعيل (كانت النافذة ستقرأ التاريخ كله)؛ (S2) نافذة تجاوزت الحد أو تعذّرت ⇒ لا تفعيل
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT), lt: '0000-00-00' }).why, E.OPSR_NOLOCK_MSG);
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT), lt: LT }).ok, true);
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT), lt: LT, win: { err: 'capped', capped: true } }).why, E.OPSR_CAP_MSG);
  assert.match(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT), lt: LT, win: { err: 'permission-denied' } }).why, /permission-denied/);
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs, LT), lt: LT, win: null }).ok, true, 'خارج Firestore (null) لا يمنع');
  assert.match(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recs.filter(r => r.id !== 'wasteRequests_wr1'), LT) }).why, /طلبات اعتماد الهدر \(ناقص 1 · مختلف 0\)/);
  const d = clone(raw); d.countSessions[0].lines[0].final = 16;
  assert.match(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(d, recs, LT) }).why, /جلسات الجرد الأعمى \(ناقص 0 · مختلف 1\)/);
  const c = clone(raw); c.stockMoves[0].qty = 49;   // فرق في الفترة المقفلة وحدها لا يمنع
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(c, recs, LT) }).ok, true);
  const partial = { lt: LT, all: E.opsrCompareAll(raw, recs, LT) }; delete partial.all.stockCounts;
  assert.equal(E.opsrReadGate(partial).ok, false);
});

test('التحقق الفردي من الشذوذ: ناقص/مختلف/زائد في النافذة فقط (لا المقفل ولا التلقائي ولا الملغى)', () => {
  const raw = raw0(), W = winOf(raw);
  assert.deepEqual(E.opsrReadAnomalies(raw, W), []);
  const bl = clone(raw); bl.whMoves[1].qty = 26; bl.stockMoves[0].qty = 1;
  const W2 = { ...W, list: [...W.list.filter(r => r.id !== 'whTransfers_wtr1'), { id: 'whMoves_wz', kind: 'whMoves', src: 'wz', branchId: 'b1', date: '2026-11-20', status: 'posted', data: '{}', digest: sha('{}') },
    { id: 'whMoves_wv', kind: 'whMoves', src: 'wv', branchId: 'b1', date: '2026-11-20', status: 'void', data: '{}', digest: sha('{}') }] };
  assert.deepEqual(E.opsrReadAnomalies(bl, W2).map(x => x.col + '/' + x.id).sort(), ['ops_rec/whMoves_wm1', 'ops_rec/whMoves_wz', 'ops_rec/whTransfers_wtr1']);
});

// ═══ ٤) التحميل التزايدي وتكلفة القراءة ═══
/** SDK وهمي يعدّ القراءات كما تُحتسب في Firestore: وثيقة لكل نتيجة، وقراءة واحدة على الأقل لكل استعلام. err ⇒ كل استعلام يُرفض */
function fakeSdk(store, o = {}) {
  const meter = { reads: 0, queries: 0, log: [] }, cache = new Map();
  const ms = (t) => t && t.ms != null ? t.ms : t;
  const pass = (d, [f, op, v]) => op === '==' ? d.data[f] === v : op === 'in' ? v.includes(d.data[f]) : op === '>' ? ms(d.data[f]) > ms(v) : ms(d.data[f]) >= ms(v);
  const run = (q, src) => [...src.values()].filter(d => d.col === q.col && q.w.every(w => pass(d, w))).slice(0, q.l || Infinity);
  const snap = (L) => ({ docs: L.map(d => ({ id: d.id, data: () => d.data })) });
  const f = { db: {}, Timestamp: { fromMillis: (m) => ({ ms: m, toMillis: () => m }) },
    collection: (db, col) => ({ col, w: [] }), where: (f2, op, v) => ({ w: [f2, op, v] }), orderBy: (f2, dir) => ({ o: [f2, dir] }), limit: (n) => ({ l: n }),
    query: (q, ...c) => ({ col: q.col, w: [...q.w, ...c.filter(x => x.w).map(x => x.w)], o: c.filter(x => x.o).map(x => x.o), l: (c.find(x => x.l) || {}).l }),
    getDocs: async (q) => { if (o.err) throw Object.assign(new Error('x'), { code: o.err }); const L = run(q, store); meter.queries++; meter.reads += Math.max(1, L.length); meter.log.push(q); L.forEach(d => cache.set(d.id, d)); return snap(L); },
    getDocsFromCache: async (q) => snap(run(q, cache)),
    doc: (db, col, id) => ({ col, id }), getDoc: async (r) => { meter.reads++; meter.gets = (meter.gets || 0) + 1; const d = store.get(r.id); return { id: r.id, exists: () => !!d, data: () => d && d.data }; } };
  return { c: { f, email: 'a@x.test' }, meter };
}
test('تكلفة القراءة (SDK وهمي): النافذة المفتوحة فقط (لا التاريخ المقفل) مرة، ثم المتغير فقط — والعدّاد يقيس كل مزامنة', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const T = (m) => ({ ms: m, toMillis: () => m }), now = Date.now(), store = new Map();
  const put = (id, d) => store.set(id, { col: 'ops_rec', id, data: d });
  for (let i = 0; i < 400; i++) put('whMoves_c' + i, { kind: 'whMoves', branchId: i % 2 ? 'b1' : 'b2', date: '2026-10-' + String(1 + (i % 28)).padStart(2, '0'), status: 'posted', upd: T(now - 40 * 864e5) });   // مقفل
  for (let i = 0; i < 60; i++) put('whMoves_o' + i, { kind: 'whMoves', branchId: i % 2 ? 'b1' : 'b2', date: '2026-11-' + String(1 + (i % 28)).padStart(2, '0'), status: 'posted', upd: T(now - 864e5 + i * 60000) });
  for (let i = 0; i < 10; i++) put('stockMoves_s' + i, { kind: 'stockMoves', branchId: '', date: '2026-11-1' + i, status: 'posted', upd: T(now - 864e5 + i * 60000) });
  // v56.78 (قرار المجلس): سجلات خزينة حديثة في المجموعة نفسها — لا يقرؤها أي استعلام مخزون (كل الأعداد أدناه بلا تغيير)
  for (let i = 0; i < 40; i++) put('posShifts_t' + i, { kind: 'posShifts', branchId: 'b1', date: '2026-11-' + String(1 + (i % 28)).padStart(2, '0'), status: 'open', upd: T(now - 864e5 + i * 60000) });
  for (let i = 0; i < 40; i++) put('advances_t' + i, { kind: 'advances', branchId: '', date: '2026-11-' + String(1 + (i % 28)).padStart(2, '0'), status: 'active', upd: T(now - 864e5 + i * 60000) });
  const { c, meter } = fakeSdk(store);
  const m0 = E.opsrReadMeter().total;
  const w1 = await E.opsrWinLoad([], true, LT, c);
  assert.deepEqual([w1.full, w1.list.length, meter.reads], [true, 70, 71], 'أول تحميل: النافذة المفتوحة (70 + استعلام التحويلات بتاريخ الأثر فارغ = 1) لا المجموعة (470)');
  assert.ok(w1.list.every(r => r.date > LT));
  assert.deepEqual(meter.log[0].w, [['kind', 'in', E.OPSR_KINDS], ['date', '>', LT]]); assert.deepEqual(meter.log[0].o, [['date', 'desc']], 'فهرس kind+date↓ القائم');
  assert.deepEqual(meter.log[1].w, [['kind', '==', 'whTransfers'], ['eff', '>', LT]]); assert.deepEqual(meter.log[1].o, [['eff', 'desc']], '(D4) فهرس kind+eff↓ — v56.77');
  assert.ok(meter.log.slice(0, 2).every(q => q.l === E.OPSR_WIN_CAP), '(S2) حد لكل استعلام');
  const b2 = meter.reads, w2 = await E.opsrWinLoad([], true, LT, c);
  assert.equal(w2.full, false); assert.equal(w2.list.length, 70); assert.ok(meter.reads - b2 <= 4, 'بلا تغيير: استعلام upd واحد + نافذة التداخل — الفعلي ' + (meter.reads - b2));
  assert.deepEqual(meter.log.at(-1).w.map(x => x[0] + x[1]), ['kindin', 'upd>='], 'v56.78: التزايدي مقيّد بأنواع المخزون');
  assert.deepEqual(meter.log.at(-1).w[0], ['kind', 'in', E.OPSR_KINDS]);
  put('advances_t99', { kind: 'advances', branchId: '', date: '2026-11-20', status: 'active', upd: T(now + 500) });   // كتابة خزينة بعد آخر مزامنة
  { const b = meter.reads, w = await E.opsrWinLoad([], true, LT, c); assert.ok(meter.reads - b <= 4, 'كتابة الخزينة لا تُقرأ في تزايدي المخزون — الفعلي ' + (meter.reads - b)); assert.equal(w.list.some(r => r.kind === 'advances'), false); }
  put('whMoves_o5', { ...store.get('whMoves_o5').data, status: 'void', upd: T(now + 1000) });
  put('whMoves_n1', { kind: 'whMoves', branchId: 'b1', date: '2026-11-29', status: 'posted', upd: T(now + 2000) });
  put('whMoves_c7', { ...store.get('whMoves_c7').data, upd: T(now + 3000) });   // تغيّر سجل مقفل (غير مالي نظريًا) — لا يدخل النافذة
  const b3 = meter.reads, w3 = await E.opsrWinLoad([], true, LT, c);
  assert.equal(w3.list.length, 71); assert.equal(w3.list.find(r => r.id === 'whMoves_o5').status, 'void'); assert.equal(w3.list.some(r => r.id === 'whMoves_c7'), false);
  assert.ok(meter.reads - b3 <= 7, 'ثلاثة متغيرة (منها سجل مقفل يُقرأ ثم يُستبعد) + نافذة التداخل (دقيقتان ≈ 3) — الفعلي ' + (meter.reads - b3));
  assert.equal(w3.reads, meter.reads - b3, 'العدّاد = القراءات الفعلية');
  assert.equal(E.opsrReadMeter().total - m0, meter.reads, 'مجموع الجلسة في البطاقة = كل ما قُرئ'); assert.equal(E.opsrReadMeter().last, w3.reads);
  // تقدّم تاريخ الإقفال ⇒ نافذة جديدة كاملة (أصغر) مرة
  const b4 = meter.reads, w4 = await E.opsrWinLoad([], true, '2026-11-15', c);
  assert.equal(w4.full, true); assert.ok(w4.list.every(r => r.date > '2026-11-15')); assert.equal(meter.reads - b4, w4.list.length + 1);
  // الفرع: استعلام لكل فرع بفهرس kind+branchId+date↓ — لا سجلات المركز (فرع '') ولا الفرع الآخر
  const { c: cb, meter: mb } = fakeSdk(store);
  const wb = await E.opsrWinLoad(['b1'], false, LT, cb);
  assert.ok(wb.list.length > 0 && wb.list.every(r => r.branchId === 'b1' && r.kind === 'whMoves'));
  assert.deepEqual(mb.log[0].w, [['kind', 'in', E.OPSR_KINDS], ['branchId', '==', 'b1'], ['date', '>', LT]]);
  assert.deepEqual(mb.log[1].w, [['kind', '==', 'whTransfers'], ['branchId', '==', 'b1'], ['eff', '>', LT]], '(D4) فهرس kind+branchId+eff↓');
  assert.equal(mb.reads, wb.list.length + 1, 'لا قراءة لورديات الفرع (خزينة) في نافذة المخزون');
  put('posShifts_t98', { kind: 'posShifts', branchId: 'b1', date: '2026-11-20', status: 'closed', upd: T(now + 600) });
  { const b = mb.reads, w = await E.opsrWinLoad(['b1'], false, LT, cb); assert.deepEqual(mb.log.at(-1).w.map(x => x[0] + x[1]), ['kindin', 'branchId==', 'upd>=']);
    assert.ok(mb.reads - b <= 4, 'تزايدي الفرع بلا سجلات الخزينة — الفعلي ' + (mb.reads - b)); assert.ok(w.list.every(r => r.kind === 'whMoves')); }
  assert.deepEqual(await E.opsrWinLoad([], false, LT, cb), { lt: LT, central: false, brs: [], list: [], reads: 0, full: false, why: 'none' }, 'بلا فروع ⇒ لا قراءة');
  // v56.78 (قرار المجلس): كل استعلام أُرسل مقيّد بالنوع ضمن أنواع المخزون — فلا يعود سجل خزينة مهما كثر
  const kindOk = (q) => q.w.some(([f, op, v]) => f === 'kind' && (op === 'in' ? v.every(k => E.OPSR_KINDS.includes(k)) : E.OPSR_KINDS.includes(v)));
  assert.ok([...meter.log, ...mb.log].every(kindOk), 'كل الاستعلامات بالنوع');
  assert.ok([...meter.log, ...mb.log].every(q => [...store.values()].filter(d => q.w.every(w => w[0] !== 'kind' || (w[1] === 'in' ? w[2].includes(d.data.kind) : d.data.kind === w[2]))).every(d => E.OPSR_KINDS.includes(d.data.kind))), 'ولا يطابق أي سجل خزينة');
  delete globalThis.localStorage;
});

test('الخطأ أو رفض الصلاحية ⇒ الملف وحده: التحميل يعيد err، والدمج يعيد الملف نفسه، ولا شيء يمنع الحفظ', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: () => { } };
  const { c } = fakeSdk(new Map(), { err: 'permission-denied' });
  const w = await E.opsrWinLoad([], true, LT, c);
  assert.deepEqual(w, { err: 'permission-denied' });
  const org = ON(org0()), raw = raw0();
  for (const W of [w, null, undefined, { lt: LT }, { ...winOf(raw), lt: '2026-09-30' }]) assert.equal(E.opsrReadOps(org, raw, W).ops, raw);
  assert.equal(E.opsrReadOps(org, null, winOf(raw)).ops, null);
  delete globalThis.localStorage;
});

test('التكامل: البطاقة (مسؤول النظام) — البوابة تُعاد لحظة التفعيل، تأكيد وتدقيق وتراجع، قائمة المراجعة وExcel، وعدّاد القراءة؛ والتحميل بلا استماع', () => {
  const src = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export function InvRecordsCard'), src.indexOf('\n}\n', src.indexOf('export function InvRecordsCard')));
  assert.match(body, /disabled=\{!!busy \|\| \(!reading && !gate\.ok\)\}/);
  assert.match(body, /if \(!reading\) \{ const r2 = await check\(\); let g = opsrReadGate\(r2\); if \(!g\.ok\) return say\('أُعيدت المطابقة قبل التفعيل/);
  assert.match(body, /g = opsrReadGate\(\{ \.\.\.r2, win \}\)/, '(S2) فحص النافذة لحظة التفعيل');
  assert.match(body, /window\.confirm\('تحويل قراءة سجلات المخزون/); assert.match(body, /targetId: 'opsRecords', title: reading \? 'أعاد قراءة سجلات المخزون إلى الملف'/);
  assert.match(body, /readSince: nowISO\(\)/); assert.ok(body.includes('إعادة القراءة إلى الملف'));
  assert.match(body, /opsrRawOps\(\)/, 'المطابقة على الملف الخام'); assert.match(body, /data-opsr-revxls/); assert.match(body, /data-opsr-meter/);
  assert.match(body, /if \(!isAdm \|\| !on\) return;/, 'التفعيل لمسؤول النظام والنسخ مفعّل');
  assert.match(body, /\{isAdm && <div className="row"[\s\S]*data-opsr-read/, 'الزر داخل كتلة مسؤول النظام');
  assert.match(body, /read: false, readOffAt: nowISO\(\)/, 'إيقاف النسخ يُطفئ القراءة');
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const ld = app.slice(app.indexOf('async function opsrWinLoad'), app.indexOf('async function opsrWinVerify'));
  assert.doesNotMatch(ld, /onSnapshot/); assert.match(ld, /p3IncLoad\(/);
  assert.match(app, /const ow = opsOnRead && netOn \? opsW : null;/, 'دون اتصال ⇒ الملف وحده');
  const ix = JSON.parse(fs.readFileSync(new URL('../firestore.indexes.json', import.meta.url), 'utf8')).indexes.filter(i => i.collectionGroup === 'ops_rec').map(i => i.fields.map(f => f.fieldPath + ':' + f.order).join(','));
  for (const want of ['kind:ASCENDING,date:DESCENDING', 'kind:ASCENDING,branchId:ASCENDING,date:DESCENDING', 'branchId:ASCENDING,upd:ASCENDING']) assert.ok(ix.includes(want), 'فهرس قائم: ' + want);
});

// ═══ ٥) بعد المراجعتين المستقلتين وقرارات المالك (2026-11-29) ═══
test('(D4 قرار المالك) التحويل بتاريخ أثره: أُنشئ 30-10 (مقفل) وصُرف واستُلم 10-11 (مفتوح) ⇒ يُقابَل ويُعلَّم عند الاختلاف، ويُحمَّل باستعلام eff', async () => {
  const org = ON(org0()), raw = raw0();
  const tr = { id: 'wtr9', no: 'REQ-9', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 3, qtyRecv: 3 }], status: 'received',
    requestedBy: 'خالد', at: '2026-10-30T07:00:00', sentDate: '2026-11-10', receivedDate: '2026-11-10' };
  assert.equal(E.opsrDate('whTransfers', tr), '2026-10-30'); assert.equal(E.opsrWinDay('whTransfers', tr), '2026-11-10');
  const r = { id: 'whTransfers_wtr9', ...E.recRecord(E.OPSR_SPECS.whTransfers, tr) }; assert.equal(r.eff, '2026-11-10'); assert.equal(E.opsrRecWinDay(r), '2026-11-10');
  const W = { lt: LT, central: true, brs: [], list: [...winOf(raw).list, r] };
  const bl = { ...raw, whTransfers: [...raw.whTransfers, tr] };
  let out = E.opsrReadOps(org, bl, W);
  assert.equal(out.ops.whTransfers, bl.whTransfers, 'مطابق ⇒ بلا علامة'); assert.equal(out.view.kinds.whTransfers.fromRec, 2);
  const bl2 = { ...raw, whTransfers: [...raw.whTransfers, { ...tr, lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 3, qtyRecv: 2 }] }] };
  out = E.opsrReadOps(org, bl2, W);
  assert.equal(out.ops.whTransfers[1]._opsrContentDiff, true, 'الاختلاف يُعلَّم'); assert.deepEqual(out.view.review.map(x => x.id + '/' + x.why + '/' + x.eff), ['wtr9/content/2026-11-10']);
  out = E.opsrReadOps(org, bl, winOf(raw));
  assert.equal(out.ops.whTransfers[1]._opsrUnrec, true, 'في النافذة بلا سجل ⇒ علامة');
  // المطابقة والبوابة بتاريخ الأثر: ناقص في الفترة المفتوحة رغم أن إنشاءه مقفل — والبوابة تذكر أنه لا يُنسخ الآن
  const all = E.opsrCompareAll(bl, recsOf(raw), LT);
  assert.equal(all.whTransfers.open.missing.length, 1);
  // (مراجعة ثانية، الخيار ب) لا يمكن نسخه بالقواعد الحالية ⇒ لا يمنع البوابة، ويظهر في المراجعة بوسم مميز
  assert.equal(E.opsrReadGate({ all, lt: LT }).ok, true);
  const vL = E.opsrReadOps(org, bl, winOf(raw)).view;
  assert.equal(vL.unrecLocked, 1); assert.deepEqual(vL.review.map(x => x.id + '/' + x.why), ['wtr9/unrecLocked']);
  assert.equal(E.opsrRevRows(vL.review)[0][7], 'بلا سجل — أُنشئ في فترة مقفلة');
  // تحويل أُنشئ في الفترة المفتوحة بلا سجل يبقى مانعًا
  const tOpen = { ...tr, id: 'wtr8', at: '2026-11-03T07:00:00' };
  assert.match(E.opsrReadGate({ all: E.opsrCompareAll({ ...raw, whTransfers: [...raw.whTransfers, tOpen] }, recsOf(raw), LT), lt: LT }).why, /التحويلات المخزنية \(ناقص 1/);
  // التحميل: استعلام eff يجلبه رغم أن date مقفل
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: () => { } };
  const store = new Map([[r.id, { col: 'ops_rec', id: r.id, data: { ...r, upd: { ms: 1, toMillis: () => 1 } } }]]);
  const { c } = fakeSdk(store); const w = await E.opsrWinLoad([], true, LT, c);
  assert.deepEqual(w.list.map(x => x.id), ['whTransfers_wtr9']);
  const { c: cb } = fakeSdk(store); assert.deepEqual((await E.opsrWinLoad(['b1'], false, LT, cb)).list.map(x => x.id), ['whTransfers_wtr9'], 'والفرع كذلك');
  delete globalThis.localStorage;
});

test('(S2) حد النافذة: استعلام يبلغ الحد ⇒ «ناقص — تجاوز الحد»، لا دمج (الملف وحده)، والبوابة ترفض', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: () => { } };
  const store = new Map();
  for (let i = 0; i < E.OPSR_WIN_CAP + 5; i++) store.set('whMoves_x' + i, { col: 'ops_rec', id: 'whMoves_x' + i, data: { kind: 'whMoves', branchId: 'b1', date: '2026-11-12', status: 'posted', upd: { ms: i, toMillis: () => i } } });
  const { c, meter } = fakeSdk(store);
  const w = await E.opsrWinLoad([], true, LT, c);
  assert.equal(w.capped, true); assert.equal(w.err, 'capped'); assert.equal(meter.reads, E.OPSR_WIN_CAP + 1, 'لا يُقرأ أكثر من الحد');
  const org = ON(org0()), raw = raw0();
  assert.equal(E.opsrReadOps(org, raw, w).ops, raw, 'الملف وحده بلا علامات');
  assert.equal(E.opsrReadGate({ lt: LT, all: E.opsrCompareAll(raw, recsOf(raw), LT), lt: LT, win: w }).ok, false);
  delete globalThis.localStorage;
});

test('(S3) دون اتصال أو خطأ: تُمسح أرقام المقابلة (لا أرقام قديمة كأنها حالية) ويبقى وقت «آخر مقابلة» فقط', () => {
  const org = ON(org0()), raw = raw0(), W = winOf(raw);
  const R = E.opsrReadOps(org, raw, W); E.opsrSetView(raw, R.view, W);
  const at = E.opsrViewStats().at; assert.ok(at > 0); assert.equal(E.opsrViewStats().fromRec, 7);
  E.opsrSetView(null, null, null);
  assert.deepEqual(E.opsrViewStats(), { at: 0, lastAt: at });
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /else if \(opsOnRead\) opsrSetView\(null, null, null\);/, 'كل مسار بلا نافذة (دون اتصال/خطأ/تجاوز الحد) يمسح الأرقام');
});

test('(D3 قرار المالك) تنبيه الإقفال: فروق مفتوحة على هدر/جرد معتمد أو تحويل مستلم في الأشهر التي ستُقفل — مطفأ ⇒ لا شيء', () => {
  const org = ON(org0()), raw = raw0();
  const bl = JSON.parse(JSON.stringify(raw)); bl.wasteRequests[0].status = 'approved'; bl.countSessions[0].lines[0].final = 16;
  const tr = { id: 'wtr9', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 3, qtyRecv: 3 }], status: 'received', at: '2026-11-20T07:00:00', sentDate: '2026-12-02', receivedDate: '2026-12-03' };
  const rTr = { id: 'whTransfers_wtr9', ...E.recRecord(E.OPSR_SPECS.whTransfers, { ...tr, lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 3, qtyRecv: 2 }] }) };
  bl.whTransfers.push(tr);
  const W = { ...winOf(raw), list: [...winOf(raw).list, rTr] };
  const R = E.opsrReadOps(org, bl, W), view = { at: 1, ...R.view };
  // هدر معتمد بحالة مختلفة (نوفمبر) ✓، جلسة جرد «مسلَّمة» مختلفة المحتوى ✗ (ليست معتمدة)، تحويل مستلم مختلف أثره في ديسمبر ✗ لقفل نوفمبر
  const w = E.opsrCloseWarn(org, view, '2026-11');
  assert.deepEqual(w.rows.map(r => r.kind + '/' + r.id + '/' + r.why).sort(), ['wasteRequests/wr1/content', 'wasteRequests/wr1/status']); assert.equal(w.n, 1, 'العدّ بالسجل'); assert.deepEqual(w.keys, ['wasteRequests/wr1']);
  assert.equal(E.opsrCloseWarn(org, view, '2026-12').n, 2, 'قفل ديسمبر يشمل التحويل المستلم بتاريخ أثره');
  assert.equal(E.opsrCloseWarn(org0(), view, '2026-11').n, 0, 'القراءة مطفأة ⇒ مسار الإقفال كما كان');
  assert.deepEqual(E.opsrCloseWarn(org, { at: 0, lastAt: 5 }, '2026-11'), { n: 0, keys: [], rows: [], stale: true }, '(ب) المقابلة غير حالية ⇒ تنبيه «لم تُتحقق»');
  assert.equal(E.opsrCloseWarn(org, null, '2026-11').stale, true); assert.equal(E.opsrCloseWarn(org0(), null, '2026-11').stale, false, 'مطفأ ⇒ لا شيء');
  const src = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8'), lk = src.slice(src.indexOf('const doLock = async'), src.indexOf('const doUnlock = async'));
  assert.match(lk, /const ow = opsrCloseWarn\(org, opsrViewStats\(\), m\);/); assert.match(lk, /if \(ow\.n \|\| ow\.stale\)/); assert.match(lk, /if \(!window\.confirm\(q \+ /);
  assert.match(lk, /if \(!okA\) return say\('لم يُقفل: تعذّر تسجيل إقرارك في سجل التدقيق/, '(ج) تعذّر التدقيق ⇒ لا قفل');
  // v56.248: الإقرار في opsrAck (يستعمله القفل وإقفال السنة)، ومسار القفل: الموانع ثم الإقرار ثم الحفظ
  const dl = lk.slice(0, lk.indexOf('\n  };\n')); assert.ok(dl.indexOf('lockGate(m)') < dl.indexOf('await opsrAck(m)') && dl.indexOf('await opsrAck(m)') < dl.indexOf('await savePl'));
  assert.match(lk, /await logAudit\(\{ actionType: 'update', targetType: 'period_lock', targetId: 'opsRecords'/, 'الإقرار في سجل التدقيق');
  assert.ok(lk.indexOf('closeLockBlock') < lk.indexOf('opsrCloseWarn'), 'بعد قائمة الإقفال (lockGate) وقبل القفل — ولا يمنع');
  assert.match(src, /data-opsr-closewarn/);
});

test('(خلل قائم منذ v56.4) الدليل لأجهزة الفروع يحمل مفاتيح نسخ السجلات المحمية وحدها — منطقية، بلا مفتاح قراءة، ولا حقل آخر جديد', () => {
  const base = { company: { name: 'م' } };
  const d0 = E.dirOf(base);
  assert.deepEqual([d0.posRecords, d0.finRecords, d0.opsRecords], [{ on: false }, { on: false }, { inv: { on: false }, trs: { on: false }, hr: { on: false } }]);   // v56.78: + الخزينة — v56.83: + الموارد البشرية (on وحده)
  const full = { ...base, posRecords: { on: true, read: true, since: 'x', readSince: 'y', secret: 1 }, finRecords: { on: true, since: 'z' }, opsRecords: { inv: { on: 1, read: 'yes', since: 's', offAt: 'o' }, other: { on: true } },
    fdVoided: [{ key: 'pi_x' }] };
  const d = E.dirOf(full);
  // قرار المجلس: مفاتيح النسخ وحدها — لا أي مفتاح قراءة لأجهزة الفروع (القراءة للمركز حتى تُقاس)
  assert.deepEqual([d.posRecords, d.finRecords, d.opsRecords], [{ on: true }, { on: true }, { inv: { on: true }, trs: { on: false }, hr: { on: false } }]);
  assert.equal(d.fdVoided, undefined, 'لا قوائم');
  assert.equal(E.posrOn(d), true); assert.equal(E.fjOn(d), true); assert.equal(E.opsrOn(d), true);
  assert.equal(E.opsrReadOn(d), false); assert.equal(E.posrReadOn(d), false); assert.equal(E.finReadOn(d), false, 'لا قراءة من السجلات على أجهزة الفروع');
  assert.equal(E.opsrHook(d, { whMoves: [] }, { whMoves: [{ id: 'x' }] }), true, 'النسخ يعمل على جهاز الفرع');
  // الحقول الجديدة في الدليل ثلاثة فقط — والمفاتيح الأخرى لا تمر (since/readSince/offAt/other/fdVoided)
  const src0 = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), dirBody = src0.slice(src0.indexOf('function dirOf(org) {'), src0.indexOf('\n}\n', src0.indexOf('function dirOf(org) {')));
  assert.equal((dirBody.match(/dirRecSwitches/g) || []).length, 1); assert.doesNotMatch(dirBody, /org\.(posRecords|finRecords|opsRecords|fdVoided)/);
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), dir = src.slice(src.indexOf('const dirRecSwitches'), src.indexOf('function dirOf'));
  assert.match(dir, /return \{ posRecords: \{ on: b\(P\.on\) \}, finRecords: \{ on: b\(F\.on\) \}, opsRecords: \{ inv: \{ on: b\(I\.on\) \}, trs: \{ on: b\(T\.on\) \}, hr: \{ on: b\(H\.on\) \} \} \};/);   // v56.78 — v56.83: + الموارد البشرية (on وحده)
  assert.doesNotMatch(dir.slice(dir.indexOf('return')), /read/, 'لا مفتاح قراءة');
});

// ═══ ٦) بعد المراجعة المستقلة الثانية — قرارات المجلس (2026-11-29) ═══
test('(مراجعة ثانية ١) لا تجاوز للحد: تحميلان متتاليان على 3005 سجلًا بأوقات upd متباعدة ⇒ ناقص في المرتين، والتفعيل يُرفض في المرتين', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const store = new Map(), now = Date.now(), N = E.OPSR_WIN_CAP + 5;
  for (let i = 0; i < N; i++) store.set('whMoves_y' + i, { col: 'ops_rec', id: 'whMoves_y' + i, data: { kind: 'whMoves', branchId: 'b1', date: '2026-11-13', status: 'posted', upd: { ms: now - 864e5 + i * 1000, toMillis: () => now - 864e5 + i * 1000 } } });
  const { c, meter } = fakeSdk(store), raw = raw0(), rep = { all: E.opsrCompareAll(raw, recsOf(raw), LT), lt: LT };
  for (const opt of [undefined, undefined, { forceFull: true }]) {
    const w = await E.opsrWinLoad([], true, LT, c, opt);
    assert.equal(w.capped, true, 'ناقص في كل مرة'); assert.equal(E.opsrReadGate({ ...rep, win: w }).why, E.OPSR_CAP_MSG, 'التفعيل يُرفض');
  }
  assert.equal(Object.keys(mem).length ? JSON.parse(Object.values(mem)[0]) : null, null, 'لا علامة تزايدية للنافذة الناقصة');
  assert.ok(meter.reads >= 3 * E.OPSR_WIN_CAP, 'كل مرة قراءة كاملة (لا تزايدي صغير يخفي التجاوز)');
  const src = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(src, /opsrWinLoad\(\[\], true, lt, null, \{ forceFull: true \}\)/, 'فحص التفعيل بقراءة كاملة');
  delete globalThis.localStorage;
});

test('(مراجعة ثانية ٢ — t3) عنصر في النافذة يُطابَق بسجله بالمفتاح أيًّا كان تاريخ السجل: «في الطريق» أثره 29-10 والملف «مستلم» 02-11 ⇒ اختلاف حالة لا «بلا سجل»', async () => {
  const org = ON(org0()), raw = raw0();
  const sent = { id: 'wtr7', no: 'REQ-7', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 2, qtySent: 2, qtyRecv: 0 }], status: 'sent', at: '2026-10-28T07:00:00', sentDate: '2026-10-29' };
  const recv = { ...sent, status: 'received', lines: [{ itemId: 'i1', qtyReq: 2, qtySent: 2, qtyRecv: 2 }], receivedDate: '2026-11-02' };
  const r = { id: 'whTransfers_wtr7', ...E.recRecord(E.OPSR_SPECS.whTransfers, sent) };
  assert.equal(r.eff, '2026-10-29'); assert.equal(E.opsrWinDay('whTransfers', recv), '2026-11-02');
  const bl = { ...raw, whTransfers: [...raw.whTransfers, recv] };
  const out = E.opsrReadOps(org, bl, { ...winOf(raw), list: [...winOf(raw).list, r] });
  const t = out.ops.whTransfers.find(x => x.id === 'wtr7');
  assert.equal(t._opsrUnrec, undefined, 'ليس «بلا سجل»'); assert.equal(t._opsrStatusDiff, 'sent'); assert.equal(t.status, 'received', 'حالة الملف');
  assert.equal(out.view.extra, 0, 'سجل خارج النافذة لا يُعد زائدًا');
  // التحميل لا يجلبه (أثره قبل الإقفال) — التحقق الفردي بالمفتاح يجلبه قبل التصنيف، ويُعدّ في عدّاد القراءة
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: () => { } };
  const store = new Map([...recsOf(raw).filter(x => x.date > LT), r].map(x => [x.id, { col: 'ops_rec', id: x.id, data: x }]));
  const { c, meter } = fakeSdk(store);
  const W = await E.opsrWinLoad([], true, LT, c); assert.equal(W.list.some(x => x.id === 'whTransfers_wtr7'), false);
  const m0 = E.opsrReadMeter().total, g0 = meter.gets || 0;
  const V = await E.opsrWinVerify(bl, W, c);
  assert.equal(meter.gets - g0, 1, 'قراءة فردية واحدة بالمفتاح'); assert.equal(V.verified, 1); assert.equal(E.opsrReadMeter().total - m0, 1, 'في العدّاد');
  assert.ok(V.list.some(x => x.id === 'whTransfers_wtr7'));
  // والمطابقة/البوابة كذلك: «مختلف» لا «ناقص»
  const A3 = E.opsrCompareAll(bl, [...recsOf(raw), r], LT).whTransfers.open; assert.deepEqual([A3.missing.length, A3.differ.length, A3.extra.length], [0, 1, 0]);
  const o2 = E.opsrReadOps(org, bl, V); assert.equal(o2.ops.whTransfers.find(x => x.id === 'wtr7')._opsrStatusDiff, 'sent');
  // المزامنة التالية: السجل المجلوب يبقى (لا «بلا سجل» بعد أول تحقق)؛ اختلاف الحالة يُتحقق منه مرة واحدة (نمط v56.75)، ثم لا قراءة فردية
  const g1 = meter.gets, V2 = await E.opsrWinVerify(bl, await E.opsrWinLoad([], true, LT, c), c);
  assert.ok(V2.list.some(x => x.id === 'whTransfers_wtr7')); assert.ok(meter.gets - g1 <= 1);
  const g2 = meter.gets, V3 = await E.opsrWinVerify(bl, await E.opsrWinLoad([], true, LT, c), c);
  assert.ok(V3.list.some(x => x.id === 'whTransfers_wtr7')); assert.equal(meter.gets, g2, 'لا تحقق متكرر للحالة نفسها');
  assert.equal(E.opsrReadOps(org, bl, V3).ops.whTransfers.find(x => x.id === 'wtr7')._opsrUnrec, undefined);
  delete globalThis.localStorage;
});

test('(مراجعة ثانية ٤أ) تنبيه الإقفال يشمل: محتوى/بصمة الحركات المرحّلة، وزائد الأنواع المالية، والتحويل بلا سجل المُنشأ في فترة مقفلة', () => {
  const org = ON(org0()), raw = raw0();
  const bl = JSON.parse(JSON.stringify(raw)); bl.whMoves[1].qty = 21;   // حركة مرحّلة مختلفة المحتوى (11-03)
  const ghostM = { id: 'wm9', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'in', qty: 5, unitCost: 40, date: '2026-11-09', at: 'x' };
  const ghostW = { id: 'wrz', col: 'whMoves', whId: 'wh-b1', branchId: 'b1', by: 'x', at: 'x', date: '2026-11-09', lines: [], status: 'pending' };
  const trL = { id: 'wtr9', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 1, qtySent: 1, qtyRecv: 1 }], status: 'received', at: '2026-10-30T07:00:00', sentDate: '2026-11-10', receivedDate: '2026-11-10' };
  bl.whTransfers.push(trL);
  const W = { ...winOf(raw), list: [...winOf(raw).list, { id: 'whMoves_wm9', ...E.recRecord(E.OPSR_SPECS.whMoves, ghostM) }, { id: 'wasteRequests_wrz', ...E.recRecord(E.OPSR_SPECS.wasteRequests, ghostW) }] };
  const R = E.opsrReadOps(org, bl, W), w = E.opsrCloseWarn(org, { at: 1, ...R.view }, '2026-11');
  assert.deepEqual(w.keys.sort(), ['whMoves/wm1', 'whMoves/wm9', 'whTransfers/wtr9'], 'المرحّلة المختلفة + زائد مالي + تحويل بلا سجل — لا زائد الهدر (غير مالي)');
  assert.equal(w.stale, false);
});

test('(مراجعة ثانية ٥) البوابة ترفض غياب تاريخ الإقفال أيضًا — لا تجاوز بغياب rep.lt', () => {
  const raw = raw0(), all = E.opsrCompareAll(raw, recsOf(raw), LT);
  for (const lt of [undefined, null, '', '0000-00-00']) assert.equal(E.opsrReadGate({ all, lt }).why, E.OPSR_NOLOCK_MSG, String(lt));
  assert.equal(E.opsrReadGate({ all, lt: LT }).ok, true);
});

// ═══ ٧) المراجعة الأمنية الثالثة — قرار المجلس (2026-11-29، الخطة Spark) ═══
test('(مراجعة أمنية ثالثة ١) بعد تجاوز الحد يتوقف التحميل التلقائي: 5 حفظات متتالية ⇒ تحميل كامل واحد؛ تغيّر تاريخ الإقفال ⇒ تحميل جديد واحد؛ «إعادة المحاولة» ⇒ تحميل واحد', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const store = new Map(), N = E.OPSR_WIN_CAP + 5;
  for (let i = 0; i < N; i++) store.set('whMoves_z' + i, { col: 'ops_rec', id: 'whMoves_z' + i, data: { kind: 'whMoves', branchId: 'b1', date: '2026-11-14', status: 'posted', upd: { ms: i, toMillis: () => i } } });
  const { c, meter } = fakeSdk(store), raw = raw0(), loads = () => meter.log.filter(q => q.w.some(w => w[0] === 'date' || w[0] === 'eff')).length / 2;
  const first = await E.opsrAutoLoad(raw, [], true, LT, c);
  assert.equal(first.capped, true); assert.equal(E.opsrHalted(LT), true); assert.equal(loads(), 1);
  for (let i = 0; i < 5; i++) { const r = await E.opsrAutoLoad(raw, [], true, LT, c); assert.equal(r.halted, true, 'حفظ مخزون ' + (i + 1) + ': لا تحميل'); }
  assert.equal(loads(), 1, 'تحميل كامل واحد فقط');
  // تغيّر تاريخ الإقفال ⇒ نافذة جديدة: محاولة واحدة مسموحة (ما زالت تتجاوز الحد هنا ⇒ تتوقف من جديد)
  const r2 = await E.opsrAutoLoad(raw, [], true, '2026-11-01', c); assert.equal(r2.capped, true); assert.equal(loads(), 2);
  assert.equal((await E.opsrAutoLoad(raw, [], true, '2026-11-01', c)).halted, true); assert.equal(loads(), 2);
  // «إعادة المحاولة» من البطاقة ⇒ تحميل كامل واحد (forceFull)
  let kicked = 0; E.opsrOnKick(() => { kicked++; }); E.opsrRetry(); assert.equal(kicked, 1); E.opsrOnKick(null);
  const r3 = await E.opsrAutoLoad(raw, [], true, '2026-11-01', c); assert.equal(r3.capped, true); assert.equal(loads(), 3);
  assert.equal((await E.opsrAutoLoad(raw, [], true, '2026-11-01', c)).halted, true); assert.equal(loads(), 3, 'محاولة واحدة لكل ضغطة');
  // النافذة تصغر (أُقفل الشهر) ⇒ تعمل وتُلغى حالة التوقف
  const r4 = await E.opsrAutoLoad(raw, [], true, '2026-11-30', c); assert.equal(!!r4.capped, false); assert.equal(E.opsrHalted('2026-11-30'), false);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /finally \{ opsLast\.current = Date\.now\(\); \}/, 'كل محاولة تُحتسب في الحد الأدنى بين مزامنتين');
  assert.match(app, /const V = await opsrAutoLoad\(opsRawNow\.current \|\| \{\}, ctx\.myBrIds, ctx\.central, opsLt\);/);
  const sm = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(sm, /data-opsr-halt>[\s\S]*متوقف — تجاوز الحد[\s\S]*<OpsrRetryBtn say=\{say\} \/>/);
  // v56.79: الزر معطّل ما دام تحميل جاريًا (opsrBusy) — والنقر يرسل opsrRetry() مرة واحدة
  assert.match(sm, /function OpsrRetryBtn\(\{ say \}\) \{[\s\S]*opsrBusy\(\)[\s\S]*disabled=\{busy\}[\s\S]*opsrRetry\(\)[\s\S]*data-opsr-retry>\{busy \? 'جارٍ التحميل…' : 'إعادة المحاولة'\}/);
  delete globalThis.localStorage;
});

test('(مراجعة أمنية ثالثة ٢) السجلات المجلوبة بالمفتاح: تُمسح عند تغيّر تاريخ الإقفال أو الحساب، وتُحدَّث من التزايدي إن حمل upd أحدث', async () => {
  const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: () => { } };
  const org = ON(org0()), raw = raw0(), now = Date.now(), T = (m) => ({ ms: m, toMillis: () => m });
  const sent = { id: 'wtr6', no: 'REQ-6', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 2, qtySent: 2, qtyRecv: 0 }], status: 'sent', at: '2026-10-27T07:00:00', sentDate: '2026-10-28' };
  const recv = { ...sent, status: 'received', lines: [{ itemId: 'i1', qtyReq: 2, qtySent: 2, qtyRecv: 2 }], receivedDate: '2026-11-03' };
  const r0 = { id: 'whTransfers_wtr6', ...E.recRecord(E.OPSR_SPECS.whTransfers, sent), upd: T(now - 3 * 864e5) };
  const store = new Map([...recsOf(raw).filter(x => x.date > LT).map(x => ({ ...x, upd: T(now - 864e5) })), r0].map(x => [x.id, { col: 'ops_rec', id: x.id, data: x }]));
  const bl = { ...raw, whTransfers: [...raw.whTransfers, recv] };
  const { c, meter } = fakeSdk(store);
  let V = await E.opsrAutoLoad(bl, [], true, LT, c);
  assert.equal(E.opsrReadOps(org, bl, V).ops.whTransfers.find(x => x.id === 'wtr6')._opsrStatusDiff, 'sent', 'جُلب بالمفتاح');
  // تحديث السجل نفسه على الخادم (upd أحدث) وهو ما زال خارج النافذة بأثره — يصل في نتيجة التزايدي فيُحدَّث المجلوب
  const r1 = { ...r0, rev: 2, upd: T(now + 5000), status: 'sent', data: r0.data, note: 'x' };
  store.set(r0.id, { col: 'ops_rec', id: r0.id, data: r1 });
  const g0 = meter.gets || 0;
  V = await E.opsrAutoLoad(bl, [], true, LT, c);
  assert.equal(V.list.find(x => x.id === 'whTransfers_wtr6').note, 'x', 'حُدِّث من نتيجة التزايدي (upd أحدث)');
  assert.ok((meter.gets || 0) - g0 <= 1);
  // تغيّر تاريخ الإقفال ⇒ تُمسح، ثم عند العودة تُجلب من جديد بالمفتاح (لا تبقى «بلا سجل» بسبب ذاكرة التحقق)
  V = await E.opsrAutoLoad(bl, [], true, '2026-10-15', c);
  assert.ok(V.list.some(x => x.id === 'whTransfers_wtr6'), 'أثره 28-10 > 15-10: داخل النافذة الجديدة أصلًا');
  const g1 = meter.gets || 0;
  V = await E.opsrAutoLoad(bl, [], true, LT, c);
  assert.equal((meter.gets || 0) - g1, 1, 'المجلوب مُسح مع تغيّر الإقفال فجُلب من جديد مرة واحدة');
  assert.equal(E.opsrReadOps(org, bl, V).ops.whTransfers.find(x => x.id === 'wtr6')._opsrUnrec, undefined);
  // تغيّر الحساب ⇒ تُمسح
  const { c: c2, meter: m2 } = fakeSdk(store); c2.email = 'other@x.test';
  V = await E.opsrAutoLoad(bl, [], true, LT, c2);
  assert.equal(m2.gets, 1, 'حساب آخر: لا يرث السجلات المجلوبة — يجلبها بالمفتاح بنفسه');
  assert.ok(V.list.some(x => x.id === 'whTransfers_wtr6'));
  delete globalThis.localStorage;
});
