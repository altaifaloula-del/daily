/* نموذج أولي «واجهة العمل v2» — التجربة الأولى: فواتير الموردين (داخل تطبيق «المشتريات»).
   عرض فقط فوق بيانات الشاشة القائمة نفسها: الصفوف (allInvs) والمتبقي/المسدد (remOf/paidOf) والإجراءات (نوافذ السداد والتعديل… القائمة في Suppliers.jsx).
   لا كتابة جديدة ولا حقل جديد؛ «جديد» و«سداد» و«تعديل»… تفتح النوافذ القائمة نفسها. معطّل افتراضيًا (org.uiShell.v2). */
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, Upload, Printer, Banknote, Pencil, Copy, FileMinus, Users, Ellipsis } from 'lucide-react';
import { money, today, invCls, INV_CLS, DocLink, payVoidOn } from '../../App.jsx';
import { isEn } from '../../i18n.js';
import { facetMatch } from '../../ui-shell.js';   // v56.95 بطاقة رصيد المورد: وسم «المورد» يحدد موردًا واحدًا
import { supInvState, SUP_INV_ST, supInvStepsOf, applySearch, groupRows, pageOf, favKey, readFavs, writeFavs, addFav, delFav, favState, chatterOf, attachmentsOf } from '../../ui-shell.js';
import { L, ControlPanel, ResultContext, MoreMenu, SearchFacets, ViewSwitcher, Pager, ListView, KanbanView, StatusBar, FieldGrid, Chatter, InfoTip, KpiStrip, Ltr } from './ShellV2.jsx';

const CLS_EN = { pur: 'Purchases', exp: 'Expenses', asset: 'Fixed assets' };
const ST_ORDER = ['open', 'partial', 'overdue', 'paid'];
const ym = (d) => String(d || '').slice(0, 7);
const PAGE = 80;
const VIEW_KEY = (uid) => 'mizan:shellView:' + String(uid || 'anon').replace(/[^\w@.-]/g, '').slice(0, 80) + ':supinv';

export function SupInvApp({ org, ops, me, pulse, rows: rows0, remOf, paidOf, pmLabel, canPay, canEdit, canCopy, canPdn, canVoidPay, onVoidPay, onNew, onNewSvc, onImport, onPrintOpen, onPay, onPdn, onEdit, onCopy, canReset, onReset, goTab, canPartners, canAudit, kpis, supBal }) {
  // supBal (v56.95، org.purchaseCfg.supBal فقط): { of(supplierId) ⇒ supBalOf، card(bal) ⇒ البطاقة } — بدونه كما كان حرفيًا
  const td = today();
  const rows = useMemo(() => (rows0 || []).map(i => { const rem = remOf(i), paid = paidOf(i); return { ...i, _rem: rem, _paid: paid, _st: supInvState(i, rem, paid, td), _cls: invCls(org, i) }; }), [rows0, td]);
  const clsAr = (k) => L(INV_CLS[k] || k, CLS_EN[k] || k);
  const defs = useMemo(() => ({
    fields: { no: r => [r.invoiceNo, r.jeNo, r.importNo, r.mizanId, r.poNo, r.grn].filter(Boolean).join(' '), sup: r => r.supplierName, br: r => r.branchName },
    fieldsMeta: { no: { ar: 'رقم الفاتورة أو المرجع', en: 'Bill or reference no.' }, sup: { ar: 'المورد', en: 'Supplier' }, br: { ar: 'الفرع', en: 'Branch' } },
    filters: [
      { id: 'open', grp: 'st', ar: 'غير مسددة', en: 'Unpaid', test: r => r._rem > 0 },
      { id: 'overdue', grp: 'st', ar: 'متأخرة', en: 'Overdue', test: r => r._st === 'overdue' },
      { id: 'paid', grp: 'st', ar: 'مسددة', en: 'Paid', test: r => r._st === 'paid' },
      ...Object.keys(INV_CLS).map(k => ({ id: 'cls_' + k, grp: 'cls', ar: INV_CLS[k], en: CLS_EN[k] || k, test: r => r._cls === k })),
      { id: 'due7', grp: 'dt', ar: 'تستحق خلال 7 أيام', en: 'Due within 7 days', test: r => { if (!(r._rem > 0) || !r.dueDate) return false; const d = (new Date(r.dueDate) - new Date(td)) / 864e5; return d >= 0 && d <= 7; } },
      { id: 'thism', grp: 'dt', ar: 'فواتير هذا الشهر', en: 'Billed this month', test: r => ym(r.date) === ym(td) },
      { id: 'shift', grp: 'src', ar: 'من الورديات', en: 'From shifts', test: r => r.source === 'closing' },
      { id: 'fx', grp: 'src', ar: 'بعملة أجنبية', en: 'Foreign currency', test: r => !!r.cur },
    ],
    groups: [{ id: 'sup', ar: 'المورد', en: 'Supplier' }, { id: 'br', ar: 'الفرع', en: 'Branch' }, { id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'cls', ar: 'التصنيف', en: 'Class' }, { id: 'due', ar: 'شهر الاستحقاق', en: 'Due month' }],
  }), [td, org]);
  const groupBy = {
    sup: r => ({ k: r.supplierId || r.supplierName || '', ar: r.supplierName || '—', en: r.supplierName || '—' }),
    br: r => ({ k: r.branchId || '_hq', ar: r.branchName || 'المركز الرئيسي', en: r.branchName || 'Head office' }),
    st: r => ({ k: r._st, ...SUP_INV_ST[r._st] }),
    cls: r => ({ k: r._cls, ar: INV_CLS[r._cls] || r._cls, en: CLS_EN[r._cls] || r._cls }),
    due: r => ({ k: ym(r.dueDate), ar: ym(r.dueDate) || '—', en: ym(r.dueDate) || '—' }),
  };
  // المفضلات على الجهاز — المفضلة الافتراضية تُطبَّق عند الفتح
  const fk = favKey(me && (me.id || me.email), 'supinv');
  const [favs, setFavs] = useState(() => readFavs(null, fk, defs));
  const [st, setSt0] = useState(() => favState(readFavs(null, fk, defs), defs) || { facets: [], flt: ['open'], gb: '' });
  const [off, setOff] = useState(0);
  const setSt = (x) => { setSt0(x); setOff(0); };
  const [view, setView0] = useState(() => { try { const v = localStorage.getItem(VIEW_KEY(me && me.id)); return v === 'kanban' ? 'kanban' : 'list'; } catch { return 'list'; } });
  const setView = (v) => { setView0(v); try { localStorage.setItem(VIEW_KEY(me && me.id), v); } catch { } };
  const [recId, setRecId0] = useState(null);
  // التركيز: فتح سجل ⇒ عنوانه؛ الرجوع بالمسار ⇒ الصف/البطاقة التي فُتحت
  const lastId = useRef(null), wsRef = useRef(null), focusTo = useRef(null);
  // v56.90 (ملاحظة التصميم 2): keep = التنقل بالمرقّم ⇒ التركيز يبقى على زر المرقّم (لا ينتقل للعنوان)
  const setRecId = (id, keep) => { if (id) lastId.current = id; focusTo.current = keep ? null : (id ? 'head' : 'row'); setRecId0(id); };
  useEffect(() => { const w = wsRef.current, t = focusTo.current; if (!w || !t) return; focusTo.current = null;
    const el = t === 'head' ? w.querySelector('#shv-rec-title') : (lastId.current && (w.querySelector('[data-shv-row="' + lastId.current + '"] .shv-open') || w.querySelector('[data-shv-card="' + lastId.current + '"]')));
    if (el) { try { el.focus({ preventScroll: false }); } catch { } } }, [recId]);
  const saveFav = (n, d) => { const nx = addFav(favs, n, st, defs, d); setFavs(nx); writeFavs(null, fk, nx); };
  const rmFav = (n) => { const nx = delFav(favs, n); setFavs(nx); writeFavs(null, fk, nx); };

  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const sbSupId = useMemo(() => { if (!supBal) return ''; const fs = (st.facets || []).filter(f => f.f === 'sup'); if (!fs.length) return '';
    const m = (org.suppliers || []).filter(x => fs.every(fc => facetMatch({ supplierName: x.name }, fc, defs.fields))); return m.length === 1 ? m[0].id : ''; }, [supBal, st, org, defs]);
  const sbBal = useMemo(() => (supBal && sbSupId ? supBal.of(sbSupId) : null), [sbSupId, org, ops]); // eslint-disable-line
  const pg = pageOf(found.length, off, PAGE);
  const page = found.slice(pg.offset, pg.offset + pg.limit);
  const groups = st.gb ? groupRows(page, groupBy[st.gb], st.gb === 'st' ? ST_ORDER : null) : null;
  const kbGroups = groupRows(page, groupBy[st.gb || 'st'], (st.gb || 'st') === 'st' ? ST_ORDER : null);
  if (!st.gb) ST_ORDER.forEach(k => { if (!kbGroups.some(g => g.k === k) && !(st.flt || []).some(f => ['open', 'overdue', 'paid'].includes(f))) kbGroups.push({ k, ...SUP_INV_ST[k], rows: [] }); });
  if (!st.gb) kbGroups.sort((a, b) => ST_ORDER.indexOf(a.k) - ST_ORDER.indexOf(b.k));
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  useEffect(() => { if (recId && !rec) setRecId(null); }, [recId, rec]);
  const nameOf = (r) => L('فاتورة ', 'Bill ') + (r.invoiceNo || '—') + ' — ' + (r.supplierName || '');
  const stBadge = (r) => <span className={'badge ' + SUP_INV_ST[r._st].badge} data-shv-st={r._st}>{L(SUP_INV_ST[r._st].ar, SUP_INV_ST[r._st].en)}</span>;
  const listTitle = L('فواتير الموردين', 'Supplier bills');

  const cols = [
    { k: 'no', ar: 'الفاتورة', en: 'Bill', render: r => <span className="shv-no"><span className="num"><Ltr>{r.invoiceNo || '—'}</Ltr></span>{r.jeNo ? <small className="num"><Ltr>{r.jeNo}</Ltr></small> : null}</span> },
    { k: 'sup', ar: 'المورد', en: 'Supplier', render: r => r.supplierName },
    { k: 'br', ar: 'الفرع', en: 'Branch', hideM: true, render: r => <span className="shv-dim">{r.branchName || L('المركز الرئيسي', 'Head office')}</span> },
    { k: 'date', ar: 'التاريخ', en: 'Date', hideM: true, render: r => <span className="num"><Ltr>{r.date || '—'}</Ltr></span> },
    { k: 'due', ar: 'الاستحقاق', en: 'Due', render: r => <span className={'num' + (r._st === 'overdue' ? ' shv-late' : '')}><Ltr data-shv-date>{r.dueDate || '—'}</Ltr></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: stBadge },
    { k: 'amt', ar: 'القيمة', en: 'Amount', num: true, sum: r => r.amount, fmt: money, hideM: true, render: r => money(r.amount) },
    { k: 'rem', ar: 'المتبقي', en: 'Balance', num: true, sum: r => r._rem, fmt: money, render: r => <span className={r._rem > 0 ? 'shv-strong' : 'shv-dim'}>{money(r._rem)}</span> },
  ];
  const card = (r) => { const pct = r.amount > 0 ? Math.max(0, Math.min(100, Math.round(r._paid / r.amount * 100))) : 100;
    return (<>
      <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r.invoiceNo || '—'}</Ltr></span>{stBadge(r)}</span>
      <span className="shv-cards"><bdi>{r.supplierName}</bdi></span>
      <span className="shv-cardm"><span className="num"><Ltr>{money(r.amount)}</Ltr></span><span className="shv-dim">{L('المتبقي', 'Balance')} <b className="num"><Ltr>{money(r._rem)}</Ltr></b></span></span>
      <span className="shv-prog" aria-hidden="true"><i style={{ inlineSize: pct + '%' }} /></span>
      <span className="shv-cardf"><span className={'num' + (r._st === 'overdue' ? ' shv-late' : ' shv-dim')}>{L('يستحق ', 'Due ')}<Ltr data-shv-due>{r.dueDate || '—'}</Ltr></span><span className="shv-dim"><bdi>{r.branchName || ''}</bdi></span></span>
    </>); };
  const more = [
    canPay && onNewSvc && { ar: 'فاتورة خدمات ومصروفات', en: 'Services & expenses bill', icon: Plus, onClick: onNewSvc, data: 'data-shv-newsvc' },
    canPay && onImport && { ar: 'استيراد من Excel', en: 'Import from Excel', icon: Upload, onClick: onImport },
    onPrintOpen && { ar: 'طباعة الفواتير المفتوحة', en: 'Print open bills', icon: Printer, onClick: onPrintOpen },
    canPartners && goTab && { ar: 'بطاقات الموردين (جهات الاتصال)', en: 'Supplier cards (contacts)', icon: Users, onClick: () => goTab('partners') },
  ];
  const emptyAll = <><b>{L('لا فواتير موردين بعد.', 'No supplier bills yet.')}</b><p>{L('سجّل فاتورة توريد من «جديد»، والمشتريات الآجلة المربوطة بموردين في الورديات تظهر هنا تلقائيًا.', 'Record a bill with «New»; credit purchases linked to suppliers in shifts appear here automatically.')}</p>
    {canPay && <button type="button" className="btn sm pri shv-44" onClick={onNew}><Plus size={16} />{L('فاتورة جديدة', 'New bill')}</button>}</>;
  const emptyQ = <><b>{L('لا نتائج لهذا البحث.', 'No results for this search.')}</b><p>{L('غيّر المرشحات أو امسح البحث.', 'Change the filters or clear the search.')}</p>
    <button type="button" className="btn sm shv-44" onClick={() => setSt({ facets: [], flt: [], gb: '' })} data-shv-clear>{L('مسح البحث', 'Clear search')}</button></>;
  const info = <InfoTip title={listTitle}>
    <p>{L('كل مصروف آجل مربوط بمورد في وردية معتمدة يظهر هنا فاتورةً باستحقاق = تاريخ الوردية + مهلة المورد — بأثر رجعي على كل الورديات السابقة.',
      'Every credit expense linked to a supplier in an approved shift appears here as a bill, due on the shift date plus the supplier’s terms — retroactively for all past shifts.')}</p>
    <p>{L('قيدها المحاسبي هو قيد الوردية نفسه (لا ازدواج)، وسدادها من هنا يولّد قيده (ذمم الموردين / البنك) ويظهر في كشف المورد بدفتر الشركاء.',
      'Its journal entry is the shift’s own entry (no duplication); paying it here creates the payment entry (payables / bank) and it appears on the supplier statement.')}</p>
  </InfoTip>;

  /* ---------- النموذج (السجل الواحد) ---------- */
  if (rec) {
    const i = found.findIndex(r => r.id === rec.id); const at = i >= 0 ? i : 0;
    const S = supInvStepsOf(rec, rec._rem, rec._paid, td);
    const stored = rec.source === 'stored';
    const vat = typeof rec.vatAmt === 'number' ? rec.vatAmt : null; const net = vat != null ? Math.round((rec.amount - vat) * 100) / 100 : null;
    const order = rec.poId && (ops.purchaseOrders || []).find(p =>
      p.id === rec.poId && p.supplierId === rec.supplierId &&
      String(p.branchId || '') === String(rec.branchId || ''));
    const receiptIds = new Set((rec.grnRefs || []).filter(Boolean));
    const receipts = (order?.grns || []).filter(g => g.grn && (receiptIds.has(g.id) || g.invoiceId === rec.id));
    const receiptNumbers = [...new Set([...String(rec.grn || '').split(/[,،]/).map(n => n.trim()).filter(Boolean),
      ...receipts.map(g => g.grn)])];
    const hasPurchaseSource = !!(rec.poId || rec.poNo || receiptNumbers.length);
    const kindAr = rec.creditNote ? L('إشعار دائن من مورد', 'Supplier credit note') : rec.kind === 'svc' ? L('فاتورة خدمات ومصروفات', 'Services & expenses bill') : rec.source === 'closing' ? L('فاتورة من وردية', 'Bill from a shift') : L('فاتورة توريد', 'Supply bill');
    const days = rec.dueDate ? Math.round((new Date(rec.dueDate) - new Date(td)) / 864e5) : null;
    const term = rec._rem <= 0 || days == null ? '—' : days < 0 ? (isEn() ? <><Ltr>{Math.abs(days)}</Ltr> days late</> : <>متأخر <Ltr>{Math.abs(days)}</Ltr> يوم</>) : days === 0 ? L('اليوم', 'Today') : <><Ltr>{days}</Ltr>{L(' يوم', ' days')}</>;
    const log = chatterOf(rec, canAudit ? ((pulse || {}).audit || []) : [], money);
    const acts = [
      canPay && rec._rem > 0 && { k: 'pay', pri: true, ar: 'سداد', en: 'Pay', icon: Banknote, on: () => onPay(rec) },
      canEdit(rec) && { k: 'edit', ar: 'تعديل', en: 'Edit', icon: Pencil, on: () => onEdit(rec) },
      canReset && canReset(rec) && { k: 'reset', ar: 'إعادة إلى مسودة', en: 'Reset to draft', icon: Pencil, on: () => onReset(rec) },   // v56.232
      canPdn(rec) && { k: 'pdn', ar: 'إشعار مدين', en: 'Debit note', icon: FileMinus, on: () => onPdn(rec) },
      canCopy(rec) && { k: 'copy', ar: 'نسخ', en: 'Duplicate', icon: Copy, on: () => onCopy(rec) },
    ].filter(Boolean);
    return (
      <div className="shv-ws" data-shv-ws="form" ref={wsRef}>
        <ControlPanel crumbs={[{ ar: 'فواتير الموردين', en: 'Supplier bills', onClick: () => setRecId(null) }, { ar: rec.invoiceNo || '—', en: rec.invoiceNo || '—' }]}
          primary={canPay && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('جديد', 'New')}</button>}
          pager={<Pager pg={{ from: at + 1, to: at + 1, total: found.length || 1, prev: at > 0 ? at - 1 : null, next: at < found.length - 1 ? at + 1 : null }} onGo={(k) => setRecId(found[k].id, true)} label={L('التنقل بين السجلات', 'Record navigation')} />} />
        <div className="shv-form">
          <div className="shv-sheetw">
            <div className="shv-fbar">
              <div className="shv-facts">{acts.map(a => <button key={a.k} type="button" className={'btn sm shv-44' + (a.pri ? ' pri' : '')} onClick={a.on} data-shv-act={a.k}><a.icon size={15} aria-hidden="true" />{L(a.ar, a.en)}</button>)}
                {!acts.length && <span className="shv-muted">{L('لا إجراءات متاحة لهذه الفاتورة بصلاحيتك.', 'No actions available for this bill with your permissions.')}</span>}</div>
              <StatusBar steps={S.steps} extra={S.late ? <span className="badge b-rose" data-shv-late>{L('متأخرة عن الاستحقاق', 'Past due')}</span> : null} />
            </div>
            <article className="shv-sheet" aria-labelledby="shv-rec-title">
              <div className="shv-sh">
                <div><div className="shv-kind">{kindAr}</div><h2 id="shv-rec-title" className="num" tabIndex={-1}><Ltr>{rec.invoiceNo || '—'}</Ltr></h2><div className="shv-sup"><bdi>{rec.supplierName}</bdi></div></div>
                <div className="shv-big"><span>{L('المتبقي', 'Balance due')}</span><b className="num"><Ltr>{money(rec._rem)}</Ltr></b></div>
              </div>
              <div className="shv-cols">
                <FieldGrid fields={[
                  { ar: 'المورد', en: 'Supplier', v: rec.supplierName },
                  { ar: 'الفرع', en: 'Branch', v: rec.branchName || L('المركز الرئيسي', 'Head office') },
                  { ar: 'التصنيف', en: 'Class', v: clsAr(rec._cls) },
                  { ar: 'رقم القيد', en: 'Entry no.', v: rec.jeNo ? <DocLink to={{ e: 'inv:' + rec.id }} title={L('استعراض القيد', 'View entry')}><span className="num"><Ltr>{rec.jeNo}</Ltr></span></DocLink> : null },
                  rec.importNo && { ar: 'دفعة الاستيراد', en: 'Import batch', v: <span className="num"><Ltr>{rec.importNo}</Ltr></span> },
                ]} />
                <FieldGrid fields={[
                  { ar: 'تاريخ الفاتورة', en: 'Bill date', v: <span className="num"><Ltr>{rec.date || '—'}</Ltr></span> },
                  { ar: 'الاستحقاق', en: 'Due date', v: <span className={'num' + (S.late ? ' shv-late' : '')}><Ltr data-shv-date>{rec.dueDate || '—'}</Ltr></span> },
                  { ar: 'المهلة', en: 'Terms left', v: term },
                  { ar: 'طريقة الدفع', en: 'Payment method', v: rec.pm && pmLabel ? pmLabel(rec.pm) : null },
                  rec.cur && { ar: 'العملة', en: 'Currency', v: <span className="num"><Ltr>{money(rec.fcAmount) + ' ' + rec.cur + ' @ ' + rec.fxRate}</Ltr></span> },
                ]} />
              </div>
              {hasPurchaseSource && <section className="shv-lines" aria-label={L('مستندات دورة الشراء', 'Purchase documents')} data-shv-purchase-trace>
                <h3>{L('مستندات دورة الشراء', 'Purchase documents')}</h3>
                <FieldGrid fields={[
                  { ar: 'أمر الشراء', en: 'Purchase order', v: <Ltr>{rec.poNo || order?.poNo || '—'}</Ltr> },
                  { ar: 'مستندات الاستلام', en: 'Goods receipts', v: receiptNumbers.length ? receiptNumbers.map(no => {
                    const receipt = receipts.find(g => g.grn === no);
                    return <div key={no} data-shv-bill-receipt><Ltr>{no}</Ltr>{receipt?.date && <> · <Ltr>{receipt.date}</Ltr></>}</div>;
                  }) : L('لا رقم استلام مرتبط', 'No linked receipt number') },
                  rec.poNet != null && { ar: 'صافي المقابل في أمر الشراء', en: 'Purchase order net', v: <Ltr>{money(rec.poNet)}</Ltr> },
                  rec.varPct != null && { ar: 'فرق السعر المسجّل', en: 'Recorded price variance', v: <Ltr>{rec.varPct + '%'}</Ltr> },
                  stored && !!rec.jeNo && { ar: 'الأثر المحاسبي', en: 'Accounting entries', v: <DocLink to={{ inv: rec.id }} style={{ minHeight: 44, minWidth: 44 }} title={L('استعراض قيود الفاتورة والسداد', 'View bill and payment entries')}><Ltr>{rec.jeNo}</Ltr></DocLink> },
                ]} />
              </section>}
              {(rec.lines || []).length > 0 && <div className="shv-lines"><h3>{L('البنود', 'Lines')}</h3><div className="tw"><table className="shv-tb sm">
                <thead><tr><th scope="col">{L('الصنف', 'Item')}</th><th scope="col" className="num">{L('الكمية', 'Qty')}</th><th scope="col" className="num">{L('تكلفة الوحدة', 'Unit cost')}</th><th scope="col" className="num">{L('الصافي', 'Net')}</th></tr></thead>
                <tbody>{rec.lines.map((l, k) => <tr key={k}><td>{l.desc || l.name || '—'}</td><td className="num">{l.uomQty != null ? l.uomQty + ' ' + (l.uomName || '') : l.qty}</td><td className="num">{money(l.unitCost)}</td><td className="num">{money(l.net != null ? l.net : (Number(l.qty) || 0) * (Number(l.unitCost) || 0))}</td></tr>)}</tbody></table></div></div>}
              {(rec.expLines || []).length > 0 && <div className="shv-lines"><h3>{L('البنود', 'Lines')}</h3><div className="tw"><table className="shv-tb sm">
                <thead><tr><th scope="col">{L('البيان', 'Description')}</th><th scope="col">{L('الحساب', 'Account')}</th><th scope="col" className="num">{L('الصافي', 'Net')}</th><th scope="col" className="num">{L('الضريبة', 'VAT')}</th></tr></thead>
                <tbody>{rec.expLines.map((l, k) => <tr key={k}><td>{l.desc}</td><td className="num">{l.accCode}</td><td className="num">{money(l.net)}</td><td className="num">{money(l.vat)}</td></tr>)}</tbody></table></div></div>}
              <dl className="shv-tot">
                {net != null && <div><dt>{L('الصافي', 'Net')}</dt><dd className="num">{money(net)}</dd></div>}
                {vat != null && <div><dt>{L('ضريبة المدخلات', 'Input VAT')}</dt><dd className="num">{money(vat)}</dd></div>}
                <div className="t"><dt>{L('الإجمالي', 'Total')}</dt><dd className="num">{money(rec.amount)}</dd></div>
                <div><dt>{L('المسدد', 'Paid')}</dt><dd className="num">{money(rec._paid)}</dd></div>
                <div className="r"><dt>{L('المتبقي', 'Balance due')}</dt><dd className="num">{money(rec._rem)}</dd></div>
              </dl>
              {stored && (() => { const pays = (Array.isArray(rec.payments) ? rec.payments : []).filter(p => p && p.id), vps = Array.isArray(rec.voidedPayments) ? rec.voidedPayments : [];   // v56.116 سجل الدفعات + الملغاة (قراءة دائمًا؛ الإلغاء والتعديل للمالك مع المفتاح)
                if (!(payVoidOn(org) || vps.length) || (!pays.length && !vps.length)) return null; const can = !!(canVoidPay && onVoidPay && canVoidPay(rec));
                const src = (p) => p.cv ? L('سند صرف ' + p.cv, 'Voucher ' + p.cv) : p.fund === '1101' ? L('الخزينة', 'Cash') : L('البنك', 'Bank');
                return <div className="shv-lines" data-shv-pays><h3>{L('سجل الدفعات', 'Payments')}</h3><div className="tw"><table className="shv-tb sm">
                  <thead><tr><th scope="col">{L('التاريخ', 'Date')}</th><th scope="col" className="num">{L('المبلغ', 'Amount')}</th><th scope="col">{L('المصدر', 'Source')}</th><th scope="col">{L('الحالة', 'Status')}</th>{can && <th scope="col"><span className="sr-only">{L('إجراءات', 'Actions')}</span></th>}</tr></thead>
                  <tbody>{pays.map(p => <tr key={p.id} data-shv-pay={p.id}><td className="num"><Ltr>{String(p.date || '').slice(0, 10)}</Ltr></td><td className="num">{money(p.amount)}</td><td>{src(p)}</td><td>{L('قائمة', 'Active')}</td>
                    {can && <td><button type="button" className="btn sm shv-44" onClick={() => onVoidPay(rec, p, false)} data-shv-voidpay>{L('إلغاء', 'Cancel')}</button>{' '}<button type="button" className="btn sm shv-44" onClick={() => onVoidPay(rec, p, true)} data-shv-editpay>{L('تعديل', 'Edit')}</button></td>}</tr>)}
                    {vps.map(p => <tr key={'v' + p.id} data-shv-voided={p.id} style={{ opacity: 0.75 }}><td className="num"><Ltr>{String(p.date || '').slice(0, 10)}</Ltr></td><td className="num" style={{ textDecoration: 'line-through' }}>{money(p.amount)}</td><td>{src(p)}</td>
                      <td><span className="badge b-rose">{L('ملغاة', 'Voided')}</span> <small>{p.voidReason} · {p.voidedBy} · <Ltr>{String(p.voidedAt || '').slice(0, 10)}</Ltr></small></td>{can && <td />}</tr>)}</tbody></table></div></div>; })()}
              {!stored && <p className="shv-muted">{L('فاتورة مشتقة من وردية: تُعدَّل من الإغلاق اليومي، وتُسدَّد من هنا.', 'Derived from a shift: edit it from the daily closing; pay it here.')}</p>}
            </article>
          </div>
          <Chatter entries={log} attachments={attachmentsOf(rec)} canAudit={canAudit} onAttach={goTab ? () => goTab('archive') : null} />
        </div>
      </div>);
  }

  /* ---------- شريط المؤشرات (س2): مؤشرات الفواتير تطبّق مرشحها؛ مؤشرا الالتزامات الثابتة يفتحان قسمهما (ليستا فواتير) ---------- */
  const only = (id) => (st.flt || []).length === 1 && st.flt[0] === id;
  const kStrip = kpis ? <KpiStrip label={L('مؤشرات فواتير الموردين', 'Supplier bill indicators')} items={[
    { id: 'open', ar: 'مستحقات الموردين', en: 'Supplier payables', value: money(kpis.outstanding), tone: 'brass', sub: { n: kpis.openN, ar: 'فاتورة مفتوحة', en: 'open bills' }, on: only('open'), onClick: () => setSt({ ...st, flt: only('open') ? [] : ['open'] }) },
    { id: 'overdue', ar: 'متأخرة عن الاستحقاق', en: 'Overdue', value: money(kpis.overdue), tone: 'rose', sub: { n: kpis.overdueN, ar: 'فاتورة', en: 'bills' }, on: only('overdue'), onClick: () => setSt({ ...st, flt: only('overdue') ? [] : ['overdue'] }) },
    kpis.onFixed && { id: 'fixed', nav: true, ar: 'التزامات الشهر الثابتة', en: 'Fixed monthly obligations', value: money(kpis.fixed), tone: 'sky', sub: { n: kpis.fixedN, ar: 'فرع · فتح القسم', en: 'branches · open section' }, onClick: kpis.onFixed },
    kpis.onFixed && { id: 'fixedUnpaid', nav: true, ar: 'غير المسدد من الثابتة', en: 'Unpaid fixed obligations', value: money(kpis.fixedUnpaid), tone: 'amber', sub: { ar: 'فتح القسم', en: 'Open section' }, onClick: kpis.onFixed },
  ]} /> : null;

  /* ---------- القائمة / البطاقات ---------- */
  return (
    <div className="shv-ws" data-shv-ws={view} ref={wsRef}>
      <ControlPanel crumbs={[{ ar: 'فواتير الموردين', en: 'Supplier bills' }]} info={info}
        primary={canPay && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('جديد', 'New')}</button>}
        actions={<MoreMenu ariaLabel={L('إجراءات أخرى', 'More actions')} label={<><Ellipsis size={16} aria-hidden="true" /><span className="shv-hm">{L('إجراءات', 'Actions')}</span></>} items={more} />}
        search={<SearchFacets defs={defs} st={st} setSt={setSt} favs={favs} onSaveFav={saveFav} onDelFav={rmFav} onApplyFav={(f) => setSt(f.st)} />}
        pager={<Pager pg={pg} onGo={setOff} />}
        switcher={<ViewSwitcher views={['list', 'kanban']} cur={view} onPick={setView} />} />
      {supBal && sbBal && kStrip ? <p className="sbal-scope" data-sbal-all>{L('كل الموردين', 'All suppliers')}</p> : null}
      {kStrip}
      {supBal && sbBal && supBal.card(sbBal)}
      <ResultContext total={rows.length} matching={found.length} st={st} setSt={setSt} />
      {view === 'list'
        ? <ListView cols={cols} rows={page} groups={groups} onOpen={r => setRecId(r.id)} keyOf={r => r.id} nameOf={nameOf} empty={rows.length ? emptyQ : emptyAll} />
        : <KanbanView groups={kbGroups} card={card} onOpen={r => setRecId(r.id)} keyOf={r => r.id} nameOf={nameOf} head={g => money(g.rows.reduce((t, r) => t + (Number(r._rem) || 0), 0))} empty={rows.length ? emptyQ : emptyAll} />}
    </div>);
}
