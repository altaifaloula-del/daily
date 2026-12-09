/** v56.136 — الدليل المتقدم (org.coaV2.on، معطّل افتراضيًا) و5506 ضمن تكلفة المبيعات. كل الأرقام اصطناعية. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E;
before(async () => { E = await buildEngine(); });
const base = (x = {}) => ({ company: { name: 'تجريبية' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, expenseCats: [{ id: 'k1', n: 'خامات' }, { id: 'k2', n: 'صيانة' }], deliveryApps: [{ id: 'd1', n: 'تطبيق', c: 10 }],
  customAccounts: [{ code: '2501', name: 'قرض بنكي', kind: 'liab' }, { code: '1650', name: 'معدات', kind: 'asset' }, { code: '1720', name: 'تحسينات', kind: 'asset' }, { code: '5610', name: 'فوائد', kind: 'exp' }, { code: '1250', name: 'بنك', kind: 'asset', cash: true }], ...x });
const je = (id, date, lines) => ({ id, date, title: 'ق', status: 'posted', lines: lines.map(([code, debit, credit]) => ({ code, debit, credit })) });
const OPS = { closings: [{ id: 'c', branchId: 'b1', date: '2026-03-05', status: 'approved', cashSales: 1150, cardSales: 2300, deliverySales: [{ appId: 'd1', amount: 115 }], expenses: [{ id: 'e', categoryId: 'k1', amount: 200, paymentMethod: 'cash' }, { id: 'f', categoryId: 'k2', amount: 90, paymentMethod: 'cash' }] }],
  journalManual: [je('l', '2026-03-01', [['1250', 100000, 0], ['2501', 0, 100000]]), je('m', '2026-03-02', [['1650', 40000, 0], ['1250', 0, 40000]]), je('n', '2026-03-03', [['1720', 7000, 0], ['2203', 0, 3000], ['4201', 0, 4000]]), je('o', '2026-03-04', [['5610', 100, 0], ['5801', 50, 0], ['2501', 900, 0], ['1250', 0, 1050]])] };
const META = { 2501: { sub: 'loanL' }, 1650: { sub: 'fa' }, 5610: { sub: 'fin' } };
const L = (o) => { const A = E.buildAccounting(o, OPS), b = (a) => a.balance; return { A, I: E.isLayout(A.accounts, b), B: E.bsLayout(A.accounts, b, 0) }; };

test('مطفأ: لا a.sub، والحفظ بتبويب دون تفعيل لا يغيّر شيئًا', () => {
  const x = E.buildAccounting(base(), OPS), y = E.buildAccounting(base({ coaV2: { on: false, meta: META } }), OPS);
  assert.deepEqual(y, x); assert.equal(x.accounts.some(a => 'sub' in a), false);
});
test('مفعّل بلا تبويب صريح: القوائم كما كانت حرفيًا، ولكل حساب نوع فرعي من نوعه', () => {
  const x = L(base()), y = L(base({ coaV2: { on: true } }));
  assert.deepEqual(y.I, x.I); assert.deepEqual(y.B, x.B); assert.deepEqual(y.A.entries, x.A.entries);
  y.A.accounts.forEach(a => assert.equal(E.COA_SUBS[a.sub].kind, a.kind, a.code));
});
test('COA-03: قرض طويل الأجل غير متداول، والمعدات غير متداولة، وتكلفة التمويل بعد الربح التشغيلي؛ المجاميع ثابتة', () => {
  const x = L(base()), y = L(base({ coaV2: { on: true, meta: META } }));
  assert.equal(y.B.nclT - x.B.nclT, 99100); assert.equal(x.B.clT - y.B.clT, 99100); assert.equal(y.B.ncaT - x.B.ncaT, 40000);
  assert.equal(y.B.assets, x.B.assets); assert.equal(y.B.liab, x.B.liab); assert.equal(y.I.net, x.I.net); assert.equal(Math.round((y.I.oper - x.I.oper) * 100) / 100, 100);
});
test('تبويب من نوع مخالف يُتجاهل (لا ينقل حساب خصوم إلى الأصول)', () => {
  const A = E.buildAccounting(base({ coaV2: { on: true, meta: { 2501: { sub: 'fa' } } } }), OPS); assert.equal(A.accounts.find(a => a.code === '2501').sub, 'cl');
});
test('COA-03 التدفقات: القرض تمويلي، والقسط يُفصل أصله عن فائدته، وشراء المعدات استثماري، والمجموع = أثر النقد', () => {
  const { A } = L(base({ coaV2: { on: true, meta: META } })), acc = Object.fromEntries(A.accounts.map(a => [a.code, a])), cash = (c) => !!(acc[c] || {}).cash;
  const P = (id) => E.cfParts(A.entries.find(e => e.ref === id || String(e.id).includes(id)) , acc, cash), by = (d) => E.cfParts(A.entries.find(e => e.date === d && e.lines.some(l => ['2501', '1650', '1720'].includes(l.code))), acc, cash);
  assert.deepEqual(by('2026-03-01'), [{ cls: 'fin', amt: 100000, loan: true }]);
  assert.deepEqual(by('2026-03-02'), [{ cls: 'inv', amt: -40000 }]);
  assert.deepEqual(by('2026-03-04'), [{ cls: 'fin', amt: -900, loan: true }, { cls: 'op', amt: -150 }]);
  A.entries.forEach(e => { const d = e.lines.filter(l => cash(l.code)).reduce((t, l) => t + l.debit - l.credit, 0); assert.ok(Math.abs(E.cfParts(e, acc, cash).reduce((t, p) => t + p.amt, 0) - d) < 0.011, e.id); });
});
test('التدفقات: أصل بقرض مباشر ودفعة نقدية — الجزء غير النقدي لا يدخل', () => {
  const acc = { 1650: { kind: 'asset', sub: 'fa' }, 2501: { kind: 'liab', sub: 'loanL' } }, e = { lines: [{ code: '1650', debit: 100, credit: 0 }, { code: '2501', debit: 0, credit: 80 }, { code: '1201', debit: 0, credit: 20 }] };
  assert.deepEqual(E.cfParts(e, acc, c => c === '1201'), [{ cls: 'inv', amt: -20 }]);
});
test('حارس الإقفال: إعادة تبويب حساب له حركة مقفلة تُكشف، والتفعيل بالتبويب الافتراضي لا يُعد تغييرًا', () => {
  const lk = { periodLocks: { lockedThrough: '2026-03' } };
  assert.equal(E.lockedLedgerWhy(base(lk), OPS, base({ ...lk, coaV2: { on: true } }), OPS), '');
  assert.equal(E.lockedLedgerWhy(base(lk), OPS, base({ ...lk, coaV2: { on: true, meta: META } }), OPS), 'accounts');
});
test('الإيقاف للمخصّص وحده، وحسابات الرقابة تشمل المستودعات', () => {
  const A = E.buildAccounting(base({ coaV2: { on: true, meta: { 5610: { off: true }, 1101: { off: true } } } }), {});
  assert.equal(A.accounts.find(a => a.code === '5610').off, true); assert.equal(A.accounts.find(a => a.code === '1101').off, undefined);
  const C = E.coaCtlCodes({ warehouses: [{ accCode: '160102' }] }); assert.ok(C.has('2101') && C.has('160102') && !C.has('5199'));
});
test('قرار المالك: 5506 ضمن تكلفة المبيعات', () => {
  const Y = E.isLayout([{ code: '5506', name: 'فروق إعادة تقييم المخزون', kind: 'exp' }], () => 120); assert.equal(Y.cogsT, -120); assert.equal(Y.opexT, 0);
});
test('COA-12: تعديل الدليل يُسجَّل في التدقيق باسمه', () => {
  const s = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'); const b = s.slice(s.indexOf('const saveAcct'), s.indexOf('const cashDelta'));
  assert.doesNotMatch(b, /tax_settings/); assert.equal((b.match(/targetType: 'account'/g) || []).length, 3);
});
