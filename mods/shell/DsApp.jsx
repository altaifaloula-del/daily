/* v56.92 «واجهة العمل v2» الدفعة 2 (spec §7): أوامر الصرف من الخزينة داخل «الخزينة والترحيل».
   عرض فقط فوق ops.disbursements القائمة — كل إجراء يفتح نافذة/مسار الشاشة القائمة نفسه في mods/acct/Treasury.jsx
   (acts(x) تُبنى هناك بشروط الجدول القديم حرفيًا: decideDs/handDs/recDs، و«أمر صرف جديد» = DisbursementForm القائمة). لا كتابة ولا حقل ولا حالة جديدة. معطّل افتراضيًا. */
import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { money, today } from '../../App.jsx';
import { TX } from '../../i18n.js';
import { FIN_ST, FIN_ORDER, finState, dsStepsOf, DS_METHOD, withinDays, inMonth, applySearch, recChatter, finApprBy } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt } from './ShellV2.jsx';

const ym = (d) => String(d || '').slice(0, 7);
/** بند الصرف من قائمة الشاشة القائمة الثابتة (DisbursementForm) — يُعرض بترجمته القائمة في الواجهة الإنجليزية */
const catL = (c) => TX(c || '');

/** list = ops.disbursements · info(x) ⇒ { postD: dsPostDate, unrec: dsPreOpenItem } (دوال App.jsx القائمة) · acts(x) ⇒ [{ k, ar, en, pri, on }]
    onNew: نافذة «أمر صرف جديد» القائمة · bal: { balance, pendCash } كما تحسبها الشاشة القائمة · onLedger: يفتح «كشف حركة الخزينة» */
export function DsApp({ me, pulse, list, info, acts, onNew, bal, onLedger, canAudit }) {
  const td = today();
  const rows = useMemo(() => (list || []).map(x => { const I = info(x) || {}; return { ...x, _st: finState(x), _postD: I.postD || x.date, _unrec: !!I.unrec }; })
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))), [list, info]);   // ترتيب الشاشة القائمة
  const mL = (m) => (DS_METHOD[m] ? L(DS_METHOD[m][0], DS_METHOD[m][1]) : (m || '—'));
  const defs = useMemo(() => ({
    fields: { ben: r => r.beneficiary, cat: r => [r.category, catL(r.category)].join(' '), ref: r => [r.reference, r.by].filter(Boolean).join(' ') },
    fieldsMeta: { ben: { ar: 'المستفيد', en: 'Beneficiary' }, cat: { ar: 'بند الصرف', en: 'Disbursement item' }, ref: { ar: 'المرجع أو المُنشئ', en: 'Reference or creator' } },
    filters: [
      { id: 'recent', grp: 'dt', ar: 'آخر 30 يومًا', en: 'Last 30 days', test: r => withinDays(r.date, td, 30) },
      { id: 'thism', grp: 'dt', ar: 'هذا الشهر', en: 'This month', test: r => inMonth(r.date, td) },
      { id: 'pending', grp: 'st', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', test: r => r._st === 'pending' },
      { id: 'posted', grp: 'st', ar: 'مرحّلة', en: 'Posted', test: r => r._st === 'posted' },
      { id: 'rejwd', grp: 'st', ar: 'مرفوضة أو مسحوبة', en: 'Rejected or withdrawn', test: r => r._st === 'rejected' || r._st === 'withdrawn' },
      { id: 'postm', grp: 'km', ar: 'مرحّلة بتاريخ قيد هذا الشهر', en: 'Posted with an entry date this month', test: r => r._st === 'posted' && inMonth(r._postD, td) },
      { id: 'unrec', grp: 'fl', ar: 'سُلِّم نقده ولم يُسترد', en: 'Cash handed, not recovered', test: r => r._unrec && r.status !== 'pending' },
      ...Object.keys(DS_METHOD).map(m => ({ id: 'm_' + m, grp: 'mt', ar: DS_METHOD[m][0], en: DS_METHOD[m][1], test: r => r.method === m })),
    ],
    groups: [{ id: 'cat', ar: 'بند الصرف', en: 'Disbursement item' }, { id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'mt', ar: 'الطريقة', en: 'Method' }, { id: 'mo', ar: 'الشهر', en: 'Month' }],
  }), [td]);
  const groupBy = {
    cat: r => ({ k: r.category || '_', ar: r.category || '—', en: catL(r.category) || '—' }),
    st: r => ({ k: r._st, ...FIN_ST[r._st] }),
    mt: r => ({ k: r.method || '_', ar: (DS_METHOD[r.method] || [r.method || '—'])[0], en: (DS_METHOD[r.method] || [r.method || '—', r.method || '—'])[1] }),
    mo: r => ({ k: ym(r.date), ar: ym(r.date) || '—', en: ym(r.date) || '—' }),
  };
  // س4: الافتراضي «آخر 30 يومًا» (الشاشة القائمة بلا حد تاريخ) — والمفضلة الافتراضية على الجهاز تغلبه (س5)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'ds', defs, initSt: { facets: [], flt: ['recent'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => L('أمر صرف ', 'Disbursement order ') + (r.beneficiary || '') + ' — ' + (r.date || '');
  const stB = (r) => <StBadge m={FIN_ST} k={r._st} />;
  /** الوسوم القائمة في عمود «أمر الصرف» بالشاشة القديمة — ظاهرة دائمًا (تمس النقد والقيد) */
  const flags = (r) => <>
    {r.status === 'pending' && r.cashAt ? <span className="badge b-rose" data-shv-flag="handed">{L('سُلِّم النقد ', 'Cash handed ')}<Ltr>{r.cashAt}</Ltr></span> : null}
    {r.selfPosted ? <span className="badge b-sky" data-shv-flag="self">{L('رحّله المالك بنفسه', 'Posted directly by the owner')}</span> : null}
    {r.lateAppr ? <span className="badge b-amber" data-shv-flag="late">{L('اعتماد لاحق — سُلِّم النقد ', 'Late approval — cash handed ')}<Ltr>{r.cashAt || ''}</Ltr></span> : null}
    {r._unrec && r.status !== 'pending' ? <span className="badge b-rose" data-shv-flag="unrec">{L('سُلِّم نقده ولم يُسترد', 'Cash handed, not recovered')}</span> : null}
    {r.dsRoute === 'blocked' ? <span className="badge b-amber" data-shv-flag="blocked">{L('يحتاج مراجعة', 'Needs review')}</span> : null}
  </>;
  const hasFlags = (r) => (r.status === 'pending' && r.cashAt) || r.selfPosted || r.lateAppr || (r._unrec && r.status !== 'pending') || r.dsRoute === 'blocked';
  /** مراجعة التصميم (spec §7.2): الوسوم نفسها نصًا ظاهرًا في سطر فرعي بصف القائمة — بالأهمية (ما يمس النقد أولًا)، والتحذير بنبرة تحذير
      والمعلوماتي محايد؛ لا معنى في title وحده */
  const flagLine = (r) => [
    r._unrec && r.status !== 'pending' && <span key="unrec" className="shv-late" data-shv-flagtx="unrec">{L('سُلِّم نقده ولم يُسترد', 'Cash handed, not recovered')}</span>,
    r.status === 'pending' && r.cashAt && <span key="handed" className="shv-late" data-shv-flagtx="handed">{L('سُلِّم النقد ', 'Cash handed ')}<Ltr>{r.cashAt}</Ltr></span>,
    r.dsRoute === 'blocked' && <span key="blocked" className="shv-late" data-shv-flagtx="blocked">{L('يحتاج مراجعة', 'Needs review')}</span>,
    r.lateAppr && <span key="late" className="shv-dim" data-shv-flagtx="late">{L('اعتماد لاحق — سُلِّم النقد ', 'Late approval — cash handed ')}<Ltr>{r.cashAt || ''}</Ltr></span>,
    r.selfPosted && <span key="self" className="shv-dim" data-shv-flagtx="self">{L('رحّله المالك بنفسه', 'Posted directly by the owner')}</span>,
  ].filter(Boolean).reduce((a, x, i) => (i ? [...a, <span key={'s' + i} className="shv-dim"> · </span>, x] : [x]), []);
  const cols = [
    { k: 'dt', ar: 'التاريخ', en: 'Date', render: r => <span className="shv-no"><span className="shv-code"><Ltr data-shv-date>{r.date || '—'}</Ltr></span>{r.reference ? <small className="shv-code"><Ltr>{r.reference}</Ltr></small> : null}</span> },
    { k: 'cat', ar: 'البند', en: 'Item', render: r => <span><bdi>{catL(r.category) || '—'}</bdi><small className="shv-dim shv-sub"><bdi>{r.beneficiary || ''}</bdi></small></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: r => <span><span className="shv-stc">{stB(r)}</span>{hasFlags(r) ? <small className="shv-sub" data-shv-flagline>{flagLine(r)}</small> : null}</span> },
    { k: 'mt', ar: 'الطريقة', en: 'Method', hideM: true, render: r => <span className="badge b-dim">{mL(r.method)}</span> },
    { k: 'by', ar: 'المُنشئ', en: 'Created by', hideM: true, render: r => <span className="shv-dim"><bdi>{r.by || '—'}</bdi></span> },
    // لا مجموع للعمود: القائمة تخلط المعلّق والمرفوض بالمرحّل
    { k: 'amt', ar: 'المبلغ', en: 'Amount', num: true, render: r => <span className="shv-strong">{money(r.amount)}</span> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{money(r.amount)}</Ltr></span>{stB(r)}</span>
    <span className="shv-cards"><bdi>{r.beneficiary || '—'}</bdi></span>
    <span className="shv-cardm"><span className="shv-dim"><bdi>{catL(r.category)}</bdi></span><span className="shv-dim">{mL(r.method)}</span></span>
    {hasFlags(r) ? <span className="shv-cardf">{flags(r)}</span> : null}
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{r.date || '—'}</Ltr></span><span className="shv-dim"><bdi>{r.by || ''}</bdi></span></span>
  </>);
  const title = L('أوامر الصرف من الخزينة', 'Treasury disbursement orders');
  const info0 = <InfoTip title={title}><p>{L('أمر الصرف يُخصم من رصيد الخزينة عند ترحيله. مع ضوابط أوامر الصرف يُنشأ «بانتظار الاعتماد» ويعتمده غير منشئه، ولا يُخصم قبل اعتماده.',
    'A disbursement order is deducted from the treasury balance when posted. With disbursement controls on, it is created «awaiting approval», approved by someone other than its creator, and not deducted before approval.')}</p></InfoTip>;
  const newEl = onNew ? <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('أمر صرف جديد', 'New disbursement order')}</button> : null;

  /* ---------- النموذج ---------- */
  if (rec) {
    const S = dsStepsOf(rec);
    const orig = (list || []).find(x => x.id === rec.id) || rec;   // الإجراءات على السجل الأصلي (بلا حقول العرض _*)
    const A = (acts(orig) || []).filter(Boolean);
    const log = recChatter('ds', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id] });
    const extra = <>
      {S.exc === 'rejected' && <span className="badge b-rose" data-shv-exc="rejected">{L('مرفوض', 'Rejected')}{rec.rejectReason ? <> — <bdi>{rec.rejectReason}</bdi></> : null}</span>}
      {S.exc === 'withdrawn' && <span className="badge b-dim" data-shv-exc="withdrawn">{L('مسحوب', 'Withdrawn')}</span>}
      {finApprBy(rec) ? <span className="shv-dim" data-shv-apprby>{L('اعتمده: ', 'Approved by: ')}<bdi>{finApprBy(rec)}</bdi></span> : null}
    </>;
    const status = S.steps ? <StatusBar steps={S.steps} extra={extra} /> : <span className="shv-sbw" data-shv-nostatus>{rec._st === 'other' ? <span className="badge b-dim" data-shv-st="other">{L('غير مرحّل', 'Not posted')} · <bdi>{String(rec.status)}</bdi></span> : <span className="badge b-mint" data-shv-st="posted">{L('مسجّل ومرحّل', 'Recorded & posted')}</span>}{extra}</span>;
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'أوامر الصرف', en: 'Disbursement orders', onClick: () => setRecId(null) }, { ar: rec.beneficiary || rec.date || '—', en: rec.beneficiary || rec.date || '—' }]}
        primary={newEl} pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={A} status={status} chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{L('أمر صرف من الخزينة', 'Treasury disbursement order')} · <bdi>{catL(rec.category)}</bdi></div><h2 id="shv-rec-title" tabIndex={-1}><bdi>{rec.beneficiary || '—'}</bdi></h2>
            <div className="shv-sup num"><Ltr>{rec.date || ''}</Ltr></div></div>
          <div className="shv-big"><span>{L('المبلغ', 'Amount')}</span><b className="num"><Ltr>{money(rec.amount)}</Ltr></b></div>
        </div>
        {hasFlags(rec) ? <div className="shv-flags" data-shv-flags>{flags(rec)}</div> : null}
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'تاريخ الصرف', en: 'Disbursement date', v: <span className="num"><Ltr data-shv-date>{rec.date || '—'}</Ltr></span> },
            { ar: 'بند الصرف', en: 'Disbursement item', v: <bdi>{catL(rec.category)}</bdi> },
            { ar: 'المستفيد', en: 'Beneficiary', v: <bdi>{rec.beneficiary}</bdi> },
            rec.reference && { ar: 'المرجع', en: 'Reference', v: <span className="num"><Ltr>{rec.reference}</Ltr></span> },
          ]} />
          <FieldGrid fields={[
            { ar: 'طريقة الصرف', en: 'Method', v: mL(rec.method) },
            rec.fundAcc && { ar: 'من البنك', en: 'From bank', v: <span className="num"><Ltr>{rec.fundAcc}</Ltr></span> },
            rec.postDate && rec.postDate !== rec.date && { ar: 'قُيِّد بتاريخ الاعتماد', en: 'Entered on the approval date', v: <span className="num"><Ltr>{rec.postDate}</Ltr></span> },
            rec.acc && { ar: 'حساب البند', en: 'Item account', v: <span className="num"><Ltr>{rec.acc}</Ltr></span> },
            rec.recAt && { ar: 'استُرد', en: 'Recovered', v: <span className="num"><Ltr>{rec.recAt}</Ltr></span> },
            { ar: 'المُنشئ', en: 'Created by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
          ]} />
        </div>
        <dl className="shv-tot"><div className="r"><dt>{L('المبلغ', 'Amount')}</dt><dd className="num">{money(rec.amount)}</dd></div></dl>
      </RecordForm>);
  }

  /* ---------- المؤشرات (س2) ---------- */
  const P = rows.filter(r => r._st === 'pending'), M = rows.filter(r => r._st === 'posted' && inMonth(r._postD, td)), X = rows.filter(r => r._st === 'rejected' || r._st === 'withdrawn'), U = rows.filter(r => r._unrec && r.status !== 'pending');
  const tot = (A0) => money(A0.reduce((t, r) => t + (Number(r.amount) || 0), 0));
  const B = bal || {};
  const kpis = <KpiStrip label={L('مؤشرات أوامر الصرف', 'Disbursement order indicators')} items={[
    // رصيد الخزينة كما في الشكل القديم حرفيًا (الوارد ناقص المنصرف)؛ النقر يفتح «كشف حركة الخزينة» (لا مرشح)
    { id: 'bal', nav: true, ar: 'رصيد الخزينة الرئيسية', en: 'Main treasury balance', value: money(B.balance || 0), tone: 'brass', onClick: onLedger,
      sub: (B.pendCash || 0) > 0 ? { n: money((B.balance || 0) - B.pendCash), ar: 'المتاح بعد المعلّق', en: 'available after pending' } : { ar: 'الوارد ناقص المنصرف', en: 'inflow minus outflow' } },
    { id: 'pending', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', value: String(P.length), tone: 'amber', sub: { n: tot(P), ar: 'ر.س · لا يُخصم قبل الاعتماد إلا ما سُلِّم نقده', en: 'SAR · not deducted before approval, except cash already handed' }, ...kpiFlt(st, setSt, 'pending') },
    { id: 'postm', ar: 'مرحّلة هذا الشهر', en: 'Posted this month', value: tot(M), tone: 'rose', sub: { n: M.length, ar: 'أمر بتاريخ قيد هذا الشهر', en: 'orders with an entry date this month' },
      sub2: { ar: 'كل طرق الصرف: نقدًا وتحويل وشيك', en: 'all payment methods: cash, transfer, cheque' }, ...kpiFlt(st, setSt, 'postm') },
    U.length ? { id: 'unrec', ar: 'سُلِّم نقده ولم يُسترد', en: 'Cash handed, not recovered', value: tot(U), tone: 'rose', sub: { n: U.length, ar: 'أمر مرفوض أو مسحوب', en: 'rejected or withdrawn orders' }, ...kpiFlt(st, setSt, 'unrec') }
      : { id: 'rejwd', ar: 'مرفوضة أو مسحوبة', en: 'Rejected or withdrawn', value: String(X.length), tone: 'sky', sub: { ar: 'أمر بلا أثر', en: 'orders with no effect' }, ...kpiFlt(st, setSt, 'rejwd') },
  ]} />;
  const emptyAll = <><b>{L('لا توجد أوامر صرف مسجلة.', 'No disbursement orders recorded.')}</b><p>{L('أنشئ أمر الصرف من «أمر صرف جديد».', 'Create a disbursement order with «New disbursement order».')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'أوامر الصرف', en: 'Disbursement orders' }} info={info0} onNew={onNew} newLabel={L('أمر صرف جديد', 'New disbursement order')} defs={defs} kpis={kpis}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} kbBy="st" stOrder={FIN_ORDER} stMeta={{ ...FIN_ST, rejected: { ...FIN_ST.rejected, opt: true }, withdrawn: { ...FIN_ST.withdrawn, opt: true }, other: { ...FIN_ST.other, opt: true } }}
    nameOf={nameOf} headSum={null} emptyAll={emptyAll} />;
}
