/* v56.90 «واجهة العمل v2» الدفعة 1 (قرار المالك 2026-12-01): السندات المخزنية (حركات المخزون كمستندات) داخل «المخزون والمنتجات».
   عرض فقط فوق voucherList القائمة (الحركات مجمّعة برقم السند + سندات التحويل). «سند جديد» والطباعة هي نافذة/دالة mods/inv/StockVouchers.jsx نفسها.
   سندات الحركة تُسجَّل وتؤثر في الرصيد عند الحفظ (لا مراحل) ⇒ لا شريط حالة؛ سند التحويل وحده: في الطريق ← مستلَم. معطّل افتراضيًا. */
import React, { useMemo } from 'react';
import { Printer, Plus } from 'lucide-react';
import { money, today } from '../../App.jsx';
import { VCH_ST, vchState, vchStepsOf, vchIds, withinDays, applySearch, recChatter } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt } from './ShellV2.jsx';

const T_EN = { rcv: 'Receipt voucher', iss: 'Issue voucher', wst: 'Waste voucher', adj: 'Stock adjustment voucher', opn: 'Opening balance voucher', prd: 'Production voucher', trf: 'Stock transfer voucher' };
const T_BADGE = { wst: 'b-rose', iss: 'b-sky', adj: 'b-amber', trf: 'b-violet' };
const ym = (d) => String(d || '').slice(0, 7);
const q3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;

/** list = voucherList(org, ops, { whId }) بلا حد تاريخ · tAr(type) · whName(id) · print(v) · onNew() يفتح نافذة «سند جديد» القائمة */
export function VchApp({ me, pulse, ops, list, tAr, whName, print, onNew, canCreate, canAudit }) {
  const td = today();
  const rows = useMemo(() => (list || []).map(v => ({ ...v, id: 'v:' + v.type + ':' + v.no, _st: vchState(v), _wh: whName(v.wh), _to: v.toWh ? whName(v.toWh) : '' })), [list]);
  const types = [...new Set(rows.map(r => r.type))];
  const tL = (t) => L(tAr(t), T_EN[t] || t);
  const defs = useMemo(() => ({
    fields: { no: r => r.no, item: r => (r.lines || []).map(l => l.name).join(' '), wh: r => [r._wh, r._to].join(' '), note: r => [r.note, r.ref, r.by].filter(Boolean).join(' ') },
    fieldsMeta: { no: { ar: 'رقم السند', en: 'Voucher no.' }, item: { ar: 'الصنف', en: 'Item' }, wh: { ar: 'المستودع', en: 'Warehouse' }, note: { ar: 'الملاحظة أو المُعِد', en: 'Note or preparer' } },
    filters: [
      { id: 'recent', grp: 'dt', ar: 'آخر 30 يومًا', en: 'Last 30 days', test: r => withinDays(r.date, td, 30) },
      { id: 'thism', grp: 'dt', ar: 'هذا الشهر', en: 'This month', test: r => ym(r.date) === ym(td) },
      ...types.map(t => ({ id: 'tp_' + t, grp: 'tp', ar: tAr(t), en: T_EN[t] || t, test: r => r.type === t })),
      { id: 'transit', grp: 'st', ar: 'تحويلات في الطريق', en: 'Transfers in transit', test: r => r._st === 'sent' },
    ],
    groups: [{ id: 'tp', ar: 'النوع', en: 'Type' }, { id: 'wh', ar: 'المستودع', en: 'Warehouse' }, { id: 'mo', ar: 'الشهر', en: 'Month' }],
  }), [td, types.join(',')]);
  const groupBy = { tp: r => ({ k: r.type, ar: tAr(r.type), en: T_EN[r.type] || r.type }), wh: r => ({ k: r.wh || '_', ar: r._wh || '—', en: r._wh || '—' }), mo: r => ({ k: ym(r.date), ar: ym(r.date) || '—', en: ym(r.date) || '—' }) };
  // س4: الافتراضي «آخر 30 يومًا» — كفترة الشاشة القائمة الافتراضية (من اليوم −30 إلى اليوم)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'vch', defs, initSt: { facets: [], flt: ['recent'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => tL(r.type) + ' ' + (r.no || '');
  const tB = (r) => <span className={'badge ' + (T_BADGE[r.type] || 'b-mint')} data-shv-vtype={r.type}>{tL(r.type)}</span>;
  // مراجعة التصميم: السهم يتبع اتجاه الواجهة — «من ← إلى» بالعربية و«from → to» بالإنجليزية
  const whTxt = (r) => <bdi>{r._wh}{r._to ? L(' ← ', ' → ') + r._to : ''}</bdi>;
  const cols = [
    { k: 'no', ar: 'رقم السند', en: 'Voucher no.', render: r => <span className="shv-no"><span className="num"><Ltr>{r.no}</Ltr></span><small className="num"><Ltr data-shv-date>{r.date || '—'}</Ltr></small></span> },
    { k: 'tp', ar: 'النوع', en: 'Type', render: r => <span className="shv-stc">{tB(r)}{r.type === 'trf' ? <StBadge m={VCH_ST} k={r._st} /> : null}</span> },
    { k: 'wh', ar: 'المستودع', en: 'Warehouse', hideM: true, render: r => <span className="shv-dim">{whTxt(r)}</span> },
    { k: 'by', ar: 'أعدّه', en: 'Prepared by', hideM: true, render: r => <span className="shv-dim"><bdi>{r.by || '—'}</bdi></span> },
    { k: 'n', ar: 'البنود', en: 'Lines', num: true, render: r => <Ltr>{(r.lines || []).length}</Ltr> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r.no}</Ltr></span>{r.type === 'trf' ? <StBadge m={VCH_ST} k={r._st} /> : tB(r)}</span>
    <span className="shv-cards">{whTxt(r)}</span>
    <span className="shv-cardm"><span className="shv-dim">{L('البنود', 'Lines')} <b className="num"><Ltr>{(r.lines || []).length}</Ltr></b></span><span className="shv-dim"><bdi>{r.by || ''}</bdi></span></span>
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{r.date || '—'}</Ltr></span>{r.note ? <span className="shv-dim"><bdi>{String(r.note).slice(0, 40)}</bdi></span> : null}</span>
  </>);
  const title = L('السندات المخزنية', 'Stock vouchers');
  const info = <InfoTip title={title}><p>{L('كل حركة مخزنية جديدة تأخذ رقم سند تسلسليًا عند الحفظ لكل مستودع ونوع، والحركات المحفوظة معًا سند واحد متعدد البنود. سندات التحويل من التحويلات بين المستودعات.',
    'Every new stock movement gets a sequential voucher number on save, per warehouse and type; movements saved together form one multi-line voucher. Transfer vouchers come from warehouse transfers.')}</p></InfoTip>;

  if (rec) {
    const S = vchStepsOf(rec);
    const log = recChatter('vch', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: vchIds(rec, ops) });
    const trf = rec.type === 'trf';
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'السندات المخزنية', en: 'Stock vouchers', onClick: () => setRecId(null) }, { ar: rec.no, en: rec.no }]}
        primary={canCreate && onNew && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('سند جديد', 'New voucher')}</button>}
        pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={[{ k: 'print', pri: true, ar: 'طباعة', en: 'Print', icon: Printer, on: () => print(rec) }]}
        status={S.steps ? <StatusBar steps={S.steps} /> : <span className="shv-sbw" data-shv-nostatus><StBadge m={VCH_ST} k="posted" /></span>}
        chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{tB(rec)}</div><h2 id="shv-rec-title" className="num" tabIndex={-1}><Ltr>{rec.no}</Ltr></h2><div className="shv-sup">{whTxt(rec)}</div></div>
          <div className="shv-big"><span>{L('البنود', 'Lines')}</span><b className="num"><Ltr>{(rec.lines || []).length}</Ltr></b></div>
        </div>
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'التاريخ', en: 'Date', v: <span className="num"><Ltr data-shv-date>{rec.date || '—'}</Ltr></span> },
            { ar: trf ? 'من' : 'المستودع', en: trf ? 'From' : 'Warehouse', v: <bdi>{rec._wh}</bdi> },
            trf && { ar: 'إلى', en: 'To', v: <bdi>{rec._to}</bdi> },
          ]} />
          <FieldGrid fields={[
            { ar: 'أعدّه', en: 'Prepared by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
            trf && { ar: 'الاستلام', en: 'Receipt', v: rec.st === 'received' ? <><span className="num"><Ltr>{rec.recvDate || ''}</Ltr></span>{rec.recvBy ? <> · <bdi>{rec.recvBy}</bdi></> : null}</> : L('في الطريق', 'In transit') },
            rec.note && { ar: 'ملاحظة', en: 'Note', v: <bdi>{rec.note}</bdi> },
          ]} />
        </div>
        <div className="shv-lines"><h3>{L('البنود', 'Lines')}</h3><div className="tw"><table className="shv-tb sm">
          <thead><tr><th scope="col">{L('الصنف', 'Item')}</th><th scope="col">{L('الوحدة', 'Unit')}</th><th scope="col" className="num">{trf ? L('المُرسَل', 'Sent') : L('الكمية', 'Qty')}</th>
            <th scope="col" className="num">{trf ? L('المستلَم', 'Received') : L('التكلفة', 'Cost')}</th>{rec.type === 'wst' ? <th scope="col">{L('السبب', 'Reason')}</th> : null}</tr></thead>
          <tbody>{(rec.lines || []).map((l, k) => <tr key={k} data-shv-line>
            <td><bdi>{l.name}</bdi></td><td><bdi>{l.unit || ''}</bdi></td>
            <td className={'num' + (l.qty < 0 ? ' shv-late' : '')}><Ltr>{(rec.type === 'adj' ? (l.qty < 0 ? '−' : '+') : '') + q3(Math.abs(l.qty))}</Ltr></td>
            <td className="num">{trf ? (l.qtyRecv != null ? <Ltr>{q3(l.qtyRecv)}</Ltr> : '—') : (l.unitCost != null ? money(l.unitCost) : '—')}</td>
            {rec.type === 'wst' ? <td><bdi>{l.reason || ''}</bdi></td> : null}</tr>)}</tbody></table></div></div>
      </RecordForm>);
  }

  const n = (f) => rows.filter(f).length;
  const kpis = <KpiStrip label={L('مؤشرات السندات المخزنية', 'Stock voucher indicators')} items={[
    { id: 'recent', ar: 'سندات آخر 30 يومًا', en: 'Vouchers, last 30 days', value: String(n(r => withinDays(r.date, td, 30))), tone: 'brass', sub: { ar: 'سند', en: 'vouchers' }, ...kpiFlt(st, setSt, 'recent') },
    { id: 'transit', ar: 'تحويلات في الطريق', en: 'Transfers in transit', value: String(n(r => r._st === 'sent')), tone: 'amber', sub: { ar: 'بانتظار الاستلام', en: 'awaiting receipt' }, ...kpiFlt(st, setSt, 'transit') },
    types.includes('wst') && { id: 'tp_wst', ar: tAr('wst'), en: T_EN.wst, value: String(n(r => r.type === 'wst')), tone: 'rose', sub: { ar: 'سند', en: 'vouchers' }, ...kpiFlt(st, setSt, 'tp_wst') },
    types.includes('adj') && { id: 'tp_adj', ar: tAr('adj'), en: T_EN.adj, value: String(n(r => r.type === 'adj')), tone: 'sky', sub: { ar: 'سند', en: 'vouchers' }, ...kpiFlt(st, setSt, 'tp_adj') },
  ]} />;
  const emptyAll = <><b>{L('لا سندات بعد.', 'No vouchers yet.')}</b><p>{L('السندات تُرقَّم تلقائيًا لكل حركة مخزنية جديدة.', 'Vouchers are numbered automatically for every new stock movement.')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'السندات المخزنية', en: 'Stock vouchers' }} info={info} onNew={canCreate ? onNew : null} newLabel={L('سند جديد', 'New voucher')} defs={defs} kpis={kpis}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} kbBy="tp" nameOf={nameOf} headSum={null} emptyAll={emptyAll} />;
}
