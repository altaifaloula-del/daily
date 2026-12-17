/* نموذج أولي «واجهة العمل v2» — مكوّنات مشتركة (معطّلة افتراضيًا: لا تُرسم إلا بـ org.uiShell.v2 === true)
   TopMenu · ControlPanel · SearchFacets · ViewSwitcher · Pager · ListView · KanbanView · StatusBar · FieldGrid · Chatter · InfoTip
   الأنماط فقط مستوحاة من أنظمة ERP الحديثة؛ الألوان والخطوط من رموز الهوية القائمة (styles.js ← .shv-*) — لا لون جديد.
   المواصفة: docs/design/ERP_SHELL_V2_SPEC.md */
import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { LayoutGrid, ChevronDown, ChevronLeft, ChevronRight, Search, X, Filter, Layers, Star, List, SquareKanban, Menu, Paperclip, History, StickyNote, ShieldCheck, Plus, Ellipsis, AlertTriangle } from 'lucide-react';
import resultContextStyle from './result-context.css?inline';
import { isEn } from '../../i18n.js';
import { initials, favKey, readFavs, writeFavs, addFav, delFav, favState, defaultView, groupRows, pageOf } from '../../ui-shell.js';
import { InfoTip } from '../ui/InfoTip.jsx';   // مكوّن v56.86 الموحّد — لا نسخة ثانية
export { InfoTip };
/* داخل الواجهة الجديدة تظهر «i» دائمًا (القرار: org.uiShell.v2 تفعيل صريح أصلًا) — مستقلة عن مفتاح المنصة org.uiCfg.infoTips.
   خارجها تبقى الشاشات كما في v56.86 (InfoNote تتبع المفتاح). */
/** سطر «عنوان + i» بديل الفقرة الشارحة الطويلة داخل الواجهة الجديدة */
export function ExplainRow({ title, children }) {
  return <div className="shv-expl"><span>{title}</span><InfoTip title={title}>{children}</InfoTip></div>;
}

export const L = (ar, en) => (isEn() ? (en || ar) : ar);
const lbl = (x) => (x ? L(x.ar, x.en) : '');
const pad = (n) => String(n).padStart(2, '0');
/** وقت بأرقام لاتينية (لا أرقام هندية) */
export const fmtAt = (ms) => { if (!ms) return '—'; const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
/** عزل اتجاه لتاريخ/رقم/رمز داخل نص عربي (لا ينعكس ترتيبه: 2026-12-03 لا 03-12-2026) */
export const Ltr = ({ children, ...rest }) => <bdi dir="ltr" className="shv-ltr" {...rest}>{children}</bdi>;
const focusEl = (el) => { try { el && el.focus({ preventScroll: false }); } catch { } };
/** تنقّل بلوحة المفاتيح داخل قائمة منبثقة: أسهم، Home/End، Tab يغلق */
const menuKeys = (e, onClose) => { const box = e.currentTarget.closest('[role=menu]') || e.currentTarget; const it = [...box.querySelectorAll('[role=menuitem]')]; if (!it.length) return; const i = it.indexOf(document.activeElement);
  const go = (j) => { e.preventDefault(); focusEl(it[(j + it.length) % it.length]); };
  if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i < 0 ? it.length - 1 : i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(it.length - 1);
  else if (e.key === 'Tab' && onClose) onClose(false); };
const useEsc = (on, fn) => useEffect(() => { if (!on) return; const h = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fn(); } }; document.addEventListener('keydown', h, true); return () => document.removeEventListener('keydown', h, true); }, [on, fn]);
const useOutside = (on, refs, fn) => useEffect(() => { if (!on) return; const h = (e) => { if (refs.every(r => !r.current || !r.current.contains(e.target))) fn(); };
  document.addEventListener('pointerdown', h, true); return () => document.removeEventListener('pointerdown', h, true); }, [on, fn]);

/* ============ TopMenu: شريط قوائم التطبيق + زر شبكة التطبيقات ============
   menus: [{ id, ar, en, items: [{ k, ar, en }] }] — القائمة ذات البند الواحد رابط مباشر */
export function TopMenu({ app, icon: AppIcon, menus, cur, onPick, onHome, end }) {
  const [open, setOpen] = useState(null); const [burger, setBurger] = useState(false);
  const wrap = useRef(null); const st = useRef({ open: null, burger: false }); st.current = { open, burger };
  // الإغلاق: back=true ⇒ يعود التركيز للزر الذي فتح القائمة (Esc)، والنقر خارجها لا يسحب التركيز
  const closeAll = useCallback((back = true) => { const { open: o, burger: b } = st.current; setOpen(null); setBurger(false);
    if (back && wrap.current) setTimeout(() => focusEl(b ? wrap.current.querySelector('[data-shv-burger]') : o ? wrap.current.querySelector('[data-shv-mt="' + o + '"]') : null), 0); }, []);
  useEsc(!!open || burger, closeAll);
  useOutside(!!open || burger, [wrap], () => closeAll(false));
  const gs = (menus || []).filter(m => (m.items || []).length);
  const pick = (k) => { closeAll(false); onPick(k); };
  const keyNav = (e) => menuKeys(e, closeAll);
  const focusIn = (sel, last) => setTimeout(() => { const L0 = wrap.current ? [...wrap.current.querySelectorAll(sel + ' [role=menuitem]')] : []; focusEl(last ? L0[L0.length - 1] : L0[0]); }, 0);
  const openMenu = (id, focus) => { setOpen(o => (o === id ? null : id)); if (focus) focusIn('[data-shv-menu="' + id + '"]', focus === 'last'); };
  // v56.90 (ملاحظة التصميم 1): Tab من زر قائمة مفتوحة، أو خروج التركيز من الشريط بأي طريقة، يغلق القائمة (بلا سحب للتركيز)
  const onBlurOut = (e) => { if ((st.current.open || st.current.burger) && e.relatedTarget && wrap.current && !wrap.current.contains(e.relatedTarget)) closeAll(false); };
  const bdg = (n) => (n ? <span className="badge b-amber shv-mb num" aria-label={L('بانتظار إجراء: ', 'Needs action: ') + n}>{n}</span> : null);
  const mBdg = (m) => m.items.reduce((t, x) => t + (Number(x.badge) || 0), 0);
  return (
    <header className="shv-top" ref={wrap} onBlur={onBlurOut} data-shv-top>
      <button type="button" className="shv-home" onClick={onHome} aria-label={L('شبكة التطبيقات', 'Apps grid')} title={L('شبكة التطبيقات', 'Apps grid')} data-shv-home><LayoutGrid size={20} /></button>
      <div className="shv-app">{AppIcon && <AppIcon size={18} aria-hidden="true" />}<b>{lbl(app)}</b></div>
      <nav className="shv-menus" aria-label={L('قوائم التطبيق', 'App menus')}>
        {gs.map(m => { const act = m.items.some(x => x.k === cur);
          if (m.items.length === 1) { const x = m.items[0]; return <button key={m.id} type="button" className={'shv-mt' + (act ? ' on' : '')} aria-current={act ? 'page' : undefined} onClick={() => pick(x.k)} data-shv-mt={m.id}>{lbl(x)}{bdg(x.badge)}</button>; }
          return (<div key={m.id} className="shv-mw">
            <button type="button" className={'shv-mt' + (act ? ' on' : '') + (open === m.id ? ' open' : '')} aria-haspopup="menu" aria-expanded={open === m.id} onClick={() => openMenu(m.id)}
              onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const lastF = e.key === 'ArrowUp' ? 'last' : 'first'; if (open !== m.id) openMenu(m.id, lastF); else focusIn('[data-shv-menu="' + m.id + '"]', lastF === 'last'); }
                else if (e.key === 'Tab' && open === m.id) closeAll(false); }} data-shv-mt={m.id}>
              {lbl(m)}{bdg(mBdg(m))}<ChevronDown size={14} className="shv-car" aria-hidden="true" /></button>
            {open === m.id && <div className="shv-dd" role="menu" aria-label={lbl(m)} data-shv-menu={m.id} onKeyDown={keyNav}>
              {m.items.map(x => <button key={x.k} type="button" role="menuitem" tabIndex={-1} className={'shv-mi' + (x.k === cur ? ' on' : '')} aria-current={x.k === cur ? 'page' : undefined} onClick={() => pick(x.k)} data-shv-mi={x.k}>{lbl(x)}{bdg(x.badge)}</button>)}
            </div>}
          </div>); })}
      </nav>
      <span className="shv-sp" />
      {end}
      <button type="button" className="shv-burger" aria-haspopup="menu" aria-expanded={burger} aria-label={L('قوائم التطبيق', 'App menus')} onClick={() => { const nx = !burger; setBurger(nx); if (nx) focusIn('[data-shv-burger-menu]'); }}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !burger) { e.preventDefault(); setBurger(true); focusIn('[data-shv-burger-menu]'); } else if (e.key === 'Tab' && burger) closeAll(false); }} data-shv-burger><Menu size={20} />{bdg(gs.reduce((t, m) => t + mBdg(m), 0))}</button>
      {burger && <div className="shv-sheet-m" role="menu" aria-label={L('قوائم التطبيق', 'App menus')} onKeyDown={keyNav} data-shv-burger-menu>
        {gs.map(m => <div key={m.id} className="shv-sg" role="group" aria-labelledby={'shv-sg-' + m.id}><div className="shv-sgh" id={'shv-sg-' + m.id} role="presentation">{lbl(m)}</div>
          {m.items.map(x => <button key={x.k} type="button" role="menuitem" tabIndex={-1} className={'shv-mi' + (x.k === cur ? ' on' : '')} aria-current={x.k === cur ? 'page' : undefined} onClick={() => pick(x.k)}>{lbl(x)}{bdg(x.badge)}</button>)}</div>)}
      </div>}
    </header>);
}

/* ============ ControlPanel: المسار + «جديد» + البحث + المرقّم + مبدّل العرض ============ */
export function ControlPanel({ crumbs, info, primary, actions, search, pager, switcher }) {
  const cs = (crumbs || []).filter(Boolean);
  return (
    <div className="shv-cp" data-shv-cp>
      <div className="shv-cp1">
        <nav className="shv-bc" aria-label={L('مسار الموقع', 'Breadcrumb')}><ol>
          {cs.map((c, i) => { const last = i === cs.length - 1; return <li key={i}>{last ? <b aria-current="page" data-shv-crumb-cur><bdi>{lbl(c)}</bdi></b> : <button type="button" className="shv-bcl" onClick={c.onClick}><bdi>{lbl(c)}</bdi></button>}
            {!last && <span className="shv-bcs" aria-hidden="true">/</span>}</li>; })}
        </ol></nav>
        {info}
        {search && <div className="shv-cp-search">{search}</div>}
      </div>
      <div className="shv-cp2">
        <div className="shv-cp-act">{primary}{actions}</div>
        <span className="shv-sp" />
        {pager}{switcher}
      </div>
    </div>);
}
/** قائمة إجراءات ثانوية (⋯) */
/* v56.92: pri ⇒ زر أساسي («جديد» بأكثر من نوع: سند قبض/صرف…) و dataKey يستبدل data-shv-more */
export function MoreMenu({ label, ariaLabel, items, pri, dataKey }) {
  const [open, setOpen] = useState(false); const w = useRef(null), tb = useRef(null);
  const close = useCallback((back = true) => { setOpen(false); if (back) setTimeout(() => focusEl(tb.current), 0); }, []); useEsc(open, close); useOutside(open, [w], () => close(false));
  const it = (items || []).filter(Boolean); if (!it.length) return null;
  const openF = (last) => { setOpen(true); setTimeout(() => { const L0 = w.current ? [...w.current.querySelectorAll('[role=menuitem]')] : []; focusEl(last ? L0[L0.length - 1] : L0[0]); }, 0); };
  const name = ariaLabel || L('إجراءات أخرى', 'More actions');
  return (<div className="shv-mw" ref={w} onBlur={(e) => { if (open && e.relatedTarget && w.current && !w.current.contains(e.relatedTarget)) close(false); }}>
    <button ref={tb} type="button" className={pri ? 'btn pri shv-44' : 'btn sm gh shv-44'} aria-haspopup="menu" aria-expanded={open} aria-label={name} title={name} onClick={() => (open ? close(false) : openF(false))}
      onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openF(e.key === 'ArrowUp'); } else if (e.key === 'Tab' && open) close(false); }} {...{ [dataKey || 'data-shv-more']: '' }}>{label}<ChevronDown size={14} aria-hidden="true" /></button>
    {open && <div className="shv-dd" role="menu" aria-label={name} onKeyDown={(e) => menuKeys(e, close)}>{it.map((x, i) => <button key={i} type="button" role="menuitem" tabIndex={-1} className="shv-mi" onClick={() => { close(false); x.onClick(); }} {...(x.data ? { [x.data]: '' } : {})}>{x.icon ? <x.icon size={14} aria-hidden="true" /> : null}{lbl(x)}</button>)}</div>}
  </div>);
}

/* ============ SearchFacets: نص + مرشحات + تجميع + مفضلات ============
   defs: { fields: {k: fn}, fieldsMeta: {k: {ar,en}}, filters: [{id, grp, ar, en}], groups: [{id, ar, en}] }
   st: { facets: [{f, v}], flt: [ids], gb: id } */
export function SearchFacets({ defs, st, setSt, favs, onSaveFav, onDelFav, onApplyFav }) {
  const [q, setQ] = useState(''); const [panel, setPanel] = useState(false); const [sug, setSug] = useState(false); const [act, setAct] = useState(0); const [favName, setFavName] = useState(''); const [favDef, setFavDef] = useState(false);
  const w = useRef(null), inp = useRef(null), tg = useRef(null); const lid = useId().replace(/:/g, ''), pid = useId();
  const pRef = useRef(false); pRef.current = panel;
  // Esc: لوحة المرشحات ⇒ يعود التركيز لزرها؛ الاقتراحات ⇒ يبقى في الحقل
  const close = useCallback((back = true) => { const wasPanel = pRef.current; setPanel(false); setSug(false); if (back && wasPanel) setTimeout(() => focusEl(tg.current), 0); }, []);
  useEsc(panel || sug, close); useOutside(panel || sug, [w], () => close(false));
  const fm = defs.fieldsMeta || {}; const opts = [...Object.keys(fm).map(k => ({ f: k, ...fm[k] })), { f: 'any', ar: 'أي حقل', en: 'Any field' }];
  const add = (f) => { const v = q.trim(); if (!v) return; setSt({ ...st, facets: [...(st.facets || []), { f, v }] }); setQ(''); setSug(false); };
  const flts = defs.filters || []; const on = st.flt || [];
  const grpsOn = [...new Set(flts.filter(f => on.includes(f.id)).map(f => f.grp || f.id))];
  const chips = [
    ...(st.facets || []).map((fc, i) => ({ key: 'f' + i, icon: Search, txt: (fc.f === 'any' ? L('أي حقل', 'Any') : lbl(fm[fc.f])) + ': ' + fc.v, node: <>{fc.f === 'any' ? L('أي حقل', 'Any') : lbl(fm[fc.f])}: <bdi>{fc.v}</bdi></>, rm: () => setSt({ ...st, facets: st.facets.filter((_, j) => j !== i) }) })),
    ...grpsOn.map(g => ({ key: 'g' + g, icon: Filter, txt: flts.filter(f => (f.grp || f.id) === g && on.includes(f.id)).map(lbl).join(L(' أو ', ' or ')), rm: () => setSt({ ...st, flt: on.filter(id => (flts.find(f => f.id === id) || {}).grp !== g && id !== g) }) })),
    ...(st.gb ? [{ key: 'gb', icon: Layers, txt: lbl((defs.groups || []).find(g => g.id === st.gb)), rm: () => setSt({ ...st, gb: '' }) }] : []) ];
  const tog = (id) => setSt({ ...st, flt: on.includes(id) ? on.filter(x => x !== id) : [...on, id] });
  const grpKeys = [...new Set(flts.map(f => f.grp || f.id))];
  return (
    <div className="shv-search" ref={w} data-shv-search>
      <div className="shv-sbox" onClick={() => inp.current && inp.current.focus()}>
        <Search size={16} className="shv-sic" aria-hidden="true" />
        {chips.map(c => <span key={c.key} className="shv-chip" data-shv-chip><c.icon size={12} aria-hidden="true" /><span>{c.node || c.txt}</span>
          <button type="button" aria-label={L('إزالة ', 'Remove ') + c.txt} onClick={(e) => { e.stopPropagation(); c.rm(); }}><X size={12} /></button></span>)}
        <input ref={inp} className="shv-sin" value={q} placeholder={chips.length ? '' : L('بحث…', 'Search…')} aria-label={L('بحث', 'Search')} role="combobox" aria-expanded={sug && !!q.trim()} aria-controls={lid} aria-autocomplete="list"
          aria-activedescendant={sug && q.trim() ? lid + '-o' + act : undefined}
          onChange={e => { setQ(e.target.value); setSug(true); setAct(0); }} onFocus={() => setSug(true)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(opts[act] ? opts[act].f : 'any'); } else if (e.key === 'ArrowDown') { e.preventDefault(); setAct(a => Math.min(opts.length - 1, a + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(a => Math.max(0, a - 1)); }
            else if (e.key === 'Backspace' && !q && chips.length) chips[chips.length - 1].rm(); }} data-shv-q />
        <button ref={tg} type="button" className="shv-stog" aria-label={L('المرشحات والتجميع والمفضلة', 'Filters, group by and favourites')} aria-expanded={panel} aria-controls={pid} onClick={(e) => { e.stopPropagation(); setPanel(p => !p); setSug(false); }} data-shv-ftog><ChevronDown size={16} /></button>
      </div>
      {sug && q.trim() && <ul className="shv-sug" id={lid} role="listbox" aria-label={L('ابحث في', 'Search in')}>
        {opts.map((o, i) => <li key={o.f} id={lid + '-o' + i} role="option" aria-selected={i === act} className={i === act ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); add(o.f); }}>
          {L('ابحث في ', 'Search ')}<b>{lbl(o)}</b>{L(' عن: ', ' for: ')}<i><bdi>{q.trim()}</bdi></i></li>)}
      </ul>}
      {panel && <div className="shv-panel" id={pid} role="region" aria-label={L('المرشحات والتجميع والمفضلة', 'Filters, group by and favourites')} data-shv-panel>
        <section><h3><Filter size={15} aria-hidden="true" />{L('المرشحات', 'Filters')}</h3>
          {grpKeys.map((g, gi) => <div key={g} className={gi ? 'shv-pg sep' : 'shv-pg'}>
            {flts.filter(f => (f.grp || f.id) === g).map(f => <label key={f.id} className="shv-opt"><input type="checkbox" checked={on.includes(f.id)} onChange={() => tog(f.id)} data-shv-flt={f.id} /><span>{lbl(f)}</span></label>)}</div>)}
        </section>
        <section><h3><Layers size={15} aria-hidden="true" />{L('تجميع حسب', 'Group by')}</h3>
          {(defs.groups || []).map(g => <label key={g.id} className="shv-opt"><input type="radio" name={pid + 'gb'} checked={st.gb === g.id} onChange={() => setSt({ ...st, gb: g.id })} data-shv-gb={g.id} /><span>{lbl(g)}</span></label>)}
          {st.gb && <button type="button" className="btn sm gh shv-44" onClick={() => setSt({ ...st, gb: '' })}>{L('بلا تجميع', 'No grouping')}</button>}
        </section>
        <section><h3><Star size={15} aria-hidden="true" />{L('المفضلة', 'Favourites')}</h3>
          {(favs || []).length === 0 && <p className="shv-muted">{L('لا بحث محفوظ بعد.', 'No saved searches yet.')}</p>}
          {(favs || []).map(f => <div key={f.name} className="shv-fav"><button type="button" className="shv-favb" onClick={() => { onApplyFav(f); setPanel(false); }} data-shv-fav={f.name}>{f.def ? <Star size={13} aria-label={L('افتراضية', 'Default')} /> : null}<bdi>{f.name}</bdi></button>
            <button type="button" className="shv-x" aria-label={L('حذف المفضلة ', 'Delete favourite ') + f.name} onClick={() => onDelFav(f.name)}><X size={14} /></button></div>)}
          <div className="shv-favf"><input className="inp" style={{ minHeight: 44 }} value={favName} onChange={e => setFavName(e.target.value)} placeholder={L('اسم البحث الحالي', 'Name this search')} aria-label={L('اسم البحث الحالي', 'Name this search')} data-shv-favname />
            <label className="shv-opt"><input type="checkbox" checked={favDef} onChange={e => setFavDef(e.target.checked)} /><span>{L('افتراضي عند الفتح', 'Default on open')}</span></label>
            <button type="button" className="btn sm shv-44" disabled={!favName.trim()} onClick={() => { onSaveFav(favName, favDef); setFavName(''); setFavDef(false); }} data-shv-favsave>{L('حفظ البحث', 'Save search')}</button>
            <p className="shv-muted">{L('يُحفظ على هذا الجهاز فقط.', 'Saved on this device only.')}</p></div>
        </section>
      </div>}
    </div>);
}

/* ============ ViewSwitcher و Pager ============ */
export const VIEW_DEF = { list: { ar: 'قائمة', en: 'List', icon: List }, kanban: { ar: 'بطاقات', en: 'Kanban', icon: SquareKanban } };
export function ViewSwitcher({ views, cur, onPick }) {
  return <div className="shv-vs" role="group" aria-label={L('طريقة العرض', 'View')} data-shv-vs>
    {views.map(v => { const D = VIEW_DEF[v]; return <button key={v} type="button" className={cur === v ? 'on' : ''} aria-pressed={cur === v} aria-label={lbl(D)} title={lbl(D)} onClick={() => onPick(v)} data-shv-view={v}><D.icon size={18} /></button>; })}
  </div>;
}
export function Pager({ pg, onGo, label }) {
  const en = isEn(), PrevI = en ? ChevronLeft : ChevronRight, NextI = en ? ChevronRight : ChevronLeft; const w = useRef(null);
  if (!pg || !pg.total) return null;
  /* v56.90 (ملاحظة التصميم 2): التنقل يُبقي التركيز على زر المرقّم نفسه (لا ينتقل إلى عنوان السجل)؛
     وإن صار الزر معطّلًا (أول/آخر سجل) ينتقل التركيز إلى الزر الآخر بدل أن يضيع */
  const go = (k, which) => { onGo(k); setTimeout(() => { const b = w.current; if (!b) return; const me = b.querySelector('[data-shv-pg="' + which + '"]'), ot = b.querySelector('[data-shv-pg="' + (which === 'prev' ? 'next' : 'prev') + '"]');
    const t = me && !me.disabled ? me : (ot && !ot.disabled ? ot : null); if (t && document.activeElement !== t) focusEl(t); }, 0); };
  return <div className="shv-pager" role="group" aria-label={label || L('الصفحات', 'Pages')} ref={w} data-shv-pager>
    <span className="num" aria-live="polite"><Ltr data-shv-pgtxt>{(pg.from === pg.to ? pg.from : pg.from + '-' + pg.to) + ' / ' + pg.total}</Ltr></span>
    <button type="button" disabled={pg.prev == null} aria-label={L('السابق', 'Previous')} onClick={() => go(pg.prev, 'prev')} data-shv-pg="prev"><PrevI size={18} /></button>
    <button type="button" disabled={pg.next == null} aria-label={L('التالي', 'Next')} onClick={() => go(pg.next, 'next')} data-shv-pg="next"><NextI size={18} /></button>
  </div>;
}

/* ============ ListView ============
   cols: [{ k, ar, en, num, sum, hideM, render(row), title(row) }] · groups: [{k, ar, en, rows}] أو null */
/* v56.333 (طلب المالك 2026-12-16): sel اختياري — خانة تحديد لكل صف وتحديد صفحة العرض كلها: { ids: [معرفات], tog(id), set(ids) }. بدونه كما كان حرفيًا. */
export function ListView({ cols, rows, groups, onOpen, keyOf, nameOf, empty, sel }) {   // التركيز عند العودة: [data-shv-row=id] .shv-open
  const [shut, setShut] = useState({});
  const sumOf = (rs, c) => rs.reduce((t, r) => t + (Number(c.sum(r)) || 0), 0);
  const fmt = (c, v) => (c.fmt ? c.fmt(v) : v);
  const on = sel ? new Set(sel.ids) : null, n0 = cols.filter(c => !c.num).length + (sel ? 1 : 0);
  const row = (r) => <tr key={keyOf(r)} className={'shv-tr' + (on && on.has(keyOf(r)) ? ' shv-sel' : '')} onClick={() => onOpen(r)} data-shv-row={keyOf(r)}>
    {sel && <td className="shv-ck" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={on.has(keyOf(r))} onChange={() => sel.tog(keyOf(r))} aria-label={L('تحديد ', 'Select ') + nameOf(r)} data-shv-sel={keyOf(r)} /></td>}
    {cols.map((c, i) => <td key={c.k} className={(c.num ? 'num ' : '') + (c.hideM ? 'shv-hm' : '')} data-label={lbl(c)}>
      {i === 0 ? <button type="button" className="shv-open" onClick={(e) => { e.stopPropagation(); onOpen(r); }} aria-label={L('فتح ', 'Open ') + nameOf(r)}>{c.render(r)}</button> : c.render(r)}</td>)}</tr>;
  if (!rows.length) return <div className="shv-empty" data-shv-empty>{empty}</div>;
  return (
    <div className="shv-lw"><table className="shv-tb">
      <thead><tr>{sel && <th scope="col" className="shv-ck"><input type="checkbox" checked={rows.length > 0 && rows.every(r => on.has(keyOf(r)))} onChange={(e) => sel.set(e.target.checked ? [...new Set([...sel.ids, ...rows.map(keyOf)])] : sel.ids.filter(id => !rows.some(r => keyOf(r) === id)))} aria-label={L('تحديد كل الظاهر', 'Select all shown')} data-shv-sel-all /></th>}{cols.map(c => <th key={c.k} scope="col" className={(c.num ? 'num ' : '') + (c.hideM ? 'shv-hm' : '')}>{lbl(c)}</th>)}</tr></thead>
      {groups ? groups.map(g => { const closed = !!shut[g.k]; return (
        <tbody key={'g' + g.k} data-shv-group={g.k}>
          <tr className="shv-gh"><th colSpan={n0} scope="rowgroup">
            <button type="button" aria-expanded={!closed} onClick={() => setShut(s => ({ ...s, [g.k]: !closed }))}><ChevronDown size={14} className={closed ? 'shv-rot' : ''} aria-hidden="true" /><bdi>{lbl(g)}</bdi> <span className="shv-cnt num">({g.rows.length})</span></button></th>
            {cols.filter(c => c.num).map(c => <td key={c.k} className={'num' + (c.hideM ? ' shv-hm' : '')}>{c.sum ? fmt(c, sumOf(g.rows, c)) : ''}</td>)}</tr>
          {!closed && g.rows.map(row)}
        </tbody>); })
        : <tbody>{rows.map(row)}</tbody>}
      {cols.some(c => c.sum) && <tfoot><tr><th colSpan={n0} scope="row">{L('الإجمالي', 'Total')}</th>{cols.filter(c => c.num).map(c => <td key={c.k} className={'num' + (c.hideM ? ' shv-hm' : '')}>{c.sum ? fmt(c, sumOf(rows, c)) : ''}</td>)}</tr></tfoot>}
    </table></div>);
}

/* ============ KanbanView ============ */
export function KanbanView({ groups, card, onOpen, keyOf, nameOf, head, empty }) {
  if (!groups.some(g => g.rows.length)) return <div className="shv-empty" data-shv-empty>{empty}</div>;
  return (
    <div className="shv-kb" data-shv-kanban>
      {groups.map(g => <section key={g.k} className="shv-kc" aria-label={lbl(g) + ' (' + g.rows.length + ')'} data-shv-col={g.k}>
        <header className="shv-kch"><b><bdi>{lbl(g)}</bdi></b><span className="shv-cnt num">{g.rows.length}</span>{head ? <span className="shv-kcs num"><Ltr>{head(g)}</Ltr></span> : null}</header>
        <div className="shv-kcb">{g.rows.map(r => <button key={keyOf(r)} type="button" className="shv-card" onClick={() => onOpen(r)} aria-label={nameOf(r)} data-shv-card={keyOf(r)}>{card(r)}</button>)}
          {!g.rows.length && <p className="shv-muted">{L('لا سجلات', 'No records')}</p>}</div>
      </section>)}
    </div>);
}

/* ============ StatusBar و FieldGrid ============ */
export function StatusBar({ steps, extra }) {
  return <div className="shv-sbw"><ol className="shv-sb" aria-label={L('حالة السجل', 'Record status')} data-shv-status>
    {steps.map(s => <li key={s.id} className={(s.cur ? 'cur ' : '') + (s.done ? 'done' : '')} aria-current={s.cur ? 'step' : undefined} data-shv-step={s.id}>{lbl(s)}</li>)}
  </ol>{extra}</div>;
}
export function FieldGrid({ fields }) {
  return <dl className="shv-fg">{fields.filter(Boolean).map((f, i) => <div key={i} className="shv-fgi"><dt>{lbl(f)}{f.info}</dt><dd className={f.num ? 'num' : ''}>{f.v == null || f.v === '' ? '—' : f.v}</dd></div>)}</dl>;
}

/* ============ Chatter: سجل النشاط + الملاحظات + المرفقات ============
   entries من chatterOf (السجل نفسه + سجل التدقيق القائم) — الملاحظات معطّلة في النموذج (تحتاج قرار المالك) */
export function Chatter({ entries, attachments, onAttach, canAudit }) {
  const [tab, setTab] = useState('log'); const tid = useId().replace(/:/g, ''); const tl = useRef(null);
  const tabs = [['log', L('سجل النشاط', 'Activity'), History], ['note', L('ملاحظة', 'Note'), StickyNote], ['att', L('المرفقات', 'Attachments') + ' (' + (attachments || []).length + ')', Paperclip]];
  return (
    <aside className="shv-chat" aria-label={L('سجل النشاط', 'Activity log')} data-shv-chatter>
      <div className="shv-ct" role="tablist" aria-label={L('سجل النشاط', 'Activity log')} ref={tl}
        onKeyDown={(e) => { const ks = tabs.map(x => x[0]); const i = ks.indexOf(tab); const fwd = isEn() ? 'ArrowRight' : 'ArrowLeft', back = isEn() ? 'ArrowLeft' : 'ArrowRight';   // الأسهم تتبع الاتجاه
          let j = null; if (e.key === fwd) j = (i + 1) % ks.length; else if (e.key === back) j = (i - 1 + ks.length) % ks.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = ks.length - 1;
          if (j == null) return; e.preventDefault(); setTab(ks[j]); setTimeout(() => focusEl(tl.current && tl.current.querySelector('[data-shv-ctab="' + ks[j] + '"]')), 0); }}>
        {tabs.map(([k, t, I]) => <button key={k} type="button" role="tab" id={tid + k} aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} aria-controls={tid + k + 'p'} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-shv-ctab={k}><I size={15} aria-hidden="true" />{t}</button>)}
      </div>
      <div role="tabpanel" id={tid + tab + 'p'} aria-labelledby={tid + tab} className="shv-cpanel">
        {tab === 'log' && (entries.length ? <ol className="shv-log">{entries.map(e => <li key={e.k} data-shv-log={e.src}>
          <span className="shv-av" aria-hidden="true">{e.who ? initials(e.who) : <ShieldCheck size={14} />}</span>
          <div className="shv-le"><div className="shv-lh"><b><bdi>{e.who || L('النظام', 'System')}</bdi></b><time className="num"><Ltr>{fmtAt(e.at)}</Ltr></time>
            {e.src === 'audit' ? <span className="badge b-sky shv-src">{L('سجل التدقيق', 'Audit log')}</span> : <span className="badge b-dim shv-src">{L('من السجل', 'From record')}</span>}</div>
            <div className="shv-lt">{e.kind === 'pay' && e.amt != null ? <>{L('سدّد ', 'Paid ')}<Ltr data-shv-amt>{e.amt}</Ltr>{e.ref ? <>{L(' — مرجع ', ' — ref ')}<Ltr>{e.ref}</Ltr></> : null}</> : L(e.ar, e.en)}</div>
            {e.details ? <div className="shv-ld" dir="auto">{e.details}</div> : null}</div></li>)}</ol>
          : <p className="shv-muted">{L('لا نشاط مسجّل لهذا السجل.', 'No activity recorded for this record.')}</p>)}
        {tab === 'log' && !canAudit && <p className="shv-muted">{L('إدخالات سجل التدقيق تظهر لمن له صلاحية قراءته فقط.', 'Audit-log entries are shown only to users allowed to read it.')}</p>}
        {tab === 'note' && <div className="shv-note">
          <textarea className="inp" rows={3} disabled aria-label={L('ملاحظة داخلية', 'Internal note')} placeholder={L('ملاحظة داخلية…', 'Internal note…')} />
          <button type="button" className="btn sm shv-44" disabled>{L('إضافة ملاحظة', 'Add note')}</button>
          <p className="shv-muted" data-shv-note-off>{L('معطّلة في النموذج الأولي: حفظ الملاحظات يحتاج قرار المالك (أين تُحفظ ومن يراها).', 'Disabled in the prototype: saving notes needs an owner decision (where they are stored and who sees them).')}</p></div>}
        {tab === 'att' && ((attachments || []).length ? <ul className="shv-att">{attachments.map(a => <li key={a.id}><Paperclip size={14} aria-hidden="true" /><span>{L(a.ar, a.en)}</span>
          {onAttach && <button type="button" className="btn sm gh shv-44" onClick={() => onAttach(a)}>{L('فتح الأرشيف', 'Open archive')}</button>}</li>)}</ul>
          : <p className="shv-muted">{L('لا مرفقات.', 'No attachments.')}</p>)}
      </div>
    </aside>);
}

/* ============ KpiStrip: مؤشرات مختصرة قابلة للنقر (قرار المالك س2) ============
   items: [{ id, ar, en, value, sub, tone: 'brass'|'rose'|'sky'|'amber', on, onClick }] — النقر يطبّق مرشحه (أو يفتح قسمه) */
export function KpiStrip({ items, label }) {
  const it = (items || []).filter(Boolean); if (!it.length) return null;
  return <div className="shv-kpis" role="group" aria-label={label || L('المؤشرات', 'Indicators')} data-shv-kpis>
    {it.map(k => { const btn = <button key={k.id} type="button" className={'shv-kpi t-' + (k.tone || 'brass') + (k.on ? ' on' : '')} aria-pressed={k.nav ? undefined : !!k.on} onClick={k.onClick} data-shv-kpi={k.id}
      title={k.hint ? L(k.hint.ar, k.hint.en) : undefined}>
      <span className="shv-kl">{L(k.ar, k.en)}</span><b className="num"><Ltr>{k.value}</Ltr></b>{k.sub ? <span className="shv-ks">{k.sub.n != null ? <><Ltr>{k.sub.n}</Ltr> </> : null}{L(k.sub.ar, k.sub.en)}</span> : null}
      {k.sub2 ? <span className="shv-ks" data-shv-kpi-sub2>{L(k.sub2.ar, k.sub2.en)}{k.sub2.n != null ? <> <Ltr>{k.sub2.n}</Ltr></> : null}</span> : null}</button>;
      // «i» اختياري للمؤشر (k.info = [ar, en]) — بجانب الزر لا داخله (لا زر داخل زر)
      return k.info ? <div key={k.id} className="shv-kpiw" data-shv-kpi-info={k.id}>{btn}<InfoTip title={L(k.ar, k.en)}><p>{L(k.info[0], k.info[1])}</p></InfoTip></div> : btn; })}
  </div>;
}


/* ============ v56.90 الدفعة 1: حالة مساحة العمل المشتركة (بحث + مفضلات + عرض + سجل مفتوح + التركيز) ============
   نفس سلوك تجربة فواتير الموردين (SupInvApp) مستخرجًا لإعادة الاستخدام — لا نسخة ثانية من المكوّنات.
   • المفضلات على الجهاز فقط (س5)، والمفضلة الافتراضية تغلب المرشح الافتراضي للشاشة (س4).
   • العرض: المحفوظ على الجهاز، وإلا قائمة على الحاسوب وبطاقات على الجوال (س6). */
const isMob = () => { try { return !!(window.matchMedia && window.matchMedia('(max-width: 640px)').matches); } catch { return false; } };
const viewKey = (uid, app) => 'mizan:shellView:' + String(uid || 'anon').replace(/[^\w@.-]/g, '').slice(0, 80) + ':' + String(app || '').replace(/[^\w-]/g, '').slice(0, 40);
export function useShellWs({ uid, app, defs, initSt }) {
  const fk = favKey(uid, app);
  const [favs, setFavs] = useState(() => readFavs(null, fk, defs));
  const [st, setSt0] = useState(() => favState(readFavs(null, fk, defs), defs) || initSt || { facets: [], flt: [], gb: '' });
  const [off, setOff] = useState(0);
  const setSt = (x) => { setSt0(x); setOff(0); };
  const [view, setView0] = useState(() => { let v = null; try { v = localStorage.getItem(viewKey(uid, app)); } catch { } return defaultView(v, isMob()); });
  const setView = (v) => { setView0(v); try { localStorage.setItem(viewKey(uid, app), v); } catch { } };
  const [recId, setRecId0] = useState(null);
  // التركيز: فتح سجل ⇒ عنوانه؛ الرجوع بالمسار ⇒ الصف/البطاقة؛ التنقل بالمرقّم (keep) ⇒ لا يتحرك (يبقى على زر المرقّم)
  const lastId = useRef(null), wsRef = useRef(null), focusTo = useRef(null);
  const setRecId = (id, keep) => { if (id) lastId.current = id; focusTo.current = keep ? null : (id ? 'head' : 'row'); setRecId0(id); };
  useEffect(() => { const w = wsRef.current, t = focusTo.current; if (!w || !t) return; focusTo.current = null;
    const el = t === 'head' ? w.querySelector('#shv-rec-title') : (lastId.current && (w.querySelector('[data-shv-row="' + lastId.current + '"] .shv-open') || w.querySelector('[data-shv-card="' + lastId.current + '"]')));
    if (el) focusEl(el); }, [recId]);
  const saveFav = (n, d) => { const nx = addFav(favs, n, st, defs, d); setFavs(nx); writeFavs(null, fk, nx); };
  const rmFav = (n) => { const nx = delFav(favs, n); setFavs(nx); writeFavs(null, fk, nx); };
  return { st, setSt, off, setOff, favs, saveFav, rmFav, view, setView, recId, setRecId, wsRef };
}
/** مرقّم السجلات في النموذج: «3 / 12» والتنقل يُبقي التركيز على المرقّم */
export const RecPager = ({ found, rec, setRecId }) => { const i = found.findIndex(r => r === rec || (r.id != null && r.id === rec.id)); const at = i >= 0 ? i : 0;
  return <Pager pg={{ from: at + 1, to: at + 1, total: found.length || 1, prev: at > 0 ? at - 1 : null, next: at < found.length - 1 ? at + 1 : null }} onGo={(k) => found[k] && setRecId(found[k]._key || found[k].id, true)} label={L('التنقل بين السجلات', 'Record navigation')} />; };
/** إطار النموذج (السجل الواحد): لوحة التحكم + شريط الإجراءات والحالة + الورقة + سجل النشاط — نفس بنية تجربة فواتير الموردين */
export function RecordForm({ wsRef, crumbs, primary, pager, acts, noActs, status, chatter, children }) {
  const A = (acts || []).filter(Boolean);
  return (
    <div className="shv-ws" data-shv-ws="form" ref={wsRef}>
      <ControlPanel crumbs={crumbs} primary={primary} pager={pager} />
      <div className="shv-form">
        <div className="shv-sheetw">
          <div className="shv-fbar">
            <div className="shv-facts">{A.map(a => <button key={a.k} type="button" className={'btn sm shv-44' + (a.pri ? ' pri' : '')} onClick={a.on} data-shv-act={a.k}>{a.icon ? <a.icon size={15} aria-hidden="true" /> : null}{L(a.ar, a.en)}</button>)}
              {!A.length && <span className="shv-muted">{noActs || L('لا إجراءات متاحة لهذا السجل بصلاحيتك.', 'No actions available for this record with your permissions.')}</span>}</div>
            {status}
          </div>
          <article className="shv-sheet" aria-labelledby="shv-rec-title">{children}</article>
        </div>
        {chatter}
      </div>
    </div>);
}
/** شارة حالة من جدول { ar, en, badge } */
export const StBadge = ({ m, k }) => (m && m[k] ? <span className={'badge ' + m[k].badge} data-shv-st={k}>{L(m[k].ar, m[k].en)}</span> : null);

/* ============ v56.90: مساحة القائمة/البطاقات المشتركة (لوحة التحكم + المؤشرات + تنبيهات ظاهرة + القائمة أو البطاقات) ============
   ws من useShellWs · found = نتيجة applySearch · groupBy: { id: row => {k, ar, en} } · stOrder/stMeta: أعمدة الحالة في البطاقات */
/** Summarize the current authorized list and clear its filters without changing saved favourites. */
export function ResultContext({ total, matching, st, setSt }) {
  const bar = useRef(null);
  const filtering = !!(st.facets?.length || st.flt?.length);
  const grouping = !!st.gb;
  const active = filtering || grouping;
  const reset = () => {
    setSt({ facets: [], flt: [], gb: '' });
    bar.current?.focus();
  };
  return <div className="shv-result-context" tabIndex={-1} ref={bar} data-shv-results>
    <style>{resultContextStyle}</style>
    <span role="status" aria-atomic="true">
      {filtering ? L('نتائج مطابقة', 'Matching records') : L('السجلات المتاحة', 'Available records')}{' '}
      <bdi className="num">{matching}</bdi>
      {filtering && <span className="shv-muted">{L('من أصل', 'of')} <bdi className="num">{total}</bdi></span>}
    </span>
    {active && <button type="button" className="btn sm gh shv-44" onClick={reset} data-shv-reset-context>
      <X size={14} aria-hidden="true" />{L('مسح المرشحات والتجميع', 'Clear filters and grouping')}
    </button>}
  </div>;
}

export function ListWorkspace({ ws, crumb, info, onNew, newLabel, newMenu, more, defs, kpis, notices, cols, card, found, rowsN, groupBy, kbBy = 'st', stOrder, stMeta, nameOf, headSum, emptyAll, emptyQ, page: PAGE = 80, bulk }) {
  const { st, setSt, off, setOff, favs, saveFav, rmFav, view, setView, setRecId, wsRef } = ws;
  // v56.333: bulk(rows المحددة) ⇒ [{ k, ar, en, icon, pri, on(rows) }] — يُظهر التحديد في القائمة وشريط إجراءات عند تحديد صف أو أكثر
  const [selIds, setSelIds] = useState([]);
  const selRows = bulk ? found.filter(r => selIds.includes(r.id)) : [];
  const sel = bulk ? { ids: selIds, tog: (id) => setSelIds(a => a.includes(id) ? a.filter(x => x !== id) : [...a, id]), set: setSelIds } : null;
  const bulkActs = bulk && selRows.length ? (bulk(selRows) || []).filter(Boolean) : [];
  const pg = pageOf(found.length, off, PAGE);
  const page = found.slice(pg.offset, pg.offset + pg.limit);
  const ord = (k) => (k === 'st' ? stOrder : null);
  const groups = st.gb && groupBy[st.gb] ? groupRows(page, groupBy[st.gb], ord(st.gb)) : null;
  const kk = st.gb && groupBy[st.gb] ? st.gb : kbBy;
  const kbGroups = groupRows(page, groupBy[kk], ord(kk));
  const stFlt = ((defs.filters || []).filter(f => (f.grp || f.id) === 'st').map(f => f.id));
  if (kk === 'st' && stOrder && stMeta && !(st.flt || []).some(f => stFlt.includes(f))) stOrder.forEach(k => { if (stMeta[k] && !stMeta[k].opt && !kbGroups.some(g => g.k === k)) kbGroups.push({ k, ...stMeta[k], rows: [] }); });
  if (kk === 'st' && stOrder) kbGroups.sort((a, b) => stOrder.indexOf(a.k) - stOrder.indexOf(b.k));
  const open = (r) => setRecId(r.id);
  const emptyQ0 = emptyQ || <><b>{L('لا نتائج لهذا البحث.', 'No results for this search.')}</b><p>{L('غيّر المرشحات أو امسح البحث.', 'Change the filters or clear the search.')}</p>
    <button type="button" className="btn sm shv-44" onClick={() => setSt({ facets: [], flt: [], gb: '' })} data-shv-clear>{L('مسح البحث', 'Clear search')}</button></>;
  const empty = rowsN ? emptyQ0 : emptyAll;
  return (
    <div className="shv-ws" data-shv-ws={view} ref={wsRef}>
      <ControlPanel crumbs={[crumb]} info={info}
        primary={newMenu ? <NewMenu items={newMenu} /> : onNew && <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{newLabel || L('جديد', 'New')}</button>}
        actions={<MoreMenu ariaLabel={L('إجراءات أخرى', 'More actions')} label={<><Ellipsis size={16} aria-hidden="true" /><span className="shv-hm">{L('إجراءات', 'Actions')}</span></>} items={more || []} />}
        search={<SearchFacets defs={defs} st={st} setSt={setSt} favs={favs} onSaveFav={saveFav} onDelFav={rmFav} onApplyFav={(f) => setSt(f.st)} />}
        pager={<Pager pg={pg} onGo={setOff} />}
        switcher={<ViewSwitcher views={['list', 'kanban']} cur={view} onPick={setView} />} />
      {kpis}
      {notices ? <div className="shv-notices" data-shv-notices>{notices}</div> : null}
      <ResultContext total={rowsN} matching={found.length} st={st} setSt={setSt} />
      {selRows.length > 0 && <div className="shv-bulk" role="toolbar" aria-label={L('إجراءات على المحدد', 'Actions on selection')} data-shv-bulk={selRows.length}>
        <b>{isEn() ? <><span className="num"><Ltr>{selRows.length}</Ltr></span> selected</> : <>المحدد: <span className="num"><Ltr>{selRows.length}</Ltr></span></>}</b>
        {bulkActs.map(a => <button key={a.k} type="button" className={'btn sm shv-44' + (a.pri ? ' pri' : '')} onClick={() => { const r = a.on(selRows); if (r !== false) setSelIds([]); }} data-shv-bulk-act={a.k}>{a.icon ? <a.icon size={15} aria-hidden="true" /> : null}{L(a.ar, a.en)}</button>)}
        <button type="button" className="btn sm gh shv-44" onClick={() => setSelIds([])} data-shv-bulk-clear>{L('إلغاء التحديد', 'Clear selection')}</button>
      </div>}
      {view === 'list'
        ? <ListView cols={cols} rows={page} groups={groups} onOpen={open} keyOf={r => r.id} nameOf={nameOf} empty={empty} sel={sel} />
        : <KanbanView groups={kbGroups} card={card} onOpen={open} keyOf={r => r.id} nameOf={nameOf} head={headSum} empty={empty} />}
    </div>);
}
/** v56.92: «جديد» بأكثر من نوع (سند قبض/صرف/مقاصّة/تحويل) — قائمة منسدلة على الزر الأساسي نفسه؛ items: [{ ar, en, icon, onClick, data }] */
export function NewMenu({ items }) {
  const it = (items || []).filter(Boolean); if (!it.length) return null;
  return <MoreMenu pri dataKey="data-shv-new" ariaLabel={L('جديد', 'New')} label={<><Plus size={16} aria-hidden="true" />{L('جديد', 'New')}</>} items={it} />;
}
/** مؤشر يطبّق مرشحًا واحدًا (النقرة الثانية تلغيه) — قرار المالك س2 */
export const kpiFlt = (st, setSt, id) => { const on = (st.flt || []).length === 1 && st.flt[0] === id; return { on, onClick: () => setSt({ ...st, flt: on ? [] : [id] }) }; };

/* ============ v56.90 (قرار المالك 2026-12-01): طيّ كتلة تنبيهات على الجوال (≤640px) في سطر ملخّص بلون التحذير — يتوسع بالنقر؛ الحاسوب كما هو ============ */
const useMq = (q) => { const [m, setM] = useState(() => { try { return !!window.matchMedia(q).matches; } catch { return false; } });
  useEffect(() => { let mq; try { mq = window.matchMedia(q); } catch { return undefined; } const h = () => setM(!!mq.matches); h();
    if (mq.addEventListener) { mq.addEventListener('change', h); return () => mq.removeEventListener('change', h); } mq.addListener(h); return () => mq.removeListener(h); }, [q]); return m; };
export function MobileCollapse({ summary, warn, children }) {
  const mob = useMq('(max-width: 640px)'); const [open, setOpen] = useState(false); const id = useId().replace(/:/g, '');
  if (!mob) return children;
  return (<div className="shv-mcol" data-shv-mcol>
    <button type="button" className={'shv-mcol-b' + (warn ? ' warn' : '')} aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)} data-shv-mcol-btn>
      {warn ? <AlertTriangle size={16} aria-hidden="true" className="shv-mcol-i" /> : null}<span className="shv-mcol-t">{summary}</span><ChevronDown size={16} aria-hidden="true" className={'shv-car' + (open ? ' shv-up' : '')} /></button>
    {open && <div id={id} className="shv-mcol-c">{children}</div>}
  </div>);
}
