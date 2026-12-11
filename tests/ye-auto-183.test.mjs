/**
 * v56.183 (YE-AUTO) — الإقفال السنوي التلقائي (org.yearEnd.auto، معطّل افتراضيًا).
 * الأرقام محسوبة يدويًا: إيراد 2025 = 1000 ومصروف 300 → ربح 700؛ إيراد 2026 = 500 ومصروف 650 → خسارة 150؛
 * إيراد 2027 = 200.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const tb = (A, f) => { const t = {}; A.entries.filter(e => !f || f(e)).forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);
const baseOrg = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], taxCfg: { enabled: false }, ...x });
const je = (id, date, dr, cr, amt) => ({ id, date, title: id, lines: [{ code: dr, debit: amt, credit: 0 }, { code: cr, debit: 0, credit: amt }] });
const ops25_26 = { journalManual: [
  je('r25', '2025-06-01', '1201', '4101', 1000), je('e25', '2025-07-01', '5901', '1201', 300),
  je('r26', '2026-06-01', '1201', '4101', 500), je('e26', '2026-07-01', '5901', '1201', 650)] };
const ops27 = { journalManual: [...ops25_26.journalManual, je('r27', '2027-01-05', '1201', '4101', 200)] };
const closings = (A) => A.entries.filter(e => e.closing).map(e => e.date).sort();

test('YE-AUTO: معطّل افتراضيًا — السلوك القديم حرفيًا (قيد واحد لتاريخ الإقفال المحفوظ)', () => {
  const A = E.buildAccounting(baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31' } }), ops27);
  assert.deepEqual(closings(A), ['2025-12-31']);
  assert.equal(A.balanced, true);
});

test('YE-AUTO: سنة 2026 تُقفل تلقائيًا متى بدأت 2027 (قيد بعد نهايتها)، و2027 الجارية لا تُقفل', () => {
  const org = baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31', auto: true } });
  const A = E.buildAccounting(org, ops27);
  assert.equal(A.balanced, true);
  assert.deepEqual(closings(A), ['2025-12-31', '2026-12-31']);
  const y26 = A.entries.find(e => e.id === 'yearend-2026-12-31');
  assert.ok(y26, 'قيد إقفال 2026 بالمعرّف المتسلسل نفسه للإقفال اليدوي'); assert.match(y26.title, /خسارة مُدوّرة 150/);
  near(-(tb(A, e => e.date <= '2026-12-31')['3201'] || 0), 550, 'الأرباح المبقاة نهاية 2026 = 700 − 150');
  for (const cd of ['2025-12-31', '2026-12-31']) Object.entries(tb(A, e => e.date <= cd)).filter(([c]) => /^[45]/.test(c)).forEach(([c, v]) => near(v, 0, c + ' مُصفّر حتى ' + cd));
  near(-(tb(A)['4101'] || 0), 200, 'إيراد 2027 لا يُمس');
});

test('YE-AUTO: لا إقفال لسنة لم تبدأ التي بعدها ولم تُقفل فتراتها', () => {
  const A = E.buildAccounting(baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31', auto: true } }), ops25_26);
  assert.deepEqual(closings(A), ['2025-12-31']);
});

test('YE-AUTO: قفل الفترات حتى شهر نهاية السنة يُقفلها ولو لم تبدأ السنة التالية', () => {
  const A = E.buildAccounting(baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31', auto: true }, periodLocks: { lockedThrough: '2026-12' } }), ops25_26);
  assert.deepEqual(closings(A), ['2025-12-31', '2026-12-31']);
});

test('YE-AUTO: القيد يتعدل تلقائيًا مع قيد تسوية بتاريخ 31-12 ما دام الشهر مفتوحًا', () => {
  const org = baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31', auto: true } });
  const adj = { journalManual: [...ops27.journalManual, je('acc26', '2026-12-31', '5901', '2101', 50)] };
  const A = E.buildAccounting(org, adj);
  near(-(tb(A, e => e.date <= '2026-12-31')['3201'] || 0), 500, '550 − مصروف مستحق 50');
  assert.match(A.entries.find(e => e.id === 'yearend-2026-12-31').title, /خسارة مُدوّرة 200/);
});

test('YE-AUTO: حارس الإقفال — ديسمبر 2026 مقفل، وإضافة قيد في 2027 لا تغيّر بصمة الأشهر المقفلة', () => {
  const org = baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31', auto: true }, periodLocks: { lockedThrough: '2026-12' } });
  assert.equal(E.lockedLedgerChanged(org, ops25_26, org, ops27), false);
});

test('YE-AUTO: تفعيل التلقائي على سنة مقفلة بلا قيد إقفال يُرفض بحارس الإقفال (لا تغيير صامت لفترة مقفلة)', () => {
  const o1 = baseOrg({ yearEnd: { enabled: true, closeDate: '2025-12-31' }, periodLocks: { lockedThrough: '2026-12' } });
  const o2 = { ...o1, yearEnd: E.yearEndNext(o1.yearEnd, true, '2025-12-31', true) };
  assert.equal(o2.yearEnd.auto, true);
  assert.equal(E.lockedLedgerChanged(o1, ops27, o2, ops27), true);
});

test('YE-AUTO: yearEndNext يحفظ المفتاح فقط عند طلبه، وyearEndAutoDates يعالج سنة مالية غير ميلادية و29 فبراير', () => {
  assert.equal('auto' in E.yearEndNext({}, true, '2025-12-31'), false, 'التوافق الرجعي: لا حقل جديد دون طلب');
  assert.deepEqual(E.yearEndAutoDates({ enabled: true, auto: true, closeDate: '2025-06-30' }, ['2026-07-01', '2027-01-01'], ''), ['2025-06-30', '2026-06-30']);
  assert.deepEqual(E.yearEndAutoDates({ enabled: true, auto: true, closeDate: '2024-02-29' }, ['2025-03-01'], ''), ['2024-02-29', '2025-02-28']);
  assert.deepEqual(E.yearEndAutoDates({ enabled: true, closeDate: '2025-12-31' }, ['2027-01-01'], ''), ['2025-12-31'], 'دون auto لا إضافة');
  assert.deepEqual(E.yearEndAutoDates({ enabled: true, auto: true, closeDate: '2025-12-31' }, ['2028-02-01'], ''), ['2025-12-31', '2026-12-31', '2027-12-31'], 'سنوات متتالية');
});
