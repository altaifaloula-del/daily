/** v56.263 (H4) — فحص الجاهزية قبل الفصل، وتنظيف نسخ الفروع القديمة، ونقطة جاهزية الخادم */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { hrpSplitChecks, hrpFullMonth, hrpSplitOrg, HRP_SPLIT_CV, HRP_ELS, hrpLeaveSplitBlocked } from '../hr-pii.js';
import { hrsStripLegacy } from '../hr-sign.js';
import { mountHrSign, memoryHrStore } from '../server-hrsign.js';

test('H4: أول شهر كامل بعد بدء النسخ المزدوج', () => {
  assert.equal(hrpFullMonth('2026-12-15'), '2027-01'); assert.equal(hrpFullMonth('2026-12-01'), '2026-12'); assert.equal(hrpFullMonth('2026-11-30T10:00:00Z'), '2026-12'); assert.equal(hrpFullMonth(''), '');
});
test('H4: فحص الجاهزية — كل البنود إلزامية', () => {
  const org = { hrPii: { on: true, mode: 'dual', slipSrv: true, dualAt: '2026-12-15' }, employees: [{ id: 'e1', name: 'أ', baseSalary: 4000, iban: 'SA00', nationalId: '1', mobile: '05', nationality: 'SA' }] };
  const parts = hrpSplitOrg(org).parts;
  const base = { org, parts, els: HRP_ELS, release: { minCv: HRP_SPLIT_CV }, ledgerEntries: [{ kind: 'salary_payout', month: '2027-01', debit: 1 }], srvReady: true, migrated: true };
  const ok = (x) => Object.fromEntries(hrpSplitChecks(x).map(c => [c.k, c.ok]));
  assert.deepEqual(ok(base), { dual: true, sync: true, release: true, cycle: true, server: true, migrate: true });
  assert.equal(ok({ ...base, ledgerEntries: [{ kind: 'salary_payout', month: '2026-12', debit: 1 }] }).cycle, false, 'شهر غير كامل');
  assert.equal(ok({ ...base, ledgerEntries: [{ kind: 'salary_payout', month: '2027-01', debit: 1, status: 'void' }] }).cycle, false, 'صرف ملغى');
  assert.equal(ok({ ...base, release: { minCv: HRP_SPLIT_CV - 100 } }).release, false, 'أجهزة على إصدار أقدم');
  assert.equal(ok({ ...base, els: ['sal'] }).sync, false, 'عناصر غير محمّلة');
  const p2 = JSON.parse(JSON.stringify(parts)); const el = Object.keys(p2).find(k => p2[k] && p2[k].e1); p2[el].e1 = { ...p2[el].e1, x: 1 };
  assert.equal(ok({ ...base, parts: p2 }).sync, false, 'نسخة محمية مختلفة');
  assert.equal(ok({ ...base, srvReady: false }).server, false); assert.equal(ok({ ...base, migrated: false }).migrate, false);
  assert.equal(ok({ ...base, org: { ...org, hrPii: { ...org.hrPii, mode: 'split' } } }).dual, false);
});
test('H4: التنظيف — يُجرَّد ما له نسخة محمية مطابقة فقط', () => {
  const ops = { hrSignDocs: [
      { id: 'a', docType: 'payslip', amount: 3000, lines: { net: 3000 }, status: 'signed' },
      { id: 'b', docType: 'reward', amount: 200, status: 'pending' },
      { id: 'c', docType: 'penalty', amount: 50, status: 'pending' },
      { id: 'd', docType: 'corrective', amount: 0, status: 'pending' },
      { id: 'e', docType: 'leave', status: 'pending' },
      { id: 'f', docType: 'payslip', amount: null, amtHidden: true, status: 'pending' }],
    rewardRequests: [{ id: 'r1', employeeId: 'e1', status: 'approved', amount: 450, proposedAmount: 300 }, { id: 'r2', employeeId: 'e1', status: 'approved', amount: 100 }, { id: 'r3', status: 'pending', amount: 70 },
      { id: 'r4', employeeId: 'e1', status: 'approved', amount: 80 }, { id: 'r5', employeeId: 'e1', status: 'approved', amount: 60 }],
    hrCorrective: [{ id: 'k1', employeeId: 'e1', status: 'approved', penaltyType: 'fine', fineAmount: 150 }, { id: 'k2', status: 'approved', penaltyType: 'warning', fineAmount: 0 }, { id: 'k3', employeeId: 'e1', status: 'approved', penaltyType: 'fine', fineAmount: 40 }],
    advances: [{ rewardId: 'r1', employeeId: 'e1', amount: 450 }, { rewardId: 'r2', employeeId: 'e1', amount: 100 }, { rewardId: 'r5', employeeId: 'e1', amount: 60, status: 'void' }, { correctiveId: 'k1', employeeId: 'e1', amount: 150 }] };
  const R = hrsStripLegacy(ops, new Map([['a', { amount: 3000, employeeId: '' }], ['b', 999]]));
  assert.deepEqual(R.n, { docs: 1, missing: 5, rw: 2, cr: 1 }); assert.deepEqual(R.missing, ['b', 'c', 'r4', 'r5', 'k3'], 'بلا سلفة أو سلفة ملغاة ⇒ لا حجب');
  assert.equal(hrsStripLegacy(ops, new Map([['a', { amount: 3000, employeeId: 'zz' }]])).n.docs, 0, 'موظف مختلف ⇒ لا تجريد');
  const by = Object.fromEntries(R.hrSignDocs.map(d => [d.id, d]));
  assert.equal(by.a.amount, null); assert.equal(by.a.amtHidden, true); assert.equal('lines' in by.a, false); assert.equal(by.a.status, 'signed');
  assert.equal(by.b.amount, 200, 'مبلغ محمي مختلف ⇒ لا تجريد'); assert.equal(by.c.amount, 50, 'بلا نسخة محمية ⇒ لا تجريد'); assert.equal(by.d.amount, 0);
  const rq = Object.fromEntries(R.rewardRequests.map(r => [r.id, r]));
  assert.deepEqual([rq.r1.amount, rq.r1.finalHidden, 'proposedAmount' in rq.r1], [300, true, false], 'يبقى المقترح وحده');
  assert.deepEqual([rq.r2.amount, rq.r2.finalHidden], [100, true]); assert.equal(rq.r3.finalHidden, undefined);
  assert.deepEqual([R.hrCorrective[0].fineAmount, R.hrCorrective[0].fineHidden], [null, true]); assert.equal(R.hrCorrective[1].fineHidden, undefined);
  assert.equal(ops.hrSignDocs[0].amount, 3000, 'لا يغيّر الأصل');
});
test('H4: جاهزية الخادم — لمسؤول النظام بالخطوتين، بلا كشف المفتاح، وتعمل قبل التفعيل', async () => {
  const store = memoryHrStore({ org: { hrPii: { on: false } }, members: { 'ad@x.sa': { m: { active: true, role: 'admin' }, admin: true }, 'hr@x.sa': { m: { active: true, role: 'finance_department' }, admin: false } },
    docs: { 'hr_slip_log/migrate_last': { kind: 'migrate', n: 7, mismatches: 1, at: 123 }, 'hr_slip_log/dryrun_last': { kind: 'dryrun', at: 9, total: 3, existing: 0, toMove: 2, summary: { match: 2, 'no-payout': 1 }, mismatches: [{ id: 'x', docType: 'payslip', branchId: 'b1', why: 'no-payout' }], more: 0 } } });
  const app = express();
  const requireMember = (req, res, next) => { const [email, mfa] = String(req.headers['x-user'] || '').split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountHrSign(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => 'k'.repeat(40), log: { error() {}, log() {} } });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const post = async (u, b = {}) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + '/api/hr/sign/ready', { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': u }, body: JSON.stringify(b) }); return { s: r.status, j: await r.json() }; };
  assert.equal((await post('ad@x.sa')).s, 403, 'بلا خطوتين'); assert.equal((await post('hr@x.sa|mfa')).s, 403, 'غير المسؤول');
  assert.equal((await post('ad@x.sa|mfa', { x: 1 })).s, 400);
  const r = await post('ad@x.sa|mfa'); assert.equal(r.s, 200);
  assert.deepEqual([r.j.key, r.j.store, r.j.migrated, r.j.migN, r.j.migMis], [true, true, true, 7, 1]);
  assert.ok(!JSON.stringify(r.j).includes('kkkk'), 'لا يكشف المفتاح');
  assert.deepEqual([r.j.dry.total, r.j.dry.toMove, r.j.dry.mismatches[0].why], [3, 2, 'no-payout'], 'تقرير التشغيل التجريبي للمسؤول بخطوتين');
  srv.close();
});

test('H4 (مدقق الأمن 1): الخروج من الفصل لا يُحفظ إلا وكل العناصر محمّلة', () => {
  const sp = { hrPii: { on: true, mode: 'split' } }, du = { hrPii: { on: true, mode: 'dual' } }, off = { hrPii: { on: false } };
  assert.equal(hrpLeaveSplitBlocked(sp, du, ['sal', 'id']), true); assert.equal(hrpLeaveSplitBlocked(sp, off, HRP_ELS.slice(0, 4)), true);
  assert.equal(hrpLeaveSplitBlocked(sp, du, HRP_ELS), false); assert.equal(hrpLeaveSplitBlocked(sp, sp, []), false); assert.equal(hrpLeaveSplitBlocked(du, off, []), false);
});
