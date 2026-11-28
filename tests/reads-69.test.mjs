/**
 * v56.69 — خفض قراءات Firestore (الخطة المجانية 50 ألف قراءة/يوم): الدفتر المخزّن تزايديًا من نسخة الجهاز،
 * والنبضة على آخر نسخة من الاستماع اللحظي وكل دقيقتين، والاستطلاع الاحتياطي كل 15 دقيقة. كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const NOW = Date.UTC(2026, 10, 28, 12);

test('flIncPlan: أول مرة/أسبوع/نسخة ممسوحة ⇒ قراءة كاملة، وإلا الجديد فقط مع تداخل دقيقتين', () => {
  assert.deepEqual(E.flIncPlan(null, 0, NOW), { full: true, why: 'first' });
  assert.deepEqual(E.flIncPlan({ n: 10, maxAt: NOW - 1000, full: NOW - E.FL_FULL_MS - 1 }, 10, NOW), { full: true, why: 'weekly' });
  assert.deepEqual(E.flIncPlan({ n: 10, maxAt: NOW - 1000, full: NOW - 3600e3 }, 9, NOW), { full: true, why: 'cache' });
  assert.deepEqual(E.flIncPlan({ n: 10, maxAt: NOW - 1000, full: NOW - 3600e3 }, 12, NOW), { full: false, since: NOW - 1000 - 120000 });
  assert.equal(E.flIncPlan({ n: 0, maxAt: 0, full: NOW }, 0, NOW).full, true, 'بلا آخر لحظة معروفة ⇒ كاملة');
});

test('flIncMerge: الجديد يحل محل المحلي، وأصل كل عكس جديد يُعاد من الخادم مرة واحدة', () => {
  const cached = [{ id: 'a', status: 'posted' }, { id: 'b', status: 'posted' }, { id: 'c', status: 'reversed' }];
  const fresh = [{ id: 'b', status: 'posted', x: 1 }, { id: 'ar', reversalOf: 'a', status: 'posted' }, { id: 'ar2', reversalOf: 'a' }, { id: 'cr', reversalOf: 'c' }, { id: 'zr', reversalOf: 'zz' }];
  const m = E.flIncMerge(cached, fresh);
  assert.deepEqual(m.list.map(r => r.id).sort(), ['a', 'ar', 'ar2', 'b', 'c', 'cr', 'zr']);
  assert.equal(m.list.find(r => r.id === 'b').x, 1);
  assert.deepEqual(m.refetch, ['a'], 'المعكوس سلفًا والغائب لا يُعاد');
  assert.deepEqual(E.flIncMerge([], []), { list: [], refetch: [] });
});

test('المصدر: flLoad تزايدي، والنبضة على peek كل دقيقتين، والاستطلاع 15 دقيقة، وpeek يطابق البصمة', () => {
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /PULSE_EVERY = 120000, PULSE_ONLINE_MS = 300000, PULSE_MIN_GAP = 60000, POLL_LIVE_MS = 900000/);
  assert.match(app, /setInterval\(beat, PULSE_EVERY\)/);
  assert.match(app, /cloud\.peek\(KEYS\.pulse\)/);
  assert.match(app, /live \? POLL_LIVE_MS : 8000/);
  assert.ok(!/< 150000/.test(app), 'لا عتبة اتصال قديمة متبقية');
  assert.match(app, /getDocsFromCache\(col\)/); assert.match(app, /where\('at', '>=', c\.f\.Timestamp\.fromMillis\(plan\.since\)\)/);
  const st = fs.readFileSync(new URL('../storage.js', import.meta.url), 'utf8');
  assert.match(st, /if \(!m \|\| !st \|\| m\.st !== st \|\| failedReads\.has\(key\)\) return null;/);
  assert.equal((st.match(/keepVal\(key, /g) || []).length, 3, 'القراءة والاستماع والكتابة المشروطة تحفظ القيمة مع بصمتها');
});
