/** v56.153 — الرقم الثابت في السجل المحمي fin_journal: يُرسل للمرحّل وحده وبصيغته، ومطابقته مع الوثيقة. والقواعد بالصيغة نفسها (اختبار انجراف). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const J = (o) => ({ id: 'j1', date: '2026-05-01', title: 't', lines: [{ code: '1201', debit: 1, credit: 0 }, { code: '3101', debit: 0, credit: 1 }], ...o });
test('fjRecord: الرقم للمرحّل وحده وبصيغته، ولا يدخل البصمة', () => {
  const p = E.fjRecord(J({ status: 'posted', jeNo: 'JV-2026-000007' })); assert.equal(p.jeNo, 'JV-2026-000007');
  assert.equal(E.fjRecord(J({ status: 'pending', jeNo: 'JV-2026-000007' })).jeNo, undefined); assert.equal(E.fjRecord(J({ status: 'posted', jeNo: 'bad' })).jeNo, undefined);
  assert.equal(p.digest, E.fjRecord(J({ status: 'posted' })).digest, 'الرقم خارج البصمة');
});
test('fjCompare: رقم محمي يخالف الوثيقة ⇒ مختلف', () => {
  const j = J({ status: 'posted', jeNo: 'JV-2026-000007' }), r = { id: 'j1', ...E.fjRecord(j) };
  assert.equal(E.fjCompare([j], [r]).ok, true); assert.equal(E.fjCompare([{ ...j, jeNo: 'JV-2026-000008' }], [r]).differ.length, 1);
});
test('انجراف: صيغة الرقم في القواعد = صيغة التطبيق، وفي ملفي القواعد', () => {
  const re = "'^[A-Z]{1,6}-[0-9]{4}(-[0-9]{2})?-[0-9]{4,8}$'";
  for (const f of ['firestore.rules', 'firestore.tenant.rules']) { const s = readFileSync(new URL('../' + f, import.meta.url), 'utf8'); assert.ok(s.includes(re), f); assert.ok(s.includes("'origBy', 'jeNo'])"), f); }
  for (const n of ['JV-2026-000001', 'JV-2026-05-0001', 'BILL-2026-000010']) assert.ok(new RegExp(re.slice(1, -1)).test(n), n);
});
