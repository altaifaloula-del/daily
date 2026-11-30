/* v56.86 — زر الشرح «i» (قرار المالك 2026-11-30: شرح كل قسم خلف «i» يظهر بالضغط، على كل التطبيقات) — معطّل افتراضيًا: org.uiCfg.infoTips.
   الواجهة: <InfoTip title="…">المحتوى</InfoTip> — لا تتغير (قد يُنشئ فرع تصميم آخر الملف نفسه بالواجهة نفسها).
   • الزر: هدف لمس 44×44 (الشكل المرئي 22px داخله بهامش سالب فلا يكبر السطر)، واسمه المسموع «شرح: <العنوان>» ويُترجم.
   • الفتح بالنقر أو اللمس أو Enter/Space — لا بالمرور وحده. الإغلاق بـ Esc أو النقر خارجها أو نقرة ثانية، ثم يعود التركيز إلى «i».
   • عند الفتح يدخل التركيز الشرح، وTab محبوس داخله (لا يُغلق بالخروج) حتى Esc أو زر الإغلاق أو النقر خارجه.
   • نافذة واحدة مفتوحة في كل مرة. Esc يُغلق الشرح وحده: يُلتقط في مرحلة الالتقاط على window ويُوقف انتشاره، فلا يصل مستمع
     Escape العام في Modal (App.jsx) ولا لوحة «إعدادات التطبيق».
   • الحاسوب: نافذة صغيرة مثبتة على الزر داخل حدود الشاشة. الشاشة الضيقة (600px فأقل): لوحة سفلية بعرض الشاشة.
   • رموز الهوية وحدها (لا ألوان جديدة)، وخصائص منطقية للاتجاهين، والوضعان الفاتح والداكن من متغيرات .rms.
   InfoNote: الغلاف الذي يعرف المفتاح — مطفأ ⇒ يُصيَّر الوسم الأصلي حرفيًا (as/className/style/السمات) فلا يتغير شيء؛
   مُفعّل ⇒ «i» مكان الفقرة. قاعدة ما يُطوى وما يبقى ظاهرًا في infotips.js. */
import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useId, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';
import { TX, isEn } from '../../i18n';
import { getInfoTips, subInfoTips, tipClaim, tipRelease, tipNarrow, tipPlace, tipWidth, tipLabel } from '../../infotips.js';

const hostEl = () => (typeof document !== 'undefined' && (document.querySelector('.rms') || document.body)) || null;
const FOCUSABLE = 'input,select,textarea,button,a[href],[tabindex]:not([tabindex="-1"]),[contenteditable]';

export function InfoTip({ title, children, block }) {
  const [open, setOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null), pop = useRef(null);
  const uid = useId().replace(/:/g, '');
  const en = isEn();
  const ttl = TX(String(title || ''));
  const close = useCallback((refocus) => { setOpen(false); if (refocus) { try { btn.current && btn.current.focus({ preventScroll: true }); } catch { } } }, []);

  const place = useCallback(() => {
    const b = btn.current, p = pop.current; if (!b || !p || typeof window === 'undefined') return;
    const vw = window.innerWidth, vh = window.innerHeight;
    if (tipNarrow(vw)) return;
    const w = tipWidth(vw);
    const rtl = (getComputedStyle(b).direction || 'rtl') === 'rtl';
    setPos(tipPlace(b.getBoundingClientRect(), vw, vh, w, p.offsetHeight || 120, rtl));
  }, []);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    setNarrow(tipNarrow(window.innerWidth));
  }, [open]);
  useLayoutEffect(() => { if (open && !narrow) place(); }, [open, narrow, place]);
  // التركيز يدخل النافذة بعد أن تظهر: اللوحة السفلية فورًا، والنافذة المثبتة بعد حساب موضعها (قبلها visibility:hidden فلا تقبل التركيز)
  const shown = open && (narrow || !!pos);
  useEffect(() => { if (!shown) return; const p = pop.current;
    if (p && !p.contains(document.activeElement)) { try { p.focus({ preventScroll: true }); } catch { } } }, [shown]);
  /* Tab داخل الشرح: حبس التركيز (النافذة واللوحة السفلية معًا) — Tab وShift+Tab يدوران بين عناصر الشرح (زر الإغلاق وأي رابط)،
     والخروج بـ Esc أو زر الإغلاق أو النقر خارجها، ثم يعود التركيز إلى «i». اخترنا الحبس لا الإغلاق عند الخروج كي لا يُغلق الشرح
     فجأة أثناء التنقل بلوحة المفاتيح، ولأن اللوحة السفلية نافذة مشروطة (aria-modal) على الجوال. */
  const onTrap = (e) => { if (e.key !== 'Tab') return; const p = pop.current; if (!p) return;
    const L = [...p.querySelectorAll(FOCUSABLE)].filter(x => !x.disabled && x.offsetParent !== null);
    e.preventDefault(); if (!L.length) { p.focus(); return; }
    const i = L.indexOf(document.activeElement);
    const n = e.shiftKey ? (i <= 0 ? L.length - 1 : i - 1) : (i < 0 || i === L.length - 1 ? 0 : i + 1);
    try { L[n].focus(); } catch { } };

  useEffect(() => {
    if (!open) return undefined;
    const shut = () => setOpen(false);
    tipClaim(shut);
    // Esc للشرح وحده: مرحلة الالتقاط على window قبل مستمع Modal (فقاعة على window) — ثم إيقاف الانتشار
    const onKey = (e) => { if (e.key !== 'Escape' && e.key !== 'Esc') return;
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); close(true); };
    const onDown = (e) => { const t = e.target;
      if ((btn.current && btn.current.contains(t)) || (pop.current && pop.current.contains(t))) return;
      const inside = !!(pop.current && pop.current.contains(document.activeElement));
      setOpen(false);
      // يعود التركيز إلى «i» ما لم يكن النقر على عنصر يأخذ التركيز بنفسه
      if (inside && !(t && t.closest && t.closest(FOCUSABLE))) { try { btn.current && btn.current.focus({ preventScroll: true }); } catch { } } };
    const onMove = () => place();
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onMove); window.addEventListener('scroll', onMove, true);
    return () => { tipRelease(shut);
      window.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true); };
  }, [open, close, place]);

  const body = (<>
    <div className="itip-hd">
      <Info size={15} color="var(--brass)" aria-hidden="true" />
      <b id={'itip-t-' + uid} className="itip-ttl">{ttl}</b>
      <button type="button" className="btn sm gh itip-x" aria-label={TX('إغلاق')} onClick={() => close(true)} data-itip-close><X size={15} /></button>
    </div>
    <div className="itip-bd" data-itip-body>{children}</div>
  </>);
  const host = open ? hostEl() : null;
  const ui = !open ? null : narrow
    ? (<>
      <div className="itip-bg" aria-hidden="true" />
      <div ref={pop} id={'itip-' + uid} className="itip-sheet" role="dialog" aria-modal="true" aria-labelledby={'itip-t-' + uid} tabIndex={-1} onKeyDown={onTrap} data-itip-pop="sheet">{body}</div>
    </>)
    : (<div ref={pop} id={'itip-' + uid} className="itip-pop" role="dialog" aria-modal="true" aria-labelledby={'itip-t-' + uid} tabIndex={-1} onKeyDown={onTrap} data-itip-pop="pop"
      style={{ width: tipWidth(typeof window !== 'undefined' ? window.innerWidth : 360), left: pos ? pos.left : -9999, top: pos ? pos.top : 0, visibility: pos ? 'visible' : 'hidden' }}>{body}</div>);

  return (<span className={'itip' + (block ? ' itip-blk' : '')} data-itip>
    <button ref={btn} type="button" className={'itip-b' + (open ? ' on' : '')} aria-label={tipLabel(ttl, en)} title={tipLabel(ttl, en)}
      aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? 'itip-' + uid : undefined}
      onClick={(e) => { e.stopPropagation(); if (open) close(true); else setOpen(true); }} data-itip-btn>
      <span className="itip-i" aria-hidden="true"><Info size={15} /></span>
    </button>
    {ui && (host ? createPortal(ui, host) : ui)}
  </span>);
}

/** الغلاف الذي يعرف المفتاح (org.uiCfg.infoTips على الجهاز عبر setInfoTips) */
export const useInfoTips = () => useSyncExternalStore(subInfoTips, getInfoTips, () => false);

/** <InfoNote t="العنوان" as="div" className="note" style={…}>الشرح</InfoNote>
 *  مطفأ ⇒ <div className="note" style={…}>الشرح</div> حرفيًا. مُفعّل ⇒ زر «i» (سطر صغير للكتلة، وفي السطر للنص القصير span/small). */
export function InfoNote({ t, as = 'div', children, ...rest }) {
  const on = useInfoTips();
  if (!on) return React.createElement(as, rest, children);
  const inline = as === 'span' || as === 'small';
  const data = {}; for (const k of Object.keys(rest)) if (k.startsWith('data-')) data[k] = rest[k];
  return React.createElement(inline ? 'span' : 'div', { className: inline ? 'itip-in' : 'itip-row', ...data },
    <InfoTip title={t || 'هذا القسم'} block={!inline}>{children}</InfoTip>);
}

export default InfoTip;
