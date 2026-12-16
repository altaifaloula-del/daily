/**
 * v56.78 (مراجعة أمنية — FAIL مغلق): مصفوفة دائمة لحد 1000 عملية تقييم في قواعد ops_rec — على قواعد النموذج وقواعد المنشآت المولَّدة،
 * والوثيقتان platform/release وplatform/security موجودتان (حالة الإنتاج): سياسة خطوتين غير مفعّلة {roles:[], admins:false}،
 * ومفعّلة لكل الأدوار المستعملة مع جلسة بخطوتين صحيحة. كل حالة مشروعة يجب أن تمر — وأي «evaluation error / maximum of 1000» يُفشل
 * الاختبار برسالة صريحة. يشمل أوامر الصرف (الاعتماد، التسليم، الاسترداد، الإلغاء، الرفض) ومسارات المخزون المفعّلة في الإنتاج.
 * كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, deleteDoc, updateDoc, writeBatch, serverTimestamp, Timestamp, increment } from 'firebase/firestore';

const RULES = fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8');
const PID = process.env.RULES_FILE ? 'opsreclim-tenant-test' : 'opsreclim-test';
let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', ho: 'ho@test.com', acc: 'acc@test.com', ctl: 'ctl@test.com', bm: 'bm@test.com', reg: 'reg@test.com', cash: 'cash@test.com' };
const ROLE = { fin: 'finance_department', ho: 'head_office', acc: 'accountant', ctl: 'cost_controller', bm: 'branch_manager', reg: 'regional_manager', cash: 'cashier' };
let TWO = false;   // جلسة بخطوتين (للسياسة المفعّلة)
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k], ...(TWO ? { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } } : {}) }).firestore();
const seed = (col, id, x) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), col, id), x));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const dA = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10), ymOf = (d) => d.slice(0, 7);
const LK = dA(6), DL = dA(8), O1 = dA(4), O2 = dA(3), O3 = dA(2), O4 = dA(1);
let n = 0; const sid = (p) => p + (++n);
const DATA = '{"id":"x","amount":1}', D2 = '{"amount":2}', SH = sha('[["i1",3]]'), CV = 567800;
const VOID = JSON.stringify({ why: 'src-del', at: '2026-11-11T10:00:00Z' });
const CENTRAL = ['disbursements', 'advances', 'fixedExpenses', 'ledgerEntries', 'closingInvPays', 'appSettlements', 'stockMoves'];
const rec = (kind, src, k, x = {}) => { const date = x.date || O1; const r = { kind, src, branchId: CENTRAL.includes(kind) ? '' : 'A', date, ym: ymOf(date), status: 'active',
  digest: sha(x.data || DATA), data: DATA, rev: 1, by: U[k], at: serverTimestamp(), updBy: U[k], upd: serverTimestamp(), cv: CV, ...x };
  if (kind === 'disbursements') { if (!('eff' in x)) r.eff = date; if (!('amtH' in x)) r.amtH = 5000; if (!('cH' in x)) r.cH = sha('pin'); if (!('status' in x)) r.status = 'pending'; }
  if (kind === 'whTransfers' && !('eff' in x)) r.eff = date;
  if (['stockMoves', 'whMoves', 'stockCounts'].includes(kind) && !('status' in x)) r.status = 'posted';
  Object.keys(r).forEach(f => { if (r[f] === null) delete r[f]; }); return r; };
const ref = (d, kind, src) => doc(d, 'ops_rec', kind + '_' + src);
const seedRec = async (kind, x = {}) => { const s = sid('s'); await seed('ops_rec', kind + '_' + s, { ...rec(kind, s, 'owner', x), at: Timestamp.now(), upd: Timestamp.now() }); return s; };
const upd = (k, kind, src, x = {}) => updateDoc(ref(as(k), kind, src), { rev: increment(1), updBy: U[k], upd: serverTimestamp(), cv: CV, ...x });
const put = (k, kind, src, x) => setDoc(ref(as(k), kind, src), rec(kind, src, k, x));
/** يمر — وإلا رسالة صريحة؛ «evaluation error/maximum of 1000» = حد التقييم */
const ok = (pr, m) => assertSucceeds(pr).catch(e => { const t = String(e && e.message || e);
  throw new Error((/maximum of 1000|evaluation error/i.test(t) ? '⛔ حد 1000 عملية تقييم (أو خطأ تقييم) — ' : '') + m + ' — ' + t.slice(0, 400)); });

before(async () => {
  env = await initializeTestEnvironment({ projectId: PID, firestore: { rules: RULES } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    await setDoc(doc(d, 'members', U.owner), { email: U.owner, active: true });
    for (const k of ['fin', 'ho', 'acc', 'ctl']) await setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, scope: 'all', role: ROLE[k] });
    for (const k of ['bm', 'cash']) await setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, scope: 'branch', branchId: 'A', branchIds: [], role: ROLE[k] });
    await setDoc(doc(d, 'members', U.reg), { email: U.reg, active: true, scope: 'branch', branchId: '', branchIds: ['A'], role: ROLE.reg });
    await setDoc(doc(d, 'fin_periods', 'locks'), { lockedTo: LK, by: U.owner, at: Timestamp.now() });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 560000, cutover: '2026-01-01', at: 1, by: U.owner });
  });
});
after(async () => { if (env) await env.cleanup(); });

const lockedC = { date: DL, eff: DL };
async function matrix(tag) {
  // ── أوامر الصرف: الحالات العشر ──
  let s = await seedRec('disbursements'); await ok(upd('acc', 'disbursements', s, { status: 'posted', eff: O3 }), tag + ' اعتماد — إنشاء مفتوح');
  s = await seedRec('disbursements'); await ok(upd('acc', 'disbursements', s, { status: 'posted', eff: O3, cH: sha('x') }), tag + ' اعتماد — إنشاء مفتوح + cH');
  s = await seedRec('disbursements', lockedC); await ok(upd('acc', 'disbursements', s, { status: 'posted', eff: O3 }), tag + ' اعتماد — إنشاء مقفل');
  s = await seedRec('disbursements', lockedC); await ok(upd('acc', 'disbursements', s, { status: 'posted', eff: O3, cH: sha('x'), data: D2, digest: sha(D2) }), tag + ' اعتماد — إنشاء مقفل + cH');
  s = await seedRec('disbursements'); await ok(upd('ho', 'disbursements', s, { eff: O3, hd: O3, data: D2, digest: sha(D2) }), tag + ' تسليم — إنشاء مفتوح');
  s = await seedRec('disbursements', lockedC); await ok(upd('ho', 'disbursements', s, { eff: O3, hd: O3, data: D2, digest: sha(D2) }), tag + ' تسليم — إنشاء مقفل');
  s = await seedRec('disbursements', { status: 'rejected' }); await ok(upd('fin', 'disbursements', s, { eff: O3, rd: O3, data: D2, digest: sha(D2) }), tag + ' استرداد — إنشاء مفتوح');
  s = await seedRec('disbursements', { ...lockedC, status: 'rejected', hd: DL }); await ok(upd('fin', 'disbursements', s, { eff: O3, rd: O3, data: D2, digest: sha(D2) }), tag + ' استرداد — إنشاء مقفل');
  s = await seedRec('disbursements'); await ok(upd('fin', 'disbursements', s, { status: 'void', voidData: VOID }), tag + ' إلغاء');
  s = await seedRec('disbursements'); await ok(upd('acc', 'disbursements', s, { status: 'rejected', eff: O4 }), tag + ' رفض');
  // ── المخزون (مفعّل في الإنتاج) ──
  s = await seedRec('whTransfers', { status: 'requested' }); await ok(upd('bm', 'whTransfers', s, { status: 'sent', eff: O3, sentH: SH }), tag + ' صرف تحويل');
  s = await seedRec('whTransfers', { status: 'sent', sentH: SH }); await ok(upd('bm', 'whTransfers', s, { status: 'received', eff: O3, data: D2, digest: sha(D2) }), tag + ' استلام تحويل');
  s = await seedRec('whTransfers', { ...lockedC, status: 'sent', sentH: SH }); await ok(upd('bm', 'whTransfers', s, { status: 'received', eff: O3 }), tag + ' استلام في المفتوح بعد صرف في مقفل');
  s = await seedRec('wasteRequests', { status: 'pending' }); await ok(upd('ho', 'wasteRequests', s, { status: 'approved' }), tag + ' اعتماد هدر');
  s = await seedRec('countSessions', { status: 'submitted' }); await ok(upd('bm', 'countSessions', s, { status: 'approved' }), tag + ' اعتماد جرد');
  await ok(put('fin', 'stockMoves', sid('c')), tag + ' إنشاء حركة رئيسي'); await ok(put('cash', 'whMoves', sid('c')), tag + ' إنشاء حركة فرع');
  s = await seedRec('whMoves'); await ok(upd('fin', 'whMoves', s, { status: 'void', voidData: VOID }), tag + ' إلغاء حركة فرع');
  s = await seedRec('stockMoves'); await ok(upd('fin', 'stockMoves', s, { status: 'void', voidData: VOID }), tag + ' إلغاء حركة رئيسي');
  // ── إنشاء الخزينة ──
  await ok(put('fin', 'disbursements', sid('c'), { eff: O2, hd: O2 }), tag + ' إنشاء أمر صرف بتسليم'); await ok(put('acc', 'disbursements', sid('c'), { ...lockedC, eff: O2, status: 'posted' }), tag + ' إنشاء مرحّل بأثر مفتوح');
  await ok(put('cash', 'transfers', sid('c'), { status: 'pending' }), tag + ' إنشاء توريد'); await ok(put('fin', 'advances', sid('c')), tag + ' إنشاء سلفة');
  // ── v56.79 قرار المالك O1: الثابتة بعد الإنشاء — الإلغاء للأدوار الثلاثة، والسلفة النقدية fixed، والخصم يُعدَّل ──
  for (const k of ['ledgerEntries', 'closingInvPays', 'appSettlements']) { s = await seedRec(k); await ok(upd('fin', k, s, { status: 'void', voidData: VOID }), tag + ' إلغاء ثابت ' + k); }
  s = await seedRec('advances', { status: 'fixed' }); await ok(upd('fin', 'advances', s, { status: 'void', voidData: VOID }), tag + ' إلغاء سلفة نقدية');
  s = await seedRec('advances'); await ok(upd('ho', 'advances', s, { data: D2, digest: sha(D2) }), tag + ' تعديل خصم');
  s = await seedRec('advances'); await ok(upd('acc', 'advances', s, { status: 'fixed', data: D2, digest: sha(D2) }), tag + ' خصم ← fixed');
  await ok(put('fin', 'advances', sid('c'), { status: 'fixed' }), tag + ' إنشاء سلفة نقدية fixed');
  { const fz = []; for (let i = 0; i < 20; i++) fz.push([['ledgerEntries', 'closingInvPays', 'appSettlements', 'advances'][i % 4], await seedRec(['ledgerEntries', 'closingInvPays', 'appSettlements', 'advances'][i % 4], i % 4 === 3 ? { status: 'fixed' } : {})]);
    const dz = as('fin'), bz = writeBatch(dz);
    fz.forEach(([k, x]) => bz.update(ref(dz, k, x), { status: 'void', voidData: VOID, rev: increment(1), updBy: U.fin, upd: serverTimestamp(), cv: CV }));
    for (let i = 0; i < 30; i++) { const k = ['ledgerEntries', 'closingInvPays', 'appSettlements', 'advances'][i % 4], x = sid('z'); bz.set(ref(dz, k, x), rec(k, x, 'fin', k === 'advances' ? { status: 'fixed' } : {})); }
    await ok(bz.commit(), tag + ' دفعة 50 ثابتة (20 إلغاء + 30 إنشاء)'); }
  // ── v56.83 الموارد البشرية (opsPolH — بتوزيع k in [الأنواع] في opsPol بعد أنواع المخزون وقبل opsPolT): إنشاء الكشك، وإلغاء مدير الفرع للثابت، وتعديل/إلغاء الورديات والمهام، ودفعة 50 ──
  for (const k of ['attendanceEvents', 'shiftAssignments', 'taskCompletions', 'pointsEntries']) {
    await ok(put('cash', k, sid('h')), tag + ' إنشاء ' + k);
    s = await seedRec(k); await ok(upd('bm', k, s, { status: 'void', voidData: VOID }), tag + ' إلغاء مدير الفرع ' + k);
    s = await seedRec(k); await ok(upd('ho', k, s, { status: 'void', voidData: VOID }), tag + ' إلغاء المركز ' + k);
    if (k === 'shiftAssignments' || k === 'taskCompletions') { s = await seedRec(k); await ok(upd('bm', k, s, { data: D2, digest: sha(D2) }), tag + ' تعديل ' + k);
      s = await seedRec(k); await ok(upd('cash', k, s, { status: 'void', voidData: VOID }), tag + ' إلغاء الكاشير ' + k); }
  }
  { const H = ['attendanceEvents', 'shiftAssignments', 'taskCompletions', 'pointsEntries'], hz = []; for (let i = 0; i < 20; i++) hz.push([H[i % 4], await seedRec(H[i % 4])]);
    const dh = as('bm'), bh = writeBatch(dh);
    hz.forEach(([k, x]) => bh.update(ref(dh, k, x), { status: 'void', voidData: VOID, rev: increment(1), updBy: U.bm, upd: serverTimestamp(), cv: CV }));
    for (let i = 0; i < 30; i++) { const k = H[i % 4], x = sid('hz'); bh.set(ref(dh, k, x), rec(k, x, 'bm')); }
    await ok(bh.commit(), tag + ' دفعة 50 موارد بشرية (20 إلغاء + 30 إنشاء) — مدير الفرع'); }
  // ── دفعة 50 مختلطة ──
  const olds = []; for (let i = 0; i < 6; i++) olds.push(await seedRec('disbursements', i % 2 ? lockedC : {}));
  const sent = []; for (let i = 0; i < 4; i++) sent.push(await seedRec('whTransfers', { status: 'sent', sentH: SH }));
  const d = as('fin'), b = writeBatch(d), cu = (k) => ({ rev: increment(1), updBy: U.fin, upd: serverTimestamp(), cv: CV, ...k });
  olds.slice(0, 3).forEach(x => b.update(ref(d, 'disbursements', x), cu({ status: 'posted', eff: O3 })));
  olds.slice(3).forEach(x => b.update(ref(d, 'disbursements', x), cu({ eff: O3, hd: O3 })));
  sent.forEach(x => b.update(ref(d, 'whTransfers', x), cu({ status: 'received', eff: O3 })));
  const K = ['disbursements', 'advances', 'ledgerEntries', 'transfers', 'posShifts', 'stockMoves', 'whMoves'];
  for (let i = 0; i < 40; i++) { const k = K[i % K.length], x = sid('b'); b.set(ref(d, k, x), rec(k, x, 'fin', k === 'posShifts' ? { status: 'open' } : k === 'transfers' ? { status: 'pending' } : {})); }
  await ok(b.commit(), tag + ' دفعة 50 مختلطة');
}

test('حد التقييم — السياسة موجودة وغير مفعّلة {roles:[], admins:false}: كل المسارات المشروعة تمر', async () => {
  TWO = false; await seed('platform', 'security', { roles: [], admins: false, at: 1 });
  await matrix('[غير مفعّلة]');
});
test('حد التقييم — السياسة مفعّلة لكل الأدوار والمدراء مع جلسة بخطوتين صحيحة: كل المسارات المشروعة تمر', async () => {
  TWO = true; await seed('platform', 'security', { roles: Object.values(ROLE), admins: true, at: 1 });
  try { await matrix('[مفعّلة]'); } finally { TWO = false; await seed('platform', 'security', { roles: [], admins: false, at: 1 }); }
});
