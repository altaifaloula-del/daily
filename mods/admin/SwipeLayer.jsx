/* v56.125 — السحب للتفعيل/الإلغاء داخل «صيانة النظام» (طلب المالك 2026-12-08). معطّل افتراضيًا (تفضيل هذا الجهاز).
   طبقة تحسين فقط: تُعلّم أزرار التبديل الموجودة (data-…-toggle) وتُضيف حركة السحب، وعند بلوغ العتبة تستدعي ضغطة الزر نفسها.
   فلا يتغير منطق أي بطاقة ولا سؤال التأكيد ولا سجل التدقيق، ويبقى الضغط والكيبورد يعملان كما هما. */
import React, { useEffect, useRef } from 'react';
import { swipeDecision, swipeClamp, isDrag, isToggleAttrs, isOnClass } from '../../swipe-core';

export function SwipeLayer({ enabled, children }) {
  const root = useRef(null), st = useRef(null), swallow = useRef(false);

  useEffect(() => {
    const el = root.current; if (!el) return undefined;
    const mark = () => {
      el.querySelectorAll('button').forEach(b => {
        const ok = enabled && isToggleAttrs([...b.attributes].map(a => a.name)) && !b.disabled;
        if (ok) { b.setAttribute('data-mtl-sw', isOnClass(b.className) ? 'on' : 'off'); } else if (b.hasAttribute('data-mtl-sw')) { b.removeAttribute('data-mtl-sw'); b.style.removeProperty('--sw-dx'); }
      });
    };
    mark();
    if (!enabled) return undefined;
    const mo = new MutationObserver(mark);
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled'] });
    return () => { mo.disconnect(); el.querySelectorAll('[data-mtl-sw]').forEach(b => { b.removeAttribute('data-mtl-sw'); b.style.removeProperty('--sw-dx'); }); };
  }, [enabled]);

  const down = (e) => {
    if (!enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const b = e.target.closest && e.target.closest('button[data-mtl-sw]'); if (!b || b.disabled) return;
    st.current = { b, x: e.clientX, y: e.clientY, dy: 0, id: e.pointerId, on: b.getAttribute('data-mtl-sw') === 'on', rtl: getComputedStyle(b).direction === 'rtl', dx: 0 };
    try { b.setPointerCapture(e.pointerId); } catch { /* */ }
  };
  const move = (e) => {
    const s = st.current; if (!s || e.pointerId !== s.id) return;
    s.dx = e.clientX - s.x; s.dy = e.clientY - s.y;
    if (isDrag(s.dx)) s.b.style.setProperty('--sw-dx', swipeClamp(s.dx, s.on, s.rtl) + 'px');
  };
  const end = (e, cancel) => {
    const s = st.current; if (!s || e.pointerId !== s.id) return; st.current = null;
    s.b.style.removeProperty('--sw-dx');
    try { s.b.releasePointerCapture(s.id); } catch { /* */ }
    if (isDrag(s.dx)) {
      swallow.current = true; setTimeout(() => { swallow.current = false; }, 0);   // لا نقرة تلي السحب
      if (!cancel && swipeDecision(s.dx, s.on, s.rtl, undefined, s.dy) === 'toggle') s.b.click();
    }
  };
  const clickCap = (e) => { if (swallow.current && e.target.closest && e.target.closest('button[data-mtl-sw]') && e.isTrusted) { e.preventDefault(); e.stopPropagation(); swallow.current = false; } };

  return <div ref={root} onPointerDown={down} onPointerMove={move} onPointerUp={(e) => end(e, false)} onPointerCancel={(e) => end(e, true)} onClickCapture={clickCap}>{children}</div>;
}
