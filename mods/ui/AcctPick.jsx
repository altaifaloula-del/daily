/* v56.223 — خانة اختيار حساب بالبحث برقمه أو اسمه (بأي جزء من الكلمة). المفتاح مطفأ ⇒ تُعرض القائمة القديمة (children) حرفيًا.
   عرض واختيار فقط: onChange(code) بنفس القيمة التي كانت القائمة القديمة تُرسلها. لوحة المفاتيح: ↑↓ للتنقل، Enter للاختيار، Esc للإغلاق.
   v56.286 (مراجعة التصميم): التركيز يُبرز الحساب المختار حاليًا (أو لا شيء) فلا يغيّر Enter القيمة قبل التنقل أو الكتابة، والخروج بـ Tab يغلق القائمة. */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useDropFit } from './dropFit.js';
import { acctPickOn, acctFilter } from '../../acct-pick.js';

/** accounts: [{ code, name }] · value: الرمز المختار · onChange(code) · placeholder · emptyLabel: نص خيار «بلا» إن كان مسموحًا */
export function AcctPick({ org, accounts, value, onChange, placeholder, ariaLabel, emptyLabel, disabled, style, className, children }) {
  if (!acctPickOn(org)) return children || null;
  return <AcctPickBox accounts={accounts} value={value} onChange={onChange} placeholder={placeholder} ariaLabel={ariaLabel} emptyLabel={emptyLabel} disabled={disabled} style={style} className={className} />;
}

function AcctPickBox({ accounts, value, onChange, placeholder, ariaLabel, emptyLabel, disabled, style, className }) {
  const list = accounts || [];
  const cur = list.find(a => String(a.code) === String(value || '')) || null;
  const label = (a) => a ? a.code + ' · ' + a.name : '';
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [hi, setHi] = useState(0);
  const uid = useId(), lid = 'acp-l-' + uid; const box = useRef(null);
  const res = useMemo(() => acctFilter(list, q), [list, q]);
  const opts = emptyLabel ? [{ code: '', name: emptyLabel, _empty: true }, ...res] : res;
  const fit = useDropFit(box, open, 280, opts.length);   // لا قصّ داخل النوافذ: تفتح للأعلى إن ضاق المكان أسفلها
  useEffect(() => { if (!open) return; const h = (e) => { if (box.current && !box.current.contains(e.target)) { setOpen(false); setQ(''); } }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, [open]);
  const pick = (a) => { if (!a) return; onChange && onChange(a._empty ? '' : String(a.code)); setOpen(false); setQ(''); };
  // الكتابة تُبرز أول نتيجة بعد خيار «بلا» (لا «بلا» نفسه)، ومسح البحث يزيل الإبراز
  const curIdx = () => opts.findIndex(a => String(a.code) === String(value || ''));   // -1 ⇒ لا إبراز
  useEffect(() => { if (open && hi >= 0) { const el = document.getElementById(lid + '-' + hi); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } }, [open, hi, lid]);
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi(h => Math.min(h + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { if (open && hi >= 0 && opts[hi]) { e.preventDefault(); pick(opts[hi]); } }
    else if (e.key === 'Escape') { setOpen(false); setQ(''); }
  };
  return (
    <div ref={box} className={'acp ' + (className || '')} data-acctpick style={{ position: 'relative', minWidth: 0, ...(style || {}) }}>
      <input className="inp" role="combobox" aria-expanded={open} aria-controls={lid} aria-autocomplete="list" aria-label={ariaLabel || 'الحساب'} disabled={disabled}
        aria-activedescendant={open && hi >= 0 && opts[hi] ? lid + '-' + hi : undefined}
        placeholder={cur ? label(cur) : (placeholder || 'ابحث برقم الحساب أو اسمه')} value={open ? q : label(cur)}
        onFocus={() => { setOpen(true); setHi(curIdx()); }} onBlur={() => { setOpen(false); setQ(''); }} onChange={e => { const v = e.target.value; setQ(v); setOpen(true); setHi(v.trim() ? (emptyLabel ? 1 : 0) : -1); }} onKeyDown={key}
        style={{ width: '100%', minHeight: 44 }} data-acctpick-q />
      {open && !disabled && <ul id={lid} role="listbox" data-acctpick-list onMouseDown={e => e.preventDefault()} style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, ...(fit.up ? { bottom: '100%', margin: '0 0 2px' } : { top: '100%', margin: '2px 0 0' }), zIndex: 60, padding: 4, listStyle: 'none', maxHeight: fit.maxH, overflowY: 'auto', background: 'var(--ink2, #fff)', border: '1px solid var(--line, #ddd)', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>
        {opts.length === 0 && <li role="option" aria-disabled="true" aria-selected="false" style={{ padding: '10px 12px', color: 'var(--dim)', fontSize: 12.5 }}>لا حساب مطابق — جرّب جزءًا آخر من الرقم أو الاسم</li>}
        {opts.map((a, i) => <li key={a.code || '_empty'} id={lid + '-' + i} role="option" aria-selected={String(a.code) === String(value || '')} data-acctpick-opt={a.code}
          onMouseDown={e => { e.preventDefault(); pick(a); }} onMouseEnter={() => setHi(i)}
          style={{ padding: '10px 12px', minHeight: 44, display: 'flex', gap: 8, alignItems: 'center', borderRadius: 8, cursor: 'pointer', fontSize: 13, background: i === hi ? 'var(--acc-soft, rgba(0,0,0,.06))' : 'transparent' }}>
          {a._empty ? <span style={{ color: 'var(--dim)' }}>{a.name}</span> : <><b className="num" style={{ minWidth: 48 }}><bdi>{a.code}</bdi></b><span><bdi>{a.name}</bdi></span></>}
        </li>)}
      </ul>}
    </div>);
}
