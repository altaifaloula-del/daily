// v56.207 — مفتاح «الطباعة على الأجهزة اللوحية وتنزيل PDF» يصل أجهزة الفروع عبر الدليل (منطقيًا وحده)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
test('الدليل يحمل المفتاح مفعّلًا فقط، بلا أي حقل آخر', () => {
  assert.equal(E.dirOf({ company: {} }).printFix, undefined, 'غير مفعّل ⇒ غائب');
  assert.deepEqual(E.dirOf({ company: {}, printFix: { on: true, at: '2026-12-12T10:00:00Z', by: 'x' } }).printFix, { on: true });
  assert.equal(E.pfOn(E.dirOf({ company: {}, printFix: { on: true } })), true, 'جهاز الفرع يقرأ المفتاح من الدليل');
  assert.equal(E.pfOn(E.dirOf({ company: {}, printFix: { on: false } })), false);
});
