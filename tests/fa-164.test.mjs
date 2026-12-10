// v56.164 — الأصول الثابتة الدفعة ب: الفئات في السجل (FA-02) وإيضاح الحركة بالفئة مع مطابقة الدفتر (FA-03)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const assets = [
  { id: 'k1', name: 'فرن', cat: 'kit', cost: 60000, buyDate: '2025-01-10', lifeYears: 5, fund: '1201' },
  { id: 'k2', name: 'ثلاجة', cat: 'kit', cost: 12000, buyDate: '2026-03-05', lifeYears: 5, fund: '1201' },
  { id: 'v1', name: 'سيارة', cat: 'veh', cost: 48000, buyDate: '2025-06-01', lifeYears: 4, fund: '1201', disposedDate: '2026-04-20', salePrice: 30000, saleFund: '1201' },
  { id: 'u1', name: 'شاشة', cost: 3600, buyDate: '2025-02-01', lifeYears: 3, fund: '1201' },
  { id: 'n1', name: 'أصل بلا قيد', cat: 'fur', cost: 9000, buyDate: '2025-02-01', lifeYears: 3, fund: 'none' },
];
const org = { branches: [], company: {}, assets, faCat: { on: true, life: { kit: 7 } } };
const ops = { impairDocs: [{ id: 'i1', status: 'approved', assetId: 'k1', kind: 'imp', amount: 4000, date: '2026-06-15', lossAcc: '5802', accAcc: '1792', reason: 'تلف' }] };

test('الفئات: الخمس الافتراضية والعمر يضبطه المسؤول', () => {
  const C = E.faCats(org);
  assert.deepEqual(C.map(c => c.id), ['kit', 'fur', 'veh', 'lhi', 'it']);
  assert.equal(C.find(c => c.id === 'kit').life, 7); assert.equal(C.find(c => c.id === 'veh').life, 0, 'لا عمر مفترض');
  assert.equal(E.faCatOf(org, assets[3]), null);
  assert.equal(E.faCats({ faCat: { extra: [{ id: 'x1', ar: 'لوحات' }] } }).length, 6);
});

test('إيضاح الحركة 2026: كل فئة، وغير المصنّف سطر منفصل، والإجمالي يطابق الدفتر', () => {
  const A = E.buildAccounting(org, ops);
  const R = E.faRoll(org, ops, A.entries, '2026-01-01', '2026-11-30');
  const kit = R.rows.find(r => r.id === 'kit'), veh = R.rows.find(r => r.id === 'veh'), unc = R.rows.find(r => r.id === '_unc');
  assert.equal(kit.cO, 60000); assert.equal(kit.add, 12000); assert.equal(kit.cC, 72000); assert.equal(kit.imp, 4000);
  assert.equal(kit.aO, 11000);   // فبراير–ديسمبر 2025: 11 × 1000
  assert.equal(veh.dsp, 48000); assert.equal(veh.cC, 0); assert.equal(veh.aC, 0, 'المجمّع يخرج مع الأصل');
  assert.equal(unc.n, 1); assert.equal(R.unc, 1);
  assert.equal(R.rows.some(r => r.id === 'fur'), false, 'الأصل بلا قيد شراء خارج الإيضاح لأنه خارج الدفتر');
  assert.equal(R.tot.cC, R.gl.cost); assert.equal(R.tot.aC, R.gl.acc); assert.ok(R.gl.okCost && R.gl.okAcc);
  for (const r of R.rows) assert.equal(Math.round((r.cO + r.add - r.dsp - r.cC) * 100), 0);
});

test('قيد يدوي على 1701 خارج السجل يظهر فرقًا في المطابقة', () => {
  const A = E.buildAccounting(org, ops);
  const R = E.faRoll(org, ops, [...A.entries, { id: 'm', date: '2026-05-01', lines: [{ code: '1701', debit: 500, credit: 0 }, { code: '1201', debit: 0, credit: 500 }] }], '2026-01-01', '2026-11-30');
  assert.equal(R.gl.okCost, false);
});

test('تنبيه تحسينات المستأجَر إن تجاوز الإهلاك نهاية الإيجار (17.21)', () => {
  const a = { id: 'l1', name: 'ديكور', cat: 'lhi', cost: 30000, buyDate: '2026-01-05', lifeYears: 5, fund: '1201', leaseEnd: '2028-12-31' };
  assert.match(E.faLeaseWarn(org, a), /بعد نهاية الإيجار 2028-12/);
  assert.equal(E.faLeaseWarn(org, { ...a, lifeYears: 2 }), '');
  assert.equal(E.faLeaseWarn(org, { ...a, cat: 'kit' }), '');
});
