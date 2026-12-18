import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { reconcile } from '../audit-reconciliation.js';

const day='2026-04-01';
const codes=['1101','4101','2301'];
const sale={id:'s',date:'2026-02-01',vat:{out:15,inn:0},lines:[
  {code:'1101',debit:115},{code:'4101',credit:100},{code:'2301',credit:15}]};
const fake={
  buildAccounting:()=>({entries:[sale],accounts:codes.map(code=>({code}))}),
  vatCloseLive:()=>true,expiryLots:()=>[],landedLive:()=>[]
};
const close={id:'q1',status:'posted',vatClose:{from:'2026-01-01',to:'2026-03-31',out:15,inn:0,net:15}};
const data={org:{},ops:{invoices:[],journalManual:[close]}};
const controls={trial:[{id:'1101',debit:115,credit:0},{id:'4101',debit:0,credit:100},{id:'2301',debit:0,credit:15}],
 declarations:[{id:'2026-01-01/2026-03-31',out:15,inn:0,net:15}]};

test('a missing external statement is never a confirmed reconciliation',()=>{
 const r=reconcile(fake,data,{},day);
 assert.equal(r.trial.status,'not_provided');
 assert.equal(r.declarations.status,'not_provided');
 assert.equal(r.freightSource.status,'not_provided');
 assert.throws(()=>reconcile(fake,data,{trial:[...controls.trial,controls.trial[0]]},day));
 assert.throws(()=>reconcile(fake,data,{},'2026-02-29'));
});
test('independent trial and VAT controls agree, then differ by one halala',()=>{
 const r=reconcile(fake,data,controls,day);
 assert.equal(r.trial.status,'matched');
 assert.equal(r.declarations.status,'matched');
 assert.deepEqual(r.exceptions,[]);
 const other=structuredClone(controls);
 other.declarations[0].out=14.99;
 other.trial[0].debit=115.01;
 const result=reconcile(fake,data,other,day);
 assert.equal(result.trial.differences[0].expected,11501);
 assert.equal(result.declarations.differences[0].expected,1499);
});
test('case with late input VAT distinguishes amended books from the filed return',()=>{
 const extra={id:'late',date:'2026-02-28',vat:{inn:1.25},lines:[{code:'1101',debit:1.25},{code:'4101',credit:1.25}]};
 const E={...fake,buildAccounting:()=>({...fake.buildAccounting(),entries:[sale,extra]})};
 const r=reconcile(E,data,controls,day);
 assert.equal(r.declarations.status,'matched');
 assert.equal(r.periods[0].changeIn,125);
 assert.equal(r.unresolvedVat[0].inn,125);
 assert.equal(r.trial.status,'review');
});
test('invalid journal amounts and overlapping periods are flagged',()=>{
 const E={...fake,buildAccounting:()=>({...fake.buildAccounting(),entries:[{...sale,lines:[{code:'unknown',debit:3,credit:1}]}]})};
 const r=reconcile(E,{org:{},ops:{invoices:[],journalManual:[close,{...close,id:'q2'}]}},controls,day);
 assert.deepEqual(r.exceptions.map(x=>x.reason),['unknown_account','invalid_sides','unbalanced_or_empty','overlapping_vat_periods']);
});
test('real engine, dated and undated stock and previous freight mismatch without mutation',async()=>{
 const E=await buildEngine();
 const d={org:{items:[{id:'x',type:'stock',cost:2}],purchaseCfg:{perpetualFrom:'2026-01'},landedCfg:{on:true,by:'value'}},
  ops:{invoices:[{id:'f',kind:'svc',amount:0.02,date:'2026-01-10',expLines:[{accCode:'5199',net:0.02}],
    landed:{amt:0.02,by:'value',acc:'5199',refs:['p'],rows:[-1,1,1,1].map((n,j)=>({key:'sm:'+j,itemId:'x',qty:1,base:1,whId:'wh-main',amt:n/100}))}}],
    stockMoves:[{id:'l1',kind:'purchase',itemId:'x',qty:4,unitCost:2,date:'2026-01-05',expiry:'2026-03-31'},
                {id:'l2',kind:'purchase',itemId:'x',qty:2,unitCost:2,date:'2026-01-05'}]}};
 const original=structuredClone(d);
 const r=reconcile(E,d,{freight:[{id:'f',amount:0.03}]},day);
 assert.equal(r.freightSource.status,'review');
 assert.equal(r.freight[0].entry.credit,3);
 assert.equal(r.inventory[0].left,4);
 assert.deepEqual(r.undatedPurchaseMovementIds,['l2']);
 assert.deepEqual(d,original);
});
