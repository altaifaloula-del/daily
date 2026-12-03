import assert from 'node:assert/strict';
import test from 'node:test';
import { deferredRevenueAccounts, deferredRevenuePreview, deferredJournalApprovalError, deferredJournalProgress, deferredRevenueRegister, nextDeferredJournal } from '../../mods/acct/deferred-revenue-preview.mjs';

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

test('account binding uses the source credit and excludes system liabilities', () => {
  const revenue = { code: '4102', kind: 'rev' };
  const customLiability = { code: '2191', kind: 'liab', custom: true };
  const ledger = {
    accounts: [revenue, customLiability, { code: '2301', kind: 'liab' }, { code: '2192', kind: 'liab', custom: true, cash: true }],
    entries: [{ id: 'si:invoice', lines: [{ code: '4102', debit: 0, credit: 9000 }, { code: '2301', debit: 0, credit: 1350 }] }],
  };
  assert.deepEqual(deferredRevenueAccounts(ledger, 'invoice', 900000), { revenue, liabilities: [customLiability] });
  assert.equal(deferredRevenueAccounts(ledger, 'invoice', 1035000).revenue, null);
  assert.equal(deferredRevenueAccounts(ledger, 'other', 900000).revenue, null);
});

test('only the next due entry can enter approval, with stable IDs and a fixed liability', () => {
  const source = { ...invoice, id:'invoice', no:'SI-1', branchId:'b1' };
  const draft = deferredRevenuePreview(source, [], () => false);
  const accounts = { revenue:{code:'4102'}, liabilities:[{code:'2191'},{code:'2192'}] };
  const data = { salesInvoices:[source], journalManual:[] };
  const params = { invoice:source, draft, accounts, code:'2191', ops:data, today:'2027-01-01', me:{id:'u1'}, createdAt:'2027-01-01T08:00:00Z' };
  const first = nextDeferredJournal(params).record;
  assert.equal(first.status,'pending');
  assert.equal(first.branchId,'b1');
  assert.equal(first.lines[1].code,'2191');
  assert.equal(nextDeferredJournal(params).record.id,first.id);
  data.journalManual = [first];
  assert.match(nextDeferredJournal(params).error,/يوجد قيد/);
  first.status='posted';
  assert.match(nextDeferredJournal(params).error,/لم يستحق/);
  const second = nextDeferredJournal({...params,code:'2192',today:'2027-01-31'}).record;
  assert.equal(second.lines[0].code,'2191');
  assert.equal(second.lines[0].debit,3100);
  assert.equal(deferredJournalApprovalError(second,data,'2027-01-31'),'');
  data.salesInvoices.push({id:'credit',refId:'invoice',kind:'credit'});
  assert.match(deferredJournalApprovalError(second,data,'2027-01-31'),/تغيّر مستند/);
});

test('progress separates posted, pending and blocked periods and excludes reversals', () => {
  const source = { ...invoice, id:'track' };
  const draft = deferredRevenuePreview(source, [], () => false);
  const defer = { id:'defrev_track_0', date:'2027-01-01', status:'posted', lines:[{ code:'4102',debit:9000 },{code:'2191',credit:9000}], deferredRevenue:{invoiceId:'track', index:0, liability:'2191'} };
  const pending = { id:'defrev_track_1', date:'2027-01-31', status:'pending', lines:[{code:'2191',debit:3100},{code:'4102',credit:3100}], deferredRevenue:{invoiceId:'track', index:1, liability:'2191'} };
  const result = deferredJournalProgress(source.id, draft, [defer, pending], '2027-02-01');
  assert.deepEqual(result.rows.map(row => row.status), ['posted','pending','waiting','waiting']);
  assert.equal(result.next.id,pending.id);
  assert.equal(result.deferred,900000);
  assert.equal(result.recognized,0);
  assert.equal(result.liability,'2191');
  const reversed = deferredJournalProgress(source.id, draft, [defer,{status:'posted',reverses:defer.id,lines:[{code:'2191',debit:9000},{code:'4102',credit:9000}]}], '2027-02-01');
  assert.equal(reversed.next.status,'reversed');
  assert.equal(reversed.deferred,0);
  assert.equal(deferredJournalProgress(source.id,{reason:'adjusted'},[defer],'2027-02-01').rows.length,1);
});

test('register identifies due invoices and adjustments without including unrelated journal records', () => {
  const billed = { ...invoice, id:'a', no:'SI-1' };
  const other = { ...invoice, id:'b', no:'SI-2' };
  const note = { id:'cn', refId:'b', kind:'credit' };
  const records = [{ id:'defrev_a_0', date:invoice.date, status:'posted', lines:[{code:'4102',debit:9000},{code:'2191',credit:9000}], deferredRevenue:{invoiceId:'a',index:0,liability:'2191'} },
    { id:'defrev_hidden_0', status:'posted', deferredRevenue:{invoiceId:'hidden',index:0} }];
  const rows = deferredRevenueRegister([billed,other,note],records,'2027-02-01',()=>false);
  assert.deepEqual(rows.map(row=>[row.invoice.id,row.status,row.date,row.net]),[
    ['a','due','2027-01-31',900000],['b','review','',0],
  ]);
});

test('reconciliation flags differences and uses the posted liability movement', () => {
  const source = { ...invoice, id:'diff', no:'SI-DIFF' };
  const draft = deferredRevenuePreview(source, [], () => false);
  const defer = { id:'defrev_diff_0', date:'2027-01-01', status:'posted',
    deferredRevenue:{invoiceId:'diff',index:0,liability:'2191',total:900000},
    lines:[{code:'4102',debit:8500},{code:'2191',credit:8500}] };
  const progress = deferredJournalProgress(source.id,draft,[defer],'2027-02-01');
  assert.equal(progress.next.status,'mismatch');
  assert.equal(progress.next.amount,900000);
  assert.equal(progress.next.actualAmount,850000);
  assert.equal(progress.deferred,850000);
  assert.equal(deferredRevenueRegister([source],[defer],'2027-02-01',()=>false)[0].status,'review');
  assert.match(deferredJournalApprovalError(defer,{salesInvoices:[source]},'2027-02-01'),/تغيّر جدول/);
  const wrongSide = {...defer,lines:[{code:'4102',debit:9000},{code:'2301',credit:9000}]};
  assert.equal(deferredJournalProgress(source.id,draft,[wrongSide],'2027-02-01').deferred,0);
});
