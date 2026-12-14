/* v56.258 (H3b، قرارات المالك 2026-12-14) — توقيع القسائم والإشعارات المالية عبر الخادم (حين org.hrPii.slipSrv).
   الموظف يدخل «رقم التوقيع» (6 أرقام، مستقل عن رقم الحضور) فيعيد الخادم مستنداته وحده بمبالغها، ويختم التوقيع بمفتاحه ووقته.
   أول مرة: الرمز المؤقت من المركز + رقم جديد. لا توقيع دون اتصال. الشهادة في المكتب لصاحب صلاحية الرواتب بالخطوتين. */
import React, { useState } from 'react';
import { Signature, Check, PenLine, Eye, CheckCircle2, KeyRound } from 'lucide-react';
import { Field, HrSignPad, Modal, ROLES, SIGN_DOC_AR, money, sigPoints, hrSignApi } from '../../App.jsx';
import { DECL } from '../../hr-sign.js';
import { hrpCan } from '../../hr-pii.js';

export function SrvSignModal({ org, me, emp, docs, onClose, commit, say }) {
  const isAll = (ROLES[me.role] || {}).scope === 'all';
  const canWitness = isAll && hrpCan(org, 'sal');
  const [step, setStep] = useState('pin');
  const [pin, setPin] = useState(''); const [code, setCode] = useState(''); const [pin2, setPin2] = useState('');
  const [list, setList] = useState([]); const [ticket, setTicket] = useState('');
  const [witness, setWitness] = useState(''); const [witMode, setWitMode] = useState(false);
  const [idx, setIdx] = useState(0); const [sig, setSig] = useState(null); const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false); const [doneN, setDoneN] = useState(0);
  const doc = list[idx] || null;
  const branchCopy = (id) => (docs || []).find(d => d.id === id) || {};

  const open = async (p) => {
    const r = await hrSignApi('open', { branchId: emp.branchId || '', employeeId: emp.id, pin: p });
    if (!r.ok) return say(r.why, 'no');
    if (!(r.docs || []).length) return say('لا مستندات بانتظار توقيعك', 'no');
    setList(r.docs); setTicket(r.ticket); setIdx(0); setStep('sign');
  };
  const verify = async () => {
    if (busy) return; if (!/^\d{6}$/.test(pin)) return say('أدخل رقم التوقيع المكوّن من 6 أرقام', 'no');
    setBusy(true); try { await open(pin); } finally { setBusy(false); setPin(''); }
  };
  const enroll = async () => {
    if (busy) return;
    if (!code.trim()) return say('أدخل الرمز المؤقت الذي سلّمه لك المركز', 'no');
    if (!/^\d{6}$/.test(pin)) return say('رقم التوقيع 6 أرقام', 'no'); if (pin !== pin2) return say('الرقمان غير متطابقين', 'no');
    setBusy(true);
    try { const r = await hrSignApi('enroll', { branchId: emp.branchId || '', employeeId: emp.id, code: code.trim(), pin });
      if (!r.ok) return say(r.why, 'no');
      say('حُفظ رقم التوقيع ✓ — احفظه ولا تطلع عليه أحدًا'); setCode(''); setPin2(''); await open(pin);
    } finally { setBusy(false); setPin(''); }
  };
  // الشاهد: الحساب المسجّل بالخطوتين (يُسجَّل بريده)، والمستندات ومبالغها من السجل المحمي نفسه الذي يُختم (مدقق الأمن 3)
  const witnessGo = async () => {
    if (!canWitness || busy) return;
    if (!window.confirm('التوقيع بحضورك دون رقم التوقيع؟ تُسجَّل شاهدًا بحسابك واسمك على المستند، ولا يشهد مُصدِر المستند.')) return;
    setBusy(true); const r = await hrSignApi('wlist', { employeeId: emp.id }); setBusy(false);
    if (!r.ok) return say(r.why, 'no'); if (!(r.docs || []).length) return say('لا مستندات بانتظار التوقيع', 'no');
    setWitness(me.name || ''); setWitMode(true); setList(r.docs); setIdx(0); setStep('sign');
  };
  const save = async () => {
    if (!doc || busy) return;
    if (sigPoints(sig) < 6) return say('ارسم توقيعك داخل الإطار أولًا', 'no');
    if (!agree) return say('أكّد قراءة نص الإقرار والموافقة عليه', 'no');
    if (witMode && witness.trim().length < 3) return say('اكتب اسم الشاهد', 'no');
    setBusy(true);
    try {
      const r = witMode ? await hrSignApi('witness', { docId: doc.id, witnessName: witness.trim(), sig }) : await hrSignApi('commit', { ticket, docId: doc.id, sig });
      if (!r.ok) return say(r.why, 'no');
      // نسخة الفرع: الحالة والتوقيع (لا مبالغ جديدة) — للعرض والمسير المطبوع
      const patch = { status: 'signed', signedAt: r.signedAt, signedVia: witMode ? 'central' : 'branch_kiosk', signedOnBy: me.id, signedOnByName: me.name, pinVerified: !witMode, witnessName: witMode ? witness.trim() : '', sig, srv: true };
      let hit = false;
      const okB = await commit(d => ({ ...d, hrSignDocs: (d.hrSignDocs || []).map(x => (x.id === doc.id && x.status === 'pending') ? (hit = true, { ...x, ...patch }) : x) }),
        { actionType: 'update', targetType: 'hr_sign_doc', targetId: doc.id, branchName: branchCopy(doc.id).branchName, title: 'توقيع إلكتروني عبر الخادم — ' + (SIGN_DOC_AR[doc.docType] || doc.docType), details: emp.name + ' · ' + (doc.title || '') + (witMode ? ' · بحضور ' + witness.trim() : ' · رقم التوقيع') });
      say(okB === false || !hit ? '⚠ خُتم التوقيع على الخادم، لكن تعذّر تحديث نسخة الفرع (أُلغيت أو تغيّرت؟) — حدّث الصفحة وراجع المركز' : 'حُفظ توقيع ' + emp.name + ' ✓', okB === false || !hit ? 'no' : undefined);
      setDoneN(n => n + 1); setSig(null); setAgree(false);
      if (idx + 1 < list.length) setIdx(idx + 1); else setStep('done');
    } finally { setBusy(false); }
  };
  const L = (doc && doc.lines) || {};
  const title = step === 'done' ? 'اكتمل التوقيع — ' + emp.name : (doc ? (SIGN_DOC_AR[doc.docType] || 'توقيع') + ' — ' + emp.name : 'توقيع — ' + emp.name);
  return (
    <Modal title={title} icon={Signature} onClose={onClose} wide
      foot={<>
        <button className="btn gh" onClick={onClose}>{step === 'done' ? 'إغلاق' : 'إلغاء'}</button>
        {step === 'pin' && <button className="btn pri" data-srv-open disabled={busy} onClick={verify}><Check size={14} />{busy ? 'جارٍ...' : 'تأكيد رقم التوقيع'}</button>}
        {step === 'enroll' && <button className="btn pri" data-srv-enroll disabled={busy} onClick={enroll}><KeyRound size={14} />{busy ? 'جارٍ...' : 'حفظ رقم التوقيع'}</button>}
        {step === 'sign' && <button className="btn pri" data-srv-sign disabled={busy} onClick={save}><PenLine size={14} />{busy ? 'جارٍ الحفظ...' : 'اعتماد التوقيع'}</button>}
      </>}>
      {step === 'pin' && (
        <div className="grid" style={{ gap: 10 }} data-srv-pin>
          <div className="note">لديك <b className="num">{(docs || []).filter(d => d.status === 'pending').length}</b> مستند بانتظار توقيعك. تظهر المبالغ بعد إدخال رقم التوقيع — يتحقق منه الخادم ولا يُحفظ على هذا الجهاز.</div>
          <Field label="رقم التوقيع (6 أرقام)">
            <input className="inp" type="password" inputMode="numeric" maxLength={6} autoFocus value={pin} aria-label="رقم التوقيع"
              onChange={e => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={e => { if (e.key === 'Enter') verify(); }} placeholder="••••••" />
          </Field>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <button className="btn sm gh" data-srv-first onClick={() => { setPin(''); setStep('enroll'); }}><KeyRound size={13} />أول مرة؟ لدي رمز من المركز</button>
            {canWitness && <button className="btn sm gh" onClick={witnessGo}><Eye size={13} />التوقيع بحضور شاهد</button>}
          </div>
        </div>
      )}
      {step === 'enroll' && (
        <div className="grid" style={{ gap: 10 }} data-srv-enroll-form>
          <div className="note">أدخل الرمز المؤقت الذي سلّمه لك المركز (صالح مرة واحدة 72 ساعة)، ثم اختر رقم توقيع من 6 أرقام لا يطابق رقم الحضور.</div>
          <Field label="الرمز المؤقت"><input className="inp" dir="ltr" autoComplete="off" value={code} aria-label="الرمز المؤقت" onChange={e => setCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX-…" /></Field>
          <div className="grid g2" style={{ gap: 8 }}>
            <Field label="رقم التوقيع الجديد"><input className="inp" type="password" inputMode="numeric" maxLength={6} value={pin} aria-label="رقم التوقيع الجديد" onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="تأكيد الرقم"><input className="inp" type="password" inputMode="numeric" maxLength={6} value={pin2} aria-label="تأكيد الرقم" onChange={e => setPin2(e.target.value.replace(/\D/g, ''))} /></Field>
          </div>
          <div><button className="btn sm gh" onClick={() => setStep('pin')}>رجوع</button></div>
        </div>
      )}
      {step === 'sign' && doc && (
        <div className="grid" style={{ gap: 10 }} data-srv-doc>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span className="badge b-brass">{SIGN_DOC_AR[doc.docType]}{doc.month ? ' · شهر ' + doc.month : ''}</span>
            <span className="badge b-dim">المستند {idx + 1} من {list.length}</span>
          </div>
          <div className="card" style={{ padding: 12, border: '1px solid var(--frame-o)' }}>
            <div style={{ fontSize: 12.5, color: 'var(--dim)' }}>{doc.docType === 'payslip' ? 'صافي المستلم' : doc.docType === 'corrective' ? 'الغرامة' : 'المبلغ'}</div>
            <div className="num" data-srv-amount style={{ fontSize: 24, fontWeight: 800, color: (doc.docType === 'penalty' || doc.docType === 'corrective') ? 'var(--rose)' : 'var(--mint)' }}>{money(doc.amount)}</div>
            {doc.docType === 'payslip' && (
              <div className="grid g2" style={{ gap: 4, marginTop: 8, fontSize: 12 }}>
                {L.base != null && <div>الأساسي: <b className="num">{money(L.base)}</b></div>}{L.allow != null && <div>البدلات: <b className="num">{money(L.allow)}</b></div>}
                {L.ot > 0 && <div>عمل إضافي: <b className="num">{money(L.ot)}</b></div>}{L.bonus > 0 && <div>مكافآت: <b className="num">{money(L.bonus)}</b></div>}
                {L.gross != null && <div>الإجمالي: <b className="num">{money(L.gross)}</b></div>}
                {L.draws != null && <div>سلف/سحوبات: <b className="num" style={{ color: 'var(--amber)' }}>{money(L.draws)}</b></div>}
                {L.cuts != null && <div>خصومات/جزاءات: <b className="num" style={{ color: 'var(--rose)' }}>{money(L.cuts)}</b></div>}
                {L.gEmp > 0 && <div>تأمينات: <b className="num" style={{ color: 'var(--sky)' }}>{money(L.gEmp)}</b></div>}
              </div>
            )}
            {doc.docType !== 'payslip' && <div style={{ fontSize: 12.5, marginTop: 6 }}>السبب: <b>{doc.reason || '—'}</b></div>}
          </div>
          <div className="card" data-srv-decl style={{ padding: 10, background: 'rgba(200,162,74,.06)', fontSize: 12.5, lineHeight: 1.8 }}>{DECL[doc.docType] || ''}</div>
          <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />قرأتُ نص الإقرار وأوافق عليه
          </label>
          <HrSignPad key={doc.id} onChange={setSig} />
          {witMode && <Field label="اسم الشاهد (لا يكون مُصدِر المستند)"><input className="inp" value={witness} aria-label="اسم الشاهد" onChange={e => setWitness(e.target.value)} /></Field>}
        </div>
      )}
      {step === 'done' && (
        <div className="empty" style={{ padding: 20 }}>
          <CheckCircle2 size={34} color="var(--mint)" />
          <div style={{ marginTop: 8, fontWeight: 700 }}>اكتمل توقيع {doneN} {doneN === 1 ? 'مستند' : 'مستندات'} ✓</div>
          <div style={{ fontSize: 11.5, color: 'var(--faint)', marginTop: 4 }}>خُتم التوقيع على الخادم بوقته — شكرًا {emp.name}.</div>
        </div>
      )}
    </Modal>
  );
}
