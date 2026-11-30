/**
 * v56.81 — تحقق مستقل من مكافأة نهاية الخدمة: محرك مستقل مكتوب من نص المواد مباشرة بطريقة مختلفة (يومًا بيوم)
 * لا يشارك eosb-core.js أي دالة، ثم يُقارن ناتجه بالمحرك وبأرقام محسوبة يدويًا. بلا اعتماديات (node --test tests/validation/).
 *   م84: كل يوم خدمة يستحق (نصف شهر أو شهرًا) ÷ عدد أيام سنة الخدمة التي يقع فيها — فمجموع السنة الكاملة نصف شهر أو شهر بالضبط.
 *   م85: < 2 لا شيء · 2..5 (شاملًا) الثلث · > 5 و < 10 الثلثان · ≥ 10 كاملة.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eosbCalc } from '../../eosb-core.js';

/** المحرك المستقل: يمشي يومًا بيوم من التعيين إلى آخر يوم خدمة (شاملًا) */
function independentAward(hire, last, wage) {
  const D = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d, t: Date.UTC(y, m - 1, d) }; };
  const h = D(hire), endT = D(last).t;
  const anniv = (k) => Date.UTC(h.y + k, h.m - 1, h.d);   // ذكرى 29 فبراير في سنة بسيطة = 1 مارس
  let months = 0, k = 0, days = 0;
  for (let t = h.t; t <= endT; t += 86400000) {
    while (anniv(k + 1) <= t) k++;
    const len = Math.round((anniv(k + 1) - anniv(k)) / 86400000);
    months += (k < 5 ? 0.5 : 1) / len; days++;
  }
  // السنوات المحتسبة: سنوات كاملة + نسبة أيام السنة الجارية
  let full = 0; while (anniv(full + 1) <= endT + 86400000) full++;
  const yrs = full + Math.round((endT + 86400000 - anniv(full)) / 86400000) / Math.round((anniv(full + 1) - anniv(full)) / 86400000);
  return { award: Math.round(months * wage * 100) / 100, years: yrs, days };
}
const resignFrac = (y) => y < 2 ? 0 : y <= 5 ? 1 / 3 : y < 10 ? 2 / 3 : 1;

const CASES = [
  // [التعيين، آخر يوم، الأجر، المتوقع يدويًا للكاملة، الوصف]
  ['2025-01-01', '2025-06-30', 5000, 1239.73, 'أقل من سنة'],
  ['2025-01-01', '2025-12-31', 5000, 2500, 'سنة بالضبط'],
  ['2022-01-01', '2024-12-31', 5500, 8250, '3 سنوات'],
  ['2021-01-01', '2025-12-31', 5500, 13750, '5 سنوات'],
  ['2016-07-01', '2023-12-30', 8500, 42500, '7.5 سنوات'],
  ['2014-01-01', '2025-12-31', 5000, 47500, '12 سنة'],
  ['2015-01-01', '2024-12-31', 5000, 37500, '10 سنوات بالضبط'],
  ['2024-02-29', '2025-02-28', 5000, 2500, 'تعيين 29 فبراير — سنة'],
  ['2024-02-29', '2028-02-28', 5000, 10000, 'تعيين 29 فبراير — 4 سنوات'],
  ['2023-01-01', '2024-12-31', 5000, 5000, 'سنتان عبر سنة كبيسة'],
];

for (const [hire, last, wage, exp, name] of CASES) {
  test(`مستقل: ${name} — ${hire} ← ${last} بأجر ${wage} = ${exp}`, () => {
    const I = independentAward(hire, last, wage);
    assert.ok(Math.abs(I.award - exp) < 0.015, 'المستقل ' + I.award + ' ≠ اليدوي ' + exp);
    const c = eosbCalc({ emp: { id: 'x', hireDate: hire, baseSalary: wage }, endDate: last, reason: 'termination' });
    assert.ok(Math.abs(c.full - exp) < 0.015, 'المحرك ' + c.full + ' ≠ اليدوي ' + exp);
    assert.equal(c.service.days, I.days, 'أيام الخدمة');
    assert.ok(Math.abs(c.service.years - I.years) < 1e-9, 'السنوات المحتسبة');
    const r = eosbCalc({ emp: { id: 'x', hireDate: hire, baseSalary: wage }, endDate: last, reason: 'resignation' });
    assert.ok(Math.abs(r.statutory - Math.round(exp * resignFrac(I.years) * 100) / 100) < 0.015, 'الاستقالة م85');
  });
}

test('مستقل: 200 مدة عشوائية ثابتة البذرة — المحرك يطابق الحساب يومًا بيوم بحدود هللة', () => {
  let seed = 81; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const bad = [];
  for (let i = 0; i < 200; i++) {
    const h = new Date(Date.UTC(2008 + Math.floor(rnd() * 15), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)));
    const hire = h.toISOString().slice(0, 10), last = new Date(h.getTime() + Math.floor(rnd() * 6000) * 86400000).toISOString().slice(0, 10);
    const wage = 1000 + Math.floor(rnd() * 20000);
    const I = independentAward(hire, last, wage), c = eosbCalc({ emp: { id: 'x', hireDate: hire, baseSalary: wage }, endDate: last, reason: 'termination' });
    // المحرك يقرّب كل شريحة للهللة؛ المستقل يقرّب المجموع — الفرق ≤ هللتين
    if (Math.abs(I.award - c.full) > 0.021) bad.push(hire + '→' + last + ' ' + I.award + ' vs ' + c.full);
  }
  assert.deepEqual(bad, []);
});

test('مستقل: عرض السنوات (قاعدة نهاية الشهر) يطابق السنوات الكاملة المحتسبة في 300 مدة عشوائية', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const bad = [];
  for (let i = 0; i < 300; i++) {
    const h = new Date(Date.UTC(2010 + Math.floor(rnd() * 12), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 31)));
    const hire = h.toISOString().slice(0, 10), last = new Date(h.getTime() + Math.floor(rnd() * 5000) * 86400000).toISOString().slice(0, 10);
    const c = eosbCalc({ emp: { id: 'x', hireDate: hire, baseSalary: 1000 }, endDate: last, reason: 'termination' });
    if (c.service.yDisp !== c.service.y || c.service.d < 0 || c.service.m > 11) bad.push(hire + '→' + last + ' ' + JSON.stringify([c.service.y, c.service.yDisp, c.service.m, c.service.d]));
  }
  assert.deepEqual(bad, []);
});
