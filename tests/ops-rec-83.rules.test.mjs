/**
 * v56.83 — المرحلة 3 الأولوية 5 (docs/architecture/PHASE3_HR_MIRROR_ANALYSIS.md — قرارات المالك 2026-11-30):
 * قواعد ops_rec لأنواع الموارد البشرية (opsPolH) — قبول ورفض لكل ثابت (ث90–ث97 في tests/security/CONSTITUTION.md؛ ث98 في ops-rec-limit وops-rec-headroom)
 * على قواعد النموذج وقواعد المنشآت المولَّدة (RULES_FILE=firestore.tenant.rules).
 * الشكل هو ما يكتبه opshMirror/opsrSeed في App.jsx حرفيًا. كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, collection, query, where, serverTimestamp, Timestamp, increment } from 'firebase/firestore';

const RULES = fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8');
const PID = process.env.RULES_FILE ? 'opsrec83-tenant-test' : 'opsrec83-test';
let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', ho: 'ho@test.com', gm: 'gm@test.com', acc: 'acc@test.com', ctl: 'ctl@test.com', view: 'view@test.com',
  cash: 'cash@test.com', bm: 'bm@test.com', bmB: 'bmb@test.com', reg: 'reg@test.com', cashB: 'cashb@test.com', nobody: 'nobody@test.com' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const seed = (col, id, x) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), col, id), x));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
let n = 0; const sid = (p) => p + (++n);
const DATA = '{"id":"x","type":"in","lat":24.7,"lng":46.7}', D2 = '{"id":"x","type":"in","lat":24.8,"lng":46.7}';
const HR = ['attendanceEvents', 'shiftAssignments', 'taskCompletions', 'pointsEntries'];
const FIXED = ['attendanceEvents', 'pointsEntries'], EDIT = ['shiftAssignments', 'taskCompletions'];
const rec = (kind, src, k, x = {}) => { const r = { kind, src, branchId: 'A', date: '2026-11-10', ym: '2026-11', status: 'active',
  digest: sha(x.data || DATA), data: DATA, rev: 1, by: U[k], at: serverTimestamp(), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x };
  Object.keys(r).forEach(f => { if (r[f] === null) delete r[f]; }); return r; };
const ref = (d, kind, src) => doc(d, 'ops_rec', kind + '_' + src);
const put = (k, kind, src, x) => setDoc(ref(as(k), kind, src), rec(kind, src, k, x));
const seedRec = async (kind, x = {}) => { const s = sid('s'); await seed('ops_rec', kind + '_' + s, { ...rec(kind, s, 'owner', x), at: Timestamp.now(), upd: Timestamp.now() }); return s; };
const upd = (k, kind, src, x = {}) => updateDoc(ref(as(k), kind, src), { rev: increment(1), updBy: U[k], upd: serverTimestamp(), cv: 560000, ...x });
const okS = (pr, m) => assertSucceeds(pr).catch(e => { throw new Error((m || '') + ' — ' + String(e.message).split('\n')[0]); });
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
    await m('gm', { scope: 'all', role: 'general_management' });
    await m('acc', { scope: 'all', role: 'accountant' });
    await m('ctl', { scope: 'all', role: 'cost_controller' });
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' });
    await m('bmB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'branch_manager' });
    await m('reg', { scope: 'branch', branchId: '', branchIds: ['A'], role: 'regional_manager' });
    await m('cashB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'fin_periods', 'locks'), { lockedTo: '2026-10-31', by: U.owner, at: Timestamp.now() });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('ث90 الإنشاء بنطاق ملف الفرع: الكاشير (الكشك) ومدير الفرع والإقليمي في فرعهم، والمركز؛ لا فرعًا آخر ولا المراجع المالي ولا غير العضو', async () => {
  for (const kind of HR) {
    for (const k of ['cash', 'bm', 'reg', 'owner', 'fin', 'ho', 'acc', 'ctl', 'gm']) await okS(put(k, kind, sid('c')), kind + ' — ' + k);
    for (const k of ['cashB', 'bmB', 'view', 'nobody']) await assertFails(put(k, kind, sid('c')), kind + ' — ' + k);
    await okS(put('cashB', kind, sid('c'), { branchId: 'B' }), kind + ' كاشير الفرع ب في فرعه');
    await assertFails(put('cash', kind, sid('c'), { branchId: '' }), kind + ' الفرع لا يكتب السجل المركزي (بلا فرع)');
    await okS(put('ho', kind, sid('c'), { branchId: '' }), kind + ' سجل قديم بلا فرع (rms8_core) للمركز');
  }
});

test('ث91 غير مالية (قرار المالك — Q-H1): الإنشاء والتعديل والإلغاء في شهر مقفل مقبولة — كالتطبيق اليوم', async () => {
  const L = { date: '2026-10-20', ym: '2026-10' };
  for (const kind of HR) await okS(put('cash', kind, sid('l'), L), kind + ' إنشاء في مقفل');
  for (const kind of EDIT) { const s = await seedRec(kind, L); await okS(upd('bm', kind, s, { data: D2, digest: sha(D2) }), kind + ' تعديل في مقفل'); }
  for (const kind of HR) { const s = await seedRec(kind, L); await okS(upd('bm', kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء في مقفل'); }
});

test('ث92 الحضور والنقاط ثابتة بعد الإنشاء (Q-H2/Q-H10): لا تعديل محتوى لأي دور (المدير أيضًا) — والورديات والمهام تُعدَّل لكاتب فرعها', async () => {
  for (const kind of FIXED) { const s = await seedRec(kind);
    for (const k of ['owner', 'fin', 'bm', 'cash']) await assertFails(upd(k, kind, s, { data: D2, digest: sha(D2) }), kind + ' تعديل المحتوى — ' + k);
    await assertFails(upd('owner', kind, s, {}), kind + ' rev+1 بلا تغيير (active ← active غير مسموح)'); }
  for (const kind of EDIT) { const s = await seedRec(kind);
    await okS(upd('bm', kind, s, { data: D2, digest: sha(D2) }), kind + ' مدير الفرع يعدّل');
    await okS(upd('cash', kind, s, { data: DATA, digest: sha(DATA) }), kind + ' كاتب الفرع يعدّل');
    await assertFails(upd('cashB', kind, s, { data: D2, digest: sha(D2) }), kind + ' فرع آخر');
    await assertFails(upd('view', kind, s, { data: D2, digest: sha(D2) }), kind + ' المراجع المالي للعرض'); }
});

test('ث93 إلغاء الحضور والنقاط (Q-H3/Q-H10) = من يحذف في التطبيق اليوم: مدير الفرع (فرعه) وأدوار نطاق «all» الكاتبة — لا الكاشير ولا الإقليمي ولا المراجع', async () => {
  for (const kind of FIXED) {
    for (const k of ['bm', 'owner', 'ho', 'gm', 'fin', 'acc', 'ctl']) { const s = await seedRec(kind); await okS(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء — ' + k); }
    for (const k of ['cash', 'reg', 'view', 'bmB', 'cashB']) { const s = await seedRec(kind); await assertFails(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء — ' + k); }
    const s = await seedRec(kind); await assertFails(upd('bm', kind, s, { status: 'void' }), kind + ' بلا voidData');
    await assertFails(upd('bm', kind, s, { status: 'void', voidData: VOID, data: D2, digest: sha(D2) }), kind + ' الإلغاء لا يغيّر المحتوى');
  }
});

test('ث94 إلغاء الورديات والمهام (fz [] — Q-H8/Q-H9): لكاتب فرعها — الكاشير يلغي إنجاز مهمة اليوم كما التطبيق، والفرع الآخر لا', async () => {
  for (const kind of EDIT) {
    for (const k of ['cash', 'bm', 'reg', 'ho']) { const s = await seedRec(kind); await okS(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء — ' + k); }
    for (const k of ['cashB', 'view', 'nobody']) { const s = await seedRec(kind); await assertFails(upd(k, kind, s, { status: 'void', voidData: VOID }), kind + ' إلغاء — ' + k); }
  }
});

test('ث95 الملغى نهائي والحذف ممنوع دائمًا، والثوابت (النوع والفرع والتاريخ والمنشئ) لا تتغير', async () => {
  for (const kind of HR) {
    const v = await seedRec(kind, { status: 'void', voidData: VOID });
    await assertFails(upd('owner', kind, v, { status: 'active' }), kind + ' لا رجوع من الملغى'); await assertFails(upd('owner', kind, v, { status: 'void', voidData: VOID }), kind + ' ولا إعادة إلغاء');
    const s = await seedRec(kind);
    for (const k of ['owner', 'bm', 'cash']) await assertFails(deleteDoc(ref(as(k), kind, s)), kind + ' حذف — ' + k);
    const kd = EDIT.includes(kind) ? { data: D2, digest: sha(D2) } : { status: 'void', voidData: VOID };
    await assertFails(upd('owner', kind, s, { ...kd, date: '2026-11-11', ym: '2026-11' }), kind + ' التاريخ ثابت');
    await assertFails(upd('owner', kind, s, { ...kd, branchId: 'B' }), kind + ' الفرع ثابت');
    await assertFails(upd('owner', kind, s, { ...kd, by: U.bm }), kind + ' المنشئ ثابت');
    await assertFails(upd('owner', kind, s, { ...kd, rev: 5 }), kind + ' rev يزيد 1');
  }
});

test('ث96 الشكل: الحالات active/void وحدها، لا eff ولا sentH ولا amtH، والبصمة sha256، ونوع خارج الجداول (تقييمات الجودة، وثائق التوقيع) مرفوض', async () => {
  for (const kind of HR) {
    for (const st of ['posted', 'fixed', 'open', 'pending']) await assertFails(put('owner', kind, sid('h'), { status: st }), kind + ' ' + st);
    await assertFails(put('owner', kind, sid('h'), { status: 'void', voidData: VOID }), kind + ' void عند الإنشاء');
    await assertFails(put('owner', kind, sid('h'), { eff: '2026-11-10' }), kind + ' eff');
    await assertFails(put('owner', kind, sid('h'), { sentH: sha('s') }), kind + ' sentH');
    await assertFails(put('owner', kind, sid('h'), { amtH: 1 }), kind + ' amtH');
    await assertFails(put('owner', kind, sid('h'), { data: D2, digest: sha(DATA) }), kind + ' البصمة لا تطابق');
    await assertFails(put('owner', kind, sid('h'), { extra: 1 }), kind + ' حقل زائد');
    await assertFails(setDoc(doc(as('owner'), 'ops_rec', kind + '_zz'), rec(kind, 'yy', 'owner')), kind + ' المعرّف = kind_src');
  }
  for (const kind of ['qualityReviews', 'hrSignDocs', 'hrPins']) await assertFails(put('owner', kind, sid('u')), kind + ' خارج الجداول');
  await okS(put('cash', 'attendanceEvents', sid('h'), { data: '{"employeeName":"موظف — 😀","lat":24.7}', digest: sha('{"employeeName":"موظف — 😀","lat":24.7}') }), 'UTF-8 والموقع كما هو');
});

test('ث97 القراءة كملف الفرع (Q-H5 — orRead بلا تغيير): المركز وأعضاء الفرع؛ لا فرعًا آخر ولا غير العضو — والمطابقة (opshLoad) للمدير', async () => {
  for (const kind of HR) {
    const s = await seedRec(kind);
    for (const k of ['owner', 'fin', 'ho', 'ctl', 'view', 'cash', 'bm', 'reg']) await okS(getDoc(ref(as(k), kind, s)), kind + ' — ' + k);
    for (const k of ['cashB', 'bmB', 'nobody']) await assertFails(getDoc(ref(as(k), kind, s)), kind + ' — ' + k);
    const c = await seedRec(kind, { branchId: '' });
    await okS(getDoc(ref(as('ho'), kind, c)), kind + ' بلا فرع للمركز'); await assertFails(getDoc(ref(as('cash'), kind, c)), kind + ' بلا فرع لا يقرؤه الفرع');
  }
  await okS(getDocs(query(collection(as('owner'), 'ops_rec'), where('kind', 'in', HR))), 'المدير يستعلم بأنواع الموارد البشرية (opshLoad)');
  await okS(getDocs(query(collection(as('owner'), 'ops_rec'), where('kind', 'in', HR), where('upd', '>=', Timestamp.fromMillis(Date.now() - 864e5)))), 'التزايدي');
  await okS(getDocs(query(collection(as('cash'), 'ops_rec'), where('branchId', '==', 'A'))), 'الفرع بفرعه');
  await assertFails(getDocs(query(collection(as('cash'), 'ops_rec'), where('kind', 'in', HR))), 'الفرع لا يستعلم بلا قيد الفرع');
  assert.ok(RULES.includes("h == 'pointsEntries'"), 'opsPolH في ملف القواعد المختبَر');
});
