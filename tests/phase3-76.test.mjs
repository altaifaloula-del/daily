/**
 * v56.76 — المرحلة 3 الخطوة 3 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §2.3، §2.4، الملحق B، §3.1 الخطوة 1، صف A1-مخزون في §8.1):
 *   ١) جدول السياسات: OPSR_POLICY في App.jsx = opsPolicy() في firestore.rules وقواعد المنشآت حرفيًا، والأنواع من CORE_COLS/BR_COLS وطبقة A1.
 *   ٢) المطفأ (الافتراضي) ⇒ لا كتابة إطلاقًا (opsrHook)، والمحرك نفسه بالهللة.
 *   ٣) خطة النسخ عبر rec-core (recDiff/recPlan/recRecord): إنشاء، تعديل قبل الاعتماد، تخطٍّ بعده، إلغاء ما حُذف، وحركات البيع التلقائية لا تُنسخ.
 *   ٤) شكل ما يُكتب = حقول orShape في القواعد حرفيًا، والبصمة = sha256 لنص المحتوى (UTF-8).
 *   ٥) المطابقة (recCompare) والتشخيص، والنسخ والبذر على SDK وهمي: الدفعات وعدد الكتابات والقراءات لكل حفظ، والاسترداد، والفترة المفتوحة فقط.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { buildEngine } from './build-engine.mjs';
import { recPlan, recDiff } from '../rec-core.js';

let E;
before(async () => { E = await buildEngine(); });
const J = (x) => JSON.stringify(x);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
// opsPol(k) في القواعد: سطر لكل نوع «k == '<النوع>' ? { … } :» (فرع النوع وحده يُقيَّم — حد 1000 عملية)
const rulesPolicy = (file) => { const s = fs.readFileSync(file, 'utf8'), out = {};
  for (const m of s.matchAll(/^\s*k == '(\w+)' \? (\{.*\}) :$/gm)) out[m[1]] = JSON.parse(m[2].replace(/'/g, '"'));
  assert.ok(Object.keys(out).length, 'opsPol(k) في ' + file); return out; };
// v56.78: الإلزامي في orBase المشترك، والمسموح في orShape (الأنواع العامة)
const L = (s, fn, w) => JSON.parse(s.slice(s.indexOf('function ' + fn + '(')).match(w === 'hasOnly' ? /hasOnly\((\[[^\]]*\])\)/ : /hasAll\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));
const rulesShape = () => { const s = fs.readFileSync('firestore.rules', 'utf8'); return { only: L(s, 'orShape', 'hasOnly'), all: L(s, 'orBase', 'hasAll') }; };

// ── بيانات وهمية ──
const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }, { id: 'b2', name: 'الثاني', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', active: true }, { id: 'wh-b1', name: 'مستودع الأول', kind: 'branch', branchId: 'b1', parentId: 'wh-main', active: true }],
  items: [{ id: 'i1', name: 'لحم', unit: 'كجم', cost: 40, isActive: true }, { id: 'i2', name: 'طماطم', unit: 'كجم', cost: 4, isActive: true }], purchaseCfg: { perpetualFrom: '2020-01' } });
const ON = (o) => ({ ...o, opsRecords: { inv: { on: true, since: '2026-11-29T00:00:00Z' } } });
const ops0 = () => ({
  stockMoves: [{ id: 'sm1', date: '2026-11-02', itemId: 'i1', kind: 'in', qty: 10, unitCost: 40, whId: 'wh-main', by: 'م', at: '2026-11-02T08:00:00Z' }],
  whMoves: [{ id: 'wm1', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'in', qty: 20, unitCost: 4, date: '2026-11-03', at: '2026-11-03T09:00:00Z' },
    { id: 'wm2', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 5, date: '2026-11-04', grnRef: 'g1', at: '2026-11-04T09:00:00Z' },
    { id: 'sl_b1_2026-11-05_i1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -0.8, date: '2026-11-05', at: '2026-11-05T23:59:00', by: 'تلقائي', auto: true }],
  whTransfers: [{ id: 'wtr1', no: 'REQ-1', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 0, qtyRecv: 0 }], status: 'requested', requestedBy: 'خالد', at: '2026-11-06T07:00:00Z' }],
  wasteRequests: [{ id: 'wr1', col: 'whMoves', whId: 'wh-b1', branchId: 'b1', reason: 'expired', note: 'تالف', by: 'خالد', at: '2026-11-07T10:00:00Z', date: '2026-11-07', lines: [{ itemId: 'i2', qty: 2, val: 8 }], value: 8, photo: 'data:image/jpeg;base64,' + 'A'.repeat(6000), status: 'pending' }],
  countSessions: [{ id: 'cs1', whId: 'wh-b1', branchId: 'b1', col: 'whMoves', scope: 'all', date: '2026-11-08', countedBy: 'نورة', at: '2026-11-08T10:00:00Z', lines: [{ itemId: 'i2', c1: 17, final: 17, book: 18, cost: 4 }], status: 'submitted' }],
  stockCounts: [] });

/** SDK وهمي بطبقة قواعد مبسطة: الإنشاء على موجود مرفوض (rev ≠ old.rev + 1)، والتعديل لغير موجود not-found — كما يرد الخادم */
function fakeC(o = {}) {
  const st = { docs: new Map(o.docs || []), writes: 0, commits: 0, reads: 0, ops: [] };
  const val = (cur, d) => { const x = { ...(cur || {}) }; Object.entries(d).forEach(([k, v]) => { x[k] = v && v.__inc ? (Number(x[k]) || 0) + v.__inc : v && v.__ts ? 'T' : v; }); return x; };
  const apply = (op, r, d) => { if (op === 'set') { if (st.docs.has(r.id)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); st.docs.set(r.id, val(null, d)); }
    else { if (!st.docs.has(r.id)) throw Object.assign(new Error('nf'), { code: 'not-found' }); st.docs.set(r.id, val(st.docs.get(r.id), d)); } st.writes++; st.ops.push([op, r.id, d]); };
  const f = { db: {}, doc: (db, col, id) => ({ col, id }), serverTimestamp: () => ({ __ts: 1 }), increment: (n) => ({ __inc: n }),
    writeBatch: () => { const L = []; return { set: (r, d) => L.push(['set', r, d]), update: (r, d) => L.push(['update', r, d]),
      commit: async () => { st.commits++; if (o.batchFail || L.some(([op, r]) => (op === 'set') === st.docs.has(r.id))) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); L.forEach(([op, r, d]) => apply(op, r, d)); } }; },
    setDoc: async (r, d) => apply('set', r, d), updateDoc: async (r, d) => apply('update', r, d),
    getDoc: async (r) => { st.reads++; const v = st.docs.get(r.id); return { id: r.id, exists: () => !!v, data: () => v }; } };
  return { c: { f, email: 'u@test.com', role: 'branch_manager' }, st };
}
const recsOf = (st) => [...st.docs.entries()].map(([id, v]) => ({ id, ...v }));

// ═══ ١) جدول السياسات ═══
test('جدول السياسات: OPSR_POLICY = opsPolicy() في القواعد وقواعد المنشآت حرفيًا، والأنواع من المصفوفات القائمة وطبقة A1', () => {
  assert.deepEqual(rulesPolicy('firestore.rules'), E.OPSR_POLICY);
  assert.deepEqual(rulesPolicy('firestore.tenant.rules'), E.OPSR_POLICY);
  assert.deepEqual(Object.keys(E.OPSR_POLICY), E.OPSR_KINDS);
  E.OPSR_KINDS.forEach(k => { assert.ok(E.OPS_TIER.A1.includes(k), k + ' في A1'); const p = E.OPSR_POLICY[k];
    assert.ok(p.st.includes('void') && p.fz.every(s => p.st.includes(s)), k); assert.ok(E.CORE_COLS.includes(k) || E.BR_COLS.includes(k), k); });
  assert.equal(E.OPSR_POLICY.stockMoves.sc, 'central'); assert.ok(E.CORE_COLS.includes('stockMoves'), 'المستودع الرئيسي في الملف المركزي');
  E.OPSR_KINDS.filter(k => k !== 'stockMoves').forEach(k => { assert.ok(E.BR_COLS.includes(k)); assert.equal(E.OPSR_POLICY[k].sc, 'any'); });
  // قرار المالك 6: القفل على المالي فقط — الحركات والتحويلات مالية (تولّد قيود الجرد المستمر)، والطلبات والجلسات والسجل غير مالية
  assert.deepEqual(E.OPSR_KINDS.filter(k => E.OPSR_POLICY[k].fin), ['stockMoves', 'whMoves', 'whTransfers']);
  const r = rulesShape(); assert.ok(r.all.every(k => r.only.includes(k)));
  assert.equal(E.opsRecMirrorOf({}, 'whMoves').to, 'ops_rec'); assert.equal(E.opsRecMirrorOf({}, 'whMoves').on, false);
  assert.equal(E.opsRecMirrorOf(ON({}), 'countSessions').on, true); assert.equal(E.opsRecMirrorOf(ON({}), 'transfers').on, false, 'v56.78: الخزينة بمفتاحها المنفصل (trs) — مفتاح المخزون لا يشغّلها');
});

// ═══ ٢) المطفأ ═══
test('المطفأ (الافتراضي) ⇒ لا كتابة إطلاقًا، والمحرك نفسه بالهللة مطفأً ومفعّلًا', () => {
  const org = org0(), B = ops0(), A = { ...B, whMoves: [{ id: 'wm9', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'out', qty: -1, date: '2026-11-09', at: 'x' }, ...B.whMoves] };
  for (const g of [org, { ...org, opsRecords: { on: true } }, { ...org, opsRecords: { inv: {} } }, { ...org, opsRecords: { inv: { on: false } } }]) { assert.equal(E.opsrOn(g), false); assert.equal(E.opsrHook(g, B, A), false); }
  assert.equal(E.opsrHook(ON(org), B, A), true);
  assert.equal(E.opsrHook(ON(org), B, { ...B }), false, 'المصفوفات نفسها ⇒ لا شيء');
  assert.equal(E.opsrHook(ON(org), B, { ...B, transfers: [] }), false, 'مجموعة خارج النطاق');
  const acc = (g) => { const R = E.buildAccounting(g, A); return J({ e: R.entries, a: R.accounts, b: R.balanced }); };
  assert.equal(acc(ON(org)), acc(org), 'المحرك لا يقرأ المفتاح');
  const R = E.buildAccounting(org, A); assert.equal(R.balanced, true);
  const t = {}; R.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.ok(Object.values(t).reduce((a, b) => a + b, 0) === 0, 'الميزان متوازن بالهللة');
});

// ═══ ٣) خطة النسخ ═══
test('خطة النسخ عبر rec-core: إنشاء بالحالة من المصدر، حركات البيع التلقائية لا تُنسخ، والمحتوى = sha256 لنصه', () => {
  const { W, skip } = E.opsrPlan({}, ops0());
  assert.deepEqual(W.map(w => w.kind + ':' + w.op + ':' + w.x.id), ['stockMoves:create:sm1', 'whMoves:create:wm1', 'whMoves:create:wm2', 'whTransfers:create:wtr1', 'wasteRequests:create:wr1', 'countSessions:create:cs1']);
  assert.deepEqual(skip, []);
  const S = (k, x) => E.recRecord(E.OPSR_SPECS[k], x);
  const r1 = S('whMoves', ops0().whMoves[0]);
  assert.deepEqual(Object.keys(r1), ['kind', 'src', 'branchId', 'date', 'ym', 'status', 'data', 'digest']);
  assert.deepEqual({ ...r1, data: 0, digest: 0 }, { kind: 'whMoves', src: 'wm1', branchId: 'b1', date: '2026-11-03', ym: '2026-11', status: 'posted', data: 0, digest: 0 });
  assert.equal(r1.digest, sha(r1.data)); assert.equal(E.sha256Hex('هدر طماطم 😀'), sha('هدر طماطم 😀'), 'sha256 لنص UTF-8 — يطابق hashing.sha256 في القواعد');
  assert.equal(S('whMoves', ops0().whMoves[1]).status, 'active', 'شراء بلا تكلفة بعد ⇒ نشط (قبل الترحيل)');
  assert.equal(S('stockMoves', { ...ops0().stockMoves[0], branchId: 'b1' }).branchId, '', 'المستودع الرئيسي سجل مركزي');
  assert.equal(S('whTransfers', ops0().whTransfers[0]).date, '2026-11-06', 'التحويل: يوم إنشائه (ثابت)');
  const w = S('wasteRequests', ops0().wasteRequests[0]); assert.match(w.data, /"photo":"\[ملف\]"/, 'الصورة لا تُنسخ'); assert.ok(w.data.length < 1000);
  assert.equal(E.opsrKey('whMoves', 'a b'), 'whMoves_h_' + sha('a b').slice(0, 48), 'معرّف غير صالح ⇒ h_<sha256>');
  // بيانات تالفة تُتخطى بسبب — لا تُكتب
  const bad = E.opsrPlan({}, { whMoves: [{ id: 'x1', date: '2026-11', branchId: 'b1' }, { id: 'x2', date: '2026-11-03', branchId: 'b/1' }], whTransfers: [{ id: 't9', at: '2026-11-01T00:00:00Z', status: 'weird' }] });
  assert.equal(bad.W.length, 0); assert.deepEqual(bad.skip.map(s => s.why), ['id', 'id', 'id']);
});

test('قبل الاعتماد يتغير المحتوى، وبعده يُتخطى «frozen» (قرار المالك 4)، وما حُذف من الملف يُلغى بالحالة', () => {
  const B = ops0();
  const step = (b, a) => E.opsrPlan(b, a);
  // الشراء: تُكمل التكلفة عند ترحيل الاستلام ⇒ تعديل (نشط ← مرحّل)
  const A1 = { ...B, whMoves: B.whMoves.map(m => m.id === 'wm2' ? { ...m, unitCost: 41.5 } : m) };
  let p = step(B, A1); assert.deepEqual(p.W.map(w => w.op + ':' + w.x.id), ['upd:wm2']); assert.equal(E.recRecord(E.OPSR_SPECS.whMoves, p.W[0].x).status, 'posted');
  // تعديل حركة مرحّلة ⇒ تخطٍّ
  const A2 = { ...A1, whMoves: A1.whMoves.map(m => m.id === 'wm1' ? { ...m, qty: 21 } : m) };
  p = step(A1, A2); assert.equal(p.W.length, 0); assert.deepEqual(p.skip.map(s => s.id + ':' + s.why), ['whMoves_wm1:frozen']);
  // حركة البيع التلقائية تتغير مع كل بيع ⇒ لا شيء
  const A3 = { ...A1, whMoves: A1.whMoves.map(m => m.auto ? { ...m, qty: -1.6 } : m) }; p = step(A1, A3); assert.equal(p.W.length + p.skip.length, 0);
  // الحذف من الملف ⇒ إلغاء بالحالة (والتلقائي المحذوف لا شيء)
  const A4 = { ...A1, whMoves: A1.whMoves.filter(m => m.id !== 'wm1' && !m.auto) }; p = step(A1, A4); assert.deepEqual(p.W.map(w => w.op + ':' + w.x.id), ['void:wm1']);
  // التحويل: طلب ← صرف ← استلام تعديلات، ثم المستلم ثابت
  const t0 = B.whTransfers[0], t1 = { ...t0, status: 'sent', sentDate: '2026-11-07', lines: [{ ...t0.lines[0], qtySent: 3 }] }, t2 = { ...t1, status: 'received', receivedDate: '2026-11-08', lines: [{ ...t1.lines[0], qtyRecv: 2.5 }] };
  assert.deepEqual(step({ whTransfers: [t0] }, { whTransfers: [t1] }).W.map(w => w.op), ['upd']);
  assert.deepEqual(step({ whTransfers: [t1] }, { whTransfers: [t2] }).W.map(w => w.op), ['upd']);
  assert.deepEqual(step({ whTransfers: [t2] }, { whTransfers: [{ ...t2, recvNote: 'x' }] }).skip.map(s => s.why), ['frozen']);
  // الهدر والجرد: معلّق/مسلَّم ← معتمد تعديل، والمعتمد ثابت
  const w0 = B.wasteRequests[0], w1 = { ...w0, status: 'approved', decidedBy: 'ريم', decidedAt: '2026-11-08T10:00:00Z' };
  assert.deepEqual(step({ wasteRequests: [w0] }, { wasteRequests: [w1] }).W.map(w => w.op), ['upd']);
  assert.deepEqual(step({ wasteRequests: [w1] }, { wasteRequests: [{ ...w1, note: 'ب' }] }).skip.map(s => s.why), ['frozen']);
  const c0 = B.countSessions[0], c1 = { ...c0, status: 'approved', decidedBy: 'ريم' };
  assert.deepEqual(step({ countSessions: [c0] }, { countSessions: [c1] }).W.map(w => w.op), ['upd']);
  assert.deepEqual(step({ countSessions: [c1] }, { countSessions: [c1] }).W.length, 0);
  // rec-core بلا editable: السلوك القائم حرفيًا (تكافؤ v56.73)
  const legacy = { ok: () => true, data: (x) => J(x), state: (x) => x.s };
  assert.deepEqual(recPlan(legacy, recDiff(legacy, [{ id: 1, s: 'a' }], [{ id: 1, s: 'b', v: 2 }])).skip.map(s => s.why), ['content']);
  assert.deepEqual(recPlan({ ...legacy, mutable: true }, recDiff(legacy, [{ id: 1, s: 'a' }], [{ id: 1, s: 'b', v: 2 }])).upd.length, 1);
});

// ═══ ٤) الشكل ═══
test('ما يُكتب = حقول orShape في القواعد حرفيًا: الإنشاء (rev 1) والتعديل (increment) والإلغاء (voidData) — بلا حقل زائد ولا ناقص', () => {
  const { only, all } = rulesShape(), { c } = fakeC(), x = ops0().whMoves[0];
  const cr = E.opsrPayload(c, 'whMoves', 'create', x), up = E.opsrPayload(c, 'whMoves', 'upd', x), vo = E.opsrPayload(c, 'whMoves', 'void', x);
  assert.deepEqual(Object.keys(cr).filter(k => !only.includes(k)), []); assert.deepEqual(all.filter(k => !(k in cr)), [], 'كل الإلزامي عند الإنشاء');
  assert.equal(cr.rev, 1); assert.equal(cr.by, 'u@test.com'); assert.equal(cr.updBy, 'u@test.com'); assert.deepEqual(cr.at, { __ts: 1 }); assert.deepEqual(cr.upd, { __ts: 1 }); assert.equal(cr.cv, E.APP_CV);
  assert.ok(!('by' in up) && !('at' in up), 'المنشئ ووقته لا يُرسلان في التعديل'); assert.deepEqual(up.rev, { __inc: 1 });
  assert.deepEqual(Object.keys(vo).sort(), ['cv', 'rev', 'status', 'upd', 'updBy', 'voidData']); assert.equal(vo.status, 'void'); assert.match(JSON.parse(vo.voidData).why, /src-del/);
  assert.ok(E.APP_CV >= 567600, 'cv ≥ v56.76');
});

// ═══ ٥) المطابقة والنسخ والبذر على SDK وهمي ═══
test('النسخ على SDK وهمي: حفظ واحد = كتابة واحدة في دفعة بلا قراءة، والدفعات ≤ 50، والمطابقة نظيفة بعدها', async () => {
  const { c, st } = fakeC(), B = ops0();
  let r = await E.opsrMirror({}, B, c);
  assert.equal(r.writes, 6); assert.equal(r.commits, 1); assert.equal(st.reads, 0, 'لا قراءة من الجهاز في المسار السليم');
  const all = E.opsrCompareAll(B, recsOf(st), '2026-10-31');
  E.OPSR_KINDS.forEach(k => { assert.equal(all[k].ok, true, k); assert.equal(all[k].open.ok, true, k); });
  // حفظ عادي واحد: حركة صرف جديدة ⇒ كتابة واحدة ودفعة واحدة
  const A = { ...B, whMoves: [{ id: 'wm9', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'out', qty: -1, date: '2026-11-09', at: 'x' }, ...B.whMoves] };
  const w0 = st.writes, c0 = st.commits; r = await E.opsrMirror(B, A, c); assert.equal(st.writes - w0, 1); assert.equal(st.commits - c0, 1); assert.equal(st.reads, 0);
  // 120 حركة ⇒ 3 دفعات (50 + 50 + 20)
  const many = Array.from({ length: 120 }, (_, i) => ({ id: 'm' + i, whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'out', qty: -1, unitCost: 40, date: '2026-11-10', at: 'x' }));
  const k0 = st.commits; r = await E.opsrMirror(A, { ...A, whMoves: [...many, ...A.whMoves] }, c); assert.equal(r.ok, 120); assert.equal(st.commits - k0, 3);
  // التعديل يزيد rev بواحد، والإلغاء بالحالة
  const B2 = { ...A, whMoves: [...many, ...A.whMoves] }, A2 = { ...B2, whMoves: B2.whMoves.filter(m => m.id !== 'm0').map(m => m.id === 'wm2' ? { ...m, unitCost: 41 } : m) };
  r = await E.opsrMirror(B2, A2, c); assert.equal(r.ok, 2);
  assert.equal(st.docs.get('whMoves_wm2').rev, 2); assert.equal(st.docs.get('whMoves_wm2').status, 'posted');
  assert.equal(st.docs.get('whMoves_m0').status, 'void'); assert.equal(st.docs.get('whMoves_m0').rev, 2);
  const cmp = E.opsrCompare('whMoves', A2.whMoves, recsOf(st)); assert.equal(cmp.ok, true); assert.equal(cmp.voided, 1, 'الملغى لا يُعد زائدًا');
});

test('الاسترداد عند رفض الدفعة: الموجود بالمحتوى نفسه نجاح بلا كتابة، والتعديل لغير موجود إنشاء، والإلغاء لغير موجود لا شيء', async () => {
  const B = ops0(), { c, st } = fakeC({ batchFail: true });
  const x = B.whMoves[0], have = { ...E.recRecord(E.OPSR_SPECS.whMoves, x), rev: 1, by: 'a', at: 'T', updBy: 'a', upd: 'T', cv: 1 };
  st.docs.set('whMoves_wm1', have);
  const W = [{ kind: 'whMoves', op: 'create', x }, { kind: 'whMoves', op: 'upd', x: B.whMoves[1] }, { kind: 'whMoves', op: 'void', x: { ...x, id: 'gone1' } }];
  const r = await E.opsrExec(c, W);
  assert.deepEqual({ ok: r.ok, fail: r.fail, gone: r.gone }, { ok: 2, fail: 0, gone: 1 });
  assert.equal(st.docs.get('whMoves_wm1').rev, 1, 'لم يُكتب من جديد'); assert.equal(st.docs.get('whMoves_wm2').rev, 1, 'أُنشئ');
  assert.equal(st.reads, 3, 'قراءة واحدة لكل سجل في مسار الاسترداد فقط');
  // موجود بمحتوى مختلف وحالته مرحّلة: الإنشاء يتحول تعديلًا (والقواعد ترفضه إن كان ثابتًا — يُعدّ إخفاقًا هناك)
  const { c: c2, st: st2 } = fakeC(); st2.docs.set('whMoves_wm1', { ...have, digest: 'f'.repeat(64) });
  const r2 = await E.opsrExec(c2, [{ kind: 'whMoves', op: 'create', x }]); assert.equal(r2.ok, 1); assert.equal(st2.docs.get('whMoves_wm1').rev, 2);
});

test('المطابقة والتشخيص (قراءة فقط): ناقص · مختلف بحقوله · زائد، والفترة المفتوحة وحدها، وصفوف Excel', async () => {
  const B = ops0(), { c, st } = fakeC(); await E.opsrMirror({}, B, c);
  const recs = recsOf(st);
  const L = [...B.whMoves.map(m => m.id === 'wm1' ? { ...m, qty: 22 } : m), { id: 'wm7', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'out', qty: -1, unitCost: 40, date: '2026-10-15', at: 'x' }];
  const extra = { id: 'whMoves_zz', kind: 'whMoves', src: 'zz', branchId: 'b1', date: '2026-11-11', ym: '2026-11', status: 'posted', data: '{}', digest: sha('{}') };
  const cmp = E.opsrCompare('whMoves', L, [...recs, extra]);
  assert.deepEqual([cmp.missing.map(x => x.id), cmp.differ.map(x => x.id), cmp.extra.map(r => r.id), cmp.ok], [['wm7'], ['wm1'], ['whMoves_zz'], false]);
  const all = E.opsrCompareAll({ ...B, whMoves: L }, [...recs, extra], '2026-10-31');
  assert.deepEqual(all.whMoves.open.missing.map(x => x.id), [], 'المقفل (2026-10-15) خارج الفترة المفتوحة');
  const d = E.opsrDiffFields('whMoves', L, recs);
  assert.deepEqual(d.groups.map(g => [g.fields, g.n]), [[['qty'], 1]]); assert.equal(d.missing, 1);
  const st2 = recs.map(r => r.id === 'whMoves_wm2' ? { ...r, status: 'posted', digest: 'e'.repeat(64) } : r);
  const d2 = E.opsrDiffFields('whMoves', B.whMoves, st2); assert.deepEqual(d2.rows.map(r => r.fields), [['(digest)', '(status)']]);
  assert.deepEqual(E.opsrDiagRows({ whMoves: d }), [['حركات مستودعات الفروع', 'مختلف', 'wm1', '2026-11-03', 'b1', 'posted', 'posted', 'qty']]);
  assert.equal(E.opsrFieldAr('(status)'), 'الحالة');
});

test('نسخ القائم (البذر): الفترة المفتوحة فقط، والتلقائي والتالف لا يُكتبان، وإعادة البذر لا تكرر', async () => {
  const B = ops0(), L = [...B.whMoves, { id: 'old1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'in', qty: 1, unitCost: 1, date: '2026-09-30', at: 'x' }, { id: 'bad', date: 'x', branchId: 'b1' }];
  const { c, st } = fakeC();
  const r = await E.opsrSeed('whMoves', L, '2026-10-31', null, c);
  assert.deepEqual({ ok: r.ok, fail: r.fail, locked: r.locked, total: r.total }, { ok: 2, fail: 0, locked: 1, total: 3 });
  assert.deepEqual([...st.docs.keys()].sort(), ['whMoves_wm1', 'whMoves_wm2']);
  const w0 = st.writes; const r2 = await E.opsrSeed('whMoves', L, '2026-10-31', null, c); assert.equal(r2.ok, 2); assert.equal(st.writes, w0, 'الموجود بالمحتوى نفسه لا يُكتب');
  assert.equal(E.p3AtMs({ at: { toMillis: () => 5 }, upd: { toMillis: () => 9 } }), 9, 'المزامنة التزايدية على upd');
});

// ═══ ٦) المراجعة المستقلة (المحاسبية والأمنية) ═══
test('مراجعة: التحويل — date يوم إنشائه المحلي، eff الصرف ثم الاستلام ولا يرجع، sentH يُثبَّت عند الصرف، والانتقالات خارج الجدول تُتخطى', () => {
  const t0 = { id: 'wt1', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', status: 'requested', at: '2026-11-30T08:00:00Z', lines: [{ itemId: 'i1', qtyReq: 3, qtySent: 0, qtyRecv: 0 }] };
  const R = (x) => E.recRecord(E.OPSR_SPECS.whTransfers, x);
  const loc = (s) => { const d = new Date(s); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  assert.equal(R(t0).date, loc(t0.at), 'يوم العمل المحلي (isoD) لا قص UTC'); assert.equal(R(t0).eff, R(t0).date); assert.equal('sentH' in R(t0), false);
  const t1 = { ...t0, status: 'sent', sentDate: '2026-11-30', lines: [{ ...t0.lines[0], qtySent: 3 }] };
  const t2 = { ...t1, status: 'received', receivedDate: '2026-12-02', lines: [{ ...t1.lines[0], qtyRecv: 2.5 }] };
  assert.equal(R(t1).eff, '2026-11-30'); assert.equal(R(t2).eff, '2026-12-02', 'eff = الاستلام');
  assert.equal(R(t1).sentH, sha(J([['i1', 3]]))); assert.equal(R(t2).sentH, R(t1).sentH, 'الاستلام لا يغيّر بصمة المصروف');
  assert.deepEqual(E.opsrPlan({ whTransfers: [t1] }, { whTransfers: [t2] }).W.map(w => w.op), ['upd']);
  const t1b = { ...t1, lines: [{ ...t1.lines[0], qtySent: 4 }] };
  assert.deepEqual(E.opsrPlan({ whTransfers: [t1] }, { whTransfers: [t1b] }).skip.map(s => s.why), ['sentH'], 'تعديل المصروف بعد الصرف');
  assert.deepEqual(E.opsrPlan({ whTransfers: [t1] }, { whTransfers: [{ ...t1, status: 'requested' }] }).skip.map(s => s.why), ['transition'], 'sent ← requested ممنوع');
  assert.deepEqual(E.opsrPlan({ whTransfers: [t2] }, { whTransfers: [{ ...t2, status: 'sent' }] }).skip.map(s => s.why), ['frozen']);
  assert.equal(E.opsrUpdWhy('whTransfers', t1, { ...t1, sentDate: '2026-11-29' }), 'eff', 'eff لا يرجع');
  // التدفقات الفعلية في التطبيق كلها مسموحة
  const P = E.OPSR_POLICY;
  [['whTransfers', 'requested', 'sent'], ['whTransfers', 'requested', 'cancelled'], ['whTransfers', 'proposed', 'sent'], ['whTransfers', 'proposed', 'rejected'], ['whTransfers', 'proposed', 'cancelled'], ['whTransfers', 'sent', 'received'],
    ['wasteRequests', 'pending', 'approved'], ['wasteRequests', 'pending', 'rejected'], ['countSessions', 'recount', 'submitted'], ['countSessions', 'submitted', 'approved'], ['countSessions', 'submitted', 'rejected'], ['whMoves', 'active', 'posted']]
    .forEach(([k, a, b]) => assert.ok(P[k].tr[a].includes(b), k + ' ' + a + '→' + b));
  E.OPSR_KINDS.forEach(k => { P[k].fz.forEach(s => assert.deepEqual(P[k].tr[s], [], k + ' ' + s + ' ثابت')); assert.deepEqual(Object.keys(P[k].tr).sort(), P[k].st.filter(s => s !== 'void').sort()); });
});
test('مراجعة: الاستثناء التلقائي لحركات خصم المبيعات (sl_) وحدها، وأي حركة auto أخرى تُنسخ «نشطة»، والتواريخ المستحيلة تُرفض', () => {
  const sale = { id: 'sl_b1_2026-11-05_i1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -1, date: '2026-11-05', auto: true };
  const ret = { id: 'sl_b1_2026-11-05_w_r1_i1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'waste', qty: -1, date: '2026-11-05', auto: true };
  const other = { id: 'wm-auto1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'adjust', qty: 1, unitCost: 4, date: '2026-11-05', auto: true };
  const forged = { id: 'sl_b1_2026-11-05_x9', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -5, date: '2026-11-05', auto: true };
  const forgedKind = { ...sale, id: 'sl_b1_2026-11-05_i2', itemId: 'i2', kind: 'adjust' };
  const p = E.opsrPlan({}, { whMoves: [sale, ret, other, forged, forgedKind] });
  assert.deepEqual(p.W.map(w => w.x.id).sort(), ['sl_b1_2026-11-05_i2', 'sl_b1_2026-11-05_w_r1_i1', 'sl_b1_2026-11-05_x9', 'wm-auto1'], 'هدر المرتجع والمنتحل يُنسخان');
  assert.equal(E.opsrSaleAuto(ret), false, 'هدر مرتجع نقطة البيع يُنسخ'); assert.equal(E.opsrSaleAuto(forged), false); assert.equal(E.opsrSaleAuto(forgedKind), false);
  assert.equal(E.opsrSaleAuto({ ...sale, auto: 'yes' }), false); assert.equal(E.recRecord(E.OPSR_SPECS.whMoves, other).status, 'active');
  assert.equal(E.opsrSaleAuto(sale), true); assert.equal(E.opsrSaleAuto({ ...sale, auto: false }), false, 'sl_ بلا auto تُنسخ');
  for (const d of ['2026-13-01', '2026-00-10', '2026-11-32', '2026-11-00']) assert.equal(E.opsrOk('whMoves', { ...other, date: d }), false, d);
  assert.equal(E.opsrOk('whMoves', { ...other, date: '2026-12-31' }), true);
});

// ═══ ٧) قرارا المالك 2026-11-29 ═══
test('قرار المالك (أ) و(ب) في الجدول: فصل المهام للهدر والجرد، والإلغاء بعد الاعتماد لأربعة أدوار مركزية فقط', () => {
  const P = E.OPSR_POLICY;
  assert.deepEqual(E.OPSR_KINDS.filter(k => P[k].sod), ['wasteRequests', 'countSessions']);
  assert.deepEqual(E.OPSR_VOID_ROLES, ['system_admin', 'head_office', 'finance_department', 'general_management']);
  E.OPSR_KINDS.forEach(k => assert.deepEqual(P[k].vo, E.OPSR_VOID_ROLES, k));
  E.OPSR_VOID_ROLES.forEach(r => { assert.equal(E.ROLES[r].scope, 'all', r); assert.ok(r !== 'accountant_view'); });
  assert.equal(E.OPSR_SOD_MSG, 'لا يعتمد مُنشئ الطلب طلبه — يعتمده شخص آخر بالصلاحية'); assert.equal(E.OPSR_VOID_MSG, 'الإلغاء بعد الاعتماد للمركز — اطلب الإلغاء');
});
test('قرار المالك (ب) في مسار الحفظ (opsrVoidBlock): حذف أو تغيير حالة المعتمد/المرحّل لغير الأدوار الأربعة ⇒ مرفوض، وما قبل الاعتماد كما كان', () => {
  const B = ops0(), mv = B.whMoves[0], t = { id: 'wt9', branchId: 'b1', status: 'received', at: '2026-11-06T07:00:00Z', sentDate: '2026-11-06', receivedDate: '2026-11-07', lines: [{ itemId: 'i1', qtySent: 1, qtyRecv: 1 }] };
  const before = { ...B, whTransfers: [...B.whTransfers, t], wasteRequests: [{ ...B.wasteRequests[0], status: 'approved' }] };
  const del = { ...before, whMoves: before.whMoves.filter(m => m.id !== mv.id), whTransfers: before.whTransfers.filter(x => x.id !== 'wt9'), wasteRequests: [] };
  for (const role of ['cashier', 'branch_manager', 'regional_manager', 'cost_controller', 'accountant', 'accountant_view', undefined])
    assert.deepEqual(E.opsrVoidBlock(role, before, del).map(x => x.kind + ':' + x.id).sort(), ['wasteRequests:wr1', 'whMoves:wm1', 'whTransfers:wt9'], String(role));
  for (const role of E.OPSR_VOID_ROLES) assert.deepEqual(E.opsrVoidBlock(role, before, del), [], role);
  // ما قبل الاعتماد: حذف حركة نشطة أو إلغاء طلب تحويل وحذف حركات البيع التلقائية — مسموح للفرع
  const pre = { ...before, whMoves: before.whMoves.filter(m => m.id !== 'wm2' && !m.auto), whTransfers: before.whTransfers.map(x => x.id === 'wtr1' ? { ...x, status: 'cancelled' } : x) };
  assert.deepEqual(E.opsrVoidBlock('cashier', before, pre), []);
  assert.deepEqual(E.opsrVoidBlock('cashier', before, { ...before, whTransfers: before.whTransfers.map(x => x.id === 'wt9' ? { ...x, status: 'sent' } : x) }).map(x => x.id), ['wt9'], 'تغيير حالة المستلم');
  assert.deepEqual(E.opsrVoidBlock('cashier', before, before), []);
});
