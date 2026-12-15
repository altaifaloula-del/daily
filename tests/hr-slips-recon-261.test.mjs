import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slipReconcile } from '../hr-sign.js';
test('H3c المطابقة: القسيمة بقيد الصرف، والمكافأة/الغرامة بالسلف، والفرق يُعلَّم', () => {
  const L = [{ kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 4321.5 }, { kind: 'salary_payout', partnerKey: 'emp:e2', month: '2026-11', debit: 3000 }, { kind: 'salary_payout', partnerKey: 'emp:e9', month: '2026-11', debit: 1, status: 'void' }];
  const A = [{ rewardId: 'rw1', amount: 200 }, { correctiveId: 'c1', amount: 150 }, { rewardId: 'rw2', amount: 99, voidedAt: 'x' }];
  const D = [
    { id: 'p1', docType: 'payslip', employeeId: 'e1', month: '2026-11', amount: 4321.5, status: 'signed' },
    { id: 'p2', docType: 'payslip', employeeId: 'e2', month: '2026-11', amount: 3100, status: 'pending' },
    { id: 'p3', docType: 'payslip', employeeId: 'e3', month: '2026-11', amount: 10, status: 'pending' },
    { id: 'p9', docType: 'payslip', employeeId: 'e9', month: '2026-11', amount: 1, status: 'pending' },
    { id: 'r1', docType: 'reward', refId: 'rw1', amount: 200, status: 'pending' },
    { id: 'r2', docType: 'penalty', refId: 'rw2', amount: 99, status: 'pending' },
    { id: 'c1', docType: 'corrective', refId: 'c1', amount: 150, status: 'signed' },
    { id: 'c2', docType: 'corrective', refId: 'c2', amount: 0, status: 'pending' },
    { id: 'v1', docType: 'payslip', employeeId: 'e5', month: '2026-10', amount: 7, status: 'voided' },
    { id: 'l1', docType: 'leave', status: 'pending' }];
  const r = Object.fromEntries(slipReconcile(D, L, A).map(x => [x.id, [x.ok, x.why]]));
  assert.deepEqual(r, { p1: [true, 'match'], p2: [false, 'amount'], p3: [false, 'no-payout'], p9: [false, 'no-payout'], r1: [true, 'match'], r2: [false, 'no-advance'], c1: [true, 'match'], c2: [true, 'no-amount'], v1: [true, 'voided'] });
});

import { planMigration } from '../scripts/hr-slips-lib.mjs';
import { keysOf, sealOf } from '../server-hrsign.js';
import { slipCanon } from '../hr-sign.js';
test('H3c خطة النقل: المطابق فقط، والموجود لا يُكرر، والموقَّع يُختم، والفروق تُسرد بلا مبالغ', () => {
  const K = keysOf('k'.repeat(40));
  const values = { rms8_core: { ledgerEntries: [{ kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 4000 }], advances: [] },
    rms8_br_b1: { hrSignDocs: [
      { id: 'p1', branchId: 'b1', employeeId: 'e1', docType: 'payslip', month: '2026-11', amount: 4000, lines: { net: 4000, x: 'nan' }, status: 'signed', sig: { w: 1, s: [[1, 2]] }, signedAt: '2026-12-02T10:00:00Z', pinVerified: true, issuedAt: '2026-12-01T09:00:00Z', issuedBy: 'u1' },
      { id: 'p2', branchId: 'b1', employeeId: 'e2', docType: 'payslip', month: '2026-11', amount: 10, status: 'pending' },
      { id: 'p3', branchId: 'b1', employeeId: 'e1', docType: 'payslip', month: '2026-11', amount: 4000, status: 'pending' },
      { id: 'lv', branchId: 'b1', docType: 'leave', status: 'pending' }] } };
  const P = planMigration(values, ['p3'], K, Date.parse('2026-12-15T00:00:00Z'));
  assert.equal(P.total, 3); assert.deepEqual(P.summary, { match: 2, 'no-payout': 1 });
  assert.deepEqual(P.mismatches, [{ id: 'p2', docType: 'payslip', branchId: 'b1', why: 'no-payout' }]); assert.ok(!('amount' in P.mismatches[0]), 'بلا مبالغ');
  assert.deepEqual(P.docs.map(d => d.id), ['p1'], 'p3 موجود سلفًا');
  const f = P.docs[0].fields; assert.equal(f.status, 'signed'); assert.equal(f.legacy, true); assert.deepEqual(f.lines, { net: 4000 }); assert.equal(f.signedAt, '2026-12-02T10:00:00.000Z');
  assert.equal(f.seal, sealOf(slipCanon({ ...f, status: 'pending' }, { decl: f.decl, sig: JSON.parse(f.sig), signedAt: f.signedAt, nonce: f.nonce }), K), 'الختم يطابق المحتوى');
});
