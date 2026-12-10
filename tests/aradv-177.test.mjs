// v56.177 — العملاء الدفعة أ (AR-01): الرصيد الدائن للعميل التزامٌ «دفعات مقدمة من العملاء» في المركز المالي (عرض فقط)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [], company: {}, partners: [{ id: 'c1', name: 'عميل مقدَّم', type: 'customer' }] };
const ops = { cashVouchers: [{ id: 'r1', kind: 'rv', no: 'RV-1', date: '2026-03-05', amount: 500, fund: '1201', party: { t: 'cust', key: 'cust:c1', name: 'عميل مقدَّم' }, status: 'posted' }] };

test('الرصيد الدائن للعميل من دفتر الشركاء', () => {
  const R = E.arAdvAt(org, ops, '2026-12-31'); assert.equal(R.adv, 500); assert.deepEqual(R.list.map(x => x.name), ['عميل مقدَّم']);
  assert.equal(E.arAdvAt(org, ops, '2026-03-04').adv, 0);
});

test('المركز المالي: التزام بالمبلغ والذمم المدينة ترتفع به، والتوازن قائم', () => {
  const A = E.buildAccounting(org, ops); const bal = {}; A.entries.forEach(e => e.lines.forEach(l => { bal[l.code] = (bal[l.code] || 0) + l.debit - l.credit; }));
  const fn = (a) => { const v = bal[a.code] || 0; return a.kind === 'asset' ? v : -v; };
  const Y0 = E.bsLayout(A.accounts, fn, 0), Y1 = E.bsLayout(A.accounts, fn, 0, 0, 500);
  assert.equal(Math.round((Y1.assets - Y0.assets) * 100) / 100, 500); assert.equal(Math.round((Y1.liab - Y0.liab) * 100) / 100, 500);
  assert.equal(Y1.cl.find(l => l.code === '1380A').amt, 500); assert.equal(Y1.ca.find(l => l.code === '1380').amt, 0, 'الذمم المدينة = الأرصدة المدينة وحدها');
  assert.deepEqual(E.bsLayout(A.accounts, fn, 0, 0, 0), Y0);
});
