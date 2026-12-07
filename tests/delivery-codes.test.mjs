/* v56.120 — أكواد ذمم التطبيقات الثابتة على المحرك الحقيقي (buildAccounting). بيانات اصطناعية. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { derivedAppCode, appAccCode, appsFrozen, freezeAppCodes, nextAppCode, dupAppCodes } from '../delivery-core.js';

let E;
before(async () => { E = await buildEngine(); });
const base = (apps) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], taxCfg: { enabled: false }, deliveryApps: apps });
const codeOf = (A, id) => (A.accounts.find(x => x.appId === id) || {}).code;
const ops = (appId) => ({ closings: [{ id: 'c1', branchId: 'b1', date: '2026-03-10', status: 'approved', cashSales: 0, cardSales: 0, totalRevenue: 100, deliverySales: [{ appId, amount: 100, commissionPercentage: 10 }] }] });
const legacy = [{ id: 'a', n: 'أ', c: 10 }, { id: 'b', n: 'ب', c: 10 }, { id: 'c', n: 'ج', c: 10 }];

test('بلا حقل acc: الأكواد من الترتيب كما كانت حرفيًا (توافق رجعي)', () => {
  const A = E.buildAccounting(base(legacy), {});
  assert.deepEqual(['a', 'b', 'c'].map(i => codeOf(A, i)), ['1301', '1302', '1303']);
});
test('الخطر القديم موثَّق: حذف تطبيق أوسط يحرّك كود التالي بلا تثبيت', () => {
  const A = E.buildAccounting(base([legacy[0], legacy[2]]), {});
  assert.equal(codeOf(A, 'c'), '1302');
});
test('بعد التثبيت: حذف تطبيق أوسط لا يحرّك كود التالي، والقيد يذهب للكود نفسه', () => {
  const fz = freezeAppCodes(legacy);
  assert.deepEqual(fz.map(a => a.acc), ['1301', '1302', '1303']);
  const A = E.buildAccounting(base([fz[0], fz[2]]), ops('c'));
  assert.equal(codeOf(A, 'c'), '1303');
  const line = A.entries.flatMap(e => e.lines).find(l => l.code === '1303');
  assert.ok(line && line.debit > 0, 'مبيعات التطبيق ج تُرحَّل على 1303 لا 1302');
  assert.equal(A.balanced, true);
});
test('التثبيت لا يغيّر أي كود فعّال ولا أرصدة (قبل/بعد متطابقان)', () => {
  const o = ops('b');
  const before_ = E.buildAccounting(base(legacy), o), after = E.buildAccounting(base(freezeAppCodes(legacy)), o);
  assert.deepEqual(before_.accounts.filter(a => a.appId).map(a => [a.appId, a.code, a.balance]), after.accounts.filter(a => a.appId).map(a => [a.appId, a.code, a.balance]));
});
test('دوال نقية: نطاق 1301–1379، رفض 1380 و1399، التكرار، والتالي الحر', () => {
  assert.equal(derivedAppCode(0), '1301'); assert.equal(appAccCode({ acc: '1380' }, 2), '1303'); assert.equal(appAccCode({ acc: '1399' }, 0), '1301');
  assert.equal(appAccCode({ acc: '1379' }, 0), '1379'); assert.equal(appAccCode({ acc: '1300' }, 0), '1301');
  const fz = freezeAppCodes(legacy); assert.equal(appsFrozen(fz), true); assert.equal(appsFrozen(legacy), false);
  assert.equal(nextAppCode([fz[0], fz[2]]), '1302'); assert.equal(nextAppCode(fz), '1304');
  assert.deepEqual(dupAppCodes([{ acc: '1305' }, { acc: '1305' }]), ['1305']); assert.deepEqual(dupAppCodes(fz), []);
  assert.deepEqual(freezeAppCodes(freezeAppCodes(legacy)), fz);   // idempotent
});
