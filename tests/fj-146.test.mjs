/** v56.146 — توافق حقول القيود الجديدة (v56.140–145) مع السجل المحمي fin_journal: الشكل الذي تقبله القواعد والبصمة بعد الاعتماد. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const base = { id: 'jm_1', date: '2026-05-10', title: 'صيانة', by: 'منى', byId: 'u7', createdAt: '2026-05-10T09:00:00Z', status: 'pending', lines: [{ code: '5199', debit: 100, credit: 0 }, { code: '1201', debit: 0, credit: 100 }],
  pair: 'jp_1', docRef: 'فاتورة 5521', docId: 'fl_1', revReason: 'خطأ في الحساب', recurId: 't', autoPosted: true };
test('السجل بالشكل الذي تفحصه القواعد (fjShape): مفاتيح المستوى الأعلى المسموحة فقط، والحقول الجديدة داخل data', () => {
  const r = E.fjRecord(base), ok = ['date', 'status', 'digest', 'data', 'reverses'];
  assert.ok(Object.keys(r).every(k => ok.includes(k)), Object.keys(r).join()); assert.match(r.digest, /^[0-9a-f]{64}$/); assert.equal(typeof r.data, 'string'); assert.ok(r.data.length <= 200000);
  for (const k of ['pair', 'docRef', 'docId', 'revReason', 'autoPosted']) assert.ok(r.data.includes(k), k);
});
test('الرقم الثابت عند الاعتماد لا يغيّر البصمة (القواعد تمنع تغيير data وdigest بعد الإنشاء)', () => {
  const posted = { ...base, status: 'posted', approvedBy: 'م', approvedAt: '2026-05-11T09:00:00Z', jeNo: 'JV-2026-000001' };
  assert.equal(E.fjRecord(posted).digest, E.fjRecord(base).digest); assert.equal(E.fjRecord(posted).data, E.fjRecord(base).data);
  const D = E.fjDiff({ journalManual: [base] }.journalManual, [posted]); assert.equal(D.create.length, 0); assert.deepEqual(D.decide.map(x => x.id), ['jm_1']);
});
test('القواعد: لم تتغير في v56.146، وv56.153 أضاف jeNo وحده بموافقة المالك', () => { assert.match(fs.readFileSync('firestore.rules', 'utf8'), /d\.keys\(\)\.hasOnly\(\['date', 'status', 'digest', 'data', 'by', 'at', 'cv', 'reverses', 'decidedBy', 'decidedAt', 'reason', 'legacy', 'origBy', 'jeNo'\]\)/); });
