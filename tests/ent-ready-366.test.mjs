// v56.366 — جاهزية المنشأة (ent-ready.js) — دالة نقية، قراءة فقط، أعداد بلا بيانات شخصية
import test from 'node:test'; import assert from 'node:assert/strict';
import { entReadiness, entReadyOn } from '../ent-ready.js';

const vatNoOk = (v) => /^3\d{13}3$/.test(String(v || '').replace(/\s/g, ''));
const naMissing = (na) => ['bldg', 'street', 'district', 'city', 'zip'].filter(k => !(na || {})[k]);
const sellerProblems = (x) => [!x.name && 'الاسم', !/^3\d{13}3$/.test(x.vat || '') && 'الرقم', !(x.address || {}).city && 'المدينة'].filter(Boolean);
const gosiSysAssumed = (e) => e.nationality === 'saudi' && !!e.gosiSubject && !e.gosiSystem;
const OPTS = { vatNoOk, naMissing, sellerProblems, gosiSysAssumed };
const ids = (r) => r.items.map(x => x.id + ':' + x.st);
const FULL = { company: { name: 'منشأة', taxNumber: '300000000000003', commercialReg: '1010000000', gosiEstNo: '123456789', molEstNo: '1-1234567', iban: 'SA0380000000608010167519', na: { bldg: '1234', street: 'ش', district: 'ح', city: 'م', zip: '12345' } },
  taxCfg: { enabled: true }, cashflowCfg: { vatFreq: 'monthly' }, gosiCfg: { enabled: true }, branches: [{ id: 'b1' }],
  employees: [{ id: 'e1', name: 'سالم', branchId: 'b1', hireDate: '2024-01-01', baseSalary: 5000, nationality: 'saudi', gosiSubject: true, gosiSystem: 'new', iban: 'SA4420000001234567891234', idNumber: '1000000000' }] };

test('مطفأ افتراضيًا: يحتاج منشآت المجموعة ومفتاحه', () => {
  assert.equal(entReadyOn({}), false); assert.equal(entReadyOn({ entReady: { on: true } }), false);
  assert.equal(entReadyOn({ grpCfg: { on: true, list: [{ id: 'x', name: 'x' }] } }), false);
  assert.equal(entReadyOn({ grpCfg: { on: true, list: [{ id: 'x', name: 'x' }] }, entReady: { on: true } }), true);
});

test('منشأة كاملة: لا شيء', () => { const r = entReadiness(FULL, {}, OPTS); assert.deepEqual(ids(r), []); assert.equal(r.bad + r.warn + r.hidden, 0); });

test('منشأة فارغة بلا موظفين: هوية المنشأة فقط', () => {
  assert.deepEqual(ids(entReadiness({}, {}, OPTS)), ['I1:bad', 'I3:warn', 'I4:warn']);
  assert.deepEqual(ids(entReadiness({ taxCfg: { enabled: true } }, {}, OPTS)), ['I1:bad', 'I2:bad', 'I3:warn', 'I4:warn', 'V1:warn']);
});

test('رقم ضريبي غير صالح، والإقرار المقفل يغني عن الدورية', () => {
  const o = { ...FULL, company: { ...FULL.company, taxNumber: '123' }, cashflowCfg: {} };
  assert.deepEqual(ids(entReadiness(o, {}, OPTS)), ['I2:bad', 'V1:warn']);
  assert.deepEqual(ids(entReadiness(o, { journalManual: [{ id: 'v1', vatClose: { from: 'a', to: 'b' } }] }, OPTS)), ['I2:bad']);
  assert.deepEqual(ids(entReadiness(o, { journalManual: [{ id: 'v1', vatClose: { from: 'a', to: 'b' } }, { id: 'u', vatUndo: 'v1' }] }, OPTS)), ['I2:bad', 'V1:warn'], 'إقرار ملغى لا يغني');
  assert.deepEqual(ids(entReadiness(o, { journalManual: [{ id: 'v1', vatClose: { from: 'a', to: 'b' } }, { id: 'u', vatUndo: 'v1', status: 'pending' }] }, OPTS)), ['I2:bad'], 'إلغاء معلّق لم يُرحَّل: الإقرار حي');
});

test('الفاتورة الإلكترونية تُفحص فقط إن بدأ تسجيلها، والرقم المختلف عاجل', () => {
  assert.ok(!ids(entReadiness(FULL, {}, OPTS)).some(x => x.startsWith('Z')));
  const o = { ...FULL, einvCfg: { vat: '311111111111113', address: {} } };
  assert.deepEqual(ids(entReadiness(o, {}, OPTS)), ['Z1:bad', 'Z2:bad']);
  const ok = { ...FULL, einvCfg: { address: { city: 'م' } } };   // يرث الاسم والرقم من بيانات الشركة
  assert.deepEqual(ids(entReadiness(ok, {}, OPTS)), []);
});

test('الموظفون: فرع، تعيين، راتب، جنسية، نظام، تأمينات، آيبان — أعداد فقط', () => {
  const bad = { id: 'e2', name: 'زيد', branchId: 'gone', baseSalary: 0, gosiSubject: true, nationality: 'saudi' };
  const o = { ...FULL, gosiCfg: { enabled: false }, employees: [...FULL.employees, bad, { id: 'e3', status: 'terminated' }] };
  const r = entReadiness(o, {}, { ...OPTS, eosOpen: true });
  assert.deepEqual(ids(r), ['P1:bad', 'P3:bad', 'G3:warn'], 'من بلا فرع صحيح يُعدّ في P1 وحده');
  assert.equal(r.items.find(x => x.id === 'G3').n, 1);
  const r2 = entReadiness({ ...o, employees: [...o.employees, { ...bad, id: 'e4', branchId: 'b1' }] }, {}, { ...OPTS, eosOpen: true });
  assert.deepEqual(ids(r2), ['P1:bad', 'P3:bad', 'W1:bad', 'P2:warn', 'G2:warn', 'G3:warn']);
  const s = JSON.stringify(r); for (const pii of ['زيد', 'سالم', 'SA44', '1000000000', 'e2']) assert.ok(!s.includes(pii), pii);
  assert.equal(entReadiness(o, {}, { ...OPTS, eosOpen: false }).items.find(x => x.id === 'P3').st, 'warn');
});

test('الجنسية غير المحددة عاجلة فقط حين يمنع المفتاح الترحيل، والتنبيه للمشمولين بالتأمينات فقط', () => {
  const o = { ...FULL, employees: [{ ...FULL.employees[0], nationality: '' }] };
  const g = entReadiness(o, {}, OPTS).items.find(x => x.id === 'G1'); assert.equal(g.st, 'warn'); assert.match(g.detail, /بلا سقف/);
  assert.doesNotMatch(entReadiness({ ...o, gosiCfg: { enabled: true, legalBase: true } }, {}, OPTS).items.find(x => x.id === 'G1').detail, /بلا سقف/);
  assert.equal(entReadiness({ ...o, employees: [{ ...o.employees[0], gosiSubject: false }] }, {}, OPTS).items.find(x => x.id === 'G1'), undefined, 'غير مشمول ⇒ لا أثر');
  assert.equal(entReadiness({ ...o, gosiCfg: { enabled: false } }, {}, OPTS).items.find(x => x.id === 'G1'), undefined, 'التأمينات مطفأة ⇒ لا أثر');
  assert.equal(entReadiness({ ...o, payrollCfg: { blockUnknownNat: true } }, {}, OPTS).items.find(x => x.id === 'G1').st, 'bad');
});

test('بلا صلاحية البيانات الحساسة: «غير ظاهر لك» بلا عدد، والفرع والتعيين يبقيان', () => {
  const o = { ...FULL, employees: [{ id: 'e9', name: 'خالد', branchId: '', hireDate: '' }] };
  const r = entReadiness(o, {}, { ...OPTS, can: () => false });
  assert.deepEqual(ids(r), ['P1:bad', 'P3:warn', 'P2:hidden', 'G1:hidden', 'G2:hidden', 'G3:hidden', 'W1:hidden']);
  r.items.filter(x => x.st === 'hidden').forEach(x => assert.equal(x.n, undefined));
  assert.equal(entReadiness(o, {}, { ...OPTS, can: () => { throw new Error('x'); } }).hidden, 5, 'الخطأ = غير ظاهر');
  assert.ok(!JSON.stringify(r).includes('خالد'), 'بلا أسماء');
});

test('لا يغيّر المدخلات', () => { const o = JSON.parse(JSON.stringify(FULL)); entReadiness(o, {}, OPTS); assert.deepEqual(o, FULL); });

test('منشآت فرعية داخل النسخة: رقم ضريبي فارغ لمنشأة لها فروع', () => {
  const o = { ...FULL, coEnt: { on: true }, branches: [{ id: 'b1' }, { id: 'b2', entityId: 'en1' }], entities: [{ id: 'en1', name: 'فرعية', taxNumber: '' }, { id: 'en2', taxNumber: '' }] };
  const x = entReadiness(o, {}, OPTS).items.find(i => i.id === 'I2e'); assert.equal(x.n, 1); assert.equal(x.st, 'bad');
  assert.equal(entReadiness({ ...o, coEnt: { on: false } }, {}, OPTS).items.find(i => i.id === 'I2e'), undefined);
});


test('v56.367 بيانات «مدد» والبنك: رقم التأمينات والوزارة وآيبان المنشأة — متى وُجد موظفون', async () => {
  const { ibanSaOk } = await import('../ent-ready.js');
  assert.equal(ibanSaOk('SA0380000000608010167519'), true); assert.equal(ibanSaOk('sa03 8000 0000 6080 1016 7519'), true);
  assert.equal(ibanSaOk('SA0380000000608010167518'), false, 'رقم التحقق'); assert.equal(ibanSaOk('SA123'), false); assert.equal(ibanSaOk(''), false);
  const full = { ...FULL, company: { ...FULL.company, gosiEstNo: '123456789', molEstNo: '1-1234567', iban: 'SA0380000000608010167519' } };
  assert.deepEqual(ids(entReadiness(full, {}, OPTS)), []);
  assert.deepEqual(ids(entReadiness({ ...full, company: { ...full.company, gosiEstNo: '', molEstNo: '', iban: 'SA00' } }, {}, OPTS)), ['E1:warn', 'E2:warn', 'E3:warn']);
  assert.deepEqual(ids(entReadiness({ ...full, employees: [], company: { ...full.company, gosiEstNo: '' } }, {}, OPTS)), [], 'بلا موظفين لا يلزم');
});
