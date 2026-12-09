/**
 * v56.135 — الدفعة الأولى من فجوات دليل الحسابات (docs/reverse-engineering/GAP_REGISTER.md). كل الأرقام اصطناعية.
 *   COA-01: 5505 ضمن تكلفة المبيعات. COA-02: رمز غير معرّف يظهر في القوائم ويكشفه فحص الإقفال.
 *   COA-05: لا يُحذف حساب بلا حركة تستعمله إعدادات أو قيود معلّقة/دورية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const base = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false }, ...x });
const je = (id, date, lines, x = {}) => ({ id, date, title: 'قيد', status: 'posted', lines: lines.map(([code, debit, credit]) => ({ code, debit, credit })), ...x });
const byLine = (A) => { const m = {}; A.entries.forEach(e => e.lines.forEach(l => { m[l.code] = (m[l.code] || 0) + l.debit - l.credit; })); return m; };
const bal = (A) => { const m = byLine(A); return (a) => (a.kind === 'asset' || a.kind === 'exp') ? (m[a.code] || 0) : -(m[a.code] || 0); };

test('COA-01: مبيعات 10,000 وتكلفة أطباق 3,000 ⇒ مجمل الربح 7,000 وصافي الربح 7,000', () => {
  const org = base({ purchaseCfg: { perpetualFrom: '2026-01' }, items: [{ id: 'i1', name: 'زيت', unit: 'لتر', type: 'stock' }], suppliers: [{ id: 's1', name: 'مورد' }],
    warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'فرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }] });
  const A = E.buildAccounting(org, { closings: [{ id: 'c', branchId: 'b1', date: '2026-03-05', status: 'approved', cashSales: 10000 }],
    invoices: [{ id: 'v', supplierId: 's1', amount: 5000, date: '2026-03-01', paidAmount: 0, branchId: 'b1', whId: 'wh-b1', lines: [{ itemId: 'i1', qty: 500, unitCost: 10, net: 5000, stock: true }] }],
    whMoves: [{ id: 'm1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 500, unitCost: 10, invoiceId: 'v', date: '2026-03-01', at: '2026-03-01T08:00:00Z' },
      { id: 'm2', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -300, date: '2026-03-05', at: '2026-03-05T08:00:00Z' }], stockMoves: [], whTransfers: [] });
  const Y = E.isLayout(A.accounts, bal(A));
  assert.deepEqual([Y.netSales, Y.cogsT, Y.gross, Y.opexT, Y.net], [10000, -3000, 7000, 0, 7000]);
});

const GHOST = { journalManual: [je('j', '2026-03-02', [['7777', 500, 0], ['1101', 0, 500]])] };
test('COA-02: رمز غير معرّف ⇒ المركز المالي متوازن وفحص الإقفال يكشفه', () => {
  const A = E.buildAccounting(base(), GHOST), B = bal(A), assets = A.accounts.filter(a => a.kind === 'asset').reduce((t, a) => t + B(a), 0);
  assert.deepEqual(A.unknownCodes, ['7777']);
  assert.equal(assets, 0, 'الأصول برمز السطر: 500 معلّق − 500 خزينة');
  assert.equal(A.accounts.find(a => a.code === '7777').susp, true);
  const c = E.closeAutoChecks(A, GHOST, '2026-03').find(x => x.k === 'susp');
  assert.equal(c.ok, false); assert.equal(c.amt, 500);
  const on = base({ closeList: { on: true, from: '2026-03' } });
  assert.match(E.closeLockBlock(on, E.buildAccounting(on, GHOST), GHOST, '2026-03', '2026-02'), /9999/);
});
test('COA-02: رمزان مجهولان يتعادلان (مدين ودائن) لا يُخفيان عن فحص الإقفال، والمعكوس بالكامل سليم', () => {
  const two = { journalManual: [je('j', '2026-03-02', [['7777', 500, 0], ['8888', 0, 500]])] };
  assert.equal(E.closeAutoChecks(E.buildAccounting(base(), two), two, '2026-03').find(x => x.k === 'susp').ok, false);
  const rev = { journalManual: [...GHOST.journalManual, je('r', '2026-03-03', [['1101', 500, 0], ['7777', 0, 500]])] };
  assert.equal(E.closeAutoChecks(E.buildAccounting(base(), rev), rev, '2026-03').find(x => x.k === 'susp').ok, true);
});
test('COA-02: القيود نفسها لا تتغير، وإعادة تعريف الحساب تُزيل التعليق', () => {
  const l = E.buildAccounting(base(), GHOST).entries[0].lines.map(x => x.code).sort();
  assert.deepEqual(l, ['1101', '7777']);
  const A = E.buildAccounting(base({ customAccounts: [{ code: '7777', name: 'مصروف', kind: 'exp' }] }), GHOST);
  assert.deepEqual(A.unknownCodes, []); assert.equal(A.accounts.some(a => a.susp), false);
});

test('COA-05: مواضع استعمال الحساب — معلّق ودوري وإعدادات، ولا يُحسب المرفوض ولا تعريف الحساب نفسه', () => {
  const org = base({ customAccounts: [{ code: '5610', name: 'إيجار', kind: 'exp' }] });
  assert.deepEqual(E.acctRefs(org, {}, '5610'), []);
  const has = (o, p) => E.acctRefs({ ...org, ...o }, p || {}, '5610');
  assert.deepEqual(has({}, { journalManual: [je('p', '2026-03-01', [['5610', 5, 0]], { status: 'pending' })] }), ['قيود يدوية']);
  assert.deepEqual(has({}, { journalManual: [je('p', '2026-03-01', [['5610', 5, 0]], { status: 'rejected' })] }), []);
  assert.deepEqual(has({}, { jeRecurring: [{ id: 't', lines: [{ code: '5610', debit: 1, credit: 0 }] }] }), ['قيود دورية']);
  assert.deepEqual(has({ budget: { lines: [{ code: '5610', amount: 9 }] } }), ['الموازنة']);
  assert.deepEqual(has({ dsRoute: { map: { 'إيجارات': '5610' } } }), ['توجيه أوامر الصرف']);
  assert.deepEqual(has({ ecl: { expAcc: '5610' } }).length, 1);
  assert.deepEqual(has({ branches: [{ id: 'b1', bankAcc: '5610' }] }), ['الفروع']);
  assert.deepEqual(has({ items: [{ id: 'x', code: '5610', name: 'صنف' }] }), [], 'رمز صنف مطابق ليس حسابًا');
});
test('COA-05: الحذف وتغيير الرمز يفحصان الاستعمال (حراسة المصدر)', () => {
  const s = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8');
  const del = s.slice(s.indexOf('const delAcct'), s.indexOf('const cashDelta')), save = s.slice(s.indexOf('const saveAcct'), s.indexOf('const delAcct'));
  assert.match(del, /acctRefs\(org, ops, a\.code\)/); assert.match(del, /acctRefs\(d, ops, a\.code\)/); assert.match(save, /acctRefs\(org, ops, f\.origCode\)/);
});
