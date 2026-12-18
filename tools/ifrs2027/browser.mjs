import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{
 for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:920}});
 const issues=[];
 p.on('pageerror',e=>issues.push(e.message));
 const html=await readFile(process.argv[2],'utf8');
 const url='https://ifrs.invalid/';
 await p.route('**/*',r=>{
   if(r.request().url()===url&&r.request().isNavigationRequest())return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
   issues.push(r.request().url());return r.abort();
 });
 await p.goto(url);
 for(const platform of ['mutawazin','muktasab'])for(const frame of ['full','sme'])for(const year of ['2026','2027'])for(const act of ['trade','restaurant','branch','hall']){
 for(const [id,v] of Object.entries({p:platform,f:frame,y:year,a:act})) await p.selectOption('#'+id,v);
 const t=await p.innerText('#out');
 assert.ok(t.includes([platform,act,year].join('/')));
 assert.ok(!t.includes(platform==='mutawazin'?'muktasab':'mutawazin'));
 assert.equal(t.includes('IFRS 18'),frame==='full');
 assert.equal(t.includes('جسر إعادة العرض'),frame==='full'&&year==='2026');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&localStorage.length===0&&sessionStorage.length===0),true);
 }
 assert.deepEqual(issues,[]);console.log(width,'32 combinations passed, zero remote requests or page errors');await p.close();
 }
}finally{await b.close()}
