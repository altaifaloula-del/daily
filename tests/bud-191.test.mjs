// v56.194 — الموازنات الدفعة ج (BU-03): قالب Excel لمسودة الموازنة — تصدير واستيراد بتحقق كامل (الملف كله أو لا شيء)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [{ id: 'b1', name: 'فرع الجنوب' }, { id: 'b2', name: 'فرع الشمال' }], company: {}, budgetV: { on: true }, budXl: { on: true } };
const A = E.buildAccounting(org, {});
const B = { id: 'v1', year: '2027', ver: 1, status: 'draft', lines: [
  { code: '4101', month: 1, branchId: 'b1', amount: 10000 }, { code: '4101', month: 2, branchId: 'b1', amount: 11000 },
  { code: '5201', month: 1, amount: 3000 }, { code: '5198', month: 1, branchId: 'b1', pct: 30 }] };

test('معطّل افتراضيًا ويتطلب الموازنات بالإصدارات', () => {
  assert.equal(E.budXlOn({ budXl: { on: true } }), false); assert.equal(E.budXlOn(org), true);
});

test('التصدير: سطر لكل حساب وفرع ونوع، باسم الفرع، والمركز الرئيسي فارغ', () => {
  const R = E.budXlRows(org, A, B);
  assert.deepEqual(R[0], E.BUD_XL_HEAD); assert.equal(R.length, 4);
  const sales = R.find(r => r[0] === '4101'); assert.equal(sales[2], 'فرع الجنوب'); assert.equal(sales[3], 'مبلغ'); assert.equal(sales[4], 10000); assert.equal(sales[5], 11000); assert.equal(sales[6], '');
  assert.equal(R.find(r => r[0] === '5201')[2], ''); assert.equal(R.find(r => r[0] === '5198')[3], 'نسبة');
});

test('الاستيراد يعيد الملف نفسه سطورًا مطابقة (ذهاب وإياب)، والنسبة بمفتاح المرنة فقط', () => {
  const grid = E.budXlRows(org, A, B).map(r => r.map(c => c === '' ? '' : String(c)));
  const off = E.budXlParse(org, A, grid, false);
  assert.equal(off.lines.length, 0); assert.match(off.errs[0], /«نسبة» لحساب مصروف فقط/);
  const r = E.budXlParse(org, A, grid, true);
  assert.deepEqual(r.errs, []);
  const key = (l) => [l.code, l.month, l.branchId || '', l.amount ?? '', l.pct ?? ''].join('|');
  assert.deepEqual(r.lines.map(key).sort(), B.lines.map(key).sort());
});

test('أي خطأ يوقف الملف كله، والأرقام العربية والفواصل مقبولة', () => {
  const H = E.BUD_XL_HEAD;
  const ok = E.budXlParse(org, A, [H, ['٤١٠١', '', 'فرع الشمال', 'مبلغ', '١٢٬٥٠٠', '1,000']], false);
  assert.deepEqual(ok.errs, []); assert.deepEqual(ok.lines, [{ code: '4101', month: 1, branchId: 'b2', amount: 12500 }, { code: '4101', month: 2, branchId: 'b2', amount: 1000 }]);
  const bad = E.budXlParse(org, A, [H, ['4101', '', '', 'مبلغ', '500'], ['9999', '', '', '', '1'], ['4101', '', 'فرع مجهول', '', '1'], ['5201', '', '', 'كمية', '1'], ['5201', '', '', 'مبلغ', '-5'], ['4101', '', '', 'مبلغ', '7']], true);
  assert.equal(bad.lines.length, 0, 'لا شيء يُستورد مع وجود خطأ');
  assert.equal(bad.errs.length, 5);
  assert.match(bad.errs.join('\n'), /9999[\s\S]*فرع مجهول[\s\S]*كمية[\s\S]*قيمة غير صحيحة[\s\S]*مكرر/);
  assert.match(E.budXlParse(org, A, [H, ['5198', '', '', 'نسبة', '120']], true).errs[0], /تتجاوز 100/);
  assert.match(E.budXlParse(org, A, [H, ['4201', '', '', '', '5']], true).errs[0], /ليس حساب إيراد أو مصروف/, 'الحسابات المستبعدة من الموازنة');
  assert.deepEqual(E.budXlParse(org, A, [H], true).errs, ['الملف بلا مبالغ']);
});
