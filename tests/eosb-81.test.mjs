/**
 * v56.81 — مكافأة نهاية الخدمة: المحرك الموحّد (eosb-core.js) وربطه بالمخصص والتسوية.
 * كل الأرقام محسوبة يدويًا في التعليق بجانبها (المدة شاملة لآخر يوم خدمة، وجزء السنة = أيامها ÷ طول سنة الخدمة الجارية 365/366).
 * الأجور: W1 أساسي فقط 5,000 · W2 أساسي 4,000 + سكن 1,000 + نقل 500 = 5,500 · W3 أساسي 6,000 + سكن 1,500 + نقل 600 + أخرى 400 = 8,500 (أرقام وهمية).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../eosb-core.js';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const W1 = { baseSalary: 5000 }, W2 = { baseSalary: 4000, housingAllowance: 1000, transportAllowance: 500 }, W3 = { baseSalary: 6000, housingAllowance: 1500, transportAllowance: 600, otherAllowance: 400 };
const calc = (hire, end, reason, wage = W1, extra = {}) => K.eosbCalc({ emp: { id: 'e1', hireDate: hire, ...wage }, endDate: end, reason: reason || 'termination', ...extra });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.005, (m || '') + ': ' + a + ' ≠ ' + b);

test('المدة: أقل من سنة — 181 يومًا ÷ 365 ⇒ 5,000 × ½ × 181/365 = 1,239.73', () => {
  const c = calc('2025-01-01', '2025-06-30');
  assert.equal(c.ok, true); assert.deepEqual([c.service.days, c.service.y, c.service.m, c.service.d], [181, 0, 6, 0]);
  near(c.service.years, 181 / 365); assert.equal(c.full, 1239.73); assert.equal(c.statutory, 1239.73);
});

test('سنة واحدة بالضبط (آخر يوم 31 ديسمبر شاملًا) = 2,500 — والاستقالة قبل سنتين لا شيء (م85)', () => {
  const c = calc('2025-01-01', '2025-12-31'); assert.equal(c.service.years, 1); assert.equal(c.full, 2500);
  assert.equal(calc('2025-01-01', '2025-12-31', 'resignation').statutory, 0);
});

test('3 سنوات بأجر W2: 5,500 × ½ × 3 = 8,250 — والاستقالة الثلث 2,750', () => {
  assert.equal(calc('2022-01-01', '2024-12-31', 'termination', W2).full, 8250);
  assert.equal(calc('2022-01-01', '2024-12-31', 'resignation', W2).statutory, 2750);
});

test('5 سنوات بالضبط: 5,500 × 2.5 = 13,750 — والاستقالة عند الخمس بالضبط الثلث وفق نص م85 «لا تزيد على خمس» = 4,583.33 (موسوم للتحقق)', () => {
  const c = calc('2021-01-01', '2025-12-31', 'termination', W2); assert.equal(c.service.years, 5); assert.equal(c.first5, 13750); assert.equal(c.after5, 0); assert.equal(c.full, 13750);
  const r = calc('2021-01-01', '2025-12-31', 'resignation', W2); assert.equal(r.fracTxt, 'الثلث'); assert.equal(r.statutory, 4583.33);
});

test('7.5 سنوات بالضبط (183 من 366 يومًا) بأجر W3: 8,500×2.5 + 8,500×2.5 = 42,500 — والاستقالة الثلثان 28,333.33', () => {
  const c = calc('2016-07-01', '2023-12-30', 'termination', W3);
  assert.equal(c.wage, 8500); assert.equal(c.service.years, 7.5); assert.equal(c.service.yearLen, 366); assert.equal(c.service.remDays, 183);
  assert.equal(c.first5, 21250); assert.equal(c.after5, 21250); assert.equal(c.full, 42500);
  assert.equal(calc('2016-07-01', '2023-12-30', 'resignation', W3).statutory, 28333.33);
});

test('أكثر من 10 سنوات (12): 12,500 + 7 × 5,000 = 47,500 — والاستقالة كاملة', () => {
  assert.equal(calc('2014-01-01', '2025-12-31').full, 47500);
  assert.equal(calc('2014-01-01', '2025-12-31', 'resignation').statutory, 47500);
});

test('الاستقالة (م85) عند 1.9 و2 و4 و6 و9.99 و10 سنوات', () => {
  // 1 سنة + 328/365 ⇒ أقل من سنتين ⇒ لا شيء (والإنهاء: 2,500 + 2,500×328/365 = 4,746.58)
  const a = calc('2024-01-01', '2025-11-24', 'resignation'); near(a.service.years, 1 + 328 / 365); assert.equal(a.statutory, 0); assert.equal(a.full, 4746.58);
  // سنتان بالضبط: 5,000 ⇒ الثلث 1,666.67 (الحساب القديم كان يعطي صفرًا: 730 ÷ 365.25 = 1.9986)
  assert.equal(calc('2023-01-01', '2024-12-31', 'resignation').statutory, 1666.67);
  assert.equal(calc('2021-01-01', '2024-12-31', 'resignation', W2).statutory, 3666.67);   // 4 سنوات: 11,000 ÷ 3
  assert.equal(calc('2019-01-01', '2024-12-31', 'resignation', W2).statutory, 12833.33);  // 6 سنوات: (13,750 + 5,500) × ⅔
  // 9 + 362/366 سنة: 12,500 + 4.989071 × 5,000 = 37,445.36 ⇒ الثلثان 24,963.57
  const b = calc('2015-01-01', '2024-12-27', 'resignation'); near(b.service.years, 9 + 362 / 366); assert.equal(b.full, 37445.36); assert.equal(b.statutory, 24963.57);
  // 10 سنوات بالضبط: 12,500 + 25,000 = 37,500 كاملة (القديم: 3,652 ÷ 365.25 = 9.9986 ⇒ الثلثان 24,995.44)
  const t = calc('2015-01-01', '2024-12-31', 'resignation'); assert.equal(t.service.years, 10); assert.equal(t.statutory, 37500);
});

test('أسباب الانتهاء: الإنهاء من صاحب العمل وانتهاء العقد واتفاق الطرفين كاملة، والمادة 80 لا شيء، والمادة 81 كاملة', () => {
  assert.equal(calc('2022-03-15', '2025-03-14', 'termination', W2).statutory, 8250);
  const x = calc('2022-03-15', '2025-03-14', 'expiry', W2); assert.equal(x.statutory, 8250); assert.equal(x.reason.art, '84 · 74');
  const m = calc('2022-03-15', '2025-03-14', 'mutual', W2); assert.equal(m.statutory, 8250); assert.ok(m.flags.some(f => /اتفاق الإنهاء/.test(f)), 'اتفاق الطرفين موسوم للتأكيد النظامي');
  const a80 = calc('2022-03-15', '2025-03-14', 'art80', W2); assert.equal(a80.full, 8250); assert.equal(a80.statutory, 0); assert.equal(a80.fracTxt, 'لا شيء');
  assert.equal(calc('2025-01-01', '2025-12-31', 'art81').statutory, 2500, 'م81 كاملة ولو قبل سنتين');
  assert.equal(calc('2025-01-01', '2025-12-31', 'probation').statutory, 0, 'م53 فترة التجربة');
  assert.equal(K.eosbReason('غير معروف').key, 'termination', 'سبب غير معروف ⇒ الإنهاء (كالسلوك القديم)');
});

test('المادة 87: القوة القاهرة كاملة، والزواج خلال 6 أشهر والوضع خلال 3 أشهر كاملة، وخارج المهلة استقالة موسومة', () => {
  assert.equal(calc('2025-01-01', '2025-12-31', 'force').statutory, 2500, 'القوة القاهرة رغم أقل من سنتين');
  assert.equal(calc('2025-01-01', '2025-12-31', 'marriage', W1, { eventDate: '2025-08-01' }).statutory, 2500);
  const out = calc('2022-01-01', '2024-12-31', 'marriage', W1, { eventDate: '2024-05-01' });   // 31 ديسمبر بعد 1 نوفمبر ⇒ استقالة: 7,500 ÷ 3
  assert.equal(out.statutory, 2500); assert.match(out.basisNote, /حُسبت كاستقالة/);
  assert.equal(calc('2025-01-01', '2025-12-31', 'childbirth', W1, { eventDate: '2025-10-15' }).statutory, 2500);
  assert.equal(calc('2025-01-01', '2025-12-31', 'childbirth', W1, { eventDate: '2025-09-15' }).statutory, 0, 'بعد 3 أشهر ⇒ استقالة قبل سنتين');
  assert.equal(calc('2025-01-01', '2025-12-31', 'childbirth', W1, {}).statutory, 0, 'بلا تاريخ لا يثبت الشرط');
});

test('السنوات الكبيسة: التعيين 29 فبراير 2024 — السنة تكتمل في 28 فبراير، والأربع في 28 فبراير 2028', () => {
  const a = calc('2024-02-29', '2025-02-28'); assert.equal(a.service.years, 1); assert.equal(a.service.days, 366); assert.equal(a.full, 2500);
  const b = calc('2024-02-29', '2028-02-28'); assert.equal(b.service.years, 4); assert.equal(b.full, 10000);
  const c = calc('2024-02-29', '2028-02-27'); near(c.service.years, 3 + 364 / 365); assert.equal(c.full, 9993.15);   // 2,500 × (3 + 364/365)
  const d = calc('2023-03-01', '2024-02-29'); assert.equal(d.service.years, 1); assert.equal(d.service.days, 366, 'سنة خدمة فيها 29 فبراير = 366 يومًا');
});

test('اختلاف أطوال الأشهر: فبراير 28 يومًا ومارس 31 يومًا — كلاهما «شهر» في العرض والنسبة بالأيام', () => {
  const f = calc('2025-02-01', '2025-02-28'), m = calc('2025-03-01', '2025-03-31');
  assert.deepEqual([f.service.m, f.service.d, m.service.m, m.service.d], [1, 0, 1, 0]);
  assert.equal(f.full, 191.78); assert.equal(m.full, 212.33);   // 2,500 × 28/365 و 2,500 × 31/365
  const j = calc('2025-01-31', '2025-02-27'); assert.deepEqual([j.service.m, j.service.d], [0, 28], '31 يناير حتى 27 فبراير = 28 يومًا لا شهرًا كاملًا');
});

test('طريقة الأيام ÷ 365 (اختيار المنشأة) موسومة: 3 سنوات = 1,096 يومًا ⇒ 2,500 × 1,096/365 = 7,506.85', () => {
  const c = calc('2022-01-01', '2024-12-31', 'termination', W1, { cfg: K.eosbCfg({ eosCfg: { method: 'days365' } }) });
  assert.equal(c.service.days, 1096); assert.equal(c.full, 7506.85); assert.ok(c.flags.some(f => /÷ 365/.test(f)));
});

test('هياكل الأجر: الأساسي فقط مقابل الأساسي + السكن + النقل، واستبعاد بند بإعداد المنشأة موسوم، والعمولات اليدوية موسومة', () => {
  assert.equal(calc('2022-01-01', '2024-12-31', 'termination', W1).full, 7500);
  const w2 = calc('2022-01-01', '2024-12-31', 'termination', W2); assert.equal(w2.wage, 5500); assert.equal(w2.full, 8250);
  assert.deepEqual(w2.wageParts.map(p => [p.k, p.amt]), [['baseSalary', 4000], ['housingAllowance', 1000], ['transportAllowance', 500], ['otherAllowance', 0]]);
  const noT = calc('2022-01-01', '2024-12-31', 'termination', W2, { cfg: K.eosbCfg({ eosCfg: { wageParts: ['housingAllowance'] } }) });
  assert.equal(noT.wage, 5000); assert.equal(noT.full, 7500); assert.ok(noT.flags.some(f => /مستبعدة من أساس الأجر/.test(f)));
  assert.deepEqual(K.eosbCfg({ eosCfg: { wageParts: [] } }).wageParts, ['baseSalary'], 'الأساسي لا يُستبعد');
  const v = calc('2022-01-01', '2024-12-31', 'termination', W1, { variablePay: 500 }); assert.equal(v.wage, 5500); assert.equal(v.full, 8250); assert.ok(v.flags.some(f => /العمولات/.test(f)));
});

test('الإجازة بلا أجر (م116): 60 يومًا ⇒ يُستبعد ما زاد على 20 = 40 يومًا ⇒ 2 + 326/366 سنة = 7,226.78', () => {
  const ops = { leaveRequests: [{ id: 'l1', employeeId: 'e1', type: 'unpaid', status: 'approved', from: '2023-03-01', to: '2023-04-29' },
    { id: 'l2', employeeId: 'e1', type: 'unpaid', status: 'approved', from: '2024-05-01', to: '2024-05-15' },     // 15 يومًا ≤ 20 ⇒ لا استبعاد
    { id: 'l3', employeeId: 'e1', type: 'unpaid', status: 'pending', from: '2024-07-01', to: '2024-09-30' },      // غير معتمدة
    { id: 'l4', employeeId: 'e9', type: 'unpaid', status: 'approved', from: '2024-07-01', to: '2024-09-30' }] };  // موظف آخر
  const c = calc('2022-01-01', '2024-12-31', 'termination', W1, { ops });
  assert.deepEqual([c.service.grossDays, c.service.excludedDays, c.service.days], [1096, 40, 1056]);
  near(c.service.years, 2 + 326 / 366); assert.equal(c.full, 7226.78); assert.ok(c.flags.some(f => /م116/.test(f)));
  assert.equal(calc('2022-01-01', '2024-12-31', 'termination', W1, { ops, cfg: K.eosbCfg({ eosCfg: { unpaidExclude: false } }) }).full, 7500, 'الإيقاف يعيد المدة كاملة');
  assert.equal(calc('2022-01-01', '2024-12-31', 'termination', W1, { ops, cfg: K.eosbCfg({ eosCfg: { unpaidGrace: 60 } }) }).service.excludedDays, 0);
  // الإجازة الممتدة بعد تاريخ الحساب تُقص عنده (مخصص نهاية شهر وسط الإجازة)
  assert.equal(K.eosbUnpaidExcluded(ops, 'e1', '2022-01-01', '2023-03-31', 20).days, 11, '21–31 مارس');
});

test('المستحقات والخصومات والصافي: بدل 10 أيام إجازة بأجر 5,500 ÷ 30 وخصم 1,000 موسوم', () => {
  const c = calc('2022-01-01', '2024-12-31', 'termination', W2, { leaveDays: 10, deductions: [{ ar: 'سلفة', amt: 1000 }] });
  assert.equal(c.statutory, 8250); assert.equal(c.otherDues[0].daily, 183.33); assert.equal(c.leavePay, 1833.33); assert.equal(c.dedTot, 1000);
  assert.equal(c.dues, 10083.33); assert.equal(c.net, 9083.33); assert.ok(c.flags.some(f => /م92/.test(f)));
});

test('مدخلات خاطئة: بلا تاريخ تعيين، والنهاية قبل التعيين — خطأ صريح بلا رقم', () => {
  assert.equal(K.eosbCalc({ emp: { id: 'x', baseSalary: 1 }, endDate: '2025-01-01' }).ok, false);
  assert.match(calc('2025-01-01', '2024-12-31').err, /قبل تاريخ التعيين/);
  assert.equal(K.eosbProvisionAt({ id: 'x', hireDate: '2026-01-01', baseSalary: 1 }, '2025-12-31'), 0);
});

test('جدول القواعد مؤرَّخ وغير موثّق نظاميًا بعد (يظهر في كل تفصيل)', () => {
  assert.equal(K.eosbRuleset('2025-06-30').id, 'KSA-LL-1426'); assert.equal(K.EOSB_RULESETS[0].verified, false);
  assert.ok(calc('2025-01-01', '2025-06-30').flags.some(f => /تحققًا نظاميًا/.test(f)));
  assert.deepEqual(K.EOSB_REASONS.map(r => r.key), ['termination', 'expiry', 'mutual', 'retirement', 'death', 'resignation', 'art81', 'force', 'marriage', 'childbirth', 'art80', 'probation']);
});

/* ===== الربط بالمحرك المحاسبي (App.jsx) ===== */
const baseOrg = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, ...x });
const emp = { id: 'e1', name: 'موظف', branchId: 'b1', hireDate: '2023-01-01', ...W1 };
const tb = (A) => { const t = {}; (A.entries || []).forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + (l.debit || 0) - (l.credit || 0)) * 100) / 100; })); return t; };

test('التوافق الرجعي: بلا تفعيل org.eosCfg.prov81 المخصص بالحساب القديم حرفيًا', () => {
  const org = baseOrg({ employees: [emp] });
  const ops = { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: 4997 }] }] };
  const L = E.eosAccrualLines(org, ops, '2025-01');
  // القديم: (31 يناير 2025 − 1 يناير 2023) = 761 يومًا ÷ 365.25 × 2,500
  near(L[0].cum, Math.round(761 / 365.25 * 2500 * 100) / 100, 'القديم'); assert.equal(E.eosCumAt(emp, '2025-01-31'), L[0].cum);
  assert.equal(E.eosbCfg(org).prov81, false);
});

test('المخصص والتسوية من المحرك نفسه: الترحيل الشهري = المكافأة الكاملة في نهاية الشهر، والصرف يصفّر المخصص ويتوازن', () => {
  const org = baseOrg({ employees: [emp], eosCfg: { prov81: true } });
  const open = E.eosCumAt(emp, '2024-12-31', E.eosCtx(org, {}));
  assert.equal(open, 5000, 'سنتان كاملتان حتى 31 ديسمبر 2024 = 5,000');
  let ops = { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: open }] }] };
  const L = E.eosAccrualLines(org, ops, '2025-01');
  const settleFull = E.eosSettle(org, ops, { emp, endDate: '2025-01-31', reason: 'termination' }).full;
  assert.equal(L[0].cum, settleFull, 'المخصص = المكافأة الكاملة من التسوية'); assert.equal(L[0].cum, 5212.33);   // 2,500 × (2 + 31/365)
  near(L[0].amt, 212.33);
  ops = { ledgerEntries: [{ id: 'a', kind: 'eos_accrual', month: '2025-01', date: '2025-01-31', lines: L }, ...ops.ledgerEntries] };
  // استقالة في 15 فبراير 2025: الكاملة 2,500 × (2 + 46/365) = 5,315.07 ⇒ الثلث 1,771.69
  const c = E.eosSettle(org, ops, { emp, endDate: '2025-02-15', reason: 'resignation' }); assert.equal(c.full, 5315.07); assert.equal(c.statutory, 1771.69);
  const cumEnd = E.eosCumAt({ ...emp, isActive: false, endDate: '2025-02-15' }, '2025-02-15', E.eosCtx(org, ops)); assert.equal(cumEnd, c.full, 'استكمال المخصص حتى الانتهاء = المكافأة الكاملة');
  const top = Math.round((cumEnd - E.eosState(ops).bal.e1) * 100) / 100; assert.equal(top, 102.74);
  ops = { ledgerEntries: [{ id: 'f', kind: 'eos_accrual', month: '2025-02~e1', date: '2025-02-15', lines: [{ empId: 'e1', branchId: 'b1', cum: cumEnd, amt: top }], total: top, final: true },
    { id: 'p', kind: 'eos_pay', empId: 'e1', name: 'موظف', branchId: 'b1', date: '2025-02-20', endDate: '2025-02-15', reason: 'resignation', entitled: c.statutory, leavePay: 0, fund: '1201' }, ...ops.ledgerEntries] };
  const A = E.buildAccounting(org, ops); const t = tb(A);
  assert.equal(A.balanced, true); near(t['2203'] || 0, 0, 'المخصص صفر بعد الصرف'); near(t['1201'], -1771.69, 'البنك = المستحق');
  near(t['5203'], 212.33 + 102.74 - (5315.07 - 1771.69), 'المصروف = الشهري + الاستكمال − الفائض المردود'); near(t['3201'], 5000, 'الافتتاحي');
});

test('مقارنة ترحيل الشهر بالحسابين (يُعرض الفرق ويُطلب التأكيد) وإعادة احتساب المخصص مقترح لا يمس المرحَّل', () => {
  const org = baseOrg({ employees: [emp], eosCfg: { prov81: true } });
  const legacyOpen = E.eosCumAt(emp, '2024-12-31');   // القديم: 730 ÷ 365.25 × 2,500 = 4,996.58
  assert.equal(legacyOpen, 4996.58);
  const ops = { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: legacyOpen }] }] };
  const cmp = E.eosAccrualCompare(org, ops, '2025-01');
  assert.equal(cmp.v81, Math.round((5212.33 - 4996.58) * 100) / 100); assert.equal(cmp.legacy, Math.round((Math.round(761 / 365.25 * 2500 * 100) / 100 - 4996.58) * 100) / 100); assert.equal(cmp.diff, Math.round((cmp.v81 - cmp.legacy) * 100) / 100);
  assert.equal(E.eosLastAsOf(ops), '2024-12-31');
  const P = E.eosTrueUpPlan(org, ops); assert.equal(P.asOf, '2024-12-31'); assert.equal(P.lines.length, 1);
  assert.deepEqual([P.lines[0].bal, P.lines[0].legacy, P.lines[0].req, P.lines[0].amt], [4996.58, 4996.58, 5000, 3.42]); assert.equal(P.total, 3.42);
  const ops2 = { ledgerEntries: [{ id: 'tu', kind: 'eos_accrual', month: '2025-02~trueup', date: '2025-02-03', asOf: P.asOf, lines: P.lines.map(l => ({ empId: l.empId, branchId: l.branchId, cum: l.req, amt: l.amt })), total: P.total, trueUp: true }, ...ops.ledgerEntries] };
  assert.equal(E.eosTrueUpPlan(org, ops2).lines.length, 0, 'بعد التسوية لا فرق (لا تكرار)');
  assert.equal(E.eosState(ops2).months.has('2025-01'), false, 'التسوية لا تُعد ترحيل شهر');
  const A = E.buildAccounting(org, ops2); assert.equal(A.balanced, true);
  assert.ok(A.entries.some(e => /إعادة احتساب مخصص نهاية الخدمة/.test(e.title) && e.lines.some(l => l.code === '5203' && Math.abs(l.debit - 3.42) < 0.005)), 'قيد التسوية مدين 5203');
  assert.equal(E.eosTrueUpPlan(baseOrg({ employees: [emp] }), {}).lines.length, 0, 'بلا مخصص مفعّل لا مقترح');
});

test('الحساب القديم للمقارنة فقط يطابق الدوال القديمة', () => {
  const l = E.eosLegacySettle({ hireDate: '2015-01-01', ...W1 }, '2024-12-31', 'resignation');
  assert.equal(l.entitled, 24995.44); assert.equal(l.full, 37493.16);
});

/* ===== ملاحظات مجلس المراجعة المحاسبية على v56.81 ===== */
test('المجلس 1: رصيد الإجازة في التسوية بتاريخ انتهاء الخدمة لا اليوم (قبل 3 أشهر وفي المستقبل)', () => {
  const org = baseOrg({ employees: [emp] }), e = { ...emp, hireDate: '2021-01-01' };
  const at = (D) => { const b = E.leaveBalance(org, {}, e, D); return Math.round(b.balance * 100) / 100; };
  const past = '2026-08-31', fut = '2027-02-28', now = '2026-11-29';
  assert.equal(E.eosLeaveDaysAt(org, {}, e, past), at(past)); assert.equal(E.eosLeaveDaysAt(org, {}, e, fut), at(fut));
  assert.ok(E.eosLeaveDaysAt(org, {}, e, past) < E.eosLeaveDaysAt(org, {}, e, now) && E.eosLeaveDaysAt(org, {}, e, now) < E.eosLeaveDaysAt(org, {}, e, fut), 'يتغير مع التاريخ');
  assert.equal(E.eosLeaveDaysAt(org, {}, e, ''), 0);
});

test('المجلس 2: الإجازات بلا أجر المتصلة تُدمج قبل حد العشرين (15 + 16 متصلة ⇒ 11)، والمنفصلة بيوم عمل لا تُدمج', () => {
  const R = (id, from, to) => ({ id, employeeId: 'e1', type: 'unpaid', status: 'approved', from, to });
  assert.equal(K.eosbUnpaidExcluded({ leaveRequests: [R('b', '2024-03-16', '2024-03-31'), R('a', '2024-03-01', '2024-03-15')] }, 'e1', '2020-01-01', '2025-12-31', 20).days, 11);
  assert.equal(K.eosbUnpaidExcluded({ leaveRequests: [R('a', '2024-03-01', '2024-03-15'), R('b', '2024-03-17', '2024-04-01')] }, 'e1', '2020-01-01', '2025-12-31', 20).days, 0, 'فاصل يوم 16 مارس');
  assert.equal(K.eosbUnpaidExcluded({ leaveRequests: [R('a', '2024-03-01', '2024-03-20'), R('b', '2024-03-10', '2024-04-05')] }, 'e1', '2020-01-01', '2025-12-31', 20).days, 16, 'متداخلتان: 36 يومًا ⇒ 16');
});

test('المجلس 3: إيقاف المحرك المصحَّح ممنوع بعد الترحيل به، مع مبلغ العكس المتوقع', () => {
  const org = baseOrg({ employees: [emp], eosCfg: { prov81: true } });
  const ops0 = { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: 4996.58 }] }] };
  assert.equal(E.eosProvOffBlock(org, ops0).blocked, false, 'بلا ترحيل بالمصحَّح يُسمح');
  const ops = { ledgerEntries: [{ id: 'a', kind: 'eos_accrual', month: '2025-01', date: '2025-01-31', eng: 'v81', lines: [{ empId: 'e1', branchId: 'b1', amt: 215.75 }] }, ...ops0.ledgerEntries] };
  const B = E.eosProvOffBlock(org, ops);   // المسجّل 5,212.33 والقديم في 31 يناير 2025: 761 ÷ 365.25 × 2,500 = 5,208.76 ⇒ العكس −3.57
  assert.deepEqual([B.blocked, B.n, B.asOf, B.reversal], [true, 1, '2025-01-31', Math.round((Math.round(761 / 365.25 * 2500 * 100) / 100 - 5212.33) * 100) / 100]);
});

test('المجلس 5: تسوية إعادة الاحتساب على الأرباح المبقاة 3201 باختيار صريح، والافتراضي 5203', () => {
  const org = baseOrg({ employees: [emp], eosCfg: { prov81: true } });
  const base = [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: 4996.58 }], noPost: true }];
  const tu = (x) => ({ id: 'tu', kind: 'eos_accrual', month: '2025-02~trueup', date: '2025-02-03', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: 3.42 }], total: 3.42, trueUp: true, ...x });
  const t1 = tb(E.buildAccounting(org, { ledgerEntries: [tu({ dc: '3201', dcWhy: 'خطأ جوهري' }), ...base] }));
  near(t1['3201'], 3.42); assert.equal(t1['5203'] || 0, 0); near(t1['2203'], -3.42);
  const t2 = tb(E.buildAccounting(org, { ledgerEntries: [tu({}), ...base] })); near(t2['5203'], 3.42); assert.equal(t2['3201'] || 0, 0);
});

test('المجلس 6: عرض المدة بقاعدة نهاية الشهر — 31 يناير ← 2 مارس = شهر ويومان، و1 فبراير ← 28 فبراير = شهر', () => {
  assert.equal(K.eosbYmdTxt(K.eosbService('2025-01-31', '2025-03-02', 0, 'calendar')), '0 سنة و1 شهر و2 يوم');
  assert.equal(K.eosbYmdTxt(K.eosbService('2025-02-01', '2025-02-28', 0, 'calendar')), '0 سنة و1 شهر');
  assert.equal(K.eosbYmdTxt(K.eosbService('2024-02-29', '2025-02-28', 0, 'calendar')), '1 سنة');
  assert.equal(K.eosbYmdTxt(K.eosbService('2021-01-01', '2025-12-31', 0, 'calendar')), '5 سنة');
});

test('المجلس 7: بدل الإجازة في المخالصة من مخصص الإجازات 2204 والفرق 5204، ورصيد مخصص الإجازة للموظف يُصفَّر', () => {
  const org = baseOrg({ employees: [emp] });
  const led = (lvUse, lv) => [{ id: 'lo', kind: 'lv_open', month: '2025-01', date: '2025-01-01', lines: [{ empId: 'e1', branchId: 'b1', amt: 3000 }] },
    { id: 'eo', kind: 'eos_open', month: '2025-01', date: '2025-01-01', lines: [{ empId: 'e1', branchId: 'b1', amt: 5000 }] },
    { id: 'p', kind: 'eos_pay', empId: 'e1', name: 'موظف', branchId: 'b1', date: '2025-02-10', entitled: 5000, leavePay: lv, lvProv: true, lvUse, fund: '1201' }];
  let A = E.buildAccounting(org, { ledgerEntries: led(3000, 3500) }); let t = tb(A);
  assert.equal(A.balanced, true); near(t['2204'] || 0, 0, 'مخصص الإجازات صفر'); near(t['5204'], 500, 'الفرق مصروف إجازات'); assert.equal(t['5201'] || 0, 0); near(t['1201'], -8500);
  A = E.buildAccounting(org, { ledgerEntries: led(3000, 2400) }); t = tb(A);
  assert.equal(A.balanced, true); near(t['2204'] || 0, 0); near(t['5204'], -600, 'الفائض يُرد'); near(t['1201'], -7400);
  assert.equal(E.lvState({ ledgerEntries: led(3000, 3500) }).bal.e1, 0, 'لا يُرد مرة أخرى في ترحيل لاحق');
  // القيد القديم بلا lvProv كما كان: 5201
  const old = tb(E.buildAccounting(org, { ledgerEntries: [led(0, 3500)[1], { ...led(0, 3500)[2], lvProv: undefined, lvUse: undefined }] })); near(old['5201'], 3500);
});

test('قرار المالك 3: اتفاق الطرفين — المبلغ المتفق عليه مع مرجع المستند يحل محل المحسوب، وبلا مرجع لا يُعتمد، والأقل من النظامي موسوم (م8)', () => {
  const m = (agreed) => calc('2022-03-15', '2025-03-14', 'mutual', W2, { agreed });
  const a = m({ amt: 9000, ref: 'اتفاق رقم 12' }); assert.equal(a.computed, 8250); assert.equal(a.statutory, 9000); assert.deepEqual(a.agreed, { amt: 9000, ref: 'اتفاق رقم 12' });
  const b = m({ amt: 9000, ref: ' ' }); assert.equal(b.statutory, 8250); assert.equal(b.agreed, null); assert.ok(b.flags.some(f => /بلا مرجع/.test(f)));
  const c = m({ amt: 6000, ref: 'اتفاق 13' }); assert.equal(c.statutory, 6000); assert.ok(c.flags.some(f => /م8/.test(f)));
  assert.equal(calc('2022-03-15', '2025-03-14', 'termination', W2, { agreed: { amt: 1, ref: 'x' } }).statutory, 8250, 'المبلغ المتفق عليه لاتفاق الطرفين وحده');
  const z = m({ amt: 0, ref: 'تنازل 14' }); assert.equal(z.statutory, 0); assert.ok(z.flags.some(f => /م8/.test(f)));
});

/* ===== إعادة تحقق المجلس على 7efee7b ===== */
test('المجلس (أ): ترحيل مخصص إجازات شهر سابق بعد صرف المخالصة من المخصص لا ينشئ سطرًا وهميًا — 2204 صفر و5204 الفرق فقط', () => {
  const e = { ...emp, hireDate: '2020-01-01' }, org = baseOrg({ employees: [e] });
  const base = [{ id: 'lo', kind: 'lv_open', month: '2026-09', date: '2026-09-01', lines: [{ empId: 'e1', branchId: 'b1', amt: 3000 }] },
    { id: 'eo', kind: 'eos_open', month: '2026-09', date: '2026-09-01', lines: [{ empId: 'e1', branchId: 'b1', amt: 30000 }] },
    { id: 'p', kind: 'eos_pay', empId: 'e1', name: 'موظف', branchId: 'b1', date: '2026-11-05', endDate: '2026-10-31', entitled: 30000, leavePay: 3200, lvProv: true, lvUse: 3000, fund: '1201' }];
  assert.ok(E.leaveBalance(org, { ledgerEntries: base }, e, '2026-10-31').balance > 0, 'للموظف رصيد إجازة في 31 أكتوبر');
  assert.equal(E.lvRequired(org, { ledgerEntries: base }, e, '2026-10-31'), 0, 'لا مخصص مطلوب ولو قبل تاريخ الصرف');
  assert.deepEqual(E.lvAccrualLines(org, { ledgerEntries: base }, '2026-10-31').filter(l => l.empId === 'e1'), [], 'ترحيل أكتوبر بعد الصرف بلا سطر للموظف');
  const t = tb(E.buildAccounting(org, { ledgerEntries: [{ id: 'la', kind: 'lv_accrual', month: '2026-10', date: '2026-10-31', lines: E.lvAccrualLines(org, { ledgerEntries: base }, '2026-10-31') }, ...base] }));
  near(t['2204'] || 0, 0, '2204'); near(t['5204'], 200, '5204 = 3,200 − 3,000'); near(t['1201'], -33200);
  // القيد القديم بلا lvProv: كما كان (المطلوب قبل تاريخ الصرف يبقى)
  const old = base.map(x => x.kind === 'eos_pay' ? { ...x, lvProv: undefined, lvUse: undefined } : x);
  assert.ok(E.lvRequired(org, { ledgerEntries: old }, e, '2026-10-31') > 0);
});

test('المجلس (ب): الافتتاحي والاستكمال بالمحرك المصحَّح يُعدّان في منع الإيقاف', () => {
  const org = baseOrg({ employees: [emp], eosCfg: { prov81: true } });
  assert.equal(E.eosProvOffBlock(org, { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', eng: 'v81', lines: [{ empId: 'e1', branchId: 'b1', amt: 5000 }] }] }).n, 1);
  assert.equal(E.eosProvOffBlock(org, { ledgerEntries: [{ id: 'o', kind: 'eos_open', month: '2025-01', date: '2025-01-01', asOf: '2024-12-31', lines: [{ empId: 'e1', branchId: 'b1', amt: 4996.58 }] }] }).blocked, false);
});

test('المجلس (د): مبلغ اتفاق أقل من النظامي يحتاج اعتمادًا ثانيًا من المالية أو الإدارة العليا أو مسؤول النظام غير المُدخِل، بلا أثر محاسبي', () => {
  const c = calc('2022-03-15', '2025-03-14', 'mutual', W2, { agreed: { amt: 6000, ref: 'اتفاق 13' } });
  assert.equal(E.eosAgreeNeeds(c), true); assert.equal(E.eosAgreeNeeds(calc('2022-03-15', '2025-03-14', 'mutual', W2, { agreed: { amt: 9000, ref: 'x' } })), true, 'الأعلى يحتاج أيضًا (قرار المالك)');
  const req = { id: 'r1', kind: 'eos_agree', empId: 'e1', endDate: '2025-03-14', amt: 6000, ref: 'اتفاق 13', computed: 8250, by: 'u1', byName: 'أ', at: '2026-11-29T10:00:00' };
  assert.deepEqual([E.eosAgreeState({}, 'e1', c).req, E.eosAgreeState({}, 'e1', c).ok], [null, false]);
  assert.equal(E.eosAgreeState({ ledgerEntries: [req] }, 'e1', c).ok, false, 'طلب بلا اعتماد');
  assert.equal(E.eosAgreeState({ ledgerEntries: [req, { id: 'a0', kind: 'eos_agree_ok', reqId: 'r1', by: 'u1' }] }, 'e1', c, { users: [{ id: 'u1', role: 'finance_department' }] }).ok, false, 'المُدخِل لا يعتمد');
  // المراجعة الأمنية: الدور الحالي للمعتمد من مستخدمي المنشأة لا المكتوب في السجل
  const U = (role, x = {}) => ({ users: [{ id: 'u1', role: 'accountant' }, { id: 'u2', role, ...x }] });
  const okRec = { ledgerEntries: [req, { id: 'a1', kind: 'eos_agree_ok', reqId: 'r1', by: 'u2', role: 'finance_department' }] };
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U('finance_department')).ok, true, 'المالية');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U('general_management')).ok, true);
  assert.equal(E.eosAgreeState(okRec, 'e1', c).ok, false, 'بلا مستخدمي المنشأة لا اعتماد');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U(undefined)).ok, false, 'بلا دور');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U('cost_controller')).ok, false, 'دور غير مخوّل رغم المكتوب في السجل');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U('finance_department', { isActive: false })).ok, false, 'مستخدم موقوف');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, { users: [{ id: 'u1', role: 'accountant' }] }).ok, false, 'مستخدم محذوف');
  assert.equal(E.eosAgreeState(okRec, 'e1', c, U('accountant')).ok, false, 'تغيّر دوره بعد الاعتماد ⇒ لا اعتماد');
  const self = { ledgerEntries: [req, { id: 'a2', kind: 'eos_agree_ok', reqId: 'r1', by: 'u1' }] };
  assert.equal(E.eosAgreeState(self, 'e1', c, { users: [{ id: 'u1', role: 'system_admin' }] }).ok, false, 'الطالب لا يعتمد ولو صار مخوّلًا');
  const c2 = calc('2022-03-15', '2025-03-14', 'mutual', W2, { agreed: { amt: 5000, ref: 'اتفاق 13' } });
  assert.equal(E.eosAgreeState(okRec, 'e1', c2, U('finance_department')).ok, false, 'تغيير المبلغ يُسقط الاعتماد');
  assert.equal(E.eosAgreeCanApprove({ id: 'u2', role: 'finance_department' }, req), true);
  assert.equal(E.eosAgreeCanApprove({ id: 'u1', role: 'system_admin' }, req), false, 'غير من أدخله');
  assert.equal(E.eosAgreeCanApprove({ id: 'u3', role: 'accountant' }, req), false, 'دور غير مخوّل');
  const org = baseOrg({ employees: [emp] }); const A = E.buildAccounting(org, { ledgerEntries: [req, { id: 'a1', kind: 'eos_agree_ok', reqId: 'r1', by: 'u2' }] });
  assert.equal(A.balanced, true); assert.equal((A.entries || []).length, 0, 'بلا قيد');
});
