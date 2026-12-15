/* v56.274 — HR-07 (قرار المالك 2026-12-14 «نعم انقلها»): أرقام PIN في مستند خاص لكل فرع rms8_pin_<b>
   الحالات 1–7 من docs/design/HR07_PIN_DOC_DESIGN.md §5 على طبقة التخزين المحلية (بلا سحابة) — كل البيانات وهمية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); const log = []; const reads = [];   // reads: كل قراءة من التخزين (QA (هـ): صفر قراءة لمستند الأرقام بلا مفتاح)
let corrupt = null;   // (key, raw) => raw' — لمحاكاة إعادة قراءة تالفة (الحالة 4)
globalThis.localStorage = {
  getItem: (k) => { reads.push(k); const v = mem.has(k) ? mem.get(k) : null; return corrupt && v !== null ? corrupt(k, v) : v; },
  setItem: (k, v) => { log.push(k); mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); },
  key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear()
};
const { buildEngine } = await import('./build-engine.mjs');
const E = await buildEngine();
const { composeLogical } = await import('../scripts/backup-lib.mjs');
const get = (k) => JSON.parse(mem.get(k) || 'null');
const put = (k, v) => mem.set(k, JSON.stringify(v));
const H1 = 'p2$' + '0'.repeat(32) + '$' + 'a'.repeat(64), H2 = 'p2$' + '1'.repeat(32) + '$' + 'b'.repeat(64), SHA = 'c'.repeat(64);
const pinRec = (id, emp, pinHash, at = '2026-12-01T00:00:00Z', x = {}) => ({ id, branchId: 'b1', employeeId: emp, pinHash, badgeHash: '', updatedAt: at, ...x });
const ADMIN = { id: 'u0', name: 'مسؤول', role: 'system_admin', email: 'admin@example.test' };
const BM = { id: 'u1', name: 'مدير', role: 'branch_manager' };
const emps = [
  { id: 'e1', name: 'موظف أ', branchId: 'b1', isActive: true },
  { id: 'e2', name: 'موظف ب', branchId: 'b1', isActive: true },
  { id: 'e3', name: 'موظف ج', branchId: 'b1', isActive: false },             // غير نشط ⇒ يتيم
  { id: 'e4', name: 'موظف د', branchId: 'b1', isActive: true, attendancePinHash: SHA }   // باقٍ من v24 بلا سجل
];
const seed = () => {
  mem.clear(); log.length = 0; corrupt = null; E.pinModeSet({});
  put('rms8:org', { branches: [{ id: 'b1', name: 'فرع 1' }, { id: 'b2', name: 'فرع 2' }], employees: emps, company: { name: 'منشأة تجريبية' } });
  put('rms8:br_b1', { rev: 3, closings: [{ id: 'c1', branchId: 'b1' }], hrPins: [
    pinRec('p1', 'e1', H1, '2026-11-01T00:00:00Z'), pinRec('p1b', 'e1', H2, '2026-12-05T00:00:00Z'),   // مكرر: يبقى الأحدث
    pinRec('p2', 'e2', SHA, '2026-10-01T00:00:00Z', { badgeHash: 'd'.repeat(64) }),
    pinRec('p3', 'e3', H1), pinRec('p9', 'gone', H1)                                                     // يتيمان
  ] });
};
const okBackup = async () => true;

test('الثوابت: الكاتبون = واجهة اليوم بلا الكاشير، والحد الأدنى للإصدار = هذا الإصدار، والمفتاح غائب افتراضيًا', () => {
  assert.deepEqual([...E.HR_PIN_WRITERS].sort(), ['branch_manager', 'finance_department', 'general_management', 'head_office', 'regional_manager', 'system_admin']);
  // v56.276: الحد الأدنى ثابت على إصدار HR-07 (v56.274) ولا يتبع رفع الإصدار اللاحق — وإلا أُجبرت كل الأجهزة على التحديث بلا سبب
  assert.equal(E.PIN_MIN_CV, 587400, 'PIN_MIN_CV = v56.274'); assert.ok(E.PIN_MIN_CV <= E.APP_CV, 'PIN_MIN_CV ≤ APP_CV');
  assert.deepEqual(E.PIN_COLS, ['hrPins']); assert.ok(E.BR_COLS.includes('hrPins'), 'hrPins يبقى في BR_COLS');
  const o = { branches: [{ id: 'b1', name: 'x' }], employees: [] };
  assert.equal('hrPinDoc' in E.dirOf(o), false, 'الدليل بلا مفتاح = كما كان حرفيًا');
  assert.deepEqual(E.dirOf({ ...o, hrPinDoc: { branches: ['b1'], at: 'x', by: 'admin@example.test' } }).hrPinDoc, { branches: ['b1'] }, 'المرآة معرّفات فقط');
  assert.deepEqual(E.pinBranchesOf({ hrPinDoc: { branches: ['b1', '', 5, 'b1'] } }), ['b1']);
});

test('1) الوضع القديم (بلا مفتاح): brRead/brWrite كما كانا حرفيًا — لا قراءة ولا كتابة لمستند الأرقام', async () => {
  seed();
  const before = get('rms8:br_b1'); reads.length = 0;
  const r = await E.brRead('b1', true);
  assert.deepEqual(r, { ok: true, value: before }, 'القراءة = المستند الخام بلا علامات');
  const doc = { ...r.value, hrPins: [...r.value.hrPins, pinRec('p5', 'e2', H2)], rev: 4, wtag: 'w-1' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'ok');
  assert.deepEqual(get('rms8:br_b1'), doc, 'الحقل القديم يُكتب في مستند الفرع كما اليوم');
  assert.equal(mem.has('rms8:pin_b1'), false); assert.equal(log.includes('rms8:pin_b1'), false, 'لا مستند أرقام');
  // والاستماع اللحظي والقراءة بنمطيها: صفر قراءة لأي مستند أرقام
  await E.brRead('b1', false); E.pinCompose('b1', await E.brCompose('b1', get('rms8:br_b1')));
  assert.ok(reads.includes('rms8:br_b1'), 'سجل القراءات يعمل'); assert.deepEqual(reads.filter(k => /^rms8:pin_/.test(k)), [], 'بلا مفتاح: صفر قراءة لمستند الأرقام');
});

test('2) المعاينة: صفر كتابة، والأعداد صحيحة مع المكرر واليتيم والباقي من v24 — وبلا أي تجزئة في الصفوف أو Excel', async () => {
  seed(); log.length = 0;
  const P = await E.pinSplitPlan('b1');
  assert.equal(log.length, 0, 'صفر كتابة');
  assert.equal(P.ok, true); assert.equal(P.on, false); assert.equal(P.legacyN, 5); assert.equal(P.pinExists, false);
  assert.equal(P.moveN, 2, 'e1 و e2'); assert.equal(P.dupN, 1, 'e1 مكرر'); assert.equal(P.orphanN, 2, 'e3 غير نشط و«gone» ليس موظفًا في الفرع');
  assert.deepEqual(P.leftover, [{ employeeId: 'e4', name: 'موظف د' }], 'attendancePinHash باقٍ بلا سجل — يُعرض ولا يُنقل');
  const e1 = P.rows.find(x => x.employeeId === 'e1'); assert.equal(e1.updatedAt, '2026-12-05T00:00:00Z', 'المكرر: الأحدث'); assert.equal(e1.format, 'p2'); assert.equal(e1.dup, 2);
  assert.equal(P.rows.find(x => x.employeeId === 'e2').format, 'sha');
  const txt = JSON.stringify(P.rows) + JSON.stringify(E.pinPlanRows(P)) + JSON.stringify(P.leftover);
  for (const h of [H1, H2, SHA, 'd'.repeat(64)]) assert.equal(txt.includes(h), false, 'لا تجزئة في المعروض أو المصدَّر');
  assert.equal(E.pinPlanRows(P)[0].length, E.PIN_PLAN_HEAD.length);
});

test('3) النقل: مستند الأرقام = الهدف، والمفتاح في المنشأة والدليل، والحقل القديم لا يبقى فيه إلا اليتيم، وإعادة التشغيل «لا تغيير»', async () => {
  seed();
  const r = await E.pinSplitBranch('b1', ADMIN, { backup: okBackup });
  assert.equal(r.ok, true, r.err); assert.equal(r.n, 2); assert.equal(r.stripped, true); assert.equal(r.orphans, 2);
  const pv = get('rms8:pin_b1'); assert.equal(pv.b, 'b1');
  assert.deepEqual(pv.hrPins.map(p => [p.employeeId, p.pinHash, p.badgeHash]).sort(), [['e1', H2, ''], ['e2', SHA, 'd'.repeat(64)]], 'التجزئات كما هي (قرار المالك 3)');
  assert.deepEqual(get('rms8:org').hrPinDoc.branches, ['b1']); assert.deepEqual(get('rms8:dir').hrPinDoc, { branches: ['b1'] });
  assert.deepEqual(get('rms8:br_b1').hrPins.map(p => p.id).sort(), ['p3', 'p9'], 'اليتيم لا يُنقل ولا يُحذف (قرار المالك 4)');
  assert.equal(get('rms8:br_b1').closings.length, 1, 'باقي مستند الفرع لم يُمس');
  assert.deepEqual(E.pinModeOf(), ['b1']);
  log.length = 0; const again = await E.pinSplitBranch('b1', ADMIN, { backup: okBackup });
  assert.equal(again.already, true); assert.equal(log.length, 0, 'إعادة التشغيل بلا كتابة');
});

test('3ب) الشروط: غير المسؤول مرفوض، والإصدار الإلزامي الأقل مرفوض، وفشل النسخة الاحتياطية يوقف كل شيء', async () => {
  seed(); log.length = 0;
  assert.match((await E.pinSplitBranch('b1', BM, { backup: okBackup })).err, /مسؤول النظام/);
  assert.match((await E.pinSplitBranch('b1', ADMIN, { backup: okBackup, rel: { minCv: E.PIN_MIN_CV - 1 } })).err, /الإصدار الإلزامي/);
  assert.match((await E.pinSplitBranch('b1', ADMIN, { backup: async () => false })).err, /النسخة الاحتياطية/);
  assert.match((await E.pinSplitBranch('b1', ADMIN, {})).err, /النسخة الاحتياطية/, 'بلا نسخة احتياطية لا نقل');
  assert.equal(log.length, 0, 'لا كتابة في أي حالة'); assert.equal(E.pinMovePre(ADMIN, null, true), 'تعذّرت قراءة الإصدار الإلزامي — أعد المحاولة');
  assert.equal(E.pinMovePre(ADMIN, { minCv: E.PIN_MIN_CV }, true), '');
  assert.match((await E.pinUnsplitBranch('b1', BM)).err, /مسؤول النظام/);
});

test('4) فشل التحقق بعد كتابة مستند الأرقام: لا مفتاح، ومستند الفرع والدليل كما هما', async () => {
  seed(); const brBefore = mem.get('rms8:br_b1');
  // قبل الكتابة لا مستند (null)؛ بعدها تعيد القراءة نسخة ناقصة سجلًا
  corrupt = (k, v) => { if (k !== 'rms8:pin_b1') return v; const o = JSON.parse(v); o.hrPins = o.hrPins.slice(1); return JSON.stringify(o); };
  const r = await E.pinSplitBranch('b1', ADMIN, { backup: okBackup });
  corrupt = null;
  assert.equal(r.ok, false); assert.match(r.err, /فشل التحقق/);
  assert.equal(get('rms8:org').hrPinDoc, undefined, 'المفتاح لم يُضبط'); assert.equal(mem.has('rms8:dir'), false, 'الدليل لم يُكتب');
  assert.equal(mem.get('rms8:br_b1'), brBefore, 'مستند الفرع لم يُمس'); assert.deepEqual(E.pinModeOf(), []);
});

test('5) الوضع الجديد: حفظ كاشير (إغلاق) لا يكتب مستند الأرقام، وتغيير رقم يكتب مستند الأرقام وحده، والسجل المحقون في الحقل القديم يُتجاهل', async () => {
  seed(); assert.equal((await E.pinSplitBranch('b1', ADMIN, { backup: okBackup })).ok, true);
  const legacyAfter = get('rms8:br_b1').hrPins;
  // (أ) حفظ إغلاق على الفرع المنقول
  let r = await E.brRead('b1', true);
  assert.deepEqual(r.value.hrPins.map(p => p.employeeId).sort(), ['e1', 'e2'], 'الأرقام من مستندها وحده');
  const pinBefore = mem.get('rms8:pin_b1'); log.length = 0;
  const strip = (v) => Object.fromEntries(E.BR_COLS.map(c => [c, v[c] || []]));
  let doc = { ...strip(r.value), closings: [...r.value.closings, { id: 'c2', branchId: 'b1' }], rev: 5, wtag: 'w-a' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'ok');
  assert.deepEqual(log, ['rms8:br_b1'], 'مستند الفرع وحده'); assert.equal(mem.get('rms8:pin_b1'), pinBefore);
  assert.deepEqual(get('rms8:br_b1').hrPins, legacyAfter, 'الحقل القديم يمر كما هو'); assert.equal(get('rms8:br_b1').closings.length, 2);
  for (const k of ['_pinSrc', '_pinLegacy', '_pinMissing']) assert.equal(k in get('rms8:br_b1'), false, 'لا علامات في المخزَّن');
  // (ب) مدير يغيّر رقم e1
  r = await E.brRead('b1', true); const brBefore = mem.get('rms8:br_b1'); log.length = 0;
  doc = { ...strip(r.value), hrPins: r.value.hrPins.map(p => p.employeeId === 'e1' ? { ...p, pinHash: H1, updatedAt: '2026-12-14T00:00:00Z' } : p), rev: 6, wtag: 'w-b' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'ok');
  assert.deepEqual(log, ['rms8:pin_b1'], 'مستند الأرقام وحده'); assert.equal(mem.get('rms8:br_b1'), brBefore, 'مستند الفرع لم يُكتب');
  assert.equal(get('rms8:pin_b1').hrPins.find(p => p.employeeId === 'e1').pinHash, H1);
  // (ج) كاشير يحقن سجلًا في الحقل القديم مباشرة (القواعد لا تمنعه) ⇒ مُتجاهَل
  const raw = get('rms8:br_b1'); put('rms8:br_b1', { ...raw, hrPins: [...raw.hrPins, pinRec('evil', 'e2', H2, '2027-01-01T00:00:00Z'), pinRec('evil2', 'e4', H2)] });
  r = await E.brRead('b1', true);
  assert.equal(r.value.hrPins.some(p => p.id === 'evil' || p.id === 'evil2'), false, 'الحقل القديم لا يُدمج');
  assert.equal(r.value.hrPins.find(p => p.employeeId === 'e2').pinHash, SHA);
  const c = E.pinCompose('b1', await E.brCompose('b1', get('rms8:br_b1')));
  assert.equal(c.hrPins.some(p => p.id === 'evil' || p.id === 'evil2'), false, 'ولا في الاستماع اللحظي');
  // (د) مستند الأرقام مفقود والفرع منقول ⇒ لا أرقام (إغلاق آمن) لا رجوع للقديم
  mem.delete('rms8:pin_b1'); r = await E.brRead('b1', true);
  assert.deepEqual(r.value.hrPins, []); assert.equal(r.value._pinMissing, true);
});

test('6) التراجع: الأرقام تعود للحقل القديم (مع اليتيم)، ويُزال المفتاح، ويبقى مستند الأرقام — ونقل لاحق لا يعيد رقمًا قديمًا منه', async () => {
  seed(); await E.pinSplitBranch('b1', ADMIN, { backup: okBackup });
  const pinDoc = mem.get('rms8:pin_b1');
  const u = await E.pinUnsplitBranch('b1', ADMIN);
  assert.equal(u.ok, true, u.err); assert.equal(u.n, 2);
  assert.deepEqual(get('rms8:br_b1').hrPins.map(p => p.employeeId).sort(), ['e1', 'e2', 'e3', 'gone']);
  assert.equal(get('rms8:org').hrPinDoc, undefined, 'آخر فرع ⇒ المفتاح يُحذف كليًا'); assert.equal('hrPinDoc' in get('rms8:dir'), false);
  assert.equal(mem.get('rms8:pin_b1'), pinDoc, 'مستند الأرقام باقٍ (لا حذف)'); assert.deepEqual(E.pinModeOf(), []);
  const r = await E.brRead('b1', true); assert.equal('_pinSrc' in r.value, false, 'عاد الوضع القديم');
  assert.equal((await E.pinUnsplitBranch('b1', ADMIN)).already, true);
  // بعد التراجع يُلغى رقم e1 في الحقل القديم؛ ثم نقل جديد: مستند الأرقام القديم لا يعيده
  const raw = get('rms8:br_b1'); put('rms8:br_b1', { ...raw, hrPins: raw.hrPins.filter(p => p.employeeId !== 'e1') });
  const P = await E.pinSplitPlan('b1'); assert.equal(P.pinExists, true); assert.equal(P.moveN, 1);
  assert.equal((await E.pinSplitBranch('b1', ADMIN, { backup: okBackup })).ok, true);
  assert.deepEqual(get('rms8:pin_b1').hrPins.map(p => p.employeeId), ['e2'], 'المرجع الحقل القديم — لا يعود رقم e1 الملغى');
});

test('7) النسخة الليلية: مستند الأرقام يغلب للفرع المنقول (بلا تكرار مع ما بقي في الحقل القديم)، والفرع غير المنقول كما كان، والمستند الخام محفوظ', () => {
  const org = { branches: [{ id: 'b1' }, { id: 'b2' }], hrPinDoc: { branches: ['b1'] } };
  const L = composeLogical({ rms8_org: org,
    rms8_br_b1: { hrPins: [pinRec('old', 'e1', SHA), pinRec('orph', 'gone', SHA)], closings: [{ id: 'c1', branchId: 'b1' }] },
    rms8_pin_b1: { b: 'b1', hrPins: [pinRec('new', 'e1', H1)] },
    rms8_br_b2: { hrPins: [pinRec('x2', 'e9', SHA, undefined, { branchId: 'b2' })] },
    rms8_pin_b2: { b: 'b2', hrPins: [pinRec('stale', 'e9', H1, undefined, { branchId: 'b2' })] } });
  assert.deepEqual(L.ops.hrPins.map(p => p.id).sort(), ['new', 'x2'], 'b1 من مستند الأرقام وحده؛ b2 (غير منقول) من الحقل القديم');
  assert.equal(L.ops.closings.length, 1);
  assert.deepEqual(Object.keys(L.pin).sort(), ['rms8_pin_b1', 'rms8_pin_b2'], 'المستندات الخام محفوظة كما هي');
  const L0 = composeLogical({ rms8_org: { branches: [{ id: 'b1' }] }, rms8_br_b1: { hrPins: [pinRec('a', 'e1', SHA)] } });
  assert.equal('pin' in L0, false, 'بلا مستندات أرقام = النسخة كما كانت'); assert.deepEqual(L0.ops.hrPins.map(p => p.id), ['a']);
  // مقياس صغير: 20 فرعًا × 25 موظفًا
  const vals = { rms8_org: { branches: [], hrPinDoc: { branches: [] } } };
  for (let b = 0; b < 20; b++) { const id = 'b' + b; vals.rms8_org.branches.push({ id }); if (b % 2) vals.rms8_org.hrPinDoc.branches.push(id);
    const L2 = Array.from({ length: 25 }, (_, i) => pinRec(id + 'p' + i, id + 'e' + i, H1, undefined, { branchId: id }));
    vals['rms8_br_' + id] = { hrPins: b % 2 ? L2.slice(0, 3) : L2 }; if (b % 2) vals['rms8_pin_' + id] = { b: id, hrPins: L2 }; }
  const L3 = composeLogical(vals); assert.equal(L3.ops.hrPins.length, 500); assert.equal(new Set(L3.ops.hrPins.map(p => p.employeeId)).size, 500);
});

test('مقياس: معاينة ونقل 20 فرعًا × 25 موظفًا (بيانات وهمية) — الأعداد صحيحة', async () => {
  mem.clear(); E.pinModeSet({});
  const org = { branches: [], employees: [] };
  for (let b = 0; b < 20; b++) { const id = 's' + b; org.branches.push({ id, name: id });
    const L = []; for (let i = 0; i < 25; i++) { org.employees.push({ id: id + 'e' + i, name: 'م' + i, branchId: id, isActive: true }); L.push({ id: id + 'p' + i, branchId: id, employeeId: id + 'e' + i, pinHash: H1, badgeHash: '', updatedAt: '2026-12-01T00:00:00Z' }); }
    put('rms8:br_' + id, { hrPins: L, closings: [] }); }
  put('rms8:org', org);
  let moved = 0;
  for (const b of org.branches) { const P = await E.pinSplitPlan(b.id); assert.equal(P.moveN, 25); const r = await E.pinSplitBranch(b.id, ADMIN, { backup: okBackup }); assert.equal(r.ok, true, r.err); moved += r.n; assert.deepEqual(get('rms8:br_' + b.id).hrPins, []); }
  assert.equal(moved, 500); assert.equal(get('rms8:org').hrPinDoc.branches.length, 20); assert.equal(get('rms8:dir').hrPinDoc.branches.length, 20);
});

test('F1) التجميع في جلسة مركزية/متعددة الفروع: سجل محقون في المركزي أو في فرع غير منقول لا يحجب سجل الفرع المنقول (ولا يتسرّب إليه عند الحفظ)', () => {
  const pr = (id, b, emp, h) => ({ id, branchId: b, employeeId: emp, pinHash: h, badgeHash: '', updatedAt: '2026-12-01T00:00:00Z' });
  const org = { hrPinDoc: { branches: ['bB'] }, employees: [{ id: 'e1', branchId: 'bB' }, { id: 'e2', branchId: 'bA' }, { id: 'e5', branchId: 'bB' }] };
  E.pinModeSet(org);
  const core = { hrPins: [pr('c1', undefined, 'e1', SHA), pr('c2', 'bB', 'e1', SHA)] };   // المركزي يكتبه المحاسب ومراقب التكلفة
  const brA = { hrPins: [pr('a1', 'bA', 'e1', SHA), pr('a2', 'bB', 'e5', SHA), pr('a3', 'bA', 'e2', H2), pr('a4', 'bB', 'e9', SHA)] };   // كاشير الفرع غير المنقول
  const brB = E.pinJoin({ hrPins: [pr('legacyB', 'bB', 'e1', SHA)] }, { b: 'bB', hrPins: [pr('b1', 'bB', 'e1', H1)] });
  const ops = E.composeOps(core, { bA: brA, bB: brB });
  assert.deepEqual(ops.hrPins.filter(p => p.employeeId === 'e1').map(p => p.id), ['b1'], 'e1: سجل مستند الأرقام للفرع المنقول وحده');
  assert.equal(ops.hrPins.find(p => p.employeeId === 'e1').pinHash, H1);
  assert.equal(ops.hrPins.some(p => p.employeeId === 'e5'), false, 'موظف الفرع المنقول بلا سجل في مستنده ⇒ لا سجل (لا ملء من مصدر آخر)');
  assert.equal(ops.hrPins.some(p => p.id === 'a4'), false, 'سجل في فرع غير منقول يحمل رقم فرع منقول ⇒ مرفوض');
  assert.deepEqual(ops.hrPins.filter(p => p.employeeId === 'e2').map(p => p.id), ['a3'], 'موظف الفرع غير المنقول كما كان');
  // الحفظ: التقسيم لا ينقل أي سجل محقون إلى مستند أرقام الفرع المنقول
  const { core: c2, br } = E.splitOps(ops, ['bA', 'bB']);
  assert.deepEqual(br.bB.hrPins.map(p => p.id), ['b1']); assert.deepEqual(c2.hrPins, []);
  // الاستماع اللحظي (pinCompose ثم التجميع) — جلسة فرع غير منقول فيها الدليل وحده (بلا مستند الفرع المنقول)
  const ops2 = E.composeOps(null, { bA: E.pinCompose('bA', brA) });
  assert.deepEqual(ops2.hrPins.map(p => p.id), ['a3'], 'مرجع الموظفين من الدليل يكفي');
  // التغطية بعضوية مستند الأرقام وحدها (موظف غير معروف في الدليل)
  E.pinModeSet({ hrPinDoc: { branches: ['bB'] }, employees: [] });
  const ops3 = E.composeOps(core, { bA: { hrPins: [pr('a1', 'bA', 'e1', SHA)] }, bB: brB });
  assert.deepEqual(ops3.hrPins.map(p => p.id), ['b1']);
  // الوضع القديم (بلا مفتاح): كما كان حرفيًا — المركزي ثم الفروع
  E.pinModeSet({});
  const L = E.composeOps(core, { bA: brA }); assert.deepEqual(L.hrPins.map(p => p.id), ['c1', 'c2', 'a1', 'a2', 'a3', 'a4']);
});

test('مراجعة الأمن (الجولة الثانية): سجل لفرع آخر داخل مستند أرقام فرع منقول يُهمل — لا يظلّل سجل فرعه ولا يُنقل إليه عند الحفظ', () => {
  const pr = (id, b, emp, h) => ({ id, branchId: b, employeeId: emp, pinHash: h, badgeHash: '', updatedAt: '2026-12-01T00:00:00Z' });
  for (const bBon of [true, false]) {
    E.pinModeSet({ hrPinDoc: { branches: bBon ? ['bA', 'bB'] : ['bA'] }, employees: [{ id: 'eA', branchId: 'bA' }, { id: 'eB', branchId: 'bB' }] });
    // مدير الفرع A يضع في pin_bA سجلًا لموظف الفرع B (بفرع B وبفرع A)
    const brA = E.pinJoin({ hrPins: [] }, { b: 'bA', hrPins: [pr('a1', 'bA', 'eA', H1), pr('evil', 'bB', 'eB', SHA), pr('evil2', 'bA', 'eB', SHA)] });
    const brB = bBon ? E.pinJoin({ hrPins: [] }, { b: 'bB', hrPins: [pr('b1', 'bB', 'eB', H2)] }) : { hrPins: [pr('b1', 'bB', 'eB', H2)] };
    const ops = E.composeOps(null, { bA: brA, bB: brB });
    assert.deepEqual(ops.hrPins.map(p => p.id).sort(), ['a1', 'b1'], 'الفرع B ' + (bBon ? 'منقول' : 'غير منقول'));
    assert.equal(ops.hrPins.find(p => p.employeeId === 'eB').id, 'b1');
    const { br } = E.splitOps(ops, ['bA', 'bB']);
    assert.deepEqual(br.bB.hrPins.map(p => p.id), ['b1'], 'لا يُنقل السجل الدخيل إلى الفرع B عند الحفظ');
    assert.deepEqual(br.bA.hrPins.map(p => p.id), ['a1']);
  }
  E.pinModeSet({});
});
test('مراجعة الأمن (الجولة الثالثة): سجل مُهمل في مستند الأرقام (موظف نُقل لفرع آخر) لا يجعل حفظ الكاشير يكتب مستند الأرقام، ويبقى كما هو عند حفظ المدير', async () => {
  seed(); assert.equal((await E.pinSplitBranch('b1', ADMIN, { backup: okBackup })).ok, true);
  // e2 نُقل إلى الفرع b2 في ملفه، وسجله القديم باقٍ في pin_b1
  const org = get('rms8:org'); org.employees = org.employees.map(e => e.id === 'e2' ? { ...e, branchId: 'b2' } : e); put('rms8:org', org); E.pinModeSet(org);
  let r = await E.brRead('b1', true);
  const ops = E.composeOps(null, { b1: r.value });
  assert.deepEqual(ops.hrPins.map(p => p.employeeId), ['e1'], 'سجل e2 مُهمل عند القراءة');
  const strip = (v) => Object.fromEntries(E.BR_COLS.map(c => [c, v[c] || []]));
  // (أ) حفظ كاشير لا يغيّر أي رقم ⇒ مستند الفرع وحده (لو كُتب مستند الأرقام لرفضته القواعد ففشل الحفظ كله)
  const pinBefore = mem.get('rms8:pin_b1'); log.length = 0;
  let doc = { ...strip(r.value), hrPins: E.splitOps(ops, ['b1']).br.b1.hrPins, closings: [...r.value.closings, { id: 'c9', branchId: 'b1' }], rev: 7, wtag: 'w-c' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'ok');
  assert.deepEqual(log, ['rms8:br_b1'], 'لا كتابة لمستند الأرقام'); assert.equal(mem.get('rms8:pin_b1'), pinBefore);
  // (ب) مدير يغيّر رقم e1 ⇒ يُكتب مستند الأرقام، وسجل e2 المُهمل يبقى كما هو (لا يُحذف ولا يُعتمد)
  r = await E.brRead('b1', true); log.length = 0;
  const mine = r.value.hrPins.filter(p => p.employeeId === 'e1').map(p => ({ ...p, pinHash: H1 }));
  doc = { ...strip(r.value), hrPins: mine, rev: 8, wtag: 'w-d' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'ok');
  assert.deepEqual(log, ['rms8:pin_b1']);
  const saved = get('rms8:pin_b1').hrPins;
  assert.equal(saved.find(p => p.employeeId === 'e1').pinHash, H1);
  assert.equal(saved.some(p => p.employeeId === 'e2'), true, 'السجل المُهمل باقٍ كما هو');
  // (ج) رقم جديد لا يقبله الفرع (e2 صار في b2) لا يُسقط بصمت: فشل صريح ولا كتابة
  r = await E.brRead('b1', true); log.length = 0;
  doc = { ...strip(r.value), hrPins: [...r.value.hrPins, pinRec('n2', 'e2', H2, '2026-12-14T00:00:00Z')], rev: 9, wtag: 'w-e' };
  assert.equal(await E.brWrite('b1', doc, r.value), 'fail'); assert.deepEqual(log, []);
  E.pinModeSet({});
});
test('مراجعة الأمن (ب): التراجع لا يعيد ما كُتب في الحقل القديم بعد النقل افتراضيًا، والمعاينة تعدّه', async () => {
  seed(); assert.equal((await E.pinSplitBranch('b1', ADMIN, { backup: okBackup })).ok, true);
  const movedAt = get('rms8:pin_b1').movedAt; assert.ok(movedAt);
  const raw = get('rms8:br_b1'); put('rms8:br_b1', { ...raw, hrPins: [...raw.hrPins, pinRec('evil', 'e4', H2, '2099-01-01T00:00:00Z')] });   // محقون بعد النقل (e4 بلا سجل في مستند الأرقام)
  log.length = 0; const P = await E.pinUnsplitPlan('b1');
  assert.equal(log.length, 0, 'المعاينة بلا كتابة'); assert.equal(P.ok, true); assert.equal(P.lateN, 1); assert.deepEqual(P.late, [{ employeeId: 'e4', updatedAt: '2099-01-01T00:00:00Z' }]);
  assert.equal(JSON.stringify(P).includes(H2), false, 'لا تجزئة في المعاينة');
  const u = await E.pinUnsplitBranch('b1', ADMIN); assert.equal(u.ok, true, u.err); assert.equal(u.lateN, 1); assert.equal(u.lateKept, false);
  const ids = get('rms8:br_b1').hrPins.map(p => p.id);
  assert.equal(ids.includes('evil'), false, 'المحقون بعد النقل لا يعود'); assert.ok(ids.includes('p3') && ids.includes('p9'), 'اليتيم السابق للنقل يبقى');
  // بالاختيار الصريح يعود
  seed(); await E.pinSplitBranch('b1', ADMIN, { backup: okBackup });
  const raw2 = get('rms8:br_b1'); put('rms8:br_b1', { ...raw2, hrPins: [...raw2.hrPins, pinRec('evil', 'e4', H2, '2099-01-01T00:00:00Z')] });
  assert.equal((await E.pinUnsplitBranch('b1', ADMIN, { keepLate: true })).ok, true);
  assert.ok(get('rms8:br_b1').hrPins.some(p => p.id === 'evil'));
});
