/**
 * مدقق سجل ادعاءات المقارنة (فجوة C47): يقبل ادعاءً سليمًا ويرفض كل نوع خلل طلبه التوجيه،
 * والسجل المنشور يمر بالمدقق.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateClaim, validateRegister } from '../../scripts/g3-lab/benchmark-claims-validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TODAY = '2026-12-04';
const GOOD = {
  id: 'BM-TEST-1', system: 'Odoo', edition: 'Enterprise', version: '17.0', claim_ar: 'ادعاء اختباري موجز بصياغة الكاتب.',
  source_url: 'https://www.odoo.com/documentation/17.0/', access_date: '2026-12-01', status: 'current_feature',
  muktasab_ref: 'src/engine.js:120', muktasab_status: 'partial', author: 'odoo-expert', reviewer: 'chatgpt-via-owner',
  review_status: 'confirmed', reviewer_access_date: '2026-12-02', review_date: '2026-12-03',
};
const bad = (patch) => validateClaim({ ...GOOD, ...patch }, TODAY);

test('ادعاء سليم يمر بلا أخطاء', () => assert.deepEqual(validateClaim(GOOD, TODAY), []));

test('يرفض نقص المصدر أو الإصدار أو تاريخ الاطلاع', () => {
  for (const k of ['source_url', 'version', 'access_date']) assert.ok(bad({ [k]: '' }).some((e) => e.includes(k)), k);
});

test('يرفض مصدرًا غير رسمي، أو http، أو إصدار «latest»، أو تاريخًا مستقبليًا', () => {
  assert.ok(bad({ source_url: 'https://some-blog.example/odoo' }).some((e) => /غير رسمي/.test(e)));
  assert.ok(bad({ source_url: 'http://www.odoo.com/documentation/17.0/' }).some((e) => /https/.test(e)));
  assert.ok(bad({ version: 'latest' }).some((e) => /محددًا/.test(e)));
  assert.ok(bad({ access_date: '2027-01-01' }).some((e) => /المستقبل/.test(e)));
});

test('يفصل خارطة الطريق عن الخصائص الفعلية', () => {
  assert.ok(bad({ status: 'roadmap' }).some((e) => /roadmap_note/.test(e)));
  assert.ok(bad({ status: 'roadmap', roadmap_note: 'معلن لإصدار 18', counts_as_present: true }).some((e) => /لا تُحسب/.test(e)));
  assert.deepEqual(bad({ status: 'roadmap', roadmap_note: 'معلن لإصدار 18' }), []);
});

test('يرفض المراجعة الذاتية والمراجعة بلا تاريخ اطلاع، ومرجع مكتسب بلا سطر', () => {
  assert.ok(bad({ reviewer: 'odoo-expert' }).some((e) => /الكاتب نفسه/.test(e)));
  assert.ok(bad({ reviewer_access_date: undefined }).some((e) => /اطلاع المراجع/.test(e)));
  assert.ok(bad({ review_date: '2026-11-01' }).some((e) => /قبل الاطلاع/.test(e)));
  assert.ok(bad({ muktasab_ref: 'src/engine.js' }).some((e) => /ملف:سطر/.test(e)));
  assert.ok(bad({ muktasab_ref: 'absent', muktasab_status: 'present' }).some((e) => /بلا مرجع/.test(e)));
});

test('يكشف المعرّف المكرر، والسجل المنشور سليم', () => {
  assert.equal(validateRegister([GOOD, GOOD], TODAY).length, 1);
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/council/benchmark/CLAIMS_REGISTER.json'), 'utf8'));
  assert.deepEqual(validateRegister(reg), []);
});
