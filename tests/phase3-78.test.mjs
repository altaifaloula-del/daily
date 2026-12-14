/**
 * v56.78 — المرحلة 3 الأولوية 4 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §2.3، §2.4، §3.1 الخطوة 1، §3.3 الأولوية 4، §3.4):
 *   نسخ موازٍ لسجلات الخزينة والرواتب إلى ops_rec بمكتبة v56.76 نفسها (opsrPlan/opsrExec/opsrCompare/opsrSeed)، بمفتاح منفصل org.opsRecords.trs.on مطفأ افتراضيًا.
 *   ١) جدول السياسات: OPST_POLICY في App.jsx = opsPolT(t) في firestore.rules وقواعد المنشآت حرفيًا، والنطاق من CORE_COLS/BR_COLS.
 *   ٢) المطفأ ⇒ لا كتابة إطلاقًا والمحرك نفسه بالهللة، ونسخ المخزون لا يتأثر.
 *   ٣) خطة النسخ لكل نوع: إنشاء، تعديل قبل الاعتماد، تخطٍّ بعده (frozen)، وإلغاء ما حُذف.
 *   ٤) الشكل والبصمة، ٥) الدفعات والاسترداد والبذر، ٦) المطابقة والتشخيص وExcel، ٧) لا استثناء تلقائي في الخزينة، ٨) مفاتيح الدليل لأجهزة الفروع.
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
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
// opsPolT(t) في القواعد: سطر لكل نوع «t == '<النوع>' ? { … } :»
const rulesPolicyT = (file) => { const s = fs.readFileSync(file, 'utf8'), out = {};
  for (const m of s.matchAll(/^\s*t == '(\w+)' \? (\{.*\}) :$/gm)) out[m[1]] = JSON.parse(m[2].replace(/'/g, '"'));
  assert.ok(Object.keys(out).length, 'opsPolT(t) في ' + file); return out; };
// v56.78: الإلزامي في orBase المشترك، والمسموح = orShape (العامة) ∪ orShapeDs (أمر الصرف)
const L = (s, fn, w) => JSON.parse(s.slice(s.indexOf('function ' + fn + '(')).match(w === 'hasOnly' ? /hasOnly\((\[[^\]]*\])\)/ : /hasAll\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));
const rulesShape = () => { const s = fs.readFileSync('firestore.rules', 'utf8'), g = L(s, 'orShape', 'hasOnly'), ds = L(s, 'orShapeDs', 'hasOnly');
  return { only: [...new Set([...g, ...ds])], all: L(s, 'orBase', 'hasAll'), gen: g, ds }; };

const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }, { id: 'b2', name: 'الثاني', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  employees: [{ id: 'e1', name: 'موظف', branchId: 'b1', baseSalary: 4000, isActive: true }], deliveryApps: [{ id: 'ap1', n: 'تطبيق' }] });
const ON = (o) => ({ ...o, opsRecords: { trs: { on: true, since: '2026-11-29T00:00:00Z' } } });
const ops0 = () => ({
  transfers: [{ id: 'tr1', closingId: 'c1', date: '2026-11-02', branchId: 'b1', branchName: 'الأول', amount: 1500, referenceNo: 'R1', status: 'pending' }],
  disbursements: [{ id: 'ds1', date: '2026-11-03', category: 'مصروفات إدارية', amount: 300, beneficiary: 'مورد', method: 'cash', by: 'م', byId: 'u1', createdAt: '2026-11-03T08:00:00Z' },
    { id: 'ds2', date: '2026-11-04', category: 'مصروفات إدارية', amount: 200, beneficiary: 'مورد', method: 'cash', by: 'م', byId: 'u1', createdAt: '2026-11-04T08:00:00Z', status: 'pending' }],
  advances: [{ id: 'ad1', employeeId: 'e1', employeeName: 'موظف', branchId: 'b1', branchName: 'الأول', type: 'advance', amount: 500, date: '2026-11-05', month: '2026-11', reason: 'سلفة', paymentMethod: 'cash' },
    { id: 'ad2', employeeId: 'e1', employeeName: 'موظف', branchId: 'b1', type: 'discipline_penalty', amount: 50, month: '2026-11', reason: 'جزاء' }],
  fixedExpenses: [{ id: 'fx1', branchId: 'b1', branchName: 'الأول', month: '2026-11', rentAmount: 3000, electricityBill: 400, waterBill: 50, internetBill: 100, otherBills: 0, isPaid: false }],
  ledgerEntries: [{ id: 'le1', partnerKey: 'emp:e1', date: '2026-11-28', month: '2026-11', kind: 'salary_accrual', desc: 'استحقاق راتب', src: 'salary', debit: 0, credit: 4000 }],
  closingInvPays: [{ id: 'cip1', refId: 'inv1', supplierId: 's1', amount: 120, date: '2026-11-06', by: 'م', at: '2026-11-06T09:00:00Z', fund: '1101' }],
  appSettlements: [{ id: 'as1', appId: 'ap1', date: '2026-11-07', deposit: 900, deductions: 100, note: '', by: 'م', createdAt: '2026-11-07T09:00:00Z' }],
  posShifts: [{ id: 'ps1', branchId: 'b1', dev: 'd1', devName: 'جهاز', openedAt: '2026-11-08T08:00:00Z', openedBy: 'ك', openingCash: 200, status: 'open', date: '2026-11-08' }],
  productSales: [{ id: 'psl1', branchId: 'b1', from: '2026-11-01', to: '2026-11-07', lines: [{ productId: 'p1', qty: 12 }], by: 'م', at: '2026-11-08T10:00:00Z' }] });

/** SDK وهمي (نمط phase3-76): الإنشاء على موجود مرفوض، والتعديل لغير موجود not-found */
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
  return { c: { f, email: 'u@test.com', role: 'head_office' }, st };
}
const recsOf = (st) => [...st.docs.entries()].map(([id, v]) => ({ id, ...v }));
const R = (k, x) => E.recRecord(E.OPST_SPECS[k], x);

// ═══ ١) جدول السياسات ═══
test('جدول السياسات: OPST_POLICY = opsPolT(t) في القواعد وقواعد المنشآت حرفيًا، والنطاق من الملف الذي يحمل المجموعة اليوم', () => {
  assert.deepEqual(rulesPolicyT('firestore.rules'), E.OPST_POLICY);
  assert.deepEqual(rulesPolicyT('firestore.tenant.rules'), E.OPST_POLICY);
  assert.deepEqual(Object.keys(E.OPST_POLICY), E.OPST_KINDS);
  assert.deepEqual(E.OPST_KINDS, ['transfers', 'disbursements', 'advances', 'fixedExpenses', 'ledgerEntries', 'closingInvPays', 'appSettlements', 'posShifts', 'productSales'], 'الأولوية 4 في §3.3 كاملة');
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPSR_KINDS.includes(k)), [], 'لا تداخل مع المخزون');
  E.OPST_KINDS.forEach(k => { const p = E.OPST_POLICY[k];
    assert.ok(E.OPS_TIER.A1.includes(k), k + ' في A1');
    // النطاق كما الملف: الملف المركزي ⇒ سجل مركزي (المركز والمدير وحدهما)، وملف الفرع ⇒ سجل الفرع
    assert.equal(p.sc, E.CORE_COLS.includes(k) ? 'central' : 'any', k); assert.ok(E.CORE_COLS.includes(k) !== E.BR_COLS.includes(k), k + ' في ملف واحد');
    assert.ok(p.st.includes('void') && p.fz.every(s => p.st.includes(s)), k);
    p.fz.forEach(s => assert.deepEqual(p.tr[s], [], k + ' ' + s + ' ثابت'));
    assert.deepEqual(Object.keys(p.tr).sort(), p.st.filter(s => s !== 'void').sort(), k);
    assert.deepEqual(p.vo, E.OPST_VOID_ROLES, k + ' (O2: قائمة الخزينة)'); assert.deepEqual(p.sh, [], k); assert.equal(p.sod, false, k);
    assert.equal(E.opsPolOf(k), p); });
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPST_POLICY[k].sc === 'central'), ['disbursements', 'advances', 'fixedExpenses', 'ledgerEntries', 'closingInvPays', 'appSettlements'], 'الرواتب والسلف والصرف مركزية');
  // المالي = ما يدخل buildAccounting اليوم (قرار المالك 6: القفل على المالي فقط)
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPST_POLICY[k].fin), ['transfers', 'disbursements', 'advances', 'ledgerEntries', 'closingInvPays', 'appSettlements']);
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPST_POLICY[k].ev), ['disbursements']);
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPST_POLICY[k].fz.length), ['transfers', 'disbursements', 'advances', 'ledgerEntries', 'closingInvPays', 'appSettlements', 'posShifts'], 'الثابت: «مستلم/مرحّل/مغلق» + v56.79 (O1) ثابتة بعد الإنشاء');
  // اعتماد أمر الصرف = canApproveJe بالأدوار (المنشئ لا يعتمد يبقى في التطبيق)
  const appr = Object.keys(E.ROLES).filter(r => E.canApproveJe({ role: r, id: 'x' }, null));
  assert.deepEqual([...E.OPST_DS_APPROVERS].sort(), appr.sort()); assert.deepEqual(JSON.parse(fs.readFileSync('firestore.rules', 'utf8').match(/function dsApprovers\(\) \{ return (\[[^\]]*\]); \}/)[1].replace(/'/g, '"')), E.OPST_DS_APPROVERS, 'dsApprovers() في القواعد');
  assert.equal(E.OPST_POLICY.disbursements.apr, 'roles'); assert.equal(E.OPST_POLICY.transfers.apr, 'central');
  // قرار المالك (O2): الإلغاء بعد الثبات للمالك والمالية والإدارة العليا — لا المكتب الرئيسي؛ والمخزون على أدواره الأربعة
  assert.deepEqual(E.OPST_VOID_ROLES, ['system_admin', 'finance_department', 'general_management']); assert.ok(!E.OPST_VOID_ROLES.includes('head_office'));
  assert.deepEqual(E.OPSR_VOID_ROLES, ['system_admin', 'head_office', 'finance_department', 'general_management']);
  assert.deepEqual(E.OPST_KINDS.filter(k => E.opsrAmtH(k, { amount: 1 }) != null), ['disbursements'], '(O4 ب) المبلغ بالهللات لأمر الصرف');
  // (O3) أدوار القراءة الحساسة = trsReaders() في القواعد حرفيًا، وكلها نطاق «all» عدا مراقب التكاليف
  const tr = fs.readFileSync('firestore.rules', 'utf8').match(/function trsReaders\(\) \{ return (\[[^\]]*\]); \}/);
  assert.deepEqual(JSON.parse(tr[1].replace(/'/g, '"')), E.OPST_READ_ROLES);
  assert.deepEqual(Object.keys(E.ROLES).filter(r => E.ROLES[r].scope === 'all' && !E.OPST_READ_ROLES.includes(r)), ['head_office', 'cost_controller'], 'تأكيد المالك: لا المكتب الرئيسي ولا مراقب التكاليف');
  assert.deepEqual(E.OPST_SENS, E.OPST_KINDS.filter(k => E.OPST_POLICY[k].sc === 'central'));
  const sensR = fs.readFileSync('firestore.rules', 'utf8').match(/&& \(!\(d\.kind in (\[[^\]]*\])\)/); assert.deepEqual(JSON.parse(sensR[1].replace(/'/g, '"')), E.OPST_SENS);
  const r = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(r, /function orApr\(m, adm, p, d, o\) \{\n(\s*\/\/[^\n]*\n)?\s*return !\(d\.status in p\.fz\)/, 'الثابت = p.fz (للهدر والجرد [approved, rejected] كما كان)');
  assert.deepEqual(E.OPSR_POLICY.wasteRequests.fz, ['approved', 'rejected']); assert.deepEqual(E.OPSR_POLICY.countSessions.fz, ['approved', 'rejected']);
  assert.match(r, /      opsPolT\(k\); \}\n/, 'opsPol يحيل لجدول الخزينة بعد أنواع المخزون (فرع النوع وحده يُقيَّم)');
});

// ═══ ٢) المطفأ ═══
test('المطفأ (الافتراضي) ⇒ لا كتابة إطلاقًا، ومفتاح المخزون لا يشغّل الخزينة، والمحرك نفسه بالهللة', () => {
  const org = org0(), B = ops0(), A = { ...B, advances: [{ id: 'ad9', employeeId: 'e1', type: 'advance', amount: 10, date: '2026-11-09', month: '2026-11' }, ...B.advances] };
  for (const g of [org, { ...org, opsRecords: { on: true } }, { ...org, opsRecords: { trs: {} } }, { ...org, opsRecords: { trs: { on: false } } }, { ...org, opsRecords: { inv: { on: true, read: true } } }]) {
    assert.equal(E.opstOn(g), false); assert.equal(E.opstHook(g, B, A), false); }
  assert.equal(E.opstHook(ON(org), B, A), true);
  assert.equal(E.opstHook(ON(org), B, { ...B }), false, 'المصفوفات نفسها ⇒ لا شيء');
  assert.equal(E.opstHook(ON(org), B, { ...B, whMoves: [] }), false, 'المخزون خارج مفتاح الخزينة');
  assert.equal(E.opsrHook({ opsRecords: { inv: { on: true } } }, B, A), false, 'ومفتاح المخزون لا ينسخ الخزينة');
  assert.deepEqual(E.opsrPlan(B, A), { W: [], skip: [] }, 'خطة المخزون الافتراضية لا تمس أنواع الخزينة');
  const acc = (g) => { const R = E.buildAccounting(g, A); return J({ e: R.entries, a: R.accounts, b: R.balanced }); };
  assert.equal(acc(ON(org)), acc(org), 'المحرك لا يقرأ المفتاح');
  const RA = E.buildAccounting(org, A); assert.equal(RA.balanced, true);
  const t = {}; RA.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
  assert.equal(Object.values(t).reduce((a, b) => a + b, 0), 0, 'الميزان متوازن بالهللة');
  // مسار الحفظ: النسخ بالخلفية بعد نجاح الحفظ وتحت المفتاح وحده
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /if \(ok && opstHook\(orgNow\.current, otB, otA\)\) opstQueue\(otB, otA\);/);
  assert.equal((src.match(/opstQueue\(/g) || []).length, 1, 'استدعاء واحد فقط — بعد نجاح الحفظ');
});

// ═══ ٣) خطة النسخ لكل نوع ═══
test('خطة النسخ: إنشاء كل الأنواع بالحالة من المصدر، والمركزي فرعه "" ولو حمل المصدر فرعًا، والتواريخ كما يقيّدها المحرك', () => {
  const { W, skip } = E.opstPlan({}, ops0());
  assert.deepEqual(W.map(w => w.kind + ':' + w.op + ':' + w.x.id), ['transfers:create:tr1', 'disbursements:create:ds1', 'disbursements:create:ds2', 'advances:create:ad1', 'advances:create:ad2',
    'fixedExpenses:create:fx1', 'ledgerEntries:create:le1', 'closingInvPays:create:cip1', 'appSettlements:create:as1', 'posShifts:create:ps1', 'productSales:create:psl1']);
  assert.deepEqual(skip, []);
  const O = ops0();
  assert.deepEqual({ ...R('transfers', O.transfers[0]), data: 0, digest: 0 }, { kind: 'transfers', src: 'tr1_20261102', branchId: 'b1', date: '2026-11-02', ym: '2026-11', status: 'pending', data: 0, digest: 0 });
  assert.equal(R('disbursements', O.disbursements[0]).status, 'posted', 'أمر صرف قديم بلا حالة = مرحّل (dsLive)');
  assert.equal(R('disbursements', O.disbursements[0]).branchId, '');
  assert.equal(R('advances', O.advances[0]).branchId, '', 'السلفة مركزية ولو حملت فرع الموظف — لا تقرؤها الفروع');
  assert.equal(R('advances', O.advances[0]).status, 'fixed', 'v56.79 (O1): السلفة النقدية ثابتة'); assert.equal(R('advances', O.advances[1]).status, 'active', 'والجزاء نشط');
  assert.equal(R('advances', O.advances[1]).date, '2026-11-15', 'سلفة بلا تاريخ ⇒ منتصف شهرها كالمحرك');
  assert.equal(R('fixedExpenses', O.fixedExpenses[0]).date, '2026-11-01');
  assert.equal(R('productSales', O.productSales[0]).date, '2026-11-07', 'نهاية الفترة (to)');
  assert.equal(R('productSales', O.productSales[0]).branchId, 'b1');
  assert.equal(R('posShifts', { ...O.posShifts[0], date: undefined }).date, R('posShifts', O.posShifts[0]).date, 'الوردية بلا date ⇒ يوم فتحها');
  E.OPST_KINDS.forEach(k => { const r = R(k, O[k][0]); assert.equal('eff' in r, k === 'disbursements', k); assert.equal('sentH' in r, false); });
  // بيانات تالفة تُتخطى بسبب
  const bad = E.opstPlan({}, { transfers: [{ id: 't9', date: '2026-11', branchId: 'b1', status: 'pending' }, { id: 't8', date: '2026-11-02', branchId: 'b1', status: 'weird' }], posShifts: [{ id: 's9', branchId: 'b/1', date: '2026-11-02', status: 'open' }], ledgerEntries: [{ date: '2026-11-02' }] });
  assert.equal(bad.W.length, 0); assert.deepEqual(bad.skip.map(s => s.why), ['id', 'id', 'id', 'id']);
});

test('لكل نوع: تعديل قبل الاعتماد، تخطٍّ «frozen» بعده، والإلغاء بالحالة لما حُذف من الملف', () => {
  const B = ops0(), P = (b, a) => E.opstPlan(b, a);
  const ops = (p) => p.W.map(w => w.op + ':' + w.x.id), why = (p) => p.skip.map(s => s.id + ':' + s.why);
  // التوريد: معلّق ← مستلم تعديل، والمستلم ثابت، والمعلّق المحذوف (إعادة ترحيل الإغلاق) يُلغى
  const t0 = B.transfers[0], t1 = { ...t0, status: 'received', receivedBy: 'ر', receivedAt: '2026-11-03T10:00:00Z' };
  assert.deepEqual(ops(P({ transfers: [t0] }, { transfers: [t1] })), ['upd:tr1']);
  assert.deepEqual(why(P({ transfers: [t1] }, { transfers: [{ ...t1, status: 'rejected' }] })), ['transfers_tr1_20261102:frozen'], 'رفض الإغلاق بعد استلام توريده');
  assert.deepEqual(ops(P({ transfers: [t0] }, { transfers: [{ ...t0, status: 'rejected' }] })), ['upd:tr1']);
  assert.deepEqual(ops(P({ transfers: [t0] }, { transfers: [{ ...t0, id: 'tr2' }] })), ['create:tr2', 'void:tr1'], 'إعادة ترحيل الإغلاق: توريد جديد وإلغاء القديم');
  // أمر الصرف: معلّق (تسليم النقد) ← مرحّل؛ المرحّل ثابت؛ المرفوض يُكمَّل بالاسترداد
  const d0 = B.disbursements[1], d1 = { ...d0, cashAt: '2026-11-04', cashBy: 'م' }, d2 = { ...d1, status: 'posted', approvedBy: 'ع', approvedAt: '2026-11-05T09:00:00Z', postDate: '2026-11-05' };
  assert.deepEqual(ops(P({ disbursements: [d0] }, { disbursements: [d1] })), ['upd:ds2']);
  assert.deepEqual(ops(P({ disbursements: [d1] }, { disbursements: [d2] })), ['upd:ds2']);
  assert.deepEqual(why(P({ disbursements: [d2] }, { disbursements: [{ ...d2, amount: 1 }] })), ['disbursements_ds2_20261104:frozen']);
  const rj = { ...d1, status: 'rejected', rejectedBy: 'ع', rejectedAt: '2026-11-05T09:00:00Z' };
  assert.deepEqual(ops(P({ disbursements: [d1] }, { disbursements: [rj] })), ['upd:ds2']);
  assert.deepEqual(ops(P({ disbursements: [rj] }, { disbursements: [{ ...rj, recAt: '2026-11-06', recBy: 'م' }] })), ['upd:ds2'], 'استرداد نقد المرفوض');
  assert.deepEqual(why(P({ disbursements: [rj] }, { disbursements: [{ ...rj, status: 'posted' }] })), ['disbursements_ds2_20261104:transition']);
  // النشط (ما لا حالة له): يتعدّل ويُلغى (الالتزامات، مبيعات المنتجات، والخصم/الجزاء قبل صرف شهره)
  for (const k of ['advances', 'fixedExpenses', 'productSales']) {
    const x = k === 'advances' ? B[k][1] : B[k][0], y = { ...x, note2: 'تعديل' };
    assert.deepEqual(ops(P({ [k]: [x] }, { [k]: [y] })), ['upd:' + x.id], k + ' تعديل');
    assert.deepEqual(ops(P({ [k]: [x] }, { [k]: [] })), ['void:' + x.id], k + ' حذف ⇒ إلغاء');
  }
  // v56.79 (O1): الثابت بعد الإنشاء — التعديل يُتخطى (القواعد ترفضه)، والحذف/الإلغاء إلغاء
  for (const k of ['advances', 'ledgerEntries', 'closingInvPays', 'appSettlements']) {
    const x = B[k][0], y = { ...x, note2: 'تعديل' };
    assert.deepEqual(ops(P({ [k]: [x] }, { [k]: [y] })), [], k + ' لا تعديل');
    assert.equal(P({ [k]: [x] }, { [k]: [y] }).skip.length, 1, k + ' تخطٍّ');
    assert.deepEqual(ops(P({ [k]: [x] }, { [k]: [] })), ['void:' + x.id], k + ' حذف ⇒ إلغاء');
    assert.deepEqual(ops(P({ [k]: [x] }, { [k]: [{ ...x, status: 'void', voidBy: 'م', voidAt: '2026-11-20T08:00:00Z', voidReason: 'خطأ في الإدخال' }] })), ['void:' + x.id], k + ' إلغاء O1 ⇒ إلغاء السجل');
  }
  // الوردية: مفتوحة ← مغلقة، والمغلقة ثابتة
  const s0 = B.posShifts[0], s1 = { ...s0, status: 'closed', closedAt: '2026-11-08T22:00:00Z', expected: 900, counted: 900, diff: 0 };
  assert.deepEqual(ops(P({ posShifts: [s0] }, { posShifts: [s1] })), ['upd:ps1']);
  assert.deepEqual(why(P({ posShifts: [s1] }, { posShifts: [{ ...s1, counted: 1 }] })), ['posShifts_ps1_20261108:frozen']);
  assert.deepEqual(why(P({ posShifts: [s1] }, { posShifts: [{ ...s1, status: 'open' }] })), ['posShifts_ps1_20261108:frozen']);
  assert.deepEqual(ops(P({ posShifts: [s1] }, { posShifts: [] })), ['void:ps1'], 'الحذف إلغاء (القواعد: لأدوار الإلغاء الأربعة)');
  // التدفقات الفعلية كلها ضمن الجدول
  const T = E.OPST_POLICY;
  [['transfers', 'pending', 'received'], ['transfers', 'pending', 'rejected'], ['disbursements', 'pending', 'posted'], ['disbursements', 'pending', 'rejected'], ['disbursements', 'pending', 'withdrawn'],
    ['disbursements', 'pending', 'pending'], ['disbursements', 'rejected', 'rejected'], ['disbursements', 'withdrawn', 'withdrawn'], ['posShifts', 'open', 'closed'], ['advances', 'active', 'active']]
    .forEach(([k, a, b]) => assert.ok(T[k].tr[a].includes(b), k + ' ' + a + '→' + b));
});

test('أمر الصرف eff: آخر يوم أثر (التسليم، الاعتماد/الرفض/السحب، الاسترداد) — لا يرجع للخلف ولا يسبق تاريخه', () => {
  const d0 = { id: 'd', date: '2026-11-10', status: 'pending', amount: 1 };
  assert.equal(E.opsrEff('disbursements', d0), '2026-11-10');
  assert.equal(E.opsrEff('disbursements', { ...d0, cashAt: '2026-11-12' }), '2026-11-12');
  assert.equal(E.opsrEff('disbursements', { ...d0, cashAt: '2026-11-09' }), '2026-11-10', 'لا يسبق تاريخ الأمر');
  assert.equal(E.opsrEff('disbursements', { ...d0, status: 'posted', postDate: '2026-12-02', approvedAt: '2026-12-02T08:00:00' }), '2026-12-02', 'الاعتماد بعد إقفال شهر الأمر');
  assert.equal(E.opsrEff('disbursements', { ...d0, status: 'rejected', rejectedAt: '2026-12-01T08:00:00', recAt: '2026-12-03' }), '2026-12-03');
  assert.equal(E.opsrEff('disbursements', { ...d0, postDate: 'x' }), '2026-11-10', 'قيمة غير صالحة تُهمل');
  assert.equal(E.opsrUpdWhy('disbursements', { ...d0, cashAt: '2026-11-12' }, { ...d0 }), 'eff', 'حذف حقل أثر ⇒ eff يرجع ⇒ تخطٍّ');
  assert.equal(E.opsrEff('transfers', { id: 't', date: '2026-11-10', status: 'received' }), null, 'التوريد بلا eff');
});

// ═══ ٤) الشكل والبصمة ═══
test('ما يُكتب = حقول orShape حرفيًا لكل نوع، والبصمة = sha256 لنص المحتوى (UTF-8)', () => {
  const { only, all } = rulesShape(), { c } = fakeC(), O = ops0();
  E.OPST_KINDS.forEach(k => { const x = O[k][0];
    const cr = E.opsrPayload(c, k, 'create', x), up = E.opsrPayload(c, k, 'upd', x), vo = E.opsrPayload(c, k, 'void', x);
    assert.deepEqual(Object.keys(cr).filter(f => !only.includes(f)), [], k); assert.deepEqual(all.filter(f => !(f in cr)), [], k + ' كل الإلزامي');
    assert.equal(cr.rev, 1); assert.equal(cr.by, 'u@test.com'); assert.equal(cr.cv, E.APP_CV); assert.equal(cr.digest, sha(cr.data), k + ' البصمة');
    assert.equal(cr.data, JSON.stringify(x), k + ' المحتوى كما في الملف');
    assert.ok(!('by' in up) && !('at' in up)); assert.deepEqual(up.rev, { __inc: 1 });
    assert.deepEqual(Object.keys(vo).sort(), ['cv', 'rev', 'status', 'upd', 'updBy', 'voidData']); });
  assert.ok(E.APP_CV >= 567800, 'cv ≥ v56.78'); assert.match(E.APP_VER, /^v56\.\d+/);   // v56.80: لا يُقيَّد برقم الإصدار التالي
  const ar = { ...O.advances[0], reason: 'سلفة طارئة — 😀' }; assert.equal(R('advances', ar).digest, sha(JSON.stringify(ar)));
  assert.equal(E.opsrKeyOf('ledgerEntries', { id: 'a b', date: '2026-11-02' }), 'ledgerEntries_h_' + sha('a b').slice(0, 48) + '_20261102');
  assert.equal(E.opsrKeyOf('ledgerEntries', { id: 'x'.repeat(105), date: '2026-11-02' }), 'ledgerEntries_h_' + sha('x'.repeat(105) + '|20261102').slice(0, 48), 'الأطول من 110 ⇒ بصمة المعرّف والتاريخ');
  assert.equal(E.opsrKeyOf('whMoves', { id: 'wm1', date: '2026-11-02' }), 'whMoves_wm1', 'مفتاح المخزون بلا تغيير');
});

// ═══ ٥) النسخ والاسترداد والبذر على SDK وهمي ═══
test('النسخ: حفظ واحد = كتابة واحدة بلا قراءة، والدفعات ≤ 50 (120 ⇒ 3)، والتعديل rev+1، والإلغاء بالحالة، والمطابقة نظيفة', async () => {
  const { c, st } = fakeC(), B = ops0();
  let r = await E.opstMirror({}, B, c);
  assert.equal(r.writes, 11); assert.equal(r.commits, 1); assert.equal(st.reads, 0);
  const all = E.opstCompareAll(B, recsOf(st), '2026-10-31');
  E.OPST_KINDS.forEach(k => { assert.equal(all[k].ok, true, k); assert.equal(all[k].open.ok, true, k); });
  const A = { ...B, advances: [{ id: 'ad9', employeeId: 'e1', type: 'advance', amount: 10, date: '2026-11-09', month: '2026-11' }, ...B.advances] };
  const w0 = st.writes, c0 = st.commits; await E.opstMirror(B, A, c); assert.equal(st.writes - w0, 1); assert.equal(st.commits - c0, 1); assert.equal(st.reads, 0);
  // 120 قيد رواتب (مسير شهر) ⇒ 3 دفعات
  const many = Array.from({ length: 120 }, (_, i) => ({ id: 'lm' + i, partnerKey: 'emp:e' + i, date: '2026-11-28', month: '2026-11', kind: 'salary_accrual', src: 'salary', debit: 0, credit: 1000 }));
  const k0 = st.commits; r = await E.opstMirror(A, { ...A, ledgerEntries: [...many, ...A.ledgerEntries] }, c); assert.equal(r.ok, 120); assert.equal(st.commits - k0, 3);
  const B2 = { ...A, ledgerEntries: [...many, ...A.ledgerEntries] }, A2 = { ...B2, ledgerEntries: B2.ledgerEntries.filter(x => x.id !== 'lm0'), transfers: B2.transfers.map(t => ({ ...t, status: 'received' })) };
  r = await E.opstMirror(B2, A2, c); assert.equal(r.ok, 2);
  assert.equal(st.docs.get('transfers_tr1_20261102').rev, 2); assert.equal(st.docs.get('transfers_tr1_20261102').status, 'received');
  assert.equal(st.docs.get('ledgerEntries_lm0_20261128').status, 'void'); assert.match(JSON.parse(st.docs.get('ledgerEntries_lm0_20261128').voidData).why, /src-del/);
  const cmp = E.opsrCompare('ledgerEntries', A2.ledgerEntries, recsOf(st)); assert.equal(cmp.ok, true); assert.equal(cmp.voided, 1);
  assert.equal(E.opstState().ok, 134, 'عدّاد الجلسة للخزينة منفصل'); assert.equal(E.opsrState().ok, 0, 'ولا يمس عدّاد المخزون');
});

test('الاسترداد عند رفض الدفعة: الموجود بالمحتوى نفسه نجاح بلا كتابة، والتعديل لغير موجود إنشاء، والإلغاء لغير موجود لا شيء', async () => {
  const B = ops0(), { c, st } = fakeC({ batchFail: true });
  const x = B.advances[0], have = { ...R('advances', x), rev: 1, by: 'a', at: 'T', updBy: 'a', upd: 'T', cv: 1 };
  st.docs.set('advances_ad1_20261105', have);
  const W = [{ kind: 'advances', op: 'create', x }, { kind: 'disbursements', op: 'upd', x: B.disbursements[1] }, { kind: 'posShifts', op: 'void', x: { ...B.posShifts[0], id: 'gone1' } }];
  const r = await E.opsrExec(c, W);
  assert.deepEqual({ ok: r.ok, fail: r.fail, gone: r.gone }, { ok: 2, fail: 0, gone: 1 });
  assert.equal(st.docs.get('advances_ad1_20261105').rev, 1, 'لم يُكتب من جديد'); assert.equal(st.docs.get('disbursements_ds2_20261104').rev, 1, 'أُنشئ');
  assert.equal(st.docs.get('disbursements_ds2_20261104').eff, '2026-11-04'); assert.equal(st.docs.get('disbursements_ds2_20261104').amtH, 20000, '(O4 ب) المبلغ بالهللات');
  assert.equal(st.reads, 3);
});

test('نسخ القائم (البذر): الفترة المفتوحة فقط لكل نوع، والتالف لا يُكتب، وإعادة البذر لا تكرر', async () => {
  const { c, st } = fakeC();
  const L = [...ops0().advances, { id: 'old1', employeeId: 'e1', type: 'advance', amount: 1, date: '2026-09-30', month: '2026-09' }, { id: 'bad', month: 'x' }];
  const r = await E.opsrSeed('advances', L, '2026-10-31', null, c);
  assert.deepEqual({ ok: r.ok, fail: r.fail, locked: r.locked, total: r.total }, { ok: 2, fail: 0, locked: 1, total: 3 });
  assert.deepEqual([...st.docs.keys()].sort(), ['advances_ad1_20261105', 'advances_ad2_20261115']);
  const w0 = st.writes; const r2 = await E.opsrSeed('advances', L, '2026-10-31', null, c); assert.equal(r2.ok, 2); assert.equal(st.writes, w0, 'الموجود بالمحتوى نفسه لا يُكتب');
  const fx = await E.opsrSeed('fixedExpenses', [{ id: 'f1', branchId: 'b1', month: '2026-10' }, { id: 'f2', branchId: 'b1', month: '2026-11' }], '2026-10-31', null, c);
  assert.deepEqual([fx.ok, fx.locked], [1, 1], 'الالتزام الثابت بأول شهره');
  for (const k of E.OPST_KINDS) { const s = await E.opsrSeed(k, [], '2026-10-31', null, c); assert.equal(s.err, undefined, k); }
});

// ═══ ٦) المطابقة والتشخيص وExcel ═══
test('المطابقة والتشخيص (قراءة فقط): ناقص · مختلف بحقوله · زائد · الفترة المفتوحة وحدها، وصفوف Excel بأسماء الخزينة', async () => {
  const B = ops0(), { c, st } = fakeC(); await E.opstMirror({}, B, c);
  const recs = recsOf(st);
  const L = [...B.disbursements.map(d => d.id === 'ds1' ? { ...d, amount: 301 } : d), { id: 'ds7', date: '2026-10-15', amount: 5, status: 'pending' }];
  const extra = { id: 'disbursements_zz', kind: 'disbursements', src: 'zz', amtH: 0, branchId: '', date: '2026-11-11', ym: '2026-11', eff: '2026-11-11', status: 'posted', data: '{}', digest: sha('{}') };
  const cmp = E.opsrCompare('disbursements', L, [...recs, extra]);
  assert.deepEqual([cmp.missing.map(x => x.id), cmp.differ.map(x => x.id), cmp.extra.map(r => r.id), cmp.ok], [['ds7'], ['ds1'], ['disbursements_zz'], false]);
  const all = E.opstCompareAll({ ...B, disbursements: L }, [...recs, extra], '2026-10-31');
  assert.deepEqual(all.disbursements.open.missing.map(x => x.id), [], 'المقفل خارج الفترة المفتوحة');
  assert.equal(all.advances.ok, true); assert.deepEqual(Object.keys(all), E.OPST_KINDS);
  const d = E.opsrDiffFields('disbursements', L, recs);
  assert.deepEqual(d.groups.map(g => [g.fields, g.n]), [[['amount'], 1]]); assert.equal(d.missing, 1);
  assert.deepEqual(E.opsrDiagRows({ disbursements: d }), [['أوامر الصرف', 'مختلف', 'ds1', '2026-11-03', '', 'posted', 'posted', 'amount']]);
  const t = E.opsrDiffFields('transfers', B.transfers.map(x => ({ ...x, status: 'received' })), recs);
  assert.deepEqual(t.rows.map(r => r.fields), [['status', '(status)']]);
});

// ═══ ٧) الاستثناءات التلقائية ═══
test('لا استثناء تلقائي في الخزينة (أفعال مستخدم منفصلة)، واستثناء حركات خصم المبيعات يبقى للمخزون وحده', () => {
  const look = { id: 'sl_b1_2026-11-05_i1', auto: true, kind: 'sale', branchId: 'b1', date: '2026-11-05', itemId: 'i1', partnerKey: 'x', debit: 1, credit: 0 };
  assert.equal(E.opsrSaleAuto(look), true, 'يبدو حركة خصم مبيعات');
  assert.deepEqual(E.opstPlan({}, { ledgerEntries: [look] }).W.map(w => w.x.id), [look.id], 'في الخزينة يُنسخ');
  assert.deepEqual(E.opsrPlan({}, { whMoves: [{ ...look, whId: 'w' }] }).W, [], 'وفي المخزون لا يُنسخ كما v56.76');
  assert.equal(E.OPST_SPECS.ledgerEntries.live([look]).length, 1); assert.equal(E.OPSR_SPECS.whMoves.live([look]).length, 0);
});

// ═══ ٨) مفاتيح الدليل لأجهزة الفروع ═══
test('dirRecSwitches: الدليل يحمل opsRecords.trs.on وحده (منطقيًا) — بلا تاريخ ولا مفتاح قراءة، وجهاز الفرع ينسخ أنواع فرعه', () => {
  const d0 = E.dirOf({ company: { name: 'م' } });
  assert.deepEqual(d0.opsRecords, { inv: { on: false }, trs: { on: false }, hr: { on: false } });   // v56.83: + الموارد البشرية (on وحده)
  const d = E.dirOf({ company: { name: 'م' }, opsRecords: { inv: { on: true, read: true }, trs: { on: 'yes', since: 's', offAt: 'o', read: true, x: 1 } } });
  assert.deepEqual(d.opsRecords, { inv: { on: true }, trs: { on: true }, hr: { on: false } });
  assert.equal(E.opstOn(d), true); assert.equal(E.opstHook(d, { posShifts: [] }, { posShifts: [{ id: 'x' }] }), true, 'النسخ يعمل على جهاز الفرع');
  assert.deepEqual(E.dirOf({ opsRecords: { trs: { on: true } } }).opsRecords, { inv: { on: false }, trs: { on: true }, hr: { on: false } });
});

// ═══ ٩) قرار المجلس: لا تقرأ ميزة سجلات الأخرى ═══
test('قرار المجلس: كل استعلام ops_rec للمخزون مقيّد بأنواع المخزون، ولكل استعلام للخزينة بأنواع الخزينة — بلا قراءة متقاطعة', () => {
  const src = fs.readFileSync('App.jsx', 'utf8');
  const body = (name) => { const i = src.indexOf('async function ' + name + '('); assert.ok(i > 0, name); return src.slice(i, src.indexOf('\n}\n', i)); };
  for (const [fn, K] of [['opsrLoad', 'OPSR_KINDS'], ['opsrWinLoad', 'OPSR_KINDS'], ['opstLoad', 'K']]) {
    const b = body(fn), Q = b.match(/c\.f\.query\(col,[^\n]*/g) || []; assert.ok(Q.length, fn);
    const calls = b.split('c.f.query(col, ').slice(1);
    if (fn === 'opstLoad') assert.match(b, /const K = opstReadKinds\(role, adm\);/, '(O3) أنواع الدور');
    calls.forEach(x => assert.match(x, fn === 'opsrLoad' ? /^(K\b|W\('kind', 'in', OPSR_KINDS\))/ : new RegExp("^W\\('kind', ('in', " + K + "|'==', 'whTransfers')\\)"), fn + ': ' + x.slice(0, 60)));
    if (fn === 'opsrLoad') assert.match(b, /const K = W\('kind', 'in', OPSR_KINDS\);/);
  }
  assert.deepEqual(E.OPST_KINDS.filter(k => E.OPSR_KINDS.includes(k)), []);
  const ix = JSON.parse(fs.readFileSync('firestore.indexes.json', 'utf8')).indexes.filter(i => i.collectionGroup === 'ops_rec').map(i => i.fields.map(f => f.fieldPath + (f.order === 'DESCENDING' ? '↓' : '')).join(','));
  for (const want of ['kind,upd', 'kind,branchId,upd', 'kind,date↓', 'kind,branchId,date↓', 'kind,eff↓', 'kind,branchId,eff↓']) assert.ok(ix.includes(want), 'فهرس ' + want);
});

// ═══ ١٠) قرارات المالك والمجلس بعد المراجعتين (O2–O4، A5، A6) ═══
test('(O2) حارس الحفظ: حذف/تغيير توريد مستلم أو أمر صرف مرحّل أو وردية مغلقة لغير المالك والمالية والإدارة العليا — والنسخ مفعّل فقط', () => {
  const B = ops0(), on = ON(org0());
  const before = { ...B, transfers: [{ ...B.transfers[0], status: 'received' }], disbursements: B.disbursements, posShifts: [{ ...B.posShifts[0], status: 'closed' }] };
  const del = { ...before, transfers: [], disbursements: B.disbursements.filter(d => d.id !== 'ds1'), posShifts: [] };
  for (const role of ['head_office', 'accountant', 'cost_controller', 'branch_manager', 'cashier', undefined])
    assert.deepEqual(E.opstVoidBlock(on, role, before, del).map(x => x.kind + ':' + x.id).sort(), ['disbursements:ds1', 'posShifts:ps1', 'transfers:tr1'], String(role));
  for (const role of E.OPST_VOID_ROLES) assert.deepEqual(E.opstVoidBlock(on, role, before, del), [], role);
  assert.deepEqual(E.opstVoidBlock(org0(), 'cashier', before, del), [], 'المطفأ ⇒ لا حارس (السلوك القائم حرفيًا)');
  assert.deepEqual(E.opstVoidBlock(on, 'head_office', before, { ...before, transfers: [{ ...before.transfers[0], status: 'rejected' }] }).map(x => x.id), ['tr1'], 'رفض إغلاق توريده مستلم');
  assert.deepEqual(E.opstVoidBlock(on, 'cashier', B, { ...B, transfers: [], disbursements: B.disbursements.filter(d => d.id !== 'ds2') }), [], 'المعلّق يُحذف كما كان');
  assert.deepEqual(E.opstVoidBlock(on, 'accountant', before, { ...before, advances: before.advances.filter(a => a.type === 'advance') }), [], 'النشط (الخصم) خارج الحارس');
  assert.deepEqual(E.opstVoidBlock(on, 'accountant', before, { ...before, advances: [] }).map(x => x.kind + ':' + x.status), ['advances:fixed'], 'v56.79 (O1): السلفة النقدية ثابتة');
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /if \(opstVoidBlock\(orgNow\.current, meNow\.current && meNow\.current\.role, latest, next\)\.length\) \{ lastWriteErr\.current = 'opstvoid'; return false; \}/);
  assert.match(src, /else if \(k === 'opstvoid'\) say\('لم يُحفظ — ' \+ OPST_VOID_MSG, 'no'\);/);
  assert.match(E.OPST_VOID_MSG, /للمالك أو المالية أو الإدارة العليا/);
});
test('(O3) قراءة الأنواع الحساسة: التحميل والمطابقة بأنواع الدور — مراقب التكاليف يرى الفرعية فقط', () => {
  for (const r of ['cost_controller', 'head_office']) assert.deepEqual(E.opstReadKinds(r, false), ['transfers', 'posShifts', 'productSales'], r);
  for (const r of E.OPST_READ_ROLES) assert.deepEqual(E.opstReadKinds(r, false), E.OPST_KINDS, r);
  assert.deepEqual(E.opstReadKinds('', true), E.OPST_KINDS, 'مدير المنصة');
  const sm = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8'); assert.match(sm, /let R = await opstLoad\(me && me\.role, isAdm\);/);
});
test('(A5) ذو الأثر: أمر صرف بتاريخ 29-10 (شهر مقفل) يُعتمد 05-11 ⇒ يُبذر ويُنسخ ويظهر في مطابقة الفترة المفتوحة', async () => {
  const d0 = { id: 'dsL', date: '2026-10-29', category: 'م', amount: 75.5, beneficiary: 'م', method: 'cash', by: 'م', byId: 'u1', status: 'pending' };
  const d1 = { ...d0, status: 'posted', approvedBy: 'ع', approvedAt: '2026-11-05T10:00:00', postDate: '2026-11-05' };
  assert.equal(E.opsrLockDay('disbursements', d0), '2026-10-29'); assert.equal(E.opsrLockDay('disbursements', d1), '2026-11-05');
  const { c, st } = fakeC();
  const s0 = await E.opsrSeed('disbursements', [d0], '2026-10-31', null, c); assert.deepEqual([s0.ok, s0.locked], [0, 1], 'المعلّق وأثره مقفل لا يُبذر');
  const s1 = await E.opsrSeed('disbursements', [d1], '2026-10-31', null, c); assert.deepEqual([s1.ok, s1.locked], [1, 0], 'بعد اعتماده في المفتوح يُبذر');
  const r = st.docs.get(E.opsrKeyOf('disbursements', d1)); assert.deepEqual([r.date, r.eff, r.amtH, r.status], ['2026-10-29', '2026-11-05', 7550, 'posted']);
  const all = E.opstCompareAll({ disbursements: [d1] }, recsOf(st), '2026-10-31');
  assert.equal(all.disbursements.open.total, 1, 'يظهر في الفترة المفتوحة'); assert.equal(all.disbursements.open.ok, true);
  // مسار النسخ: معلّق لم يُنسخ ثم اعتُمد ⇒ تعديل لغير موجود ⇒ إنشاء (الاسترداد)
  const { c: c2, st: st2 } = fakeC(); const m = await E.opstMirror({ disbursements: [d0] }, { disbursements: [d1] }, c2);
  assert.deepEqual([m.ok, m.fail], [1, 0]); assert.equal(st2.docs.get(E.opsrKeyOf('disbursements', d1)).eff, '2026-11-05');
  // التحويل المخزني (v56.77 ث53) بالقاعدة نفسها: يُبذر متى كان أثره مفتوحًا
  const t = { id: 'wtL', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', status: 'received', at: '2026-10-30T09:00:00', sentDate: '2026-10-30', receivedDate: '2026-11-03', lines: [{ itemId: 'i1', qtySent: 1, qtyRecv: 1 }] };
  const { c: c3 } = fakeC(); const s3 = await E.opsrSeed('whTransfers', [t], '2026-10-31', null, c3); assert.deepEqual([s3.ok, s3.locked], [1, 0]);
});
test('(A6) تغيّر تاريخ العمل (السلفة، شهر الالتزام، فترة المبيعات) ⇒ إلغاء السجل القديم وإنشاء جديد بمفتاح تاريخه — والمطابقة نظيفة', async () => {
  const B = ops0(), { c, st } = fakeC(); await E.opstMirror({}, B, c);
  const A = { ...B, advances: B.advances.map(a => a.id === 'ad2' ? { ...a, month: '2026-12' } : a), fixedExpenses: B.fixedExpenses.map(f => ({ ...f, month: '2026-12' })),
    productSales: B.productSales.map(r => ({ ...r, to: '2026-11-08' })) };
  const P = E.opstPlan(B, A);
  assert.deepEqual(P.W.map(w => w.op + ':' + E.opsrKeyOf(w.kind, w.x)), ['void:advances_ad2_20261115', 'create:advances_ad2_20261215', 'void:fixedExpenses_fx1_20261101', 'create:fixedExpenses_fx1_20261201',
    'void:productSales_psl1_20261107', 'create:productSales_psl1_20261108']);
  const r = await E.opstMirror(B, A, c); assert.deepEqual([r.ok, r.fail], [6, 0]);
  assert.equal(st.docs.get('advances_ad2_20261115').status, 'void'); assert.equal(st.docs.get('advances_ad2_20261215').rev, 1);   // v56.79 (O1): الخصم (نشط) — السلفة النقدية ثابتة
  const all = E.opstCompareAll(A, recsOf(st), '2026-10-31');
  for (const k of ['advances', 'fixedExpenses', 'productSales']) { assert.equal(all[k].ok, true, k); assert.equal(all[k].voided, 1, k); }
  assert.deepEqual(E.opstPlan(B, { ...B, advances: B.advances.map(a => a.id === 'ad2' ? { ...a, amount: 60 } : a) }).W.map(w => w.op), ['upd'], 'بلا تغيّر تاريخ ⇒ تعديل عادي');
  assert.deepEqual(E.opstPlan(B, { ...B, advances: B.advances.map(a => a.id === 'ad1' ? { ...a, date: '2026-11-09' } : a) }).W, [], 'v56.79 (O1): السلفة النقدية لا يتغير تاريخها');
});


// ═══ ١١) إصلاح سلوك قائم (قرار المالك 2026-11-29): التوريد المستلم يبقى «مستلمًا» — مطفأً ومفعّلًا ═══
const trEnt = (org, ops) => E.buildAccounting(org, ops).entries.filter(e => /^(tr|trs|trr):/.test(e.id)).map(e => e.id + '=' + e.lines.map(l => l.code + ':' + l.debit + '/' + l.credit).join(','));
test('(إصلاح) إرسال ← استلام الخزينة ← رفض المكتب الرئيسي ⇒ التوريد يبقى مستلمًا وقيد استلامه باقٍ والدفتر لم يتغير؛ وغير المستلم يُرفض كما كان', () => {
  const org = org0(), cl = { id: 'c1', branchId: 'b1', branchName: 'الأول', date: '2026-11-02', status: 'submitted', totalRevenue: 2000, transferredToMainTreasury: 1500 };
  const recv = { ...ops0().transfers[0], status: 'received', receivedBy: 'ر', receivedAt: '2026-11-03T09:00:00Z' };
  const ops = { closings: [cl], transfers: [recv, { id: 'tr9', closingId: 'c9', date: '2026-11-02', branchId: 'b1', amount: 100, status: 'pending' }] };
  const before = trEnt(org, ops);
  assert.ok(before.some(x => x.startsWith('tr:tr1=')), 'قيد استلام النقد قائم');
  const T = E.trRejectPlan(ops.transfers, 'c1');
  assert.equal(T.find(t => t.id === 'tr1'), recv, 'المستلم كما هو (المرجع نفسه — لا حالة ولا حذف)');
  assert.deepEqual(trEnt(org, { ...ops, transfers: T }), before, 'قيد الاستلام tr: باقٍ — والدفتر للتوريدات لم يتغير');
  const p = { id: 'trp', closingId: 'c1', date: '2026-11-02', branchId: 'b1', amount: 50, status: 'pending' };
  assert.equal(E.trRejectPlan([p], 'c1')[0].status, 'rejected', 'غير المستلم يُرفض كما كان (v15.12)');
  assert.equal(E.trRejectPlan([p], 'cX')[0], p, 'إغلاق آخر لا يُمس');
  // مسار الحفظ الفعلي في Approvals.jsx يستعمل الدالة نفسها، ويعرض الملاحظة
  const ap = fs.readFileSync('mods/closing/Approvals.jsx', 'utf8');
  assert.match(ap, /transfers: kind === 'reject' \? trRejectPlan\(d\.transfers, c\.id\) : d\.transfers,/); assert.match(ap, /data-trkept/);
  assert.match(E.TR_KEPT_MSG, /يبقى «مستلمًا»/);
});
test('(إصلاح) إعادة الترحيل: المستلم يبقى، والفرق الزائد وحده توريد معلّق جديد، والأقل بلا توريد سالب مع تنبيه «الفرق يُعالج باسترداد مستقل»', () => {
  const recv = { ...ops0().transfers[0], status: 'received' }, rej = { id: 'trx', closingId: 'c1', date: '2026-11-02', branchId: 'b1', amount: 1500, status: 'rejected' };
  const other = { id: 'tro', closingId: 'c2', date: '2026-11-02', branchId: 'b1', amount: 70, status: 'pending' };
  const mk = (a) => ({ id: 'new', closingId: 'c1', amount: a, status: 'pending' });
  let r = E.trResubmitPlan([recv, rej, other], 'c1', true, 1800, mk);
  assert.deepEqual(r.transfers.map(t => t.id + ':' + t.status + ':' + t.amount), ['new:pending:300', 'tr1:received:1500', 'tro:pending:70'], 'الفرق 300 وحده، والمرفوض القديم يُستبدل');
  assert.equal(r.transfers[1], recv); assert.equal(r.short, false);
  r = E.trResubmitPlan([recv], 'c1', true, 1500, mk); assert.deepEqual(r.transfers, [recv], 'مساوٍ ⇒ لا توريد جديد'); assert.equal(r.short, false);
  r = E.trResubmitPlan([recv], 'c1', true, 1200, mk); assert.deepEqual(r.transfers, [recv], 'أقل ⇒ لا توريد سالب'); assert.equal(r.short, true); assert.equal(r.diff, -300);
  assert.match(E.TR_SHORT_MSG, /الفرق يُعالج باسترداد مستقل/);
  r = E.trResubmitPlan([recv, rej], 'c1', false, 1800, mk); assert.deepEqual(r.transfers, [recv], 'حفظ مسودة: المستلم يبقى ولا توريد');
  // بلا مستلم: السلوك القائم حرفيًا (حذف توريدات الإغلاق وإنشاء معلّق بالمبلغ كاملًا)
  r = E.trResubmitPlan([rej, other], 'c1', true, 1500, mk); assert.deepEqual(r.transfers.map(t => t.id + ':' + t.amount), ['new:1500', 'tro:70']);
  r = E.trResubmitPlan([rej], 'c1', true, 0, mk); assert.deepEqual(r.transfers, []);
  const cf = fs.readFileSync('mods/closing/ClosingForm.jsx', 'utf8');
  assert.match(cf, /const TP = trResubmitPlan\(d\.transfers, id, status === 'submitted', rec\.transferredToMainTreasury,/); assert.match(cf, /if \(trShort\) say\(TR_SHORT_MSG, 'no'\);/); assert.match(cf, /data-trkept/);
  assert.doesNotMatch(cf, /d\.transfers\.filter\(t => t\.closingId !== id\)/, 'لا حذف لكل توريدات الإغلاق بعد اليوم');
});
test('(إصلاح) حذف إغلاق استُلم توريده ممنوع على الجميع (الحذف العادي والنهائي للإدارة) — مطفأً ومفعّلًا', () => {
  const recv = { ...ops0().transfers[0], status: 'received' };
  assert.equal(E.trDeleteBlock([recv], 'c1'), E.TR_DEL_MSG); assert.equal(E.trDeleteBlock([{ ...recv, status: 'pending' }], 'c1'), ''); assert.equal(E.trDeleteBlock([recv], 'c2'), '');
  const src = fs.readFileSync('mods/closing/Closing.jsx', 'utf8');
  assert.equal((src.match(/const blk = trDeleteBlock\(ops\.transfers, c\.id\); if \(blk\) return say\(blk, 'no'\);/g) || []).length, 2, 'remove وremoveFinal');
  assert.equal((src.match(/d => trDeleteBlock\(d\.transfers, c\.id\) \? d :/g) || []).length, 2, 'وعلى أحدث نسخة داخل الحفظ');
});

// ═══ ١٢) قرارا المالك بعد المراجعة الثانية + المجلس (بلا مفتاح) ═══
test('(قرار المالك ١) إغلاق مرفوض وتوريده مستلم ⇒ «توريد مستلم لإغلاق مرفوض بانتظار إعادة التقديم» يمنع قفل الشهر دائمًا، ويزول بإعادة التقديم', () => {
  const cl = { id: 'c1', closingNo: 'CL-7', branchId: 'b1', branchName: 'الأول', date: '2026-11-02', status: 'rejected', transferredToMainTreasury: 1500 };
  const recv = { ...ops0().transfers[0], status: 'received' };
  const ops = { closings: [cl], transfers: [recv] };
  assert.deepEqual(E.trHeldRows(ops), [{ id: 'c1', date: '2026-11-02', branchId: 'b1', branchName: 'الأول', no: 'CL-7', amount: 1500, why: 'held' }]);
  assert.match(E.trCloseBlock(ops, '2026-11'), /توريد مستلم لإغلاق مرفوض بانتظار إعادة التقديم: 2026-11-02 · الأول · 1,500(\.00)? ر\.س · إغلاق CL-7/);
  assert.equal(E.trCloseBlock(ops, '2026-10'), '', 'شهر سابق للإغلاق لا يُمنع');
  assert.equal(E.trCloseBlock({ ...ops, closings: [{ ...cl, status: 'draft' }] }, '2026-11') !== '', true, 'أُعيد مسودة ⇒ محجوز أيضًا');
  assert.equal(E.trCloseBlock({ ...ops, closings: [{ ...cl, status: 'submitted' }] }, '2026-11'), '', 'أُعيد تقديمه بالمبلغ نفسه ⇒ يزول');
  assert.equal(E.trCloseBlock({ ...ops, transfers: [{ ...recv, status: 'pending' }] }, '2026-11'), '', 'غير مستلم ⇒ لا منع');
  const AC = E.closeAutoChecks(E.buildAccounting(org0(), ops), ops, '2026-11', org0()).find(c => c.k === 'trheld');
  assert.equal(AC.ok, false); assert.equal(AC.rows.length, 1);
  const acc = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8');
  // v56.248: موانع القفل مجمّعة في lockGate (يستعملها القفل وإقفال السنة)، ومسار القفل يرفض بأي سبب منها
  assert.match(acc, /const tb = trCloseBlock\(ops, m, o\); if \(tb\) return tb/, 'في موانع القفل — بلا شرط مفتاح قائمة الإقفال');
  assert.match(acc, /const g = lockGate\(m\); if \(g\) return say\(\/\^لا قفل\/\.test\(g\) \? g : 'لا قفل — ' \+ g, 'no'\);/, 'في مسار القفل نفسه');
  assert.ok(acc.indexOf('const tb = trCloseBlock(ops, m, o)') < acc.indexOf('const blk = closeLockBlock('), 'قبل فحص القائمة المشروط');
  const tr = fs.readFileSync('mods/acct/Treasury.jsx', 'utf8'); assert.match(tr, /data-trheld/); assert.match(tr, /label: 'توريد من ' \+ t\.branchName \+ \(trFlag\[t\.closingId\]/, 'سطر صريح في كشف الخزينة');
  assert.match(fs.readFileSync('mods/acct/Dashboard.jsx', 'utf8'), /data-trheld-dash/, 'تنبيه بالعدد في لوحة المكتب الرئيسي');
  assert.match(fs.readFileSync('App.jsx', 'utf8'), /push\('fin:trheld:'/, 'وفي مهامي للمركز');
});
test('(قرار المالك ٢) إعادة التقديم بنقد أقل من المستلم ⇒ «فرق بانتظار استرداد» يمنع القفل حتى أمر صرف مرحّل بـ closingRef يغطيه', () => {
  const cl = { id: 'c1', closingNo: 'CL-7', branchId: 'b1', branchName: 'الأول', date: '2026-11-02', status: 'submitted', transferredToMainTreasury: 1200 };
  const recv = { ...ops0().transfers[0], status: 'received' };
  let ops = { closings: [cl], transfers: [recv], disbursements: [] };
  assert.deepEqual(E.trShortRows(ops).map(r => [r.amount, r.got, r.want, r.refunded]), [[300, 1500, 1200, 0]]);
  assert.match(E.trCloseBlock(ops, '2026-11'), /فرق بانتظار استرداد: 2026-11-02 · الأول · 300/);
  const ref = { id: 'dsr', date: '2026-11-05', category: E.TR_REFUND_CAT, amount: 300, beneficiary: 'الأول', method: 'cash', closingRef: 'c1' };
  ops = { ...ops, disbursements: [{ ...ref, status: 'pending' }] }; assert.equal(E.trShortRows(ops).length, 1, 'المعلّق لا يغطي');
  ops = { ...ops, disbursements: [{ ...ref, amount: 200, status: 'posted' }] }; assert.equal(E.trShortRows(ops)[0].amount, 100, 'جزئي');
  ops = { ...ops, disbursements: [{ ...ref, status: 'posted' }] }; assert.deepEqual(E.trShortRows(ops), []); assert.equal(E.trCloseBlock(ops, '2026-11'), '');
  assert.equal(E.trRefunded({ disbursements: [ref] }, 'c1'), 300, 'بلا حالة = مرحّل (dsLive)');
  assert.deepEqual(E.trShortRows({ closings: [{ ...cl, transferredToMainTreasury: 1800 }], transfers: [recv] }), [], 'الزائد يُورَّد بتوريد معلّق جديد لا فرق استرداد');
  const tr = fs.readFileSync('mods/acct/Treasury.jsx', 'utf8'); assert.match(tr, /setPreset\(\{ category: TR_REFUND_CAT, amount: r\.amount, beneficiary: r\.branchName, method: 'cash', closingRef: r\.id/);
  assert.match(fs.readFileSync('App.jsx', 'utf8'), /\.\.\.\(preset \|\| \{\}\)/, 'نموذج أمر الصرف يحمل closingRef');
});
test('(مجلس ٣) الحذف الجماعي لبيانات الإغلاق (SystemPanel) يستثني ما استُلم توريده ويبلّغ به، ومسار الأرشفة الموقوف محروس', () => {
  const sp = fs.readFileSync('mods/admin/SystemPanel.jsx', 'utf8');
  assert.match(sp, /const wHeld = wAll\.filter\(c => trReceivedOf\(ops\.transfers, c\.id\)\.length > 0\);/);
  assert.match(sp, /closings: \(d\.closings \|\| \[\]\)\.filter\(c => !wIds\.has\(c\.id\) \|\| trReceivedOf\(d\.transfers, c\.id\)\.length > 0\)/, 'وعلى أحدث نسخة');
  assert.match(sp, /data-wipe-held/); assert.match(sp, /const oldOnes = \(ops\.closings \|\| \[\]\)\.filter\(x => x\.date < cutoff && !trDeleteBlock\(ops\.transfers, x\.id\)\);/);
});
test('(مجلس ٤ — أمان) أمر الصرف يرفع يومي حدثيه hd/rd، والتشخيص يكشف amtH المخالف لمحتوى السجل', () => {
  const d0 = { id: 'd', date: '2026-11-10', status: 'pending', amount: 50 };
  assert.deepEqual([R('disbursements', d0).hd, R('disbursements', d0).rd], [undefined, undefined]);
  const d1 = { ...d0, cashAt: '2026-11-12' }; assert.deepEqual([R('disbursements', d1).hd, R('disbursements', d1).eff], ['2026-11-12', '2026-11-12'], 'التسليم: hd = eff');
  const d2 = { ...d1, status: 'rejected', rejectedAt: '2026-11-13T09:00:00', recAt: '2026-11-14' }; assert.deepEqual([R('disbursements', d2).rd, R('disbursements', d2).eff], ['2026-11-14', '2026-11-14'], 'الاسترداد: rd = eff');
  assert.equal('hd' in E.recRecord(E.OPSR_SPECS.whTransfers, { id: 't', status: 'sent', at: '2026-11-01T08:00:00', sentDate: '2026-11-02', branchId: 'b1', lines: [] }), false, 'المخزون بلا حقول جديدة');
  const rec = { id: E.opsrKeyOf('disbursements', d0), ...R('disbursements', d0) };
  const forged = { ...rec, amtH: 1 };
  const g = E.opsrDiffFields('disbursements', [d0], [forged]); assert.deepEqual(g.rows.map(r => r.fields), [['(amtH)']]);
  assert.equal(E.opsrFieldAr('(amtH)'), 'المبلغ المرفوع يخالف محتوى السجل');
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(rules, /\(d\.amtH == o\.amtH \|\| o\.date > lt\)/); assert.match(rules, /d\.eff == d\.hd/); assert.match(rules, /d\.eff == d\.rd/);
  assert.match(rules, /\(o\.date > lt \|\| \(\(d\.status != 'void'\) && \(d\.get\('cH', ''\) == o\.cH \|\| \(o\.status == 'pending' && d\.status == 'posted'\)\)\)\)/, 'S1 + لا إلغاء ويوم الإنشاء مقفل');
});

// ═══ ١٣) قرار المجلس المحاسبي: قيد الاسترداد تحويل داخلي، والاسترداد الزائد، وتشخيص البيانات القديمة ═══
const balOf = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const rfOrg = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false, rate: 15 }, ...x });
const rfOps = (d = {}) => ({ closings: [{ id: 'c1', branchId: 'b1', branchName: 'فرع', date: '2026-03-05', status: 'approved', totalRevenue: 1150, cashSales: 1150, cardSales: 0, deliverySales: [], expenses: [], actualCashCount: 1150, expectedCashInSafe: 1150, variance: 0, transferredToMainTreasury: 800 }],
  transfers: [{ id: 't1', closingId: 'c1', date: '2026-03-05', branchId: 'b1', branchName: 'فرع', amount: 1000, status: 'received', receivedAt: '2026-03-05T20:00:00Z' }],
  disbursements: [{ id: 'd1', date: '2026-03-06', category: E.TR_REFUND_CAT, amount: 200, beneficiary: 'فرع', method: 'cash', closingRef: 'c1', ...d }] });
test('(قيد الاسترداد) مدين صندوق فرع الإغلاق / دائن الخزينة — 1101 = 800، الصندوق 350، لا 5901 ولو خُرّط البند؛ وبالتحويل البنكي بنك الفرع؛ وإغلاق مفقود ⇒ 9999', () => {
  let b = balOf(E.buildAccounting(rfOrg(), rfOps()));
  assert.deepEqual([b['1101'], b['1111'], b['5901'] || 0], [800, 350, 0]);
  b = balOf(E.buildAccounting(rfOrg({ dsRoute: { ranges: [{ from: '2026-01-01', at: 'x' }], map: { [E.TR_REFUND_CAT]: '5301' } } }), rfOps({ acc: '5301', status: 'posted', postDate: '2026-03-06' })));
  assert.deepEqual([b['1101'], b['1111'], b['5301'] || 0, b['5901'] || 0], [800, 350, 0, 0], 'لا حساب مصروف أبدًا');
  const org2 = rfOrg({ branches: [{ id: 'b1', name: 'فرع', isActive: true, bankName: 'بنك تجريبي' }] });
  b = balOf(E.buildAccounting(org2, rfOps({ method: 'bank_transfer' }))); assert.equal(b['1211'], 200, 'دُفع لبنك الفرع ⇒ مدين بنك الفرع'); assert.equal(b['5901'] || 0, 0);
  b = balOf(E.buildAccounting(rfOrg(), rfOps({ closingRef: 'cX' }))); assert.equal(b['9999'], 200, 'إغلاق مفقود ⇒ المعلّق (يمنع الإقفال)'); assert.equal(b['5901'] || 0, 0);
  b = balOf(E.buildAccounting(rfOrg(), rfOps({ status: 'pending' }))); assert.equal(b['1101'], 1000, 'المعلّق بلا قيد');
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /if \(f\.category === TR_REFUND_CAT && !f\.closingRef\) return say\(/, 'لا بند استرداد بلا إغلاق'); assert.match(src, /disabled=\{f\.category === TR_REFUND_CAT\}/, 'لا يُختار حساب/بند آخر له');
});
test('(الاسترداد الزائد) مسترد أكثر من الفرق ⇒ «استرداد يتجاوز الفرق» بالزيادة، يمنع القفل بالمعاملة نفسها', () => {
  let ops = rfOps({ amount: 260 }); let r = E.trShortRows(ops);
  assert.deepEqual(r.map(x => [x.why, x.amount]), [['over', 60]]); assert.match(E.trCloseBlock(ops, '2026-03'), /استرداد يتجاوز الفرق: 2026-03-05 · فرع · 60/);
  ops = rfOps(); ops.closings[0].transferredToMainTreasury = 1000; r = E.trShortRows(ops); assert.deepEqual(r.map(x => [x.why, x.amount]), [['over', 200]], 'استرداد بلا فرق');
  assert.deepEqual(E.trShortRows(rfOps()), [], 'المسترد = الفرق ⇒ لا شيء'); assert.equal(E.trWhyLbl('over'), 'استرداد يتجاوز الفرق');
});
test('(تشخيص قديم) توريد «مرفوض» يحمل receivedAt/receivedBy يُسرد للقراءة فقط مع Excel — بلا تغيير آلي', () => {
  const T = [{ id: 'a', status: 'rejected', receivedAt: '2026-01-02T10:00:00Z', receivedBy: 'ر', amount: 100, date: '2026-01-01', branchName: 'ف', closingId: 'c' }, { id: 'b', status: 'rejected', amount: 5 }, { id: 'c', status: 'received', receivedAt: 'x' }];
  assert.deepEqual(E.trFlippedRows({ transfers: T }).map(r => r.id), ['a']);
  const sm = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8'); assert.match(sm, /<TrFlippedCard ops=\{ops\} isAdm=\{isAdm\} \/>/); assert.match(sm, /data-trflip-xls/);
  assert.doesNotMatch(sm.slice(sm.indexOf('export function TrFlippedCard'), sm.indexOf('export function TrFlippedCard') + 3000), /commit\(/, 'قراءة فقط');
});

// ═══ ١٤) مجلس — أمان S1/S2: بصمة المحتوى المثبَّت cH، وhd/rd لأمر الصرف وحده، و«نسخ القائم» لا يرفع يوم حدث مقفلًا ═══
test('(S1/S2) cH يتغير بالبند/الحساب/المستفيد لا بأحداث الاعتماد والتسليم؛ hd/rd لأمر الصرف وحده؛ البذر يحذف يوم الحدث المقفل؛ والتشخيص يكشف (hd)/(rd)/(cH)', async () => {
  const d0 = { id: 'dq', date: '2026-11-10', status: 'pending', amount: 50, category: 'مصاريف إدارية', beneficiary: 'م', method: 'cash' };
  const h0 = R('disbursements', d0).cH; assert.match(h0, /^[0-9a-f]{64}$/);
  assert.equal(R('disbursements', { ...d0, status: 'posted', approvedAt: '2026-11-12T08:00:00', postDate: '2026-11-12', cashAt: '2026-11-11', recAt: '2026-11-13' }).cH, h0, 'أحداث الاعتماد والتسليم والاسترداد لا تغيّر cH');
  for (const k of ['category', 'acc', 'fundAcc', 'beneficiary', 'method', 'reference', 'closingRef']) assert.notEqual(R('disbursements', { ...d0, [k]: 'X' }).cH, h0, k);
  for (const k of E.OPST_KINDS.filter(k => k !== 'disbursements')) { const r = R(k, ops0()[k][0]); assert.equal('cH' in r || 'hd' in r || 'rd' in r || 'amtH' in r, false, k); }
  // البذر: يوم تسليم في فترة مقفلة لا يُرفع (السجل بلا hd ولا يتقدم eff به) — والمحتوى بلا _lt
  const old = { ...d0, id: 'dold', date: '2026-10-20', cashAt: '2026-10-25', status: 'posted', approvedAt: '2026-11-03T09:00:00', postDate: '2026-11-03' };
  const { c, st } = fakeC(); const s1 = await E.opsrSeed('disbursements', [old], '2026-10-31', null, c); assert.equal(s1.ok, 1);
  const rec = st.docs.get(E.opsrKeyOf('disbursements', old)); assert.equal('hd' in rec, false, 'لا hd مقفل'); assert.equal(rec.eff, '2026-11-03'); assert.doesNotMatch(rec.data, /_lt/);
  assert.deepEqual(E.opsrDiffFields('disbursements', [old], [{ id: E.opsrKeyOf('disbursements', old), ...rec }]).rows.map(r => r.fields), [['(hd)']], 'موثّق: يظهر مختلفًا بـ(hd) في المطابقة (مقبول بقرار المجلس)');
  const fresh = { ...d0, cashAt: '2026-11-11' }, fr = { id: E.opsrKeyOf('disbursements', fresh), ...R('disbursements', fresh) };
  assert.deepEqual(E.opsrDiffFields('disbursements', [fresh], [{ ...fr, cH: 'a'.repeat(64) }]).rows.map(r => r.fields), [['(cH)']]);
  assert.equal(E.opsrFieldAr('(cH)'), 'المحتوى المثبَّت (البند/الحساب/المستفيد) يخالف الملف');
});

// ═══ ١٥) قرارا المجلس بعد التحقق المحاسبي: فرع الإغلاق مثبَّت على أمر الاسترداد، والاسترداد اليتيم (9999) يمنع القفل دائمًا ═══
test('(closingBr) فرع الإغلاق المثبَّت على الأمر يُقيَّد عليه ولو لم يُحمَّل الإغلاق — لا 9999؛ والقديم بلا closingBr من الإغلاق المحمَّل', () => {
  const ops = rfOps({ closingBr: 'b1' }), noCl = { ...ops, closings: [] };
  let b = balOf(E.buildAccounting(rfOrg(), noCl)); assert.equal(b['1111'] - (balOf(E.buildAccounting(rfOrg(), { ...noCl, disbursements: [] }))['1111'] || 0), 200, 'مدين صندوق الفرع');
  assert.equal(b['9999'] || 0, 0, 'لا معلّق');
  b = balOf(E.buildAccounting(rfOrg(), rfOps())); assert.equal(b['1111'], 350, 'قديم بلا closingBr: من الإغلاق المحمَّل');
  assert.ok(fs.readFileSync('mods/acct/Treasury.jsx', 'utf8').includes('closingRef: r.id, closingBr: r.branchId'), 'يُثبَّت عند الإنشاء من الخزينة');
  const h = R('disbursements', { id: 'x', date: '2026-11-10', amount: 1, category: E.TR_REFUND_CAT, closingRef: 'c1', closingBr: 'b1' }).cH;
  assert.notEqual(h, R('disbursements', { id: 'x', date: '2026-11-10', amount: 1, category: E.TR_REFUND_CAT, closingRef: 'c1', closingBr: 'b2' }).cH, 'closingBr من المحتوى المثبَّت (cH)');
});
test('(اليتيم) استرداد مرحّل مرتبط بإغلاق غير موجود بلا فرع مثبَّت (أو بفرع غير معرّف) ⇒ يمنع قفل الشهر دائمًا — هذه الصفوف وحدها لا كل رصيد 9999', () => {
  const D = (d) => ({ disbursements: rfOps(d).disbursements }), orphan = D({ closingRef: 'cX' }), org = rfOrg();
  assert.equal(balOf(E.buildAccounting(org, rfOps({ closingRef: 'cX' })))['9999'], 200);
  assert.deepEqual(E.trOrphanRows(orphan, null, org).map(r => [r.why, r.amount, r.no]), [['orphan', 200, 'cX']]);
  assert.match(E.trCloseBlock(orphan, '2026-03', org), /استرداد مرتبط بإغلاق غير موجود \(قُيّد على المعلّق 9999\): 2026-03-06 · فرع · 200/);
  assert.equal(E.trCloseBlock(orphan, '2026-02', org), '', 'قبل تاريخه لا يمنع');
  assert.equal(E.trCloseBlock(D({ closingRef: 'cX', closingBr: 'b1' }), '2026-03', org), '', 'بفرع مثبَّت معرّف ⇒ ليس يتيمًا');
  assert.match(E.trCloseBlock(D({ closingRef: 'cX', closingBr: 'bZ' }), '2026-03', org), /قُيّد على المعلّق 9999/, 'فرع غير معرّف ⇒ 9999 ⇒ يمنع');
  assert.equal(E.trCloseBlock(D({ closingRef: 'cX', status: 'pending' }), '2026-03', org), '', 'المعلّق بلا قيد');
  // رصيد 9999 من مصدر آخر لا يُمنع به عبر هذا المسار
  assert.equal(E.trCloseBlock({ journalManual: [{ id: 'j', date: '2026-03-01', status: 'posted', lines: [{ code: '9999', debit: 5, credit: 0 }, { code: '1101', debit: 0, credit: 5 }] }] }, '2026-03', org), '');
  const AC = E.closeAutoChecks(E.buildAccounting(org, orphan), orphan, '2026-03', org).find(c => c.k === 'trheld'); assert.equal(AC.ok, false);
  assert.match(fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'), /const tb = trCloseBlock\(ops, m, o\); if \(tb\)/, 'في مسار القفل بلا شرط مفتاح (v56.248: lockGate)');
});

// ═══ ١٦) المسار المستقل لأمر الصرف في القواعد (حد 1000 عملية): ثوابته = جدوله حرفيًا ═══
test('(حد التقييم) orCreDs/orUpdDs: التوزيع بالنوع قبل الجدول، والثوابت المضمّنة = OPST_POLICY.disbursements وOPST_VOID_ROLES وdsApprovers', () => {
  const r = fs.readFileSync('firestore.rules', 'utf8'), P = E.OPST_POLICY.disbursements, J2 = (s) => JSON.parse(s.replace(/'/g, '"'));
  assert.match(r, /allow create: if request\.resource\.data\.get\('kind', ''\) == 'disbursements' \? orCreDs\(id, request\.resource\.data\) : orCreate\(id, request\.resource\.data\);/);
  assert.match(r, /allow update: if resource\.data\.kind == 'disbursements' \? orUpdDs\(id, request\.resource\.data, resource\.data\) : orUpdate\(id, request\.resource\.data, resource\.data\);/);
  const sd = r.slice(r.indexOf('function orShapeDs('), r.indexOf('function orCreDs('));
  assert.deepEqual(J2(sd.match(/d\.status in (\[[^\]]*\])/)[1]), P.st);
  const ud = r.slice(r.indexOf('function orUpdDs('), r.indexOf('\n    }\n', r.indexOf('function orUpdDs(')));
  assert.deepEqual(J2(ud.match(/o\.status != 'posted' \|\| roleIn\((\[[^\]]*\])/)[1]), E.OPST_VOID_ROLES); assert.deepEqual(P.fz, ['posted']);
  assert.deepEqual(J2(ud.match(/o\.status == 'pending' && d\.status in (\[[^\]]*\])/)[1]), P.tr.pending);
  assert.match(ud, /o\.status in \['rejected', 'withdrawn'\] && d\.status == o\.status/); assert.deepEqual([P.tr.rejected, P.tr.withdrawn, P.tr.posted], [['rejected'], ['withdrawn'], []]);
  assert.match(ud, /roleIn\(dsApprovers\(\), roleOf\(m\), adm\)/); assert.equal(P.sc, 'central'); assert.match(sd, /d\.branchId == ''/);
});
