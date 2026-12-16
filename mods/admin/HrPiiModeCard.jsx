/* v56.303 (H4، قرار المالك 2026-12-15: «موافق على التوصيات») — تشغيل حجب بيانات الموظفين على مراحل:
   مطفأ ⇒ نسخ مزدوج (دورة رواتب كاملة) ⇒ فصل، بفحص جاهزية إلزامي قبل الفصل. لمسؤول النظام بالتحقق بخطوتين وحده.
   كل خطوة على الإنتاج بموافقة المالك (دليل التشغيل PROJECT_AUDIT/ERP_V48/HR_PII_H4_RUNBOOK.md). */
import React, { useState, useEffect, useCallback } from 'react';
import { authApi, cloud } from '../../storage';
import { ShieldCheck, Check, X, RefreshCw } from 'lucide-react';
import { ROLES, hrSignApi, loadRelease, hrsSlipAmounts, hrModeWrite } from '../../App.jsx';
import { hrsStripLegacy, SLIP_TYPES, RECON_AR } from '../../hr-sign.js';
import { HRP_ELS, hrpMode, hrpLoadParts, hrpSplitChecks, hrpFullMonth, hrpCanAll } from '../../hr-pii.js';

const MODE_AR = { off: 'مطفأ', dual: 'نسخ مزدوج', split: 'فصل' };
const today = () => new Date().toISOString().slice(0, 10);

export function HrPiiModeCard({ org, ops, me, commit, commitOrg, say, deps }) {
  const D = { loadRelease, hrsSlipAmounts, hrModeWrite, tryGet: (k) => cloud.tryGet(k), ...(deps || {}) };   // deps: للاختبار فقط
  const isAdmin = !!(ROLES[me.role] || {}).admin;
  const mode = hrpMode(org);
  const [st, setSt] = useState(null); const [busy, setBusy] = useState(false); const [word, setWord] = useState('');
  const check = useCallback(async () => {
    const [mfa, rel, srv, L] = await Promise.all([authApi.mfaInfo(), D.loadRelease(), hrSignApi('ready', {}), mode === 'off' ? Promise.resolve(null) : hrpLoadParts(D.tryGet, HRP_ELS)]);
    setSt({ mfa: !!(mfa && mfa.enrolled && mfa.used), rel, srv, L });
  }, [mode]);
  useEffect(() => { if (isAdmin) check(); }, [isAdmin, check]);
  if (!isAdmin) return null;
  const srvOk = !!(st && st.srv && st.srv.ok && st.srv.key && st.srv.store);
  const checks = st && mode !== 'off' ? hrpSplitChecks({ org, parts: st.L && st.L.parts, els: st.L && st.L.els, release: st.rel, ledgerEntries: (ops || {}).ledgerEntries, srvReady: srvOk, migrated: !!(st.srv && st.srv.migrated) }) : [];
  const allOk = checks.length > 0 && checks.every(c => c.ok);
  const need = (cond, msg) => { if (!cond) { say(msg, 'no'); return false; } return true; };
  const setMode = async (patch, title, done) => {
    setBusy(true); const from = mode;
    // v56.308 (المرحلة الثانية): المرجع مستند الوضع — تفرض القواعد الخطوتين والانتقال خطوة واحدة والإصدار الإلزامي للفصل
    const to = patch.on === false ? 'off' : patch.mode;
    const w = await D.hrModeWrite(from, to);
    if (!w.ok) { setBusy(false); return say(w.stale ? 'تغيّر وضع الحجب من جهاز آخر — أعد الفحص قبل أي تغيير' : (w.why || 'تعذّر الحفظ'), 'no'); }
    // مدقق الأمن H4-1: الانتقال من الوضع الذي يراه المسؤول وحده — إن غيّره جهاز آخر فلا تغيير
    const ok = await commitOrg(d => ({ ...d, hrPii: { ...(d.hrPii || {}), ...patch, modeAt: new Date().toISOString(), modeBy: me.name } }),   // نسخة المنشأة: مرآة وسجل تدقيق
      { actionType: 'update', targetType: 'system_settings', targetId: 'hr-pii-mode', need: 'edit', title, details: 'حجب بيانات الموظفين: ' + MODE_AR[mode] + ' ⇒ ' + MODE_AR[patch.on === false ? 'off' : patch.mode] });
    // مدقق الأمن (المرحلة الثانية 2): المرجع تغيّر فعلًا؛ فشل المرآة لا يُخفى — يبقى الوضع الفعلي «فصلًا» على كل الأجهزة حتى حفظ كامل ناجح
    setBusy(false); if (ok === false) return say('⚠ تغيّر وضع الحجب في مستنده، لكن تعذّر تحديث نسخة المنشأة — تظهر الحالة «غير متسقة»: اضغط «مزامنة نسخة المنشأة» بعد تحميل كل العناصر', 'no');
    say(done); setWord('');   // يُعاد الفحص تلقائيًا بتغيّر الوضع (لا مؤقت بإغلاق قديم)
  };
  const toDual = () => {
    if (!need(st && st.mfa, 'تغيير وضع الحجب يتطلب دخولك بالتحقق بخطوتين')) return;
    if (!need(srvOk, 'خادم التوقيع غير مضبوط بعد (مفتاح الخادم أو حساب الخدمة) — راجع دليل التشغيل')) return;
    if (!window.confirm('تشغيل النسخ المزدوج: تُكتب نسخة من بيانات الموظفين الحساسة في مستنداتها المحمية، وتُنسخ القسائم والإشعارات الجديدة إلى السجل المحمي، ويعمل التوقيع في الكشك عبر الخادم. مستند المنشأة يبقى كاملًا. متابعة؟')) return;
    setMode({ on: true, mode: 'dual', slipSrv: true, dualAt: today() }, 'تشغيل النسخ المزدوج لبيانات الموظفين', 'شُغّل النسخ المزدوج ✓ — اضغط «كتابة النسخ المحمية الآن» ثم «إعادة الفحص»');
  };
  const writeNow = async () => {
    if (!need(hrpCanAll(org, HRP_ELS), 'حمّل كل العناصر أولًا (أعد فتح الصفحة)')) return;
    setBusy(true); const ok = await commitOrg(d => ({ ...d, hrPii: { ...(d.hrPii || {}), syncAt: new Date().toISOString() } }), { actionType: 'update', targetType: 'system_settings', targetId: 'hr-pii-sync', need: 'edit', title: 'كتابة النسخ المحمية لبيانات الموظفين' });
    setBusy(false); say(ok === false ? 'تعذّر الحفظ' : 'كُتبت النسخ المحمية ✓', ok === false ? 'no' : undefined); check();
  };
  const toSplit = () => {
    if (!need(st && st.mfa, 'تغيير وضع الحجب يتطلب دخولك بالتحقق بخطوتين')) return;
    if (!need(allOk, 'لا تحويل قبل اكتمال كل بنود الجاهزية')) return;
    if (!need(['فصل', 'split'].includes(word.trim().toLowerCase()), 'اكتب «فصل» للتأكيد')) return;
    setMode({ on: true, mode: 'split', slipSrv: true, splitAt: today() }, 'التحويل إلى وضع الفصل لبيانات الموظفين', 'حُوِّل إلى وضع الفصل ✓');
  };
  const back = () => {
    if (!need(st && st.mfa, 'تغيير وضع الحجب يتطلب دخولك بالتحقق بخطوتين')) return;
    if (mode === 'split' && !need(hrpCanAll(org, HRP_ELS), 'الرجوع يتطلب تحميل كل العناصر على هذا الجهاز — كي يُعاد مستند المنشأة كاملًا')) return;
    // مدقق الأمن H4-4: بعد الفصل أو التنظيف لا إيقاف — نسخ الفروع بلا مبالغ والتوقيع القديم يحتاجها (لا استرجاع آلي)
    const O = ops || {}; const stripped = (O.hrSignDocs || []).some(x => x && x.amtHidden && x.status === 'pending') || (O.rewardRequests || []).some(x => x && x.finalHidden) || (O.hrCorrective || []).some(x => x && x.fineHidden);
    if (mode === 'dual' && !need(!stripped, 'لا إيقاف: توجد نسخ فروع مجرّدة من المبالغ (بعد الفصل أو التنظيف) — التوقيع بالمسار القديم يحتاجها. ابقَ على النسخ المزدوج')) return;
    if (!window.confirm(mode === 'split' ? 'الرجوع إلى النسخ المزدوج: يُعاد مستند المنشأة كاملًا بالبيانات الحساسة، ويبقى التوقيع عبر الخادم، وتبقى نسخ الفروع المجرّدة كما هي. متابعة؟' : 'إيقاف الحجب: يعود مستند المنشأة والتوقيع في الكشك إلى المسار القديم. متابعة؟')) return;
    setMode(mode === 'split' ? { on: true, mode: 'dual', slipSrv: true } : { on: false, slipSrv: false }, mode === 'split' ? 'رجوع إلى النسخ المزدوج' : 'إيقاف حجب بيانات الموظفين', 'تم ✓');
  };
  // مدقق الأمن (إعادة المراجعة 1ب): مرآة «فصل» والمرجع غيره ⇒ مزامنة صريحة: تُكتب المنشأة بوضع المرجع (كاملة؛ ويُدمج الجسم المختصر بالعناصر)
  const incon = org.hrPii && org.hrPii.incon;
  const syncMirror = async () => {
    if (!need(st && st.mfa, 'المزامنة تتطلب دخولك بالتحقق بخطوتين')) return;
    if (!need(hrpCanAll(org, HRP_ELS), 'المزامنة تتطلب تحميل كل العناصر على هذا الجهاز — أعد فتح الصفحة')) return;
    if (!window.confirm('مزامنة نسخة المنشأة مع مستند الوضع («' + MODE_AR[incon] + '»): يُعاد حفظ المنشأة بوضع المستند. متابعة؟')) return;
    setBusy(true);
    const ok = await commitOrg(d => { const { incon: _x, ...h } = d.hrPii || {}; return { ...d, hrPii: { ...h, on: incon !== 'off', mode: incon === 'off' ? h.mode : incon, slipSrv: incon !== 'off', syncAt: new Date().toISOString() } }; },
      { actionType: 'update', targetType: 'system_settings', targetId: 'hr-pii-mode-sync', need: 'edit', title: 'مزامنة نسخة المنشأة مع وضع الحجب', details: 'المستند: ' + MODE_AR[incon], hrSync: true });
    setBusy(false); say(ok === false ? 'تعذّرت المزامنة' : 'زُومنت نسخة المنشأة ✓', ok === false ? 'no' : undefined); check();
  };
  // تنظيف نسخ الفروع القديمة (ما صدر قبل الفصل): يُجرَّد ما له نسخة محمية بالمبلغ نفسه فقط، وما عداه يُعدّ ويبقى
  const cleanup = async () => {
    if (!need(st && st.mfa, 'التنظيف يتطلب دخولك بالتحقق بخطوتين')) return;
    const cand = ((ops || {}).hrSignDocs || []).filter(d => d && SLIP_TYPES.includes(d.docType) && !d.amtHidden && !(d.docType === 'corrective' && !(Number(d.amount) > 0)));
    setBusy(true); const amt = await D.hrsSlipAmounts(cand.map(d => d.id)); setBusy(false);
    if (!amt) return say('تعذّرت قراءة السجل المحمي — ادخل بالتحقق بخطوتين ثم أعد المحاولة', 'no');
    const pv = hrsStripLegacy(ops, amt);
    if (!pv.n.docs && !pv.n.rw && !pv.n.cr) return say('لا شيء للتنظيف' + (pv.n.missing ? ' — ' + pv.n.missing + ' مستند بلا نسخة محمية مطابقة: شغّل أداة النقل أو «مزامنة النسخ المحمية»' : ''), pv.n.missing ? 'no' : undefined);
    if (!window.confirm('تنظيف نسخ الفروع القديمة: ' + pv.n.docs + ' قسيمة/إشعار تُجرَّد من المبلغ، و' + pv.n.rw + ' طلب مكافأة/جزاء يُحجب نهائيه، و' + pv.n.cr + ' غرامة تُحجب' + (pv.n.missing ? '، ويبقى ' + pv.n.missing + ' بلا نسخة محمية مطابقة دون تغيير' : '') + '. المبالغ محفوظة في السجل المحمي والسلف المركزية. متابعة؟')) return;
    setBusy(true);
    const ok = await commit(d => { const r = hrsStripLegacy(d, amt); return { ...d, hrSignDocs: r.hrSignDocs, rewardRequests: r.rewardRequests, hrCorrective: r.hrCorrective }; },
      { actionType: 'update', targetType: 'system_settings', targetId: 'hr-pii-cleanup', title: 'تنظيف نسخ الفروع القديمة من المبالغ', details: pv.n.docs + ' مستند · ' + pv.n.rw + ' طلب · ' + pv.n.cr + ' غرامة · بلا نسخة محمية ' + pv.n.missing });
    setBusy(false); say(ok === false ? 'تعذّر الحفظ' : 'نُظّفت نسخ الفروع ✓' + (pv.n.missing ? ' — بقي ' + pv.n.missing + ' بلا نسخة محمية مطابقة' : ''), ok === false || pv.n.missing ? 'no' : undefined);
  };
  // v56.325: تقرير آخر تشغيل تجريبي لأداة النقل (يُكتب من GitHub Actions في السجل المحمي) — أعداد وفروق بالمعرّفات والسبب، بلا مبالغ ولا أسماء
  const dry = st && st.srv && st.srv.dry;
  const DOC_AR = { payslip: 'قسيمة راتب', reward: 'إشعار مكافأة', penalty: 'إشعار جزاء', corrective: 'محضر تأديبي' };
  const brName = (id) => ((org.branches || []).find(b => b.id === id) || {}).name || (id ? id : 'بلا فرع');
  const Dry = () => !dry ? <div className="note" style={{ marginTop: 8 }} data-hrp-dry-none>لم يُشغَّل التشغيل التجريبي لأداة النقل بعد.</div> : (
    <div style={{ marginTop: 10 }} data-hrp-dry>
      <b style={{ fontSize: 12.5 }}>آخر تشغيل تجريبي لأداة النقل</b> <span style={{ fontSize: 12, color: 'var(--muted)' }}>{new Date(dry.at).toLocaleString('ar-SA-u-ca-gregory-nu-latn')}</span>
      <div style={{ fontSize: 12.5, margin: '4px 0' }}>مستندات مالية: <b>{dry.total}</b> · موجود في السجل المحمي: <b>{dry.existing}</b> · جاهز للنقل: <b style={{ color: 'var(--mint)' }}>{dry.toMove}</b> · فروق لا تُنقل: <b style={{ color: dry.mismatches.length ? 'var(--rose)' : 'inherit' }}>{dry.mismatches.length + (dry.more || 0)}</b></div>
      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{Object.entries(dry.summary || {}).map(([w, n]) => (RECON_AR[w] || w) + ': ' + n).join(' · ')}</div>
      {dry.mismatches.length > 0 && <details style={{ marginTop: 6 }}><summary style={{ cursor: 'pointer', fontSize: 12.5 }}>الفروق للمراجعة ({dry.mismatches.length})</summary>
        <div style={{ overflowX: 'auto', maxHeight: 320 }}><table className="tbl" style={{ fontSize: 12, width: '100%' }}>
          <thead><tr><th>المستند</th><th>النوع</th><th>الفرع</th><th>السبب</th></tr></thead>
          <tbody>{dry.mismatches.map(m => <tr key={m.id}><td className="num">{m.id}</td><td>{DOC_AR[m.docType] || m.docType}</td><td>{brName(m.branchId)}</td><td>{RECON_AR[m.why] || m.why}</td></tr>)}</tbody>
        </table></div></details>}
    </div>);
  const Row = ({ c }) => <div className="row" data-hrp-check={c.k} style={{ gap: 6, alignItems: 'flex-start', fontSize: 12.5, padding: '3px 0' }}>
    {c.ok ? <Check size={14} color="var(--mint)" /> : <X size={14} color="var(--rose)" />}<span>{c.ar}{!c.ok && c.why ? <span style={{ color: 'var(--muted)' }}> — {c.why}</span> : null}</span></div>;
  return (
    <div className="card" data-hrp-mode style={{ marginTop: 12 }}>
      <div className="card-t" style={{ marginBottom: 8 }}><ShieldCheck size={15} color="var(--brass)" />تشغيل حجب بيانات الموظفين
        <span className={'badge ' + (mode === 'split' ? 'b-mint' : mode === 'dual' ? 'b-amber' : 'b-dim')} style={{ marginInlineStart: 8 }} data-hrp-mode-now>{MODE_AR[mode]}</span></div>
      <div className="note" style={{ marginBottom: 8 }}>على مراحل: النسخ المزدوج دورة رواتب كاملة، ثم الفصل بعد اكتمال فحص الجاهزية. كل خطوة على بيانات المنشأة الفعلية بموافقة المالك ووفق دليل التشغيل.</div>
      {!st ? <div className="note">جارٍ الفحص…</div> : <>
        {!st.mfa && <div className="note" style={{ color: 'var(--rose)', marginBottom: 6 }}>يلزم دخولك بالتحقق بخطوتين.</div>}
        <div style={{ fontSize: 12.5, marginBottom: 6 }}>خادم التوقيع: {srvOk ? <b style={{ color: 'var(--mint)' }}>مضبوط</b> : <b style={{ color: 'var(--rose)' }}>غير مضبوط</b>}{mode !== 'off' && org.hrPii && org.hrPii.dualAt ? ' · بدء النسخ المزدوج ' + org.hrPii.dualAt + ' · أول شهر كامل ' + hrpFullMonth(org.hrPii.dualAt) : ''}</div>
        {incon && <div className="note" data-hrp-incon style={{ color: 'var(--rose)', margin: '6px 0' }}>حالة غير متسقة: نسخة المنشأة «فصل» ومستند الوضع «{MODE_AR[incon]}» — الحفظ والرواتب موقوفان حتى المزامنة.
          <div style={{ marginTop: 6 }}><button className="btn pri" disabled={busy} onClick={syncMirror} data-hrp-sync>مزامنة نسخة المنشأة</button></div></div>}
        {mode === 'dual' && <div style={{ margin: '6px 0' }}><b style={{ fontSize: 12.5 }}>جاهزية التحويل إلى الفصل</b>{checks.map(c => <Row key={c.k} c={c} />)}</div>}
        <Dry />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {mode === 'off' && <button className="btn pri" disabled={busy} onClick={toDual} data-hrp-dual>تشغيل النسخ المزدوج</button>}
          {mode === 'dual' && <button className="btn gh" disabled={busy} onClick={writeNow} data-hrp-write>كتابة النسخ المحمية الآن</button>}
          {mode === 'dual' && <><input className="inp" style={{ width: 110 }} placeholder="اكتب «فصل»" aria-label="تأكيد الفصل" value={word} onChange={e => setWord(e.target.value)} />
            <button className="btn pri" disabled={busy || !allOk} onClick={toSplit} data-hrp-split>التحويل إلى الفصل</button></>}
          {mode === 'split' && !incon && <button className="btn gh" disabled={busy} onClick={cleanup} data-hrp-clean>تنظيف نسخ الفروع القديمة</button>}
          {mode !== 'off' && !incon && <button className="btn gh" disabled={busy} onClick={back} data-hrp-back>{mode === 'split' ? 'رجوع إلى النسخ المزدوج' : 'إيقاف الحجب'}</button>}
          <button className="btn gh" disabled={busy} onClick={check}><RefreshCw size={13} />إعادة الفحص</button>
        </div></>}
    </div>);
}
