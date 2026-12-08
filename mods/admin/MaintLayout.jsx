/* v56.124 — ترتيب صفحة «صيانة النظام» (طلب المالك 2026-12-07: «الإعدادات تحتاج ترتيب وتصغير وشكل أفضل»).
   42 بطاقة كانت في صفحة واحدة (~12,000px). الآن: ستة أقسام (قسم واحد في كل مرة) + بحث + كل بطاقة صف مطويّ يُفتح بالضغط،
   والبطاقات التي تحتاج انتباهًا في شريط أعلى الصفحة. **عرض فقط**: كل بطاقة تُرسَم كما هي بمنطقها ومفاتيحها وسجلات تدقيقها
   (لا بند منقول ولا مفتاح مغيَّر)، وتُحمَّل عند أول فتح (فلا تقرأ بياناتها قبل أن تُفتح).
   «الوضع القديم»: sessionStorage['mq:mt:expand'] = '1' يعرض كل البطاقات مفتوحة بترتيبها الأصلي (تستعمله الاختبارات القائمة). */
import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { TX } from '../../i18n';
import { SwipeLayer } from './SwipeLayer';
import { swipeOn, swipeSet } from '../../swipe-core';

export const MT_EXPAND_KEY = 'mq:mt:expand', MT_SEC_KEY = 'mq:mt:sec';
const ssGet = (k) => { try { return window.sessionStorage.getItem(k); } catch { return null; } };
const ssSet = (k, v) => { try { window.sessionStorage.setItem(k, v); } catch { /* */ } };
const BADGE = { on: 'b-sky', off: 'b-dim', ok: 'b-mint', warn: 'b-amber', bad: 'b-rose' };

/** محتوى البطاقة — يُعرض كما هو؛ وإن لم يُنتج شيئًا (بطاقة تُخفي نفسها عند انعدام البيانات) تظهر ملاحظة بدل صف فارغ */
function Body({ node }) {
  const ref = useRef(null); const [empty, setEmpty] = useState(false);
  useEffect(() => { if (ref.current) setEmpty(!ref.current.firstChild); });
  return (<><div ref={ref} className="mtl-bd">{node()}</div>{empty && <div className="note mtl-empty">{TX('لا شيء لعرضه الآن')}</div>}</>);
}

function Row({ it, open, mounted, onToggle, swipe }) {
  const b = it.badge;
  return (<div className={'mtl-row' + (open ? ' open' : '') + (it.dup ? ' dup' : '')} data-mtl-item={it.id}>
    <button type="button" className="mtl-hd" id={'mtl-h-' + it.id} aria-expanded={open} aria-controls={mounted ? 'mtl-b-' + it.id : undefined} onClick={() => onToggle(it.id)}>
      <span className="mtl-t" id={'mtl-t-' + it.id}>{TX(it.title)}</span>
      {b && <span className={'badge ' + (BADGE[b.k] || 'b-dim')}>{TX(b.t)}</span>}
      <ChevronDown size={16} className="mtl-chev" aria-hidden="true" />
    </button>
    {mounted && <div className="mtl-body" id={'mtl-b-' + it.id} hidden={!open}><SwipeLayer enabled={swipe}><Body node={it.node} /></SwipeLayer></div>}
  </div>);
}

export function MaintLayout({ sections, items }) {
  const legacy = ssGet(MT_EXPAND_KEY) === '1';
  const [sec, setSec] = useState(() => { const s = ssGet(MT_SEC_KEY); return sections.some(x => x.id === s) ? s : sections[0].id; });
  const [q, setQ] = useState('');
  const pillsRef = useRef(null);
  const [swipe, setSwipe] = useState(() => { try { return swipeOn(window.localStorage); } catch { return false; } });
  const flipSwipe = () => { const v = !swipe; setSwipe(v); try { swipeSet(window.localStorage, v); } catch { /* */ } };
  useEffect(() => { try { const b = pillsRef.current && pillsRef.current.querySelector('[aria-pressed=true]'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch { /* */ } }, [sec]);
  const [openIds, setOpenIds] = useState(() => new Set());
  const [seen, setSeen] = useState(() => new Set());
  if (legacy) return <>{[...items].sort((a, b) => a.seq - b.seq).map(i => <React.Fragment key={i.id}>{i.node()}</React.Fragment>)}</>;

  const toggle = (id) => { setOpenIds(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; }); setSeen(p => (p.has(id) ? p : new Set(p).add(id))); };
  const goSec = (id) => { setSec(id); setQ(''); ssSet(MT_SEC_KEY, id); };
  const term = q.trim();
  const tl = term.toLowerCase();
  const match = (i) => (TX(i.title) + ' ' + i.title + ' ' + (i.hint || '')).toLowerCase().includes(tl);   // عربي وإنجليزي بلا حساسية لحالة الأحرف
  const cur = sections.find(x => x.id === sec) || sections[0];
  const shown = term ? sections.map(s => ({ s, list: items.filter(i => i.sec === s.id && match(i)) })).filter(x => x.list.length)
    : [{ s: cur, list: items.filter(i => i.sec === cur.id) }];
  const att = items.filter(i => i.badge && (i.badge.k === 'warn' || i.badge.k === 'bad'));
  const visible = shown.flatMap(x => x.list);
  const allOpen = visible.length > 0 && visible.every(i => openIds.has(i.id));
  const setAll = (on) => { setOpenIds(p => { const n = new Set(p); visible.forEach(i => (on ? n.add(i.id) : n.delete(i.id))); return n; }); if (on) setSeen(p => new Set([...p, ...visible.map(i => i.id)])); };
  const goAtt = (i) => { goSec(i.sec); setOpenIds(p => new Set(p).add(i.id)); setSeen(p => new Set(p).add(i.id)); };

  return (<div className="mtl" data-mtl>
    <div className="mtl-bar">
      <div className="mtl-sr"><Search size={15} aria-hidden="true" />
        <input className="inp" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={TX('ابحث في الإعدادات…')} aria-label={TX('بحث في إعدادات الصيانة')} data-mtl-search /></div>
      <div className="mtl-pills" ref={pillsRef} role="group" aria-label={TX('أقسام الصيانة')}>
        {sections.map(s => <button key={s.id} type="button" className="mtl-pill" aria-pressed={!term && s.id === sec} onClick={() => goSec(s.id)} data-mtl-sec={s.id}>
          {TX(s.ar)}<span className="mtl-n num">{items.filter(i => i.sec === s.id).length}</span></button>)}
      </div>
    </div>
    {att.length > 0 && <div className="mtl-att" data-mtl-att><b>{TX('تحتاج انتباهًا')}</b>
      {att.map(i => <button key={i.id} type="button" className={'mtl-chip ' + i.badge.k} onClick={() => goAtt(i)}>{TX(i.title)} · {TX(i.badge.t)}</button>)}</div>}
    <div className="mtl-tools"><span className="mtl-cnt" role="status" aria-live="polite">{visible.length} {TX('من')} {items.length}</span>
      <button type="button" className={'btn sm ' + (swipe ? 'pri' : 'gh')} role="switch" aria-checked={swipe} onClick={flipSwipe} data-mtl-swipe title={TX('تفعيل/إيقاف المفاتيح بالسحب على هذا الجهاز (الافتراضي: مُطفأ). الضغط والكيبورد يعملان دائمًا.')}>{TX(swipe ? 'السحب: مفعّل' : 'السحب: مُطفأ')}</button>
      <button type="button" className="btn sm gh" onClick={() => setAll(!allOpen)} disabled={!visible.length} data-mtl-all>{allOpen ? TX('طيّ الكل') : TX('فتح الكل')}</button></div>
    {!visible.length && <div className="empty" role="status">{TX('لا نتائج')}</div>}
    {sections.map(s => { const hit = shown.find(x => x.s.id === s.id); const list = hit ? hit.list : []; const ids = new Set(list.map(i => i.id));
      /* كل الأقسام تبقى مرسومة (المفتوحة سابقًا) فلا تضيع حالة بطاقة عند تبديل القسم؛ غير الظاهر يُخفى فقط */
      return (<section key={s.id} className="mtl-sec" data-mtl-section={s.id} hidden={!hit}>
        {term && hit && <h3 className="mtl-h">{TX(s.ar)}</h3>}
        {items.filter(i => i.sec === s.id).map(i => <div key={i.id} hidden={!ids.has(i.id)}><Row it={i} open={openIds.has(i.id)} mounted={seen.has(i.id)} onToggle={toggle} swipe={swipe} /></div>)}
      </section>); })}
  </div>);
}
