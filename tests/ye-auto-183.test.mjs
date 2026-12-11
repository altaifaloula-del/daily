/**
 * v56.183 (YE-AUTO) — الإقفال السنوي التلقائي (org.yearEnd.auto، معطّل افتراضيًا) واعتماده.
 * الأرقام محسوبة يدويًا: إيراد 2023 = 1000 ومصروف 300 → ربح 700؛ إيراد 2024 = 500 ومصروف 650 → خسارة 150؛
 * إيراد 2025 = 200. السنوات ماضية فلا يعتمد الاختبار على تاريخ تشغيله.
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
const ops23_24 = { journalManual: [
  je('r23', '2023-06-01', '1201', '4101', 1000), je('e23', '2023-07-01', '5901', '1201', 300),
  je('r24', '2024-06-01', '1201', '4101', 500), je('e24', '2024-07-01', '5901', '1201', 650)] };
const ops25 = { journalManual: [...ops23_24.journalManual, je('r25', '2025-01-05', '1201', '4101', 200)] };
const closings = (A) => A.entries.filter(e => e.closing).map(e => e.date).sort();
const autoOrg = (x = {}) => baseOrg({ yearEnd: { enabled: true, closeDate: '2023-12-31', auto: true }, ...x });

test('YE-AUTO: معطّل افتراضيًا — السلوك القديم حرفيًا', () => {
  const org = baseOrg({ yearEnd: { enabled: true, closeDate: '2023-12-31' } }), A = E.buildAccounting(org, ops25);
  assert.deepEqual(closings(A), ['2023-12-31']);
  assert.deepEqual(E.yearEndPending(org, A), []); assert.deepEqual(E.yearEndDue(org), []);
  assert.equal(E.yeLockBlock(org, '2024-12'), '');
});

test('YE-AUTO: 2024 تُقفل تلقائيًا (مؤقتًا) متى بدأت 2025، و2025 الجارية لا تُقفل', () => {
  const org = autoOrg(), A = E.buildAccounting(org, ops25);
  assert.equal(A.balanced, true);
  assert.deepEqual(closings(A), ['2023-12-31', '2024-12-31']);
  assert.match(A.entries.find(e => e.id === 'yearend-2024-12-31').title, /خسارة مُدوّرة 150/);
  near(-(tb(A, e => e.date <= '2024-12-31')['3201'] || 0), 550, 'الأرباح المبقاة نهاية 2024 = 700 − 150');
  for (const cd of ['2023-12-31', '2024-12-31']) Object.entries(tb(A, e => e.date <= cd)).filter(([c]) => /^[45]/.test(c)).forEach(([c, v]) => near(v, 0, c + ' مُصفّر حتى ' + cd));
  assert.deepEqual(E.yearEndPending(org, A), ['2024-12-31'], 'بانتظار الاعتماد');
});

test('YE-AUTO: لا إقفال لسنة لم تبدأ التي بعدها', () => {
  assert.deepEqual(closings(E.buildAccounting(autoOrg(), ops23_24)), ['2023-12-31']);
});

test('YE-AUTO: القيد المؤقت يتعدل تلقائيًا مع تسوية بتاريخ 31-12', () => {
  const A = E.buildAccounting(autoOrg(), { journalManual: [...ops25.journalManual, je('acc24', '2024-12-31', '5901', '2101', 50)] });
  near(-(tb(A, e => e.date <= '2024-12-31')['3201'] || 0), 500, '550 − مصروف مستحق 50');
});

test('YE-AUTO: لا يُقفل شهر نهاية سنة منتهية قبل اعتمادها، وبعد الاعتماد يُسمح، والمؤقت لا يُرحَّل للدفتر المخزّن', () => {
  const org = autoOrg(), A = E.buildAccounting(org, ops25);
  assert.deepEqual(E.yearEndDue(org, '2025-03-01'), ['2024-12-31']);
  assert.match(E.yeLockBlock(org, '2024-12', '2025-03-01'), /اعتمد إقفال السنة المنتهية في 2024-12-31/);
  assert.equal(E.yeLockBlock(org, '2024-11', '2025-03-01'), '', 'الأشهر قبل نهاية السنة تُقفل عاديًا');
  assert.equal(A.entries.find(e => e.id === 'yearend-2024-12-31').yeTemp, true);
  assert.equal(E.flScope({}, A, 9).some(e => e.id === 'yearend-2024-12-31'), false, 'المؤقت خارج الدفتر المخزّن');
  const ok = { ...org, yearEnd: E.yearEndNext(org.yearEnd, true, '2024-12-31', true, E.yearEndDue(org, '2025-03-01')) };
  assert.deepEqual(ok.yearEnd, { enabled: true, closeDate: '2024-12-31', history: ['2023-12-31'], auto: true });
  const A2 = E.buildAccounting(ok, ops25);
  assert.deepEqual(E.yearEndPending(ok, A2), []);
  assert.equal(E.yeLockBlock(ok, '2024-12', '2025-03-01'), '');
  assert.equal(A2.entries.find(e => e.id === 'yearend-2024-12-31').yeTemp, undefined, 'بعد الاعتماد دائم');
  assert.deepEqual(closings(A2), closings(A), 'الاعتماد لا يغيّر أرقام القيود');
});

test('YE-AUTO (ج-1): ديسمبر قُفل قبل أول قيد في السنة التالية — لا قيد مؤقت داخل الشهر المقفل ولا رفض لقيود السنة الجديدة', () => {
  const org = autoOrg({ periodLocks: { lockedThrough: '2024-12' } });
  assert.deepEqual(closings(E.buildAccounting(org, ops25)), ['2023-12-31'], 'لا قيد مؤقت في شهر مقفل');
  assert.equal(E.lockedLedgerChanged(org, ops23_24, org, ops25), false, 'قيد يناير يُقبل');
  const legacy = baseOrg({ yearEnd: { enabled: true, closeDate: '2023-12-31' }, periodLocks: { lockedThrough: '2024-12' } });
  assert.equal(E.lockedLedgerChanged(legacy, ops25, org, ops25), false, 'تفعيل التلقائي على سنة مقفلة لا يغيّر شيئًا');
});

test('YE-AUTO (م-1): لا يُقفل شهر نهاية سنة لم تنتهِ بعد، والأشهر قبله تُقفل', () => {
  const org = baseOrg({ yearEnd: { enabled: true, closeDate: '2024-12-31', history: ['2023-12-31'], auto: true } });
  assert.match(E.yeLockBlock(org, '2025-12', '2025-12-20'), /تنتهي في 2025-12-31/);
  assert.equal(E.yeLockBlock(org, '2025-11', '2025-12-20'), '');
  assert.match(E.yeLockBlock(org, '2025-12', '2026-01-05'), /اعتمد إقفال السنة المنتهية في 2025-12-31/, 'بعد انتهائها: الاعتماد أولًا');
});

test('YE-AUTO (ج-2): مرور الزمن لا يُظهر قيدًا مؤقتًا داخل شهر مقفل', () => {
  const ye = { enabled: true, auto: true, closeDate: '2023-12-31' };
  assert.deepEqual(E.yearEndAutoDates(ye, ['2025-01-20'], '2025-02-01', '2024-12'), ['2023-12-31']);
  assert.deepEqual(E.yearEndAutoDates(ye, ['2025-01-20'], '2025-02-01', '2024-11'), ['2023-12-31', '2024-12-31']);
});

test('YE-AUTO (ع-1): حفظ تاريخ إقفال لاحق يحفظ السنوات المؤقتة في السجل فلا تُدمج سنتان', () => {
  const ops = { journalManual: [...ops25.journalManual, je('r26', '2026-01-02', '1201', '4101', 5)] };
  const org = autoOrg(), A = E.buildAccounting(org, ops);
  assert.deepEqual(E.yearEndPending(org, A), ['2024-12-31', '2025-12-31']);
  const o2 = { ...org, yearEnd: E.yearEndNext(org.yearEnd, true, '2025-12-31', true, E.yearEndPending(org, A)) };
  assert.deepEqual(o2.yearEnd.history, ['2023-12-31', '2024-12-31']);
  const A2 = E.buildAccounting(o2, ops);
  assert.match(A2.entries.find(e => e.id === 'yearend-2025-12-31').title, /ربح مُدوّر 200/, 'لا دمج: 200 لا 50');
  near(tb(A2, e => e.date <= '2024-12-31')['4101'] || 0, 0, '2024 تبقى مُقفلة');
});

test('YE-AUTO: حارس الإقفال — قيد جديد في السنة التالية لا يغيّر الأشهر المقفلة المعتمدة', () => {
  const pinned = baseOrg({ yearEnd: { enabled: true, closeDate: '2024-12-31', history: ['2023-12-31'], auto: true }, periodLocks: { lockedThrough: '2024-12' } });
  assert.equal(E.lockedLedgerChanged(pinned, ops23_24, pinned, ops25), false);
});

test('YE-AUTO (ع-3): التواريخ المستقبلية والتالفة لا تُقفل سنة، والحلقة لا تتجاوز سنة اليوم', () => {
  const ye = { enabled: true, auto: true, closeDate: '2023-12-31' };
  assert.deepEqual(E.yearEndAutoDates(ye, ['2025-01-05'], '2024-12-11'), ['2023-12-31'], 'قيد مستقبلي');
  assert.deepEqual(E.yearEndAutoDates(ye, ['٢٠٢٥-٠١-٠١', 'abc', '2207-01-01', '05/01/2025'], '2026-12-11'), ['2023-12-31'], 'تواريخ تالفة');
  assert.deepEqual(E.yearEndAutoDates(ye, ['2026-02-01'], '2026-12-11'), ['2023-12-31', '2024-12-31', '2025-12-31'], 'سنوات متتالية حتى سنة اليوم');
  assert.deepEqual(E.yearEndAutoDates({ ...ye, closeDate: '2023-06-30' }, ['2024-07-01'], '2026-12-11'), ['2023-06-30', '2024-06-30'], 'سنة غير ميلادية');
  assert.deepEqual(E.yearEndAutoDates({ ...ye, closeDate: '2023-02-28' }, ['2024-03-01', '2025-03-02'], '2026-12-11'), ['2023-02-28', '2024-02-29', '2025-02-28'], 'آخر فبراير يتبع الكبيسة');
  assert.deepEqual(E.yearEndDue({ yearEnd: ye }, '2026-12-11'), ['2024-12-31', '2025-12-31'], 'السنوات المنتهية غير المعتمدة');
  assert.deepEqual(E.yearEndAutoDates({ enabled: true, closeDate: '2023-12-31' }, ['2025-01-01'], '2026-12-11'), ['2023-12-31'], 'دون auto لا إضافة');
  assert.equal('auto' in E.yearEndNext({}, true, '2023-12-31'), false, 'التوافق الرجعي');
});
