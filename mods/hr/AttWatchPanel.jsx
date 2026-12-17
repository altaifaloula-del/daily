/* v56.337 — R1 المرحلة 1 (الخيار «ج»، قرارات المالك 2026-12-16): «مؤشرات الحضور» في مسير الرواتب — كشف فقط، تنبيه لا يمنع الاعتماد (س9).
   • يظهر فقط والمفتاح org.attWatch.on مفعّل، ولأدوار المركز ومسؤول النظام وحدهم (من يقرأ ops_rec لكل الفروع — orRead في firestore.rules: adm أو scope «all»).
   • مفعّل والنسخ الموازي org.opsRecords.hr مطفأ ⇒ ملاحظة قصيرة فقط بلا قراءة.
   • القراءة عند الضغط على «فحص مؤشرات الحضور» وحدها: opshLoad التزايدي + آخر 300 سطر تدقيق (إخفاقات النسخ بوقت الخادم — M3)
     + سطور opsRecords.hr (إثبات «نسخ القائم» وفترات الإيقاف — M1/A3) + سطور «حذف حدث حضور» للمحذوف بمسار معتمد (السبب — A1، حتى 60 معرّفًا). لا قراءة عند فتح الشاشة.
   • الجولة الثانية: ثلاث فئات — شبهة، «غير مؤكد — يحتاج مراجعة» (لا يُعد نظيفًا أبدًا — M2)، و«حُذف بمسار معتمد» للعلم.
     «المؤشر» ثاني عمود بعد الموظف (390px بلا تمرير — D1)، وخطأ القراءة سطر ثابت داخل البطاقة (D5). لا كتابة إطلاقًا. */
import React, { useState } from 'react';
import { ShieldAlert, Download, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ROLES, opshOn, opshLoad, auditFetch, auditFetchFor, attMin, makeXlsx, attWatchOn, attWatchSkew, attWatchScan, attWatchVerdict, attWatchFailIds, attWatchHrHist, attWatchReasons,
  ATT_WATCH_IND, ATT_WATCH_SUS, ATT_WATCH_UNC, ATT_WATCH_AR } from '../../App.jsx';
import { isEn } from '../../i18n.js';   // عنوان «المؤشر» هنا ليس «KPI» (ترجمته العامة) — نص إنجليزي خاص بهذا الجدول

const AW_TAP = { minHeight: 44 };
const AW_LIMIT = 'هذه مؤشرات للمراجعة وليست دليلًا. تكشف حذف تسجيلات الحضور أو تعديلها خارج المسار المعتمد، والتسجيل بتاريخ سابق متى حُدّدت عتبة فرق الوقت. لا تكشف تسجيلًا تم في وقته لكن بغير صاحبه. الحذف من مدير الفرع أو المركز بسبب مسجّل يظهر للعلم فقط. التسجيل غير المنسوخ أو فرق الوقت قد يكون سببه انقطاع الإنترنت ثم الإرسال المتأخر؛ ويظهر «غير مؤكد» متى ثبت تعذّر النسخ أو كان الحدث قبل التفعيل أو أثناء إيقافه، وفي غير ذلك يبقى ضمن المؤشرات التي تستحق المراجعة وليس دليلًا بذاته.';
const AW_TYPE = { in: 'حضور', out: 'انصراف' }, AW_TYPE_EN = { in: 'Check-in', out: 'Check-out' };   // «حضور» عامًّا = Attendance — هنا نوع الحدث
const AW_VOID_MAX = 60;   // سقف معرّفات سبب الحذف (دفعتا «in» بثلاثين — قراءتان على الأكثر)
const p3T = (k) => (typeof window !== 'undefined' && window.__p3Test && window.__p3Test[k]) || null;   // خطّاف الاختبار خارج Firestore (نمط صيانة النظام)
const hhmm = (at) => { const m = attMin(at); return isNaN(m) ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const tone = (k) => ATT_WATCH_SUS.includes(k) ? 'b-amber' : ATT_WATCH_UNC.includes(k) ? 'b-brass' : 'b-sky';
const auditRows = (A) => (A && Array.isArray(A.rows) ? A.rows : Array.isArray(A) ? A : null);

export function AttWatchPanel({ org, ops, me, month, branchIds, say }) {
  const [rep, setRep] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (!attWatchOn(org)) return null;
  const R = ROLES[me && me.role] || {};
  if (!(R.scope === 'all' || R.admin)) return null;   // = orRead: من لا يقرأ ops_rec لكل الفروع لا يرى اللوحة
  if (!opshOn(org)) return (<div className="note warn" data-attw-needmirror style={{ fontSize: 12.5, lineHeight: 1.9 }}>
    <b>مؤشرات الحضور</b> — فعّل أولًا «سجلات الموارد البشرية المحمية» من صيانة النظام، فالمؤشرات تقارن ملف الفرع بالنسخة المحمية.</div>);
  const skew = attWatchSkew(org.attWatch && org.attWatch.skewMin);
  const emp = (id, nm) => (((org.employees || []).find(e => e.id === id) || {}).name) || nm || id;
  const brn = (id) => (((org.branches || []).find(b => b.id === id) || {}).name) || id;
  const fail = (m) => { setErr(m); say && say(m, 'no'); };
  const run = async () => {
    setBusy(true); setErr('');
    try {
      let L = await opshLoad(); if (L === null) { const t = p3T('opsh'); L = t ? { list: t, reads: t.length } : null; }
      if (!L) return fail('السجلات المحمية تعمل على قاعدة Firestore فقط');
      if (L.err) return fail('تعذّرت قراءة السجلات المحمية (' + L.err + ')');
      let A = await auditFetch(300).catch(() => null), auditNote = '';
      if (A === null) A = p3T('opshAudit');
      if (A && A.denied) { A = null; auditNote = 'denied'; }
      let H = await auditFetchFor(['opsRecords.hr']).catch(() => null);
      if (!H || H.local) H = p3T('opshAuditHr');
      if (H && H.denied) { H = null; auditNote = 'denied'; }
      const base = Array.isArray(A) ? A : [];
      const fails = attWatchFailIds(base), hrHist = attWatchHrHist([...base, ...(auditRows(H) || [])]);
      const since = (org.opsRecords && org.opsRecords.hr && org.opsRecords.hr.since) || '';
      const opt = { month, skewMin: skew, mirrorFailIds: fails, since, branchIds, hrHist };
      let r = attWatchScan((ops && ops.attendanceEvents) || [], L.list || [], opt);
      const vIds = [...new Set(r.rows.filter(x => x.ind === 'voided').map(x => x.id).filter(Boolean))].slice(0, AW_VOID_MAX);
      if (vIds.length && auditNote !== 'denied') {
        let D = await auditFetchFor(vIds).catch(() => null);
        if (!D || D.local) D = p3T('opshAuditDel');
        const rows = auditRows(D);
        if (rows) r = attWatchScan((ops && ops.attendanceEvents) || [], L.list || [], { ...opt, voidReasons: attWatchReasons([...base, ...rows]) });
      }
      setRep({ ...r, month, reads: L.reads, auditNote, at: Date.now() });
    } finally { setBusy(false); }
  };
  const cur = rep && rep.month === month ? rep : null;
  const verdict = cur ? attWatchVerdict(cur) : 'clean';
  const xl = () => { if (!cur) return; try {
    const rr = [['الموظف', 'المؤشر', 'الفرع', 'اليوم', 'الوقت', 'النوع', 'يوم السجل المحمي', 'وقت السجل المحمي', 'فرق الوقت (دقيقة)', 'وقت الخادم', 'ألغاه', 'وقت الإلغاء', 'سبب الحذف', 'المعرّف']];
    cur.rows.forEach(x => rr.push([emp(x.employeeId, x.employeeName), ATT_WATCH_AR[x.ind], brn(x.branchId), x.day, hhmm(x.at), AW_TYPE[x.type] || x.type,
      x.recDay || '', x.recAt ? hhmm(x.recAt) : '', x.diffMin != null ? x.diffMin : '', x.srvAt || '', x.voidBy || '', x.voidAt || '',
      x.ind === 'voided' ? (x.reason || 'السبب في سجل التدقيق') : '', x.id]));
    rr.push([]); rr.push(['مؤشرات تستحق المراجعة', cur.suspicious]); rr.push(['غير مؤكد يحتاج مراجعة', cur.uncertain]); rr.push(['حُذف بمسار معتمد', cur.info]);
    rr.push(['أحداث الشهر', cur.total]); if (cur.reads != null) rr.push(['قراءات Firestore التقريبية', cur.reads]);
    rr.push([]); rr.push([AW_LIMIT]); rr.push(['تنبيه فقط — لا يمنع ترحيل الاستحقاق ولا الصرف']);
    const blob = makeXlsx([{ name: 'مؤشرات ' + month, rows: rr }]); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = 'مؤشرات_الحضور_' + month + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500);
  } catch { say && say('تعذّر توليد Excel', 'no'); } };
  const shown = cur ? ATT_WATCH_IND.filter(k => (k === 'skew' ? cur.skewOn : k === 'skewPre' || k === 'offGap' ? cur.counts[k] > 0 : true)) : [];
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
      {err && <div role="alert" className="note" style={{ marginTop: 8, fontSize: 12.5, borderColor: 'var(--rose)', color: 'var(--rose)', lineHeight: 1.8 }} data-attw-err>
        <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />لم يكتمل الفحص: <bdi>{err}</bdi></div>}
      {cur && <div style={{ marginTop: 10 }} data-attw-rep>
        <div className={'note ' + (verdict === 'clean' ? 'ok' : 'warn')} data-attw-sum data-attw-verdict={verdict} style={{ lineHeight: 1.9 }}>
          {verdict === 'clean' ? <CheckCircle2 size={15} color="var(--mint)" style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} data-attw-icon="ok" />
            : <AlertTriangle size={15} color="var(--amber)" style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} data-attw-icon="warn" />}
          {cur.suspicious > 0 && <span data-attw-sus>مؤشرات تستحق المراجعة: <bdi className="num">{cur.suspicious}</bdi></span>}
          {cur.suspicious > 0 && cur.uncertain > 0 && <span> · </span>}
          {cur.uncertain > 0 && <span data-attw-unc><bdi className="num">{cur.uncertain}</bdi> غير مؤكد يحتاج مراجعة</span>}
          {verdict === 'clean' && <span>لا مؤشرات شبهة في هذا الشهر</span>}
          <span style={{ color: 'var(--dim)' }}> · أحداث الشهر: <bdi className="num">{cur.total}</bdi></span>
          {cur.info > 0 && <span style={{ color: 'var(--dim)' }} data-attw-info> · حُذف بمسار معتمد (للعلم): <bdi className="num">{cur.info}</bdi></span>}
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }} data-attw-counts>
          {shown.map(k => <span key={k} className={'badge ' + (cur.counts[k] || k === 'voided' ? tone(k) : 'b-dim')} style={{ whiteSpace: 'normal' }} data-attw-count={k}>
            {ATT_WATCH_AR[k]}: <bdi className="num">{cur.counts[k]}</bdi></span>)}
        </div>
        {cur.auditNote === 'denied' && <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 6 }} data-attw-denied>تعذّرت قراءة سجل التدقيق لهذا الدور — لا تُقبل إخفاقات النسخ ولا يُثبت «نسخ القائم»، فتظهر «غير منسوخ» أو «غير مؤكد»، ولا يظهر سبب الحذف المعتمد.</div>}
        {cur.rows.length > 0 && <div className="tw" style={{ marginTop: 8 }}><table className="tb" data-attw-table>
          <thead><tr><th>الموظف</th><th data-noi18n>{isEn() ? 'Indicator' : 'المؤشر'}</th><th>اليوم والوقت</th><th>الفرع</th><th>النوع</th></tr></thead>
          <tbody>{cur.rows.map((x, i) => <tr key={x.ind + x.key + i} data-attw-row={x.ind}>
            <td><bdi>{emp(x.employeeId, x.employeeName)}</bdi></td>
            <td style={{ minWidth: 120 }}><span className={'badge ' + tone(x.ind)} style={{ whiteSpace: 'normal', lineHeight: 1.5 }}>{ATT_WATCH_AR[x.ind]}</span>
              {x.diffMin != null && <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }} data-attw-diff><bdi className="num" dir="ltr">{x.diffMin}</bdi> دقيقة</div>}
              {x.ind === 'voided' && <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2, lineHeight: 1.6 }} data-attw-void>
                {x.reason ? <>السبب: <bdi>{x.reason}</bdi></> : 'السبب في سجل التدقيق'}{x.voidBy && <> · <bdi>{x.voidBy}</bdi></>}</div>}</td>
            <td><bdi className="num" dir="ltr" style={{ whiteSpace: 'nowrap' }}>{x.day}</bdi> <bdi className="num" dir="ltr">{hhmm(x.at)}</bdi>
              {x.ind === 'modified' && <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }} data-attw-recday>السجل المحمي: <bdi className="num" dir="ltr" style={{ whiteSpace: 'nowrap' }}>{x.recDay || '—'}</bdi> <bdi className="num" dir="ltr">{x.recDay ? hhmm(x.recAt) : ''}</bdi></div>}</td>
            <td><bdi>{brn(x.branchId)}</bdi></td><td data-noi18n>{isEn() ? (AW_TYPE_EN[x.type] || x.type) : (AW_TYPE[x.type] || x.type)}</td>
          </tr>)}</tbody></table></div>}
      </div>}
    </div>);
}
