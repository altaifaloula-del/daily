/* v56.341 — R1 المرحلة 2 (قرارات المالك 2026-12-16/17): كشك الحضور المتحقق منه في الخادم.
   يُستعمل في شاشة الحضور للفرع المفعّل، ووحده لحساب «كشك الحضور» (لا يقرأ أي مستند — كل شيء عبر /api/att).
   • الخادم يحدد حضور/انصراف ووقته، ويتحقق من الرقم (6 أرقام) أو البطاقة مع الرقم. الجهاز لا يعرف أي رقم ولا تجزئة.
   • لا بصمة دون اتصال: «لا اتصال — راجع المدير» (يُدخلها المدير يدويًا بسبب). */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Fingerprint, WifiOff, RefreshCw, QrCode, LogOut, Check } from 'lucide-react';
import { attSrvApi, ATT_OFFLINE_MSG } from '../../App.jsx';

const newIdem = () => { try { if (crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, ''); } catch { }
  const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const hhmm = (iso) => { const ms = Date.parse(String(iso || '')); if (isNaN(ms)) return ''; const d = new Date(ms + 3 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };

export function AttKioskSrv({ branchId, branchName, onLogout, standalone, api }) {
  const call = api || attSrvApi;
  const [roster, setRoster] = useState(null);   // { branchName, emps }
  const [err, setErr] = useState('');
  const [offline, setOffline] = useState(false);
  const [emp, setEmp] = useState(null);
  const [pin, setPin] = useState('');
  const [badge, setBadge] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);         // { ok, text }
  const [ask, setAsk] = useState(null);         // { ageH }
  const [scan, setScan] = useState('');
  const pinRef = useRef(null);

  const load = useCallback(async () => {
    setErr(''); const r = await call('roster', { branchId });
    if (r.offline) { setOffline(true); return; }
    setOffline(false);
    if (!r.ok) { setErr(r.why || 'تعذّر تحميل موظفي الفرع'); setRoster(null); return; }
    setRoster({ branchName: r.branchName || branchName || '', emps: r.emps || [] });
  }, [branchId, branchName, call]);
  useEffect(() => { load(); const t = setInterval(load, 5 * 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const on = () => load(), off = () => setOffline(true);
    window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, [load]);
  useEffect(() => { if (emp && pinRef.current) pinRef.current.focus(); }, [emp]);

  const reset = () => { setEmp(null); setPin(''); setBadge(null); setAsk(null); };
  const send = async (choice) => {
    if (!emp || busy) return;
    if (!/^\d{6}$/.test(pin)) { setMsg({ ok: false, text: 'أدخل رقم الحضور المكوّن من 6 أرقام' }); return; }
    setBusy(true); setMsg(null);
    const r = await call('punch', { branchId, employeeId: emp.id, pin, idem: newIdem(), ...(badge ? { badge } : {}), ...(choice ? { choice } : {}) });
    setBusy(false);
    if (r.offline) { setOffline(true); setPin(''); setMsg({ ok: false, text: ATT_OFFLINE_MSG }); return; }
    if (r.ask) { setAsk({ ageH: r.ageH }); return; }
    if (!r.ok) { setPin(''); setMsg({ ok: false, text: r.why || 'تعذّر التسجيل' }); return; }
    const ev = r.ev || {};
    setMsg({ ok: true, text: (ev.type === 'out' ? 'سُجِّل الانصراف' : 'سُجِّل الحضور') + ' — ' + (ev.name || emp.name) + ' · ' + hhmm(ev.at) + (r.dup ? ' (مسجّل سابقًا)' : '') });
    reset(); load();
  };
  const onScan = (raw) => {
    const m = String(raw || '').trim().match(/^ATT2:([A-Za-z0-9_-]{1,80}):([A-Za-z0-9_-]{16,64})$/); setScan('');
    if (!m) { setMsg({ ok: false, text: 'رمز غير معروف — ليست بطاقة حضور صالحة' }); return; }
    const e = ((roster && roster.emps) || []).find(x => x.id === m[1]);
    if (!e) { setMsg({ ok: false, text: 'البطاقة لموظف ليس ضمن هذا الفرع' }); return; }
    setEmp(e); setBadge(m[2]); setPin(''); setMsg({ ok: true, text: 'البطاقة مقروءة — أدخل رقم الحضور لإكمال التسجيل' });
  };

  return (
    <div style={standalone ? { maxWidth: 980, margin: '0 auto', padding: 16 } : undefined}>
      <div className="card" data-att-srv-kiosk="1" style={{ padding: 14 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}><Fingerprint size={16} /> {'كشك الحضور'} — {(roster && roster.branchName) || branchName || branchId}</div>
            <div style={{ fontSize: 12, color: 'var(--muted, #888)' }}>{'يتحقق الخادم من الرقم ويسجّل الوقت — الجهاز لا يحفظ أي رقم'}</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm gh" onClick={load} disabled={busy}><RefreshCw size={13} />{'تحديث'}</button>
            {onLogout && <button className="btn sm gh" onClick={onLogout}><LogOut size={13} />{'خروج'}</button>}
          </div>
        </div>
      </div>

      {offline && (
        <div className="card" role="alert" data-att-offline="1" style={{ marginTop: 10, padding: 18, textAlign: 'center', border: '2px solid var(--rose, #c0392b)' }}>
          <WifiOff size={28} />
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{ATT_OFFLINE_MSG}</div>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>{'لا تُسجَّل البصمة دون اتصال — يُدخلها مدير الفرع يدويًا بسبب.'}</div>
          <button className="btn sm pri" style={{ marginTop: 10 }} onClick={load}><RefreshCw size={13} />{'إعادة المحاولة'}</button>
        </div>
      )}
      {err && !offline && <div className="card" role="alert" style={{ marginTop: 10, padding: 12 }}>{err}</div>}
      {msg && <div className="card" role="status" data-att-msg={msg.ok ? 'ok' : 'no'} style={{ marginTop: 10, padding: 12, fontWeight: 700, color: msg.ok ? 'var(--mint, #1e8e5a)' : 'var(--rose, #c0392b)' }}>{msg.ok && <Check size={14} />} {msg.text}</div>}

      {!offline && roster && !emp && (
        <div className="card" style={{ marginTop: 10, padding: 12 }}>
          <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <QrCode size={15} />
            <input className="inp" style={{ flex: 1, minWidth: 200 }} value={scan} placeholder={'امسح بطاقة الحضور بالماسح (ثم أدخل الرقم)'}
              onChange={e => setScan(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') onScan(scan); }} aria-label={'بطاقة الحضور'} />
          </div>
          {roster.emps.length === 0 ? <div className="empty">{'لا موظفين نشطين في هذا الفرع'}</div> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
              {roster.emps.map(e => (
                <button key={e.id} className="btn" data-emp={e.id} style={{ minHeight: 64, flexDirection: 'column', alignItems: 'stretch' }} onClick={() => { setEmp(e); setBadge(null); setPin(''); setMsg(null); }}>
                  <span style={{ fontWeight: 800 }}>{e.name || e.id}</span>
                  <span style={{ fontSize: 11.5, opacity: .8 }}>{e.last ? ((e.last.type === 'in' ? 'حاضر منذ ' : 'انصرف ') + hhmm(e.last.at)) : 'لا تسجيل اليوم'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!offline && emp && !ask && (
        <div className="card" style={{ marginTop: 10, padding: 16, maxWidth: 420, marginInline: 'auto' }}>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 6 }}>{emp.name}</div>
          {badge && <div style={{ fontSize: 12, marginBottom: 6 }}><QrCode size={12} /> {'البطاقة مقروءة — يلزم الرقم معها'}</div>}
          <input ref={pinRef} className="inp" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} aria-label={'رقم الحضور (6 أرقام)'}
            placeholder={'رقم الحضور (6 أرقام)'} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={e => { if (e.key === 'Enter') send(); }}
            style={{ fontSize: 22, letterSpacing: 6, textAlign: 'center' }} />
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <button className="btn pri" style={{ flex: 1 }} disabled={busy || pin.length !== 6} onClick={() => send()}>{busy ? 'جارٍ التحقق…' : 'تسجيل'}</button>
            <button className="btn gh" onClick={reset} disabled={busy}>{'إلغاء'}</button>
          </div>
        </div>
      )}

      {!offline && emp && ask && (
        <div className="card" data-att-ask="1" style={{ marginTop: 10, padding: 16, maxWidth: 460, marginInline: 'auto' }}>
          <div style={{ fontWeight: 800 }}>{emp.name}</div>
          <div style={{ margin: '8px 0' }}>{'لديك دخول مفتوح منذ'} {ask.ageH} {'ساعة. هل هذا خروج للوردية المفتوحة أم بدء وردية جديدة؟'}</div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn pri" disabled={busy} onClick={() => send('close')}>{'خروج للوردية المفتوحة'}</button>
            <button className="btn" disabled={busy} onClick={() => send('new')}>{'وردية جديدة'}</button>
            <button className="btn gh" disabled={busy} onClick={reset}>{'إلغاء'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
