/**
 * v56.239 (H2a) — مسار بيانات الموظفين المحمية على محاكي Firestore الحقيقي بطبقة التخزين نفسها (storage.js) والقواعد نفسها:
 * مسؤول النظام بخطوتين يكتب مستند العنصر الكبير متعدد الأجزاء ويقرؤه كاملًا؛ الدور الممنوح بخطوتين يقرأ عنصره وحده؛ وبلا خطوتين
 * أو بلا منح يُرفض الرأس والأجزاء؛ ومفاتيح هذه المستندات لا تُخزَّن على الجهاز. يتخطى نفسه بلا محاكٍ مع ذكر السبب.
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
// أجزاء المستند القديمة تُفرَّغ بعد 60 ثانية (fsBlankLater) — لا تُبقي عملية الاختبار حيّة بعد انتهائه
const _st = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...a) => { const t = _st(fn, ms, ...a); if (ms >= 60000 && t && t.unref) t.unref(); return t; };

let env, S, sdk;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', view: 'view@test.com' };
before(async () => {
  if (!EMU) return;
  const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
  sdk = await import('firebase/firestore');
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'hrp2-tenant-test' : 'hrp2-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => { const d = ctx.firestore();
    await sdk.setDoc(sdk.doc(d, 'platform', 'admins'), { emails: ['owner@test.com'] });
    await sdk.setDoc(sdk.doc(d, 'members', U.owner), { email: U.owner, active: true });
    await sdk.setDoc(sdk.doc(d, 'members', U.fin), { email: U.fin, active: true, role: 'finance_department', scope: 'all' });
    await sdk.setDoc(sdk.doc(d, 'members', U.view), { email: U.view, active: true, role: 'accountant_view', scope: 'all' });
    await sdk.setDoc(sdk.doc(d, 'platform', 'hrperm'), { roles: { finance_department: ['sal', 'nat'] }, at: 1, by: 'owner@test.com' }); });
  const cache = path.join(root, 'tests', '.cache'); fs.mkdirSync(cache, { recursive: true });
  const out = path.join(cache, 'storage-emu-' + process.pid + '-' + Math.random().toString(36).slice(2, 8) + '.mjs');
  const plugin = { name: 'expose', setup(b) { b.onLoad({ filter: /[\\/]storage\.js$/ }, async (a) => ({ contents: fs.readFileSync(a.path, 'utf8') + '\nexport { fsWriteIf, fsReadTx, fsWrite, fsRead, stampOf, docId };\n', loader: 'js' })); } };
  await build({ entryPoints: [path.join(root, 'storage.js')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', define: { 'import.meta.env': '{}' }, plugins: [plugin], external: ['firebase/*'] });
  try { S = await import(out); } finally { try { fs.unlinkSync(out); } catch { } }
});
after(async () => { if (env) await env.cleanup(); });


const MFA = { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } };
const dev = (k, mfa = true) => ({ db: env.authenticatedContext('u-' + k, { email: U[k], ...(mfa ? MFA : {}) }).firestore(), ...sdk });
const big = () => ({ e: Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['e' + i, { idNumber: String(2e9 + i), docs: { d1: { number: String(i), file: 'data:image/png;base64,' + 'A'.repeat(40000) } } }])) });

test('H2a-E1 المسؤول بخطوتين يكتب العنصر الكبير متعدد الأجزاء ويقرؤه كاملًا', { skip }, async () => {
  const v = big(); assert.ok(JSON.stringify(v).length > 1.2e6);
  await S.fsWrite(dev('owner'), 'rms8:hrp_id', v);
  const h = (await sdk.getDoc(sdk.doc(dev('owner').db, 'platform', 'rms8_hrp_id'))).data(); assert.ok(h.parts > 1, 'أجزاء ' + h.parts);
  assert.deepEqual(await S.fsRead(dev('owner'), 'rms8:hrp_id'), v);
  await S.fsWrite(dev('owner'), 'rms8:hrp_sal', { e: { e1: { baseSalary: 4000 } } });
  await S.fsWrite(dev('owner'), 'rms8:hrp_nat', { e: { e1: { nationality: 'SA' } } });
});

test('H2a-E2 الدور الممنوح يقرأ عنصره وحده؛ وبلا خطوتين أو بلا منح يُرفض حتى مع أجزاء', { skip }, async () => {
  assert.equal((await S.fsRead(dev('fin'), 'rms8:hrp_sal')).e.e1.baseSalary, 4000);
  assert.equal((await S.fsRead(dev('fin'), 'rms8:hrp_nat')).e.e1.nationality, 'SA');
  await assert.rejects(S.fsRead(dev('fin'), 'rms8:hrp_id'), /permission|PERMISSION/i, 'الهوية غير ممنوحة');
  await assert.rejects(S.fsRead(dev('fin', false), 'rms8:hrp_sal'), /permission|PERMISSION/i, 'بلا خطوتين');
  await assert.rejects(S.fsRead(dev('view'), 'rms8:hrp_sal'), /permission|PERMISSION/i, 'المراجع بلا منح');
  await assert.rejects(S.fsRead(dev('owner', false), 'rms8:hrp_id'), /permission|PERMISSION/i, 'المسؤول بلا خطوتين');
  await assert.rejects(S.fsWrite(dev('fin'), 'rms8:hrp_sal', { e: {} }), /permission|PERMISSION/i, 'الممنوح يقرأ ولا يكتب');
});

test('H2a-E3 مفاتيح بيانات الموظفين المحمية لا تُخزَّن على الجهاز', () => {
  if (!S) return;
  for (const k of ['rms8:hrp_sal', 'rms8_hrp_id', 'rms8:hrp_iban']) assert.equal(S.noLocalKey(k), true, k);
  for (const k of ['rms8:org', 'rms8:hrperm', 'rms8:dir']) assert.equal(S.noLocalKey(k), false, k);
});

test('H2a-E4 مسؤولان يحفظان العنصر نفسه معًا ⇒ يُقبل واحد و«conflict» للآخر، ثم يعيد القراءة ويدمج فلا يضيع تعديل', { skip }, async () => {
  const key = 'rms8:hrp_sal', A = dev('owner'), B = dev('owner');
  await S.fsWrite(A, key, { e: { e1: { baseSalary: 4000 }, e2: { baseSalary: 3000 } } });
  const st = S.stampOf((await sdk.getDoc(sdk.doc(A.db, 'platform', 'rms8_hrp_sal'))).data());
  const rs = await Promise.allSettled([
    S.fsWriteIf(A, key, { e: { e1: { baseSalary: 4500 }, e2: { baseSalary: 3000 } } }, st),
    S.fsWriteIf(B, key, { e: { e1: { baseSalary: 4000 }, e2: { baseSalary: 3300 } } }, st)]);
  assert.deepEqual(rs.map(r => r.status).sort(), ['fulfilled', 'rejected']); assert.equal(rs.find(r => r.status === 'rejected').reason.code, 'conflict');
  const loser = rs[0].status === 'rejected' ? A : B, cur = await S.fsReadTx(loser, key);
  const mine = rs[0].status === 'rejected' ? { e1: { baseSalary: 4500 } } : { e2: { baseSalary: 3300 } };
  await S.fsWriteIf(loser, key, { e: { ...cur.e, ...mine } }, S.stampOf((await sdk.getDoc(sdk.doc(loser.db, 'platform', 'rms8_hrp_sal'))).data()));
  const fin = await S.fsRead(A, key); assert.equal(fin.e.e1.baseSalary, 4500); assert.equal(fin.e.e2.baseSalary, 3300, 'التعديلان معًا');
});
