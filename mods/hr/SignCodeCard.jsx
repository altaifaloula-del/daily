/* v56.258 (H3b، قرارات المالك 2026-12-14) — رمز التوقيع المؤقت وفك القفل: لصاحب صلاحية الرواتب بالخطوتين، حين التوقيع عبر الخادم مفعّل.
   الرمز يُعرض مرة واحدة ويُطبع ويُسلَّم للموظف من المركز (لا عبر مدير الفرع)، صالح مرة واحدة 72 ساعة، والجديد يُلغي السابق. */
import React, { useState } from 'react';
import { KeyRound, Printer, Unlock } from 'lucide-react';
import { Modal, hrSignApi, hrsOn, hrsQueue, hrsResyncItems, printA4, _xe } from '../../App.jsx';
import { hrpCan } from '../../hr-pii.js';

export function SignCodeCard({ org, ops, emps, say }) {
  const [empId, setEmpId] = useState(''); const [busy, setBusy] = useState(false); const [shown, setShown] = useState(null);
  if (!hrsOn(org) || !hrpCan(org, 'sal')) return null;
  const emp = (emps || []).find(e => e.id === empId) || null;
  const issue = async () => {
    if (!emp || busy) return;
    if (!window.confirm('إصدار رمز توقيع جديد لـ «' + emp.name + '»؟ يُلغي أي رمز سابق لم يُستعمل.')) return;
    setBusy(true); const r = await hrSignApi('code', { employeeId: emp.id }); setBusy(false);
    if (!r.ok) return say(r.why, 'no');
    setShown({ name: emp.name, code: r.code, exp: r.expiresAt });
  };
  const unlock = async () => {
    if (!emp || busy) return;
    setBusy(true); const r = await hrSignApi('unlock', { employeeId: emp.id }); setBusy(false);
    say(r.ok ? 'فُك قفل رقم التوقيع لـ «' + emp.name + '» ✓' : r.why, r.ok ? undefined : 'no');
  };
  // مدقق صحة العمليات المحاسبية 2: نسخ ما فشل نسخه — كل مستند معلّق في الفروع يُنسخ (الموجود بالمبلغ نفسه لا يُعدّ خطأ)
  const resync = async () => {
    if (busy) return; const pend = ((ops || {}).hrSignDocs || []).filter(d => d && d.status === 'pending' && ['payslip', 'reward', 'penalty', 'corrective'].includes(d.docType));
    if (!pend.length) return say('لا مستندات معلّقة للمزامنة', 'no');
    // v56.262 (H3d): نسخة الفرع المجرّدة (وضع الفصل) ⇒ الكامل من الذاكرة أو المبلغ من المصدر المحاسبي؛ وما لا مصدر له يُذكر ولا يُخمَّن
    const { items, noSrc } = hrsResyncItems(pend, ops);
    setBusy(true); const st = items.length ? await hrsQueue(items) : { ok: 0, fail: 0 }; setBusy(false);
    const bad = ((st && st.fail) || (st ? 0 : items.length));
    say(!bad && !noSrc.length ? 'زُومنت ' + items.length + ' نسخة محمية ✓'
      : (bad ? 'تعذّرت مزامنة ' + bad + ' — تأكد من دخولك بالتحقق بخطوتين' : 'زُومنت ' + items.length) + (noSrc.length ? ' — ' + noSrc.length + ' بلا مصدر محاسبي (لا قيد صرف أو سلفة مطابقة): راجعها' : ''), !bad && !noSrc.length ? undefined : 'no');
  };
  const print = () => printA4(org, 'رمز التوقيع المؤقت', shown.name,
    '<div style="text-align:center;padding:24px"><div style="font-size:13px;color:#555">سلّمه للموظف شخصيًا — صالح مرة واحدة حتى ' + _xe(String(shown.exp || '').slice(0, 16).replace('T', ' ')) + '</div>'
    + '<div dir="ltr" style="font:700 26px monospace;letter-spacing:2px;margin:18px 0">' + _xe(shown.code) + '</div>'
    + '<div style="font-size:12px;color:#555">في كشك الفرع: «أول مرة؟ لدي رمز من المركز» ← الرمز ← رقم توقيع من 6 أرقام لا يطابق رقم الحضور.</div></div>');
  return (
    <div className="card" data-signcode>
      <div className="card-t" style={{ marginBottom: 6 }}><KeyRound size={15} color="var(--brass)" />رمز التوقيع المؤقت للموظف</div>
      <div className="note" style={{ marginBottom: 8 }}>للتسجيل أول مرة أو عند نسيان رقم التوقيع: يُعرض الرمز مرة واحدة، ويُسلَّم للموظف من المركز شخصيًا لا عبر مدير الفرع.</div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <select className="inp sel" style={{ minWidth: 200, flex: 1 }} value={empId} aria-label="الموظف" onChange={e => setEmpId(e.target.value)}>
          <option value="">— اختر الموظف —</option>{(emps || []).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button className="btn sm pri" data-signcode-issue disabled={!emp || busy} onClick={issue}><KeyRound size={13} />إصدار رمز</button>
        <button className="btn sm gh" data-signcode-unlock disabled={!emp || busy} onClick={unlock}><Unlock size={13} />فك القفل</button>
        <button className="btn sm gh" data-signcode-sync disabled={busy} onClick={resync}>مزامنة النسخ المحمية</button>
      </div>
      {shown && (
        <Modal title={'رمز التوقيع — ' + shown.name} icon={KeyRound} onClose={() => setShown(null)}
          foot={<><button className="btn gh" onClick={() => setShown(null)}>إغلاق</button><button className="btn pri" onClick={print}><Printer size={14} />طباعة</button></>}>
          <div className="note" style={{ color: 'var(--amber)' }}>يظهر مرة واحدة — اطبعه أو انسخه الآن.</div>
          <div dir="ltr" className="num" data-signcode-value style={{ fontSize: 24, fontWeight: 800, textAlign: 'center', letterSpacing: 2, margin: '14px 0' }}>{shown.code}</div>
        </Modal>
      )}
    </div>);
}
