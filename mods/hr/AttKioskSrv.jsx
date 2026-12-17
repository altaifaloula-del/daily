/* v56.341 — R1 المرحلة 2 (قرارات المالك 2026-12-16/17): كشك الحضور المتحقق منه في الخادم.
   يعمل لحساب «كشك الحضور» المخصص للفرع وحده (ش3 — قرار المالك: حساب كشك مخصص)، ولمسؤول النظام للاختبار حين يفعّله صراحةً org.attSrv.adminKioskTest.
   لا يقرأ أي مستند — كل شيء عبر /api/att.
   • الخادم يحدد حضور/انصراف ووقته، ويتحقق من الرقم (6 أرقام) أو البطاقة مع الرقم. الجهاز لا يعرف أي رقم ولا تجزئة.
   • لا بصمة دون اتصال: «لا اتصال — راجع المدير» (يُدخلها المدير يدويًا مع ذكر السبب).
   الجولة 2 (مراجعة التصميم): لوحة أرقام على الشاشة (D9)، سؤال الوردية المفتوحة في نافذة بحبس تركيز وEsc (D2)، أهداف لمس ≥44 (D1)،
   رسائل لا تبقى قديمة (D3)، ونصوص الخطأ بدور alert وأيقونة (D8). */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Fingerprint, WifiOff, RefreshCw, QrCode, LogOut, Check, XCircle, Info, Delete, Clock } from 'lucide-react';
import { attSrvApi, ATT_OFFLINE_MSG, Modal } from '../../App.jsx';

const newIdem = () => { try { if (crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, ''); } catch { }
  const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const hhmm = (iso) => { const ms = Date.parse(String(iso || '')); if (isNaN(ms)) return ''; const d = new Date(ms + 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
export const ATT_GAP_INFO = 'بصمتك مسجّلة قبل قليل — لا حاجة للإعادة';
const OK_MS = 6000;   // D3: رسالة النجاح تختفي بعد 6 ثوانٍ كي لا يراها الموظف التالي
const TAP = 44, REG = 48, KEY = 56;   // D1/D9: أهداف اللمس

/** D2: حبس التركيز داخل النافذة (Tab/Shift+Tab يدوران بين عناصرها) — Modal المشترك يغلق بـ Esc */
function useTrap(ref, on) {
  useEffect(() => {
    if (!on) return undefined;
    const onKey = (e) => { if (e.key !== 'Tab' || !ref.current) return; const box = ref.current.closest('.modal') || ref.current;
      const F = [...box.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
      if (!F.length) return; const i = F.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); F[F.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === F.length - 1)) { e.preventDefault(); F[0].focus(); } };
    document.addEventListener('keydown', onKey, true); return () => document.removeEventListener('keydown', onKey, true);
  }, [on, ref]);
}

export function AttKioskSrv({ branchId, branchName, onLogout, standalone, api, testMode }) {
  const call = api || attSrvApi;
  const [roster, setRoster] = useState(null);   // { branchName, emps }
  const [err, setErr] = useState('');
  const [offline, setOffline] = useState(false);
  const [emp, setEmp] = useState(null);
  const [pin, setPin] = useState('');
  const [badge, setBadge] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);         // { kind: 'ok'|'err'|'info', text, dup? }
  const [ask, setAsk] = useState(null);         // { ageH }
  const [scan, setScan] = useState('');
  const pinRef = useRef(null), askRef = useRef(null), cancelRef = useRef(null);
  useTrap(askRef, !!ask);

  const load = useCallback(async () => {
    setErr(''); const r = await call('roster', { branchId });
    if (r.offline) { setOffline(true); setMsg(null); return; }   // D3: لا رسالة نجاح قديمة فوق شاشة «لا اتصال»
    setOffline(false);
    if (!r.ok) { setErr(r.why || 'تعذّر تحميل موظفي الفرع'); setRoster(null); return; }
    setRoster({ branchName: r.branchName || branchName || '', emps: r.emps || [] });
  }, [branchId, branchName, call]);
  useEffect(() => { load(); const t = setInterval(load, 5 * 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const on = () => load(), off = () => { setOffline(true); setMsg(null); };
    window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, [load]);
  useEffect(() => { if (emp && !ask && pinRef.current) pinRef.current.focus(); }, [emp, ask]);
  useEffect(() => { if (ask && cancelRef.current) cancelRef.current.focus(); }, [ask]);   // D2: التركيز يبدأ على «إلغاء» (لا خيار مالي بضغطة عرضية)
  useEffect(() => { if (!msg || msg.kind !== 'ok') return undefined; const t = setTimeout(() => setMsg(m => (m === msg ? null : m)), OK_MS); return () => clearTimeout(t); }, [msg]);

  const clearSel = () => { setEmp(null); setPin(''); setBadge(null); setAsk(null); };
  const reset = () => { clearSel(); setMsg(null); };   // D3: الإلغاء يمسح الرسالة
  const send = async (choice) => {
    if (!emp || busy) return;
    if (!/^\d{6}$/.test(pin)) { setMsg({ kind: 'err', text: 'أدخل رقم الحضور المكوّن من 6 أرقام' }); return; }
    setBusy(true); setMsg(null);
    const r = await call('punch', { branchId, employeeId: emp.id, pin, idem: newIdem(), ...(badge ? { badge } : {}), ...(choice ? { choice } : {}) });
    setBusy(false);
    if (r.offline) { setOffline(true); setPin(''); setAsk(null); setMsg(null); return; }
    if (r.ask) { setAsk({ ageH: r.ageH }); return; }
    if (r.gap) { clearSel(); setMsg({ kind: 'info', text: ATT_GAP_INFO }); return; }   // D8: ليست خطأ — بلون محايد
    if (!r.ok) { setPin(''); setAsk(null); setMsg({ kind: 'err', text: r.why || 'تعذّر التسجيل' }); return; }
    const ev = r.ev || {};
    setMsg({ kind: 'ok', type: ev.type, name: ev.name || emp.name, at: hhmm(ev.at), dup: !!r.dup });
    clearSel(); load();
  };
  const onScan = (raw) => {
    const m = String(raw || '').trim().match(/^ATT2:([A-Za-z0-9_-]{1,80}):([A-Za-z0-9_-]{16,64})$/); setScan('');
    if (!m) { setMsg({ kind: 'err', text: 'رمز غير معروف — ليست بطاقة حضور صالحة' }); return; }
    const e = ((roster && roster.emps) || []).find(x => x.id === m[1]);
    if (!e) { setMsg({ kind: 'err', text: 'البطاقة لموظف ليس ضمن هذا الفرع' }); return; }
    setEmp(e); setBadge(m[2]); setPin(''); setMsg(null);
  };
  const key = (d) => { if (busy) return; setPin(p => (d === 'C' ? '' : d === 'B' ? p.slice(0, -1) : (p + d).slice(0, 6))); if (pinRef.current) pinRef.current.focus(); };

  const Msg = () => {
    if (!msg) return null;
    if (msg.kind === 'ok') return (
      <div className="card" role="status" data-att-msg="ok" style={{ marginTop: 10, padding: 12, fontWeight: 700, color: 'var(--mint)' }}>
        <Check size={16} /> <span>{msg.type === 'out' ? 'سُجِّل الانصراف' : 'سُجِّل الحضور'}</span> — <span data-noi18n>{msg.name}</span> · <span className="num">{msg.at}</span>
        {msg.dup && <> <span>{'(مسجّل سابقًا)'}</span></>}
      </div>);
    if (msg.kind === 'info') return <div className="card" role="status" data-att-msg="info" style={{ marginTop: 10, padding: 12, fontWeight: 700, color: 'var(--sky)' }}><Info size={16} /> {msg.text}</div>;
    return <div className="card" role="alert" data-att-msg="no" style={{ marginTop: 10, padding: 12, fontWeight: 700, color: 'var(--rose)', border: '1px solid var(--rose)' }}><XCircle size={16} /> {msg.text}</div>;
  };

  return (
    <div style={standalone ? { maxWidth: 980, margin: '0 auto', padding: 16 } : undefined}>
      <div className="card" data-att-srv-kiosk="1" style={{ padding: 14 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}><Fingerprint size={16} /> {'كشك الحضور'} — {(roster && roster.branchName) || branchName || branchId}</div>
            <div style={{ fontSize: 12, color: 'var(--dim)' }}>{'يتحقق الخادم من الرقم ويسجّل الوقت — الجهاز لا يحفظ أي رقم'}</div>
            {testMode && <div className="badge b-amber" data-att-admin-test style={{ marginTop: 4 }}>{'وضع اختبار المسؤول — ليس جهاز الفرع'}</div>}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn gh" style={{ minHeight: TAP }} onClick={load} disabled={busy}><RefreshCw size={14} />{'تحديث'}</button>
            {onLogout && <button className="btn gh" style={{ minHeight: TAP }} onClick={onLogout}><LogOut size={14} />{'خروج'}</button>}
          </div>
        </div>
      </div>

      {offline && (
        <div className="card" role="alert" data-att-offline="1" style={{ marginTop: 10, padding: 18, textAlign: 'center', border: '2px solid var(--rose)' }}>
          <WifiOff size={28} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{ATT_OFFLINE_MSG}</div>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>{'لا تُسجَّل البصمة دون اتصال — يُدخلها مدير الفرع يدويًا مع ذكر السبب.'}</div>
          <button className="btn pri" style={{ marginTop: 10, minHeight: TAP }} onClick={load}><RefreshCw size={14} />{'إعادة المحاولة'}</button>
        </div>
      )}
      {err && !offline && <div className="card" role="alert" style={{ marginTop: 10, padding: 12, color: 'var(--rose)' }}><XCircle size={16} /> {err}</div>}
      {!offline && <Msg />}

      {!offline && roster && !emp && (
        <div className="card" style={{ marginTop: 10, padding: 12 }}>
          <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <QrCode size={15} />
            <input className="inp" style={{ flex: 1, minWidth: 200, minHeight: TAP }} value={scan} placeholder={'امسح بطاقة الحضور بالماسح (ثم أدخل الرقم)'}
              onChange={e => setScan(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') onScan(scan); }} aria-label={'بطاقة الحضور'} />
          </div>
          {roster.emps.length === 0 ? <div className="empty">{'لا موظفين نشطين في هذا الفرع'}</div> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
              {roster.emps.map(e => (
                <button key={e.id} className="btn" data-emp={e.id} style={{ minHeight: 64, flexDirection: 'column', alignItems: 'stretch' }} onClick={() => { setEmp(e); setBadge(null); setPin(''); setMsg(null); }}>
                  <span style={{ fontWeight: 800 }} data-noi18n>{e.name || e.id}</span>
                  <span style={{ fontSize: 11.5, opacity: .8 }}>{e.last ? <><span>{e.last.type === 'in' ? 'حاضر منذ' : 'انصرف'}</span> <span className="num">{hhmm(e.last.at)}</span></> : 'لا تسجيل اليوم'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!offline && emp && (
        <div className="card" data-att-pin-step="1" style={{ marginTop: 10, padding: 16, maxWidth: 420, marginInline: 'auto' }}>
          <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 6 }} data-noi18n>{emp.name}</div>
          {badge && <div style={{ fontSize: 12.5, marginBottom: 6 }}><QrCode size={13} /> {'البطاقة مقروءة — يلزم الرقم معها'}</div>}
          {/* الحقل يبقى للوصول ولوحة المفاتيح الفعلية؛ inputMode none كي لا تغطي لوحة الجهاز اللوحة على الشاشة (D9) */}
          <input ref={pinRef} className="inp" type="password" inputMode="none" autoComplete="off" maxLength={6} value={pin} aria-label={'رقم الحضور (6 أرقام)'}
            placeholder={'رقم الحضور (6 أرقام)'} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={e => { if (e.key === 'Enter') send(); }}
            style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center', minHeight: REG }} />
          <div data-att-pad="1" dir="ltr" role="group" aria-label={'لوحة الأرقام'} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'B'].map(d => (
              <button key={d} type="button" className={'btn' + (d === 'C' || d === 'B' ? ' gh' : '')} data-pad={d} disabled={busy}
                aria-label={d === 'C' ? 'مسح الرقم' : d === 'B' ? 'حذف آخر رقم' : d}
                style={{ minHeight: KEY, fontSize: d === 'C' || d === 'B' ? 15 : 24, fontWeight: 800, justifyContent: 'center' }} onClick={() => key(d)}>
                {d === 'C' ? <span>{'مسح'}</span> : d === 'B' ? <Delete size={20} /> : <span className="num">{d}</span>}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <button className="btn pri" data-att-register style={{ flex: 1, minHeight: REG, fontSize: 16 }} disabled={busy || pin.length !== 6} onClick={() => send()}>{busy ? 'جارٍ التحقق…' : 'تسجيل'}</button>
            <button className="btn gh" data-att-cancel style={{ minHeight: REG }} onClick={reset} disabled={busy}>{'إلغاء'}</button>
          </div>
        </div>
      )}

      {!offline && emp && ask && (
        <Modal title={'تسجيل خروج للوردية المفتوحة أم بدء وردية جديدة؟'} icon={Clock} onClose={() => { if (!busy) reset(); }}>
          <div ref={askRef} data-att-ask="1" style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 13.5 }}><span data-noi18n>{emp.name}</span> — <span>{'لديك دخول مفتوح منذ'}</span> <bdi dir="ltr" data-att-ageh style={{ fontVariantNumeric: 'normal', whiteSpace: 'nowrap' }}>{String(ask.ageH)}</bdi>{/* الجولة 3: لا خط الأرقام أحادي العرض هنا — كان يفصل الفاصلة العشرية «13 . 5» */} <span>{'ساعة (أكثر من 12 ساعة).'}</span></div>
            {/* اختيار تصميم: «خروج للوردية المفتوحة» هو الأساسي — الحالة الأشيع (نسي الموظف البصمة عند الخروج أمس أو أطال الوردية) */}
            <button className="btn pri" style={{ minHeight: REG }} disabled={busy} data-att-ask-close onClick={() => send('close')}>{'خروج للوردية المفتوحة'}</button>
            <button className="btn" style={{ minHeight: TAP }} disabled={busy} data-att-ask-new onClick={() => send('new')}>{'وردية جديدة'}</button>
            <button ref={cancelRef} className="btn gh" style={{ minHeight: TAP }} disabled={busy} data-att-ask-cancel onClick={reset}>{'إلغاء'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
