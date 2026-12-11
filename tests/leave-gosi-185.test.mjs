// v56.185 — إجازة الوضع 84 يومًا، وحقل نظام التأمينات لكل موظف (قرار المالك 2026-12-11)
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E;
before(async () => { E = await buildEngine(); });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.006, a + ' ≠ ' + b);

test('إجازة الوضع 84 يومًا مدفوعة', () => {
  assert.equal(E.LEAVE_TYPES.maternity.max, 84);
  assert.equal(E.LEAVE_TYPES.maternity.paid, true);
});

test('حقل نظام التأمينات يتقدّم على تاريخ التعيين، ودونه يبقى الحكم القائم', () => {
  const base = { nationality: 'saudi', gosiSubject: true, baseSalary: 5000, housingAllowance: 1000, hireDate: '2025-01-10' };
  const g = {};
  const legacy = E.gosiRatesFor(base, g, '2026-11');
  assert.equal(legacy.cat, 'سعودي (جديد)');
  assert.equal(E.gosiRatesFor({ ...base, gosiSystem: 'old' }, g, '2026-11').cat, 'سعودي (قديم)');
  near(E.gosiRatesFor({ ...base, gosiSystem: 'old' }, g, '2026-11').emp, 9.75);
  assert.equal(E.gosiRatesFor({ ...base, hireDate: '2020-01-01', gosiSystem: 'new' }, g, '2026-11').cat, 'سعودي (جديد)');
  assert.equal(E.gosiRatesFor({ ...base, hireDate: '2020-01-01' }, g, '2026-11').cat, 'سعودي (قديم)');
});

test('تنبيه النظام المفترض: سعودي مشمول معيّن بعد 3-7-2024 بلا حقل فقط', () => {
  const e = { nationality: 'saudi', gosiSubject: true, hireDate: '2025-01-10' };
  assert.equal(E.gosiSysAssumed(e, {}), true);
  assert.equal(E.gosiSysAssumed({ ...e, gosiSystem: 'new' }, {}), false);
  assert.equal(E.gosiSysAssumed({ ...e, gosiSystem: 'old' }, {}), false);
  assert.equal(E.gosiSysAssumed({ ...e, hireDate: '2024-07-02' }, {}), false);
  assert.equal(E.gosiSysAssumed({ ...e, nationality: 'nonSaudi' }, {}), false);
  assert.equal(E.gosiSysAssumed({ ...e, gosiSubject: false }, {}), false);
  assert.equal(E.gosiSysAssumed({ ...e, isActive: false }, {}), false);
});
