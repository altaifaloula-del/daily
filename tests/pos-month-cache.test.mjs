/**
 * v56.71.1 — خفض القراءات العاجل: أشهر نقطة البيع المقفلة تُقرأ مرة وتُحفظ للعرض 30 دقيقة؛
 * الشهر الحالي والسابق يُقرآن دائمًا، ومسار الكتابة يقرأ من الخادم دائمًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

test('posOpenYms: الشهر الحالي والسابق، ويعبر السنة في يناير', () => {
  assert.deepEqual([...E.posOpenYms('2026-11-29')].sort(), ['202610', '202611']);
  assert.deepEqual([...E.posOpenYms('2027-01-05')].sort(), ['202612', '202701']);
});

test('posMcUse: الذاكرة للعرض فقط، ولشهر مقفل، وخلال 30 دقيقة', () => {
  const open = E.posOpenYms('2026-11-29'), now = 10_000_000, c = { v: {}, t: now - 60_000 };
  assert.equal(E.posMcUse(true, '202608', open, c, now), true);
  assert.equal(E.posMcUse(false, '202608', open, c, now), false, 'مسار الكتابة من الخادم');
  assert.equal(E.posMcUse(true, '202611', open, c, now), false, 'الشهر الحالي يُقرأ دائمًا');
  assert.equal(E.posMcUse(true, '202610', open, c, now), false, 'الشهر السابق يُقرأ دائمًا');
  assert.equal(E.posMcUse(true, '202608', open, { v: {}, t: now - E.POS_MC_TTL - 1 }, now), false, 'انتهت المدة');
  assert.equal(E.posMcUse(true, '202608', open, null, now), false);
});

test('المصدر: الاستماع يستعمل الذاكرة، ومسار الكتابة لا، والتعارض يُسقطها', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(src, /const M = await posMonthsRead\(b, r\.value, !tryMode, io\);/);
  assert.match(src, /async function brCompose\(b, v\) \{ if \(!posSplitOn\(v\)\) return v; const M = await posMonthsRead\(b, v, true\);/);
  assert.match(src, /if \(r !== 'ok'\) \{ POS_MC\.delete\(b \+ '\|' \+ ym\); return r; \}/);
});
