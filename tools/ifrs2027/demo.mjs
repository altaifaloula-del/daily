import {review} from './engine.mjs';
const el=id=>document.getElementById(id);
const money=v=>new Intl.NumberFormat('ar-SA-u-nu-latn',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v/100);
function draw(){
 const out=el('out');
 out.replaceChildren();
 const add=(tag,text,parent=out)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
 const table=(title,headers,rows)=>{
  add('h2',title);
  const t=add('table','',add('div',''));
  [headers,...rows].forEach((r,i)=>{const tr=add('tr','',t);r.forEach(v=>add(i?'td':'th',v,tr))});
 };
 try{
  const r=review(el('p').value,el('a').value,Number(el('y').value),el('f').value);
  add('h2','نتيجة العينة · '+money(r.result)+' ر.س');
  add('p','النقدية '+money(r.cash)+' = دفعات مقدمة '+money(r.advance)+' + نتيجة الفترة '+money(r.result));
  add('p',r.advance?'عربون قاعة قبل تقديم الخدمة. لا دليل على الوفاء بعد.':'بيع مكتمل التسليم في العينة. لا يشمل عقودًا مركبة.');
  table('ميزان المراجعة بالريال',['الحساب','مدين','دائن'],[...r.trial.rows.map(x=>[x.code+' · '+x.name,money(x.mD*100),money(x.mC*100)]),['الحركة',money(r.trial.tot.mD*100),money(r.trial.tot.mC*100)]]);
  const s=r.presentation;
  if(s){
   add('h2',s.basis);
   add('p','التشغيلي '+money(s.operating)+' · قبل التمويل والزكاة وضرائب الدخل '+money(s.beforeFinanceAndTax)+' · بعد التمويل '+money(r.result));
   if(s.priorCash) table('جسر إعادة العرض دون تعديل الدفتر',['البند','افتراض سابق','إعادة العرض','الفرق'],s.bridge.map(x=>[x.label,...[x.old,x.next,x.delta].map(money)]));
   table('حركة النقدية',['السياسة','تشغيل','استثمار','تمويل','الصافي'],[...(s.priorCash?[['سابقة',money(s.priorCash.op),'0','0',money(r.cash)]]:[]),['مقترحة',money(s.flows.op),'0',money(s.flows.finance),money(r.cash)]]);
   add('h2','إفصاحات بانتظار الأدلة');s.disclosures.forEach(d=>add('p','• '+d));
  }else {add('p',r.reason);add('p','صافي التشغيل '+money(r.smeCash.op)+' · منه فائدة مدفوعة '+money(r.smeCash.interestPaid));}
  table('بوابات المعايير · التفعيل محظور',['الإصدار','الفقرات','الحالة'],r.standards.map(x=>[x.standard+' · '+x.edition,x.paragraphs||'قيد التحقق',x.status]));
  table('أثر الحسابات · الجلسة الحالية',['النطاق','المصدر','المرجع','مدين ← دائن','المبلغ'],r.trace.map(x=>[x.scope,x.source,x.ref,x.accounts.join(' ← '),money(x.halalas)]));
 }catch{out.replaceChildren();add('p','توقفت المعاينة لتعذر التحقق من البيانات أو التسوية.')}
}
document.querySelectorAll('select').forEach(e=>e.addEventListener('change',draw));draw();
