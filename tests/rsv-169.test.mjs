// v56.169 — الإقفال الدفعة ج (CL-04): الاحتياطي الاختياري بنسبة يحددها المالك
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const sale = { id: 'j1', date: '2026-03-10', status: 'posted', title: 'إيراد', lines: [{ code: '1201', debit: 100000, credit: 0 }, { code: '4101', debit: 0, credit: 100000 }] };
const capJe = { id: 'j0', date: '2026-01-01', status: 'posted', title: 'رأس المال', lines: [{ code: '1201', debit: 100000, credit: 0 }, { code: '3101', debit: 0, credit: 100000 }] };
const base = { branches: [], company: {} };
const cfg = { reserveV: { on: true, pct: 10, ref: 'قرار الشركاء 1/2026' } };
const ops0 = { journalManual: [capJe, sale] };
const doc = { id: 'r1', from: '2026-01-01', to: '2026-11-30', date: '2026-11-30', amount: 10000, reason: '', status: 'pending', by: prep.name, byId: prep.id };

test('معطّل حتى تُدخل النسبة والسند', () => {
  assert.equal(E.rsvOn({ reserveV: { on: true, pct: 10 } }), false);
  assert.equal(E.rsvOn({ reserveV: { on: true, ref: 'x' } }), false);
  assert.equal(E.rsvOn(cfg), true);
  assert.equal(E.buildAccounting(base, {}).accounts.some(a => a.code === '3202'), false);
});

test('المقترح = النسبة × الربح، والحد من رأس المال', () => {
  const A = E.buildAccounting({ ...base, ...cfg }, ops0);
  assert.equal(E.rsvProfit(A, '2026-01-01', '2026-11-30'), 100000);
  assert.equal(E.rsvSuggest({ ...base, ...cfg }, A, '2026-01-01', '2026-11-30').amount, 10000);
  const c2 = { reserveV: { ...cfg.reserveV, capPct: 5 } };
  assert.deepEqual(E.rsvSuggest({ ...base, ...c2 }, E.buildAccounting({ ...base, ...c2 }, ops0), '2026-01-01', '2026-11-30').amount, 5000);
});

test('الفحوص والاعتماد والقيد وقائمة التغيرات', () => {
  const org = { ...base, ...cfg }; const A = E.buildAccounting(org, ops0); const td = '2026-12-10';
  assert.equal(E.rsvCheck(org, { reserveDocs: [] }, doc, A, td), '');
  assert.match(E.rsvCheck(org, { reserveDocs: [] }, { ...doc, amount: 9000 }, A, td), /السبب/);
  assert.match(E.rsvCheck({ ...base }, { reserveDocs: [] }, doc, A, td), /فعّله/);
  assert.match(E.rsvApprove(org, { ...ops0, reserveDocs: [doc] }, 'r1', prep, A).err, /من أنشأه/);
  const r = E.rsvApprove(org, { ...ops0, reserveDocs: [doc] }, 'r1', appr, A); assert.ok(r.next);
  const A2 = E.buildAccounting(org, r.next); const e = A2.entries.find(x => x.id === 'rsv:r1');
  assert.deepEqual(e.lines.map(l => [l.code, l.debit, l.credit]), [['3201', 10000, 0], ['3202', 0, 10000]]);
  const S = E.equityStatement(A2, '2026-01-01', '2026-12-31'); assert.equal(S.rows.resv['3202'], 10000); assert.equal(S.rows.resv['3201'], -10000); assert.equal(S.total.resv, 0);
  assert.match(E.rsvCheck(org, r.next, { ...doc, id: 'r2' }, A2, td), /يوجد تجنيب/);
});
