// v56.171 — الإقفال الدفعة د (CL-02): حزمة الإيضاحات — السياسات مسودة من الإعدادات، والأرقام من الدفاتر وتطابق الميزان
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [], company: { name: 'مطعم تجريبي', taxNumber: '300000000000003' }, zakatJe: { on: true }, faRev: { on: true },
  assets: [{ id: 'a1', name: 'فرن', cost: 60000, buyDate: '2026-01-10', lifeYears: 5, fund: '1201' }] };
const ops = { journalManual: [{ id: 'j0', date: '2026-01-01', status: 'posted', title: 'رأس المال', lines: [{ code: '1201', debit: 200000, credit: 0 }, { code: '3101', debit: 0, credit: 200000 }] }],
  zakatDocs: [{ id: 'z1', no: 'ZK-0001', kind: 'prov', year: '2026', date: '2026-11-30', amount: 5000, status: 'approved' }] };

test('السياسات: مسودة من الإعدادات، وتصير معتمدة بنص المحاسب', () => {
  const P = E.fsPolicyDrafts(org, ops); const by = Object.fromEntries(P.map(p => [p.key, p]));
  assert.match(by.general.text, /مطعم تجريبي/); assert.match(by.general.text, /300000000000003/);
  assert.match(by.ppe.text, /القسط الثابت/); assert.match(by.ppe.text, /بأثر لاحق/); assert.match(by.zakat.text, /قائمة الدخل/);
  assert.ok(P.every(p => !p.ok), 'كلها مسودات'); assert.match(by.related.text, /\[للمحاسب/);
  const P2 = E.fsPolicyDrafts({ ...org, fsNotes: { texts: { related: { text: 'لا معاملات', ok: true, by: 'م' } } } }, ops);
  assert.equal(P2.find(p => p.key === 'related').ok, true); assert.equal(P2.find(p => p.key === 'related').text, 'لا معاملات');
});

test('الأرقام: النقد والأصول والزكاة وحقوق الملكية تطابق الدفاتر', () => {
  const A = E.buildAccounting(org, ops); const R = E.notesPack(org, ops, A, '2026-01-01', '2026-11-30');
  const k = Object.fromEntries(R.notes.map(n => [n.key, n]));
  assert.equal(k.cash.total.close, 140000);   // 200,000 − شراء الفرن 60,000
  assert.equal(k.ppe.ok, true); assert.equal(k.ppe.roll.tot.cC, 60000);
  assert.equal(k.zakat.mv.charge, 5000); assert.equal(k.zakat.mv.close, 5000); assert.equal(k.zakat.ok, true);
  assert.ok(k.equity); assert.ok(R.notes.every(n => n.ok), 'كل الإيضاحات مطابقة');
  assert.equal(R.notes.some(n => n.key === 'other'), false, 'لا أرصدة بلا إيضاح');
});
