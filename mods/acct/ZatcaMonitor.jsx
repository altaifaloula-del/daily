/* v56.343 — فاتورة م2: متابعة الفواتير المرسلة إلى منصة «فاتورة»
   • تعرض ما يحتاج انتباهًا لجهاز كل فرع: المعلّق وسببه، المرفوض وسبب رفضه، والمقبول مع تحذير.
   • لكل رسالة رسمية: شرح عربي بسيط، وخطوة الإصلاح، وأين تُصلَح (zatca/monitor.js).
   • الإجراء الوحيد: «أعد الإرسال» للمعلّق — يرسل الخادم النص الموقّع نفسه برقمه نفسه، لا فاتورة جديدة.
   • مطفأة: لا تظهر إلا بـ org.zatcaMon.on === true، والخادم لا يركّب مساريها إلا بـ ZATCA_ISSUE=1 وZATCA_CHAIN=1. المحاكاة وبيئة المطورين فقط. */
import React, { useState, useEffect, useCallback } from 'react';
import { Activity, RefreshCw, Send, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { aiHeaders } from '../../App.jsx';
import { monitorRows, CATS } from '../../zatca/monitor.js';

const KIND_AR = { simplified: 'مبسّطة', standard: 'ضريبية' };
const STATE_AR = { queued: 'في الطابور', rejected: 'مرفوضة', reported: 'مُبلَّغة', cleared: 'معتمدة', reserved: 'محجوزة' };
const ageAr = (h) => !(h > 0) ? '' : h < 1 ? 'منذ أقل من ساعة' : h < 48 ? 'منذ ' + Math.floor(h) + ' ساعة' : 'منذ ' + Math.floor(h / 24) + ' يوم';

export function ZatcaMonitor({ org, env, base, say, now: nowProp }) {
  const branches = (org.branches || []).filter(b => b.isActive !== false && ((org.zatcaEgs || {})[b.id] || {})[env]);
  const [br, setBr] = useState(branches[0] ? branches[0].id : '');
  const [data, setData] = useState(null);     // { docs, openDraft, chainReady, truncated } | { err }
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState({});
  const [cat, setCat] = useState('');
  const [sending, setSending] = useState('');
  useEffect(() => { if (!branches.some(b => b.id === br)) setBr(branches[0] ? branches[0].id : ''); }, [env, branches.map(b => b.id).join()]);   // eslint-disable-line

  const load = useCallback(async () => {
    if (!br || !base) { setData(null); return; }
    setBusy(true);
    try {
      const r = await fetch(base + '/api/zatca/monitor?env=' + encodeURIComponent(env) + '&branchId=' + encodeURIComponent(br), { headers: await aiHeaders() });
      const j = await r.json().catch(() => ({}));
      setData(r.ok ? j : { err: r.status === 404 ? 'المتابعة غير مفعّلة على الخادم بعد (تحتاج تفعيل الإصدار التجريبي على الخادم).' : (j.error || ('HTTP ' + r.status)) });
    } catch { setData({ err: 'الخادم لا يستجيب الآن — قد يكون في وضع السكون، أعد المحاولة بعد دقيقة' }); }
    setBusy(false);
  }, [br, env, base]);
  useEffect(() => { load(); }, [load]);

  const resend = async (row) => {
    setSending(row.uuid);
    try {
      const r = await fetch(base + '/api/zatca/resend', { method: 'POST', headers: await aiHeaders(), body: JSON.stringify({ env, branchId: br, uuid: row.uuid }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) say(j.error || ('تعذّرت إعادة الإرسال (HTTP ' + r.status + ')'), 'no');
      else if (j.state === 'reported' || j.state === 'cleared') say('قُبلت الفاتورة ' + (row.invId || '#' + row.icv) + ' ✓');
      else if (j.state === 'rejected') say('رفضتها المنصة — افتح التفاصيل لمعرفة السبب', 'no');
      else say('ما زالت معلّقة — لم يصل رد من المنصة', 'no');
    } catch { say('تعذّر الوصول للخادم', 'no'); }
    setSending(''); load();
  };

  const res = data && !data.err ? monitorRows(data.docs || [], { now: nowProp || new Date().toISOString(), openDraft: data.openDraft || '' }) : null;
  const rows = res ? res.rows.filter(r => !cat || r.cat === cat) : [];
  return (
    <div className="card" data-zmon="1">
      <div className="card-h"><div className="card-t"><Activity size={15} color="var(--brass)" />متابعة الفواتير المرسلة إلى «فاتورة»</div>
        {res && <span className={'badge ' + (res.open ? 'b-rose' : 'b-mint')} data-zmon-open={res.open}>{res.open ? res.open + ' تحتاج إجراء' : 'لا شيء معلّق'}</span>}</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8, alignItems: 'center' }}>
        {branches.map(b => <button key={b.id} className={'btn sm' + (br === b.id ? ' pri' : ' gh')} onClick={() => setBr(b.id)}>{b.name}</button>)}
        <button className="btn sm gh" disabled={busy || !br} onClick={load} aria-label="تحديث"><RefreshCw size={12} />{busy ? 'جارٍ التحديث…' : 'تحديث'}</button>
      </div>
      {!branches.length && <div className="empty">لا جهاز إصدار مسجّل في هذه البيئة — سجّل جهاز الفرع أولًا من القسم أعلاه.</div>}
      {data && data.err && <div className="note" style={{ borderColor: 'rgba(224,164,88,.5)' }}>⚠️ {data.err}</div>}
      {res && data.chainReady === false && <div className="note">سلسلة جهاز هذا الفرع لم تُهيّأ بعد — لم تُرسل منه أي فاتورة.</div>}
      {res && data.truncated && <div className="note" style={{ borderColor: 'rgba(224,164,88,.5)' }}>⚠️ العدد أكبر من حد العرض — تظهر أول 300 من كل نوع (معلّقة، مرفوضة، مقبولة مع تحذير).</div>}
      {res && res.total > 0 && <div className="row zmon-chips" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        <button className={'btn sm' + (!cat ? ' pri' : ' gh')} onClick={() => setCat('')}>الكل <span className="num">{res.total}</span></button>
        {Object.keys(CATS).filter(k => res.counts[k]).map(k => <button key={k} data-zmon-chip={k} className={'btn sm' + (cat === k ? ' pri' : ' gh')} onClick={() => setCat(cat === k ? '' : k)}>{CATS[k].label} <span className="num">{res.counts[k]}</span></button>)}
      </div>}
      {res && res.total === 0 && data.chainReady !== false && <div className="empty" data-zmon-empty="1">لا فواتير معلّقة ولا مرفوضة لهذا الفرع ✓</div>}
      <div className="zmon-list">{rows.map(r => {
        const isOpen = !!open[r.uuid];
        return <div key={r.uuid} className={'zmon-row zmon-' + r.cat} data-zmon-row={r.cat}>
          <div className="zmon-head" role="button" tabIndex={0} aria-expanded={isOpen} onClick={() => setOpen(o => ({ ...o, [r.uuid]: !o[r.uuid] }))}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => ({ ...o, [r.uuid]: !o[r.uuid] })); } }}>
            <span className={'badge ' + r.tone}>{r.label}</span>
            <b>{r.invId || (r.icv ? 'فاتورة رقم تسلسلي ' + r.icv : 'مسودة')}</b>
            <small>{[KIND_AR[r.kind], r.icv ? 'العداد ' + r.icv : '', r.issueDate, ageAr(r.ageHours)].filter(Boolean).join(' · ')}</small>
            <span style={{ marginInlineStart: 'auto' }}>{isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
          </div>
          <div className="zmon-why"><AlertTriangle size={12} /> {r.why}</div>
          {isOpen && <div className="zmon-body">
            <div className="lbl">كيف تُصلحها</div>
            <ol className="zmon-steps">{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {r.msgs.length > 0 && <>
              <div className="lbl">رسائل المنصة</div>
              <div className="zmon-msgs">{r.msgs.map((m, i) => <div key={i} className={'zmon-msg ' + m.level}>
                <div><span className={'badge ' + (m.level === 'error' ? 'b-rose' : 'b-amber')}>{m.level === 'error' ? 'خطأ' : 'تحذير'}</span> <b dir="ltr">{m.code || '—'}</b> — {m.title}</div>
                <div><small>الإصلاح: {m.fix}</small></div>
                <div><small>أين: {m.where}</small></div>
                {m.official && <div className="zmon-off" dir="ltr">{m.official}</div>}
              </div>)}</div>
            </>}
            <div className="zmon-meta"><small>الحالة: {STATE_AR[r.state] || r.state}{r.tries ? ' · المحاولات ' + r.tries : ''}{r.http ? ' · رد المنصة ' + r.http : ''} · المعرّف <span dir="ltr">{r.uuid}</span></small></div>
          </div>}
          {r.canResend && <div className="row" style={{ gap: 6, marginTop: 6 }}>
            <button className="btn sm" data-zmon-resend={r.uuid} disabled={!!sending} onClick={() => resend(r)}><Send size={12} />{sending === r.uuid ? 'جارٍ الإرسال…' : 'أعد الإرسال'}</button>
          </div>}
        </div>; })}
      </div>
    </div>);
}
