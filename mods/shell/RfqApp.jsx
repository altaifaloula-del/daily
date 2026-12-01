/* v56.90 «واجهة العمل v2» الدفعة 1 (قرار المالك 2026-12-01): طلبات عروض الأسعار داخل تطبيق «المشتريات».
   عرض فقط فوق ops.rfqs القائمة. «جديد» وإدخال العروض والترسية والطباعة والإلغاء هي نوافذ/مسارات mods/inv/Rfq.jsx نفسها
   (detail = تفاصيل الطلب كما ترسمها الشاشة القديمة حرفيًا). لا كتابة جديدة. معطّل افتراضيًا (org.uiShell.v2). */
import React, { useMemo, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { today } from '../../App.jsx';
import { RFQ_STS, rfqState, rfqStepsOf, rfqQuoted, applySearch, recChatter } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt } from './ShellV2.jsx';

const ORDER = ['open', 'awarded', 'cancelled'];
const ym = (d) => String(d || '').slice(0, 7);

export function RfqApp({ org, me, pulse, rows: rows0, canW, onNew, curId, onCur, detail, acts, canAudit }) {
  const td = today();
  const supName = (id) => ((org.suppliers || []).find(s => s.id === id) || {}).name || id;
  const rows = useMemo(() => (rows0 || []).map(r => ({ ...r, _st: rfqState(r), _q: rfqQuoted(r) })), [rows0]);
  const defs = useMemo(() => ({
    fields: { no: r => [r.no, ...((r.award && r.award.poNos) || [])].filter(Boolean).join(' '), title: r => r.title, item: r => (r.lines || []).map(l => l.desc).join(' '), sup: r => (r.suppliers || []).map(supName).join(' ') },
    fieldsMeta: { no: { ar: 'رقم الطلب أو الأمر', en: 'Request or PO no.' }, title: { ar: 'الموضوع', en: 'Subject' }, item: { ar: 'الصنف', en: 'Item' }, sup: { ar: 'المورد', en: 'Supplier' } },
    filters: [
      { id: 'open', grp: 'st', ar: 'مفتوحة', en: 'Open', test: r => r._st === 'open' },
      { id: 'awarded', grp: 'st', ar: 'مُرساة', en: 'Awarded', test: r => r._st === 'awarded' },
      { id: 'cancelled', grp: 'st', ar: 'ملغاة', en: 'Cancelled', test: r => r._st === 'cancelled' },
      { id: 'partq', grp: 'q', ar: 'عروض ناقصة', en: 'Quotes incomplete', test: r => r._st === 'open' && r._q.n < r._q.of },
      { id: 'pastdue', grp: 'q', ar: 'فات آخر موعد للرد', en: 'Reply deadline passed', test: r => r._st === 'open' && !!r.due && String(r.due) < td },
      { id: 'thism', grp: 'dt', ar: 'طلبات هذا الشهر', en: 'Requested this month', test: r => ym(r.date) === ym(td) },
    ],
    groups: [{ id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'mo', ar: 'الشهر', en: 'Month' }],
  }), [td, org]);
  const groupBy = { st: r => ({ k: r._st, ...RFQ_STS[r._st] }), mo: r => ({ k: ym(r.date), ar: ym(r.date) || '—', en: ym(r.date) || '—' }) };
  // س4: الافتراضي «مفتوحة» (بانتظار العروض أو الترسية)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'rfq', defs, initSt: { facets: [], flt: ['open'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  useEffect(() => { if ((recId || '') !== (curId || '')) onCur(recId || ''); }, [recId]);   // الطلب المعروض في الشاشة القائمة (نوافذ العروض والترسية تعمل عليه)
  useEffect(() => { if (curId && curId !== recId) setRecId(curId); }, [curId]);   // بعد «إنشاء الطلب» تفتح الشاشة القائمة الطلب الجديد ⇒ يُفتح نموذجه
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => L('طلب عروض ', 'RFQ ') + (r.no || '—') + (r.title ? ' — ' + r.title : '');
  const stB = (r) => <StBadge m={RFQ_STS} k={r._st} />;
  const qTxt = (r) => r._q.n + '/' + r._q.of;
  const cols = [
    { k: 'no', ar: 'الرقم', en: 'No.', render: r => <span className="shv-no"><span className="num"><Ltr>{r.no || '—'}</Ltr></span><small className="num"><Ltr data-shv-date>{r.date || '—'}</Ltr></small></span> },
    { k: 'title', ar: 'الموضوع', en: 'Subject', render: r => <bdi>{r.title || '—'}</bdi> },
    { k: 'items', ar: 'الأصناف', en: 'Items', hideM: true, render: r => <span className="num"><Ltr>{(r.lines || []).length}</Ltr></span> },
    { k: 'due', ar: 'آخر موعد للرد', en: 'Reply by', hideM: true, render: r => <span className={'num' + (r._st === 'open' && r.due && String(r.due) < td ? ' shv-late' : '')}><Ltr>{r.due || '—'}</Ltr></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: r => <span className="shv-stc">{stB(r)}{r.award && r.award.poNos ? <small className="num shv-dim"><Ltr>{r.award.poNos.join(', ')}</Ltr></small> : null}</span> },
    { k: 'q', ar: 'العروض', en: 'Quotes', num: true, render: r => <span className={r._st === 'open' && r._q.n < r._q.of ? 'shv-strong' : 'shv-dim'}><Ltr>{qTxt(r)}</Ltr></span> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r.no || '—'}</Ltr></span>{stB(r)}</span>
    <span className="shv-cards"><bdi>{r.title || '—'}</bdi></span>
    <span className="shv-cardm"><span className="shv-dim">{L('العروض', 'Quotes')} <b className="num"><Ltr>{qTxt(r)}</Ltr></b></span><span className="shv-dim">{L('الأصناف', 'Items')} <b className="num"><Ltr>{(r.lines || []).length}</Ltr></b></span></span>
    <span className="shv-prog" aria-hidden="true"><i style={{ inlineSize: (r._q.of ? Math.round(r._q.n / r._q.of * 100) : 0) + '%' }} /></span>
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{r.date || '—'}</Ltr></span>{r.due ? <span className={'num' + (r._st === 'open' && String(r.due) < td ? ' shv-late' : ' shv-dim')}>{L('حتى ', 'until ')}<Ltr>{r.due}</Ltr></span> : null}</span>
  </>);
  const title = L('طلبات عروض الأسعار', 'Requests for quotation');
  const info = <InfoTip title={title}><p>{L('اطلب الأسعار من عدة موردين، قارنها صنفًا صنفًا، ثم حوّل الأفضل إلى أوامر شراء.', 'Ask several suppliers for prices, compare them item by item, then turn the best into purchase orders.')}</p></InfoTip>;

  if (rec) {
    const S = rfqStepsOf(rec);
    const log = recChatter('rfq', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id], supName });
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'طلبات عروض الأسعار', en: 'Requests for quotation', onClick: () => setRecId(null) }, { ar: rec.no || '—', en: rec.no || '—' }]}
        primary={canW && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('جديد', 'New')}</button>}
        pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={acts((rows0 || []).find(r => r.id === rec.id) || rec)} status={<StatusBar steps={S.steps} extra={S.exc ? <span className="badge b-dim" data-shv-exc="cancelled">{L('ملغى', 'Cancelled')}{rec.cancelReason ? <> — <bdi>{rec.cancelReason}</bdi></> : null}</span> : null} />}
        chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{L('طلب عروض أسعار', 'Request for quotation')}</div>
            <h2 id="shv-rec-title" className="num" tabIndex={-1}><Ltr>{rec.no || '—'}</Ltr></h2><div className="shv-sup"><bdi>{rec.title || ''}</bdi></div></div>
          <div className="shv-big"><span>{L('العروض المدخلة', 'Quotes entered')}</span><b className="num"><Ltr>{qTxt(rec)}</Ltr></b></div>
        </div>
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'التاريخ', en: 'Date', v: <span className="num"><Ltr data-shv-date>{rec.date || '—'}</Ltr></span> },
            { ar: 'آخر موعد للرد', en: 'Reply by', v: rec.due ? <span className={'num' + (rec._st === 'open' && String(rec.due) < td ? ' shv-late' : '')}><Ltr>{rec.due}</Ltr></span> : null },
            { ar: 'أنشأه', en: 'Created by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
          ]} />
          <FieldGrid fields={[
            { ar: 'الموردون', en: 'Suppliers', v: <bdi>{(rec.suppliers || []).map(supName).join(L('، ', ', '))}</bdi> },
            { ar: 'الأصناف', en: 'Items', v: <span className="num"><Ltr>{(rec.lines || []).length}</Ltr></span> },
            rec.award && { ar: 'أوامر الشراء', en: 'Purchase orders', v: <span className="num"><Ltr>{(rec.award.poNos || []).join(', ')}</Ltr></span> },
          ]} />
        </div>
        <div className="shv-detail" data-shv-detail>{detail && curId === rec.id ? detail : null}</div>
      </RecordForm>);
  }

  const cnt = (f) => rows.filter(f).length;
  const kpis = <KpiStrip label={L('مؤشرات طلبات عروض الأسعار', 'RFQ indicators')} items={[
    { id: 'open', ar: 'طلبات مفتوحة', en: 'Open requests', value: String(cnt(r => r._st === 'open')), tone: 'sky', sub: { ar: 'بانتظار العروض أو الترسية', en: 'awaiting quotes or award' }, ...kpiFlt(st, setSt, 'open') },
    { id: 'partq', ar: 'عروض ناقصة', en: 'Quotes incomplete', value: String(cnt(r => r._st === 'open' && r._q.n < r._q.of)), tone: 'amber', sub: { ar: 'طلب', en: 'requests' }, ...kpiFlt(st, setSt, 'partq') },
    { id: 'pastdue', ar: 'فات آخر موعد للرد', en: 'Reply deadline passed', value: String(cnt(r => r._st === 'open' && !!r.due && String(r.due) < td)), tone: 'rose', sub: { ar: 'طلب مفتوح', en: 'open requests' }, ...kpiFlt(st, setSt, 'pastdue') },
    { id: 'awarded', ar: 'مُرساة', en: 'Awarded', value: String(cnt(r => r._st === 'awarded')), tone: 'brass', sub: { ar: 'تحوّلت لأوامر شراء', en: 'turned into POs' }, ...kpiFlt(st, setSt, 'awarded') },
  ]} />;
  const emptyAll = <><b>{L('لا طلبات بعد.', 'No requests yet.')}</b><p>{L('أنشئ طلبًا من «جديد» واختر موردَين على الأقل للمقارنة.', 'Create a request with «New» and pick at least two suppliers to compare.')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'طلبات عروض الأسعار', en: 'Requests for quotation' }} info={info} onNew={canW ? onNew : null} defs={defs} kpis={kpis}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} stOrder={ORDER} stMeta={{ ...RFQ_STS, cancelled: { ...RFQ_STS.cancelled, opt: true } }} nameOf={nameOf}
    headSum={null} emptyAll={emptyAll} />;
}
