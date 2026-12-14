/**
 * v56.259 — HR-07: تسلسل النقل والتراجع على محاكي Firestore الحقيقي بطبقة التخزين نفسها (fsWrite/fsWriteIf من storage.js) وبالقواعد نفسها
 * (firestore.rules أو RULES_FILE). يعمل ضمن npm run test:rules ويتخطى نفسه بلا محاكٍ مع ذكر السبب. كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const EMU = !!process.env.FIRESTORE_EMULATOR_HOST;
const skip = EMU ? false : 'لم يُشغَّل: يتطلب محاكي Firestore (npm run test:rules)';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const _st = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => { const t = _st(fn, ms, ...a); if (ms >= 60000 && t && t.unref) t.unref(); return t; };

let env, S, sdk;
const U = { owner: 'owner@test.com', cash: 'cash@test.com', mgr: 'mgr@test.com', acct: 'acct@test.com' };
const H = (n) => 'p2$' + String(n).repeat(32) + '$' + 'a'.repeat(64);
const pin = (id, emp, h) => ({ id, branchId: 'b1', employeeId: emp, pinHash: h, badgeHash: '', updatedAt: '2026-12-01T00:00:00Z' });
before(async () => {
  if (!EMU) return;
  const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
  sdk = await import('firebase/firestore');
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'pin-emu-tenant' : 'pin-emu', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => { const d = ctx.firestore();
    await sdk.setDoc(sdk.doc(d, 'platform', 'admins'), { emails: [U.owner] });
    await sdk.setDoc(sdk.doc(d, 'members', U.owner), { email: U.owner, active: true });
    await sdk.setDoc(sdk.doc(d, 'members', U.cash), { email: U.cash, active: true, role: 'cashier', branchId: 'b1' });
    await sdk.setDoc(sdk.doc(d, 'members', U.mgr), { email: U.mgr, active: true, role: 'branch_manager', branchId: 'b1' });
    await sdk.setDoc(sdk.doc(d, 'members', U.acct), { email: U.acct, active: true, role: 'accountant', scope: 'all' }); });
  const cache = path.join(root, 'tests', '.cache'); fs.mkdirSync(cache, { recursive: true });
  const out = path.join(cache, 'storage-pin-emu-' + process.pid + '-' + Math.random().toString(36).slice(2, 8) + '.mjs');
  const plugin = { name: 'expose', setup(b) { b.onLoad({ filter: /[\\/]storage\.js$/ }, async (a) => ({ contents: fs.readFileSync(a.path, 'utf8') + '\nexport { fsWriteIf, fsReadTx, fsWrite, stampOf, docId };\n', loader: 'js' })); } };
  await build({ entryPoints: [path.join(root, 'storage.js')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', define: { 'import.meta.env': '{}' }, plugins: [plugin], external: ['firebase/*'] });
  try { S = await import(out); } finally { try { fs.unlinkSync(out); } catch { } }
});
after(async () => { if (env) await env.cleanup(); });

const dev = (k) => ({ db: env.authenticatedContext('u-' + k, { email: U[k] }).firestore(), ...sdk });
const head = async (f, key) => { const s = await sdk.getDoc(sdk.doc(f.db, 'platform', S.docId(key))); return s.exists() ? s.data() : null; };
const denied = async (p) => { try { await p; return false; } catch (e) { return /permission/i.test(String(e && (e.code || e.message))); } };

test('النقل ثم الاستعمال ثم التراجع بطبقة التخزين: المسؤول ينقل، المدير يضبط رقمًا، الكاشير مرفوض (ويبقى الحقل القديم مفتوحًا له — حدّ موثّق)', { skip }, async () => {
  const A = dev('owner'), M = dev('mgr'), C = dev('cash'), X = dev('acct');
  const brKey = 'rms8:br_b1', pinKey = 'rms8:pin_b1';
  await S.fsWrite(C, brKey, { closings: [], hrPins: [pin('p1', 'e1', H(0)), pin('p2', 'e2', H(1))] });   // الوضع القديم: الكاشير يكتب مستند فرعه
  await S.fsWrite(A, 'rms8:org', { branches: [{ id: 'b1' }], employees: [{ id: 'e1', branchId: 'b1' }, { id: 'e2', branchId: 'b1' }] });
  // (1) المسؤول: مستند الأرقام (إنشاء مشروط) ← تحقق ← المفتاح في المنشأة والدليل ← تفريغ الحقل القديم (كتابة مشروطة)
  const legacy = (await S.fsReadTx(A, brKey)).hrPins;
  await S.fsWriteIf(A, pinKey, { b: 'b1', hrPins: legacy, rev: 1, movedAt: '2026-12-14T00:00:00Z' }, null);
  assert.deepEqual((await S.fsReadTx(A, pinKey)).hrPins.map(p => p.pinHash), [H(0), H(1)], 'التحقق بإعادة القراءة');
  await S.fsWrite(A, 'rms8:org', { branches: [{ id: 'b1' }], employees: [], hrPinDoc: { branches: ['b1'] } });
  await S.fsWrite(A, 'rms8:dir', { dirOnly: true, hrPinDoc: { branches: ['b1'] } });
  const raw = await S.fsReadTx(A, brKey);
  await S.fsWriteIf(A, brKey, { ...raw, hrPins: [] }, S.stampOf(await head(A, brKey)));
  // (2) بعد النقل: المدير يضبط رقمًا (كتابة مشروطة)، والكاشير والمحاسب مرفوضان؛ والكاشير ما زال يقرأ (الكشك)
  const cur = await S.fsReadTx(M, pinKey);
  await S.fsWriteIf(M, pinKey, { ...cur, hrPins: cur.hrPins.map(p => p.employeeId === 'e1' ? { ...p, pinHash: H(2) } : p), rev: 2 }, S.stampOf(await head(M, pinKey)));
  assert.equal((await S.fsReadTx(C, pinKey)).hrPins.find(p => p.employeeId === 'e1').pinHash, H(2), 'الكاشير يقرأ');
  assert.ok(await denied(S.fsWriteIf(C, pinKey, { ...cur, hrPins: [] }, S.stampOf(await head(C, pinKey)))), 'الكاشير لا يكتب مستند الأرقام');
  assert.ok(await denied(S.fsWrite(X, pinKey, { b: 'b1', hrPins: [] })), 'المحاسب لا يكتب مستند الأرقام');
  assert.ok(await denied(S.fsWrite(C, 'rms8:dir', { dirOnly: true })), 'الكاشير لا يطفئ المفتاح (الدليل للمسؤول وحده)');
  // حدّ موثّق: الكاشير ما زال يكتب الحقل القديم في مستند الفرع — التطبيق يتجاهله للفرع المنقول
  const r2 = await S.fsReadTx(C, brKey);
  await S.fsWriteIf(C, brKey, { ...r2, hrPins: [pin('evil', 'e2', H(9))] }, S.stampOf(await head(C, brKey)));
  assert.equal((await S.fsReadTx(A, pinKey)).hrPins.find(p => p.employeeId === 'e2').pinHash, H(1), 'مستند الأرقام لم يتأثر');
  // (3) التراجع (المسؤول): الأرقام تعود للحقل القديم، ويُزال المفتاح، ويبقى مستند الأرقام
  const pv = await S.fsReadTx(A, pinKey), r3 = await S.fsReadTx(A, brKey);
  await S.fsWriteIf(A, brKey, { ...r3, hrPins: pv.hrPins }, S.stampOf(await head(A, brKey)));
  await S.fsWrite(A, 'rms8:org', { branches: [{ id: 'b1' }], employees: [] });
  await S.fsWrite(A, 'rms8:dir', { dirOnly: true });
  assert.deepEqual((await S.fsReadTx(C, brKey)).hrPins.map(p => p.pinHash), [H(2), H(1)]);
  assert.ok(await head(A, pinKey), 'مستند الأرقام باقٍ (لا حذف)');
});

test('إنشاء مستند الأرقام متزامنًا (لا مستند بعد): مسؤول ومدير معًا ⇒ تُقبل كتابة واحدة و«conflict» للأخرى (النقل يتوقف نظيفًا)', { skip }, async () => {
  const key = 'rms8:pin_b2';
  await env.withSecurityRulesDisabled(async (ctx) => { await sdk.setDoc(sdk.doc(ctx.firestore(), 'members', U.mgr), { email: U.mgr, active: true, role: 'branch_manager', branchId: 'b2' }); });
  const rs = await Promise.allSettled([S.fsWriteIf(dev('owner'), key, { b: 'b2', hrPins: [pin('a', 'e1', H(3))] }, null), S.fsWriteIf(dev('mgr'), key, { b: 'b2', hrPins: [pin('b', 'e1', H(4))] }, null)]);
  assert.equal(rs.filter(r => r.status === 'fulfilled').length, 1, JSON.stringify(rs.map(r => r.status + ':' + (r.reason && r.reason.code))));
  assert.equal(rs.find(r => r.status === 'rejected').reason.code, 'conflict');
});
