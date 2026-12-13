/* v56.230 — إشعار وموافقة الموظف على تسجيل موقعه في الحضور (org.uiCfg.attGeo، مطفأ افتراضيًا). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attGeoOn, attGeoSet, attGeoConsentOf } from '../att-geo-consent.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('المفتاح مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة، والكتابة لا تمس باقي uiCfg', () => {
  assert.equal(attGeoOn({}), false); assert.equal(attGeoOn({ uiCfg: { attGeo: 1 } }), false); assert.equal(attGeoOn({ uiCfg: { attGeo: true } }), true);
  assert.deepEqual(attGeoSet({ uiCfg: { motion: true } }, true).uiCfg, { motion: true, attGeo: true });
});
test('اختيار الموظف = آخر سجل له فيه geoConsent، والقديم بلا الحقل = لم يُسأل', () => {
  const ev = [{ employeeId: 'E1', at: '2026-12-01T08:00', lat: 24.1 }, { employeeId: 'E1', at: '2026-12-02T08:00', geoConsent: true }, { employeeId: 'E1', at: '2026-12-03T08:00', geoConsent: false }, { employeeId: 'E2', at: '2026-12-03T08:00', geoConsent: true }];
  assert.equal(attGeoConsentOf(ev, 'E1'), false); assert.equal(attGeoConsentOf(ev, 'E2'), true); assert.equal(attGeoConsentOf(ev, 'E3'), undefined);
  assert.equal(attGeoConsentOf([{ employeeId: 'E1', at: 'x' }], 'E1'), undefined, 'سجلات قديمة بلا اختيار');
});
test('الحضور: مطفأ ⇒ السلوك القديم (يُلتقط الموقع بلا سؤال وبلا حقل جديد)، ومفعّل ⇒ الإشعار قبل أول تسجيل والرفض بلا موقع', () => {
  const a = rd('mods/hr/Attendance.jsx');
  assert.match(a, /const geoOk = !geoOn \|\| \(consent !== undefined \? consent : prior\) === true;/);
  assert.match(a, /if \(geoOn && consent === undefined && prior === undefined\) \{ setBusy\(false\); setGeoAsk\(\{ emp, via, forced \}\); return; \}/);
  assert.match(a, /\.\.\.\(geoOn \? \{ geoConsent: geoOk \} : \{\}\)/);
  assert.match(a, /if \(geoOk && navigator\.geolocation\) \{/);
  assert.match(a, /data-attgeo-yes[\s\S]*recordEvent\(a\.emp, a\.via, a\.forced, true\)/); assert.match(a, /data-attgeo-no[\s\S]*recordEvent\(a\.emp, a\.via, a\.forced, false\)/);
  assert.match(rd('mods/admin/AppSettings.jsx'), /<AttGeoSwitch org=\{org\} commitOrg=\{commitOrg\}/);
});
