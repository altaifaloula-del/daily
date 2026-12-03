import assert from 'node:assert/strict';
import test from 'node:test';
import { deferredRevenuePreview } from '../../mods/acct/deferred-revenue-preview.mjs';

const invoice = { kind: 'invoice', date: '2027-01-01', net: 9000, total: 10350,
  serviceAllocation: { from: '2027-01-01', to: '2027-03-31' } };

test('draft defers the net amount and reduces the balance in exact monthly portions', () => {
  const { total, entries } = deferredRevenuePreview(invoice, [], date => date === '2027-02-28');
  assert.equal(total, 900000);
  assert.deepEqual(entries.map(e => [e.kind, e.amount, e.remaining, e.locked]), [
    ['defer', 900000, 900000, false], ['recognize', 310000, 590000, false],
    ['recognize', 280000, 310000, true], ['recognize', 310000, 0, false],
  ]);
});

test('draft identifies cases that need separate review', () => {
  const run = (changes, links = []) => deferredRevenuePreview({ ...invoice, ...changes }, links, () => false).reason;
  assert.equal(run({ inClosing: true }), 'invoice');
  assert.equal(run({ convFrom: 'old' }), 'adjusted');
  assert.equal(run({}, [{ kind: 'credit' }]), 'adjusted');
  assert.equal(run({ date: '2027-01-02' }), 'pastStart');
  assert.equal(run({ date: '2027-02-30' }), 'invalid');
  assert.equal(run({ serviceAllocation: { from: '2027-01-01', to: '2027-01-31' } }), 'onePeriod');
});
