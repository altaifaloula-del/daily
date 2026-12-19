/* v56.371 — «استعراض المنتجات»: نافذة كتالوج للقراءة فقط (طلب المالك 2026-12-19) في نقطة البيع والمشتريات والمبيعات والمخزون.
   المفتاح org.uiCfg.prodBrowse (مطفأ افتراضيًا) ⇒ الزر لا يظهر أصلًا. لا كتابة: لا commit ولا حفظ ولا شبكة.
   الأرقام من دوال المخزون نفسها: stockByWh (الرصيد، كل المستودعات والطريق) وitemAvgCosts (متوسط التكلفة) وrecipeCost (تكلفة المنتج). */
import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, ArrowRight, ImageOff, Package } from 'lucide-react';
import { Modal, money, stockByWh, itemAvgCosts, recipeCost, isStocked, whOf, whName, domOk } from '../../App.jsx';
import { PB_TITLE, PB_ST, prodBrowseOn, pbRows, pbCats, pbFilter, pbByWh, pbScope } from '../../prod-browse.js';

const css = `
.pbx-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.pbx-bar .inp{flex:1 1 220px;min-width:180px}
.pbx-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.pbx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;max-height:62vh;overflow:auto;padding:2px}
.pbx-card{display:flex;flex-direction:column;gap:6px;text-align:start;border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--card,transparent);cursor:pointer;font:inherit;color:inherit;min-width:0}
.pbx-card:hover,.pbx-card:focus-visible{border-color:var(--brass);outline:none}
.pbx-img{width:100%;aspect-ratio:4/3;object-fit:contain;border-radius:8px;background:var(--ink3,transparent);display:grid;place-items:center;color:var(--faint)}
.pbx-name{font-weight:700;font-size:13px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pbx-meta{display:flex;justify-content:space-between;gap:6px;align-items:center;font-size:12px;flex-wrap:wrap}
.pbx-dim{color:var(--dim);font-size:11.5px}
.pbx-det{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:16px}
.pbx-det .pbx-img{aspect-ratio:1/1}
.pbx-fl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px;align-items:baseline}
.pbx-fl dt{color:var(--dim)}
.pbx-fl dd{margin:0;font-weight:600;text-align:start}
@media (max-width:640px){.pbx-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-height:none}.pbx-det{grid-template-columns:1fr}}
`;

const Img = ({ r }) => r.img ? <img className="pbx-img" src={r.img} alt="" loading="lazy" /> : <span className="pbx-img" aria-hidden="true"><ImageOff size={22} /></span>;
const StB = ({ r }) => <span className={'badge ' + (PB_ST[r.st] || PB_ST.na).c}>{(PB_ST[r.st] || PB_ST.na).ar}</span>;
const qtyTxt = (v, unit) => v == null ? '—' : <><span className="num" dir="ltr">{v}</span>{unit ? <> {unit}</> : null}</>;

/** النافذة نفسها. ctx: 'pos' | 'buy' | 'sales' | 'inv' — يحدد التبويب الافتراضي (المنتجات للبيع، الأصناف للشراء والمخزون) */
export function ProductBrowser({ org, ops, ctx = 'pos', branchId = '', showCost = false, focusId = '', onClose }) {
  const SB = useMemo(() => stockByWh(org, ops || {}), [org, ops]);
  const AVG = useMemo(() => (showCost ? itemAvgCosts(org, ops || {}) : {}), [org, ops, showCost]);
  const whs = whOf(org);
  const scope = pbScope(SB, whs, branchId, !(org && org.dirOnly));
  const R = useMemo(() => pbRows(org, { bal: scope.bal, avg: AVG, showCost, isStocked, domOk: (p) => !branchId || domOk(org, branchId, p),
    costOf: (p) => { if (!(p.parts || []).length) return null; const c = recipeCost(org, p.parts, AVG); return c.miss ? null : c.cost; } }), [org, scope.bal, AVG, showCost, branchId]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [kind, setKind] = useState(() => (ctx === 'buy' || ctx === 'inv') && R.items.length ? 'item' : (R.prods.length ? 'prod' : 'item'));
  const [f, setF] = useState({ q: '', cat: '', st: '' });
  const [sel, setSel] = useState(() => focusId ? 'p:' + focusId : '');
  useEffect(() => { if (focusId) setSel('p:' + focusId); }, [focusId]);
  const rows = kind === 'item' ? R.items : R.prods;
  const cats = useMemo(() => pbCats(rows), [rows]);
  const shown = useMemo(() => pbFilter(rows, { ...f, hideOff: ctx === 'pos' }), [rows, f, ctx]);
  const rec = sel ? [...R.prods, ...R.items].find(r => r.key === sel) : null;
  const pick = (k) => { setKind(k); setF(x => ({ ...x, cat: '' })); };


  let body;
  if (rec) {
    const W = rec.itemId && !scope.na ? pbByWh(SB.byWh, whs, rec.itemId, rec.q, (id) => whName(org, id)) : [];
    const other = rec.kind === 'prod' && rec.itemId ? R.items.find(x => x.id === rec.itemId) : rec.kind === 'item' && rec.prodId ? R.prods.find(x => x.id === rec.prodId) : null;
    body = (<div data-pbx-detail={rec.key}>
      <button type="button" className="btn sm gh" style={{ marginBottom: 10 }} onClick={() => setSel('')} data-pbx-back><ArrowRight size={14} />كل المنتجات</button>
      <div className="pbx-det">
        <Img r={rec} />
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>{rec.name}</h3>
          <div className="row" style={{ gap: 6, marginBottom: 10, flexWrap: 'wrap' }}><span className="badge b-dim">{rec.kind === 'prod' ? 'منتج بيع' : 'صنف مخزني'}</span><StB r={rec} />{rec.off && <span className="badge b-dim">مخفي من نقطة البيع</span>}</div>
          <dl className="pbx-fl">
            <dt>الفئة</dt><dd>{rec.cat || 'بلا فئة'}</dd>
            <dt>الرمز / الباركود</dt><dd><span className="num" dir="ltr">{rec.code.length ? rec.code.join(' · ') : '—'}</span></dd>
            {rec.unit && <><dt>الوحدة</dt><dd>{rec.unit}</dd></>}
            <dt>سعر البيع</dt><dd><span className="num">{rec.price == null ? '—' : money(rec.price)}</span></dd>
            {showCost && <><dt>{rec.kind === 'prod' ? 'تكلفة المنتج' : 'متوسط التكلفة'}</dt><dd>{rec.cost == null ? 'غير معروفة' : <span className="num">{money(rec.cost)}</span>}</dd></>}
            <dt>{scope.label}</dt><dd>{qtyTxt(rec.bal, rec.kind === 'item' ? rec.unit : '')}</dd>
            {rec.minQty > 0 && <><dt>حد الطلب</dt><dd>{qtyTxt(rec.minQty)}</dd></>}
            {other && <><dt>{rec.kind === 'prod' ? 'الصنف المخزني' : 'منتج البيع'}</dt><dd><button type="button" className="btn sm gh" onClick={() => setSel(other.key)}>{other.name}</button></dd></>}
          </dl>
          {rec.kind === 'prod' && rec.bal != null && rec.q !== 1 && <div className="pbx-dim" style={{ marginTop: 8 }} data-pbx-q-note>الرصيد بوحدة البيع: رصيد الصنف المخزني ÷ <span className="num">{rec.q}</span> {other ? other.unit : ''} لكل وحدة.</div>}
          {scope.na && <div className="pbx-dim" style={{ marginTop: 8 }}>الأرصدة تظهر على جهاز المركز أو لفرع له مستودع.</div>}
          {rec.bal == null && !scope.na && <div className="pbx-dim" style={{ marginTop: 8 }}>{rec.kind === 'prod' ? 'لا رصيد لهذا المنتج: ليس مربوطًا بصنف مخزني واحد (منتج بوصفة أو بلا وصفة).' : 'صنف غير مخزني (خدمة أو مستهلك) — لا رصيد له.'}</div>}
          {W.length > 0 && <div style={{ marginTop: 12 }}><b style={{ fontSize: 13 }}>الرصيد بالمستودع</b>
            <div className="tw"><table className="tb" style={{ fontSize: 12.5 }} data-pbx-wh><thead><tr><th>المستودع</th><th>الرصيد</th></tr></thead>
              <tbody>{W.map(w => <tr key={w.id}><td>{w.name}</td><td className="num" style={{ color: w.qty < 0 ? 'var(--rose)' : undefined }}>{w.qty}</td></tr>)}</tbody></table></div></div>}
        </div>
      </div>
    </div>);
  } else {
    body = (<>
      <div className="pbx-bar">
        {R.prods.length > 0 && R.items.length > 0 && <div className="row" style={{ gap: 6 }} role="tablist" aria-label="نوع العرض">
          <button type="button" role="tab" aria-selected={kind === 'prod'} className={'btn sm' + (kind === 'prod' ? ' pri' : ' gh')} onClick={() => pick('prod')} data-pbx-kind="prod">منتجات البيع ({R.prods.length})</button>
          <button type="button" role="tab" aria-selected={kind === 'item'} className={'btn sm' + (kind === 'item' ? ' pri' : ' gh')} onClick={() => pick('item')} data-pbx-kind="item">الأصناف المخزنية ({R.items.length})</button>
        </div>}
        <input className="inp" type="search" placeholder="بحث بالاسم أو الباركود…" aria-label="بحث في المنتجات" value={f.q} onChange={e => setF(x => ({ ...x, q: e.target.value }))} data-pbx-q autoFocus />
        <select className="sel" style={{ width: 'auto', minWidth: 140, flex: '0 0 auto' }} aria-label="التوفر" value={f.st} onChange={e => setF(x => ({ ...x, st: e.target.value }))} data-pbx-st>
          <option value="">كل الأرصدة</option><option value="in">متوفر</option><option value="low">منخفض</option><option value="out">نفد</option>
        </select>
      </div>
      {cats.length > 1 && <div className="pbx-chips" role="group" aria-label="الفئات">
        <button type="button" className={'btn sm' + (!f.cat ? ' pri' : ' gh')} onClick={() => setF(x => ({ ...x, cat: '' }))}>الكل</button>
        {cats.map(c => <button type="button" key={c.cat} className={'btn sm' + (f.cat === c.cat ? ' pri' : ' gh')} onClick={() => setF(x => ({ ...x, cat: c.cat }))} data-pbx-cat={c.cat}>{c.cat === '-' ? 'بلا فئة' : c.cat} <span className="num">({c.n})</span></button>)}
      </div>}
      {shown.length ? <div className="pbx-grid" data-pbx-grid>{shown.map(r => (
        <button type="button" key={r.key} className="pbx-card" onClick={() => setSel(r.key)} data-pbx-card={r.key}>
          <Img r={r} />
          <span className="pbx-name">{r.name}</span>
          <span className="pbx-meta"><b className="num">{r.price == null ? '—' : money(r.price)}</b><StB r={r} /></span>
          <span className="pbx-meta pbx-dim"><span>{r.cat || 'بلا فئة'}</span><span>{r.bal == null ? '' : <>الرصيد {qtyTxt(r.bal, r.kind === 'item' ? r.unit : '')}</>}</span></span>
        </button>))}</div>
        : <div className="empty" data-pbx-empty>{rows.length ? 'لا نتائج — غيّر البحث أو الفئة.' : kind === 'item' ? 'لا أصناف مخزنية بعد.' : 'لا منتجات بيع بعد.'}</div>}
    </>);
  }
  return (
    <Modal title={PB_TITLE} sub={<><span>للاطلاع فقط</span> · <span>{scope.label}</span></>} icon={LayoutGrid} wide onClose={onClose}
      foot={<span className="pbx-dim" style={{ marginInlineEnd: 'auto' }}>{!rec && <><span>المعروض</span> <span className="num">{shown.length} / {rows.length}</span> · </>}<span>الأرصدة كما في «الأصناف والأرصدة» بالمخزون</span></span>}>
      <style>{css}</style>
      <div data-pbx data-pbx-ctx={ctx}>{body}</div>
    </Modal>);
}

/** الزر: لا يظهر إلا مع المفتاح. يفتح النافذة ويغلقها فقط. */
export function ProdBrowseBtn({ org, ops, ctx, branchId, showCost, label = PB_TITLE, className = 'btn sm gh' }) {
  const [open, setOpen] = useState(false);
  if (!prodBrowseOn(org)) return null;
  return (<>
    <button type="button" className={className} onClick={() => setOpen(true)} data-pbx-open={ctx}><Package size={14} />{label}</button>
    {open && <ProductBrowser org={org} ops={ops} ctx={ctx} branchId={branchId} showCost={showCost} onClose={() => setOpen(false)} />}
  </>);
}

/** شريط رفيع في أعلى التطبيق (المشتريات والمخزون) — يحمل الزر وحده، ولا يُرسم شيء مع المفتاح المطفأ */
export function ProdBrowseBar(props) {
  if (!prodBrowseOn(props.org)) return null;
  return <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }} data-pbx-bar><ProdBrowseBtn {...props} /></div>;
}

