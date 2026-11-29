/**
 * v56.76 — المرحلة 3 الخطوة 3 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §2.3–§2.4 والملحق B):
 * قواعد السجل العام ops_rec/{kind}_{src} لأنواع المخزون — قبول ورفض لكل ثابت (ث44–ث52 في tests/security/CONSTITUTION.md)
 * على قواعد الطيف وقواعد المنشآت المولَّدة (RULES_FILE=firestore.tenant.rules).
 * الشكل هو ما يكتبه opsrMirror في App.jsx حرفيًا: { ...recRecord, rev:1, by, at, updBy, upd, cv } للإنشاء
 * و{ ...recRecord, rev: increment(1), updBy, upd, cv } للتعديل و{ status:'void', voidData, rev: increment(1), … } للإلغاء.
 * كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, writeBatch, collection, query, where, serverTimestamp, Timestamp, increment } from 'firebase/firestore';

const RULES = fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8');
const PID = process.env.RULES_FILE ? 'opsrec76-tenant-test' : 'opsrec76-test';
let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', ho: 'ho@test.com', ctl: 'ctl@test.com', view: 'view@test.com',
  cash: 'cash@test.com', bm: 'bm@test.com', reg: 'reg@test.com', cashB: 'cashb@test.com', nobody: 'nobody@test.com' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const seed = (col, id, x) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), col, id), x));
const unseed = (col, id) => env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), col, id)));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
let n = 0; const sid = (p) => p + (++n);
const DATA = '{"id":"x","qty":1}';
const rec = (kind, src, k, x = {}) => ({ kind, src, branchId: 'A', date: '2026-11-10', ym: '2026-11', status: 'posted', digest: sha(x.data || DATA), data: DATA,
  rev: 1, by: U[k], at: serverTimestamp(), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x });
const ref = (d, kind, src) => doc(d, 'ops_rec', kind + '_' + src);
const put = (k, kind, src, x) => setDoc(ref(as(k), kind, src), rec(kind, src, k, x));
const seedRec = async (kind, x = {}) => { const s = sid('s'); await seed('ops_rec', kind + '_' + s, { ...rec(kind, s, 'owner', x), at: Timestamp.now(), upd: Timestamp.now() }); return s; };
const upd = (k, kind, src, x = {}) => updateDoc(ref(as(k), kind, src), { rev: increment(1), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x });
const VOID = JSON.stringify({ why: 'src-del', at: '2026-11-11T10:00:00Z' });

before(async () => {
  env = await initializeTestEnvironment({ projectId: PID, firestore: { rules: RULES } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('fin', { scope: 'all', role: 'finance_department' });
    await m('ho', { scope: 'all', role: 'head_office' });
    await m('ctl', { scope: 'all', role: 'cost_controller' });
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' });
    await m('reg', { scope: 'branch', branchId: '', branchIds: ['A'], role: 'regional_manager' });
    await m('cashB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'fin_periods', 'locks'), { lockedTo: '2026-10-31', by: U.owner, at: Timestamp.now() });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('ث44 القراءة: المدير والمركز كل شيء، والفرع سجلات فرعه فقط — لا فرعًا آخر ولا السجل المركزي', async () => {
  const a = await seedRec('whMoves'), c = await seedRec('stockMoves', { branchId: '' });
  for (const k of ['owner', 'fin', 'view']) { await assertSucceeds(getDoc(ref(as(k), 'whMoves', a)), k); await assertSucceeds(getDoc(ref(as(k), 'stockMoves', c)), k + ' مركزي'); }
  for (const k of ['cash', 'bm', 'reg']) await assertSucceeds(getDoc(ref(as(k), 'whMoves', a)), k);
  await assertFails(getDoc(ref(as('cashB'), 'whMoves', a)), 'فرع آخر');
  for (const k of ['cash', 'reg', 'cashB']) await assertFails(getDoc(ref(as(k), 'stockMoves', c)), k + ' لا يقرأ المركزي');
  await assertFails(getDoc(ref(as('nobody'), 'whMoves', a)), 'غير عضو');
  await assertSucceeds(getDocs(query(collection(as('cash'), 'ops_rec'), where('branchId', '==', 'A'))), 'استعلام الفرع بفرعه');
  await assertFails(getDocs(query(collection(as('cash'), 'ops_rec'), where('branchId', '==', 'B'))), 'استعلام فرع آخر');
  await assertFails(getDocs(collection(as('cash'), 'ops_rec')), 'الفرع لا يقرأ المجموعة كلها');
  await assertSucceeds(getDocs(query(collection(as('fin'), 'ops_rec'), where('kind', 'in', ['whMoves', 'stockMoves']))), 'المركز يستعلم بالنوع');
});

test('ث45 نطاق الكاتب: الفرع لفرعه، والنوع المركزي (stockMoves) والسجل المركزي للمركز والمدير وحدهما، والعرض فقط لا يكتب', async () => {
  await assertSucceeds(put('cash', 'whMoves', sid('c')), 'كاشير الفرع لحركة فرعه');
  await assertSucceeds(put('reg', 'whTransfers', sid('c'), { status: 'requested' }), 'الإقليمي لفرعه المسند');
  await assertSucceeds(put('fin', 'whMoves', sid('c')), 'المركز لحركة فرع');
  await assertFails(put('cashB', 'whMoves', sid('c')), 'فرع آخر');
  await assertFails(put('cash', 'whMoves', sid('c'), { branchId: '' }), 'الفرع لا يكتب السجل المركزي');
  await assertFails(put('cash', 'stockMoves', sid('c'), { branchId: '' }), 'الفرع لا يكتب حركة المستودع الرئيسي');
  await assertFails(put('fin', 'stockMoves', sid('c')), 'stockMoves مركزي فقط (فرعه "")');
  await assertSucceeds(put('fin', 'stockMoves', sid('c'), { branchId: '' }), 'المركز');
  await assertSucceeds(put('owner', 'stockMoves', sid('c'), { branchId: '' }), 'المدير');
  await assertSucceeds(put('ctl', 'wasteRequests', sid('c'), { branchId: '', status: 'pending' }), 'مراقب التكاليف مركزي');
  await assertFails(put('view', 'whMoves', sid('c')), 'العرض فقط');
  await assertFails(put('view', 'stockMoves', sid('c'), { branchId: '' }), 'العرض فقط مركزي');
  await assertFails(put('nobody', 'whMoves', sid('c')), 'غير عضو');
});

test('ث46 الهوية والشكل عند الإنشاء: by/at/upd/rev، لا void، النوع ضمن الجدول، المعرّف = kind_src، الحقول والحجم', async () => {
  const bad = { 'بريد آخر': { by: U.bm }, 'updBy آخر': { updBy: U.bm }, 'at ليس وقت الخادم': { at: Timestamp.fromMillis(1) }, 'upd ليس وقت الخادم': { upd: Timestamp.fromMillis(1) },
    'rev ≠ 1': { rev: 2 }, 'void عند الإنشاء': { status: 'void', voidData: VOID }, 'voidData عند الإنشاء': { voidData: VOID }, 'حالة خارج الجدول': { status: 'approved' },
    'حقل زائد': { extra: 1 }, 'ym لا يطابق التاريخ': { ym: '2026-12' }, 'تاريخ غير صالح': { date: '2026-11', ym: '2026-11' }, 'بصمة غير صالحة': { digest: 'x' },
    'نص أكبر من 200 KB': { data: 'x'.repeat(200001) }, 'فرع غير صالح': { branchId: 'A/B' }, 'إصدار بلا cv': { cv: 'x' }, 'amtH كسري': { amtH: 1.5 } };
  for (const [why, x] of Object.entries(bad)) await assertFails(put('cash', 'whMoves', sid('h'), x)).catch(e => { throw new Error(why + ': ' + e.message); });
  await assertFails(put('cash', 'whMoves', sid('h'), { data: '{"qty":2}', digest: sha(DATA) })).catch(e => { throw new Error('البصمة لا تطابق النص: ' + e.message); });
  await assertSucceeds(put('cash', 'whMoves', sid('h'), { amtH: 1250 }), 'amtH عدد صحيح اختياري');
  const AR = '{"note":"هدر طماطم — تالف 😀","qty":-2.5}';
  await assertSucceeds(put('cash', 'whMoves', sid('h'), { data: AR, digest: sha(AR) }), 'البصمة = sha256 لنص UTF-8 (عربي ورموز) يتحقق منها الخادم');
  const s = sid('h');
  await assertFails(setDoc(doc(as('cash'), 'ops_rec', 'whMoves_' + s + 'x'), rec('whMoves', s, 'cash')), 'المعرّف لا يطابق src');
  await assertFails(setDoc(doc(as('cash'), 'ops_rec', 'posOrders_' + s), rec('posOrders', s, 'cash')), 'نوع ليس في الجدول');
  await assertFails(setDoc(doc(as('cash'), 'ops_rec', 'whMoves_a.b'), rec('whMoves', 'a.b', 'cash')), 'src بأحرف غير مسموحة');
  const missing = rec('whMoves', s, 'cash'); delete missing.ym; await assertFails(setDoc(ref(as('cash'), 'whMoves', s), missing), 'حقل إلزامي ناقص');
  // إصدار أقدم من الحد الأدنى
  await seed('platform', 'release', { minCv: 567600, cutover: '2026-01-01', at: 1, by: U.owner });
  try { await assertFails(put('cash', 'whMoves', sid('h')), 'cv أقدم من minCv'); await assertSucceeds(put('cash', 'whMoves', sid('h'), { cv: 567600 })); }
  finally { await unseed('platform', 'release'); }
});

test('ث47 قفل الفترة على الخادم للأنواع المالية فقط (قرار المالك 6): إنشاء وتعديل وإلغاء — ويسري على المدير', async () => {
  const locked = { date: '2026-10-20', ym: '2026-10' };
  for (const k of ['cash', 'fin', 'owner']) await assertFails(put(k, 'whMoves', sid('l'), locked), 'حركة فرع في فترة مقفلة — ' + k);
  await assertFails(put('fin', 'stockMoves', sid('l'), { ...locked, branchId: '' }), 'stockMoves مقفل');
  await assertFails(put('bm', 'whTransfers', sid('l'), { ...locked, status: 'sent' }), 'تحويل مقفل');
  await assertSucceeds(put('cash', 'wasteRequests', sid('l'), { ...locked, status: 'pending' }), 'طلب الهدر غير مالي');
  await assertSucceeds(put('cash', 'countSessions', sid('l'), { ...locked, status: 'submitted' }), 'جلسة الجرد غير مالية');
  await assertSucceeds(put('cash', 'stockCounts', sid('l'), locked), 'سجل الجرد غير مالي');
  const a = await seedRec('whMoves', { ...locked, status: 'active' });
  await assertFails(upd('owner', 'whMoves', a, { data: '{"qty":2}', digest: sha('{"qty":2}') }), 'تعديل حركة في فترة مقفلة (حتى المدير)');
  await assertFails(upd('owner', 'whMoves', a, { status: 'void', voidData: VOID }), 'إلغاء حركة في فترة مقفلة');
  const w = await seedRec('countSessions', { ...locked, status: 'recount' });
  await assertSucceeds(upd('bm', 'countSessions', w, { status: 'submitted', data: '{"c2":1}', digest: sha('{"c2":1}') }), 'غير المالي يُعدَّل في فترة مقفلة');
});

test('ث48 الثبات بعد الاعتماد/الترحيل (قرار المالك 4): قبله يتغير المحتوى، وبعده الإلغاء وحده بلا تغيير المحتوى ومع voidData، والملغى نهائي', async () => {
  const D2 = '{"qty":2}';
  const a = await seedRec('whMoves', { status: 'active' });
  await assertSucceeds(upd('cash', 'whMoves', a, { data: D2, digest: sha(D2) }), 'نشط ⇒ المحتوى يتغير (قبل الترحيل)');
  await assertSucceeds(upd('cash', 'whMoves', a, { status: 'posted', data: DATA, digest: sha(DATA) }), 'نشط ← مرحّل مع المحتوى');
  await assertFails(upd('cash', 'whMoves', a, { data: D2, digest: sha(D2) }), 'مرحّل ⇒ المحتوى ثابت');
  await assertFails(upd('owner', 'whMoves', a, { digest: sha(D2) }), 'مرحّل ⇒ البصمة ثابتة (المدير أيضًا)');
  await assertFails(upd('cash', 'whMoves', a, { status: 'active' }), 'لا رجوع من المرحّل');
  await assertFails(upd('cash', 'whMoves', a, {}), 'لا تحديث فارغ للمرحّل');
  await assertFails(upd('cash', 'whMoves', a, { status: 'void' }), 'الإلغاء بلا voidData');
  await assertFails(upd('cash', 'whMoves', a, { status: 'void', voidData: VOID, data: D2, digest: sha(D2) }), 'الإلغاء لا يغيّر المحتوى');
  await assertSucceeds(upd('cash', 'whMoves', a, { status: 'void', voidData: VOID }), 'مرحّل ← ملغى');
  await assertFails(upd('owner', 'whMoves', a, { status: 'posted' }), 'الملغى نهائي');
  await assertFails(upd('owner', 'whMoves', a, { voidData: VOID + ' ' }), 'الملغى لا يُعدَّل');
  const t = await seedRec('whTransfers', { status: 'sent' });
  await assertSucceeds(upd('bm', 'whTransfers', t, { status: 'received', data: D2, digest: sha(D2) }), 'في الطريق ← مستلم مع الكميات');
  await assertFails(upd('bm', 'whTransfers', t, { status: 'sent' }), 'المستلم ثابت');
  await assertFails(upd('bm', 'whTransfers', t, { voidData: VOID }), 'voidData بلا إلغاء');
  const c = await seedRec('whTransfers', { status: 'cancelled' });
  await assertFails(upd('owner', 'whTransfers', c, { status: 'requested' }), 'الملغى بالمصدر لا يعود');
});

test('ث49 التزامن والحقول الثابتة عند التعديل: rev يزيد 1 بالضبط، والنوع والمصدر والفرع والتاريخ والمنشئ ووقته ثابتة، والكاتب ووقت الخادم', async () => {
  const a = await seedRec('whMoves', { status: 'active' }); const r = ref(as('cash'), 'whMoves', a);
  const base = { updBy: U.cash, upd: serverTimestamp(), cv: 560000 };
  await assertFails(updateDoc(r, { ...base, rev: 3 }), 'rev + 2');
  await assertFails(updateDoc(r, { ...base }), 'rev بلا زيادة');
  await assertFails(updateDoc(r, { ...base, rev: increment(1), updBy: U.bm }), 'updBy آخر');
  await assertFails(updateDoc(r, { ...base, rev: increment(1), upd: Timestamp.fromMillis(5) }), 'upd ليس وقت الخادم');
  for (const [why, x] of Object.entries({ 'التاريخ': { date: '2026-11-12' }, 'الفرع': { branchId: 'B' }, 'المنشئ': { by: U.cash }, 'وقت الإنشاء': { at: serverTimestamp() }, 'النوع': { kind: 'stockMoves' }, 'المصدر': { src: 'zz' } }))
    await assertFails(updateDoc(r, { ...base, rev: increment(1), ...x }), why + ' ثابت');
  await assertSucceeds(updateDoc(r, { ...base, rev: increment(1) }), 'التحديث الصحيح');
  await assertFails(upd('cashB', 'whMoves', a, {}), 'فرع آخر لا يعدّل');
  await assertFails(upd('view', 'whMoves', a, {}), 'العرض فقط لا يعدّل');
});

test('ث50 الدخول إلى «معتمد/مرفوض» لمعتمدي النوع فقط: الهدر [ROLES:WASTE] والجرد [ROLES:COUNT]', async () => {
  const w = await seedRec('wasteRequests', { status: 'pending' });
  await assertFails(upd('cash', 'wasteRequests', w, { status: 'approved' }), 'الكاشير لا يعتمد الهدر');
  await assertFails(upd('bm', 'wasteRequests', w, { status: 'rejected' }), 'مدير الفرع ليس من معتمدي الهدر');
  await assertSucceeds(upd('reg', 'wasteRequests', w, { status: 'approved' }), 'الإقليمي يعتمد');
  const cs = await seedRec('countSessions', { status: 'submitted' });
  await assertFails(upd('cash', 'countSessions', cs, { status: 'approved' }), 'الكاشير لا يعتمد الجرد');
  await assertSucceeds(upd('bm', 'countSessions', cs, { status: 'approved' }), 'مدير الفرع من معتمدي الجرد');
  await assertFails(put('cash', 'wasteRequests', sid('a'), { status: 'approved' }), 'إنشاء «معتمد» من غير المعتمد');
  await assertSucceeds(put('owner', 'wasteRequests', sid('a'), { status: 'approved' }), 'المدير (نسخ القائم)');
  await assertSucceeds(put('ctl', 'countSessions', sid('a'), { status: 'rejected' }), 'مراقب التكاليف يعتمد/يرفض الجرد');
  await assertSucceeds(put('cash', 'whTransfers', sid('a'), { status: 'rejected' }), 'التحويل بلا قائمة معتمدين (الاعتماد في التطبيق)');
});

test('ث51 الحذف ممنوع دائمًا — الإلغاء بالحالة (المدير أيضًا، والملغى كذلك)', async () => {
  for (const kind of ['whMoves', 'stockMoves', 'whTransfers', 'wasteRequests', 'countSessions', 'stockCounts']) {
    const s = await seedRec(kind, { branchId: kind === 'stockMoves' ? '' : 'A', status: kind === 'whTransfers' ? 'sent' : kind === 'wasteRequests' ? 'pending' : kind === 'countSessions' ? 'submitted' : 'posted' });
    await assertFails(deleteDoc(ref(as('owner'), kind, s)), kind + ' المدير');
    await assertFails(deleteDoc(ref(as('fin'), kind, s)), kind + ' المركز');
  }
  const v = await seedRec('whMoves', { status: 'void', voidData: VOID });
  await assertFails(deleteDoc(ref(as('owner'), 'whMoves', v)), 'الملغى لا يُحذف');
});

test('ث52 أثقل الطلبات المشروعة: دفعة 50 سجلًا (إنشاء وتعديل وإلغاء) بكل السياسات مفعّلة تمر ضمن حدود القواعد، وتُرفض كلها إن خالف سجل واحد', async () => {
  await seed('platform', 'release', { minCv: 560000, cutover: '2026-01-01', at: 1, by: U.owner });
  await seed('platform', 'security', { roles: [], admins: false, at: 1 });
  try {
    const olds = []; for (let i = 0; i < 10; i++) olds.push(await seedRec('whMoves', { status: 'active' }));
    const d = as('cash'), b = writeBatch(d);
    for (let i = 0; i < 30; i++) { const s = sid('b'); b.set(ref(d, 'whMoves', s), rec('whMoves', s, 'cash')); }
    olds.slice(0, 5).forEach(s => b.update(ref(d, 'whMoves', s), { data: '{"qty":9}', digest: sha('{"qty":9}'), status: 'posted', rev: increment(1), updBy: U.cash, upd: serverTimestamp(), cv: 560000 }));
    olds.slice(5).forEach(s => b.update(ref(d, 'whMoves', s), { status: 'void', voidData: VOID, rev: increment(1), updBy: U.cash, upd: serverTimestamp(), cv: 560000 }));
    for (let i = 0; i < 10; i++) { const s = sid('b'); b.set(ref(d, 'wasteRequests', s), rec('wasteRequests', s, 'cash', { status: 'pending' })); }
    await assertSucceeds(b.commit(), 'دفعة 50');
    const b2 = writeBatch(d);
    for (let i = 0; i < 9; i++) { const s = sid('b'); b2.set(ref(d, 'whMoves', s), rec('whMoves', s, 'cash')); }
    const s = sid('b'); b2.set(ref(d, 'whMoves', s), rec('whMoves', s, 'cash', { date: '2026-10-01', ym: '2026-10' }));
    await assertFails(b2.commit(), 'سجل واحد في فترة مقفلة يُفشل الدفعة كلها (ذرية)');
    let got = null; await env.withSecurityRulesDisabled(async (ctx) => { got = (await getDoc(ref(ctx.firestore(), 'whMoves', s))).exists(); });
    assert.equal(got, false, 'لم يُكتب شيء من الدفعة المرفوضة');
  } finally { await unseed('platform', 'release'); await unseed('platform', 'security'); }
});

test('تكامل: ما يكتبه opsrMirror/opsrSeed في App.jsx حرفيًا تقبله القواعد — إنشاء، تعديل قبل الترحيل، إلغاء ما حُذف، والمطابقة نظيفة بعدها', async () => {
  const { buildEngine } = await import('./build-engine.mjs'); const E = await buildEngine();
  const sdk = await import('firebase/firestore');
  const cOf = (k) => ({ f: { ...sdk, db: as(k) }, email: U[k], role: '' });
  const day = '2026-11-12', mv = (id, x = {}) => ({ id, whId: 'wh-a', branchId: 'A', itemId: 'i1', kind: 'out', qty: -1, unitCost: 4, date: day, note: 'صرف للمطبخ', at: day + 'T08:00:00Z', ...x });
  const purchase = mv('e2', { kind: 'purchase', grnRef: 'g1' }); delete purchase.unitCost;
  const B = { whMoves: [] }, A1 = { whMoves: [mv('e1'), purchase, mv('sl_A_' + day + '_i1', { kind: 'sale', auto: true })],
    wasteRequests: [{ id: 'ew1', branchId: 'A', whId: 'wh-a', col: 'whMoves', reason: 'expired', by: 'خالد', at: day + 'T09:00:00Z', date: day, lines: [{ itemId: 'i1', qty: 1, val: 4 }], value: 4, status: 'pending' }] };
  let r = await E.opsrMirror(B, A1, cOf('cash'));
  assert.deepEqual([r.ok, r.fail, r.commits], [3, 0, 1], 'دفعة واحدة من الكاشير (التلقائي لا يُنسخ): ' + r.lastErr);
  const A2 = { ...A1, whMoves: A1.whMoves.filter(m => m.id !== 'e1').map(m => m.id === 'e2' ? { ...m, unitCost: 4.25 } : m) };
  r = await E.opsrMirror(A1, A2, cOf('cash')); assert.deepEqual([r.ok, r.fail], [2, 0], 'تعديل التكلفة + إلغاء المحذوف: ' + r.lastErr);
  const A3 = { ...A2, wasteRequests: A2.wasteRequests.map(w => ({ ...w, status: 'approved', decidedBy: 'ماجد' })) };
  r = await E.opsrMirror(A2, A3, cOf('cash')); assert.equal(r.fail, 1, 'الكاشير لا يعتمد الهدر — يُرفض ويُعدّ إخفاقًا (لا يُفشل الحفظ)');
  r = await E.opsrMirror(A2, A3, cOf('reg')); assert.deepEqual([r.ok, r.fail], [1, 0], 'المعتمد: ' + r.lastErr);
  r = await E.opsrMirror(A3, { ...A3, whMoves: A3.whMoves.map(m => m.id === 'e2' ? { ...m, qty: -3 } : m) }, cOf('cash')); assert.deepEqual([r.writes, r.skip], [0, 1], 'المرحّل لا يُعدَّل — يُتخطى');
  let recs = []; await env.withSecurityRulesDisabled(async (ctx) => { recs = (await getDocs(collection(ctx.firestore(), 'ops_rec'))).docs.map(d => ({ id: d.id, ...d.data() })); });
  const mine = recs.filter(x => /^(whMoves_e|wasteRequests_ew)/.test(x.id));
  assert.equal(E.opsrCompare('whMoves', A3.whMoves, mine).ok, true); assert.equal(E.opsrCompare('whMoves', A3.whMoves, mine).voided, 1);
  assert.equal(E.opsrCompare('wasteRequests', A3.wasteRequests, mine).ok, true);
  assert.equal(mine.find(x => x.id === 'whMoves_e2').rev, 2); assert.equal(mine.find(x => x.id === 'whMoves_e1').status, 'void');
  // البذر: المقفل يُتخطى، والمفتوح يُكتب، ولا تكرار
  const L = [mv('es1'), mv('es2', { date: '2026-10-05', at: '2026-10-05T08:00:00Z' })];
  const s1 = await E.opsrSeed('whMoves', L, '2026-10-31', null, cOf('owner')); assert.deepEqual([s1.ok, s1.fail, s1.locked], [1, 0, 1], s1.lastErr);
  const s2 = await E.opsrSeed('whMoves', L, '2026-10-31', null, cOf('owner')); assert.deepEqual([s2.ok, s2.fail], [1, 0], 'إعادة البذر');
  const s3 = await E.opsrSeed('whMoves', L, '0000-00-00', null, cOf('owner')); assert.equal(s3.fail, 1, 'لو مُرّر تاريخ قفل خاطئ: الخادم يرفض المقفل');
});
