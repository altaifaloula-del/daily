/**
 * v56.130 — تقوية قواعد Firestore بعد التدقيق الأمني (H1، M1، M3، L1، L2):
 * (M2 — ربط محتوى ops_rec عند الاعتماد — مؤجَّل: نسخة التطبيق opsrMirror تكتب حقول القرار داخل data نفسها، اختبار التكامل في ops-rec-76)
 * لكل إصلاح حالة رفض (الهجوم يفشل الآن) وحالة قبول (المسار المشروع ما زال يعمل)،
 * على قواعد النموذج وقواعد المنشآت المولَّدة (RULES_FILE=firestore.tenant.rules). كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', gm: 'gm@test.com', acct: 'acct@test.com', acct2: 'acct2@test.com',
  cash: 'cash@test.com', bm: 'bm@test.com', bm2: 'bm2@test.com', reg: 'reg@test.com', ext: 'ext@test.com' };
const ROLE = { owner: '', fin: 'finance_department', gm: 'general_management', acct: 'accountant', acct2: 'accountant',
  cash: 'cashier', bm: 'branch_manager', bm2: 'branch_manager', reg: 'regional_manager' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const seed = (col, id, x) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), col, id), x));
const unseed = (col, id) => env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), col, id)));
const HEX = 'a'.repeat(64), HEX2 = 'b'.repeat(64);
let n = 0; const id = (p) => p + '_' + (++n);
const sig = (k, x) => ({ digest: HEX, email: U[k], role: ROLE[k], at: serverTimestamp(), cv: 560000, branchId: 'A', ...x });
const cl = (k, x = {}) => ({ branchId: 'A', date: '2026-11-20', status: 'submitted', gm: 'pending', digest: HEX, data: '{}', by: U[k], at: serverTimestamp(), cv: 560000, ...x });
const seedCl = (cid, x = {}) => seed('closings', cid, { ...cl('bm', x), at: Timestamp.now() });
// نافذة الترحيل (fin_periods/migration) — تُفتح للاختبار ثم تُغلق
async function withMig(fn) {
  await seed('fin_periods', 'migration', { open: true, until: Timestamp.fromMillis(Date.now() + 3600e3), by: U.owner, at: Timestamp.now() });
  try { await fn(); } finally { await unseed('fin_periods', 'migration'); }
}

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'sec128-tenant-test' : 'sec128-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('fin', { scope: 'all', role: ROLE.fin });
    await m('gm', { scope: 'all', role: ROLE.gm });
    await m('acct', { scope: 'all', role: ROLE.acct, editDeny: ['inv'] });
    await m('acct2', { scope: 'all', role: ROLE.acct2 });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: ROLE.cash });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: ROLE.bm });
    await m('bm2', { scope: 'branch', branchId: 'A', branchIds: [], role: ROLE.bm2 });
    await m('reg', { scope: 'branch', branchId: '', branchIds: ['A'], role: ROLE.reg });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 560000, cutover: '2026-11-13', at: 1, by: U.owner });
    await setDoc(doc(d, 'fin_periods', 'locks'), { lockedTo: '2026-10-31', by: U.owner, at: Timestamp.now() });
  });
});
after(async () => { if (env) await env.cleanup(); });

/* ===== H1 — مسار «قبل البدء» (nosub/edate) ===== */
test('H1 الإغلاق: مقدّم الإغلاق لا يعتمد تدقيقه بتوقيع nosub بتاريخ مزوّر', async () => {
  const c = id('clH1');
  await seed('closings', c, { ...cl('fin'), at: Timestamp.now() });
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', id('sub')), sig('fin', { kind: 'closing', stage: 'submit', entityId: c })));
  const au = id('au');
  // التوقيع نفسه يُقبل (كما ث13 — لا سجل يُقارن به عند التوقيع) لكنه لا يصلح لاعتماد إغلاق بتاريخ آخر
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', au), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, nosub: true, edate: '2000-01-01' })));
  await assertFails(setDoc(doc(as('fin'), 'closings', c), cl('fin', { status: 'approved', sigRef: au })), 'nosub بتاريخ لا يطابق الإغلاق');
});
test('H1 الإغلاق: إغلاق سابق لبدء التوقيع يُعتمد بتوقيع nosub بتاريخه نفسه — ولا يتغير تاريخه في الاعتماد', async () => {
  const c = id('clOld');
  await seedCl(c, { date: '2026-11-01' });
  const bad = id('au');
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', bad), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, nosub: true, edate: '2026-11-02' })));
  await assertFails(setDoc(doc(as('fin'), 'closings', c), cl('fin', { date: '2026-11-01', status: 'approved', sigRef: bad })), 'edate ≠ تاريخ الإغلاق');
  const au = id('au');
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', au), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, nosub: true, edate: '2026-11-01' })));
  await assertFails(setDoc(doc(as('fin'), 'closings', c), cl('fin', { date: '2026-11-02', status: 'approved', sigRef: au })), 'تغيير التاريخ في خطوة التدقيق');
  await assertSucceeds(setDoc(doc(as('fin'), 'closings', c), cl('fin', { date: '2026-11-01', status: 'approved', sigRef: au })), 'المسار المشروع');
});
test('H1 الهدر: اعتماد nosub بلا توقيع تقديم مرفوض خارج نافذة الترحيل ومقبول داخلها؛ والمسار العادي يعمل', async () => {
  await assertFails(setDoc(doc(as('reg'), 'signoffs', id('w')), sig('reg', { kind: 'waste', stage: 'approve', entityId: id('wn'), nosub: true, edate: '1999-01-01' })), 'خارج النافذة');
  await withMig(async () => {
    await assertSucceeds(setDoc(doc(as('reg'), 'signoffs', id('w')), sig('reg', { kind: 'waste', stage: 'approve', entityId: id('wo'), nosub: true, edate: '2026-11-01' })), 'داخل النافذة');
  });
  const s = id('wsub'), e = id('we');
  await assertSucceeds(setDoc(doc(as('cash'), 'signoffs', s), sig('cash', { kind: 'waste', stage: 'submit', entityId: e })));
  await assertSucceeds(setDoc(doc(as('reg'), 'signoffs', id('w')), sig('reg', { kind: 'waste', stage: 'approve', entityId: e, subRef: s })), 'معتمد آخر بتوقيع تقديم');
});
test('H1 الجرد: اعتماد nosub مرفوض خارج نافذة الترحيل ومقبول داخلها؛ والمسار العادي يعمل', async () => {
  await assertFails(setDoc(doc(as('bm2'), 'signoffs', id('k')), sig('bm2', { kind: 'count', stage: 'approve', entityId: id('kn'), nosub: true, edate: '1999-01-01' })), 'خارج النافذة');
  await withMig(async () => {
    await assertSucceeds(setDoc(doc(as('bm2'), 'signoffs', id('k')), sig('bm2', { kind: 'count', stage: 'approve', entityId: id('ko'), nosub: true, edate: '2026-11-01' })), 'داخل النافذة');
  });
  const s = id('ksub'), e = id('ke');
  await assertSucceeds(setDoc(doc(as('bm'), 'signoffs', s), sig('bm', { kind: 'count', stage: 'submit', entityId: e })));
  await assertSucceeds(setDoc(doc(as('bm2'), 'signoffs', id('k')), sig('bm2', { kind: 'count', stage: 'approve', entityId: e, subRef: s })), 'مدير آخر بتوقيع تقديم');
});
test('H1 أمر الشراء: اعتماد nosub مرفوض خارج نافذة الترحيل ومقبول داخلها؛ والمسار العادي يعمل', async () => {
  await assertFails(setDoc(doc(as('gm'), 'signoffs', id('p')), sig('gm', { kind: 'po', stage: 'approve', entityId: id('pn'), branchId: '', nosub: true, edate: '1999-01-01' })), 'خارج النافذة');
  await withMig(async () => {
    await assertSucceeds(setDoc(doc(as('gm'), 'signoffs', id('p')), sig('gm', { kind: 'po', stage: 'approve', entityId: id('po'), branchId: '', nosub: true, edate: '2026-11-01' })), 'داخل النافذة');
  });
  const s = id('psub'), e = id('pe');
  await assertSucceeds(setDoc(doc(as('gm'), 'signoffs', s), sig('gm', { kind: 'po', stage: 'submit', entityId: e, branchId: '', alert: false })));
  await assertSucceeds(setDoc(doc(as('gm'), 'signoffs', id('p')), sig('gm', { kind: 'po', stage: 'approve', entityId: e, branchId: '', subRef: s })), 'بلا تنبيه سعر');
});

/* ===== M1 — اعتماد تدقيق الإغلاق مربوط بالأرقام المقدَّمة ===== */
test('M1 توقيع التدقيق ببصمة غير بصمة التقديم مرفوض، وببصمتها مقبول', async () => {
  const c = id('clM1'), s = id('sub');
  await assertSucceeds(setDoc(doc(as('bm'), 'signoffs', s), sig('bm', { kind: 'closing', stage: 'submit', entityId: c })));
  await assertFails(setDoc(doc(as('fin'), 'signoffs', id('au')), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, subRef: s, digest: HEX2 })), 'بصمة أخرى');
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', id('au')), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, subRef: s })), 'البصمة نفسها');
});
test('M1 انتقال «مرحّل ← معتمد» لا يغيّر بصمة الأرقام المرحّلة؛ وبالبصمة نفسها يمر', async () => {
  const c = id('clM1b'), s = id('sub'), au = id('au');
  await seedCl(c, { digest: HEX2 });   // المرحّل ببصمة HEX2
  await assertSucceeds(setDoc(doc(as('bm'), 'signoffs', s), sig('bm', { kind: 'closing', stage: 'submit', entityId: c })));   // توقيع تقديم ببصمة HEX
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', au), sig('fin', { kind: 'closing', stage: 'audit', entityId: c, subRef: s })));
  await assertFails(setDoc(doc(as('fin'), 'closings', c), cl('fin', { status: 'approved', sigRef: au, digest: HEX, data: '{"cash":1}' })), 'المدقق يستبدل الأرقام');
  const c2 = id('clM1c'), s2 = id('sub'), au2 = id('au');
  await seedCl(c2);
  await assertSucceeds(setDoc(doc(as('bm'), 'signoffs', s2), sig('bm', { kind: 'closing', stage: 'submit', entityId: c2 })));
  await assertSucceeds(setDoc(doc(as('fin'), 'signoffs', au2), sig('fin', { kind: 'closing', stage: 'audit', entityId: c2, subRef: s2 })));
  await assertSucceeds(setDoc(doc(as('fin'), 'closings', c2), cl('fin', { status: 'approved', sigRef: au2 })), 'المسار المشروع');
});

/* ===== M3 — فواتير الموردين fin_docs ===== */
const fd = (k, x = {}) => ({ kind: 'pi', date: '2026-11-10', digest: HEX, data: '{"amount":100}', prog: '{}', paid: 0, by: U[k], at: Timestamp.now(), cv: 560000, ...x });
const fdUpd = (k, fid, x) => updateDoc(doc(as(k), 'fin_docs', fid), { updBy: U[k], updAt: serverTimestamp(), cv: 560000, ...x });
test('M3 «ممنوع» من تعديل الفواتير يسجّل سدادًا كما كان، ولا ينقص المسدَّد؛ وغيره يسجّل سدادًا', async () => {
  const f = id('pi');
  await seed('fin_docs', f, fd('fin', { paid: 80, prog: '{"paidAmount":80}' }));
  await assertSucceeds(fdUpd('acct', f, { prog: '{"paidAmount":90}', paid: 90 }), 'editDeny inv لا يمنع تسجيل السداد (لا تغيير صلاحيات)');
  await assertFails(fdUpd('acct', f, { prog: '{}', paid: 0 }), 'editDeny inv لا يصفّر المسدَّد');
  await assertSucceeds(fdUpd('acct2', f, { prog: '{"paidAmount":100}', paid: 100 }), 'سداد إضافي من مستخدم غير ممنوع');
  const s = id('si');
  await seed('fin_docs', s, fd('fin', { kind: 'si' }));
  await assertSucceeds(fdUpd('acct', s, { prog: '{"receipts":[1]}', paid: 50 }), 'فاتورة المبيعات خارج نطاق editDeny inv كما كانت');
});
test('M3 المسدَّد لا ينقص إلا للمدير، ولا تُحذف فاتورة سُجّل عليها سداد يومًا', async () => {
  const f = id('pi');
  await seed('fin_docs', f, fd('fin', { paid: 80, prog: '{"paidAmount":80}' }));
  await assertFails(fdUpd('acct2', f, { prog: '{}', paid: 0 }), 'تصفير السداد من غير المدير');
  await assertFails(fdUpd('fin', f, { prog: '{"paidAmount":10}', paid: 10 }), 'إنقاص السداد من المالية');
  await assertSucceeds(fdUpd('owner', f, { prog: '{}', paid: 0 }), 'إلغاء الدفعة للمدير (payVoid)');
  await assertFails(deleteDoc(doc(as('fin'), 'fin_docs', f)), 'فاتورة سُدّد منها ثم صُفّرت لا تُحذف');
  await assertFails(deleteDoc(doc(as('owner'), 'fin_docs', f)), 'ولا من المدير');
  const g = id('pi');
  await seed('fin_docs', g, fd('fin'));
  await assertFails(deleteDoc(doc(as('acct'), 'fin_docs', g)), 'editDeny inv لا يحذف (كما كان)');
  await assertSucceeds(deleteDoc(doc(as('fin'), 'fin_docs', g)), 'فاتورة لم يُسدَّد منها شيء تُحذف');
});

/* ===== L1 — إدخالات سجل التدقيق القديمة ===== */
const audit = (k, x = {}) => ({ at: serverTimestamp(), email: U[k], role: ROLE[k] ?? '', title: 'عملية', cv: 560000, ...x });
test('L1 المدير لا ينسب إدخالًا قديمًا لغيره خارج نافذة الترحيل؛ داخلها يمر، وإدخاله العادي يمر', async () => {
  const forged = { ...audit('owner'), email: U.bm, role: 'branch_manager', legacy: true, origAt: '2026-12-01T10:00:00Z', branchId: 'A' };
  await assertFails(setDoc(doc(as('owner'), 'audit_log', id('lg')), forged), 'خارج النافذة');
  await withMig(async () => {
    await assertSucceeds(setDoc(doc(as('owner'), 'audit_log', id('lg')), forged), 'نسخ السجل القديم داخل النافذة');
  });
  const sysMaint = { ...audit('owner'), email: 'legacy', role: 'cashier', userName: 'خالد', legacy: true, origAt: '2026-10-01T10:00:00Z' };
  await assertSucceeds(setDoc(doc(as('owner'), 'audit_log', id('lg')), sysMaint), 'ترحيل سجل النبض بهوية «legacy» (صيانة النظام) كما كان');
  await assertFails(setDoc(doc(as('fin'), 'audit_log', id('lg')), sysMaint), 'غير المدير لا يرحّل');
  await assertSucceeds(setDoc(doc(as('owner'), 'audit_log', id('a')), audit('owner')), 'إدخال المدير العادي');
  await assertSucceeds(setDoc(doc(as('cash'), 'audit_log', id('a')), audit('cash', { branchId: 'A' })), 'إدخال الكاشير العادي');
});

/* ===== L2 — قائمة المدراء ===== */
test('L2 قائمة المدراء لا تُحذف ولا تُفرَّغ؛ وإضافة مدير تمر', async () => {
  await assertFails(deleteDoc(doc(as('owner'), 'platform', 'admins')), 'حذف القائمة');
  await assertFails(setDoc(doc(as('ext'), 'platform', 'admins'), { emails: [U.ext] }), 'الدخيل لا ينشئها (موجودة)');
  await assertFails(updateDoc(doc(as('owner'), 'platform', 'admins'), { emails: [] }), 'تفريغ القائمة');
  await assertSucceeds(updateDoc(doc(as('owner'), 'platform', 'admins'), { emails: [U.owner, U.gm] }), 'إضافة مدير');
  await assertSucceeds(updateDoc(doc(as('owner'), 'platform', 'admins'), { emails: [U.owner] }), 'إزالة مدير مع بقاء غيره');
});
