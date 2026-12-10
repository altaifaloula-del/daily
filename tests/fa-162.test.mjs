// v56.162 — الأصول الثابتة الدفعة أ: مراجعة التقدير بأثر لاحق (FA-01) وتاريخ الجاهزية (FA-07)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const base = { id: 'a1', name: 'فرن', cost: 60000, buyDate: '2026-01-10', lifeYears: 5, fund: '1201' };
const sum = (P) => Math.round(P.reduce((t, p) => t + p.amt, 0) * 100) / 100;

test('بلا inUse ولا revs: الجدول لم يتغير (توافق رجعي)', () => {
  const P = E.assetDepPlan(base, []);
  assert.equal(P.length, 60); assert.equal(P[0].ym, '2026-02'); assert.equal(P[0].amt, 1000); assert.equal(sum(P), 60000);
  for (const m of ['ddb', 'syd']) { const a = { ...base, depMethod: m, salvage: 3000 }; assert.equal(sum(E.assetDepPlan(a, [])), 57000); }
});

test('FA-07: تاريخ الجاهزية يبدأ الإهلاك من شهره', () => {
  const P = E.assetDepPlan({ ...base, inUse: '2026-03-15' }, []);
  assert.equal(P[0].ym, '2026-03'); assert.equal(P.length, 60); assert.equal(E.assetDepStart(base), '2026-02');
});

test('FA-01: المراجعة لا تغيّر الأشهر قبل السريان وتوزّع الدفترية على المتبقي', () => {
  const P = E.assetDepPlan({ ...base, revs: [{ eff: '2026-12', lifeYears: 3, depMethod: 'sl', reason: 'فحص' }] }, []);
  const P0 = E.assetDepPlan(base, []);
  assert.deepEqual(P.filter(p => p.ym < '2026-12'), P0.filter(p => p.ym < '2026-12'));   // فبراير–نوفمبر 10 × 1000
  assert.equal(P.length, 36); assert.equal(P.find(p => p.ym === '2026-12').amt, 1923.07);   // 50,000 ÷ 26
  assert.equal(sum(P), 60000);
});

test('FA-01: تغيير الطريقة والمتبقية مع ddb', () => {
  const P = E.assetDepPlan({ ...base, revs: [{ eff: '2026-12', lifeYears: 8, salvage: 5000, depMethod: 'ddb', reason: 'x' }] }, []);
  assert.equal(P.length, 96); assert.equal(P.find(p => p.ym === '2026-12').amt, 1162.79);   // 50,000 × 2/86
  assert.equal(sum(P), 55000);
});

test('FA-01: مراجعتان متتاليتان', () => {
  const P = E.assetDepPlan({ ...base, revs: [{ eff: '2026-12', lifeYears: 3, reason: 'x' }, { eff: '2027-06', lifeYears: 4, reason: 'y' }] }, []);
  assert.equal(P.length, 48); assert.equal(sum(P), 60000);
  assert.equal(P.find(p => p.ym === '2027-05').amt, 1923.07);
});

test('المحرك: قيود الإهلاك تتبع المراجعة والقيد متوازن', () => {
  const org = { branches: [], company: {}, assets: [{ ...base, revs: [{ eff: '2026-12', lifeYears: 3, reason: 'x' }] }] };
  const A = E.buildAccounting(org, {});
  const dep = (ym) => A.entries.filter(e => String(e.date).startsWith(ym)).reduce((t, e) => t + e.lines.filter(l => l.code === '1791').reduce((s, l) => s + l.credit, 0), 0);
  assert.equal(dep('2026-02'), 1000); assert.equal(Math.round(dep('2026-12') * 100) / 100, 1923.07);
  const r = A.assetRows.find(x => x.id === 'a1'); assert.equal(r.nM, 36); assert.equal(r.monthly, 1923.07);
});

test('faRevCheck: الشروط', () => {
  const org = { assets: [base] }; const ok = { eff: '2026-12', lifeYears: 3, reason: 'فحص' };
  assert.equal(E.faRevCheck(org, {}, base, ok, '2026-12'), '');
  assert.match(E.faRevCheck(org, {}, base, { ...ok, eff: '2026-11' }, '2026-12'), /بأثر لاحق/);
  assert.match(E.faRevCheck(org, {}, base, { ...ok, reason: ' ' }, '2026-12'), /السبب|سبب/);
  assert.match(E.faRevCheck(org, {}, base, { ...ok, lifeYears: 10 / 12 }, '2026-12'), /الأشهر المنقضية/);
  assert.match(E.faRevCheck(org, {}, base, { ...ok, salvage: 50001 }, '2026-12'), /الدفترية/);
  assert.match(E.faRevCheck(org, {}, { ...base, fund: 'none' }, ok, '2026-12'), /بلا قيد شراء/);
  assert.match(E.faRevCheck({ assets: [base], periodLocks: { lockedThrough: '2026-12' } }, {}, base, ok, '2026-12'), /مقفل/);
});

test('faEditErr: لا تعديل مباشر للتقدير بعد بدء الإهلاك، ولا تغيير للجاهزية', () => {
  const org = {}; const now = '2026-12';
  assert.match(E.faEditErr(org, base, { ...base, lifeYears: 3 }, now), /مراجعة التقدير/);
  assert.equal(E.faEditErr(org, base, { ...base, name: 'فرن 2' }, now), '');
  assert.match(E.faEditErr(org, base, { ...base, inUse: '2026-05-01' }, now), /الجاهزية/);
  assert.match(E.faEditErr(org, null, { ...base, inUse: '2025-12-01' }, now), /قبل تاريخ الشراء/);
  assert.equal(E.faEditErr(org, { ...base, buyDate: '2026-12-10' }, { ...base, buyDate: '2026-10-07' }, now), '', 'v56.179: أصل لم يبدأ إهلاكه يُصحَّح تاريخه');
  const fresh = { ...base, buyDate: '2026-12-01' }; assert.equal(E.faEditErr(org, fresh, { ...fresh, lifeYears: 3, inUse: '2027-01-05' }, now), '');
});

test('FA-08 (v56.163): معاينة البيع تطابق قيد البيع في المحرك مع هبوط معتمد', () => {
  const a = { ...base, disposedDate: '2026-09-15', salePrice: 30000, saleFund: '1201' };
  const ops = { impairDocs: [{ id: 'i1', status: 'approved', assetId: 'a1', kind: 'imp', amount: 5000, date: '2026-05-20', lossAcc: '5802', accAcc: '1792', reason: 'تلف' }] };
  const pv = E.assetDispBook({ ...base }, ops, '2026-09-15');
  const A = E.buildAccounting({ branches: [], company: {}, assets: [a] }, ops);
  const r = A.assetRows.find(x => x.id === 'a1');
  assert.equal(pv.impBal, 5000); assert.equal(pv.book, r.book); assert.equal(Math.round((30000 - pv.book) * 100) / 100, r.gain);
});
