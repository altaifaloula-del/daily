import test from 'node:test';
import assert from 'node:assert/strict';
import {review,sample,catalogue,screen19} from './engine.mjs';
for(const platform of ['mutawazin','muktasab']) for(const [activity,base] of Object.entries({trade:120000,restaurant:90000,branch:60000,hall:150000})) for(const year of [2026,2027]) for(const frame of ['full','sme']){
 test([platform,activity,year,frame].join('/'),()=>{
  const rows=sample(platform,activity,year),copy=structuredClone(rows);
  const r=review(platform,activity,year,frame,rows);
  assert.deepEqual(rows,copy);
  const paid=base+(year===2027?10000:0);
  const revenue=activity==='hall'?0:paid;
  assert.equal(r.trial.tot.mD*100,paid+32000);
  assert.equal(r.trial.tot.mC,r.trial.tot.mD);
  assert.equal(r.cash,paid-32000);
  assert.equal(r.result,revenue-32000);
  assert.equal(r.advance,paid-revenue);
  assert.equal(r.trace.length,3);
  assert.ok(r.standards.every(x=>!x.enabled));
  assert.equal(r.official,false); assert.equal(r.postable,false);
  if(frame==='sme'){assert.deepEqual(r.smeCash,{op:paid-32000,interestPaid:2000});assert.equal(r.presentation,null);assert.equal(r.standards.length,1);return}
  const s=r.presentation;
  assert.deepEqual(s.flows,{op:paid-30000,finance:-2000,invest:0});
  assert.equal(s.operating,revenue-30000);
  assert.equal(s.beforeFinanceAndTax,s.operating);
  assert.deepEqual(s.bridge.map(x=>x.delta),[0,0,2000,-2000]);
  assert.equal(s.bridge.reduce((t,l)=>t+l.next,0),r.result);
  assert.equal(s.priorCash?.op,year===2026?paid-32000:undefined);
 });
}
const args=['mutawazin','trade',2026];
for(const [id,mutate] of Object.entries({
 cross:r=>r[0].scope='muktasab/trade/2026',branch:r=>r[0].scope='mutawazin/branch/2026',
 missing:r=>r.pop(),duplicate:r=>r[1]=r[0],date:r=>r[1].date='2025-06-01',
 unmapped:r=>r[0].lines[0].code='9999',negative:r=>r[0].lines[0].debit=-1,
 imbalance:r=>r[0].lines[1].credit++,both:r=>r[0].lines[0].credit=1,
 fractional:r=>r[0].lines[1].credit=0.5,nonfinite:r=>r[0].lines[1].credit=NaN,
 tamper:r=>r[0].lines[0].debit=r[0].lines[1].credit=2
}))test('reject '+id,()=>{const r=sample(...args);mutate(r);assert.throws(()=>review(...args,'full',r))});
test('no implicit fallback',()=>{assert.throws(()=>catalogue('unknown',2027));assert.throws(()=>catalogue('full',2028));assert.throws(()=>sample('__proto__','trade',2026))});
test('IFRS 19 is never automatic',()=>{
 const evidence={subsidiary:true,publicAccountability:false,parentPublicIFRS:true};
 assert.equal(screen19(evidence),'candidate');
 assert.equal(screen19({...evidence,publicAccountability:true}),'ineligible');
 assert.equal(screen19({...evidence,parentPublicIFRS:false}),'ineligible');
 assert.equal(screen19({...evidence,subsidiary:false}),'ineligible');
 assert.equal(screen19({}),'unknown');
});
