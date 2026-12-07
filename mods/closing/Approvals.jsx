/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useEffect, useState } from 'react';
import { ClipboardCheck, ShieldCheck, AlertTriangle, Eye, Check, X, Lock } from 'lucide-react';
import { pdgNeed, pdgAuditBlock, salesDaySource } from '../../App.jsx';   // v56.123 المرحلة ب (POS-03)
import { TR_KEPT_MSG, trReceivedOf, trRejectPlan } from '../../App.jsx';   // v56.78 (إصلاح — قرار المالك): التوريد المستلم يبقى
import { Badge, ClosingView, Kpi, LOCK_MSG, ROLES, arDate, arTime, money, nowISO, periodLocked, uid, signDecision, sigFailMsg, loadRelease, loadSignoffs, sigVerify, SIG_BADGE, closingImgs, closingArchiveOne, closingStripImgs, flOn, flAutoPost, posDaySummary } from '../../App.jsx';

export function Approvals({ org, ops, me, scoped, commit, say }) {
  const [note, setNote] = useState({});
  const [pdAck, setPdAck] = useState({});   // v56.123 (POS-03): اعتماد المدقق الصريح لتفسير فرق نقطة البيع
  const [view, setView] = useState(null);
  const isGM = !!ROLES[me.role]?.approver;
  // v40.0: حالة التوقيع الموثّق لكل إغلاق في القائمة
  const [sigs, setSigs] = useState(null); const [cut, setCut] = useState('');
  useEffect(() => { let dead = false; (async () => { const r = await loadRelease(); const l = await loadSignoffs(me, [...new Set(scoped.closings.map(c => c.branchId))]); if (!dead) { setCut((r && r.cutover) || ''); setSigs(l); } })(); return () => { dead = true; }; }, [me, scoped.closings.length]);
  const queue = scoped.closings.filter(c => c.status === 'submitted' || (c.status === 'approved' && c.gmApprovalStatus === 'pending'))
    .sort((a, b) => b.date.localeCompare(a.date));

  const act = async (c, kind) => {
    const reason = note[c.id] || '';
    if ((kind === 'audit' || kind === 'reject') && periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
    if (kind === 'reject' && !reason) return say('اكتب سبب الرفض قبل الإرجاع', 'no');
    // v56.46 (قرار المجلس 11): التدقيق لا يمر إن كان الآجل في الإغلاق لا يطابق آجل نقطة البيع لليوم (فواتير وصلت بعد الترحيل مثلًا)
    if (kind === 'audit') { const psC = Math.round(((posDaySummary((ops && ops.posOrders) || [], c.branchId, c.date) || {}).credit || 0) * 100) / 100, cC = Math.round((Number(c.creditSales) || 0) * 100) / 100;
      if (Math.abs(cC - psC) >= 0.01) return say('الآجل على العملاء في الإغلاق (' + money(cC) + ') لا يطابق نقطة البيع (' + money(psC) + ') — ارفضه ليعيد الفرع «تعبئة من نقطة البيع»', 'no'); }
    // v56.123 المرحلة ب (POS-03، قرار المالك): فرق نقطة البيع لا يُدقَّق إلا بتفسير مكتوب يعتمده شخص غير المُغلِق صراحةً
    const pdPs = kind === 'audit' ? salesDaySource({ posOrders: (ops && ops.posOrders) || [], posImports: (ops && ops.posImports) || [] }, c.branchId, c.date) : null;
    if (kind === 'audit') { const m = pdgAuditBlock(org, c, pdPs, me, !!pdAck[c.id]); if (m) return say(m, 'no'); }
    const pdOk = kind === 'audit' && !!pdgNeed(org, c, pdPs);
    // v40.0: توقيع موثّق قبل الحفظ — القواعد ترفض غير المؤهل، ومن قدّم الإغلاق لا يدققه (قرار المالك)
    const sg = await signDecision('closing', kind, c);
    if (!sg.ok) return say(sigFailMsg(sg, kind === 'audit' ? 'التدقيق' : kind === 'gm' ? 'الاعتماد النهائي' : 'الرفض'), 'no');
    const sigF = sg.id ? { [kind === 'audit' ? 'sigAudit' : kind === 'gm' ? 'sigGm' : 'sigReject']: sg.id } : {};
    // v52.8 (قرار المالك): عند الاعتماد النهائي تُنقل صور الإغلاق للأرشيف وتُزال من ملف الفرع — وإن تعذّر الأرشيف تبقى الصور (لا فقد)
    let strip = false;
    if (kind === 'gm' && closingImgs(c).length) { const ar = await closingArchiveOne(c, me); strip = !!ar.ok; }
    await commit(d => ({
      ...d,
      // v15.12: رفض الإغلاق يُبطِل توريده أيضًا (الحالة → rejected) فلا يبقى قيدٌ «تحت التحويل» وهمي في الحساب الوسيط ولا نقصٌ في نقد الفرع. (مطابق لسلوك حذف الإغلاق.)
      // v56.78 (إصلاح — قرار المالك): التوريد المستلم يبقى «مستلمًا» — الرفض يمس غير المستلم فقط
      transfers: kind === 'reject' ? trRejectPlan(d.transfers, c.id) : d.transfers,
      closings: d.closings.map(x => {
        if (x.id !== c.id) return x;
        if (kind === 'audit') return { ...x, ...sigF, status: 'approved', auditedBy: me.name, auditedAt: nowISO(), updatedAt: nowISO(), ...(pdOk ? { posDiffAppr: { by: me.name, at: nowISO() } } : {}) };
        if (kind === 'gm') return { ...(strip ? closingStripImgs(x) : x), ...sigF, gmApprovalStatus: 'approved', gmApprovedBy: me.name, gmApprovedAt: nowISO(), gmNotes: reason, updatedAt: nowISO() };
        return { ...x, ...sigF, status: 'rejected', rejectionReason: reason, updatedAt: nowISO() };
      }),
      notifications: [{
        id: uid('n'), type: kind === 'reject' ? 'closing_rejected' : 'gm_approval',
        title: kind === 'reject' ? 'إغلاق مرفوض ويحتاج تصحيحاً' : kind === 'gm' ? 'اعتماد نهائي من الإدارة العليا' : 'تم تدقيق الإغلاق',
        message: `${c.branchName} — ${arDate(c.date)}${reason ? ' · ' + reason : ''}`,
        severity: kind === 'reject' ? 'high' : 'info', branchId: c.branchId, closingId: c.id,
        date: c.date, createdAt: nowISO(), isRead: false
      }, ...(d.notifications || [])].slice(0, 60)
    }), {
      actionType: kind === 'reject' ? 'reject' : 'approve', targetType: 'daily_closing', targetId: c.id,
      branchName: c.branchName,
      title: kind === 'audit' ? 'دقّق إغلاقاً مالياً' : kind === 'gm' ? 'اعتمد إغلاقاً نهائياً' : 'أرجع إغلاقاً للتصحيح',
      details: `${c.branchName} — ${arDate(c.date)}${reason ? ' · ' + reason : ''}`
    });
    say(kind === 'reject' ? 'أُرجع الإغلاق للفرع مع السبب' + (trReceivedOf(ops.transfers, c.id).length ? ' — ' + TR_KEPT_MSG : '') : 'تم الاعتماد بنجاح');
    setNote(p => ({ ...p, [c.id]: '' }));
    // v56.10 (D2): ترحيل قيود الإغلاق المدقَّق إلى الدفتر المخزّن برقم ثابت — لا يعطّل الاعتماد إن تعذّر
    if (kind === 'audit' && flOn(org)) {
      const ops2 = { ...scoped, closings: scoped.closings.map(x => x.id === c.id ? { ...x, status: 'approved' } : x) };
      flAutoPost(org, ops2, c.id).then(r => {
        if (!r) return;
        if (r.err || r.fail) say('اعتُمد الإغلاق، وتعذّر ترحيل قيده للدفتر المخزّن الآن — يُرحَّل من «صيانة النظام ← ترحيل الناقص»', 'no');
        else if (r.ok) say('رُحّل قيد الإغلاق برقم ثابت ' + (r.first || ''));
      });
    }
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid g3">
        <Kpi label="بانتظار التدقيق المالي" value={scoped.closings.filter(c => c.status === 'submitted').length} icon={ClipboardCheck} color="#E0A458" />
        <Kpi label="بانتظار الاعتماد النهائي" value={scoped.closings.filter(c => c.status === 'approved' && c.gmApprovalStatus === 'pending').length} icon={ShieldCheck} color="#5B93C4" />
        <Kpi label="إغلاقات بها فروقات" value={queue.filter(c => c.variance !== 0).length} icon={AlertTriangle} color="#D9544D" />
      </div>

      {queue.length === 0 && <div className="card"><div className="empty">لا يوجد ما ينتظر إجراءك — كل الإغلاقات مدقّقة ومعتمدة.</div></div>}

      {queue.map(c => {
        const needAudit = c.status === 'submitted';
        const canAct = needAudit ? (ROLES[me.role]?.scope !== 'own' && ROLES[me.role]?.tabs?.includes('approve')) : isGM;
        // v52.1 (BUG-08-01): ترحيل بلا توقيع بعد بدء التوثيق لا يُدقَّق (القواعد ترفضه) — المسار الصحيح «إرجاع» ليعيد الفرع ترحيله موقّعًا
        const noSub = needAudit && !!sigs && !c.sigSubmit && !!cut && c.date >= cut;
        return (
          <div key={c.id} className="card" style={{ borderColor: c.variance < 0 ? 'rgba(217,84,77,.3)' : 'var(--line)' }}>
            <div className="card-h">
              <div>
                <div className="card-t">{c.branchName}<span className="dt" style={{ color: 'var(--faint)', fontSize: 12 }}>{arDate(c.date)}</span></div>
                <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 3 }}>سجّله {c.managerName} · {arTime(c.createdAt)}{c.updatedAt && c.updatedAt !== c.createdAt ? ' · آخر تحديث ' + arTime(c.updatedAt) : ''}</div>
              </div>
              <div className="row">
                <Badge s={c.status} />
                {sigs && (needAudit
                  ? (c.sigSubmit ? <span className="badge b-mint sig-b">ترحيل موقّع</span> : (cut && c.date >= cut ? <span className="badge b-rose sig-b" title="رُحّل بلا توقيع موثّق — يتعذّر تدقيقه حتى يُعاد ترحيله">ترحيل بلا توقيع</span> : null))
                  : (() => { const v = sigVerify('closing', c, sigs, cut); return SIG_BADGE[v.st] ? <span className={'badge sig-b ' + SIG_BADGE[v.st][0]}>{SIG_BADGE[v.st][1]}</span> : null; })())}
                {needAudit ? <span className="badge b-dim">المرحلة 1: تدقيق مالي</span> : <span className="badge b-sky">المرحلة 2: اعتماد نهائي</span>}
              </div>
            </div>
            <div className="grid g4" style={{ gap: 9 }}>
              <div className="mono-b"><span style={{ fontSize: 11 }}>الإيراد</span><span className="num" style={{ color: 'var(--brass)' }}>{money(c.totalRevenue)}</span></div>
              <div className="mono-b"><span style={{ fontSize: 11 }}>المصروف</span><span className="num" style={{ color: 'var(--rose)' }}>{money(c.totalExpenses)}</span></div>
              <div className="mono-b"><span style={{ fontSize: 11 }}>المرحّل</span><span className="num">{money(c.transferredToMainTreasury)}</span></div>
              <div className="mono-b" style={{ borderColor: c.variance !== 0 ? 'rgba(217,84,77,.4)' : 'var(--line)' }}>
                <span style={{ fontSize: 11 }}>الفرق</span>
                <span className="num" style={{ color: c.variance < 0 ? 'var(--rose)' : c.variance > 0 ? 'var(--mint)' : 'var(--faint)' }}>{money(c.variance)}</span>
              </div>
            </div>
            {noSub && <div className="note" data-nosub style={{ marginTop: 10, borderColor: 'rgba(217,84,77,.4)' }}>رُحّل هذا الإغلاق دون توقيع تقديم موثّق، فلا يمكن اعتماد تدقيقه. اكتب السبب (مثل «يرجى إعادة الترحيل للتوثيق») واضغط «إرجاع» — يعيد {c.managerName || 'مدير الفرع'} ترحيله فيُوقَّع تلقائيًا، ثم تعتمده.</div>}
            {c.varianceReason && <div style={{ fontSize: 11.5, color: 'var(--amber)', marginTop: 10 }}>تبرير الفرق: {c.varianceReason}</div>}
            {needAudit && (() => { const pd = pdgNeed(org, c, salesDaySource({ posOrders: (ops && ops.posOrders) || [], posImports: (ops && ops.posImports) || [] }, c.branchId, c.date)); return pd ? (
              <div className="note" data-pdg-audit style={{ marginTop: 10, borderColor: 'rgba(224,164,88,.45)' }}>
                <div>فرق عن نقطة البيع: نقدي <span className="num">{money(pd.cash)}</span> · شبكة <span className="num">{money(pd.card)}</span> · تطبيقات <span className="num">{money(pd.apps)}</span></div>
                <div style={{ marginTop: 4 }}>سبب المُغلِق: {c.posDiffReason ? c.posDiffReason : <b style={{ color: 'var(--rose)' }}>لم يُكتب — أرجعه</b>}</div>
                {c.posDiffReason && <label className="row" style={{ marginTop: 6, gap: 6 }}><input type="checkbox" checked={!!pdAck[c.id]} onChange={e => setPdAck(p => ({ ...p, [c.id]: e.target.checked }))} />أعتمد تفسير فرق نقطة البيع</label>}
              </div>) : null; })()}
            {trReceivedOf(ops.transfers, c.id).length > 0 && <div className="note" data-trkept style={{ marginTop: 10 }}>{TR_KEPT_MSG}</div>}
            <div className="row" style={{ marginTop: 12 }}>
              <input className="inp" style={{ flex: 1, minWidth: 180 }} placeholder="ملاحظة التدقيق أو سبب الإرجاع"
                value={note[c.id] || ''} onChange={e => setNote(p => ({ ...p, [c.id]: e.target.value }))} />
              <button className="btn sm gh" onClick={() => setView(c)}><Eye size={13} />تفاصيل</button>
              {canAct ? (
                <>
                  {!noSub && <button className="btn sm ok" onClick={() => act(c, needAudit ? 'audit' : 'gm')}>
                    <Check size={13} />{needAudit ? 'اعتماد التدقيق' : 'اعتماد نهائي'}
                  </button>}
                  <button className="btn sm no" onClick={() => act(c, 'reject')}><X size={13} />إرجاع</button>
                </>
              ) : <span className="badge b-dim"><Lock size={10} />خارج صلاحيتك</span>}
            </div>
          </div>
        );
      })}
      {view && <ClosingView c={view} org={org} onClose={() => setView(null)} />}
    </div>
  );
}
