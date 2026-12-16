/* v56.316 — «سجل النشاط» لكل مستند (قرار المالك 2026-12-15 «المبيعات والعملاء أولًا»). مُفعّل افتراضيًا منذ v56.322: org.actLog.sales === true.
   زر صغير يفتح نافذة بقائمة زمنية «من فعل ماذا ومتى» لهذا المستند وحده، بنفس شكل تبويب «السجل» في Chatter (.shv-log) دون اعتماد على واجهة v2.
   الخيار (أ) وحده (حكم security-auditor): غير قارئ سجل التدقيق ⇒ الأحداث المشتقة من المستند فقط ولا يُرسل أي استعلام.
   المنطق كله في act-log.js (نقي ومختبر)؛ هنا الرسم فقط — نصوص عبر React كنص، بلا dangerouslySetInnerHTML. */
import React, { useState, useEffect } from 'react';
import { History, ShieldCheck, RefreshCw } from 'lucide-react';
import { isEn } from '../../i18n.js';
import { initials } from '../../ui-shell.js';
import { Modal, ROLES, roleHasTab, money } from '../../App.jsx';
import { actLogOn, actRelated, actDerived, alSource, alHits, alAuditRow, alCombine, alCacheKey, alCacheGet, alCachePut, alFeedGet, alFetcher } from '../../act-log.js';

const L = (ar, en) => (isEn() ? (en || ar) : ar);
const pad = (n) => String(n).padStart(2, '0');
const fmtAt = (ms) => { if (!ms) return '—'; const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const roleName = (r) => { const x = ROLES[r]; return x && x.ar ? String(x.ar).split(' — ')[0] : ''; };
/** رقم المستند معزول الاتجاه داخل النص (لا ينعكس «فاتورة-2026-00001» بين العربية والإنجليزية) */
const isoNo = (t, no) => { const i = no ? t.indexOf(no) : -1; return i < 0 ? t : <>{t.slice(0, i)}<bdi>{no}</bdi>{t.slice(i + no.length)}</>; };
export const isAuditReader = (me) => !!me && (!!(ROLES[me.role] || {}).admin || roleHasTab(me, 'audit'));

/** kind: 'si' | 'sq' | 'partner' — ctx: { invoices, quotes } — title: رقم/اسم المستند للعنوان */
/** size: 'sm' (صفوف الجداول، الافتراضي) | 'md' (بجانب أزرار عادية كبطاقة الجهة) — كلاهما ≥44px لمسًا (shv-44) */
export function ActLogButton({ org, me, pulse, kind, rec, ctx, title, size = 'sm' }) {
  const [open, setOpen] = useState(false);
  if (!actLogOn(org) || !rec) return null;
  return (<>
    <button type="button" className={size === 'md' ? 'btn shv-44' : 'btn sm gh shv-44'} data-actlog-open={rec.id || rec.key} onClick={() => setOpen(true)} title={L('سجل النشاط', 'Activity log')}><History size={size === 'md' ? 14 : 13} aria-hidden="true" />{L('سجل النشاط', 'Activity log')}</button>
    {open && <ActLogModal me={me} pulse={pulse} kind={kind} rec={rec} ctx={ctx} title={title} onClose={() => setOpen(false)} />}
  </>);
}

function ActLogModal({ me, pulse, kind, rec, ctx, title, onClose }) {
  const reader = isAuditReader(me); const uid = String((me && (me.id || me.email)) || '');
  const rel = actRelated(kind, rec, ctx); const ids = rel.map(x => x.id);
  const derived = actDerived(kind, rec, ctx, money);
  const localAudit = () => alHits((pulse && pulse.audit) || [], ids).map(alAuditRow);
  const [st, setSt] = useState(null);   // { rows, note: 'perm'|'err'|'', page, busy }
  const load = async (more, force) => {
    if (!reader) { setSt({ rows: alCombine([], derived), note: 'perm', page: null }); return; }   // لا استعلام لغير القارئ
    const F = alFeedGet();
    const src = more ? 'query' : alSource({ reader, feed: F.feed, feedWhole: F.whole, feedUid: F.uid, uid, ats: rel.map(x => x.at) });
    if (src === 'feed') { setSt({ rows: alCombine(localAudit(), derived), note: '', page: null, src: 'feed' }); return; }
    const key = alCacheKey(uid, ids);
    if (!more && !force) { const c = alCacheGet(key); if (c) { setSt({ rows: alCombine(c.audit, derived), audit: c.audit, note: '', page: c.page, src: 'cache' }); return; } }
    const fetchFor = alFetcher();
    setSt(s => ({ ...(s || { rows: alCombine([], derived), note: '' }), busy: true }));
    const prevPage = more && st ? st.page : null;
    const r = fetchFor ? await fetchFor(ids, prevPage) : { local: true };
    if (r && r.local) { setSt({ rows: alCombine(localAudit(), derived), note: '', page: null, src: 'local' }); return; }   // بلا Firestore: السجل في النبض (التصميم §3.6)
    if (r && r.denied) { setSt({ rows: alCombine([], derived), note: 'perm', page: null }); return; }   // قارئ ترفضه القواعد (security-auditor 6)
    if (!r || !Array.isArray(r.rows)) { setSt(s => ({ rows: s && s.page ? s.rows : alCombine([], derived), note: 'err', page: s ? s.page : null })); return; }   // فهرس غير منشور/حصة/شبكة — بلا إعادة تلقائية
    const prevAudit = more && st ? (st.audit || []) : [];
    const audit = [...prevAudit, ...r.rows.map(alAuditRow)];
    if (!more) alCachePut(key, { audit, page: r });
    setSt({ rows: alCombine(audit, derived), audit, note: '', page: r, src: 'query' });
  };
  useEffect(() => { load(false); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = st ? st.rows : null;   // أثناء الجلب بلا أحداث مشتقة (بطاقة الجهة) ⇒ «جارٍ التحميل» لا «لا نشاط»
  return (
    <Modal title={L('سجل النشاط', 'Activity log') + (title ? ' · \u2068' + title + '\u2069' : '')} icon={History} onClose={onClose}
      foot={<>{reader && <button type="button" className="btn gh" data-actlog-refresh disabled={!!(st && st.busy)} onClick={() => load(false, true)}><RefreshCw size={13} aria-hidden="true" />{L('تحديث', 'Refresh')}</button>}
        <button type="button" className="btn gh" onClick={onClose}>{L('إغلاق', 'Close')}</button></>}>
      <section className="shv-root" data-actlog-panel={kind} aria-live="polite" aria-busy={!st || !!st.busy}>
        {!rows || (st.busy && !rows.length) ? <p className="hint" data-actlog-loading>{L('جارٍ تحميل السجل…', 'Loading the log…')}</p>
          : rows.length ? <ol className="shv-log" data-actlog-list>{rows.map(e => <li key={e.k} data-actlog-row={e.src}>
            <span className="shv-av" aria-hidden="true">{e.who ? initials(e.who) : <ShieldCheck size={14} />}</span>
            <div className="shv-le"><div className="shv-lh"><b><bdi>{e.who || (e.legacy ? L('إدخال مرحّل', 'Migrated entry') : L('النظام', 'System'))}</bdi></b>
              {e.role && roleName(e.role) ? <span className="badge b-dim">{roleName(e.role)}</span> : null}
              <time className="num"><bdi dir="ltr">{fmtAt(e.at)}</bdi></time>
              {e.src === 'audit' ? <span className="badge b-sky shv-src">{L('سجل التدقيق', 'Audit log')}</span> : <span className="badge b-dim shv-src">{L('من المستند', 'From record')}</span>}</div>
              <div className="shv-lt">{isoNo(L(e.ar, e.en), e.no)}</div>
              {e.details ? <div className="shv-ld"><bdi>{e.details}</bdi></div> : null}</div></li>)}</ol>
          : <p className="hint" data-actlog-empty>{L('لا نشاط مسجّل لهذا المستند.', 'No activity recorded for this document.')}</p>}
        {st && st.note === 'perm' && <p className="hint" data-actlog-perm>{L('إدخالات سجل التدقيق تظهر لمن له صلاحية قراءته فقط.', 'Audit-log entries are shown only to users allowed to read it.')}</p>}
        {st && st.note === 'err' && <p className="hint" data-actlog-err>{L('تعذّر جلب إدخالات سجل التدقيق الآن — تظهر الأحداث المكتوبة في المستند نفسه. جرّب «تحديث» لاحقًا.', 'Could not load audit-log entries right now — showing events written in the document itself. Try “Refresh” later.')}</p>}
        {kind === 'partner' && st && <p className="hint" data-actlog-pnote>{L('البطاقة لا تحفظ من أنشأها ومتى؛ يظهر هنا ما سُجّل في سجل التدقيق عن الجهة.', 'The card does not store who created it or when; audit-log entries about this contact appear here.')}</p>}
        {st && st.page && st.page.more && <button type="button" className="btn sm shv-44" data-actlog-more disabled={!!st.busy} onClick={() => load(true)}>{L('عرض الأقدم', 'Show older')}</button>}
      </section>
    </Modal>);
}
