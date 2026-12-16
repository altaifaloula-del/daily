/* v56.324 — R1 المرحلة 1 (الخيار «ج»، قرارات المالك 2026-12-16): «مؤشرات الحضور» في مسير الرواتب — كشف فقط، تنبيه لا يمنع الاعتماد (س9).
   • يظهر فقط والمفتاح org.attWatch.on مفعّل، ولأدوار المركز ومسؤول النظام وحدهم (من يقرأ ops_rec لكل الفروع — orRead في firestore.rules: adm أو scope «all»).
   • مفعّل والنسخ الموازي org.opsRecords.hr مطفأ ⇒ ملاحظة قصيرة فقط بلا قراءة.
   • القراءة عند الضغط على «فحص مؤشرات الحضور» وحدها (opshLoad التزايدي + آخر 300 سطر تدقيق لمعرفة إخفاقات النسخ) — لا قراءة عند فتح الشاشة.
   • ش7: الحدود معلنة بنص ثابت، وإخفاق النسخ يُفصل عن الشبهة. لا كتابة إطلاقًا. */
import React, { useState } from 'react';
import { ShieldAlert, Download, RefreshCw } from 'lucide-react';
import { ROLES, opshOn, opshLoad, auditFetch, attMin, makeXlsx, attWatchOn, attWatchSkew, attWatchScan, attWatchFailIds, ATT_WATCH_IND, ATT_WATCH_SUS, ATT_WATCH_AR } from '../../App.jsx';

const AW_TAP = { minHeight: 44 };
const AW_LIMIT = 'هذه مؤشرات وليست إثباتًا. لا تكشف بصمة مزوّرة سُجّلت في وقتها الحقيقي، وتكشف الحذف والتعديل والتأريخ الرجعي فقط. الحدث غير المنسوخ قد يكون بسبب انقطاع الإنترنت.';
const AW_TYPE = { in: 'حضور', out: 'انصراف' };
const p3T = (k) => (typeof window !== 'undefined' && window.__p3Test && window.__p3Test[k]) || null;   // خطّاف الاختبار خارج Firestore (نمط صيانة النظام)
const hhmm = (at) => { const m = attMin(at); return isNaN(m) ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

export function AttWatchPanel({ org, ops, me, month, branchIds, say }) {
  const [rep, setRep] = useState(null); const [busy, setBusy] = useState(false);
  if (!attWatchOn(org)) return null;
  const R = ROLES[me && me.role] || {};
  if (!(R.scope === 'all' || R.admin)) return null;   // = orRead: من لا يقرأ ops_rec لكل الفروع لا يرى اللوحة
  if (!opshOn(org)) return (<div className="note warn" data-attw-needmirror style={{ fontSize: 12.5, lineHeight: 1.9 }}>
    <b>مؤشرات الحضور</b> — فعّل أولًا «سجلات الموارد البشرية المحمية» من صيانة النظام، فالمؤشرات تقارن ملف الفرع بالنسخة المحمية.</div>);
  const skew = attWatchSkew(org.attWatch && org.attWatch.skewMin);
  const emp = (id, nm) => (((org.employees || []).find(e => e.id === id) || {}).name) || nm || id;
  const brn = (id) => (((org.branches || []).find(b => b.id === id) || {}).name) || id;
  const run = async () => {
    setBusy(true);
    try {
      let L = await opshLoad(); if (L === null) { const t = p3T('opsh'); L = t ? { list: t, reads: t.length } : null; }
      if (!L) { say && say('السجلات المحمية تعمل على قاعدة Firestore فقط', 'no'); return; }
      if (L.err) { say && say('تعذّرت قراءة السجلات المحمية (' + L.err + ')', 'no'); return; }
      let A = await auditFetch(300).catch(() => null), auditNote = '';
      if (A === null) A = p3T('opshAudit');
      if (A && A.denied) { A = null; auditNote = 'denied'; }
      const fails = Array.isArray(A) ? attWatchFailIds(A) : [];
      const since = (org.opsRecords && org.opsRecords.hr && org.opsRecords.hr.since) || '';
      const r = attWatchScan((ops && ops.attendanceEvents) || [], L.list || [], { month, skewMin: skew, mirrorFailIds: fails, since, branchIds });
      setRep({ ...r, month, reads: L.reads, auditNote, at: Date.now() });
    } finally { setBusy(false); }
  };
  const cur = rep && rep.month === month ? rep : null;
  const xl = () => { if (!cur) return; try {
    const rr = [['الموظف', 'الفرع', 'اليوم', 'الوقت', 'النوع', 'المؤشر', 'فرق الوقت (دقيقة)', 'وقت الخادم', 'المعرّف']];
    cur.rows.forEach(x => rr.push([emp(x.employeeId, x.employeeName), brn(x.branchId), x.day, hhmm(x.at), AW_TYPE[x.type] || x.type, ATT_WATCH_AR[x.ind], x.diffMin != null ? x.diffMin : '', x.srvAt || '', x.id]));
    rr.push([]); rr.push([AW_LIMIT]);
    const blob = makeXlsx([{ name: 'مؤشرات ' + month, rows: rr }]); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = 'مؤشرات_الحضور_' + month + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500);
  } catch { say && say('تعذّر توليد Excel', 'no'); } };
  return (
    <div className="card" data-attw-card>
      <div className="card-h"><div className="card-t"><ShieldAlert size={15} color="var(--amber)" />مؤشرات الحضور قبل اعتماد الرواتب</div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button className="btn sm shv-44" style={AW_TAP} disabled={busy} onClick={run} data-attw-run><RefreshCw size={13} />{busy ? 'جارٍ الفحص…' : 'فحص مؤشرات الحضور'}</button>
          {cur && cur.rows.length > 0 && <button className="btn sm gh shv-44" style={AW_TAP} onClick={xl} data-attw-xls><Download size={13} />Excel</button>}
        </div></div>
      <div className="note warn" data-attw-limit style={{ fontSize: 12.5, lineHeight: 1.9 }}>{AW_LIMIT}</div>
      <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 6, lineHeight: 1.8 }}>تنبيه فقط — لا يمنع ترحيل الاستحقاق ولا الصرف. تُقرأ السجلات عند الضغط على الزر فقط.</div>
      {skew == null && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }} data-attw-noskew>لم تُحدَّد عتبة فرق الوقت — مؤشر «فرق بين وقت الجهاز ووقت الخادم» لا يُحسب.</div>}
      {cur && <div style={{ marginTop: 10 }} data-attw-rep>
        <div className={'note ' + (cur.suspicious ? 'warn' : 'ok')} data-attw-sum>
          {cur.suspicious ? <span>مؤشرات تستحق المراجعة: <span className="num">{cur.suspicious}</span></span> : <span>لا مؤشرات شبهة في هذا الشهر</span>}
          <span style={{ color: 'var(--dim)' }}> · أحداث الشهر: <span className="num">{cur.total}</span>{cur.reads != null && <> · ≈ <span className="num">{cur.reads}</span> قراءة</>}</span>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }} data-attw-counts>
          {ATT_WATCH_IND.filter(k => k !== 'skew' || cur.skewOn).map(k => <span key={k} className={'badge ' + (ATT_WATCH_SUS.includes(k) ? (cur.counts[k] ? 'b-amber' : 'b-dim') : 'b-sky')} data-attw-count={k}>
            {ATT_WATCH_AR[k]}: <span className="num">{cur.counts[k]}</span></span>)}
        </div>
        {cur.auditNote === 'denied' && <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 6 }}>تعذّرت قراءة سجل التدقيق لهذا الدور — إخفاقات النسخ لا تُفصل، وكل حدث غير منسوخ يظهر «غير منسوخ».</div>}
        {cur.rows.length > 0 && <div className="tw" style={{ marginTop: 8 }}><table className="tb" data-attw-table>
          <thead><tr><th>الموظف</th><th>الفرع</th><th>اليوم</th><th>الوقت</th><th>النوع</th><th>المؤشر</th></tr></thead>
          <tbody>{cur.rows.map((x, i) => <tr key={x.ind + x.key + i} data-attw-row={x.ind}>
            <td><bdi>{emp(x.employeeId, x.employeeName)}</bdi></td><td><bdi>{brn(x.branchId)}</bdi></td>
            <td className="num" dir="ltr">{x.day}</td><td className="num" dir="ltr">{hhmm(x.at)}</td><td>{AW_TYPE[x.type] || x.type}</td>
            <td><span className={'badge ' + (ATT_WATCH_SUS.includes(x.ind) ? 'b-amber' : 'b-sky')}>{ATT_WATCH_AR[x.ind]}</span>
              {x.diffMin != null && <span style={{ fontSize: 11, color: 'var(--dim)', marginInlineStart: 6 }}><span className="num" dir="ltr">{x.diffMin}</span> دقيقة</span>}</td>
          </tr>)}</tbody></table></div>}
      </div>}
    </div>);
}
