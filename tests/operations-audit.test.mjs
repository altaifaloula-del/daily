import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { pmCheck,pmCandidates,pmHold,pmReject,pmApply } from '../po-merge-core.js';
import * as review from '../operations-review.js';
const engine=buildEngine();

const order=(id,currency='SAR')=>({id,currency,status:'received',supplierId:'s',
 lines:[{itemId:'x',qty:10,price:50}],grns:[{id:'g'+id,status:'done',
 lines:[{li:0,itemId:'x',qty:10,price:50}],qc:{lines:[{acc:8}]}}]});
const invoice=()=>({id:'f',poId:'a',supplierId:'s',grnRefs:['ga'],amount:400,vatAmt:0,poNet:400,
 lines:[{grnRef:'ga',grnLine:0,itemId:'x',qty:8,unitCost:50,price:50,poPrice:50,net:400,poNet:400}]});
test('M07 currency mismatch blocked at candidate, validation and posting',()=>{
 const orders=[order('a'),order('b','USD')];
 assert.equal(pmCandidates(orders,orders[0]).ok.length,0);
 assert.ok(pmCheck(orders,['a','b']));
 assert.equal(pmApply({purchaseOrders:orders},{...invoice(),poIds:['a','b']}).billed,true);
});
test('M06 cannot request approval on billed receipt, reject replacement or approve stale single order',()=>{
 const inv=invoice(),d={purchaseOrders:[order('a')]};
 const held=pmHold(d,inv).next;
 assert.equal(pmHold(pmApply(d,inv).next,inv).held,false);
 const newer=pmHold(pmReject(held,inv,{}),{...inv,id:'new'}).next;
 assert.equal(pmReject(newer,inv,{}),newer);
 assert.equal(pmApply(newer,{...inv,varApprovedBy:'mgr'}).billed,true);
 assert.equal(pmApply(pmReject(held,inv,{}),{...inv,varApprovedBy:'mgr'}).billed,true);
});
test('M06 accepted 8 of 10 at 50 reconciles to 400 including unit cost and source value',()=>{
 const d={purchaseOrders:[order('a')]},inv=invoice();
 const next=pmApply(d,inv).next;
 assert.equal(review.unmatchedPurchase(d,next),false);
 for(const change of [i=>i.amount++,i=>i.lines[0].poNet++,i=>i.lines[0].unitCost++,i=>i.poNet++,i=>i.grnRefs.push('ga'),i=>i.vatAmt++,i=>i.paidAmount=410,i=>i.payments=[{amount:5}],i=>delete i.amount]) {
   const copy=structuredClone(next);change(copy.invoices[0]);
   assert.equal(review.unmatchedPurchase(d,copy),true,String(change));
 }
});
test('M12 Riyadh date boundary, FEFO, stale sales, production, waste and warehouse isolation',async()=>{
 const E=await engine;
 const lots=[{id:'e',itemId:'x',whId:'w',expiry:'2026-12-01',left:3},{id:'v',itemId:'x',whId:'w',expiry:'2026-12-05',left:2}];
 const day='2026-12-02';
 const pick=E.fefoPick(lots,4,day);
 assert.deepEqual(pick.picks.map(x=>x.lotId),['v']);
 assert.equal(pick.expiredLots,1);
 assert.equal(review.riyadhDay(new Date('2026-12-01T20:59:59Z')),'2026-12-01');
 assert.equal(review.riyadhDay(new Date('2026-12-01T21:00:00Z')),day);
 const move={id:'m',whId:'w',itemId:'x',qty:-1,date:day};
 const guard=(m,old=[])=>review.expiredConsumption({whMoves:old},{whMoves:[m]},()=>lots,day);
 for(const kind of ['sale','prod_out','out']) assert.ok(guard({...move,kind}));
 for(const kind of ['waste','adjust']) assert.equal(guard({...move,kind}),false);
 assert.equal(guard({...move,kind:'sale',whId:'z'}),false);
 const sale={...move,kind:'sale'};
 assert.equal(guard(sale,[sale]),false);
 assert.ok(guard({...sale,qty:-2},[sale]));
 assert.equal(guard({...sale,qty:1}),false);
});

test('M09 supplier allocation integrity and a stale 1000 proposal after a 300 payment',async()=>{
 const E=await engine;
 const i={id:'i',amount:1000,supplierId:'s',invoiceNo:'I',date:'2026-01-01'};
 const d={invoices:[i]};
 const v={kind:'pv',amount:1000,party:{t:'sup',key:'sup:s'},alloc:[{id:'i',amount:1000}]};
 assert.equal(E.payRunStale(d,v),'');
 assert.ok(E.payRunStale({invoices:[{...i,paidAmount:300}]},v));
 for(const bad of [
  {...v,amount:999}, {...v,party:{t:'sup',key:'sup:other'}},
  {...v,alloc:[{id:'i',amount:-1}]}, {...v,alloc:[{id:'i',amount:NaN}]},
  {...v,amount:1200,alloc:[{id:'i',amount:600},{id:'i',amount:600}]}
 ]) {
   assert.ok(E.payRunStale(d,bad),JSON.stringify(bad));
   const record={...bad,id:'v',by:'X',byId:'x',status:'pending'};
   const approval=E.cvApprove({...d,cashVouchers:[record]},'v',{id:'y',name:'Y',role:'accountant'});
   assert.equal(approval.err,E.payRunStale(d,bad));
   assert.equal(approval.next,undefined);
 }
});
test('M14 equal restaurant split retains 100.00 across three bills',async()=>{
 const E=await engine;
 const lines=[{productId:'a',name:'A',qty:1,price:100}];
 const split=E.tabSplitEqual({id:'t',rounds:[{lines}]},3,{lines},15);
 assert.deepEqual(split.parts.map(p=>p.total),[33.33,33.33,33.34]);
 assert.equal(split.parts.reduce((s,p)=>s+Math.round(p.total*100),0),10000);
});

test('M06 second inspection must not issue new inventory movements',()=>{
 const po=order('a'),g=po.grns[0];g.status='qc';
 const d={purchaseOrders:[po]};
 assert.equal(review.currentInspection(d,po,g),true);
 for(const edit of [r=>r.status='done',r=>r.lines[0].qty--,r=>r.whId='w2',r=>r.invoiceId='f']){
   const copy=structuredClone(d);edit(copy.purchaseOrders[0].grns[0]);
   assert.equal(review.currentInspection(copy,po,g),false);
 }
 assert.equal(review.currentInspection({...d,whMoves:[{kind:'purchase',grnRef:g.id}]},po,g),false);
});

test('M24 cost 900 NRV 750, allowance 150, reject reversal of 160',async()=>{
 const E=await engine;
 const org={branches:[],company:{},invNrv:{on:true}};
 const ops={invWd:[{id:'w',no:'W1',date:'2026-11-30',amount:900-750,kind:'wd',reason:'NRV',status:'approved'}]};
 const rv={id:'r',date:'2026-12-01',kind:'rev',amount:150,reason:'Recovery'};
 assert.equal(E.nrvBal(ops),150);
 assert.equal(E.nrvCheck(org,ops,rv,rv.date),'');
 assert.ok(E.nrvCheck(org,ops,{...rv,amount:160},rv.date));
 const entries=E.buildAccounting(org,ops).entries;
 const sum=(code,key)=>entries.flatMap(e=>e.lines).filter(l=>l.code===code).reduce((t,l)=>t+l[key],0);
 assert.equal(sum('5508','debit'),150);
 assert.equal(sum('1690','credit'),150);
});

test('M23 approval threshold is exclusive and calculated to the halala',async()=>{
 const E=await engine, org={apApprV:{on:true,limit:1000}};
 assert.deepEqual([999.99,1000,1000.01].map(a=>E.apNeedsAppr(org,a)),[false,false,true]);
});

test('M08 fresh customer allocations, remaining 100 and replay refusal',async()=>{
 const E=await engine,party={t:'cust',key:'c1'},org={};
 const data={salesInvoices:[150,200].map((total,k)=>({id:'s'+k,date:'2026-01-01',kind:'invoice',customerKey:'c1',total,terms:'credit'}))};
 const v={id:'r',kind:'rv',date:'2026-01-02',amount:250,party,alloc:[{id:'s0',amount:150},{id:'s1',amount:100}]};
 const valid=(d,voucher)=>review.receiptMatches(E.partyOpenDocs(org,d,voucher.party),voucher);
 assert.ok(valid(data,v));
 assert.equal(valid(data,{...v,party:{...party,key:'different'}}),false);
 assert.equal(valid(data,{...v,amount:249.99}),false);
 const after=E.applyCashVoucher(data,v,{name:'test'});
 assert.deepEqual(E.partyOpenDocs(org,after,party).map(x=>[x.id,x.rem]),[['s1',100]]);
 assert.equal(valid(after,v),false);
});
