/* v56.231 — حماية مرحلية لنقاط الولاء (قرار المالك بعد التحقق الأمني): كشف أقوى للتلاعب، ومنع الاستبدال دون اتصال (org.uiCfg.loyGuard، مطفأ افتراضيًا).
   تشديد قاعدة loy_tx مختبَر على المحاكي في tests/growth-records.rules.test.mjs. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const org = { mkt: { loy: { tiers: [{ k: 's', ar: 'فضي', min: 0, mult: 1 }], bdayPts: 50, refPts: 20 } } };
const why = (doc, o) => E.loyAudit(doc, { posOrders: [] }, { org: o }).flags.map(f => f.why + ':' + f.id).sort();

test('الحركات الدورية لم تعد تُقبل بلا فحص: استبدال وانتهاء بنقاط موجبة', () => {
  assert.deepEqual(why({ tx: [{ id: 'rw:a', phone: '5', pts: 500, at: '1' }, { id: 'ex:b', phone: '5', pts: 30, at: '2' }, { id: 'rw:c', phone: '5', pts: -10, at: '3' }, { id: 'ex:d', phone: '5', pts: -5, at: '4' }] }, org),
    ['exPos:ex:b', 'rwPos:rw:a']);
});
test('نقاط الميلاد والإحالة بقيمة الإعداد فقط، وبلا إعداد منشأة لا فحص (توافق رجعي)', () => {
  const doc = { tx: [{ id: 'bd:5:2026', phone: '5', pts: 50, at: '1' }, { id: 'bd:6:2026', phone: '6', pts: 9999, at: '2' }, { id: 'rf:5:9', phone: '5', pts: 20, at: '3' }, { id: 'rf:7:8', phone: '7', pts: 500, at: '4' }] };
  assert.deepEqual(why(doc, org), ['bdBad:bd:6:2026', 'rfBad:rf:7:8']);
  assert.deepEqual(why(doc, { mkt: { loy: { bdayPts: 0 } } }).filter(x => x.startsWith('bd')).length, 2, 'إعداد صفر: كل نقاط الميلاد مشبوهة');
  assert.deepEqual(E.loyAudit(doc, { posOrders: [] }).flags, [], 'بلا منشأة: كما كان');
});
test('رصيد سالب بعد استبدال يُكشف (قرار المالك: يُمنع)', () => {
  const doc = { tx: [{ id: 'la_1', phone: '5', pts: 100, at: '2026-01-01' }, { id: 'rw:x', phone: '5', pts: -150, at: '2026-01-02' }, { id: 'la_2', phone: '6', pts: 100, at: '2026-01-01' }, { id: 'rw:y', phone: '6', pts: -100, at: '2026-01-02' }] };
  assert.deepEqual(why(doc, org), ['negBal:rw:x']);
});
test('الأسباب الجديدة لها نصوص، ونقطة البيع تمنع الاستبدال دون اتصال خلف المفتاح، والفحص يمرّر إعداد المنشأة', () => {
  for (const k of ['rwPos', 'exPos', 'bdBad', 'rfBad', 'negBal']) assert.ok(E.LOY_AUDIT_WHY[k], k);
  const p = rd('mods/pos/PosApp.jsx');
  assert.match(p, /const loyOffBlock = !!\(org && org\.uiCfg && org\.uiCfg\.loyGuard === true\) && typeof navigator !== 'undefined' && navigator\.onLine === false;/);
  assert.match(p, /cust\.redeem && !loyOffBlock \? loyRedeemMax/);
  assert.match(rd('mods/mkt/MktGrowth.jsx'), /loyAudit\(loy, ops, \{ org \}\)/);
  const r = rd('firestore.rules'); assert.match(r, /&& \(!id\.matches\('\^la_\.\*'\) \|\| adm\)/); assert.match(r, /&& \(!id\.matches\('\.\*:e\$'\) \|\| adm \|\| lytEarnOk\(id, d\)\)/);
});
