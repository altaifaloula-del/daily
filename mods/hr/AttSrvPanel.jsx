/* v56.341 — R1 المرحلة 2 (قرارات المالك 2026-12-16/17): إدارة الحضور عبر الخادم لفرع واحد.
   • أرقام الحضور (6 أرقام) وبطاقات QR تُضبط عبر الخادم — لا تُحفظ ولا تُقرأ في أي جهاز. إعادة تعيين كل أرقام الفرع شرط للتفعيل.
   • التفعيل/الإطفاء لمسؤول النظام بالخطوتين (الخادم يفحص الشروط ويكتب platform/attmode).
   • الإدخال اليدوي والإلغاء: مدير الفرع والإدارة (أدوار vo) بسبب إلزامي عبر الخادم؛ يحترم تجميد الشهر.
   • التنبيهات: المحاولات الخاطئة والقفل وفك القفل لمدير الفرع والمركز. فك القفل: مدير الفرع والإدارة ولا أحد لنفسه (قرار المالك 2026-12-17، org.attSrv.unlockRoles).
   الجولة 3: على الجوال (≤640) تظهر حالة الرقم («مقفل»/«يلزم الضبط») تحت اسم الموظف بلا تمرير أفقي.
   الجولة 2 (التصميم): تأكيد الإصدار والإطفاء في نافذة بدل window.confirm (D6)، ألوان الثيم بلا قيم ثابتة (D7)، ترجمة سياقية (D5). */
import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Lock, QrCode, Unlock, Power, Plus, AlertTriangle, RefreshCw, Check, XCircle } from 'lucide-react';
import { isEn } from '../../i18n.js';
import { Modal, Field, attSrvApi, escH, openDocWin, qrSvg, tbCss, tenantBrand, arDT } from '../../App.jsx';
import { attPinErr, attFixOk, attPinWriterOk, attUnlockOk } from '../../att-srv.js';

const newIdem = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const KIND_AR = { fail: 'رقم خاطئ', lock: 'قفل مؤقت', hard: 'قفل يومي', cap: 'محاولات كثيرة من جهاز', unlock: 'فك قفل', signmatch: 'رقم حضور مرفوض لمطابقته رقم التوقيع', signlock: 'ضبط رقم موظف رقمُ توقيعه مقفل', cfg: 'تغيّرت إعدادات الحضور عبر الخادم' };
const memOf = (me, all) => ({ active: true, role: me.role, scope: all ? 'all' : 'branch', branchId: me.branchId || '', branchIds: me.allowedBranchIds || [], employeeId: me.employeeId || '' });   // للعرض فقط — الخادم يفرض من العضوية

export function AttSrvPanel({ org, me, branch, srv, say, scopeAll, api }) {
  const call = api || attSrvApi;
  const M = memOf(me, scopeAll);
  const isAdm = me.role === 'system_admin';
  const canPins = attPinWriterOk(M, branch.id, isAdm), canFix = attFixOk(M, branch.id, isAdm), canUnlock = attUnlockOk(M, branch.id, isAdm, org);
  const [rows, setRows] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pinFor, setPinFor] = useState(null); const [p1, setP1] = useState(''); const [p2, setP2] = useState('');
  const [fix, setFix] = useState(null);   // { employeeId, type, at, reason }
  const [ask, setAsk] = useState(null);   // D6: { kind: 'badge'|'off', e? } — تأكيد داخل نافذة
  const [fixErr, setFixErr] = useState('');
  const emps = (org.employees || []).filter(e => e && e.isActive !== false && e.branchId === branch.id);

  const load = useCallback(async () => {
    if (canPins) { const r = await call('pins', { branchId: branch.id }); setRows(r.ok ? r.rows || [] : { err: r.why }); }
    if (canFix && srv) { const a = await call('alerts', { branchId: branch.id }); setAlerts(a.ok ? a.rows || [] : { err: a.why }); }
  }, [branch.id, canPins, canFix, srv, call]);
  useEffect(() => { load(); }, [load]);

  const savePin = async () => {
    const e = attPinErr(p1); if (e) return say(e, 'no'); if (p1 !== p2) return say('الرقمان غير متطابقين', 'no');
    setBusy(true); const r = await call('pin', { branchId: branch.id, employeeId: pinFor.id, pin: p1 }); setBusy(false);
    if (!r.ok) return say(r.why || 'تعذّر الحفظ', 'no');
    say('حُفظ رقم الحضور في الخادم ✓'); setPinFor(null); setP1(''); setP2(''); load();
  };
  const badge = async (e) => {
    setAsk(null);
    const w = openDocWin('width=520,height=720');
    const r = await call('badge', { branchId: branch.id, employeeId: e.id });
    if (!r.ok) { try { if (w) w.close(); } catch { } return say(r.why || 'تعذّر الإصدار', 'no'); }
    const svg = qrSvg(r.payload, { ecl: 2, px: 240 }); const co = (org.company || {}).name || '';
    const html = '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>بطاقة حضور</title><style>' + tbCss(tenantBrand(org)) + 'body{font-family:Tahoma,sans-serif;margin:0;padding:24px;display:flex;justify-content:center}.card{width:320px;border:2px solid var(--tb-p,#1F2A37);border-radius:14px;padding:18px;text-align:center}.nm{font-size:20px;font-weight:800;margin:8px 0}.hint{font-size:10.5px;color:#666;margin-top:8px}</style></head><body><div class="card"><div>' + escH(co) + '</div><div class="nm">' + escH(e.name) + '</div><div>' + escH(branch.name) + '</div>' + (svg || '') + '<div class="hint">امسح البطاقة ثم أدخل رقم الحضور — البطاقة وحدها لا تكفي. البطاقة شخصية.</div></div></body></html>';
    if (w) { w.document.open(); w.document.write(html); w.document.close(); } else say('اسمح بالنوافذ المنبثقة لطباعة البطاقة', 'no');
    say('صدرت البطاقة ✓'); load();
  };
  const unlock = async (e) => { const r = await call('unlock', { branchId: branch.id, employeeId: e.employeeId }); if (!r.ok) return say(r.why || 'تعذّر فك القفل', 'no'); say('فُكّ القفل ✓'); load(); };
  const mode = async (on) => {
    setAsk(null); setBusy(true); const r = await call('mode', { branchId: branch.id, on, ...(on ? {} : { ack: true }) }); setBusy(false);
    if (!r.ok) return say(r.why || 'تعذّر', 'no');
    say(on ? 'فُعّل الحضور عبر الخادم للفرع ✓ — أعد تحميل الصفحة على أجهزة الفرع' : 'أُطفئ الحضور عبر الخادم للفرع');
    setTimeout(() => { try { window.location.reload(); } catch { } }, 1200);
  };
  const saveFix = async () => {
    const f = fix || {}; const why = String(f.reason || '').trim();
    if (!f.employeeId) return setFixErr('اختر الموظف'); if (!f.at) return setFixErr('حدد الوقت'); if (why.length < 3) return setFixErr('السبب إلزامي (3 أحرف على الأقل)');
    setFixErr('');
    const at = new Date(f.at + ':00+03:00').toISOString();
    setBusy(true); const r = await call('fix', { branchId: branch.id, employeeId: f.employeeId, type: f.type || 'in', at, reason: why, idem: newIdem() }); setBusy(false);
    if (!r.ok) { setFixErr(r.why || 'تعذّر الحفظ'); return say(r.why || 'تعذّر الحفظ', 'no'); }
    say('سُجّل الإدخال اليدوي عبر الخادم ✓ (يظهر «يدوي»)'); setFix(null);
  };
  const missing = Array.isArray(rows) ? rows.filter(r => !r.pin).length : null;

  return (
    <div className="card" data-att-srv-panel="1">
      <div className="card-t" style={{ marginBottom: 6 }}><ShieldCheck size={15} color="var(--brass)" />{'الحضور عبر الخادم'} — {branch.name}</div>
      <div className="note" style={{ marginBottom: 10 }}>
        {srv ? <span className="badge b-mint">{'مفعّل منذ'} {arDT(new Date(srv.at).toISOString())}</span> : <span className="badge b-dim">{'غير مفعّل لهذا الفرع'}</span>}
        {' '}{'الرقم 6 أرقام يُحفظ في الخادم وحده؛ الخادم يحدد الحضور أو الانصراف ووقته؛ دقيقتان على الأقل بين بصمتين. لا بصمة دون اتصال.'}
      </div>

      {canPins && (
        <div className="tw" style={{ marginBottom: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
            <b>{'أرقام الحضور في الخادم'}</b>
            <button className="btn sm gh" style={{ minHeight: 44 }} onClick={load}><RefreshCw size={13} />{'تحديث'}</button>
          </div>
          {rows && rows.err ? <div className="note warn">{rows.err}</div> : (
            <><style>{'@media (min-width:641px){[data-att-srv-panel] .att-srv-st{display:none}}@media (max-width:640px){[data-att-srv-panel] .att-srv-c{display:none}}'}</style>
            <table className="tb">
              <thead><tr><th>{'الموظف'}</th><th className="att-srv-c" data-noi18n>{isEn() ? 'PIN' : 'الرقم'}</th><th className="att-srv-c">{'البطاقة'}</th><th className="att-srv-c">{'الحالة'}</th></tr></thead>
              <tbody>
                {(rows || []).map(r => { const e = emps.find(x => x.id === r.employeeId) || { id: r.employeeId, name: r.name };
                  return (
                    <tr key={r.employeeId}>
                      <td style={{ fontWeight: 600 }}><span data-noi18n>{r.name}</span>
                        {/* الأزرار تحت الاسم (لا عمود أخير يخرج عن الشاشة على الجوال) */}
                        <div className="row" style={{ gap: 5, flexWrap: 'wrap', marginTop: 6, fontWeight: 400 }}>
                        <button className="btn sm gh" style={{ minHeight: 44 }} data-att-pin-set={r.employeeId} onClick={() => { setPinFor(e); setP1(''); setP2(''); }}><Lock size={13} />{r.pin ? 'إعادة تعيين' : 'ضبط الرقم'}</button>
                        {r.pin && <button className="btn sm gh" style={{ minHeight: 44 }} data-att-badge={r.employeeId} onClick={() => setAsk({ kind: 'badge', e })}><QrCode size={13} />{r.badge ? 'بطاقة جديدة' : 'بطاقة QR'}</button>}
                        {r.locked && canUnlock && attUnlockOk(M, branch.id, isAdm, org, me.email, e) && <button className="btn sm gh" style={{ minHeight: 44 }} onClick={() => unlock(r)}><Unlock size={13} />{'فك القفل'}</button>}
                        </div>
                        {/* الجولة 3: الحالة تحت الاسم على الجوال (الأعمدة الأخرى تُخفى ≤640) */}
                        <div className="att-srv-st row" data-att-st={r.employeeId} style={{ gap: 5, flexWrap: 'wrap', marginTop: 6, fontWeight: 400 }}>
                          {r.locked && <span className="badge b-rose">{'مقفل'}</span>}
                          {!r.pin && <span className="badge b-rose">{'يلزم الضبط'}</span>}
                          {r.pin && !r.locked && <span className="badge b-mint">{'مضبوط'}</span>}
                          {r.badge && <span className="badge b-mint">{'بطاقة صادرة'}</span>}
                        </div></td>
                      <td className="att-srv-c">{r.pin ? <span className="badge b-mint">{'مضبوط'}</span> : <span className="badge b-rose">{'يلزم الضبط'}</span>}</td>
                      <td className="att-srv-c">{r.badge ? <span className="badge b-mint">{'صادرة'}</span> : <span className="badge b-dim">{'لا توجد'}</span>}</td>
                      <td className="att-srv-c">{r.locked ? <span className="badge b-rose">{'مقفل'}</span> : <span className="badge b-dim">—</span>}</td>
                    </tr>); })}
                {Array.isArray(rows) && rows.length === 0 && <tr><td colSpan={4}><div className="empty">{'لا موظفين نشطين في هذا الفرع'}</div></td></tr>}
              </tbody>
            </table></>
          )}
        </div>
      )}

      {isAdm && (
        <div className="card" style={{ padding: 10, marginBottom: 10, border: '1px solid var(--frame-o)' }}>
          <b>{'التفعيل (مسؤول النظام بالتحقق بخطوتين)'}</b>
          <div className="note" style={{ margin: '6px 0' }}>{'شروط التفعيل يفحصها الخادم: رفع الإصدار الإلزامي، ورقم خادمي لكل موظف نشط (إعادة تعيين إلزامية)، وحذف الأرقام والبطاقات القديمة المقروءة من الأجهزة. السجل التاريخي يبقى في ملف الفرع للقراءة «قبل التحقق».'}
            {missing != null && missing > 0 && <span className="badge b-rose" style={{ marginInlineStart: 6 }}>{'بلا رقم'}: {missing}</span>}</div>
          <div className="note" style={{ margin: '0 0 6px' }}>{'التفعيل والإطفاء في أول يوم من الشهر فقط (بتوقيت الرياض)، ويشترطان مفتاح ATT_SRV_KEY على الخادم.'}</div>
          {srv ? <button className="btn sm gh" style={{ minHeight: 44 }} disabled={busy} data-att-mode-off onClick={() => setAsk({ kind: 'off' })}><Power size={13} />{'إطفاء للفرع'}</button>
            : <button className="btn sm pri" style={{ minHeight: 44 }} disabled={busy} data-att-mode-on onClick={() => mode(true)}><Power size={13} />{'تفعيل للفرع'}</button>}
        </div>
      )}

      {srv && canFix && (
        <div className="row" style={{ gap: 8, marginBottom: 10 }}>
          <button className="btn sm pri" style={{ minHeight: 44 }} data-att-fix-open onClick={() => { setFixErr(''); setFix({ employeeId: '', type: 'in', at: '', reason: '' }); }}><Plus size={13} />{'إدخال يدوي مع ذكر السبب'}</button>
          <span className="note" style={{ margin: 0 }}>{'للموظف المقفل أو عند انقطاع الاتصال — يظهر «يدوي» في الرواتب.'}</span>
        </div>
      )}

      {srv && canFix && Array.isArray(alerts) && alerts.length > 0 && (
        <div className="card" style={{ padding: 10, border: '1px solid var(--rose)' }} data-att-alerts="1">
          <b><AlertTriangle size={13} /> {'تنبيهات المحاولات الخاطئة (آخر 7 أيام)'}</b>
          <ul style={{ margin: '6px 0 0', paddingInlineStart: 18, fontSize: 12.5 }}>
            {alerts.slice(0, 20).map((a, i) => <li key={i}>{arDT(a.at)} — {KIND_AR[a.kind] || a.kind}{a.emp ? ' — ' + ((emps.find(x => x.id === a.emp) || {}).name || a.emp) : ''}</li>)}
          </ul>
        </div>
      )}

      {pinFor && (
        <Modal title={'رقم الحضور — ' + pinFor.name} icon={Lock} onClose={() => setPinFor(null)}
          foot={<><button className="btn gh" onClick={() => setPinFor(null)}>{'إلغاء'}</button><button className="btn pri" disabled={busy} onClick={savePin}><Check size={14} />{'حفظ في الخادم'}</button></>}>
          <div className="grid" style={{ gap: 10 }}>
            <Field label="الرقم الجديد (6 أرقام)"><input className="inp" type="password" inputMode="numeric" maxLength={6} autoFocus value={p1} onChange={e => setP1(e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="تأكيد الرقم"><input className="inp" type="password" inputMode="numeric" maxLength={6} value={p2} onChange={e => setP2(e.target.value.replace(/\D/g, ''))} /></Field>
          </div>
        </Modal>
      )}
      {fix && (
        <Modal title="إدخال حضور يدوي (عبر الخادم)" icon={Plus} onClose={() => setFix(null)}
          foot={<><button className="btn gh" onClick={() => setFix(null)}>{'إلغاء'}</button><button className="btn pri" disabled={busy} data-att-fix-save onClick={saveFix}><Check size={14} />{'حفظ'}</button></>}>
          <div className="grid" style={{ gap: 10 }} data-att-fix-form="1">
            <Field label="الموظف"><select className="inp sel" value={fix.employeeId} onChange={e => setFix({ ...fix, employeeId: e.target.value })}>
              <option value="">{'— اختر —'}</option>{emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
            <Field label="النوع"><select className="inp sel" data-noi18n value={fix.type} onChange={e => setFix({ ...fix, type: e.target.value })}><option value="in">{isEn() ? 'Check-in' : 'حضور'}</option><option value="out">{isEn() ? 'Check-out' : 'انصراف'}</option></select></Field>
            <Field label="الوقت (توقيت الرياض)"><input className="inp" type="datetime-local" value={fix.at} onChange={e => setFix({ ...fix, at: e.target.value })} /></Field>
            <Field label="السبب (إلزامي)"><input className="inp" value={fix.reason} maxLength={300} aria-invalid={fixErr ? 'true' : undefined} aria-describedby="att-fix-err" onChange={e => { setFixErr(''); setFix({ ...fix, reason: e.target.value }); }} /></Field>
            {fixErr && <div id="att-fix-err" role="alert" data-att-fix-err style={{ color: 'var(--rose)', fontWeight: 700, fontSize: 12.5 }}><XCircle size={14} /> {fixErr}</div>}
          </div>
        </Modal>
      )}
      {ask && ask.kind === 'badge' && (
        <Modal title={'إصدار بطاقة حضور جديدة'} icon={QrCode} onClose={() => setAsk(null)}
          foot={<><button className="btn gh" style={{ minHeight: 44 }} autoFocus onClick={() => setAsk(null)}>{'إلغاء'}</button><button className="btn pri" style={{ minHeight: 44 }} data-att-badge-ok onClick={() => badge(ask.e)}><QrCode size={14} />{'إصدار البطاقة'}</button></>}>
          <div data-att-badge-ask="1">{'إصدار بطاقة جديدة لـ«' + ask.e.name + '»؟ البطاقة السابقة تتوقف فورًا، والبطاقة تعمل مع الرقم لا وحدها.'}</div>
        </Modal>
      )}
      {ask && ask.kind === 'off' && (
        <Modal title={'إطفاء الحضور عبر الخادم لهذا الفرع'} icon={Power} onClose={() => setAsk(null)}
          foot={<><button className="btn gh" style={{ minHeight: 44 }} autoFocus onClick={() => setAsk(null)}>{'إلغاء'}</button><button className="btn pri" style={{ minHeight: 44 }} data-att-off-ok onClick={() => mode(false)}><Power size={14} />{'إطفاء'}</button></>}>
          <div className="note warn">{'إطفاء الحضور عبر الخادم لهذا الفرع؟ تعود الأجهزة لملف الفرع، وتبقى أحداث الخادم لفترة التفعيل ظاهرة في الرواتب للقراءة فقط، ولا يُحسب ما كُتب في ملف الفرع أثناء التفعيل خارج لقطته.'}</div>
        </Modal>
      )}
    </div>
  );
}
