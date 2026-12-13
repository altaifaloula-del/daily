/* v56.228 — مطابقة التأمينات بالنص الرسمي (مفتاح gosiCfg.legalBase مطفأ افتراضيًا):
   الحد الأدنى للأجر الخاضع 1500 (سعودي — معاشات) و400 (غير سعودي — أخطار) حسب الأسئلة الشائعة الرسمية للتأمينات،
   والسقف 45,000 على الجنسية غير المحددة أيضًا (م8/2 من النظام الجديد: السقف عام). أرقام وهمية. */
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
const emp = (x) => ({ baseSalary: 1000, housingAllowance: 0, hireDate: '2020-01-01', ...x });
const ON = { legalBase: true }, OFF = {};
const M = '2026-05';

test('المفتاح مطفأ ⇒ الحساب القديم حرفيًا (لا حد أدنى، والجنسية غير المحددة بلا سقف)', () => {
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi' }), OFF, M).base, 1000);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'nonSaudi', baseSalary: 300 }), OFF, M).base, 300);
  assert.equal(E.gosiRatesFor(emp({ baseSalary: 60000 }), OFF, M).base, 60000);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi', baseSalary: 60000 }), OFF, M).base, 45000, 'السقف للسعودي كما كان');
});
test('مفعّل: الحد الأدنى 1500 للسعودي و400 لغير السعودي', () => {
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi' }), ON, M).base, 1500);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi', baseSalary: 4000, housingAllowance: 1000 }), ON, M).base, 5000, 'فوق الحد بلا تغيير');
  assert.equal(E.gosiRatesFor(emp({ nationality: 'nonSaudi', baseSalary: 300 }), ON, M).base, 400);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'nonSaudi', baseSalary: 2500 }), ON, M).base, 2500);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi', baseSalary: 0 }), ON, M).base, 0, 'لا وعاء = لا حد أدنى مفروض');
});
test('مفعّل: السقف على الجنسية غير المحددة، ولا حد أدنى لها، والنسب العامة كما هي', () => {
  const r = E.gosiRatesFor(emp({ baseSalary: 60000 }), ON, M); assert.equal(r.base, 45000); assert.equal(r.cat, 'عام');
  assert.equal(E.gosiRatesFor(emp({ baseSalary: 1000 }), ON, M).base, 1000);
  assert.deepEqual([r.emp, r.er], [E.gosiRatesFor(emp({ baseSalary: 60000 }), OFF, M).emp, E.gosiRatesFor(emp({ baseSalary: 60000 }), OFF, M).er]);
});
test('الحد الأدنى لا يتجاوز السقف إن ضُبط السقف أقل منه، ويقبل قيمًا مخصّصة', () => {
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi', baseSalary: 500 }), { legalBase: true, ceiling: 1000 }, M).base, 1000);
  assert.equal(E.gosiRatesFor(emp({ nationality: 'saudi', baseSalary: 500 }), { legalBase: true, floorSaudi: 2000 }, M).base, 2000);
});
test('الواجهة: المفتاح في إعداد التأمينات ويُحفظ، والعمود يعرض الوعاء الفعلي، ومرجع التجربة م54', () => {
  const p = rd('mods/hr/Payroll.jsx');
  assert.match(p, /legalBase: g\.legalBase === true/); assert.match(p, /legalBase: !!gosiD\.legalBase/); assert.match(p, /data-gosi-legal/);
  assert.match(p, /data-gosi-base>\{money\(r\.gBase != null \?/);
  assert.match(rd('eosb-core.js'), /key: 'probation'[^}]*art: '54'/);
});
