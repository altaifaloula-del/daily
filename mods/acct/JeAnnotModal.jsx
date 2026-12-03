/* v56.99 — المرحلة 2 من «البيان ومركز التكلفة لكل سطر» (docs/design/JE_MEMO_COSTCENTER_SPEC.md §7، §11.1، §11.4) — يُحمَّل كسولًا.
   • JeAnnotModal: نافذة «البيان والمركز» لقيد مرحّل — بيان القيد وبيان كل سطر (بلا اعتماد، يُطبَّق فورًا)، وطلب تغيير مركز التكلفة
     للسطور المسموحة (jaLineOk) يُرسَل للاعتماد. السبب إلزامي. الحفظ عبر jaPut داخل دالة الحفظ على أحدث نسخة (n0 للتزامن المتفائل).
   • JaInbox: صندوق «طلبات مراكز التكلفة» — اعتماد/رفض بسبب لمن يسمح له jaCanEdit(ccDecide) (ليس الطالب ولا منشئ القيد).
   • JaReport: تقرير «تغييرات البيان ومراكز التكلفة» من ops.jeAnnots — شاشة وطباعة (_xe) وExcel وCSV (csvCell).
   لا منطق محاسبي هنا: كل القواعد في المحرك (App.jsx: jaCanEdit/jaPut/jaLineOk/jaBlock). نص المستخدم يُعرض عنصرًا نصيًا داخل <bdi> بلا HTML. */
import React, { useMemo, useState } from 'react';
import { FileText, Check, X, Printer, Download, ClipboardCheck } from 'lucide-react';
import { Modal, Field, money, today, nowISO, buildAccounting, printA4, _xe, makeRptXlsx, csvCell, jeDesc, lnCc, memoClean, piiMask, CC_HQ,
  jaCanEdit, jaPut, jaLineOk, jaCtxA, jaCcName, JA_MSG, jaPreview, jaFollowers } from '../../App.jsx';

const piiHit = (t) => { const c = memoClean(t); return !!c && piiMask(c) !== c; };
const whyLen = (s) => Array.from(memoClean(s)).length;
const whyOk = (s) => { const n = whyLen(s); return n >= 5 && n <= 300; };
const recOf = (ops, eid) => ((ops && ops.jeAnnots) || []).find(x => x && String(x.eid) === String(eid)) || null;
const amtOf = (l) => (Number(l.debit) || 0) ? money(l.debit) : money(l.credit);
const sideOf = (l) => ((Number(l.debit) || 0) ? 'مدين' : 'دائن');
const lnHead = (l) => <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
  <span style={{ minWidth: 0 }}><span className="num" style={{ fontSize: 11, color: 'var(--faint)' }}>{l.code}</span> {l.name}</span>
  <span style={{ whiteSpace: 'nowrap' }}><span className="num">{amtOf(l)}</span> <small style={{ color: 'var(--faint)' }}>{sideOf(l)}</small></span></div>;
/** تاريخ معزول الاتجاه (v56.99 مراجعة التصميم): «2026-12-03» لا يُقلب بجوار النص العربي ولا مع .num في جداول البطاقات */
const Dt = ({ v }) => <bdi dir="ltr" className="num" data-ja-date>{v || ''}</bdi>;
const PII_NOTE = 'لا تكتب بيانات شخصية (هوية، آيبان، جوال، بطاقة) — تُخفى آليًا';
const EXP_AR = { window: 'خرج شهره من النافذة', reversed: 'عُكس القيد', line: 'تغيّر السطر', gone: 'القيد لم يعد موجودًا', date: 'تغيّر تاريخ القيد', changed: 'تغيّرت مبالغ القيد أو حساباته' };

/** حفظ تغيير واحد (act) — jaPut داخل دالة الحفظ على أحدث نسخة؛ الخطأ (ومنه التزامن 'conc') لا يكتب شيئًا ويُعرض نصّه. يعيد true عند النجاح */
export async function jaSave({ org, me, eid, act, n0, commit, say }) {
  let res = null;
  const ok = await commit(d => { const r = jaPut(d, buildAccounting(org, d), org, me, eid, act, n0, nowISO(), today()); res = r; return r.err ? d : r.d; },
    () => (res && !res.err ? res.logs : null));
  if (res && res.err) { say(res.msg, 'no'); return false; }
  return ok !== false && !!res;
}

export function JeAnnotModal({ org, ops, me, eid, commit, say, onClose }) {
  const A = useMemo(() => buildAccounting(org, ops), [org, ops]);
  const td = today();
  const C = useMemo(() => jaCtxA(org, ops, A, td), [org, ops, A, td]);
  const e = (A.entries || []).find(x => x.id === eid) || null;
  const cx = { org, ops, C, td };
  const cM = e ? jaCanEdit(me, e, 'memo', cx) : { ok: false, msg: JA_MSG.gone };
  const cC = e ? jaCanEdit(me, e, 'ccReq', cx) : { ok: false, msg: JA_MSG.gone };
  const [n0] = useState(() => Number((recOf(ops, eid) || {}).n) || 0);   // عدّاد التعديلات عند الفتح — التزامن المتفائل (§8.1-5)
  const [tab, setTab] = useState(() => (cM.ok || !cC.ok ? 'memo' : 'cc'));
  const [memo, setMemo] = useState(() => (e && e.memo) || '');
  const [lm, setLm] = useState(() => ((e && e.lines) || []).map(l => l.memo || ''));
  const [cc, setCc] = useState(() => ((e && e.lines) || []).map(l => lnCc(e, l) || CC_HQ));
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const brs = org.branches || [];
  if (!e) return (<Modal title="البيان ومركز التكلفة بعد الترحيل" icon={FileText} onClose={onClose}
    foot={<button className="btn gh" onClick={onClose}>إغلاق</button>}><div className="empty" data-ja-gone>{JA_MSG.gone}</div></Modal>);
  const lines = e.lines || [];
  const memoCh = (memo !== (e.memo || '')) || lm.some((v, i) => v !== ((lines[i] || {}).memo || ''));
  const ccCh = cc.map((to, i) => ({ i, to })).filter(x => (x.to === CC_HQ ? '' : x.to) !== lnCc(e, lines[x.i]) && jaLineOk(e, x.i, C));
  const can = tab === 'memo' ? cM : cC, changed = tab === 'memo' ? memoCh : ccCh.length > 0;
  const pend = ((A.ccPending) || []).filter(x => x.eid === e.id);
  // §11.1 (قرار المالك 2026-12-03): الإشعارات التابعة، ومعاينة «صافي بعد التحميل» قبل/بعد — من المحرك (jaFollowers/jaPreview)، تتحدّث مع كل اختيار
  const fol = tab === 'cc' ? jaFollowers(A, e.id, ops) : [];
  const pv = tab === 'cc' && ccCh.length ? jaPreview(A, org, e.id, ccCh, { ops }) : null;
  const save = async () => {
    if (!can.ok) return say(can.msg, 'no');
    if (!changed) return say(JA_MSG.nochange, 'no');
    if (!whyOk(why)) return say(JA_MSG.why, 'no');
    const act = tab === 'memo'
      ? { kind: 'memo', why, ...(memo !== (e.memo || '') ? { memo } : {}), lmemo: Object.fromEntries(lm.map((v, i) => [i, v]).filter(([i, v]) => v !== ((lines[i] || {}).memo || ''))) }
      : { kind: 'ccReq', why, lines: ccCh };
    setBusy(true);
    const ok = await jaSave({ org, me, eid: e.id, act, n0, commit, say });
    setBusy(false);
    if (ok) { say(tab === 'memo' ? 'حُفظ البيان ✓ — يظهر فورًا ويُسجَّل في التدقيق' : 'أُرسل طلب تغيير المركز للاعتماد ✓ — لا يظهر في التقارير قبل اعتماده'); onClose(); }
  };
  const tabs = [['memo', 'البيان'], ['cc', 'مركز التكلفة']];
  return (
    <Modal title="البيان ومركز التكلفة بعد الترحيل" icon={FileText} onClose={onClose} wide
      sub={<span data-ja-sub><span className="num">{'قيد ' + (e.no || '')}</span>{' · '}<Dt v={e.date} /></span>}
      foot={<>
        <button className="btn gh" onClick={onClose}>إلغاء</button>
        <button className="btn pri" data-ja-save disabled={busy || !can.ok || !changed || !whyOk(why)} onClick={save}><Check size={14} />{tab === 'memo' ? 'حفظ البيان' : 'إرسال الطلب للاعتماد'}</button></>}>
      <div data-ja-modal>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <span className="lbl">العنوان الأصلي</span><b style={{ fontSize: 13, minWidth: 0, overflowWrap: 'anywhere' }}><bdi data-ja-title>{e.title || ''}</bdi></b>
          <span className="badge b-sky" style={{ fontSize: 10 }}>{e.manual ? '' : 'تلقائي · '}{e.src}</span>
          {e.annot && e.annot.n ? <span className="badge b-brass" data-ja-n>{'عُدّل بعد الترحيل ×' + e.annot.n}</span> : null}
        </div>
        <div className="note" data-ja-nomoney style={{ marginBottom: 8, fontSize: 12 }}>لا يغيّر المبالغ أو الحسابات — للتصحيح المالي استعمل العكس.</div>
        <div className="vtabs" role="tablist" aria-label="نوع التعديل">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={'vtab' + (tab === k ? ' on' : '')} data-ja-tab={k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        {!can.ok && <div className="note" data-ja-deny style={{ marginTop: 8, fontSize: 12, borderInlineStart: '3px solid var(--amber)' }}>{can.msg}</div>}
        {tab === 'memo' && <div style={{ marginTop: 10 }} data-ja-memo>
          <Field label="بيان القيد (يُضاف بعد العنوان الأصلي)">
            <input className="inp" data-ja-ememo aria-label="بيان القيد" maxLength={300} disabled={!cM.ok} value={memo} onChange={x => setMemo(x.target.value)} placeholder="بيان القيد (اختياري)" />
          </Field>
          {piiHit(memo) && <div className="hint" data-ja-pii="e" style={{ color: 'var(--amber)' }}>سيُخفى رقم شخصي في هذا البيان عند الحفظ (يبقى آخر 4 أرقام)</div>}
          <div style={{ marginTop: 8 }} data-ja-lines>{lines.map((l, i) => <div key={i} data-ja-line={i} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            {lnHead(l)}
            <input className="inp" style={{ marginTop: 6 }} data-ja-lmemo={i} aria-label="بيان السطر" maxLength={200} disabled={!cM.ok} value={lm[i] || ''} placeholder="بيان السطر (اختياري)"
              onChange={x => { const v = x.target.value; setLm(a => a.map((y, k) => (k === i ? v : y))); }} />
            {piiHit(lm[i]) && <div className="hint" data-ja-pii={i} style={{ color: 'var(--amber)' }}>سيُخفى رقم شخصي في بيان هذا السطر عند الحفظ (يبقى آخر 4 أرقام)</div>}</div>)}</div>
          <div className="hint" data-ja-piinote style={{ marginTop: 6 }}>{PII_NOTE}</div>
        </div>}
        {tab === 'cc' && <div style={{ marginTop: 10 }} data-ja-cc>
          <div className="note" data-ja-ccnote style={{ fontSize: 12, marginBottom: 6 }}>تغيير المركز يُرسل للاعتماد ولا يظهر في التقارير قبله — يعتمده شخص ثانٍ غير الطالب وغير منشئ القيد.</div>
          <div className="note" data-ja-alloc style={{ fontSize: 12, marginBottom: 8, borderInlineStart: '3px solid var(--amber)' }}>نقل مصروف من المركز الرئيسي إلى فرع يرفع مصروف الفرع المباشر، ويُنقص وعاء مصروفات المركز الموزّع على كل الفروع، فيتغير صافي كل فرع بعد التحميل. ونقل إيراد يغيّر نسب التوزيع بالمبيعات.</div>
          <div data-ja-lines>{lines.map((l, i) => { const ok = jaLineOk(e, i, C); return <div key={i} data-ja-ccline={i} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            {lnHead(l)}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 6, fontSize: 12 }}>
              <span style={{ flex: '1 1 160px', minWidth: 0 }}><span style={{ color: 'var(--dim)' }}>المركز الحالي</span>{': '}<bdi data-ja-from>{jaCcName(org, lnCc(e, l))}</bdi></span>
              <select className="sel" style={{ flex: '1 1 180px', minWidth: 0 }} data-ja-to={i} aria-label="المركز الجديد" disabled={!cC.ok || !ok} title={ok ? undefined : JA_MSG.line} value={cc[i] || CC_HQ}
                onChange={x => { const v = x.target.value; setCc(a => a.map((y, k) => (k === i ? v : y))); }}>
                <option value={CC_HQ}>المركز الرئيسي</option>
                {brs.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                {cc[i] && cc[i] !== CC_HQ && !brs.some(b => b.id === cc[i]) ? <option value={cc[i]} disabled>{jaCcName(org, cc[i])}</option> : null}
              </select></div>
            {!ok && <div className="hint" style={{ marginTop: 4, fontSize: 11.5, color: 'var(--dim)' }} data-ja-lineno>{JA_MSG.line}</div>}</div>; })}</div>
          {fol.length > 0 && <div className="note" data-ja-followers style={{ fontSize: 12, marginTop: 8 }}>{fol.map(f => <div key={f.id} data-ja-follower={f.id}>{'سيتبعه الإشعار رقم ' + f.no + ' ('}<Dt v={f.date} />{')'}</div>)}</div>}
          {pv && <div className="card" data-ja-preview style={{ marginTop: 10, padding: 10 }}>
            <div className="lbl" style={{ marginBottom: 6 }} data-ja-pv-range>{'أثر الطلب على صافي المراكز ('}<Dt v={pv.from} />{' ← '}<Dt v={pv.to} />{')'}</div>
            {!pv.rows.length && <div className="hint" style={{ fontSize: 11.5, color: 'var(--dim)' }} data-ja-pv-none>لا أثر على صافي المراكز في الفترة.</div>}
            {pv.rows.map(r => <div key={r.cid} data-ja-pv-row={r.cid} style={{ borderTop: '1px solid var(--line)', padding: '6px 0', fontSize: 12 }}>
              <b><bdi>{r.name}</bdi></b>
              {[['net', 'الصافي المباشر'], ['alloc', r.cid === CC_HQ ? 'المحمَّل على الفروع' : 'حصته من مصروفات المركز'], ['after', 'صافي بعد التحميل']].map(([k, lb]) =>
                <div key={k} className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }} data-ja-pv={k}><span style={{ color: 'var(--dim)' }}>{lb}</span>
                  <span style={{ whiteSpace: 'nowrap' }}><span className="num">{money(r.before[k])}</span>{' ← '}<b className="num">{money(r.after[k])}</b></span></div>)}
            </div>)}
            {pv.followers.length > 0 && <div className="hint" style={{ marginTop: 4, fontSize: 11.5, color: 'var(--dim)' }} data-ja-pv-fol>{'يشمل أثر الإشعارات التابعة: ' + pv.followers.length}</div>}
            <div className="hint" style={{ marginTop: 4, fontSize: 11.5, color: 'var(--dim)' }}>معاينة تقريرية — لا تُطبَّق قبل الاعتماد.</div>
          </div>}
          {!lines.some((_, i) => jaLineOk(e, i, C)) && <div className="hint" data-ja-noline style={{ marginTop: 6 }}>{JA_MSG.line}</div>}
          {pend.length > 0 && <div style={{ marginTop: 10 }} data-ja-pend>
            <div className="lbl" style={{ marginBottom: 4 }}>طلبات على هذا القيد</div>
            {pend.map(x => <div key={x.rid} className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 12, padding: '4px 0', borderTop: '1px solid var(--line)' }}>
              <span className={'badge ' + (x.st === 'live' ? 'b-amber' : 'b-dim')}>{x.st === 'live' ? 'بانتظار الاعتماد' : 'منتهٍ'}</span>
              {x.lines.map((t, k) => <span key={k}>{k ? ' · ' : ''}<span>{'سطر ' + (t.i + 1)}</span>{': '}<bdi>{jaCcName(org, t.from)}</bdi>{' ← '}<bdi>{jaCcName(org, t.to)}</bdi></span>)}
              <span style={{ color: 'var(--dim)' }}><bdi>{x.by}</bdi></span></div>)}
          </div>}
        </div>}
        <div style={{ marginTop: 12 }}>
          <Field label="السبب (إلزامي — 5 أحرف على الأقل)">
            <input className="inp" data-ja-why aria-label="السبب" maxLength={300} value={why} onChange={x => setWhy(x.target.value)} placeholder="مثال: تصحيح توزيع فاتورة الصيانة" />
          </Field>
          {why && !whyOk(why) && <div className="hint" data-ja-whyerr style={{ color: 'var(--rose)' }}>{JA_MSG.why}</div>}
          {piiHit(why) && <div className="hint" data-ja-pii="why" style={{ color: 'var(--amber)' }}>سيُخفى رقم شخصي في السبب عند الحفظ (يبقى آخر 4 أرقام)</div>}
        </div>
      </div>
    </Modal>);
}

/** صندوق «طلبات مراكز التكلفة» (§7.3) — كل الطلبات المعلّقة (الحية والمنتهية)، والقرار لمن يسمح له jaCanEdit(ccDecide) */
export function JaInbox({ org, ops, me, commit, say }) {
  const A = useMemo(() => buildAccounting(org, ops), [org, ops]);
  const td = today(); const C = useMemo(() => jaCtxA(org, ops, A, td), [org, ops, A, td]);
  const [wh, setWh] = useState({}); const [busy, setBusy] = useState('');
  const list = ((A.ccPending) || []).slice().sort((a, b) => (a.st === b.st ? String(b.at || '').localeCompare(String(a.at || '')) : a.st === 'live' ? -1 : 1));
  const decide = async (x, req, st) => {
    const w = wh[x.eid + '|' + x.rid] || '';
    if (st === 'rejected' ? !whyOk(w) : (w && !whyOk(w))) return say(JA_MSG.why, 'no');
    setBusy(x.rid + x.eid);
    const ok = await jaSave({ org, me, eid: x.eid, act: { kind: 'ccDecide', rid: x.rid, st, why: w }, n0: Number((recOf(ops, x.eid) || {}).n) || 0, commit, say });
    setBusy('');
    if (ok) say(st === 'approved' ? 'اعتُمد تغيير مركز التكلفة ✓ — يظهر الآن في التقارير' : 'رُفض طلب تغيير مركز التكلفة ✓');
  };
  if (!list.length) return <div className="empty" data-ja-inbox-empty>لا طلبات مراكز تكلفة بانتظار الاعتماد.</div>;
  return (<div data-ja-inbox>
    <div className="note" style={{ fontSize: 12, marginBottom: 8 }}>يعتمد تغييرَ المركز المحاسبُ أو الإدارة المالية أو المالك، ولا يعتمده طالبه ولا منشئ القيد. الطلب لا يدخل أي تقرير قبل اعتماده، والرفض بسبب.</div>
    {list.map(x => { const e = (A.entries || []).find(y => y.id === x.eid); const req = ((recOf(ops, x.eid) || {}).cc || []).find(q => q && q.rid === x.rid);
      const ce = x.st === 'live' && e && req ? jaCanEdit(me, e, 'ccDecide', { org, ops, C, td, req }) : null; const k = x.eid + '|' + x.rid;
      return <div key={k} className="card" style={{ marginBottom: 8, padding: 12 }} data-ja-req={x.rid} data-ja-eid={x.eid}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <b style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{e ? <><span className="num">{'قيد ' + (e.no || '')}</span>{' — '}<bdi>{jeDesc(e)}</bdi></> : <span className="num">{x.eid}</span>}</b>
          <span style={{ fontSize: 12, color: 'var(--dim)' }}><Dt v={x.date} /></span></div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 12, marginTop: 4 }}>
          <span className={'badge ' + (x.st === 'live' ? 'b-amber' : 'b-dim')} data-ja-st={x.st}>{x.st === 'live' ? 'بانتظار الاعتماد' : 'منتهٍ — قدّم طلبًا جديدًا إن كان الشهر ما زال مسموحًا'}</span>
          {x.st !== 'live' && x.exp ? <span className="badge b-dim">{EXP_AR[x.exp] || x.exp}</span> : null}
          <span style={{ color: 'var(--dim)' }}>الطالب:</span> <bdi data-ja-by>{x.by}</bdi>
        </div>
        <div style={{ fontSize: 12, marginTop: 4 }}><span style={{ color: 'var(--dim)' }}>السبب:</span> <bdi data-ja-reason data-noi18n>{x.reason}</bdi></div>
        <div className="tw" style={{ marginTop: 6 }}><table className="tb" style={{ fontSize: 12 }}><thead><tr><th>السطر</th><th style={{ textAlign: 'end' }}>المبلغ</th></tr></thead>
          <tbody>{x.lines.map(t => { const l = ((e && e.lines) || [])[t.i] || {}; return <tr key={t.i}><td><span className="num" style={{ fontSize: 11, color: 'var(--faint)' }}>{l.code || ''}</span> {l.name || ''}
            <div style={{ fontSize: 12, marginTop: 2 }} data-ja-move><span style={{ color: 'var(--dim)' }}>مركز التكلفة:</span> <bdi>{jaCcName(org, t.from)}</bdi>{' ← '}<b><bdi data-ja-to-name>{jaCcName(org, t.to)}</bdi></b></div></td>
            <td style={{ textAlign: 'end', verticalAlign: 'top', whiteSpace: 'nowrap' }} data-ja-amt><span className="num">{l.code ? amtOf(l) : '—'}</span></td></tr>; })}</tbody></table></div>
        {ce && ce.ok && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
          <input className="inp" style={{ flex: '1 1 200px', minWidth: 0 }} data-ja-dwhy aria-label="سبب القرار" maxLength={300} placeholder="سبب القرار (إلزامي للرفض)" value={wh[k] || ''} onChange={v => { const s = v.target.value; setWh(o => ({ ...o, [k]: s })); }} />
          <button className="btn sm pri" data-ja-approve disabled={!!busy} onClick={() => decide(x, req, 'approved')}><Check size={13} />اعتماد</button>
          <button className="btn sm gh" data-ja-reject disabled={!!busy} style={{ color: 'var(--rose)' }} onClick={() => decide(x, req, 'rejected')}><X size={13} />رفض</button></div>}
        {ce && !ce.ok && <div className="hint" data-ja-why-no={ce.why} style={{ marginTop: 6 }}>{ce.msg}</div>}
      </div>; })}
  </div>);
}

/* §11.4 — تقرير «تغييرات البيان ومراكز التكلفة» من ops.jeAnnots: القيد، وتاريخه، ونوع التغيير، والطالب، والمعتمد، والسبب، والحالة، وn.
   الحالة الحالية لكل سجل (آخر بيان، وكل طلبات المركز) — والتاريخ الكامل لكل تعديل في سجل التدقيق. */
const ST_AR = { live: 'بانتظار الاعتماد', expired: 'منتهٍ', approved: 'معتمد', rejected: 'مرفوض', applied: 'نافذ', stale: 'يتيم — لا يُطبَّق' };
const pTxt = (ps) => ps.map(p => p.lb + ': ' + p.v).join(' · ');
export function jaReportRows(org, ops, A) {
  const L = (ops && ops.jeAnnots) || []; const ix = new Map(((A && A.entries) || []).map(e => [e.id, e]));
  const stale = new Map(((A && A.annotStale) || []).map(x => [String(x.eid), x.why])); const pend = new Map(((A && A.ccPending) || []).map(x => [x.eid + '|' + x.rid, x.st]));
  const out = [];
  L.forEach(a => { if (!a || a.eid == null) return; const eid = String(a.eid), e = ix.get(eid), sw = stale.get(eid);
    const base = { eid, no: e ? (e.no || '') : '', date: e ? e.date : String(a.edate || ''), title: e ? e.title : '', n: Number(a.n) || 0 };
    if (a.memo && 'v' in a.memo || (a.lmemo || []).length) {
      const parts = []; if (a.memo && 'v' in a.memo) parts.push({ lb: 'بيان القيد', v: memoClean(a.memo.v) || '—', u: 1 }); (a.lmemo || []).forEach(m => parts.push({ lb: 'سطر ' + (m.i + 1), v: memoClean(m.v) || '—', u: 1 }));
      out.push({ ...base, kind: 'البيان', parts, detail: pTxt(parts), by: (a.memo && a.memo.by) || '', dBy: '', why: (a.memo && a.memo.why) || '', at: (a.memo && a.memo.at) || '', st: ST_AR[sw ? 'stale' : 'applied'] }); }
    (a.cc || []).forEach(r => { if (!r) return; const s0 = r.st === 'pending' ? (pend.get(eid + '|' + r.rid) || 'expired') : r.st;
      const parts = (r.lines || []).map(t => ({ lb: 'سطر ' + (t.i + 1), v: jaCcName(org, t.from) + ' ← ' + jaCcName(org, t.to), f: jaCcName(org, t.from), t: jaCcName(org, t.to) }));
      out.push({ ...base, kind: 'مركز التكلفة', parts, detail: pTxt(parts), by: r.by || '', dBy: r.dBy || '',
        why: (r.why || '') + (r.dWhy ? ' / ' + r.dWhy : ''), at: r.at || '', st: ST_AR[sw && r.st === 'approved' ? 'stale' : s0] || s0 }); });
  });
  return out.sort((x, y) => String(y.at).localeCompare(String(x.at)));
}
export function JaReport({ org, ops, say, onClose }) {
  const A = useMemo(() => buildAccounting(org, ops), [org, ops]);
  const [m, setM] = useState('');
  const rows = jaReportRows(org, ops, A).filter(r => !m || String(r.date || '').slice(0, 7) === m);
  const cols = [['no', 'القيد'], ['date', 'تاريخه'], ['kind', 'نوع التغيير'], ['detail', 'التغيير'], ['by', 'الطالب'], ['dBy', 'المعتمد'], ['why', 'السبب'], ['st', 'الحالة'], ['n', 'عدد التعديلات']];
  const sub = (m ? 'شهر ' + m : 'كل الأشهر') + ' · ' + rows.length + ' تغييرًا';
  const prn = () => printA4(org, 'تغييرات البيان ومراكز التكلفة', sub,
    `<table><thead><tr>${cols.map(([, l]) => `<th>${_xe(l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(([k]) => `<td${k === 'n' || k === 'date' ? ' class="n"' : ''}>${_xe(r[k] == null ? '' : r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="box">${_xe('الحالة الحالية لكل قيد عُدّل بعد الترحيل — التاريخ الكامل لكل تعديل في سجل التدقيق. طلب المركز لا يدخل التقارير قبل اعتماده.')}</div>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  const dl = (name, blob) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(u), 1500); };
  const tag = m || today();
  const xl = () => { try { dl('تغييرات_البيان_والمراكز_' + tag + '.xlsx', makeRptXlsx(org, { id: 'jeannot', title: 'تغييرات البيان ومراكز التكلفة', sub, meta: { source: 'مُكتسَب — المحاسبة' },
    columns: cols.map(([key, label]) => ({ key, label, w: key === 'detail' ? 40 : key === 'why' ? 30 : 14 })), rows: rows.map(r => ({ ...r, n: r.n })) })); } catch { say('تعذّر توليد Excel', 'no'); } };
  const csv = () => dl('تغييرات_البيان_والمراكز_' + tag + '.csv', new Blob(['﻿' + [cols.map(([, l]) => l), ...rows.map(r => cols.map(([k]) => r[k]))].map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  return (
    <Modal title="تغييرات البيان ومراكز التكلفة" icon={ClipboardCheck} onClose={onClose} wide
      foot={<><button className="btn" data-ja-rep-print onClick={prn}><Printer size={14} />طباعة</button><button className="btn" data-ja-rep-xl onClick={xl}><Download size={14} />Excel</button>
        <button className="btn" data-ja-rep-csv onClick={csv}><Download size={14} />CSV</button><button className="btn gh" onClick={onClose}>إغلاق</button></>}>
      <div data-ja-report>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <input type="month" className="inp" style={{ width: 160 }} aria-label="شهر القيد" value={m} onChange={x => setM(x.target.value)} />
          {m && <button className="btn sm gh" onClick={() => setM('')}>كل الأشهر</button>}
          <span className="badge b-dim num">{rows.length}</span>
        </div>
        <div className="hint" style={{ marginBottom: 8 }}>الحالة الحالية لكل قيد عُدّل بعد الترحيل — التاريخ الكامل لكل تعديل في سجل التدقيق. طلب المركز لا يدخل التقارير قبل اعتماده.</div>
        {!rows.length ? <div className="empty" data-ja-rep-empty>لا تغييرات بعد الترحيل في هذه الفترة.</div>
          : <div className="tw"><table className="tb ja-rep-tb" style={{ fontSize: 12 }}>
            <thead><tr>{cols.map(([k, l], ci) => <th key={k} className={ci ? undefined : 'tb-stk'} style={k === 'n' ? { textAlign: 'end' } : undefined}>{l}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} data-ja-rep-row>
              <td className="tb-stk" style={{ whiteSpace: 'nowrap' }} data-ja-rep-no><span className="num">{r.no || '—'}</span></td><td style={{ whiteSpace: 'nowrap' }} data-ja-rep-date><Dt v={r.date} /></td>
              <td><span className={'badge ' + (r.kind === 'البيان' ? 'b-sky' : 'b-brass')}>{r.kind}</span></td>
              <td style={{ minWidth: 180 }} data-ja-rep-detail>{r.parts.map((p, k) => <div key={k}><span>{p.lb}</span>{': '}{p.u ? <bdi data-noi18n>{p.v}</bdi> : <><bdi>{p.f}</bdi>{' ← '}<bdi>{p.t}</bdi></>}</div>)}</td>
              <td><bdi>{r.by || '—'}</bdi></td><td><bdi>{r.dBy || '—'}</bdi></td><td style={{ minWidth: 140 }} data-noi18n><bdi>{r.why || '—'}</bdi></td>
              <td><span className={'badge ' + (/معتمد|نافذ/.test(r.st) ? 'b-mint' : /مرفوض|يتيم/.test(r.st) ? 'b-rose' : /بانتظار/.test(r.st) ? 'b-amber' : 'b-dim')} data-ja-rep-st>{r.st}</span></td>
              <td style={{ textAlign: 'end' }}><span className="num">{r.n}</span></td></tr>)}</tbody></table></div>}
      </div>
    </Modal>);
}
