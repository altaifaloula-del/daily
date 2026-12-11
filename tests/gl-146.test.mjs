/** v56.146 — GL-01 فلتر الفرع الموحّد، وGL-02 أول السنة المالية لحسابات الدخل. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const L = (code, debit, credit, x) => ({ code, debit, credit, ...x }), J = (id, date, lines, x) => ({ id, date, title: id, status: 'posted', lines, ...x });
const ORG = { branches: [{ id: 'b1', name: 'ف1' }, { id: 'b2', name: 'ف2' }], company: {} };
test('GL-01: مصروف بسطر فرع 1 في قيد مركزي يظهر في أستاذ الفرع وحركته معًا، ويُبيَّن فرق التوزيع', () => {
  const A = E.buildAccounting(ORG, { journalManual: [J('a', '2026-03-05', [L('5199', 100, 0, { branchId: 'b1' }), L('5199', 50, 0, { branchId: 'b2' }), L('1201', 0, 150)])] });
  const gl = E.glLedger(A, '5199', { bf: 'b1' }).rows.reduce((t, r) => t + r.debit, 0), act = E.acctActivity(A, { bf: 'b1' });
  assert.equal(gl, 100); assert.equal(act.rows.find(r => r.code === '5199').debit, 100); assert.equal(act.ccGap, 100);
  const c = E.acctActivity(A, { bf: 'central' }); assert.equal(c.rows.find(r => r.code === '1201').credit, 150); assert.ok(!c.rows.find(r => r.code === '5199')); assert.equal(c.ccGap, -150);
  assert.equal(E.acctActivity(A, {}).balanced, true); assert.equal(E.acctActivity(A, {}).ccGap, 0);
});
test('GL-01: بلا مراكز على السطور النتيجة كما كانت (فرع القيد)', () => {
  const A = E.buildAccounting(ORG, { journalManual: [J('a', '2026-03-05', [L('5199', 70, 0), L('1201', 0, 70)], { branchId: 'b1' })] });
  const x = E.acctActivity(A, { bf: 'b1' }); assert.deepEqual([x.rows.length, x.balanced, x.ccGap], [2, true, 0]);
});
test('GL-02: سنة غير مقفلة — حسابات الدخل تبدأ من صفر، والنتيجة في سطر «غير مقفلة»، والميزان يبقى متوازنًا', () => {
  const ops = { journalManual: [J('s', '2025-06-01', [L('1201', 1000, 0), L('4101', 0, 1000)]), J('x', '2025-07-01', [L('5199', 300, 0), L('1201', 0, 300)]), J('n', '2026-02-01', [L('1201', 40, 0), L('4101', 0, 40)])] };
  const A = E.buildAccounting(ORG, ops), T = E.acctActivity(A, { from: '2026-01-01', to: '2026-12-31', plFrom: E.fyStartOfOrg({}, '2026-01-01') });
  const r = (c) => T.rows.find(x => x.code === c); assert.equal(r('4101').open, 0); assert.equal(r('4101').close, 40); assert.ok(!r('5199')); assert.equal(T.rows.find(x => x.upl).open, 700);
  const assets = T.rows.filter(x => x.kind === 'asset').reduce((t, x) => t + x.close, 0), credits = T.rows.filter(x => x.kind !== 'asset' && x.kind !== 'exp').reduce((t, x) => t + x.close, 0);
  assert.equal(assets, credits, 'الأصول = الدائنة'); assert.equal(E.glLedger(A, '4101', { from: '2026-01-01', plFrom: '2026-01-01' }).open, 0);
  const old = E.acctActivity(A, { from: '2026-01-01', to: '2026-12-31' }); assert.equal(old.rows.find(x => x.code === '4101').open, 1000, 'بلا plFrom السلوك السابق');
});
test('GL-02: مع الإقفال السنوي لا سطر غير مقفل، ونهاية سنة مالية غير ديسمبر', () => {
  const ops = { journalManual: [J('s', '2025-06-01', [L('1201', 1000, 0), L('4101', 0, 1000)])] }, org = { ...ORG, yearEnd: { enabled: true, closeDate: '2025-12-31' } };
  const T = E.acctActivity(E.buildAccounting(org, ops), { from: '2026-01-01', to: '2026-03-31', plFrom: E.fyStartOfOrg(org, '2026-01-01') }); assert.ok(!T.rows.some(x => x.upl)); assert.equal(T.rows.find(x => x.code === '3201').open, 1000);
  assert.equal(E.fyStartOfOrg({ yearEnd: { closeDate: '2025-06-30' } }, '2026-03-01'), '2025-07-01'); assert.equal(E.fyStartOfOrg({ yearEnd: { closeDate: '2025-06-30' } }, '2026-07-01'), '2026-07-01');
  assert.equal(E.fyStartOfOrg({}, '2026-12-31'), '2026-01-01'); assert.equal(E.fyStartOfOrg({}, '2026-01-01'), '2026-01-01'); assert.equal(E.fyStartOfOrg({ yearEnd: { closeDate: '2024-02-28' } }, '2024-02-29'), '2024-02-29');
});
