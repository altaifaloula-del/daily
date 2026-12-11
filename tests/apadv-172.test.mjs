// v56.172 — الموردون الدفعة أ (SP-01): الرصيد المدين للمورد يُعرض أصلًا «دفعات مقدمة للموردين» في المركز المالي (عرض فقط)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [], company: {}, suppliers: [{ id: 's1', name: 'مورد أ' }, { id: 's2', name: 'مورد ب' }] };
const ops = {
  invoices: [{ id: 'i1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'A1', date: '2026-03-01', amount: 1000, paidAmount: 0 },
    { id: 'i2', supplierId: 's2', supplierName: 'مورد ب', invoiceNo: 'B1', date: '2026-03-01', amount: 500, paidAmount: 0 }],
  cashVouchers: [{ id: 'v1', kind: 'pv', no: 'PV-1', date: '2026-03-05', amount: 800, fund: '1201', party: { t: 'sup', key: 'sup:s2', name: 'مورد ب' }, status: 'posted' }]
};

test('الرصيد المدين لكل مورد من دفتر الشركاء', () => {
  const R = E.apAdvAt(org, ops, '2026-12-31');
  assert.equal(R.adv, 300); assert.deepEqual(R.list.map(x => [x.name, x.amt]), [['مورد ب', 300]]);
  assert.equal(E.apAdvAt(org, ops, '2026-03-04').adv, 0, 'قبل السند لا رصيد مدين');
});

test('المركز المالي: الأصول والخصوم يرتفعان بالمبلغ نفسه والتوازن قائم، وبلا المبلغ لا يتغير شيء', () => {
  const A = E.buildAccounting(org, ops); const bal = {}; A.entries.forEach(e => e.lines.forEach(l => { bal[l.code] = (bal[l.code] || 0) + l.debit - l.credit; }));
  const fn = (a) => { const v = bal[a.code] || 0; return a.kind === 'asset' ? v : -v; };
  const prof = A.accounts.filter(a => a.kind === 'rev').reduce((t, a) => t + fn(a), 0) - A.accounts.filter(a => a.kind === 'exp').reduce((t, a) => t + fn(a), 0);
  const Y0 = E.bsLayout(A.accounts, fn, prof), Y1 = E.bsLayout(A.accounts, fn, prof, 300);
  assert.equal(Math.round((Y1.assets - Y0.assets) * 100) / 100, 300); assert.equal(Math.round((Y1.liab - Y0.liab) * 100) / 100, 300);
  assert.equal(Math.round((Y1.assets - Y1.le) * 100) / 100, Math.round((Y0.assets - Y0.le) * 100) / 100);
  assert.equal(Y1.ca.find(l => l.code === '2101A').amt, 300);
  assert.equal(Y1.cl.find(l => l.code === '2101').amt, 1000, 'ذمم الموردين = الأرصدة الدائنة وحدها (1,000)');
  assert.deepEqual(E.bsLayout(A.accounts, fn, prof, 0), Y0);
});
