/** v56.262 (H3d) — وضع الفصل: نسخة الفرع بلا مبالغ، والاستدراك من المصدر المحاسبي، والواجهة لا تعرض صفرًا مكان المحجوب */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hrsSplit, hrsStrip, slipSourceAmount } from '../hr-sign.js';

test('H3d: الفصل يتطلب on وslipSrv وmode=split معًا', () => {
  assert.equal(hrsSplit({ hrPii: { on: true, slipSrv: true, mode: 'split' } }), true);
  assert.equal(hrsSplit({ hrPii: { on: true, slipSrv: true, mode: 'dual' } }), false);
  assert.equal(hrsSplit({ hrPii: { on: true, mode: 'split' } }), false);
  assert.equal(hrsSplit({ hrPii: { on: false, slipSrv: true, mode: 'split' } }), false);
  assert.equal(hrsSplit({}), false); assert.equal(hrsSplit(null), false);
});
test('H3d: التجريد يزيل المبلغ والبنود ويُبقي الهوية والحالة', () => {
  const d = { id: 's1', docType: 'payslip', employeeId: 'e1', month: '2026-11', amount: 4321.5, lines: { net: 4321.5, base: 4000 }, status: 'pending', title: 'إقرار' };
  const x = hrsStrip(d);
  assert.equal(x.amount, null); assert.equal('lines' in x, false); assert.equal(x.amtHidden, true);
  assert.deepEqual([x.id, x.employeeId, x.month, x.status, x.title], ['s1', 'e1', '2026-11', 'pending', 'إقرار']);
  assert.equal(d.amount, 4321.5, 'لا يغيّر الأصل');
  assert.ok(!JSON.stringify(x).includes('4321'), 'لا أثر للمبلغ');
});
test('H3d: المبلغ من المصدر المحاسبي — لا يُخمَّن', () => {
  const L = [{ kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 3000 }, { kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 500, status: 'void' }];
  const A = [{ rewardId: 'rw1', employeeId: 'e1', amount: 200 }, { rewardId: 'rw2', employeeId: 'e9', amount: 50 }, { correctiveId: 'c1', employeeId: 'e1', amount: 75, status: 'void', voidAt: 'x' }];
  assert.equal(slipSourceAmount({ docType: 'payslip', employeeId: 'e1', month: '2026-11' }, L, A), 3000);
  assert.equal(slipSourceAmount({ docType: 'payslip', employeeId: 'e2', month: '2026-11' }, L, A), null);
  assert.equal(slipSourceAmount({ docType: 'reward', employeeId: 'e1', refId: 'rw1' }, L, A), 200);
  assert.equal(slipSourceAmount({ docType: 'penalty', employeeId: 'e1', refId: 'rw2' }, L, A), null, 'سلفة لموظف آخر');
  assert.equal(slipSourceAmount({ docType: 'reward', employeeId: 'e1' }, L, [{ employeeId: 'e1', amount: 9 }]), null, 'بلا مرجع');
  assert.equal(slipSourceAmount({ docType: 'corrective', employeeId: 'e1', refId: 'c1' }, L, A), null, 'السلفة الملغاة');
  assert.equal(slipSourceAmount({ docType: 'leave' }, L, A), null);
});
test('H3d: التجريد في البوابة المركزية قبل الحفظ، والنسخة المحمية من الكامل، والعرض «محجوب»', () => {
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /const sp = hrsSplitApply\(orgNow\.current, hsB, hsA\); if \(sp\.full\) \{ hsFull = sp\.full; hsA = sp\.after; r = \{ \.\.\.r, hrSignDocs: hsA \}/, 'يُجرَّد داخل دالة الحفظ (قبل الكتابة)');
  assert.match(app, /if \(!hrsSplit\(org\) \|\| !Array\.isArray\(after\) \|\| after === before\) return \{ after, full: null \};/);
  assert.match(app, /const nw = hsFull \|\| hrsNew\(hsB, hsA\)/, 'النسخ المحمي من الكامل');
  assert.match(app, /if \(doc && doc\.amtHidden\) showAmounts = false;/);
  const rw = fs.readFileSync(new URL('../mods/hr/Rewards.jsx', import.meta.url), 'utf8');
  assert.match(rw, /split \? \{ finalHidden: true \}/, 'المكافأة: النهائي لا يُحفظ في الفرع');
  assert.match(rw, /const amtLog = \(n\) => split \? ''/, 'لا مبالغ في سجل التدقيق في الفصل');
  const cr = fs.readFileSync(new URL('../mods/hr/Corrective.jsx', import.meta.url), 'utf8');
  assert.match(cr, /fineAmt && hrsSplit\(org\) \? \{ fineAmount: null, fineHidden: true \}/);
});

import { rwFinalAmt, slipReconcile } from '../hr-sign.js';
test('H3d (مدقق صحة العمليات): التقارير من السلف المركزية في الفصل، والمجرّد لا يُعدّ فرقًا', () => {
  const A = [{ rewardId: 'r1', employeeId: 'e1', amount: 800 }, { rewardId: 'r1', employeeId: 'e1', amount: 50, status: 'void' }];
  assert.equal(rwFinalAmt({ id: 'r1', employeeId: 'e1', amount: 1000, finalHidden: true }, A), 800, 'النهائي لا المقترح');
  assert.equal(rwFinalAmt({ id: 'r1', employeeId: 'e1', amount: 1000, finalHidden: true }, []), null, 'جهاز الفرع: محجوب');
  assert.equal(rwFinalAmt({ id: 'r2', amount: 300 }, A), 300, 'خارج الفصل كما كان');
  const R = slipReconcile([{ id: 'x', docType: 'corrective', refId: 'c1', amount: null, amtHidden: true, status: 'pending' }, { id: 'y', docType: 'payslip', employeeId: 'e1', month: '2026-11', amount: null, amtHidden: true, status: 'pending' }], [], []);
  assert.deepEqual(R.map(x => [x.id, x.ok, x.why, !!x.skip]), [['x', true, 'hidden', true], ['y', true, 'hidden', true]]);
});
test('H3d (مدقق صحة العمليات): المحضر المجرّد للكشك عبر الخادم، والسلفة القائمة تأخذ المعتمد، وإعادة الاعتماد تُلزم بالمبلغ', () => {
  const sd = fs.readFileSync(new URL('../mods/hr/SignDocsModal.jsx', import.meta.url), 'utf8');
  assert.match(sd, /d\.docType === 'corrective' && !d\.amtHidden && !\(Number\(d\.amount\) > 0\)/);
  const rw = fs.readFileSync(new URL('../mods/hr/Rewards.jsx', import.meta.url), 'utf8');
  assert.match(rw, /a\.rewardId === r\.id && !fiVoided\(a\)/);
  assert.match(rw, /reAmt \? \(d\.advances \|\| \[\]\)\.map\(a => a\.id === existing\.id \? \{ \.\.\.a, amount: r\.amount \}/);
  assert.match(rw, /if \(split && r\.revertedAt && !typed\) return say/);
});
