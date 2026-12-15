/* v56.266 — خانة اختيار مورد/عميل/شريك بالبحث بالاسم (أو الرمز أو الجوال أو الرقم الضريبي). المفتاح مطفأ ⇒ تُعرض القائمة القديمة (children) حرفيًا.
   عرض واختيار فقط: onChange(key) بالقيمة نفسها التي كانت القائمة القديمة ترسلها (getKey). لوحة المفاتيح: ↑↓ للتنقل، Enter للاختيار، Esc للإغلاق.
   التركيز لا يُبرز أول خيار: يُبرز المختار حاليًا (أو لا شيء) فلا يغيّر Enter القيمة قبل التنقل أو الكتابة، والخروج بـ Tab يغلق القائمة.
   freeText (اختياري، مطفأ افتراضيًا): خانة واحدة للعميل — الكتابة تبحث في المسجّلين، ويُعرض خيار «استخدام «النص» كعميل غير مسجّل» ما لم يطابق اسمًا مسجّلًا؛
   اختيار المسجّل ⇒ onChange(key)، والنص الحر ⇒ onText(name) (وكذلك Enter أو Tab أو النقر خارج الخانة بعد الكتابة — والثلاثة سواء: المطابق تمامًا ⇒ المسجّل، وإلا غير مسجّل)، ومسح النص ⇒ onChange('').
   PartyMultiPick: اختيار متعدد (طلب عروض الأسعار، موردو المواد في الربحية) — بحث فوق القائمة والمختار شارات قابلة للإزالة. */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useDropFit } from './dropFit.js';
import { X } from 'lucide-react';
import { partyPickOn, partyFilter, partyExact, partyCode, partyPhone, partyVat, partyTypeAr } from '../../party-pick.js';

const keyOf = (getKey) => (p) => String(getKey ? getKey(p) : (p.key != null ? p.key : p.id));
const muted = { color: 'var(--dim)', fontSize: 12 };   // v56.266 مراجعة التصميم: --dim بدل --faint (تباين AA للنص الثانوي)

/** تفاصيل الجهة الصغيرة بجانب الاسم: الرمز، النوع، الجوال، الرقم الضريبي (ما وُجد منها) */
function PartyMeta({ p, showType, showVat }) {
  const code = partyCode(p), ty = showType ? partyTypeAr(p) : '', ph = partyPhone(p), vat = showVat ? partyVat(p) : '';
  return <>
    {code ? <small className="num" style={muted}><bdi>{code}</bdi></small> : null}
    {ty ? <span className="badge b-dim" style={{ fontSize: 10.5 }}>{ty}</span> : null}
    {ph ? <small className="num" style={muted}><bdi>{ph}</bdi></small> : null}
    {vat ? <small className="num" style={muted}><bdi>{vat}</bdi></small> : null}
  </>;
}

/** parties: [{ key|id, name, code?, type?, phone?, vatNo|tax? }] · value · onChange(key) · getKey · emptyLabel: نص خيار «بلا» إن كان مسموحًا */
export function PartyPick({ org, children, ...rest }) {
  if (!partyPickOn(org)) return children || null;
  return <PartyPickBox {...rest} />;
}

const FREE_AR = (t) => 'استخدام «' + t + '» كعميل غير مسجّل';
function PartyPickBox({ parties, value, onChange, getKey, placeholder, ariaLabel, emptyLabel, disabled, style, className, showType, showVat, dataTag, freeText, textValue, onText }) {
  const list = parties || []; const K = keyOf(getKey);
  const cur = list.find(p => K(p) === String(value == null ? '' : value)) || null;
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [hi, setHi] = useState(0); const dirty = useRef(false);
  const txt = freeText && !cur ? String(textValue || '') : '';   // الاسم الحر الحالي (عميل غير مسجّل)
  const uid = useId(), lid = 'ptp-l-' + uid; const box = useRef(null);
  const res0 = useMemo(() => partyFilter(list, q), [list, q]);
  const res = !q.trim() && cur && !res0.includes(cur) ? [cur, ...res0] : res0;   // المختار حاليًا يظهر دائمًا في القائمة غير المصفّاة ولو تجاوز حد العرض
  const qt = q.trim(); const free = freeText && qt && !partyExact(list, qt) ? [{ _free: true, name: qt }] : [];   // خيار الاسم الحر بعد المسجّلين
  const opts = [...(emptyLabel ? [{ _empty: true, name: emptyLabel }] : []), ...res, ...free];
  const fit = useDropFit(box, open, 300, opts.length);   // لا قصّ داخل النوافذ: تفتح للأعلى إن ضاق المكان أسفلها
  useEffect(() => { if (!open) return; const h = (e) => { if (box.current && !box.current.contains(e.target)) { if (freeRef.current && dirty.current) { settleRef.current(); return; } setOpen(false); setQ(''); } }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [open]);
  const pick = (p) => { if (!p) return; dirty.current = false; if (p._free) onText && onText(p.name); else onChange && onChange(p._empty ? '' : K(p)); setOpen(false); setQ(''); };
  // الخانة الواحدة: إقرار المكتوب — فارغ ⇒ مسح، اسم مسجّل تمامًا ⇒ الجهة نفسها، غير ذلك ⇒ عميل غير مسجّل
  const settleFree = () => { const t = q.trim(); const ex = partyExact(list, t); pick(!t ? { _empty: true } : ex ? ex : { _free: true, name: t }); };
  // مراجعة التصميم (3): النقر خارج الخانة بعد الكتابة يُقرّ المكتوب أولًا (المستمع يعمل قبل blur وكان يمسح البحث فيضيع الاسم) — مرجع لأحدث نسخة لا لنسخة فتح القائمة
  const settleRef = useRef(settleFree); settleRef.current = settleFree; const freeRef = useRef(freeText); freeRef.current = freeText;
  // الكتابة تُبرز أول نتيجة بعد خيار «بلا» (لا «بلا» نفسه)، ومسح البحث يزيل الإبراز
  // مراجعة التصميم (4): في الخانة الواحدة لا يُبرز تطابق جزئي (Enter كان يربط عميلًا مسجّلًا مشابهًا بينما Tab يُبقي النص) — يُبرز المطابق تمامًا وإلا خيار الاسم الحر، فـ Enter = Tab؛ والمسجّل يُختار بالأسهم أو النقر
  const typedHi = (v) => { const t = v.trim(); if (!t) return -1; const off = emptyLabel ? 1 : 0; if (!freeText) return off;
    const r = partyFilter(list, v), ex = partyExact(list, t); if (!ex) return off + r.length; const i = r.indexOf(ex); return i >= 0 ? off + i : -1; };
  const curIdx = () => txt ? -1 : opts.findIndex(p => (p._empty ? '' : K(p)) === String(value == null ? '' : value));   // -1 ⇒ لا إبراز (والاسم الحر لا يُبرز «بلا»)
  useEffect(() => { if (open && hi >= 0) { const el = document.getElementById(lid + '-' + hi); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } }, [open, hi, lid]);
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi(h => Math.min(h + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { if (open && hi >= 0 && opts[hi]) { e.preventDefault(); pick(opts[hi]); } else if (freeText && open && dirty.current) { e.preventDefault(); settleFree(); } }
    else if (e.key === 'Escape') { if (open) e.stopPropagation(); dirty.current = false; setOpen(false); setQ(''); }   // القائمة المفتوحة تُغلق وحدها دون النافذة الحاوية
  };
  const shown = cur ? cur.name : (txt || emptyLabel || '');
  return (
    <div ref={box} className={'ptp ' + (className || '')} data-partypick={dataTag || ''} style={{ position: 'relative', minWidth: 0, ...(style || {}) }}>
      <input className="inp" role="combobox" aria-expanded={open} aria-controls={lid} aria-autocomplete="list" aria-label={ariaLabel || 'الجهة'} disabled={disabled}
        aria-activedescendant={open && hi >= 0 && opts[hi] ? lid + '-' + hi : undefined}
        placeholder={open && freeText && placeholder && !cur ? placeholder : (shown || placeholder || 'ابحث بالاسم أو الرمز أو الجوال')} value={open ? q : shown}
        onFocus={() => { setOpen(true); setHi(curIdx()); if (txt) setQ(txt); }} onBlur={() => { if (freeText && dirty.current) { settleFree(); return; } setOpen(false); setQ(''); }} onChange={e => { const v = e.target.value; dirty.current = true; setQ(v); setOpen(true); setHi(typedHi(v)); }} onKeyDown={key}
        style={{ width: '100%', minHeight: 44 }} data-partypick-q />
      {open && !disabled && <ul id={lid} role="listbox" data-partypick-list onMouseDown={e => e.preventDefault()} style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, ...(fit.up ? { bottom: '100%', margin: '0 0 2px' } : { top: '100%', margin: '2px 0 0' }), zIndex: 60, padding: 4, listStyle: 'none', maxHeight: fit.maxH, overflowY: 'auto', background: 'var(--ink2)', border: '1px solid var(--line)', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>
        {opts.length === 0 && <li role="option" aria-disabled="true" aria-selected="false" style={{ padding: '10px 12px', color: 'var(--dim)', fontSize: 12.5 }}>لا جهة مطابقة — جرّب جزءًا آخر من الاسم أو الرمز أو الجوال</li>}
        {opts.map((p, i) => { if (p._free) return <li key="_free" id={lid + '-' + i} role="option" aria-selected="false" data-partypick-free
          onMouseDown={e => { e.preventDefault(); pick(p); }} onMouseEnter={() => setHi(i)}
          style={{ padding: '8px 12px', minHeight: 44, display: 'flex', alignItems: 'center', borderRadius: 8, cursor: 'pointer', fontSize: 13, borderTop: res.length ? '1px solid var(--line)' : 0, background: i === hi ? 'var(--acc-soft)' : 'transparent' }}>{FREE_AR(p.name)}</li>;
          const k = p._empty ? '' : K(p); return <li key={p._empty ? '_empty' : k} id={lid + '-' + i} role="option" aria-selected={!(txt && p._empty) && k === String(value == null ? '' : value)} data-partypick-opt={k}
          onMouseDown={e => { e.preventDefault(); pick(p); }} onMouseEnter={() => setHi(i)}
          style={{ padding: '8px 12px', minHeight: 44, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', borderRadius: 8, cursor: 'pointer', fontSize: 13, background: i === hi ? 'var(--acc-soft)' : 'transparent' }}>
          {p._empty ? <span style={{ color: 'var(--dim)' }}>{p.name}</span> : <><span style={{ fontWeight: 600 }}><bdi>{p.name}</bdi></span><PartyMeta p={p} showType={showType} showVat={showVat} /></>}
        </li>; })}
      </ul>}
    </div>);
}

/** اختيار متعدد: values (مصفوفة المفاتيح المختارة) · onToggle(key, on) يُبقي منطق كل موضع في الإضافة والإزالة كما هو · itemLabel: بادئة اسم خانة الاختيار */
export function PartyMultiPick({ org, children, ...rest }) {
  if (!partyPickOn(org)) return children || null;
  return <PartyMultiBox {...rest} />;
}

const MULTI_MAX = 200;
function PartyMultiBox({ parties, values, onToggle, getKey, ariaLabel, listLabel, itemLabel, placeholder, dataTag }) {
  const list = parties || []; const K = keyOf(getKey); const sel = (values || []).map(String);
  const [q, setQ] = useState('');
  const all = useMemo(() => partyFilter(list, q, Infinity), [list, q]);
  const res = all.slice(0, MULTI_MAX);
  const byKey = useMemo(() => new Map(list.map(p => [K(p), p])), [list]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-partymulti={dataTag || ''} style={{ display: 'grid', gap: 8 }}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }} data-partymulti-sel>
        <small style={{ color: 'var(--dim)' }}>المختار: <b className="num">{sel.length}</b></small>
        {sel.map(k => { const p = byKey.get(k); const nm = p ? p.name : k; return <span key={k} className="pf-chip on" style={{ cursor: 'default' }} data-partymulti-chip={k}>
          <bdi>{nm}</bdi><button type="button" className="btn sm gh" data-partymulti-rm style={{ minHeight: 44, minWidth: 44, padding: 0, marginBlock: -12, marginInlineStart: -6, marginInlineEnd: -10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 0, background: 'transparent' }} aria-label={'إزالة ' + nm + ' من المختار'} onClick={() => onToggle && onToggle(k, false)}><X size={16} aria-hidden="true" /></button></span>; })}
      </div>
      <input className="inp" type="search" aria-label={ariaLabel || 'بحث'} placeholder={placeholder || 'ابحث بالاسم أو الرمز أو الجوال'} value={q} onChange={e => setQ(e.target.value)} style={{ minHeight: 44 }} data-partymulti-q />
      <div role="group" aria-label={listLabel || 'القائمة'} style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 10, padding: 4 }} data-partymulti-list>
        {res.length === 0 && <div style={{ padding: '10px 12px', color: 'var(--dim)', fontSize: 12.5 }}>لا جهة مطابقة — جرّب جزءًا آخر من الاسم أو الرمز أو الجوال</div>}
        {res.map(p => { const k = K(p), on = sel.includes(k); return <label key={k} data-partymulti-opt={k} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', minHeight: 44, padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 13, background: on ? 'var(--acc-soft)' : 'transparent' }}>
          <input type="checkbox" aria-label={(itemLabel ? itemLabel + ' ' : '') + p.name} checked={on} onChange={e => onToggle && onToggle(k, e.target.checked)} />
          <span><bdi>{p.name}</bdi></span><PartyMeta p={p} /></label>; })}
        {all.length > res.length && <div style={{ padding: '8px 10px', ...muted }}>يظهر <span className="num">{res.length}</span> من <span className="num">{all.length}</span> — اكتب جزءًا من الاسم للتضييق</div>}
      </div>
    </div>);
}
