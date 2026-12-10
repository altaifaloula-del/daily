// v56.166 — الإقفال الدفعة أ (CL-01): قيد مخصص الزكاة وفرق الربط النهائي
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const prov = { id: 'z1', no: 'ZK-0001', kind: 'prov', year: '2025', date: '2025-12-31', amount: 12500, suggest: 12500, reason: '', status: 'pending', by: prep.name, byId: prep.id };
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('بلا مفتاح ولا مستندات: الدليل كما هو', () => {
  const A = E.buildAccounting({ branches: [], company: {} }, {});
  assert.equal(A.accounts.some(a => a.code === '2401' || a.code === '5850'), false);
});

test('المعلّق لا يُقيَّد، والمعتمد يقيّد مصروفًا والتزامًا', () => {
  const org = { branches: [], company: {}, zakatJe: { on: true } };
  assert.equal(bal(E.buildAccounting(org, { zakatDocs: [prov] }), '2401'), 0);
  const r = E.zkApprove(org, { zakatDocs: [prov] }, 'z1', appr); assert.ok(r.next);
  const A = E.buildAccounting(org, r.next);
  assert.equal(bal(A, '5850'), 12500); assert.equal(bal(A, '2401'), -12500);
  assert.equal(A.accounts.find(a => a.code === '2401').kind, 'liab'); assert.equal(A.accounts.find(a => a.code === '5850').kind, 'exp');
});

test('لا يعتمده معدّه', () => {
  assert.match(E.zkApprove({}, { zakatDocs: [prov] }, 'z1', prep).err, /من أنشأه/);
});

test('الفحوص: مخصص واحد للسنة، واختلاف الحاسبة بسبب، والفرق يحتاج مخصصًا معتمدًا وسببًا', () => {
  const org = {}, td = '2026-12-10';
  assert.equal(E.zkCheck(org, { zakatDocs: [] }, prov, td), '');
  assert.match(E.zkCheck(org, { zakatDocs: [] }, { ...prov, amount: 11000 }, td), /اكتب السبب/);
  assert.equal(E.zkCheck(org, { zakatDocs: [] }, { ...prov, amount: 11000, reason: 'خصم استثمار' }, td), '');
  assert.match(E.zkCheck(org, { zakatDocs: [{ ...prov, id: 'z0', status: 'approved' }] }, prov, td), /يوجد مخصص/);
  const adj = { id: 'z2', kind: 'adj', year: '2025', date: '2026-06-10', amount: -800, reason: 'ربط نهائي رقم 55' };
  assert.match(E.zkCheck(org, { zakatDocs: [prov] }, adj, td), /لا مخصص معتمد/);
  assert.equal(E.zkCheck(org, { zakatDocs: [{ ...prov, status: 'approved' }] }, adj, td), '');
  assert.match(E.zkCheck(org, { zakatDocs: [{ ...prov, status: 'approved' }] }, { ...adj, reason: '' }, td), /سبب/);
  assert.match(E.zkCheck({ periodLocks: { lockedThrough: '2025-12' } }, { zakatDocs: [] }, prov, td), /مقفل/);
  assert.match(E.zkCheck(org, { zakatDocs: [] }, { ...prov, date: '2027-01-01' }, td), /مستقبلي/);
});

test('فرق الربط السالب يخفّض المصروف والالتزام في سنة الربط، وإقفال السنة ينقل المصروف إلى الأرباح المبقاة', () => {
  const docs = [{ ...prov, status: 'approved' }, { id: 'z2', kind: 'adj', year: '2025', date: '2026-06-10', amount: -800, reason: 'ربط نهائي', status: 'approved' }];
  const org = { branches: [], company: {}, zakatJe: { on: true }, yearEnd: { enabled: true, closeDate: '2025-12-31' } };
  const A = E.buildAccounting(org, { zakatDocs: docs });
  assert.equal(bal(A, '2401'), -11700);
  const ye = A.entries.find(e => e.id === 'yearend'); assert.ok(ye.lines.some(l => l.code === '5850' && l.credit === 12500));
});

test('تفعيل المفتاح لا يغيّر بصمة الأشهر المقفلة', () => {
  const ops = { zakatDocs: [] }; const o1 = { branches: [], company: {}, periodLocks: { lockedThrough: '2025-12' } };
  assert.equal(E.lockedLedgerChanged(o1, ops, { ...o1, zakatJe: { on: true } }, ops), false);
});
