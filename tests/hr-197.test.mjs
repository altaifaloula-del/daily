// v56.197 — الموارد البشرية الدفعة ب (HR-03 مؤشر التوطين، HR-04 ساعات العمل الأسبوعية م98)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();

test('المفتاحان معطّلان افتراضيًا', () => {
  assert.equal(E.hsOn({}), false); assert.equal(E.hhOn({}), false);
  assert.equal(E.hsOn({ hrSaudi: { on: true } }), true); assert.equal(E.hhOn({ hrHours: { on: true } }), true);
});

test('HR-03: النسبة لكل فرع وللمنشأة من النشطين، ومن لا جنسية له يُعدّ', () => {
  const org = { branches: [{ id: 'b1', name: 'ف1' }, { id: 'b2', name: 'ف2' }, { id: 'b3', name: 'فارغ' }],
    employees: [{ id: 1, branchId: 'b1', nationality: 'saudi' }, { id: 2, branchId: 'b1', nationality: 'other' }, { id: 3, branchId: 'b1' },
      { id: 4, branchId: 'b2', nationality: 'saudi' }, { id: 5, branchId: 'b2', nationality: 'saudi', status: 'terminated' }] };
  const R = E.hsRatio(org);
  assert.deepEqual(R.rows.map(r => [r.name, r.total, r.saudi, r.other, r.unknown, r.pct]), [['ف1', 3, 1, 2, 1, 33.3], ['ف2', 1, 1, 0, 0, 100]]);
  assert.deepEqual([R.total.total, R.total.saudi, R.total.pct], [4, 2, 50]);
});

test('HR-04: ساعات الوردية الصافية، وما بعد منتصف الليل', () => {
  assert.equal(E.hhShift({ startTime: '09:00', endTime: '17:00', breakMinutes: 60 }), 7);
  assert.equal(E.hhShift({ startTime: '18:00', endTime: '02:00', breakMinutes: 0 }), 8);
  assert.equal(E.hhShift(null), 0);
});

test('HR-04: الحد 48، و36 في رمضان، وبالتناسب لأسبوع مختلط، والتجاوز تحذير', () => {
  const org = { hrHours: { on: true, ramadan: { from: '2027-02-08', to: '2027-03-09' } } };
  assert.equal(E.hhCap(org, '2027-01-01'), 48);
  assert.equal(E.hhCap(org, '2027-02-10'), 36);
  assert.equal(E.hhCap(org, '2027-02-05'), Math.round((48 * 3 + 36 * 4) / 7 * 100) / 100, 'ثلاثة أيام قبل رمضان وأربعة فيه');
  const T = [{ id: 'a', startTime: '09:00', endTime: '18:00', breakMinutes: 60 }, { id: 'b', startTime: '14:00', endTime: '00:00', breakMinutes: 0 }];
  const W = E.hhWeek(T, ['a', 'a', 'a', 'a', 'a', 'a', ''], 48); assert.deepEqual(W, { hours: 48, cap: 48, over: false, extra: 0 });
  const W2 = E.hhWeek(T, ['b', 'b', 'b', 'b', 'b', 'a', ''], 48); assert.equal(W2.hours, 58); assert.equal(W2.over, true); assert.equal(W2.extra, 10);
  assert.equal(E.hhWeek(T, ['a', 'a', 'a', 'a', 'a', '', ''], 36).over, true, 'في رمضان 40 ساعة تتجاوز 36');
});
