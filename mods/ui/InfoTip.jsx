/* InfoTip — «i» يفتح شرح القسم بالنقر/اللمس/Enter/Space (لا بالمرور وحده). نسخة النموذج الأولي shell-proto-87؛
   الإصدار الشامل للمنصة يُبنى مستقلًا على فرع claude/infotips-86 ويُوفَّق معه لاحقًا.
   API: <InfoTip title="اسم القسم">نص الشرح</InfoTip> — الاسم المتاح «شرح: <القسم>».
   منبثقة على الحاسوب، ورقة سفلية على الجوال (≤640px). Esc / النقر خارجها / نقرة ثانية ⇒ إغلاق ويعود التركيز للزر.
   رموز الثيم فقط (الطبقة تُرسم في جذر الصفحة فتُنسخ متغيرات الثيم من الزر). */
import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { isEn } from '../../i18n.js';

const L = (ar, en) => (isEn() ? (en || ar) : ar);
const mobileNow = () => { try { return window.matchMedia('(max-width: 640px)').matches; } catch { return false; } };
const THEME_VARS = ['--ink', '--ink2', '--ink3', '--txt', '--dim', '--faint', '--line', '--acc-soft', '--brass', '--acc', '--gold', '--navy', '--mint', '--rose', '--amber', '--sky', '--sh-3', '--font-ui'];
const varsOf = (el) => { try { const cs = getComputedStyle(el); return Object.fromEntries(THEME_VARS.map(k => [k, cs.getPropertyValue(k).trim()]).filter(([, v]) => v)); } catch { return {}; } };
const useEsc = (on, fn) => useEffect(() => { if (!on) return; const h = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fn(); } }; document.addEventListener('keydown', h, true); return () => document.removeEventListener('keydown', h, true); }, [on, fn]);
const useOutside = (on, refs, fn) => useEffect(() => { if (!on) return; const h = (e) => { if (refs.every(r => !r.current || !r.current.contains(e.target))) fn(); };
  document.addEventListener('pointerdown', h, true); return () => document.removeEventListener('pointerdown', h, true); }, [on, fn]);

/* ============ InfoTip: «i» يفتح الشرح بالنقر (لا بالمرور وحده) ============
   منبثقة على الحاسوب، وورقة سفلية على الجوال. Esc / خارجها / نقرة ثانية تغلق، والتركيز يعود للزر.
   label: اسم القسم (الاسم المتاح «شرح: <القسم>») · children: نص الشرح القائم */
export function InfoTip({ title, label, children, size }) {
  label = title || label;
  const [open, setOpen] = useState(false); const [pos, setPos] = useState(null); const [vars, setVars] = useState({});
  const btn = useRef(null), pop = useRef(null); const id = useId();
  const close = useCallback((back = true) => { setOpen(false); if (back) setTimeout(() => { try { btn.current && btn.current.focus(); } catch { } }, 0); }, []);
  const toggle = () => { if (open) return close(); const el = btn.current; if (!el) return; const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    setVars(varsOf(el)); const m = mobileNow();
    const en = isEn(); const w = Math.min(360, W - 32);
    let left = en ? r.left : r.right - w; left = Math.max(16, Math.min(left, W - w - 16));
    const below = r.bottom + 8, up = H - r.top + 8;
    setPos(m ? { sheet: true } : (r.bottom + 220 > H && r.top > 240 ? { left, bottom: up, width: w } : { left, top: below, width: w }));
    setOpen(true); };
  useEsc(open, close);
  useOutside(open, [btn, pop], () => close(false));
  useEffect(() => { if (!open) return; const t = setTimeout(() => { try { pop.current && pop.current.focus(); } catch { } }, 0);
    const onR = () => { if (!mobileNow()) close(false); }; window.addEventListener('resize', onR); return () => { clearTimeout(t); window.removeEventListener('resize', onR); }; }, [open, close]);
  const name = L('شرح: ', 'Explain: ') + (label || '');
  return (<>
    <button type="button" ref={btn} className={'shv-i' + (open ? ' on' : '') + (size === 'sm' ? ' sm' : '')} aria-label={name} title={name} aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="dialog"
      onClick={toggle} data-infotip><span className="shv-i-dot" aria-hidden="true"><Info size={14} /></span></button>
    {open && pos && createPortal(<div className="shv-layer" dir={isEn() ? 'ltr' : 'rtl'} style={vars} data-infotip-layer>
      {pos.sheet && <div className="shv-scrim" aria-hidden="true" />}
      <div ref={pop} id={id} role="dialog" aria-label={name} tabIndex={-1} className={'shv-pop' + (pos.sheet ? ' sheet' : '')} style={pos.sheet ? undefined : { left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }} data-infotip-pop={pos.sheet ? 'sheet' : 'pop'}>
        <div className="shv-pop-h"><Info size={16} aria-hidden="true" /><b>{label}</b>
          <button type="button" className="shv-x" aria-label={L('إغلاق الشرح', 'Close explanation')} onClick={() => close()}><X size={16} /></button></div>
        <div className="shv-pop-b">{children}</div>
      </div></div>, document.body)}
  </>);
}
/** سطر «عنوان + i» بديل الفقرة الشارحة الطويلة */
export function ExplainRow({ title, children }) {
  return <div className="shv-expl"><span>{title}</span><InfoTip title={title}>{children}</InfoTip></div>;
}

