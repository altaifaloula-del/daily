import assert from 'node:assert/strict';
import test from 'node:test';
import { distributeJournal, distributeMonths, durationEnd } from '../../mods/acct/period-distribution.mjs';

test('daily proration respects inclusive dates, February and cent rounding', () => {
  const { periods } = distributeMonths('2028-01-31', '2028-03-01', 310);
  assert.deepEqual(periods, [
    { date: '2028-01-31', days: 1, cents: 1000 },
    { date: '2028-02-29', days: 29, cents: 29000 },
    { date: '2028-03-01', days: 1, cents: 1000 },
  ]);
  assert.equal(distributeMonths('2027-02-29', '2027-03-01', 10).error, 'dates');
  assert.equal(distributeMonths('2027-03-01', '2027-02-01', 10).error, 'dates');
  assert.equal(distributeMonths('2027-01-01', '2037-01-01', 10).error, 'range');
});

test('each period balances and each original account line retains its exact total', () => {
  const lines = [
    { code: '5101', debit: 0.02, memo: 'فرع أ' }, { code: '5101', debit: 22.93, branchId: 'b2' },
    { code: '1201', credit: 22.94 }, { code: '1202', credit: 0.01 }
  ];
  const { periods } = distributeJournal('2027-01-15', '2027-04-18', lines);
  for (const period of periods) {
    for (const side of ['debit', 'credit']) {
      assert.equal(period.lines.reduce((sum, line) => sum + Math.round(line[side] * 100), 0), period.cents);
    }
  }
  const all = periods.flatMap(period => period.lines);
  for (const line of lines) {
    const side = line.debit ? 'debit' : 'credit';
    const matching = all.filter(x => x.code === line.code && x.memo === line.memo && x.branchId === line.branchId);
    assert.equal(matching.reduce((sum, row) => sum + Math.round(row[side] * 100), 0), Math.round(line[side] * 100));
  }
  assert.equal(distributeJournal('2027-01-01', '2027-02-01', [{ debit: 1 }, { code: 'b', credit: 1 }]).error, 'amount');
});

test('duration covers the start date and handles month-end and leap-year transitions', () => {
  assert.equal(durationEnd('2027-01-01', 3, 'months'), '2027-03-31');
  assert.equal(durationEnd('2027-01-31', 1, 'months'), '2027-02-28');
  assert.equal(durationEnd('2028-02-29', 1, 'years'), '2029-02-28');
  assert.equal(durationEnd('2028-02-28', 2, 'days'), '2028-02-29');
  assert.equal(durationEnd('2027-01-01', 1, 'days'), '2027-01-01');
  assert.equal(durationEnd('2027-01-01', '1.5', 'months'), '');
  assert.equal(durationEnd('2027-01-01', 0, 'days'), '');
  assert.equal(durationEnd('2027-01-01', 1, 'weeks'), '');
});
