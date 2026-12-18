import test from 'node:test';
import assert from 'node:assert/strict';
import * as workers from 'node:worker_threads';
// Node 22 CI predates the native Web Locks API.
let pending = Promise.resolve();
const locks = workers.locks || { request(name, fn) {
  assert.equal(name, 'daily:operations');
  const result = pending.then(fn);
  pending = result.catch(() => {});
  return result;
} };
import { buildEngine } from './build-engine.mjs';
import { unmatchedPurchase, lineVariance, freightReview, withOpsLock } from '../operations-review.js';

function fixture(n = 1) {
  const purchaseOrders = Array.from({length:n}, (_, k) => {
    const line = { itemId:'item', price:12, factor:2, qty:4 };
    return { id:'p'+k, supplierId:'s', lines:[line], grns:[{id:'r'+k, branchId:'a', status:'done',
      lines:[{...line, li:0}], qc:{lines:[{acc:3}]}, invoiceId:'i'}] };
  });
  return {purchaseOrders, invoices:[{id:'i', supplierId:'s', branchId:'a', poId:'p0', amount:42*n, poNet:36*n,
    ...(n > 1 ? {poIds:purchaseOrders.map(p=>p.id)} : {}),
    grnRefs:purchaseOrders.map(p=>p.grns[0].id),
    lines:purchaseOrders.map(p=>({itemId:'item',grnRef:p.grns[0].id,grnLine:0,qty:6,price:14,poPrice:12,net:42,poNet:36,unitCost:7}))}]};
}

test('accepted quantities, unit conversion, merged receipts and legacy pending lines', () => {
  for (const n of [1,2]) {
    const data=fixture(n);
    assert.equal(unmatchedPurchase({},data),false);
    delete data.invoices[0].lines[0].grnLine;
    assert.equal(unmatchedPurchase({},data),false);
    for (const change of [
      i=>i.lines.push(i.lines[0]), i=>i.lines.pop(), i=>i.lines[0].qty++,
      i=>i.branchId='b', i=>i.supplierId='x', i=>i.lines[0].itemId='x',
      (i,p)=>p.lines[0].qty=2, (i,p)=>p.lines[0].price++,
      (i,p)=>p.grns[0].status='qc', (i,p)=>p.grns[0].qc.lines[0].acc=2
    ]) {
      const copy=structuredClone(data);
      change(copy.invoices[0],copy.purchaseOrders.at(-1));
      assert.equal(unmatchedPurchase({},copy),true,String(change));
    }
  }
});
test('offsetting price changes and zero baseline require review',()=>{
  assert.equal(lineVariance([{poPrice:100,price:90},{poPrice:100,price:110}],5),true);
  assert.equal(lineVariance([{poPrice:0,price:1}],5),true);
  assert.equal(lineVariance([{poPrice:100,price:105}],5),false);
});
test('historical negative share detected even with a balanced journal',async()=>{
  const E=await buildEngine();
  const org={items:[{id:'a',type:'stock',cost:1}], purchaseCfg:{perpetualFrom:'2026-01'},landedCfg:{on:true,by:'value'}};
  const inv={id:'f',kind:'svc',amount:0.02,date:'2026-01-10',expLines:[{accCode:'5199',net:0.02}],
    landed:{amt:0.02,acc:'5199',by:'value',refs:['p'],rows:[]}};
  for (const shares of [[-1,1,1,1],[0,1,0,1]]) {
    inv.landed.rows=shares.map((amt,j)=>({key:'sm:'+j,itemId:'a',whId:'main',qty:1,base:1,amt:amt/100}));
    const entries=E.buildAccounting(org,{invoices:[inv]}).entries;
    const [r]=freightReview([inv],entries);
    assert.equal(r.entry.credit,shares[0]===-1?3:2);
    assert.equal(r.entry.credit,r.entry.debit);
    assert.equal(r.review,shares[0]===-1);
    assert.ok(freightReview([inv],[])[0].review);
    assert.ok(freightReview([inv],[...entries,...entries])[0].review);
  }
});
test('50 simulated clients, 5 branches, 1000 async writes with Web Locks',async()=>{
  const counts=Array(5).fill(0);
  await Promise.all(Array.from({length:50}, async (_,id)=>{
    for(let j=0;j<20;j++) await withOpsLock(async()=>{
      const b=id%5, current=counts[b];
      await new Promise(resolve=>setImmediate(resolve));
      counts[b]=current+1;
    },locks);
  }));
  assert.deepEqual(counts,Array(5).fill(200));
  await assert.rejects(withOpsLock(async()=>{throw Error('abort')}, locks));
  assert.equal(await withOpsLock(()=>42, locks),42);
  assert.equal(await withOpsLock(()=>42, null),42);
});
