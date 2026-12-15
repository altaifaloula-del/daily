/* v56.266 (مراجعة التصميم) — موضع القائمة المنسدلة لخانات البحث (PartyPick/AcctPick): تفتح للأسفل إن اتسع المكان، وإلا للأعلى إن كان أوسع،
   وارتفاعها لا يتجاوز المساحة المرئية داخل أقرب حاوية قاصّة (جسم النافذة المنبثقة) ولا الشاشة — فلا تُقصّ داخل نافذة الدفع وغيرها. عرض فقط. */
import { useLayoutEffect, useState } from 'react';

const GAP = 6, MIN = 132;   // ثلاثة خيارات بارتفاع 44 تقريبًا
/** box: مرجع الحاوية (relative) · open · max: الارتفاع الأقصى الافتراضي · dep: يتغير بتغيّر الخيارات ⇒ { up, maxH } */
export function useDropFit(box, open, max, dep) {
  const [fit, setFit] = useState({ up: false, maxH: max });
  useLayoutEffect(() => {
    if (!open || !box.current || typeof window === 'undefined') return;
    const el = box.current, r = el.getBoundingClientRect();
    let top = 0, bot = window.innerHeight || document.documentElement.clientHeight || 0;
    for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const c = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(c.overflowY + ' ' + c.overflow)) { const q = a.getBoundingClientRect(); top = Math.max(top, q.top); bot = Math.min(bot, q.bottom); }
    }
    const ul = el.querySelector('[role=listbox]'); const want = Math.min(max, ul ? ul.scrollHeight + 2 : max);
    const below = bot - r.bottom - GAP, above = r.top - top - GAP;
    const up = below < want && above > below;
    const room = up ? above : below;
    const maxH = Math.max(Math.min(max, room), Math.min(MIN, max));
    setFit(f => (f.up === up && f.maxH === maxH ? f : { up, maxH }));
  }, [open, dep]);   // eslint-disable-line react-hooks/exhaustive-deps
  return fit;
}
