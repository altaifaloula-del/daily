/* v56.90 «واجهة العمل v2» الدفعة 1 (قرار المالك 2026-12-01): الأصناف والأرصدة داخل تطبيق «المخزون والمنتجات».
   الصنف سجل رئيسي بلا مراحل ⇒ لا شريط حالة؛ يعرض حقائق المخزون والتكلفة (الرصيد، متوسط التكلفة، القيمة، حد الطلب، الرصيد بالمستودع).
   الأرقام من دوال الشاشة القائمة نفسها (balOf/avgOf/stockByWh). «جديد» و«تعديل» و«حركة الصنف» والاستيراد تفتح نوافذ Inventory.jsx القائمة. معطّل افتراضيًا. */
import React, { useMemo } from 'react';
import { History, Pencil, Upload, Download, Printer, Plus } from 'lucide-react';
import { money } from '../../App.jsx';
import { ITEM_ST, itemStateOf, applySearch, recChatter } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt } from './ShellV2.jsx';

const ORDER = ['low', 'near', 'ok', 'nostock', 'off'];
const TYPE_EN = { stock: 'Stock', consumable: 'Consumable', service: 'Service', sale: 'Stock' };
const q3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;

/** items = قائمة العرض القائمة (itemsSeq(vis(items))) · facts(it) ⇒ { bal, avg, stocked, type, typeAr, typeC, bin, byWh: [{ name, qty }] } */
export function ItemsApp({ me, pulse, items, facts, stockValue, costM, canW, onNew, onEdit, onLedger, onImport, onTemplate, onPrint, notices, canAudit }) {
  const rows = useMemo(() => (items || []).map(it => { const F = facts(it) || {}; const bal = q3(F.bal);
    return { ...it, _bal: bal, _avg: Number(F.avg) || 0, _stk: !!F.stocked, _type: F.type || 'stock', _typeAr: F.typeAr || '', _typeC: F.typeC || 'b-dim', _bin: F.bin || '', _byWh: F.byWh || [],
      _val: F.stocked ? Math.max(0, bal) * (Number(F.avg) || 0) : 0, _st: itemStateOf(it, bal, !!F.stocked), _cat: String(it.cat || '').trim() }; }), [items, facts]);
  const types = [...new Set(rows.map(r => r._type === 'sale' ? 'stock' : r._type))];
  const defs = useMemo(() => ({
    fields: { name: r => r.name, code: r => [r.code, r.barcode].filter(Boolean).join(' '), cat: r => r._cat },
    fieldsMeta: { name: { ar: 'اسم الصنف', en: 'Item name' }, code: { ar: 'الرمز أو الباركود', en: 'Code or barcode' }, cat: { ar: 'الفئة', en: 'Category' } },
    filters: [
      { id: 'active', grp: 'st', ar: 'النشطة', en: 'Active', test: r => r.isActive !== false },
      { id: 'low', grp: 'st', ar: 'تحت الحد الأدنى', en: 'Below minimum', test: r => r._st === 'low' },
      { id: 'near', grp: 'st', ar: 'قاربت الحد', en: 'Near minimum', test: r => r._st === 'near' },
      { id: 'off', grp: 'st', ar: 'المؤرشفة', en: 'Archived', test: r => r.isActive === false },
      { id: 'stocked', grp: 'tp', ar: 'أصناف مخزنية', en: 'Stock items', test: r => r._stk },
      ...types.filter(t => t !== 'stock').map(t => ({ id: 'tp_' + t, grp: 'tp', ar: (rows.find(r => r._type === t) || {})._typeAr || t, en: TYPE_EN[t] || t, test: r => r._type === t })),
      { id: 'neg', grp: 'fl', ar: 'رصيد سالب', en: 'Negative balance', test: r => r._stk && r._bal < 0 },
      { id: 'nocat', grp: 'fl', ar: 'بلا فئة', en: 'No category', test: r => !r._cat },
    ],
    groups: [{ id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'tp', ar: 'النوع', en: 'Type' }, { id: 'cat', ar: 'الفئة', en: 'Category' }],
  }), [rows.length, types.join(',')]);
  const groupBy = { st: r => ({ k: r._st, ...ITEM_ST[r._st] }), tp: r => ({ k: r._type === 'sale' ? 'stock' : r._type, ar: r._typeAr || r._type, en: TYPE_EN[r._type] || r._type }),
    cat: r => ({ k: r._cat || '-', ar: r._cat || 'بلا فئة', en: r._cat || 'No category' }) };
  // س4: الافتراضي «النشطة» (كما في الشاشة القائمة)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'items', defs, initSt: { facets: [], flt: ['active'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => L('صنف ', 'Item ') + (r.code ? r.code + ' — ' : '') + (r.name || '');
  const stB = (r) => <StBadge m={ITEM_ST} k={r._st} />;
  const balTxt = (r) => (r._stk ? <span className={'num' + (r._bal < 0 ? ' shv-late' : ' shv-strong')}><Ltr>{r._bal}</Ltr></span> : <span className="shv-dim">—</span>);
  const cols = [
    { k: 'name', ar: 'الصنف', en: 'Item', render: r => <span className="shv-no"><bdi className="shv-strong">{r.name}</bdi><small className="shv-code"><Ltr>{[r.code, r.barcode].filter(Boolean).join(' · ') || '—'}</Ltr></small></span> },
    { k: 'tp', ar: 'النوع', en: 'Type', hideM: true, render: r => <span className={'badge ' + r._typeC}>{L(r._typeAr, TYPE_EN[r._type])}</span> },
    { k: 'unit', ar: 'الوحدة', en: 'Unit', hideM: true, render: r => <span className="shv-dim"><bdi>{r.unit || '—'}</bdi></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: r => <span className="shv-stc">{stB(r)}{r._stk && (Number(r.minQty) || 0) > 0 ? <small className="shv-dim">{L('الحد ', 'Min ')}<Ltr>{r.minQty}</Ltr></small> : null}</span> },
    { k: 'avg', ar: costM === 'fifo' ? 'تكلفة الوحدة (FIFO)' : 'متوسط التكلفة', en: costM === 'fifo' ? 'Unit cost (FIFO)' : 'Average cost', num: true, hideM: true, render: r => money(r._avg) },
    { k: 'val', ar: 'القيمة', en: 'Value', num: true, hideM: true, sum: r => r._val, fmt: money, render: r => (r._stk ? money(r._val) : '—') },
    { k: 'bal', ar: 'الرصيد', en: 'Balance', num: true, render: balTxt },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><bdi className="shv-strong">{r.name}</bdi>{stB(r)}</span>
    <span className="shv-cardm"><span className="shv-dim">{L('الرصيد', 'Balance')} {balTxt(r)} <bdi>{r.unit || ''}</bdi></span>{r._stk ? <span className="num"><Ltr>{money(r._val)}</Ltr></span> : null}</span>
    <span className="shv-cardf"><span className="num shv-dim"><Ltr>{r.code || '—'}</Ltr></span>{r._stk && (Number(r.minQty) || 0) > 0 ? <span className="shv-dim">{L('الحد ', 'Min ')}<Ltr>{r.minQty}</Ltr></span> : <span className={'badge ' + r._typeC}>{L(r._typeAr, TYPE_EN[r._type])}</span>}</span>
  </>);
  const title = L('الأصناف والأرصدة', 'Items & balances');
  // قرار المالك 2026-12-01: الوصف يتبع سياسة التكلفة القائمة (costMethod) — الرقم نفسه لا يتغير
  const fifo = costM === 'fifo';
  const info = <InfoTip title={title}>
    <p>{fifo ? L('القيمة = الرصيد الموجب × تكلفة الوحدة بسياسة التكلفة الحالية: الوارد أولًا يصرف أولًا (FIFO).', 'Value = positive balance × unit cost under the current costing policy: first in, first out (FIFO).')
      : L('القيمة = الرصيد الموجب × تكلفة الوحدة بسياسة التكلفة الحالية: المتوسط المرجّح.', 'Value = positive balance × unit cost under the current costing policy: weighted average.')}</p>
    <p>{L('الرصيد إجمالي المنشأة: كل المستودعات ومعه ما في الطريق، والرصيد الإجمالي السالب للصنف يُحسب صفرًا. هذه قيمة تشغيلية من أرصدة الكميات، وليست رصيد حساب المخزون في الدفاتر، ولا قياسًا بالتكلفة أو صافي القيمة القابلة للتحقق أيهما أقل.',
      'The balance is the company total: all warehouses plus stock in transit, and an item whose total balance is negative counts as zero. This is an operational value from quantity balances — not the inventory account balance in the books, and not a lower-of-cost-and-net-realisable-value measurement.')}</p>
    <p>{L('«اطلب الآن» عند بلوغ حد الطلب، و«قارب الحد» حتى 130% منه.', '«Reorder now» at the minimum, «Near minimum» up to 130% of it.')}</p></InfoTip>;

  if (rec) {
    const log = recChatter('item', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id] });
    const acts = [canW && onEdit && { k: 'edit', pri: true, ar: 'تعديل', en: 'Edit', icon: Pencil, on: () => onEdit(rec) }, rec._stk && onLedger && { k: 'ledger', ar: 'حركة الصنف', en: 'Item movements', icon: History, on: () => onLedger(rec) }];
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'الأصناف والأرصدة', en: 'Items & balances', onClick: () => setRecId(null) }, { ar: rec.name || '—', en: rec.name || '—' }]}
        primary={canW && onNew && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('جديد', 'New')}</button>}
        pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={acts} status={<span className="shv-sbw" data-shv-nostatus>{stB(rec)}</span>}
        chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind"><span className={'badge ' + rec._typeC}>{L(rec._typeAr, TYPE_EN[rec._type])}</span></div>
            <h2 id="shv-rec-title" tabIndex={-1}><bdi>{rec.name}</bdi></h2><div className="shv-sup num"><Ltr>{[rec.code, rec.barcode].filter(Boolean).join(' · ') || '—'}</Ltr></div></div>
          <div className="shv-big"><span>{L('الرصيد', 'Balance')}</span><b className="num">{rec._stk ? <><Ltr>{rec._bal}</Ltr> <bdi>{rec.unit || ''}</bdi></> : '—'}</b></div>
        </div>
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'الرمز', en: 'Code', v: rec.code ? <span className="num"><Ltr>{rec.code}</Ltr></span> : null },
            { ar: 'الباركود', en: 'Barcode', v: rec.barcode ? <span className="num"><Ltr>{rec.barcode}</Ltr></span> : null },
            { ar: 'الفئة', en: 'Category', v: rec._cat ? <bdi>{rec._cat}</bdi> : null },
            { ar: 'الوحدة الأساسية', en: 'Base unit', v: rec.unit ? <bdi>{rec.unit}</bdi> : null },
            rec.purchaseUnit && { ar: 'وحدة الشراء', en: 'Purchase unit', v: <><bdi>{rec.purchaseUnit}</bdi> = <Ltr>{rec.purchaseFactor || 1}</Ltr> <bdi>{rec.unit || ''}</bdi></> },
            rec._bin && { ar: 'موقع التخزين', en: 'Bin location', v: <span className="num"><Ltr>{rec._bin}</Ltr></span> },
          ]} />
          <FieldGrid fields={[
            { ar: fifo ? 'تكلفة الوحدة (FIFO)' : 'متوسط التكلفة', en: fifo ? 'Unit cost (FIFO)' : 'Average cost', num: true, v: money(rec._avg) },
            { ar: 'التكلفة المرجعية', en: 'Reference cost', num: true, v: rec.cost != null && rec.cost !== '' ? money(rec.cost) : null },
            rec._stk && { ar: 'القيمة', en: 'Value', num: true, v: money(rec._val) },
            rec._stk && { ar: 'حد الطلب الأدنى', en: 'Reorder minimum', v: (Number(rec.minQty) || 0) > 0 ? <span className="num"><Ltr>{rec.minQty}</Ltr></span> : null },
            rec.isActive === false && { ar: 'أُرشف', en: 'Archived', v: <span className="num"><Ltr>{String(rec.archivedAt || '').slice(0, 10)}</Ltr>{rec.archivedBy ? <> · <bdi>{rec.archivedBy}</bdi></> : null}</span> },
          ]} />
        </div>
        {rec._stk && rec._bal < 0 && <p className="shv-late" data-shv-flag="neg">{L('رصيد سالب: المبيعات خصمت أكثر من الرصيد المسجّل — سجّل التوريد أو التحويل الناقص، أو اعتمد جردًا.', 'Negative balance: sales deducted more than the recorded balance — record the missing receipt or transfer, or approve a stocktake.')}</p>}
        {rec._stk && rec._byWh.length > 0 && <div className="shv-lines"><h3>{L('الرصيد بالمستودع', 'Balance by warehouse')}</h3><div className="tw"><table className="shv-tb sm">
          <thead><tr><th scope="col">{L('المستودع', 'Warehouse')}</th><th scope="col" className="num">{L('الرصيد', 'Balance')}</th></tr></thead>
          <tbody>{rec._byWh.map(w => <tr key={w.id || w.name} data-shv-whbal><td><bdi>{w.name}</bdi></td><td className={'num' + (w.qty < 0 ? ' shv-late' : '')}><Ltr>{q3(w.qty)}</Ltr></td></tr>)}</tbody></table></div></div>}
      </RecordForm>);
  }

  const n = (f) => rows.filter(f).length;
  const kpis = <KpiStrip label={L('مؤشرات المخزون', 'Inventory indicators')} items={[
    { id: 'stocked', ar: fifo ? 'قيمة المخزون (بالتكلفة — FIFO)' : 'قيمة المخزون (بالتكلفة — المتوسط المرجّح)', en: fifo ? 'Stock value (at cost — FIFO)' : 'Stock value (at cost — weighted average)', value: money(stockValue), tone: 'brass', sub: { n: n(r => r._stk), ar: 'صنف مخزني', en: 'stock items' }, ...kpiFlt(st, setSt, 'stocked') },
    { id: 'low', ar: 'تحت الحد الأدنى', en: 'Below minimum', value: String(n(r => r._st === 'low')), tone: 'rose', sub: { ar: 'اطلب الآن', en: 'reorder now' }, ...kpiFlt(st, setSt, 'low') },
    { id: 'near', ar: 'قاربت الحد', en: 'Near minimum', value: String(n(r => r._st === 'near')), tone: 'amber', sub: { ar: 'حتى 130% من الحد', en: 'up to 130% of the minimum' }, ...kpiFlt(st, setSt, 'near') },
    { id: 'off', ar: 'المؤرشفة', en: 'Archived', value: String(n(r => r.isActive === false)), tone: 'sky', sub: { ar: 'تبقى في التقارير', en: 'kept in reports' }, ...kpiFlt(st, setSt, 'off') },
  ]} />;
  const emptyAll = <><b>{L('لا أصناف بعد.', 'No items yet.')}</b><p>{L('أضف أصناف مخزونك (أرز، لحم، زيت…) ليبدأ التتبع.', 'Add your stock items (rice, meat, oil…) to start tracking.')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'الأصناف والأرصدة', en: 'Items & balances' }} info={info} onNew={canW ? onNew : null} defs={defs} kpis={kpis} notices={notices}
    more={[onPrint && { ar: 'طباعة الأرصدة', en: 'Print balances', icon: Printer, onClick: onPrint }, canW && onImport && { ar: 'استيراد من Excel', en: 'Import from Excel', icon: Upload, onClick: onImport, data: 'data-shv-import' },
      canW && onTemplate && { ar: 'نموذج الاستيراد', en: 'Import template', icon: Download, onClick: onTemplate }]}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} stOrder={ORDER} stMeta={{ ...ITEM_ST, nostock: { ...ITEM_ST.nostock, opt: true }, off: { ...ITEM_ST.off, opt: true } }} nameOf={nameOf}
    headSum={g => money(g.rows.reduce((t, r) => t + (r._val || 0), 0))} emptyAll={emptyAll} />;
}
