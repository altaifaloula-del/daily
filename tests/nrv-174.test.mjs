// v56.174 — المخزون الدفعة أ (CS-01): مخصص هبوط المخزون إلى صافي القيمة القابلة للتحقق وعكسه
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const org = { branches: [], company: {}, invNrv: { on: true } };
const wd = { id: 'w1', no: 'IWD-0001', kind: 'wd', date: '2026-11-30', amount: 1200, reason: 'زيت منتهي الصلاحية', status: 'pending', by: prep.name, byId: prep.id };
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('بلا مفتاح ولا مستندات: الدليل كما هو', () => {
  assert.equal(E.buildAccounting({ branches: [], company: {} }, {}).accounts.some(a => a.code === '1690' || a.code === '5508'), false);
});

test('التخفيض المعتمد: مدين 5508 (تكلفة مبيعات) / دائن 1690، والمعلّق لا يُقيَّد، ولا يعتمده معدّه', () => {
  assert.equal(bal(E.buildAccounting(org, { invWd: [wd] }), '1690'), 0);
  assert.match(E.nrvApprove(org, { invWd: [wd] }, 'w1', prep).err, /من أنشأه/);
  const r = E.nrvApprove(org, { invWd: [wd] }, 'w1', appr); const A = E.buildAccounting(org, r.next);
  assert.equal(bal(A, '5508'), 1200); assert.equal(bal(A, '1690'), -1200);
  const a = A.accounts.find(x => x.code === '5508'); assert.equal(E.coaDefSub(a), 'cogs', 'ضمن تكلفة المبيعات (13.21)');
});

test('العكس في حدود رصيد المخصص (27.4)، والسبب إلزامي', () => {
  const ops = { invWd: [{ ...wd, status: 'approved' }] }; const td = '2026-12-10';
  const rv = { id: 'w2', kind: 'rev', date: '2026-12-05', amount: 500, reason: 'بيع بسعر أعلى' };
  assert.equal(E.nrvCheck(org, ops, rv, td), '');
  assert.match(E.nrvCheck(org, ops, { ...rv, amount: 1300 }, td), /يتجاوز رصيد المخصص/);
  assert.match(E.nrvCheck(org, ops, { ...wd, reason: '' }, td), /السبب/);
  assert.match(E.nrvCheck({ periodLocks: { lockedThrough: '2026-11' } }, ops, wd, td), /مقفل/);
  const A = E.buildAccounting(org, { invWd: [{ ...wd, status: 'approved' }, { ...rv, status: 'approved' }] });
  assert.equal(bal(A, '1690'), -700); assert.equal(E.nrvBal({ invWd: [{ ...wd, status: 'approved' }, { ...rv, status: 'approved' }] }), 700);
});
