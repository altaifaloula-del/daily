/* v56.92 «واجهة العمل v2» الدفعة 2 (spec §7): سندات القبض والصرف والمقاصّة والتحويل داخل «الخزينة والترحيل».
   عرض فقط فوق ops.cashVouchers القائمة — كل إجراء يفتح نافذة/مسار الشاشة القائمة نفسه في mods/acct/CashVouchers.jsx
   (acts(v) تُبنى هناك بشروط الجدول القديم حرفيًا، و«جديد» يفتح نافذة السند القائمة نفسها). لا كتابة ولا حقل ولا حالة جديدة. معطّل افتراضيًا (org.uiShell.v2). */
import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { money, today } from '../../App.jsx';
import { FIN_ST, FIN_ORDER, finState, cvStepsOf, CV_KINDS, CV_PT, CV_PM, cvPtOf, cvAllocSum, cvPayMonth, withinDays, inMonth, applySearch, recChatter, finApprBy } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt, NewMenu } from './ShellV2.jsx';

const ym = (d) => String(d || '').slice(0, 7);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** list = ops.cashVouchers · fname(code) اسم الحساب النقدي · acts(v) ⇒ [{ k, ar, en, pri, on }] · newMenu ⇒ بنود «جديد» · onXlsx: تصدير Excel القائم · dims: { dept(id), proj(id) } */
/* v56.98 (§11.2): ccOf(v) ⇒ { id, name } مركز التكلفة لسندي القبض والصرف أو null — يُمرَّر فقط والمفتاح org.jeMemo.lineCc مشغّل (وإلا كما كان حرفيًا) */
export function CvApp({ me, pulse, list, fname, acts, newMenu, onXlsx, canAudit, dims, ccOf }) {
  const td = today();
  const rows = useMemo(() => (list || []).map(v => ({ ...v, _st: finState(v), _pt: cvPtOf(v), _al: cvAllocSum(v) }))
    .sort((a, b) => String(b.date + b.at).localeCompare(String(a.date + a.at))), [list]);   // ترتيب الشاشة القائمة
  const kL = (k) => (CV_KINDS[k] ? L(CV_KINDS[k].ar, CV_KINDS[k].en) : k);
  const ptL = (r) => (CV_PT[r._pt] ? L(CV_PT[r._pt][0], CV_PT[r._pt][1]) : '');
  // مراجعة التصميم (v56.90): السهم يتبع اتجاه الواجهة — «من ← إلى» بالعربية و«from → to» بالإنجليزية
  const partyTxt = (r) => (r.kind === 'tv' ? fname(r.fund) + L(' ← ', ' → ') + fname(r.toFund) : r.kind === 'ov' ? (r.supName || '') + ' ⇄ ' + (r.custName || '') : ((r.party || {}).name || ''));
  const defs = useMemo(() => ({
    fields: { no: r => [r.no, r.ref, ...((r.alloc || []).map(x => x.no))].filter(Boolean).join(' '), party: r => partyTxt(r), note: r => [r.note, r.by].filter(Boolean).join(' ') },
    fieldsMeta: { no: { ar: 'رقم السند أو المرجع أو الفاتورة', en: 'Voucher, reference or invoice no.' }, party: { ar: 'الجهة', en: 'Party' }, note: { ar: 'البيان أو المُعِد', en: 'Description or preparer' } },
    filters: [
      { id: 'recent', grp: 'dt', ar: 'آخر 30 يومًا', en: 'Last 30 days', test: r => withinDays(r.date, td, 30) },
      { id: 'thism', grp: 'dt', ar: 'هذا الشهر', en: 'This month', test: r => inMonth(r.date, td) },
      ...Object.keys(CV_KINDS).map(k => ({ id: 'k_' + k, grp: 'kd', ar: CV_KINDS[k].ar, en: CV_KINDS[k].en, test: r => r.kind === k })),
      { id: 'pending', grp: 'st', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', test: r => r._st === 'pending' },
      { id: 'posted', grp: 'st', ar: 'مرحّلة', en: 'Posted', test: r => r._st === 'posted' },
      { id: 'rejwd', grp: 'st', ar: 'مرفوضة أو مسحوبة', en: 'Rejected or withdrawn', test: r => r._st === 'rejected' || r._st === 'withdrawn' },
      { id: 'rvm', grp: 'km', ar: 'قبض مرحّل هذا الشهر', en: 'Posted receipts this month', test: r => r.kind === 'rv' && r._st === 'posted' && inMonth(r.date, td) },
      { id: 'pvm', grp: 'km', ar: 'صرف مرحّل هذا الشهر', en: 'Posted payments this month', test: r => r.kind === 'pv' && r._st === 'posted' && inMonth(r.date, td) },
      { id: 'alloc', grp: 'fl', ar: 'موزّعة على فواتير', en: 'Allocated to invoices', test: r => (r.alloc || []).length > 0 },
      { id: 'wht', grp: 'fl', ar: 'عليها استقطاع', en: 'With withholding tax', test: r => (Number(r.whtAmt) || 0) > 0 },
    ],
    groups: [{ id: 'kd', ar: 'النوع', en: 'Type' }, { id: 'pt', ar: 'نوع الجهة', en: 'Party type' }, { id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'mo', ar: 'الشهر', en: 'Month' },
      ...(ccOf ? [{ id: 'cc', ar: 'مركز التكلفة', en: 'Cost center' }] : [])],
  }), [td, fname, !!ccOf]);
  const groupBy = {
    kd: r => ({ k: r.kind, ar: (CV_KINDS[r.kind] || {}).ar || r.kind, en: (CV_KINDS[r.kind] || {}).en || r.kind }),
    pt: r => ({ k: r._pt || '_', ar: (CV_PT[r._pt] || ['—'])[0], en: (CV_PT[r._pt] || ['—', '—'])[1] }),
    st: r => ({ k: r._st, ...FIN_ST[r._st] }),
    mo: r => ({ k: ym(r.date), ar: ym(r.date) || '—', en: ym(r.date) || '—' }),
    ...(ccOf ? { cc: r => { const c = ccOf(r); return c ? { k: c.id || '_hq', ar: c.name, en: c.id ? c.name : 'Head office' } : { k: '_na', ar: 'بلا مركز (تحويل أو مقاصّة)', en: 'No cost center (transfer or offset)' }; } } : {}),
  };
  // س4: الافتراضي «آخر 30 يومًا» (الشاشة القائمة بلا حد تاريخ) — والمفضلة الافتراضية على الجهاز تغلبه (س5)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'cv', defs, initSt: { facets: [], flt: ['recent'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => kL(r.kind) + ' ' + (r.no || '—');
  const kB = (r) => <span className={'badge ' + ((CV_KINDS[r.kind] || {}).badge || 'b-dim')} data-shv-cvkind={r.kind}>{kL(r.kind)}</span>;
  const stB = (r) => <StBadge m={FIN_ST} k={r._st} />;
  const net = (r) => ((Number(r.whtAmt) || 0) > 0 ? <span className="shv-dim" dir={L('rtl', 'ltr')} data-shv-wht>{L('استقطاع ', 'WHT ')}<Ltr>{money(r.whtAmt)}</Ltr>{L(' · صافٍ ', ' · net ')}<Ltr>{money(r2(r.amount - r.whtAmt))}</Ltr></span> : null);
  const cols = [
    { k: 'no', ar: 'رقم السند', en: 'Voucher no.', render: r => <span className="shv-no"><span className="shv-code"><Ltr>{r.no || '—'}</Ltr></span><small className="shv-code"><Ltr data-shv-date>{r.date || '—'}</Ltr></small></span> },
    { k: 'kd', ar: 'النوع', en: 'Type', render: r => <span className="shv-stc">{kB(r)}{r._st !== 'posted' ? stB(r) : null}</span> },
    { k: 'party', ar: 'الجهة', en: 'Party', render: r => <span><bdi>{partyTxt(r)}</bdi><small className="shv-dim shv-sub">{ptL(r)}{(r.alloc || []).length ? <> · <Ltr>{r.alloc.map(x => x.no).join(', ')}</Ltr></> : null}</small></span> },
    { k: 'by', ar: 'أعدّه', en: 'Prepared by', hideM: true, render: r => <span className="shv-dim"><bdi>{r.by || '—'}</bdi></span> },
    // لا مجموع للعمود: القائمة تخلط القبض والصرف والمقاصّة والتحويل، فجمعها بلا معنى محاسبي
    { k: 'amt', ar: 'المبلغ', en: 'Amount', num: true, render: r => <span><span className="shv-strong">{money(r.amount)}</span>{net(r) ? <small className="shv-sub">{net(r)}</small> : null}</span> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r.no || '—'}</Ltr></span>{r._st !== 'posted' ? stB(r) : kB(r)}</span>
    <span className="shv-cards"><bdi>{partyTxt(r)}</bdi></span>
    <span className="shv-cardm"><span className="num shv-strong"><Ltr>{money(r.amount)}</Ltr></span><span className="shv-dim">{ptL(r)}</span></span>
    {net(r) ? <span className="shv-cardf">{net(r)}</span> : null}
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{r.date || '—'}</Ltr></span><span className="shv-dim"><bdi>{r.by || ''}</bdi></span></span>
  </>);
  const title = L('سندات القبض والصرف', 'Receipt & payment vouchers');
  const info = <InfoTip title={title}><p>{L('سند القبض والصرف على عميل أو مورد (مع التوزيع على فواتيره المفتوحة)، أو أي حساب في الدليل، أو موظف (سلفة أو عهدة)؛ والمقاصّة بين ذمم جهة هي عميل ومورد معًا؛ والتحويل بين الخزينة والبنوك. ترقيم RV/PV/OV/TV.',
    'Receipt and payment vouchers against a customer or supplier (allocated to their open invoices), any chart account, or an employee (advance or custody); offsets between the balances of a party that is both customer and supplier; and transfers between the treasury and banks. Numbered RV/PV/OV/TV.')}</p></InfoTip>;
  const newEl = <NewMenu items={newMenu} />;

  /* ---------- النموذج ---------- */
  if (rec) {
    const S = cvStepsOf(rec);
    const orig = (list || []).find(v => v.id === rec.id) || rec;   // الإجراءات تعمل على السجل الأصلي (بلا حقول العرض _*)
    const A = (acts(orig) || []).filter(Boolean);
    const log = recChatter('cv', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id] });
    const extra = <>
      {S.exc === 'rejected' && <span className="badge b-rose" data-shv-exc="rejected">{L('مرفوض', 'Rejected')}{rec.rejectReason ? <> — <bdi>{rec.rejectReason}</bdi></> : null}</span>}
      {S.exc === 'withdrawn' && <span className="badge b-dim" data-shv-exc="withdrawn">{L('مسحوب', 'Withdrawn')}</span>}
      {rec.selfPosted && <span className="badge b-sky" data-shv-flag="self">{L('رحّله المالك بنفسه', 'Posted directly by the owner')}</span>}
      {finApprBy(rec) ? <span className="shv-dim" data-shv-apprby>{L('اعتمده: ', 'Approved by: ')}<bdi>{finApprBy(rec)}</bdi></span> : null}
    </>;
    const status = S.steps ? <StatusBar steps={S.steps} extra={extra} /> : <span className="shv-sbw" data-shv-nostatus>{rec._st === 'other' ? <span className="badge b-dim" data-shv-st="other">{L('غير مرحّل', 'Not posted')} · <bdi>{String(rec.status)}</bdi></span> : <span className="badge b-mint" data-shv-st="posted">{L('مسجّل ومرحّل', 'Recorded & posted')}</span>}{extra}</span>;
    const al = rec.alloc || []; const onAcc = r2(rec.amount - rec._al);
    const fundF = rec.kind === 'tv' ? [{ ar: 'من حساب', en: 'From account', v: <bdi>{fname(rec.fund)}</bdi> }, { ar: 'إلى حساب', en: 'To account', v: <bdi>{fname(rec.toFund)}</bdi> }]
      : rec.kind === 'ov' ? [{ ar: 'المورد', en: 'Supplier', v: <bdi>{rec.supName}</bdi> }, { ar: 'العميل', en: 'Customer', v: <bdi>{rec.custName}</bdi> }]
        : [{ ar: rec.kind === 'rv' ? 'إلى حساب' : 'من حساب', en: rec.kind === 'rv' ? 'To account' : 'From account', v: rec.fund ? <bdi>{fname(rec.fund)}</bdi> : null },
          rec.pm && { ar: 'طريقة الدفع', en: 'Payment method', v: CV_PM[rec.pm] ? L(CV_PM[rec.pm][0], CV_PM[rec.pm][1]) : <bdi>{rec.pm}</bdi> }];
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'سندات القبض والصرف', en: 'Receipt & payment vouchers', onClick: () => setRecId(null) }, { ar: rec.no || '—', en: rec.no || '—' }]}
        primary={newEl} pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={A} status={status} chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{kB(rec)} <span className="shv-dim">{ptL(rec)}</span></div><h2 id="shv-rec-title" className="num" tabIndex={-1}><Ltr>{rec.no || '—'}</Ltr></h2><div className="shv-sup"><bdi>{partyTxt(rec)}</bdi></div></div>
          <div className="shv-big"><span>{L('المبلغ', 'Amount')}</span><b className="num"><Ltr>{money(rec.amount)}</Ltr></b></div>
        </div>
        {(Number(rec.whtAmt) || 0) > 0 && <div className="shv-flags" data-shv-flags><span className="badge b-amber" data-shv-flag="wht">{L('ضريبة استقطاع ', 'Withholding tax ')}<Ltr>{(rec.whtRate != null ? rec.whtRate + '% = ' : '') + money(rec.whtAmt)}</Ltr>{L(' · الصافي المدفوع ', ' · net paid ')}<Ltr>{money(r2(rec.amount - rec.whtAmt))}</Ltr></span></div>}
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'التاريخ', en: 'Date', v: <span className="num"><Ltr data-shv-date>{rec.date || '—'}</Ltr></span> },
            ...fundF,
            rec.ref && { ar: 'المرجع', en: 'Reference', v: <span className="num"><Ltr>{rec.ref}</Ltr></span> },
          ]} />
          <FieldGrid fields={[
            { ar: 'أعدّه', en: 'Prepared by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
            { ar: 'الحالة', en: 'Status', v: stB(rec) },
            rec.note && { ar: 'البيان', en: 'Description', v: <bdi>{rec.note}</bdi> },
            ccOf && ccOf(rec) && { ar: 'مركز التكلفة', en: 'Cost center', v: ccOf(rec).id ? <bdi data-shv-cvcc>{ccOf(rec).name}</bdi> : <span data-shv-cvcc>{L('المركز الرئيسي', 'Head office')}</span> },
            rec.empPurpose && { ar: 'الغرض', en: 'Purpose', v: rec.empPurpose === 'advance' ? L('سلفة تُستقطع من الراتب', 'Advance deducted from salary') : L('عهدة', 'Custody') },
            rec.deptId && dims && dims.dept && { ar: 'القسم', en: 'Department', v: <bdi>{dims.dept(rec.deptId)}</bdi> },
            rec.projectId && dims && dims.proj && { ar: 'المشروع', en: 'Project', v: <bdi>{dims.proj(rec.projectId)}</bdi> },
          ]} />
        </div>
        {al.length > 0 && <div className="shv-lines" data-shv-alloc><h3>{L('التوزيع على الفواتير', 'Allocation to invoices')}</h3><div className="tw"><table className="shv-tb sm">
          <thead><tr><th scope="col">{L('الفاتورة', 'Invoice')}</th><th scope="col" className="num">{L('المبلغ الموزَّع', 'Allocated')}</th></tr></thead>
          <tbody>{al.map((x, k) => <tr key={k} data-shv-line><td className="num"><Ltr>{x.no || x.id}</Ltr></td><td className="num">{money(x.amount)}</td></tr>)}</tbody></table></div></div>}
        <dl className="shv-tot">
          {al.length > 0 && <div><dt>{L('الموزَّع على الفواتير', 'Allocated to invoices')}</dt><dd className="num">{money(rec._al)}</dd></div>}
          {al.length > 0 && <div><dt>{L('على الحساب', 'On account')}</dt><dd className="num">{money(Math.max(0, onAcc))}</dd></div>}
          <div className="r"><dt>{L('المبلغ', 'Amount')}</dt><dd className="num">{money(rec.amount)}</dd></div></dl>
      </RecordForm>);
  }

  /* ---------- المؤشرات (س2) — كل مؤشر يطبّق مرشحه، والنقرة الثانية تلغيه ---------- */
  const P = rows.filter(r => r._st === 'pending'), RV = rows.filter(r => r.kind === 'rv' && r._st === 'posted' && inMonth(r.date, td)), PVT = cvPayMonth(rows, td), PV = PVT.rows, X = rows.filter(r => r._st === 'rejected' || r._st === 'withdrawn');
  const tot = (A0) => money(A0.reduce((t, r) => t + (Number(r.amount) || 0), 0));
  const kpis = <KpiStrip label={L('مؤشرات سندات القبض والصرف', 'Receipt & payment voucher indicators')} items={[
    { id: 'pending', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', value: String(P.length), tone: 'amber', sub: { n: tot(P), ar: 'ر.س · لا أثر لها قبل الاعتماد', en: 'SAR · no effect before approval' }, ...kpiFlt(st, setSt, 'pending') },
    { id: 'rvm', ar: 'قبض مرحّل هذا الشهر', en: 'Posted receipts this month', value: tot(RV), tone: 'brass', sub: { n: RV.length, ar: 'سند قبض', en: 'receipt vouchers' }, ...kpiFlt(st, setSt, 'rvm') },
    { id: 'pvm', ar: 'صرف مرحّل هذا الشهر', en: 'Posted payments this month', value: tot(PV), tone: 'rose', sub: { n: PV.length, ar: 'سند صرف (بالإجمالي قبل الاستقطاع)', en: 'payment vouchers (gross, before withholding)' },
      sub2: { ar: 'الصافي المدفوع', en: 'net paid', n: money(PVT.net) }, ...kpiFlt(st, setSt, 'pvm') },
    { id: 'rejwd', ar: 'مرفوضة أو مسحوبة', en: 'Rejected or withdrawn', value: String(X.length), tone: 'sky', sub: { ar: 'سند بلا أثر', en: 'vouchers with no effect' }, ...kpiFlt(st, setSt, 'rejwd') },
  ]} />;
  const emptyAll = <><b>{L('لا سندات بعد.', 'No vouchers yet.')}</b><p>{L('أصدر سند قبض أو صرف من «جديد».', 'Issue a receipt or payment voucher with «New».')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'سندات القبض والصرف', en: 'Receipt & payment vouchers' }} info={info} newMenu={newMenu} defs={defs} kpis={kpis}
    more={[onXlsx && { ar: 'تصدير Excel', en: 'Export to Excel', icon: Download, onClick: onXlsx, data: 'data-shv-xlsx' }]}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} kbBy="kd" stOrder={FIN_ORDER} stMeta={{ ...FIN_ST, rejected: { ...FIN_ST.rejected, opt: true }, withdrawn: { ...FIN_ST.withdrawn, opt: true }, other: { ...FIN_ST.other, opt: true } }}
    nameOf={nameOf} headSum={null} emptyAll={emptyAll} />;
}
