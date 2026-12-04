/**
 * اختبارات انحدار — الدفعة الأولى من إصلاحات فحص النواة المحاسبية (A-3، A-5، A-4 الجزء غير الخلافي).
 * كل اختبار يعيد إنتاج الخلل كما وُثّق في الفحص (يفشل قبل الإصلاح وينجح بعده). كل الأرقام والأسماء وهمية.
 *   A-3: حارس الإقفال يرى تغيير نوع الحساب وموضعه في قائمة الدخل لحساب له حركة في شهر مقفل.
 *   A-5: قائمة الدخل من الدفاتر (التقارير المالية) تعرض الحساب العكسي بإشارته — Σ البنود = الإجمالي، شاشةً وتصديرًا.
 *   A-4: الطباعة وExcel وCSV في «التقارير المالية» تتبع المصدر المعروض (الدفاتر أو الإغلاقات).
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let E;
before(async () => { E = await buildEngine(); });

const r2 = (n) => Math.round(n * 100) / 100;
const base = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, ...x });
const je = (id, date, lines) => ({ id, date, title: 'قيد', status: 'posted', lines: lines.map(([code, debit, credit]) => ({ code, debit, credit })) });

/* ===================== A-3 ===================== */
const LK = { periodLocks: { lockedThrough: '2026-03' } };
const RENT = (kind, x = {}) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind }], ...LK, ...x });
const OPS3 = { journalManual: [je('j1', '2026-03-10', [['6100', 1000, 0], ['1201', 0, 1000]])] };
const netOf = (A) => r2(A.accounts.filter(a => a.kind === 'rev').reduce((t, a) => t + a.balance, 0) - A.accounts.filter(a => a.kind === 'exp').reduce((t, a) => t + a.balance, 0));

test('A-3: تغيير نوع حساب له حركة في شهر مقفل يُكشف (كان يمرّ ويغيّر صافي ربح الشهر المقفل)', () => {
  const o1 = RENT('exp'), o2 = RENT('asset');
  // الأثر الموثّق: صافي ربح مارس المقفل −1,000 ← 0 والقيود نفسها حرفيًا
  assert.equal(netOf(E.buildAccounting(o1, OPS3)), -1000); assert.equal(netOf(E.buildAccounting(o2, OPS3)), 0);
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o2, OPS3), true, 'تحويل مصروف إلى أصل في شهر مقفل يجب أن يُرفض');
  assert.equal(E.lockedLedgerChanged(o2, OPS3, o1, OPS3), true, 'والعكس');
  assert.equal(E.lockedLedgerChanged(RENT('liab'), OPS3, RENT('equity'), OPS3), true);
});

test('A-3: تغيير تصنيف الحساب (accCls) الذي ينقله بين تكلفة المبيعات ومصروفات التشغيل في شهر مقفل يُكشف', () => {
  const o1 = RENT('exp'), o3 = RENT('exp', { accCls: { '6100': 'pur' } });
  const g = (o) => { const A = E.buildAccounting(o, OPS3); return E.isLayout(A.accounts, a => a.balance).gross; };
  assert.equal(g(o1), 0); assert.equal(g(o3), -1000);   // الأثر الموثّق: مجمل ربح مارس 0 ← −1,000
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o3, OPS3), true);
  assert.equal(E.lockedLedgerChanged(o3, OPS3, o1, OPS3), true);
});

test('A-3: لا رفض كاذب — ما لا يبدّل قوائم الشهر المقفل يمرّ كما كان', () => {
  const o1 = RENT('exp');
  // تصنيف الحساب بما هو عليه أصلًا (مصروف تشغيل) لا يبدّل القائمة
  assert.equal(E.lockedLedgerChanged(o1, OPS3, RENT('exp', { accCls: { '6100': 'exp' } }), OPS3), false);
  // تغيير الاسم وحده
  assert.equal(E.lockedLedgerChanged(o1, OPS3, base({ customAccounts: [{ code: '6100', name: 'إيجار المحل', kind: 'exp' }], ...LK }), OPS3), false);
  // حساب حركته كلها بعد الشهر المقفل: تغيير نوعه مسموح
  const open = { journalManual: [je('j1', '2026-04-10', [['6100', 1000, 0], ['1201', 0, 1000]])] };
  assert.equal(E.lockedLedgerChanged(o1, open, RENT('asset'), open), false);
  // حساب بلا حركة أصلًا، مع حركة مقفلة لحساب آخر
  const two = (k) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind: 'exp' }, { code: '6200', name: 'آخر', kind: k }], ...LK });
  assert.equal(E.lockedLedgerChanged(two('exp'), OPS3, two('asset'), OPS3), false);
  // بلا إقفال: الحارس لا يعمل
  const nl = (k) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind: k }] });
  assert.equal(E.lockedLedgerChanged(nl('exp'), OPS3, nl('asset'), OPS3), false);
});

test('A-3: التوافق — البيانات نفسها لا تُعدّ «متغيّرة» بعد الترقية، وجزء القيود من البصمة بصيغته القديمة حرفيًا', () => {
  const o1 = RENT('exp');
  assert.equal(E.lockedLedgerChanged(o1, OPS3, JSON.parse(JSON.stringify(o1)), JSON.parse(JSON.stringify(OPS3))), false);
  const sig = E.lockedLedgerSig(o1, OPS3, '2026-03');
  const old = E.buildAccounting(o1, OPS3).entries.filter(e => e.date && String(e.date).slice(0, 7) <= '2026-03')
    .map(e => e.id + '|' + e.date + (e.branchId ? '|b:' + e.branchId : '') + '|' + e.lines.map(l => l.code + ':' + Math.round((l.debit || 0) * 100) + ':' + Math.round((l.credit || 0) * 100) + (l.branchId ? '@' + l.branchId : '')).join(',')).sort().join('\n');
  assert.ok(old.length > 0);
  assert.ok(sig.startsWith(old + '\n#'), 'القيود أولًا بالصيغة القديمة ثم أسطر الحسابات');
  assert.deepEqual(sig.slice(old.length + 1).split('\n'), ['#1201=asset', '#6100=exp/opex'], 'حسابات الحركة المقفلة فقط');
  // حذف قيد مقفل ما زال يُكشف (السلوك القائم)
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o1, { journalManual: [] }), true);
  // دفتر بلا قيود مقفلة: البصمة كما كانت (فارغة)
  assert.equal(E.lockedLedgerSig(base(LK), {}, '2026-03'), '');
});
