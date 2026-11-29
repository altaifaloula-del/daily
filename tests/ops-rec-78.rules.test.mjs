/**
 * v56.78 — المرحلة 3 الأولوية 4 (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §2.3–§2.4، §3.4):
 * قواعد ops_rec لأنواع الخزينة والرواتب — قبول ورفض لكل ثابت (ث62–ث70 في tests/security/CONSTITUTION.md)
 * على قواعد الطيف وقواعد المنشآت المولَّدة (RULES_FILE=firestore.tenant.rules).
 * الشكل هو ما يكتبه opstMirror/opsrSeed في App.jsx حرفيًا. كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, writeBatch, collection, query, where, serverTimestamp, Timestamp, increment } from 'firebase/firestore';

const RULES = fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8');
const PID = process.env.RULES_FILE ? 'opsrec78-tenant-test' : 'opsrec78-test';
let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', ho: 'ho@test.com', gm: 'gm@test.com', acc: 'acc@test.com', ctl: 'ctl@test.com', view: 'view@test.com',
  cash: 'cash@test.com', bm: 'bm@test.com', reg: 'reg@test.com', cashB: 'cashb@test.com', nobody: 'nobody@test.com' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const seed = (col, id, x) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), col, id), x));
const unseed = (col, id) => env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), col, id)));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
let n = 0; const sid = (p) => p + (++n);
const DATA = '{"id":"x","amount":1}';
const CENTRAL = ['disbursements', 'advances', 'fixedExpenses', 'ledgerEntries', 'closingInvPays', 'appSettlements'];
const BRANCH = ['transfers', 'posShifts', 'productSales'];
const ALL = ['transfers', 'disbursements', 'advances', 'fixedExpenses', 'ledgerEntries', 'closingInvPays', 'appSettlements', 'posShifts', 'productSales'];
const ST0 = { transfers: 'pending', disbursements: 'pending', posShifts: 'open' };
// أمر الصرف (ev) يحمل eff = date افتراضيًا — ما لم يُمرَّر صراحةً (null = بلا الحقل)
const rec = (kind, src, k, x = {}) => { const r = { kind, src, branchId: CENTRAL.includes(kind) ? '' : 'A', date: '2026-11-10', ym: '2026-11', status: ST0[kind] || 'active',
  digest: sha(x.data || DATA), data: DATA, rev: 1, by: U[k], at: serverTimestamp(), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x };
  if (kind === 'disbursements' && !('eff' in x)) r.eff = r.date;
  if (kind === 'disbursements' && !('amtH' in x)) r.amtH = 5000;   // (O4 ب) أمر الصرف يحمل مبلغه بالهللات
  Object.keys(r).forEach(f => { if (r[f] === null) delete r[f]; }); return r; };
const ref = (d, kind, src) => doc(d, 'ops_rec', kind + '_' + src);
const put = (k, kind, src, x) => setDoc(ref(as(k), kind, src), rec(kind, src, k, x));
const seedRec = async (kind, x = {}) => { const s = sid('s'); await seed('ops_rec', kind + '_' + s, { ...rec(kind, s, 'owner', x), at: Timestamp.now(), upd: Timestamp.now() }); return s; };
const upd = (k, kind, src, x = {}) => updateDoc(ref(as(k), kind, src), { rev: increment(1), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x });
const VOID = JSON.stringify({ why: 'src-del', at: '2026-11-11T10:00:00Z' });
const D2 = '{"amount":2}';

before(async () => {
  env = await initializeTestEnvironment({ projectId: PID, firestore: { rules: RULES } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('fin', { scope: 'all', role: 'finance_department' });
    await m('ho', { scope: 'all', role: 'head_office' });
    await m('gm', { scope: 'all', role: 'general_management' });
    await m('acc', { scope: 'all', role: 'accountant' });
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

test('ث62 القراءة الحساسة (قرار المالك O3): الرواتب والسلف والصرف وبقية المركزي لأدوار القراءة [ROLES:TRS_READ] وحدها — لا مراقب التكاليف ولا الفروع', async () => {
  for (const kind of CENTRAL) {
    const s = await seedRec(kind);
    for (const k of ['owner', 'fin', 'gm', 'acc', 'view']) await assertSucceeds(getDoc(ref(as(k), kind, s)), kind + ' — ' + k);
    for (const k of ['ctl', 'ho']) await assertFails(getDoc(ref(as(k), kind, s)), kind + ' — ' + k + ' (نطاق all خارج أدوار القراءة — تأكيد المالك)');
    for (const k of ['cash', 'bm', 'reg', 'cashB']) await assertFails(getDoc(ref(as(k), kind, s)), kind + ' — ' + k + ' لا يقرأ المركزي');
    await assertFails(getDoc(ref(as('nobody'), kind, s)), kind + ' غير عضو');
  }
  await assertSucceeds(getDocs(query(collection(as('fin'), 'ops_rec'), where('kind', 'in', ALL))), 'المركز يستعلم بأنواع الخزينة (opstLoad)');
  for (const k of ['ctl', 'ho']) {
    await assertFails(getDocs(query(collection(as(k), 'ops_rec'), where('kind', 'in', ALL))), k + ' لا يستعلم بالحساسة');
    await assertSucceeds(getDocs(query(collection(as(k), 'ops_rec'), where('kind', 'in', BRANCH))), k + ' يقرأ الفرعية (opstReadKinds)'); }
  await assertSucceeds(getDocs(query(collection(as('ctl'), 'ops_rec'), where('kind', 'in', ['stockMoves', 'whMoves']))), 'والمخزون كما كان');
  for (const kind of BRANCH) { const s = await seedRec(kind); for (const k of ['ctl', 'ho']) await assertSucceeds(getDoc(ref(as(k), kind, s)), kind + ' — ' + k); }
  await assertSucceeds(getDocs(query(collection(as('owner'), 'ops_rec'), where('kind', 'in', ALL), where('upd', '>=', Timestamp.fromMillis(Date.now() - 864e5)))), 'التزايدي للمدير');
  for (const k of ['cash', 'bm', 'reg']) {
    await assertFails(getDocs(query(collection(as(k), 'ops_rec'), where('kind', 'in', ALL))), k + ' لا يستعلم بأنواع الخزينة كلها');
    await assertFails(getDocs(query(collection(as(k), 'ops_rec'), where('branchId', '==', ''))), k + ' لا يقرأ المركزي باستعلام');
  }
});

test('ث63 القراءة للأنواع الفرعية: المركز كل شيء، والفرع سجلات فرعه فقط (التوريد والوردية ومبيعات المنتجات — كملف الفرع)', async () => {
  for (const kind of BRANCH) {
    const s = await seedRec(kind);
    for (const k of ['owner', 'fin', 'view', 'cash', 'bm', 'reg']) await assertSucceeds(getDoc(ref(as(k), kind, s)), kind + ' — ' + k);
    await assertFails(getDoc(ref(as('cashB'), kind, s)), kind + ' فرع آخر');
  }
  await assertSucceeds(getDocs(query(collection(as('cash'), 'ops_rec'), where('branchId', '==', 'A'))), 'استعلام الفرع بفرعه');
  await assertFails(getDocs(query(collection(as('cash'), 'ops_rec'), where('branchId', '==', 'B'))), 'استعلام فرع آخر');
});

test('ث64 نطاق الكاتب: المركزي للمدير والمركز (لا الفرع ولا العرض فقط ولا فرع غير "")، والفرعي لعضو فرعه والمركز', async () => {
  for (const kind of CENTRAL) {
    for (const k of ['owner', 'fin', 'ho', 'acc', 'ctl']) await assertSucceeds(put(k, kind, sid('w')), kind + ' — ' + k);
    for (const k of ['cash', 'bm', 'reg', 'view', 'nobody']) await assertFails(put(k, kind, sid('w')), kind + ' — ' + k);
    await assertFails(put('fin', kind, sid('w'), { branchId: 'A' }), kind + ' مركزي فقط — فرعه ""');
  }
  for (const kind of BRANCH) {
    for (const k of ['cash', 'bm', 'reg', 'fin', 'owner']) await assertSucceeds(put(k, kind, sid('w')), kind + ' — ' + k);
    for (const k of ['cashB', 'view', 'nobody']) await assertFails(put(k, kind, sid('w')), kind + ' — ' + k);
    await assertFails(put('cash', kind, sid('w'), { branchId: '' }), kind + ' الفرع لا يكتب السجل المركزي');
    await assertSucceeds(put('fin', kind, sid('w'), { branchId: '' }), kind + ' سجل مركزي (بلا فرع) للمركز');
  }
});

test('ث65 الشكل والحالة عند الإنشاء: الحالات من الجدول، لا void، eff لأمر الصرف وحده ولا يسبق تاريخه، والبصمة sha256', async () => {
  const bad = { transfers: ['approved', 'posted', 'active'], disbursements: ['active', 'approved', 'received'], advances: ['posted', 'pending'], posShifts: ['posted', 'active'], productSales: ['open'] };
  for (const [kind, L] of Object.entries(bad)) for (const st of L) await assertFails(put('fin', kind, sid('h'), { status: st }), kind + ' ' + st);
  for (const kind of ALL) {
    await assertFails(put('fin', kind, sid('h'), { status: 'void', voidData: VOID }), kind + ' void عند الإنشاء');
    await assertFails(put('fin', kind, sid('h'), { data: D2, digest: sha(DATA) }), kind + ' البصمة لا تطابق');
    await assertFails(put('fin', kind, sid('h'), { extra: 1 }), kind + ' حقل زائد');
  }
  await assertFails(put('fin', 'disbursements', sid('h'), { eff: null }), 'أمر الصرف بلا eff');
  await assertFails(put('fin', 'disbursements', sid('h'), { eff: '2026-11-09' }), 'eff قبل date');
  await assertFails(put('fin', 'advances', sid('h'), { eff: '2026-11-10' }), 'eff لغير أمر الصرف');
  await assertFails(put('fin', 'transfers', sid('h'), { eff: '2026-11-10' }), 'eff للتوريد');
  const AR = '{"reason":"سلفة طارئة — 😀","amount":500}';
  await assertSucceeds(put('fin', 'advances', sid('h'), { data: AR, digest: sha(AR) }), 'UTF-8');
  // (O4 أ) الإنشاء «مرحّلًا» مباشرة لمعتمدي canApproveJe وحدهم
  for (const k of ['acc', 'fin', 'gm', 'owner']) await assertSucceeds(put(k, 'disbursements', sid('h'), { status: 'posted' }), 'إنشاء مرحّل — ' + k);
  for (const k of ['ho', 'ctl']) await assertFails(put(k, 'disbursements', sid('h'), { status: 'posted' }), 'إنشاء مرحّل — ' + k);
  await assertFails(put('fin', 'disbursements', sid('h'), { amtH: null }), 'أمر الصرف بلا amtH');
  await assertFails(put('fin', 'disbursements', sid('h'), { amtH: 1.5 }), 'amtH كسري');
});

test('ث66 قفل الفترة للأنواع المالية: إنشاء وتعديل وإلغاء مرفوضة في المقفل (المدير أيضًا)، وغير المالي (الالتزامات، الورديات، مبيعات المنتجات) لا يُقفل', async () => {
  const locked = { date: '2026-10-20', ym: '2026-10' };
  for (const kind of ['transfers', 'disbursements', 'advances', 'ledgerEntries', 'closingInvPays', 'appSettlements']) {
    await assertFails(put('owner', kind, sid('l'), { ...locked, ...(kind === 'disbursements' ? { eff: '2026-10-20' } : {}) }), kind + ' مقفل');
    const s = await seedRec(kind, { ...locked, ...(kind === 'disbursements' ? { eff: '2026-10-20' } : {}) });
    await assertFails(upd('owner', kind, s, { data: D2, digest: sha(D2) }), kind + ' تعديل في مقفل');
    await assertFails(upd('owner', kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء في مقفل');
  }
  for (const kind of ['fixedExpenses', 'posShifts', 'productSales']) {
    await assertSucceeds(put(kind === 'fixedExpenses' ? 'fin' : 'cash', kind, sid('l'), locked), kind + ' غير مالي');
    const s = await seedRec(kind, locked); await assertSucceeds(upd(kind === 'fixedExpenses' ? 'fin' : 'bm', kind, s, { data: D2, digest: sha(D2) }), kind + ' يُعدَّل');
  }
});

test('ث67 أمر الصرف: القفل على يوم الأثر eff (لا يرجع)، والاعتماد إلى «مرحّل» لمعتمدي canApproveJe وحدهم، والمرحّل ثابت', async () => {
  const p = await seedRec('disbursements', { status: 'pending' });
  for (const k of ['ho', 'ctl']) await assertFails(upd(k, 'disbursements', p, { status: 'posted' }), k + ' ليس من معتمدي أمر الصرف');
  await assertSucceeds(upd('acc', 'disbursements', p, { status: 'posted', eff: '2026-11-12', data: D2, digest: sha(D2) }), 'المحاسب يعتمد');
  await assertFails(upd('owner', 'disbursements', p, { data: DATA, digest: sha(DATA) }), 'المرحّل ثابت (المدير أيضًا)');
  await assertFails(upd('owner', 'disbursements', p, { status: 'rejected' }), 'لا رجوع من المرحّل');
  for (const k of ['fin', 'gm', 'owner']) { const s = await seedRec('disbursements', { status: 'pending' }); await assertSucceeds(upd(k, 'disbursements', s, { status: 'posted' }), k + ' يعتمد'); }
  const h = await seedRec('disbursements', { status: 'pending' });
  await assertSucceeds(upd('ho', 'disbursements', h, { eff: '2026-11-11', hd: '2026-11-11', data: D2, digest: sha(D2) }), 'تسجيل التسليم قبل الاعتماد (معلّق ← معلّق، hd = eff)');
  await assertFails(upd('ho', 'disbursements', h, { eff: '2026-11-10' }), 'eff يرجع للخلف');
  await assertSucceeds(upd('ho', 'disbursements', h, { status: 'rejected' }), 'الرفض ليس «ثابتًا»');
  await assertSucceeds(upd('ho', 'disbursements', h, { eff: '2026-11-13', rd: '2026-11-13', data: DATA, digest: sha(DATA) }), 'استرداد نقد المرفوض (مرفوض ← مرفوض، rd = eff)');
  await assertFails(upd('ho', 'disbursements', h, { status: 'posted' }), 'مرفوض ← مرحّل');
  const w = await seedRec('disbursements', { status: 'pending' });
  await assertSucceeds(upd('fin', 'disbursements', w, { status: 'withdrawn' }));
  await assertFails(upd('fin', 'disbursements', w, { status: 'pending' }), 'مسحوب ← معلّق');
  // بضاعة… بل أمر صرف أُنشئ قبل الإقفال ويُعتمد بعده
  const late = await seedRec('disbursements', { status: 'pending', date: '2026-11-28', ym: '2026-11', eff: '2026-11-28' });
  await seed('fin_periods', 'locks', { lockedTo: '2026-11-30', by: U.owner, at: Timestamp.now() });
  try {
    await assertSucceeds(upd('acc', 'disbursements', late, { status: 'posted', eff: '2026-12-02' }), 'الاعتماد 2/12 بعد إقفال نوفمبر');
    const l2 = await seedRec('disbursements', { status: 'pending', date: '2026-11-28', ym: '2026-11', eff: '2026-11-28' });
    await assertFails(upd('acc', 'disbursements', l2, { status: 'rejected' }), 'انتقال بيوم أثر مقفل');
    // (O4 ب) المبلغ ثابت إن كان يوم الأثر السابق مقفلًا — والاعتماد/التسليم في المفتوح بالمبلغ نفسه مسموح
    const l3 = await seedRec('disbursements', { status: 'pending', date: '2026-11-28', ym: '2026-11', eff: '2026-11-28', amtH: 5000 });
    await assertFails(upd('acc', 'disbursements', l3, { status: 'posted', eff: '2026-12-02', amtH: 6000 }), 'تغيير المبلغ وأثره السابق مقفل');
    await assertSucceeds(upd('ho', 'disbursements', l3, { eff: '2026-12-01', hd: '2026-12-01', data: D2, digest: sha(D2) }), 'تسليم النقد في المفتوح بالمبلغ نفسه');
    await assertFails(upd('ho', 'disbursements', l3, { amtH: 6500 }), 'P2y: بعد تقديم eff بحدث يبقى المبلغ ثابتًا (يوم إنشائه مقفل)');
    // (مجلس — أمان) التجاوز على مرحلتين مرفوض
    const p2 = await seedRec('disbursements', { status: 'pending', date: '2026-11-28', ym: '2026-11', eff: '2026-11-28', amtH: 5000 });
    await assertFails(upd('ho', 'disbursements', p2, { eff: '2026-12-01' }), 'P2x: تقديم eff بلا حدث (لا تغيّر حالة ولا تسليم أول)');
    await assertFails(upd('ho', 'disbursements', p2, { eff: '2026-12-01', hd: '2026-12-02' }), 'P2x: hd ≠ eff');
    await assertFails(upd('ho', 'disbursements', l3, { eff: '2026-12-03', hd: '2026-12-03' }), 'P2c: تسليم ثانٍ (hd ثابت بعد أول تسليم)');
    await assertFails(upd('ho', 'disbursements', l3, { hd: '2026-12-04' }), 'P2c: تغيير hd');
    const rj = await seedRec('disbursements', { status: 'rejected', date: '2026-11-20', ym: '2026-11', eff: '2026-11-20', amtH: 5000 });
    await assertSucceeds(upd('fin', 'disbursements', rj, { eff: '2026-12-05', rd: '2026-12-05' }), 'استرداد مرفوض في المفتوح مقبول');
    await assertFails(upd('owner', 'disbursements', rj, { status: 'void', voidData: VOID }), 'P2d: مرفوض من فترة مقفلة لا يُلغى بتقديم eff (المدير أيضًا)');
    await assertFails(upd('fin', 'disbursements', rj, { eff: '2026-12-06', rd: '2026-12-06' }), 'P2d: استرداد ثانٍ');
    await assertFails(upd('fin', 'disbursements', rj, { amtH: 1 }), 'P2d: المبلغ ثابت');
    // (A5) أمر صرف بتاريخ 29/10 (مقفل) معلّق ثم يُعتمد 5/11 ⇒ يُنشأ سجله (البذر/الاسترداد) بيوم أثره المفتوح
    await assertSucceeds(put('acc', 'disbursements', sid('a5'), { date: '2026-10-29', ym: '2026-10', eff: '2026-12-05', status: 'posted' }), 'الإنشاء بيوم أثر مفتوح');
    await assertFails(put('acc', 'disbursements', sid('a5'), { date: '2026-10-29', ym: '2026-10', eff: '2026-11-29', status: 'pending' }), 'أثره مقفل');
  } finally { await seed('fin_periods', 'locks', { lockedTo: '2026-10-31', by: U.owner, at: Timestamp.now() }); }
});

test('ث68 التوريد والوردية: الاستلام للمركز والمدير وحدهما، والمستلم والمغلقة ثابتان، والانتقالات من الجدول فقط', async () => {
  const t = await seedRec('transfers');
  for (const k of ['cash', 'bm', 'reg']) await assertFails(upd(k, 'transfers', t, { status: 'received' }), k + ' لا يستلم توريد فرعه');
  await assertFails(put('bm', 'transfers', sid('t'), { status: 'received' }), 'الفرع لا ينشئ توريدًا «مستلمًا»');
  await assertSucceeds(upd('ho', 'transfers', t, { status: 'received', data: D2, digest: sha(D2) }), 'الخزينة تستلم');
  await assertFails(upd('owner', 'transfers', t, { status: 'rejected' }), 'المستلم ثابت');
  await assertFails(upd('owner', 'transfers', t, { data: DATA, digest: sha(DATA) }), 'المستلم ثابت المحتوى');
  const r = await seedRec('transfers'); await assertSucceeds(upd('cash', 'transfers', r, { status: 'rejected' }), 'الرفض غير مقيّد (كملف الفرع)');
  await assertFails(upd('fin', 'transfers', r, { status: 'pending' }), 'مرفوض ← معلّق');
  await assertSucceeds(upd('cash', 'transfers', r, { status: 'void', voidData: VOID }), 'إعادة ترحيل الإغلاق تلغي المرفوض من الفرع');
  const s = await seedRec('posShifts');
  await assertSucceeds(upd('cash', 'posShifts', s, { status: 'closed', data: D2, digest: sha(D2) }), 'الكاشير يغلق ورديته');
  await assertFails(upd('cash', 'posShifts', s, { status: 'open' }), 'لا إعادة فتح');
  await assertFails(upd('bm', 'posShifts', s, { data: DATA, digest: sha(DATA) }), 'المغلقة ثابتة');
  await assertSucceeds(put('cash', 'posShifts', sid('p'), { status: 'closed' }), 'وردية أُغلقت دون اتصال تُنشأ مغلقة');
  const a = await seedRec('advances');
  await assertSucceeds(upd('fin', 'advances', a, { data: D2, digest: sha(D2) }), 'النشط يتعدّل (كما الجزاء التأديبي اليوم)');
  await assertFails(upd('fin', 'advances', a, { status: 'posted' }), 'لا حالة غير «نشط/ملغى»');
});

test('ث69 الإلغاء بعد الثبات (المستلم، المرحّل، المغلقة) للمالك والمالية والإدارة العليا وحدها (قرار المالك O2 — لا المكتب الرئيسي)، وما قبله ولما لا حالة له لكل كاتب في نطاقه — ولا حذف أبدًا', async () => {
  for (const [kind, st] of [['transfers', 'received'], ['disbursements', 'posted'], ['posShifts', 'closed']]) {
    for (const k of (CENTRAL.includes(kind) ? ['ho', 'acc', 'ctl'] : ['cash', 'bm', 'reg', 'ho', 'acc', 'ctl'])) { const s = await seedRec(kind, { status: st }); await assertFails(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' — ' + k); }
    for (const k of ['owner', 'fin', 'gm']) { const s = await seedRec(kind, { status: st }); await assertSucceeds(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' — ' + k); }
  }
  for (const kind of ['advances', 'ledgerEntries', 'closingInvPays', 'appSettlements', 'fixedExpenses']) { const s = await seedRec(kind); await assertSucceeds(upd('acc', kind, s, { status: 'void', voidData: VOID }), kind + ' المحاسب يلغي ما حُذف'); }
  for (const kind of ['transfers', 'posShifts', 'productSales']) { const s = await seedRec(kind); await assertSucceeds(upd('cash', kind, s, { status: 'void', voidData: VOID }), kind + ' الفرع يلغي ما قبل الاعتماد'); }
  const v = await seedRec('advances'); await assertSucceeds(upd('fin', 'advances', v, { status: 'void', voidData: VOID }));
  await assertFails(upd('owner', 'advances', v, { status: 'active' }), 'الملغى نهائي');
  await assertFails(upd('fin', 'advances', (await seedRec('advances')), { status: 'void', voidData: VOID, data: D2, digest: sha(D2) }), 'الإلغاء لا يغيّر المحتوى');
  for (const kind of ALL) { const s = await seedRec(kind); await assertFails(deleteDoc(ref(as('owner'), kind, s)), kind + ' حذف المدير'); await assertFails(deleteDoc(ref(as('fin'), kind, s)), kind + ' حذف المركز'); }
});

test('ث70 دفعة 50 سجلًا من أنواع الخزينة (إنشاء وتعديل وإلغاء) بكل السياسات مفعّلة تمر ضمن حدود القواعد، وتُرفض كلها إن خالف سجل واحد', async () => {
  await seed('platform', 'release', { minCv: 560000, cutover: '2026-01-01', at: 1, by: U.owner });
  await seed('platform', 'security', { roles: [], admins: false, at: 1 });
  try {
    const olds = []; for (let i = 0; i < 10; i++) olds.push(await seedRec('disbursements', { status: 'pending' }));
    const d = as('fin'), b = writeBatch(d);
    for (let i = 0; i < 30; i++) { const kind = ALL[i % ALL.length], s = sid('b'); b.set(ref(d, kind, s), rec(kind, s, 'fin')); }
    olds.slice(0, 5).forEach(s => b.update(ref(d, 'disbursements', s), { status: 'posted', eff: '2026-11-12', data: D2, digest: sha(D2), rev: increment(1), updBy: U.fin, upd: serverTimestamp(), cv: 560000 }));
    olds.slice(5).forEach(s => b.update(ref(d, 'disbursements', s), { status: 'void', voidData: VOID, rev: increment(1), updBy: U.fin, upd: serverTimestamp(), cv: 560000 }));
    for (let i = 0; i < 10; i++) { const s = sid('b'); b.set(ref(d, 'ledgerEntries', s), rec('ledgerEntries', s, 'fin')); }
    await assertSucceeds(b.commit(), 'دفعة 50');
    const b2 = writeBatch(d);
    for (let i = 0; i < 9; i++) { const s = sid('b'); b2.set(ref(d, 'advances', s), rec('advances', s, 'fin')); }
    const s = sid('b'); b2.set(ref(d, 'advances', s), rec('advances', s, 'fin', { date: '2026-10-01', ym: '2026-10' }));
    await assertFails(b2.commit(), 'سلفة واحدة في فترة مقفلة تُفشل الدفعة كلها');
    let got = null; await env.withSecurityRulesDisabled(async (ctx) => { got = (await getDoc(ref(ctx.firestore(), 'advances', s))).exists(); });
    assert.equal(got, false);
  } finally { await unseed('platform', 'release'); await unseed('platform', 'security'); }
  // المنشأة غير النشطة لا تكتب (قواعد المنشآت)، والقراءة تبقى
  await seed('platform', 'release', { minCv: 0, cutover: '2026-01-01', at: 1, by: U.owner, sub: 'suspended' });
  try {
    if (process.env.RULES_FILE) await assertFails(put('fin', 'advances', sid('m')), 'اشتراك موقوف ⇒ لا كتابة (subOk)');
    else await assertSucceeds(put('fin', 'advances', sid('m')), 'قواعد الطيف لا تعرف الاشتراك');
  } finally { await unseed('platform', 'release'); }
});

test('تكامل: ما يكتبه opstMirror/opsrSeed في App.jsx حرفيًا تقبله القواعد — والمخالف يُعدّ إخفاقًا لا يُفشل الحفظ، والمطابقة نظيفة بعدها', async () => {
  const { buildEngine } = await import('./build-engine.mjs'); const E = await buildEngine();
  const sdk = await import('firebase/firestore');
  const cOf = (k) => ({ f: { ...sdk, db: as(k) }, email: U[k], role: '' });
  const day = '2026-11-12';
  const tr = { id: 'et1', closingId: 'c1', date: day, branchId: 'A', branchName: 'أ', amount: 900, referenceNo: 'R', status: 'pending' };
  const sh = { id: 'es1', branchId: 'A', dev: 'd', devName: 'جهاز', openedAt: day + 'T08:00:00Z', openedBy: 'ك', openingCash: 100, status: 'open', date: day };
  let r = await E.opstMirror({}, { transfers: [tr], posShifts: [sh] }, cOf('cash'));
  assert.deepEqual([r.ok, r.fail, r.commits], [2, 0, 1], 'جهاز الفرع: دفعة واحدة — ' + r.lastErr);
  r = await E.opstMirror({}, { advances: [{ id: 'ea1', employeeId: 'e', branchId: 'A', type: 'advance', amount: 5, date: day, month: '2026-11' }] }, cOf('cash'));
  assert.deepEqual([r.ok, r.fail], [0, 1], 'الفرع لا يكتب سلفة (مركزية) — إخفاق يُعدّ');
  const B1 = { transfers: [tr], posShifts: [sh] }, A1 = { transfers: [{ ...tr, status: 'received', receivedBy: 'ر' }], posShifts: [{ ...sh, status: 'closed', counted: 100, expected: 100, diff: 0 }] };
  r = await E.opstMirror(B1, A1, cOf('cash')); assert.deepEqual([r.ok, r.fail], [1, 1], 'الكاشير يغلق ورديته ولا يستلم التوريد');
  r = await E.opstMirror(B1, A1, cOf('ho')); assert.deepEqual([r.fail], [0], 'الخزينة تستلم: ' + r.lastErr);
  const ds = { id: 'ed1', date: day, category: 'مصروفات', amount: 50, beneficiary: 'م', method: 'cash', by: 'م', byId: 'u1', createdAt: day + 'T08:00:00Z', status: 'pending' };
  r = await E.opstMirror({}, { disbursements: [ds] }, cOf('ho')); assert.equal(r.fail, 0, r.lastErr);
  const ds2 = { ...ds, status: 'posted', approvedBy: 'ع', approvedAt: '2026-11-13T09:00:00', postDate: '2026-11-13' };
  r = await E.opstMirror({ disbursements: [ds] }, { disbursements: [ds2] }, cOf('ho')); assert.equal(r.fail, 1, 'المكتب الرئيسي لا يعتمد أمر الصرف');
  r = await E.opstMirror({ disbursements: [ds] }, { disbursements: [ds2] }, cOf('acc')); assert.deepEqual([r.ok, r.fail], [1, 0], 'المحاسب: ' + r.lastErr);
  r = await E.opstMirror({ disbursements: [ds2] }, { disbursements: [] }, cOf('acc')); assert.equal(r.fail, 1, 'المحاسب لا يلغي المرحّل');
  let recs = []; await env.withSecurityRulesDisabled(async (ctx) => { recs = (await getDocs(collection(ctx.firestore(), 'ops_rec'))).docs.map(d => ({ id: d.id, ...d.data() })); });
  const mine = recs.filter(x => /^(transfers_et|posShifts_es|disbursements_ed)/.test(x.id));
  assert.equal(E.opsrCompare('transfers', A1.transfers, mine).ok, true); assert.equal(E.opsrCompare('posShifts', A1.posShifts, mine).ok, true);
  assert.equal(E.opsrCompare('disbursements', [ds2], mine).ok, true); assert.equal(mine.find(x => x.id === 'disbursements_ed1_20261112').eff, '2026-11-13');
  // البذر: المقفل يُتخطى والمفتوح يُكتب ولا تكرار
  const L = [{ id: 'esa1', employeeId: 'e', type: 'advance', amount: 1, date: day, month: '2026-11' }, { id: 'esa2', employeeId: 'e', type: 'advance', amount: 1, date: '2026-10-05', month: '2026-10' }];
  const s1 = await E.opsrSeed('advances', L, '2026-10-31', null, cOf('owner')); assert.deepEqual([s1.ok, s1.fail, s1.locked], [1, 0, 1], s1.lastErr);
  const s2 = await E.opsrSeed('advances', L, '2026-10-31', null, cOf('owner')); assert.deepEqual([s2.ok, s2.fail], [1, 0], 'إعادة البذر');
  const s3 = await E.opsrSeed('advances', L, '0000-00-00', null, cOf('owner')); assert.equal(s3.fail, 1, 'تاريخ قفل خاطئ: الخادم يرفض المقفل');
});
