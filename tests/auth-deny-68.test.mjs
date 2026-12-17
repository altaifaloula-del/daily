/**
 * v56.68 — (1) رفض الخادم يذكر سببه الحقيقي (رمز قصير بلا أسرار) بدل عبارة عامة واحدة لستة أسباب؛
 * (2) رقم القيد ورقم دفعة الاستيراد لفاتورة المورد أرقام مرجعية لا «محتوى»: إضافتها بعد إنشاء السجل لا تُعد اختلافًا
 *     ولا تمنع وصول السداد إلى السجل، وأي تغيير في المبلغ أو غيره يبقى مكشوفًا. كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTenants } from '../tenants.js';
import { createVerifier, denyText } from '../server-auth.js';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const K = (n) => 'AIzaSy' + n.padEnd(33, 'x');
const ENV = { FIREBASE_API_KEY: K('demo'), FIREBASE_PROJECT_ID: 'demo-prod', ZATCA_ENC_KEY: 'z'.repeat(40) };
const tok = (aud, email) => ['h', Buffer.from(JSON.stringify({ aud, email })).toString('base64url'), 's'].join('.');
const mk = ({ lookup = 200, member = { active: true, role: 'system_admin' }, memberStatus, policy = 404, admins = 200, policyBody } = {}) => async (url) => {
  if (url.includes('accounts:lookup')) return lookup === 200 ? { ok: true, status: 200, json: async () => ({ users: [{ email: 'a@example.sa' }] }) }
    : { ok: false, status: 400, json: async () => ({ error: { message: lookup } }) };
  if (/platform\/security$/.test(url)) return policy === 200 ? { ok: true, status: 200, json: async () => ({ fields: policyBody }) } : { ok: false, status: policy, json: async () => ({}) };
  if (/platform\/admins$/.test(url)) return admins === 200 ? { ok: true, status: 200, json: async () => ({ fields: { emails: { arrayValue: { values: [] } } } }) } : { ok: false, status: admins, json: async () => ({}) };
  if (/members\//.test(url)) {
    if (memberStatus) return { ok: false, status: memberStatus, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ fields: { active: { booleanValue: member.active }, role: { stringValue: member.role } } }) };
  }
  return { ok: false, status: 500, json: async () => ({}) };
};
const why = async (fetchImpl, t = tok('demo-prod', 'a@example.sa')) => { const info = {}; const u = await createVerifier({ T: loadTenants(ENV), fetchImpl })(t, info); return { u, why: info.why }; };

test('(1) كل سبب رفض له رمزه — والقبول بلا رمز', async () => {
  assert.equal((await why(mk())).u.role, 'system_admin');
  assert.equal((await why(mk())).why, undefined);
  assert.equal((await why(mk(), tok('evil-project', 'a@example.sa'))).why, 'tenant');
  assert.equal((await why(mk({ lookup: 'INVALID_ID_TOKEN' }))).why, 'session');
  assert.equal((await why(mk({ lookup: 'API_KEY_HTTP_REFERRER_BLOCKED' }))).why, 'lookup');
  assert.equal((await why(mk({ memberStatus: 404 }))).why, 'no-member');
  assert.equal((await why(mk({ memberStatus: 403 }))).why, 'member-read-403');
  assert.equal((await why(mk({ member: { active: false, role: 'system_admin' } }))).why, 'inactive');
  assert.equal((await why(mk({ policy: 403 }))).why, 'policy-read-403');
  const pol = { roles: { arrayValue: { values: [] } }, admins: { booleanValue: true } };
  assert.equal((await why(mk({ policy: 200, policyBody: pol, admins: 403 }))).why, 'admins-read-403');
  // بلا info: السلوك القديم كما هو (null)
  assert.equal(await createVerifier({ T: loadTenants(ENV), fetchImpl: mk({ memberStatus: 404 }) })(tok('demo-prod', 'a@example.sa')), null);
});

test('(1) نص الرسالة: عربي، يذكر السبب والرمز، ولا يكشف شيئًا غير الرمز', () => {
  assert.equal(denyText('inactive'), 'لا صلاحية — العضوية غير نشطة (رمز: inactive)');
  assert.equal(denyText('policy-read-403'), 'لا صلاحية — تعذّرت قراءة سياسة الدخول بخطوتين (رمز: policy-read-403)');
  assert.equal(denyText(''), 'لا صلاحية — العضوية غير نشطة أو الجلسة منتهية');
  // v56.341: البوابة في server-auth.js (memberGate)، وserver.js يمرّر verifyMember إليها
  const src = fs.readFileSync(new URL('../server-auth.js', import.meta.url), 'utf8');
  assert.match(src, /verify\(m\[1\]\.trim\(\), info\)/); assert.match(src, /denyText\(info\.why\)/);
  assert.match(fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8'), /memberGate\(\{ verify: \(tok, info\) => verifyMember\(tok, info\)/);
});

const pi = { id: 'inv1', supplierId: 's1', invoiceNo: 'A-1', date: '2026-11-10', amount: 115, vatAmt: 15, paidAmount: 0 };
const rec = (x) => ({ id: 'pi_' + x.id, ...E.fdRecord('pi', x) });

test('(2) إضافة رقم القيد ورقم الاستيراد بعد السجل: لا اختلاف، ويُعدّ «مرجعيًا فقط»، والبصمة تُفحص على نص السجل', () => {
  const now = { ...pi, jeNo: 'PJ-000123', importNo: 'IMP-7' };
  const c = E.fdCompare('pi', [now], [rec(pi)]);
  assert.deepEqual([c.ok, c.differ.length, c.refOnly], [true, 0, 1]);
  assert.equal(E.fdDiffFields('pi', [now], [rec(pi)]).differ, 0);
  // تغيير رقم القيد نفسه لاحقًا: كذلك مرجعي
  assert.equal(E.fdCompare('pi', [{ ...now, jeNo: 'PJ-000999' }], [rec(now)]).ok, true);
  // عبث بالسجل نفسه (البصمة لا تطابق نصه) ⇐ مختلف
  const bad = { ...rec(pi), digest: 'x'.repeat(64) };
  assert.equal(E.fdCompare('pi', [now], [bad]).differ.length, 1);
});

test('(2) أي تغيير في المحتوى الحقيقي يبقى مكشوفًا، ومعه الأرقام المرجعية لا تخفيه', () => {
  const r = rec(pi);
  const c = E.fdCompare('pi', [{ ...pi, amount: 999, jeNo: 'PJ-1' }], [r]);
  assert.equal(c.differ.length, 1);
  assert.deepEqual(E.fdDiffFields('pi', [{ ...pi, amount: 999, jeNo: 'PJ-1' }], [r]).rows[0].fields, ['amount']);
  assert.equal(E.fdCompare('pi', [{ ...pi, supplierId: 's2' }], [r]).differ.length, 1);
  // الأرقام المرجعية للفواتير وحدها: سند أو فاتورة مبيعات بحقل jeNo مختلف تبقى «مختلفة»
  const si = { id: 'S1', date: '2026-11-10', total: 50 };
  const sr = { id: 'si_S1', ...E.fdRecord('si', si) };
  assert.equal(E.fdCompare('si', [{ ...si, jeNo: 'X' }], [sr]).differ.length, 1);
});

test('(2) النسخ: فاتورة أُضيف لها رقم القيد ثم سُدِّدت ⇐ يصل السداد للسجل (upd) بدل التخطي', () => {
  const a = { ...pi, jeNo: 'PJ-5' }, b = { ...a, paidAmount: 50, payments: [{ amount: 50, date: '2026-11-12' }] };
  let D = E.fdDiff('pi', [pi], [b]); assert.deepEqual([D.upd.length, D.skip.length], [1, 0]);
  D = E.fdDiff('pi', [pi], [a]); assert.deepEqual([D.upd.length, D.skip.length], [0, 0], 'إضافة الرقم وحدها لا تُكتب ولا تُتخطّى');
  D = E.fdDiff('pi', [pi], [{ ...b, amount: 1 }]); assert.deepEqual([D.upd.length, D.skip[0].why], [0, 'content']);
  assert.deepEqual(E.FD_REF, { pi: ['jeNo', 'importNo'] });
});
