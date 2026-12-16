/**
 * v56.252 (H3a) — مخزن Firestore REST لتوقيع القسائم (firestoreHrStore) على المحاكي الحقيقي بصلاحية المالك (كحساب الخدمة):
 * المعاملات، والاستعلام عن المعلّق، وترميز الحقول الأصلية لـ hr_slips والنص لمجموعات الخادم، وقراءة المنشأة والعضوية والصلاحيات.
 * يتخطى نفسه بلا محاكٍ مع ذكر السبب.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firestoreHrStore } from '../server-hrsign.js';

const H = process.env.FIRESTORE_EMULATOR_HOST; const skip = H ? false : 'لم يُشغَّل: يتطلب محاكي Firestore';
const PID = 'hrstore-test', root = 'projects/' + PID + '/databases/(default)', api = 'http://' + H + '/v1/' + root;
const S = () => firestoreHrStore({ api, root, token: async () => 'owner' });
const put = (path, fields) => fetch(api + '/documents/' + path, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
const sv = (v) => ({ stringValue: v });

test('المخزن: المنشأة والعضوية والصلاحيات وبصمات الحضور والمعلّق والمعاملات', { skip }, async () => {
  await put('platform/rms8_org', { parts: { integerValue: '1' }, updatedAt: { integerValue: '1' }, value: sv(JSON.stringify({ hrPii: { on: true, slipSrv: true }, employees: [{ id: 'e1', branchId: 'b1' }] })) });
  await put('platform/rms8_br_b1', { parts: { integerValue: '1' }, updatedAt: { integerValue: '1' }, value: sv(JSON.stringify({ hrPins: [{ employeeId: 'e1', pinHash: 'abc' }, { employeeId: 'e2', pinHash: 'zz' }] })) });
  await put('platform/admins', { emails: { arrayValue: { values: [sv('o@x.sa')] } } });
  await put('members/f%40x.sa', { active: { booleanValue: true }, scope: sv('all'), role: sv('finance_department') });
  await put('platform/hrperm', { roles: { mapValue: { fields: { finance_department: { arrayValue: { values: [sv('sal')] } } } } }, at: { integerValue: '1' }, by: sv('o@x.sa') });
  for (const [id, emp, st] of [['s1', 'e1', 'pending'], ['s2', 'e1', 'signed'], ['s3', 'e2', 'pending']])
    await put('hr_slips/' + id, { id: sv(id), employeeId: sv(emp), branchId: sv('b1'), status: sv(st), amount: { doubleValue: 3500.5 }, lines: { mapValue: { fields: { net: { doubleValue: 3500.5 } } } }, issuedAt: { timestampValue: '2026-12-01T10:00:00Z' } });
  const s = S();
  assert.equal((await s.org()).hrPii.slipSrv, true);
  assert.deepEqual(await s.attHashes('b1', 'e1'), ['abc']);
  // v56.288: الفرع المنقول (v56.274 HR-07) ⇒ من مستند الأرقام وحده، لا الحقل القديم
  await put('platform/rms8_pin_b1', { parts: { integerValue: '1' }, updatedAt: { integerValue: '1' }, value: sv(JSON.stringify({ b: 'b1', hrPins: [{ employeeId: 'e1', pinHash: 'new' }] })) });
  assert.deepEqual(await s.attHashes('b1', 'e1', { hrPinDoc: { branches: ['b1'] } }), ['new']);
  assert.deepEqual(await s.attHashes('b1', 'e1', { hrPinDoc: { branches: ['b9'] } }), ['abc']);
  const M = await s.member('f@x.sa'); assert.equal(M.m.role, 'finance_department'); assert.equal(M.admin, false);
  assert.equal((await s.member('o@x.sa')).admin, true);
  assert.deepEqual((await s.perm()).roles.finance_department, ['sal']);
  const p = await s.pending('e1', 'b1'); assert.deepEqual(p.map(x => [x.id, x.amount, x.lines.net]), [['s1', 3500.5, 3500.5]]);
  await s.tx(async (X) => { await X.get('hr_slips/s1'); X.update('hr_slips/s1', { status: 'signed', seal: 'k:1', sig: JSON.stringify({ w: 400, s: [[1, 2]] }) }); X.set('hr_pin_tries/k1', { streak: 2, hard: false }); X.add('hr_slip_log', { kind: 'sign', at: 1 }); });
  const d = await s.get('hr_slips/s1'); assert.equal(d.status, 'signed'); assert.deepEqual(JSON.parse(d.sig), { w: 400, s: [[1, 2]] }); assert.equal(d.amount, 3500.5);
  assert.deepEqual(await s.get('hr_pin_tries/k1'), { streak: 2, hard: false });
  const rawS = await (await fetch(api + '/documents/hr_slips/s1', { headers: { authorization: 'Bearer owner' } })).json();
  assert.ok('timestampValue' in rawS.fields.issuedAt, 'مدقق الأمن 4: التوقيع لا يغيّر نوع تاريخ الإصدار'); assert.equal(rawS.fields.amount.doubleValue, 3500.5);
  const raw = await (await fetch(api + '/documents/hr_slip_log', { headers: { authorization: 'Bearer owner' } })).json(); assert.equal(raw.documents.length, 1);
  assert.deepEqual(await s.pending('e1', 'b1'), [], 'لا معلّق بعد التوقيع');
  // معاملتان متزامنتان على العدّاد نفسه ⇒ لا تضيع زيادة
  await Promise.all([1, 2, 3].map(() => s.tx(async (X) => { const c = await X.get('hr_pin_tries/k1'); X.set('hr_pin_tries/k1', { ...c, streak: c.streak + 1 }); })));
  assert.equal((await s.get('hr_pin_tries/k1')).streak, 5);
});
