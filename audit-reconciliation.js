// Offline independent control totals. All numeric amounts in reports are
// minor units. Null means an external reference was not supplied.
import { freightReview } from './operations-review.js';
import { vatCorrections, vatFig } from './vat-core.js';

const money = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isSafeInteger(Math.round(value * 100))) {
    throw new TypeError('Expected a finite numeric amount');
  }
  return Math.round(value * 100);
};
const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0,10) === d;

function compare(actual, reference, fields) {
  if (reference == null) return {status:'not_provided'};
  if (!Array.isArray(reference) || !reference.length) throw new Error('Empty control list');
  const remaining = new Map(actual);
  const seen = new Set(), differences = [];
  for (const r of reference) {
    const id = String(r.id ?? '').trim();
    if (!id || seen.has(id)) throw new Error('Missing or duplicate reference ID');
    seen.add(id);
    const row = remaining.get(id);
    if (!row) differences.push({id,reason:'missing_in_books'});
    for (const field of fields) {
      const expected = money(r[field]);
      if (row && expected !== row[field]) differences.push({id,field,expected,actual:row[field]});
    }
    remaining.delete(id);
  }
  for (const id of remaining.keys()) differences.push({id,reason:'missing_in_reference'});
  return {status:differences.length?'review':'matched',differences};
}

export function reconcile(E, snapshot, controls = {}, day) {
  const {org,ops}=snapshot;
  if (!org || !Array.isArray(ops?.invoices) || !validDay(day)) throw new Error('Expected snapshot with org, ops.invoices and an ISO review day');
  const {entries,accounts}=E.buildAccounting(org,ops);
  const known=new Set(accounts.map(a=>String(a.code)));
  const totals=new Map(), exceptions=[], ids=new Set();
  for (const e of entries) {
    if (!validDay(e.date)) exceptions.push({id:e.id,reason:'date'});
    if (!e.id || ids.has(e.id)) exceptions.push({id:e.id,reason:'entry_id'});
    ids.add(e.id);
    let balance=0;
    for (const l of e.lines || []) {
      const code=String(l.code), debit=money(l.debit ?? 0), credit=money(l.credit ?? 0);
      if (!known.has(code)) exceptions.push({id:e.id,code,reason:'unknown_account'});
      if (debit<0 || credit<0 || (debit && credit)) exceptions.push({id:e.id,code,reason:'invalid_sides'});
      balance+=debit-credit;
      const t=totals.get(code)||{debit:0,credit:0};
      t.debit+=debit; t.credit+=credit;
      totals.set(code,t);
    }
    if (balance || !e.lines?.length) exceptions.push({id:e.id,reason:'unbalanced_or_empty',balance});
  }
  const journals=ops.journalManual || [];
  const closes=journals.filter(j=>j.vatClose && E.vatCloseLive(journals,j));
  const filed=new Map(), periods=[];
  const taxable=entries.filter(e=>!e.closing);
  for (const j of closes) {
    const {from,to,out,inn,net}=j.vatClose;
    if (j.status==='pending') {exceptions.push({id:j.id,reason:'pending_vat'});continue;}
    if (!validDay(from) || !validDay(to) || from>to) {
      exceptions.push({id:j.id,reason:'invalid_vat_period'}); continue;
    }
    const id=from+'/'+to;
    if (periods.some(p=>p.from<=to && p.to>=from)) exceptions.push({id,reason:'overlapping_vat_periods'});
    const current=vatFig(taxable,from,to);
    const saved={out:money(out),inn:money(inn),net:money(net)};
    periods.push({id,from,to,saved,changeOut:money(current.out)-saved.out,changeIn:money(current.inn)-saved.inn});
    filed.set(id,saved);
  }
  const active=new Set(E.landedLive(org,ops).map(i=>i.id));
  const freight=freightReview(ops.invoices,entries);
  const inventory=E.expiryLots(org,ops).filter(l=>l.left>0 && (!validDay(l.expiry)||l.expiry<day))
    .map(({id,whId,itemId,left,expiry})=>({id,whId,itemId,left,expiry}));
  const undated=[...(ops.stockMoves||[]),...(ops.whMoves||[])].filter(m=>m.kind==='purchase' && m.qty>0 && !m.expiry).map(m=>m.id);
  const corrections=vatCorrections(taxable,closes.filter(j=>j.status!=='pending' && validDay(j.vatClose.from) && validDay(j.vatClose.to)),null);
  return {unit:'minor',inventoryReviewDay:day,entryCount:entries.length,exceptions,
    trial:compare(totals,controls.trial,['debit','credit']),
    declarations:compare(filed,controls.declarations,['out','inn','net']),
    periods,unresolvedVat:corrections.list.map(r=>({id:r.id,out:money(r.out),inn:money(r.inn)})),
    freight:freight.filter(x=>x.review).map(({id,entry,allocated,amount,invalid})=>({id,entry,allocated,amount,invalid,active:active.has(id)})),
    freightSource:compare(new Map(freight.map(r=>[String(r.id),{amount:r.amount}])),controls.freight,['amount']),
    inventory,undatedPurchaseMovementIds:undated};
}
