/* v56.90 «واجهة العمل v2» الدفعة 1 (قرار المالك 2026-12-01): أوامر الشراء داخل تطبيق «المشتريات».
   عرض فقط فوق بيانات الشاشة القائمة (ops.purchaseOrders) — كل إجراء يفتح نافذة/مسار الشاشة القائمة نفسه في mods/inv/Suppliers.jsx
   (acts(p) تُبنى هناك بشروط الشاشة القديمة حرفيًا). لا كتابة جديدة ولا حقل جديد ولا حالة جديدة. معطّل افتراضيًا (org.uiShell.v2). */
import React, { useMemo } from 'react';
import { Settings, BadgeDollarSign, Plus } from 'lucide-react';
import { money, today } from '../../App.jsx';
import { PO_ST, PO_ORDER, poState, poStepsOf, poTotalOf, poLineRem, poRecvPct, poRecvNotBilled, applySearch, recChatter } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt, MobileCollapse } from './ShellV2.jsx';

const ym = (d) => String(d || '').slice(0, 7);
const dOf = (p) => p.date || String(p.at || '').slice(0, 10);

/** rows: أوامر الشراء · info(p) ⇒ { invs: [أرقام الفواتير], invN: عدد الفواتير المربوطة بالمعرّف (ولو بلا رقم), toBill, retAmt, wh } · acts(p) ⇒ [{k, ar, en, pri, on}] · wfOf(p) ⇒ wfState أو null */
/* v56.333 (طلب المالك): bulk(rows) اختياري ⇒ تحديد متعدد وشريط إجراءات جماعية؛ archOn ⇒ المؤرشفة (archived) تختفي من القائمة إلا بمرشح «المؤرشفة» — عرض فقط، والكتابة في Suppliers.jsx */
export function PoApp({ me, pulse, rows: rows0, info, acts, wfOf, canPay, onNew, onPrices, pricesOn, onCfg, notices, noticeSum, canAudit, bulk, archOn }) {
  const td = today();
  const rows = useMemo(() => (rows0 || []).map(p => { const I = info(p) || {}; return { ...p, _st: poState(p), _tot: poTotalOf(p), _pct: poRecvPct(p), _inv: I.invs || [], _invN: I.invN != null ? I.invN : (I.invs || []).length, _rnb: poRecvNotBilled(p), _toBill: I.toBill || 0, _ret: I.retAmt || 0, _wh: I.wh || '',
    _qc: (p.grns || []).filter(g => g && g.status === 'qc').map(g => g.grn) }; }), [rows0, info]);
  const defs = useMemo(() => ({
    fields: { no: r => [r.poNo, r.reqNo, ...(r._inv || []), ...(r.grns || []).map(g => g && g.supInvNo)].filter(Boolean).join(' '), sup: r => r.supplierName, item: r => (r.lines || []).map(l => l.desc).join(' ') },
    fieldsMeta: { no: { ar: 'رقم الأمر أو الفاتورة', en: 'PO or bill no.' }, sup: { ar: 'المورد', en: 'Supplier' }, item: { ar: 'الصنف', en: 'Item' } },
    filters: [
      { id: 'live', grp: 'st', ar: 'المفتوحة (لم تكتمل)', en: 'Open (not completed)', test: r => ['pending', 'open', 'partial'].includes(r._st) },
      { id: 'pending', grp: 'st', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', test: r => r._st === 'pending' },
      { id: 'todo', grp: 'st', ar: 'بانتظار التوريد أو جزئية', en: 'Awaiting delivery or partial', test: r => r._st === 'open' || r._st === 'partial' },
      { id: 'received', grp: 'st', ar: 'مستلمة كاملًا', en: 'Fully received', test: r => r._st === 'received' },
      { id: 'closedrej', grp: 'st', ar: 'مقفلة أو مرفوضة', en: 'Closed or rejected', test: r => r._st === 'closed' || r._st === 'rejected' },
      { id: 'alert', grp: 'fl', ar: 'تنبيه سعر', en: 'Price alert', test: r => !!r.priceAlert },
      { id: 'qc', grp: 'fl', ar: 'بانتظار الفحص', en: 'Awaiting inspection', test: r => r._qc.length > 0 },
      { id: 'unbilled', grp: 'fl', ar: 'مستلَم غير مفوتر', en: 'Received, not billed', test: r => r._rnb > 0 },
      { id: 'thism', grp: 'dt', ar: 'أوامر هذا الشهر', en: 'Ordered this month', test: r => ym(dOf(r)) === ym(td) },
      ...(archOn ? [{ id: 'arch', grp: 'st', ar: 'المؤرشفة', en: 'Archived', test: r => !!(r.archived && r.archived.at) }] : []),
    ],
    groups: [{ id: 'sup', ar: 'المورد', en: 'Supplier' }, { id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'wh', ar: 'المستودع المستلِم', en: 'Receiving warehouse' }, { id: 'mo', ar: 'الشهر', en: 'Month' }],
  }), [td, archOn]);
  const groupBy = {
    sup: r => ({ k: r.supplierId || r.supplierName || '', ar: r.supplierName || '—', en: r.supplierName || '—' }),
    st: r => ({ k: r._st, ...PO_ST[r._st] }),
    wh: r => ({ k: r._wh || '_', ar: r._wh || '—', en: r._wh || '—' }),
    mo: r => ({ k: ym(dOf(r)), ar: ym(dOf(r)) || '—', en: ym(dOf(r)) || '—' }),
  };
  // س4: المرشح الافتراضي «المفتوحة (لم تكتمل)» — والمفضلة الافتراضية على الجهاز تغلبه
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'po', defs, initSt: { facets: [], flt: ['live'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => { const f = applySearch(rows, st, defs); return archOn && !(st.flt || []).includes('arch') ? f.filter(r => !(r.archived && r.archived.at)) : f; }, [rows, st, defs, archOn]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => L('أمر شراء ', 'PO ') + (r.poNo || '—') + ' — ' + (r.supplierName || '');
  const stB = (r) => <StBadge m={PO_ST} k={r._st} />;
  const flags = (r, full) => <>
    {r.priceAlert ? <span className="badge b-rose" data-shv-flag="alert" title={(r.lines || []).filter(l => l.pAlert).map(l => l.desc + ' +' + l.pAlert.pct + '%').join('\n')}>⚠ {L('سعر أعلى من متوسط آخر 3', 'Price above the last-3 average')}{full ? <> · <bdi>{(r.lines || []).filter(l => l.pAlert).map(l => l.desc + ' +' + l.pAlert.pct + '%').join('، ')}</bdi></> : null}</span> : null}
    {r._qc.map(g => <span key={g} className="badge b-amber" data-shv-flag="qc">{L('بانتظار الفحص', 'Awaiting inspection')} · <Ltr>{g}</Ltr></span>)}
    {r.pinv ? <span className="badge b-rose" data-shv-flag="pinv">{L('فاتورة بانتظار اعتماد فرق السعر', 'Bill awaiting price-variance approval')} · <Ltr>{r.pinv.invoiceNo + ' (' + r.pinv.varPct + '%)'}</Ltr></span> : null}
    {r._toBill > 0 ? <span className="badge b-sky" data-shv-flag="tobill">{L('مفحوص لم يُفوتر', 'Inspected, not billed')} · <Ltr>{r._toBill}</Ltr></span> : null}
    {r.archived && r.archived.at ? <span className="badge" data-shv-flag="arch">{L('مؤرشف', 'Archived')}</span> : null}
    {r._ret ? <span className="badge b-amber" data-shv-flag="ret">{L('مرتجع', 'Returned')} · <Ltr>{money(r._ret)}</Ltr></span> : null}
  </>;

  const cols = [
    { k: 'no', ar: 'الأمر', en: 'PO', render: r => <span className="shv-no"><span className="num"><Ltr>{r.poNo || '—'}</Ltr></span><small className="num"><Ltr data-shv-date>{dOf(r) || '—'}</Ltr></small></span> },
    { k: 'sup', ar: 'المورد', en: 'Supplier', render: r => <bdi>{r.supplierName}</bdi> },
    { k: 'wh', ar: 'إلى', en: 'To', hideM: true, render: r => <span className="shv-dim"><bdi>{r._wh || '—'}</bdi></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: r => <span className="shv-stc">{stB(r)}{r.priceAlert ? <span className="badge b-rose" data-shv-flag="alert" title={L('تنبيه سعر', 'Price alert')}>⚠</span> : null}</span> },
    { k: 'rcv', ar: 'المستلَم', en: 'Received', hideM: true, render: r => <span className="num"><Ltr>{r._pct + '%'}</Ltr></span> },
    { k: 'inv', ar: 'الفاتورة', en: 'Bill', hideM: true, render: r => r._invN ? <span className="badge b-mint"><Ltr>{r._inv.join(', ') || '—'}</Ltr></span> : <span className="badge b-dim">{L('لم تُفوتر', 'Not billed')}</span> },
    { k: 'tot', ar: 'القيمة', en: 'Amount', num: true, sum: r => r._tot, fmt: money, render: r => <span className="shv-strong">{money(r._tot)}</span> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r.poNo || '—'}</Ltr></span>{stB(r)}</span>
    <span className="shv-cards"><bdi>{r.supplierName}</bdi></span>
    <span className="shv-cardm"><span className="num"><Ltr>{money(r._tot)}</Ltr></span><span className="shv-dim">{L('المستلَم', 'Received')} <b className="num"><Ltr>{r._pct + '%'}</Ltr></b></span></span>
    <span className="shv-prog" aria-hidden="true"><i style={{ inlineSize: r._pct + '%' }} /></span>
    {(r.priceAlert || r._qc.length || r.pinv) ? <span className="shv-cardf">{flags(r, false)}</span> : null}
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{dOf(r) || '—'}</Ltr></span><span className="shv-dim"><bdi>{r._wh || ''}</bdi></span></span>
  </>);
  const title = L('أوامر الشراء', 'Purchase orders');
  const info0 = <InfoTip title={title}><p>{L('أوامر الشراء — إنشاء ← استلام ← فاتورة ← سداد. الأمر فوق حد الاعتماد أو بسعر أعلى من متوسط آخر 3 مشتريات ينتظر الاعتماد قبل الاستلام.',
    'Purchase orders — create → receive → bill → pay. An order above the approval limit, or priced above the last-3 purchase average, waits for approval before receiving.')}</p></InfoTip>;

  /* ---------- النموذج ---------- */
  if (rec) {
    const S = poStepsOf(rec, wfOf ? wfOf(rec) : null);
    const orig = (rows0 || []).find(p => p.id === rec.id) || rec;   // الإجراءات تعمل على السجل الأصلي (بلا حقول العرض _*)
    const A = (acts(orig) || []).filter(Boolean);
    const log = recChatter('po', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id] });
    const extra = <>
      {S.exc === 'rejected' && <span className="badge b-rose" data-shv-exc="rejected">{L('مرفوض', 'Rejected')}{rec.rejectNote ? <> — <bdi>{rec.rejectNote}</bdi></> : null}</span>}
      {rec._st === 'closed' && rec.closeNote ? <span className="shv-dim" data-shv-closenote><bdi>{rec.closeNote}</bdi></span> : null}
      {S.tier && <span className="badge b-amber" data-shv-tier>{L('المستوى ', 'Level ')}<Ltr>{S.tier.n + '/' + S.tier.of}</Ltr>{S.tier.label ? <>: <bdi>{S.tier.label}</bdi></> : null}</span>}
    </>;
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'أوامر الشراء', en: 'Purchase orders', onClick: () => setRecId(null) }, { ar: rec.poNo || '—', en: rec.poNo || '—' }]}
        primary={canPay && onNew && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('جديد', 'New')}</button>}
        pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={A} status={<StatusBar steps={S.steps} extra={extra} />}
        chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{L('أمر شراء', 'Purchase order')}{rec.reqNo ? <> · {L('من طلب ', 'from request ')}<Ltr>{rec.reqNo}</Ltr></> : null}</div>
            <h2 id="shv-rec-title" className="num" tabIndex={-1}><Ltr>{rec.poNo || '—'}</Ltr></h2><div className="shv-sup"><bdi>{rec.supplierName}</bdi></div></div>
          <div className="shv-big"><span>{L('قيمة الأمر', 'Order value')}</span><b className="num"><Ltr>{money(rec._tot)}</Ltr></b></div>
        </div>
        <div className="shv-flags" data-shv-flags>{flags(rec, true)}</div>
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'المورد', en: 'Supplier', v: <bdi>{rec.supplierName}</bdi> },
            rec._wh && { ar: 'المستودع المستلِم', en: 'Receiving warehouse', v: <bdi>{rec._wh}</bdi> },
            { ar: 'أنشأه', en: 'Created by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
            rec.note && { ar: 'ملاحظة', en: 'Note', v: <bdi>{rec.note}</bdi> },
          ]} />
          <FieldGrid fields={[
            { ar: 'التاريخ', en: 'Date', v: <span className="num"><Ltr data-shv-date>{dOf(rec) || '—'}</Ltr></span> },
            { ar: 'الحالة', en: 'Status', v: stB(rec) },
            { ar: 'المستلَم', en: 'Received', v: <span className="num"><Ltr>{rec._pct + '%'}</Ltr></span> },
            { ar: 'الفاتورة', en: 'Bill', v: rec._invN ? <span className="num"><Ltr>{rec._inv.join(', ') || '—'}</Ltr></span> : L('لم تُفوتر', 'Not billed') },
          ]} />
        </div>
        {(rec.lines || []).length > 0 && <div className="shv-lines"><h3>{L('البنود', 'Lines')}</h3><div className="tw"><table className="shv-tb sm">
          <thead><tr><th scope="col">{L('الصنف', 'Item')}</th><th scope="col" className="num">{L('المطلوب', 'Ordered')}</th><th scope="col" className="num">{L('المستلَم', 'Received')}</th><th scope="col" className="num">{L('المتبقي', 'Remaining')}</th><th scope="col" className="num">{L('السعر', 'Price')}</th><th scope="col" className="num">{L('الإجمالي', 'Total')}</th></tr></thead>
          <tbody>{rec.lines.map((l, k) => <tr key={k} data-shv-line>
            <td><bdi>{l.desc || '—'}</bdi>{l.pAlert ? <div><span className="badge b-rose" data-shv-flag="line-alert">⚠ <Ltr>{'+' + l.pAlert.pct + '%'}</Ltr> {L('عن متوسط آخر 3', 'vs last-3 average')} (<Ltr>{money(l.pAlert.avg3)}</Ltr>)</span></div> : null}{l.note ? <div className="shv-dim"><bdi>{l.note}</bdi></div> : null}</td>
            <td className="num"><Ltr>{(Number(l.qty) || 0) + (l.uomName ? ' ' : '')}</Ltr>{l.uomName ? <bdi>{l.uomName}</bdi> : null}</td>
            <td className="num"><Ltr>{Number(l.received) || 0}</Ltr>{(Number(l.inQc) || 0) > 0 ? <div className="shv-dim">{L('قيد الفحص ', 'in QC ')}<Ltr>{l.inQc}</Ltr></div> : null}</td>
            <td className="num"><Ltr>{poLineRem(l)}</Ltr></td>
            <td className="num">{money(l.price)}</td><td className="num">{money((Number(l.qty) || 0) * (Number(l.price) || 0))}</td></tr>)}</tbody></table></div></div>}
        <dl className="shv-tot"><div className="r"><dt>{L('قيمة الأمر', 'Order value')}</dt><dd className="num">{money(rec._tot)}</dd></div></dl>
      </RecordForm>);
  }

  /* ---------- المؤشرات (س2) — أعداد الأوامر بقيمها، والنقر يطبّق المرشح ---------- */
  const cnt = (f) => rows.filter(f); const tot = (L0) => money(L0.reduce((t, r) => t + r._tot, 0));
  const P = cnt(r => r._st === 'pending'), T = cnt(r => r._st === 'open' || r._st === 'partial'), Q = cnt(r => r._qc.length > 0), U = cnt(r => r._rnb > 0);
  const kpis = <KpiStrip label={L('مؤشرات أوامر الشراء', 'Purchase order indicators')} items={[
    { id: 'pending', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', value: String(P.length), tone: 'amber', sub: { n: tot(P), ar: 'ر.س · قيمة الأوامر', en: 'SAR · order value' }, ...kpiFlt(st, setSt, 'pending') },
    { id: 'todo', ar: 'بانتظار التوريد أو جزئية', en: 'Awaiting delivery or partial', value: String(T.length), tone: 'sky', sub: { n: tot(T), ar: 'ر.س · قيمة الأوامر', en: 'SAR · order value' }, ...kpiFlt(st, setSt, 'todo') },
    { id: 'qc', ar: 'بانتظار الفحص', en: 'Awaiting inspection', value: String(Q.length), tone: 'rose', sub: { ar: 'أمر', en: 'orders' }, ...kpiFlt(st, setSt, 'qc') },
    { id: 'unbilled', ar: 'مستلَم غير مفوتر', en: 'Received, not billed', info: ['بسعر أمر الشراء قبل الضريبة؛ قيمة تشغيلية؛ يقابلها في الجرد المستمر حساب 2105 للأصناف المخزنية فقط.', 'At the purchase-order price before VAT; an operational value. Under perpetual inventory its counterpart is account 2105, for stocked items only.'], value: money(U.reduce((t, r) => t + r._rnb, 0)), tone: 'brass', sub: { n: U.length, ar: 'أمر فيه استلام غير مفوتر', en: 'orders with unbilled receipts' }, ...kpiFlt(st, setSt, 'unbilled') },
  ]} />;
  const emptyAll = <><b>{L('لا أوامر شراء بعد.', 'No purchase orders yet.')}</b><p>{L('أنشئ أمرك الأول من «جديد»، وسيغذّي المخزون عند الاستلام.', 'Create your first order with «New»; it feeds stock on receipt.')}</p></>;
  // قرار المالك 2026-12-01: على الجوال (≤640px) تُطوى كتلة التنبيهات في سطر ملخّص بلون التحذير، والأعداد ظاهرة دائمًا؛ الحاسوب كما هو
  const NS = noticeSum || {}; const parts = [['sug', 'أوامر مقترحة', 'Suggested orders'], ['reqs', 'طلبات فروع', 'Branch requests'], ['rcv', 'استلامات غير مرحّلة', 'Unposted receipts']].filter(([k]) => NS[k] > 0);
  const sum0 = <>{parts.length ? parts.map(([k, ar, en], i) => <span key={k} className="shv-mcol-p">{i ? ' · ' : ''}{L(ar, en)} <span className="badge b-amber num" data-shv-mcol-n={k}><Ltr>{NS[k]}</Ltr></span></span>) : L('إعدادات المشتريات وأسعارها', 'Purchasing settings and prices')}</>;
  const notices0 = notices ? <MobileCollapse summary={sum0} warn={parts.length > 0}>{notices}</MobileCollapse> : null;
  return <ListWorkspace ws={ws} crumb={{ ar: 'أوامر الشراء', en: 'Purchase orders' }} info={info0} onNew={canPay ? onNew : null} defs={defs} kpis={kpis} notices={notices0}
    more={[onPrices && { ar: pricesOn ? 'إخفاء أسعار الموردين' : 'أسعار الموردين', en: pricesOn ? 'Hide supplier prices' : 'Supplier prices', icon: BadgeDollarSign, onClick: onPrices, data: 'data-shv-prices' },
      onCfg && { ar: 'إعدادات المشتريات', en: 'Purchasing settings', icon: Settings, onClick: onCfg }]}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} stOrder={PO_ORDER} stMeta={{ ...PO_ST, closed: { ...PO_ST.closed, opt: true }, rejected: { ...PO_ST.rejected, opt: true } }}
    nameOf={nameOf} headSum={g => money(g.rows.reduce((t, r) => t + r._tot, 0))} emptyAll={emptyAll} bulk={bulk} />;
}
