/** v56.150 (BK-08) — ربط سجل الشيكات بالتسوية: الشيك المفتوح بالمبلغ والاتجاه، ورقمه في البيان يرجّح. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brChqHint } from '../bank-core.js';
const C = [{ id: 'a', dir: 'out', no: '101', amount: 3000, status: 'issued' }, { id: 'b', dir: 'out', no: '102', amount: 3000, status: 'issued' }, { id: 'c', dir: 'out', no: '103', amount: 3000, status: 'cleared' },
  { id: 'd', dir: 'in', no: '9', amount: 500, status: 'deposited' }, { id: 'e', dir: 'in', no: '10', amount: 500, status: 'bounced' }];
test('المصدَر المفتوح للسحب، والمقبوض المودَع للإيداع، والمحصَّل والمرتجع لا', () => {
  assert.deepEqual(brChqHint(C, { amount: -3000, desc: 'TRANSFER' }).map(q => q.id), ['a', 'b']);
  assert.deepEqual(brChqHint(C, { amount: -3000, desc: 'CHQ 102 CLEARED' }).map(q => q.id), ['b']);
  assert.deepEqual(brChqHint(C, { amount: 500, title: 'إيداع' }).map(q => q.id), ['d']);
  assert.deepEqual(brChqHint(C, { amount: 3000 }), []); assert.deepEqual(brChqHint(null, { amount: -3000 }), []);
});
