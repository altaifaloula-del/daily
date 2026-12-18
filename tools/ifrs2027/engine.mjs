// Local fixtures only. No API, persistence, journal creation endpoint or approval switch.
import {tbMatrix} from '../../gl-core.js';
import {CF_DEF,cfRule} from '../../cf-policy.js';

const activities = new Map([['trade',120000],['restaurant',90000],['branch',60000],['hall',150000]]);
const ledger = [
  ['1100','النقدية','asset'],['2200','دفعات مقدمة','liab'],
  ['4100','إيراد مبيعات','rev'],['5100','تكلفة خدمة','exp'],['5900','فائدة قرض','exp']
].map(([code,name,kind])=>({code,name,kind}));
const rules = [
  ['IFRS 18','2024','47,49,52,59–60,67,69–73,117,121–123,C1–C5'],
  ['IAS 7','2024','14,17,18,33A,34A–34D'],
  ["IFRS 15","2014","31,35,38,106"],
  ["IFRS 19","2024",'7,11–12,A1'],
  ['IAS 21','2025','41A–41B,47A,53A–53B,54A,60O–60P'],['IAS 28','2026',null]
];
export function catalogue(frame,year) {
  if(!['full','sme'].includes(frame)||![2026,2027].includes(year)) throw Error('SCOPE');
  return (frame==='full'?rules:[['IFRS for SMEs','2025','1.2,7.4,7.14–16,23.49,A1–A3,A27–A35']]).map(([standard,edition,paragraphs])=>({
    standard,edition,paragraphs,enabled:false,
    status:standard==='IFRS 15'?'مرجع قائم للعينة':standard==='IAS 21'||!paragraphs?'معلّق للتحقق من الفقرات والاعتماد التفصيلي':
      year===2026?'قبل السريان العادي':'مراجعة فقط'
  }));
}
export function sample(platform,activity,year){
  if(!['mutawazin','muktasab'].includes(platform)||!activities.has(activity)||![2026,2027].includes(year)) throw Error('SCOPE');
  const scope=platform+'/'+activity+'/'+year;
  const price=activities.get(activity)+(year===2027?10000:0);
  const advance=activity==='hall';
  const rows=[['sale','1100',advance?'2200':'4100',price],['cost','5100','1100',30000],['interest','5900','1100',2000]];
  return rows.map(([id,d,c,amount])=>({scope,id,date:year+'-06-01',lines:[
    {code:d,debit:amount,credit:0},{code:c,debit:0,credit:amount}
  ]}));
}
export function review(platform,activity,year,frame,rows=sample(platform,activity,year)){
  const standards=catalogue(frame,year);
  const expected=sample(platform,activity,year);
  // Only the three supplied synthetic events are supported. Reject unknown inputs.
  const ids=new Set();
  if(!Array.isArray(rows)||rows.length!==expected.length) throw Error('COVERAGE');
  for(const e of rows){
    const source=expected.find(x=>x.id===e.id);
    if(!source||ids.has(e.id)||e.scope!==source.scope||e.date!==source.date) throw Error('SCOPE');
    ids.add(e.id);
    if(!Array.isArray(e.lines)||e.lines.length!==2) throw Error('LINES');
    for(const [i,l] of e.lines.entries()){
      if(l.code!==source.lines[i].code) throw Error('MAPPING');
      if(![l.debit,l.credit].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=100000000)||
         (l.debit===0)===(l.credit===0)) throw Error('AMOUNT');

    }
    if(e.lines[0].debit!==e.lines[1].credit) throw Error('UNBALANCED');
    if(e.lines[0].debit!==source.lines[0].debit) throw Error('SOURCE');
  }
  const trial=tbMatrix(rows.map(e=>({...e,lines:e.lines.map(l=>({...l,debit:l.debit/100,credit:l.credit/100}))})),ledger);
  const {mD,mC}=trial.tot;
  const value=code=>Math.round(trial.rows.find(l=>l.code===code).cD*100)-Math.round(trial.rows.find(l=>l.code===code).cC*100);
  const cash=value('1100'),advance=activity==='hall'? -value('2200'):0;
  const income=advance?0:-value('4100'),cost=value('5100'),interest=value('5900');
  const result=income-cost-interest;
  if(mD!==mC||cash!==advance+result) throw Error('RECONCILIATION');
  const refs=frame==='sme'?{sale:'SMEs §23.49',cost:'تصنيف نقدي · SMEs §7.4',interest:'SMEs §7.14–15'}:
    {sale:'IFRS 15 §§31,38,106',cost:'IFRS 18 §52',interest:'IFRS 18 §§59–60 / IAS 7 §34A'};
  const trace=rows.map(e=>({ref:refs[e.id],scope:e.scope,source:e.id,halalas:e.lines[0].debit,accounts:e.lines.map(l=>l.code)}));
  const common={standards,trace,trial,cash,advance,income,cost,interest,result,official:false,postable:false};
  if(frame==='sme') {
    const policy=cfRule({...CF_DEF,fw:'sme',choice:'op'},year+'-01-01');
    if(policy.std!=='sme7'||policy.cls!=='op') throw Error('POLICY');
    return {...common,presentation:null,smeCash:{op:cash,interestPaid:interest},
      reason:'سياسة العينة تصنف الفائدة تشغيلية. تطبيق القسم 23 بأثر رجعي أو مستقبلي يحتاج قرارًا موحدًا قبل إعادة العرض وفق A27–A35.'};
  }
  // General non-financing activity only. 2026 fixture policy treats paid interest as operating.
  const policy=cfRule({...CF_DEF,fw:'full',act:'general',choice:'op',early:false},'2027-01-01');
  if(policy.cls!=='fin') throw Error('POLICY');
  const operating=income-cost;
  const flows={op:cash+interest,invest:0,finance:-interest};
  if(flows.op+flows.finance!==cash||flows.op!==operating+advance) throw Error('CASH');
  const bridge=[
    ['إيراد',income,income],['تكلفة الخدمة',-cost,-cost],
    ['فائدة ضمن التشغيل وفق فرض العينة السابق',-interest,0],['فائدة ضمن التمويل',0,-interest]
  ].map(([label,old,next])=>({label,old,next,delta:next-old}));
  if(bridge.reduce((s,x)=>s+x.delta,0)!==0||bridge.reduce((s,x)=>s+x.next,0)!==result) throw Error('BRIDGE');
  return {...common,presentation:{operating,beforeFinanceAndTax:operating,flows,bridge,
    priorCash:year===2026?{op:cash,finance:0}:null,
    basis:year===2026?'تسوية افتراضية لمقارنة 2026 عند تطبيق 2027':'عرض 2027 التجريبي',
    disclosures:['توثيق تقييم النشاط الرئيسي','حصر مقاييس الأداء المنشورة وتسوياتها','إثبات أهلية التابعة واختيارها قبل أي تخفيض','مراجعة العقد وتوقيت انتقال السيطرة']}};
}

// IFRS 19.7: screen only, with evidence assessed at period end.
export function screen19({subsidiary,publicAccountability,parentPublicIFRS}={}){
  if(subsidiary===false||publicAccountability===true||parentPublicIFRS===false)return 'ineligible';
  return subsidiary===true&&publicAccountability===false&&parentPublicIFRS===true?'candidate':'unknown';
}
