/** v56.138 — سياسة تصنيف الفوائد المدفوعة: القاعدة حسب الإطار والفترة والنشاط، عدم الازدواج، إعادة عرض المقارنة، وضوابط تغيير السياسة. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { CF_DEF, cfPolicyOn, cfRule, cfResolve, cfPolicyErr, cfSummary, cfPrior, cfInterestRecon, fyStartOf } from '../cf-policy.js';
const v = (x) => ({ ...CF_DEF, from: '2026-01-01', reason: 'سياسة معتمدة من المالك', ...x });
const P = (...l) => ({ on: true, versions: l });
test('مصفوفة القاعدة: كل إطار × نشاط × اختيار × فئة × سنة', () => {
  for (const fw of ['sme', 'full']) for (const act of ['general', 'financing', 'investing']) for (const choice of ['op', 'fin']) for (const plCat of ['op', 'fin', 'mixed']) for (const early of [false, true]) for (const y of ['2025', '2026', '2027', '2030']) {
    const r = cfRule(v({ fw, act, choice, plCat, early }), y + '-01-01'), i18 = fw === 'full' && (y >= '2027' || (early && y >= '2026'));
    assert.equal(r.std, fw === 'sme' ? 'sme7' : i18 ? 'ifrs18' : 'ias7');
    const want = !i18 ? choice : act !== 'financing' ? 'fin' : plCat === 'mixed' ? choice : plCat;
    assert.equal(r.cls, want, [fw, act, choice, plCat, early, y].join()); assert.equal(r.cap, i18 ? want : 'inv'); assert.equal(r.forced, i18 && !(act === 'financing' && plCat === 'mixed'));
  }
});
test('قرار المالك: تشغيلية قبل IFRS 18، وتمويلية من 2027 في المعايير الكاملة، وتبقى اختيارًا في معيار المنشآت الصغيرة', () => {
  assert.equal(cfResolve(P(v({ fw: 'full' })), '2026-12-31').cls, 'op'); assert.equal(cfResolve(P(v({ fw: 'full' })), '2027-12-31').cls, 'fin'); assert.equal(cfResolve(P(v({})), '2027-12-31').cls, 'op');
});
test('سنة مالية غير ميلادية: التي بدأت 2026-07-01 تبقى على IAS 7 حتى نهايتها', () => {
  const p = P(v({ fw: 'full', fy: '07-01', from: '2025-07-01' }));
  assert.equal(cfResolve(p, '2027-06-30').std, 'ias7'); assert.equal(cfResolve(p, '2027-07-01').std, 'ifrs18'); assert.equal(fyStartOf('2027-06-30', '07-01'), '2026-07-01');
});
test('التطبيق المبكر من سنته فقط، والفترة الأقدم من أول سياسة لا ترث التبكير', () => {
  const p = P(v({ fw: 'full', early: true })); assert.equal(cfResolve(p, '2026-06-30').cls, 'fin'); const o = cfResolve(p, '2025-12-31'); assert.deepEqual([o.std, o.cls, o.pre], ['ias7', 'op', true]);
});
test('ضوابط تغيير السياسة', () => {
  const p0 = P(), p = P(v({})), E = (b, x, lk) => cfPolicyErr(b, v(x), lk);
  assert.equal(E(p0, {}), ''); assert.equal(E(p0, { from: '2024-01-01' }, '2026-05'), '', 'أول سياسة لا يمنعها القفل');
  assert.match(E(p0, { reason: 'قصير' }), /سبب/); assert.match(E(p0, { from: '2026-02-01' }), /أول يوم/); assert.match(E(p0, { fy: '13-01' }), /بداية السنة/); assert.match(E(p0, { fw: 'x' }), /غير معروف/);
  assert.match(E(p0, { early: true }), /المعايير الكاملة فقط/); assert.match(E(p0, { fw: 'full', early: true, from: '2027-01-01' }), /إلزامي/); assert.match(E(p0, { fw: 'full', early: true, from: '2023-01-01' }), /قبل سنة إصدار/);
  assert.match(E(p, {}), /لا تغيير/); assert.match(E(p, { choice: 'fin' }, '2026-03'), /مقفلة/); assert.match(E(p, { choice: 'fin', from: '2025-01-01' }), /قبل أول سياسة/);
  assert.equal(E(p, { choice: 'fin', from: '2027-01-01' }, '2026-12'), ''); assert.match(E(P(v({ fw: 'full', early: true })), { fw: 'full', choice: 'op' }), /لا عودة/);
  assert.match(E(P(v({}), v({ from: '2028-01-01', choice: 'fin' })), { from: '2027-01-01', choice: 'fin' }), /لاحقة/);
});
test('المحفوظ المعطّل أو الفارغ لا يعمل، وعند تساوي التاريخ يغلب الأحدث', () => {
  assert.equal(cfPolicyOn({}), false); assert.equal(cfPolicyOn({ cfPolicy: { on: true, versions: [] } }), false); assert.equal(cfPolicyOn({ cfPolicy: { on: false, versions: [v({})] } }), false);
  assert.equal(cfResolve(P(v({}), v({ choice: 'fin' })), '2026-05-05').cls, 'fin');
});
test('الفترة المقابلة: نهاية فبراير الكبيسة والعادية', () => {
  assert.deepEqual(cfPrior('2027-01-01', '2027-12-31'), { from: '2026-01-01', to: '2026-12-31' }); assert.equal(cfPrior('2028-02-01', '2028-02-29').to, '2027-02-28'); assert.equal(cfPrior('2029-02-01', '2029-02-28').to, '2028-02-29');
});
let E; before(async () => { E = await buildEngine(); });
const j = (id, date, l) => ({ id, date, title: 'ق', status: 'posted', lines: l.map(([code, debit, credit]) => ({ code, debit, credit })) });
const ORG = { branches: [], company: {}, customAccounts: [{ code: '2501', name: 'قرض', kind: 'liab' }, { code: '2510', name: 'فوائد مستحقة', kind: 'liab' }, { code: '5610', name: 'فوائد', kind: 'exp' }, { code: '1750', name: 'فوائد مرسملة', kind: 'asset' }, { code: '6100', name: 'إيجار', kind: 'exp' }],
  coaV2: { on: true, meta: { 2501: { sub: 'loanL' }, 2510: { sub: 'intp' }, 5610: { sub: 'fin' }, 1750: { sub: 'capInt' } } } };
const OPS = { journalManual: [j('a', '2026-01-01', [['1201', 10000, 0], ['2501', 0, 10000]]), j('b', '2026-03-01', [['2501', 1000, 0], ['5610', 300, 0], ['1201', 0, 1300]]), j('c', '2026-06-30', [['5610', 200, 0], ['2510', 0, 200]]), j('d', '2026-07-15', [['2510', 200, 0], ['1201', 0, 200]]),
  j('e', '2026-08-01', [['1750', 150, 0], ['1201', 0, 150]]), j('f', '2026-09-01', [['6100', 400, 0], ['5610', 50, 0], ['1201', 0, 450]]), j('g', '2026-12-31', [['5610', 70, 0], ['2501', 0, 70]]), j('h', '2027-02-01', [['5610', 500, 0], ['1201', 0, 500]])] };
const ctx = () => { const A = E.buildAccounting(ORG, OPS), acc = {}; A.accounts.forEach(a => { acc[a.code] = a; }); return { A, acc, isCash: (c) => !!(acc[c] || {}).cash }; };
const S = (y, pol) => { const { A, acc, isCash } = ctx(); return cfSummary(A.entries.filter(e => e.date.startsWith(y)), acc, isCash, E.cfParts, pol); };
test('لا ازدواج: الاستحقاق وسداده يُحسبان مرة، والمرسمل والمضاف لأصل القرض في موضعهما، والصافي ثابت بأي سياسة', () => {
  const op = S('2026', { cls: 'op', cap: 'inv' }), fin = S('2026', { cls: 'fin', cap: 'fin' });
  assert.deepEqual(op, { op: -950, inv: -150, fin: 9000, int: -550, cap: -150, net: 7900, paid: -700 });
  assert.deepEqual(fin, { op: -400, inv: 0, fin: 8300, int: -550, cap: -150, net: 7900, paid: -700 });
});
test('بلا سياسة: السلوك السابق حرفيًا (لا بند فائدة)', () => { const x = S('2026', undefined); assert.deepEqual([x.op, x.inv, x.fin, x.paid, x.net], [-950, -150, 9000, 0, 7900]); });
test('إعادة عرض المقارنة عند أول تطبيق لـ IFRS 18 في 2027', () => {
  const p = P(v({ fw: 'full' })), cur = cfResolve(p, '2027-12-31'), old = cfResolve(p, '2026-12-31');
  const was = S('2026', old), rest = S('2026', cur); assert.equal(rest.op - was.op, 550); assert.equal(rest.inv - was.inv, 150); assert.equal(rest.fin - was.fin, -700); assert.equal(rest.net, was.net); assert.equal(S('2027', cur).fin, -500);
});
test('مطابقة الفوائد: 0 + 620 + 150 مرسمل − 700 مدفوع − 70 أُضيفت للقرض = 0', () => {
  const { A, acc, isCash } = ctx(); assert.deepEqual(cfInterestRecon(A.entries, acc, isCash, E.cfParts, '2026-01-01', '2026-12-31'), { open: 0, exp: 770, paid: -700, other: -70, close: 0 });
  assert.equal(cfInterestRecon(A.entries, acc, isCash, E.cfParts, '2026-01-01', '2026-06-30').close, 200);
});
test('حالات حدّية: استرداد فائدة داخل، وبيع أصل مرسمل ليس فائدة، وقرض صافٍ من فائدته', () => {
  const acc = { C: { cash: true }, I: { kind: 'exp', sub: 'fin' }, K: { kind: 'asset', sub: 'capInt' }, N: { kind: 'liab', sub: 'loanL' } }, c = (x) => x === 'C', e = (...l) => ({ lines: l.map(([code, debit, credit]) => ({ code, debit, credit })) }), pol = { cls: 'fin', cap: 'fin' };
  assert.deepEqual(E.cfParts(e(['C', 30, 0], ['I', 0, 30]), acc, c, pol), [{ cls: 'fin', amt: 30, int: 'int' }]);
  assert.deepEqual(E.cfParts(e(['C', 90, 0], ['K', 0, 90]), acc, c, pol), [{ cls: 'inv', amt: 90 }]);
  assert.deepEqual(E.cfParts(e(['C', 970, 0], ['I', 30, 0], ['N', 0, 1000]), acc, c, pol), [{ cls: 'fin', amt: 970, loan: true }]);
});
test('خاصية: في 3000 قيد عشوائي مجموع الأجزاء = أثر النقد، والفائدة لا تتجاوز سطورها', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, codes = ['C', 'I', 'P', 'K', 'N', 'X', 'Q', 'F'];
  const acc = { C: { cash: true }, I: { kind: 'exp', sub: 'fin' }, P: { kind: 'liab', sub: 'intp' }, K: { kind: 'asset', sub: 'capInt' }, N: { kind: 'liab', sub: 'loanS' }, X: { kind: 'exp' }, Q: { kind: 'equity' }, F: { kind: 'asset', sub: 'fa' } }, c = (x) => x === 'C';
  for (let k = 0; k < 3000; k++) { const L = []; let t = 0; for (let i = 0; i < 4; i++) { const h = Math.round((rnd() - .5) * 1e5), code = codes[Math.floor(rnd() * 8)]; L.push({ code, debit: Math.max(h, 0) / 100, credit: Math.max(-h, 0) / 100 }); t += h; } L.push({ code: 'C', debit: Math.max(-t, 0) / 100, credit: Math.max(t, 0) / 100 });
    const d = L.filter(l => l.code === 'C').reduce((a, l) => a + l.debit - l.credit, 0);
    for (const pol of [undefined, { cls: 'op', cap: 'inv' }, { cls: 'fin', cap: 'fin' }]) { const ps = E.cfParts({ lines: L }, acc, c, pol); assert.ok(Math.abs(ps.reduce((a, p) => a + p.amt, 0) - d) < 0.011);
      const ix = ps.filter(p => p.int === 'int').reduce((a, p) => a + p.amt, 0), g = L.filter(l => 'IP'.includes(l.code)).reduce((a, l) => a + l.credit - l.debit, 0); assert.ok(Math.abs(ix) <= Math.abs(g) + 0.005); } }
});
