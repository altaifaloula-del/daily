/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useEffect, useRef } from 'react';
import { Fingerprint, ShieldCheck, Clock, Camera, Lock, Trash2, QrCode, Check } from 'lucide-react';
import { Field, Modal, ROLES, arDT, escH, haversineMeters, nowISO, openDocWin, qrSvg, sha, uid, pinMake, pinCheck, pinLockLeft, pinFail, pinOk, pinLockMsg } from '../../App.jsx';
import { tbCss, tenantBrand } from '../../App.jsx';   // v56.0 ألوان مستندات المنشأة
import { attDay, attToday, attNextType, attKioskPlan, attLongOuts, hrCentralOf, hrDelHeld, hrDelHeldFn } from '../../App.jsx';   // v56.83 قرارا المالك (3) اليوم المحلي و(4) لا حذف بعد ترحيل رواتب الشهر أو تجميده
import { InfoNote } from '../ui/InfoTip.jsx';
import { HR_PIN_WRITERS } from '../../App.jsx';
import { attSrvOn, attSrvApi, attHold, attGoneOf, attPastHidOf } from '../../App.jsx';
import { attAdminKioskTest } from '../../att-srv.js';
import { XCircle, AlertTriangle } from 'lucide-react';   // v56.341 (R1 م2): الحضور عبر الخادم للفرع المفعّل (platform/attmode)
import { AttKioskSrv } from './AttKioskSrv.jsx';
import { AttSrvPanel } from './AttSrvPanel.jsx';
import { attFixOk } from '../../att-srv.js';   // v56.274 (HR-07): من يضبط الأرقام = القواعد [ROLES:HRPIN]
import { attGeoOn, attGeoConsentOf, ATT_GEO_NOTICE } from '../../att-geo-consent.js';   // v56.230 إشعار وموافقة الموقع (org.uiCfg.attGeo، مطفأ افتراضيًا)   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

export function Attendance({ org, ops, me, myBranches, commit, say }) {
  const isCashier = me.role === 'cashier';
  const pinWriter = HR_PIN_WRITERS.includes(me.role);   // v56.274 (HR-07، قرار المالك 2026-12-14): القائمة نفسها في قواعد Firestore — اليوم = كل من له الحضور ما عدا الكاشير
  const events = ops.attendanceEvents || [];
  const pinRecOf = (empId) => ((ops.hrPins || []).find(p => p.employeeId === empId)) || null;
  const pinHashOf = (empId) => (pinRecOf(empId) || {}).pinHash || '';
  const badgeHashOf = (empId) => (pinRecOf(empId) || {}).badgeHash || '';
  const branches = myBranches || [];

  const [view, setView] = useState('kiosk');
  const [branchId, setBranchId] = useState((branches[0] || {}).id || '');
  useEffect(() => {
    if (!branches.find(b => b.id === branchId)) setBranchId((branches[0] || {}).id || '');
  }, [branches, branchId]);
  const branch = branches.find(b => b.id === branchId) || null;

  const emps = (org.employees || []).filter(e => e.isActive !== false && branch && e.branchId === branch.id);
  // v56.341 (R1 م2): الفرع المفعّل — البصمة والأرقام والتصحيح عبر الخادم؛ غير المفعّل كما كان حرفيًا
  const srv = branch ? attSrvOn(branch.id) : null;
  const scopeAll = (ROLES[me.role] || {}).scope === 'all';
  const srvFixOk = (b) => attFixOk({ active: true, role: me.role, scope: scopeAll ? 'all' : 'branch', branchId: me.branchId || '', branchIds: me.allowedBranchIds || [] }, b, me.role === 'system_admin');
  // D6 (الجولة 2): الإلغاء بسبب داخل نافذة وحقل (لا window.prompt) — السبب 3 أحرف على الأقل بخطأ ظاهر بجانب الحقل
  const [voidFor, setVoidFor] = useState(null); const [voidWhy, setVoidWhy] = useState(''); const [voidErr, setVoidErr] = useState(''); const [voidBusy, setVoidBusy] = useState(false);
  const srvVoid = (ev) => { setVoidFor(ev); setVoidWhy(''); setVoidErr(''); };
  const srvVoidGo = async () => {
    const why = String(voidWhy || '').trim(); if (why.length < 3) return setVoidErr('السبب إلزامي لإلغاء حدث حضور (3 أحرف على الأقل)');
    setVoidBusy(true); const r = await attSrvApi('void', { id: voidFor.id, reason: why }); setVoidBusy(false);
    if (!r.ok) return setVoidErr(r.why || 'تعذّر الإلغاء');
    setVoidFor(null); say('أُلغي الحدث عبر الخادم وسُجّل السبب');
  };
  // ش6 وش5/م3: تنبيه ظاهر لمدير الفرع والمركز — أحداث من لقطة التفعيل تغيّرت أو حُذفت في ملف الفرع، أو تعذّرت قراءة الوضع/الأحداث
  const gone = branch && srv ? attGoneOf(branch.id) : 0, hold = branch ? attHold(branch.id) : '';
  const seeAlerts = srvFixOk(branch ? branch.id : '') || scopeAll;
  const pastHid = branch && !srv && !hold ? attPastHidOf(branch.id) : 0;   // الجولة 6: فرع أُطفئ بعد تفعيل — أحداث في ملفه داخل فترة التفعيل ليست في لقطتها (مستبعدة من الرواتب، باقية في الملف)

  // v56.83 (قرار المالك 3): إقران الانصراف بالدخول المفتوح ولو من اليوم السابق — دخول مفتوح خلال 16 ساعة ⇒ «انصراف» (ورديات ما بعد منتصف الليل)
  const nextType = (empId) => attNextType(events, empId);

  // --- كشك تسجيل الحضور ---
  const [pinFor, setPinFor] = useState(null);
  const [pinVal, setPinVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [geoAsk, setGeoAsk] = useState(null);   // v56.230: { emp, via, forced } بانتظار اختيار الموظف

  // v24.1: تسجيل الحدث نفسه مشترك بين مسار PIN ومسار بطاقة QR
  const recordEvent = async (emp, via, forced, consent) => {
    // v56.230: المفتاح مفعّل ولم يُسأل الموظف بعد ⇒ الإشعار أولًا (لا تسجيل حتى يختار)
    const geoOn = attGeoOn(org); const prior = geoOn ? attGeoConsentOf(events, emp.id) : undefined;
    if (geoOn && consent === undefined && prior === undefined) { setBusy(false); setGeoAsk({ emp, via, forced }); return; }
    const geoOk = !geoOn || (consent !== undefined ? consent : prior) === true;
    const type = forced || nextType(emp.id);
    const rec = {
      id: uid('att'), branchId: branch.id, branchName: branch.name, employeeId: emp.id, employeeName: emp.name,
      type, at: nowISO(), via: via || 'pin', recordedBy: me.id, recordedByName: me.name,
      lat: null, lng: null, distanceMeters: null, withinGeofence: null,
      ...(geoOn ? { geoConsent: geoOk } : {})   // v56.230: اختيار الموظف محفوظ على السجل نفسه
    };
    const finish = async (pos) => {
      if (pos) {
        rec.lat = +pos.coords.latitude.toFixed(6);
        rec.lng = +pos.coords.longitude.toFixed(6);
        if (branch.geofence && branch.geofence.lat !== '' && branch.geofence.lat != null) {
          rec.distanceMeters = haversineMeters(rec.lat, rec.lng, branch.geofence.lat, branch.geofence.lng);
          rec.withinGeofence = rec.distanceMeters <= (branch.geofence.radiusMeters || 100);
        }
      }
      const ok = await commit(d => ({ ...d, attendanceEvents: [rec, ...(d.attendanceEvents || [])] }), {
        actionType: 'update', targetType: 'attendance', targetId: rec.id, branchName: branch.name,
        title: (type === 'in' ? 'تسجيل حضور موظف' : 'تسجيل انصراف موظف') + (via === 'badge' ? ' (بطاقة QR)' : ''),
        details: emp.name + (rec.withinGeofence === false ? ' — خارج نطاق الفرع (' + rec.distanceMeters + 'م)' : '')
      });
      setBusy(false); setPinFor(null); setPinVal('');
      if (ok) say((type === 'in' ? 'سُجِّل الحضور' : 'سُجِّل الانصراف') + ' — ' + emp.name + ' ✓' +
        (rec.withinGeofence === false ? ' (تنبيه: خارج نطاق الفرع)' : ''));
    };
    if (geoOk && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => finish(pos), () => finish(null), { timeout: 8000 });
    } else finish(null);
  };
  const doCheck = async () => {
    if (!pinFor || !branch || busy) return;
    if (!/^\d{4,6}$/.test(pinVal)) return say('أدخل رقم PIN المكوّن من 4 إلى 6 أرقام', 'no');
    const lk = pinLockLeft('emp:' + pinFor.id); if (lk) { setPinVal(''); return say(pinLockMsg(lk), 'no'); }   // v56.255 (HR-07)
    setBusy(true);
    if (!pinHashOf(pinFor.id) || !(await pinCheck(pinVal, pinHashOf(pinFor.id)))) {
      setBusy(false); setPinVal(''); const m = pinHashOf(pinFor.id) ? pinFail('emp:' + pinFor.id) : 0;
      return say(m ? pinLockMsg(m) : 'رقم PIN غير صحيح', 'no');
    }
    pinOk('emp:' + pinFor.id);
    await decideAndRecord(pinFor, 'pin');
  };
  // v56.83 (قرار المالك — قبول بتحذير): دخول مفتوح أقدم من 12 ساعة ⇒ يختار الموظف «خروج للوردية المفتوحة» أو «وردية جديدة» (يكسر سلسلة الانصراف المنسي)
  const [askFor, setAskFor] = useState(null);   // { emp, via, ageH }
  // (مراجعة التصميم 6): الإلغاء الآمن يأخذ التركيز، والإغلاق (إلغاء/Esc/اختيار) يعيده لما فتح الحوار، وحصر Tab داخل هذا الحوار وحده
  const openerRef = useRef(null);
  const closeAsk = () => { setAskFor(null); const o = openerRef.current; setTimeout(() => { try { if (o && o.isConnected) o.focus(); } catch { } }, 0); };
  useEffect(() => { if (!askFor) return;
    const onTab = (e) => { if (e.key !== 'Tab') return; const box = document.querySelector('[data-att-ask]'), m = box && box.closest('.modal'); if (!m) return;
      const F = [...m.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')]; if (!F.length) return;
      const i = F.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? F.length - 1 : i - 1) : (i === -1 || i === F.length - 1 ? 0 : i + 1); e.preventDefault(); F[n].focus(); };
    window.addEventListener('keydown', onTab); return () => window.removeEventListener('keydown', onTab); }, [askFor]);
  const decideAndRecord = async (emp, via) => {
    const pl = attKioskPlan(events, emp.id);
    if (pl.ask) { if (!openerRef.current || !openerRef.current.isConnected) openerRef.current = document.activeElement; setBusy(false); setPinFor(null); setPinVal(''); setAskFor({ emp, via, ageH: pl.ageH }); return; }
    await recordEvent(emp, via, pl.type);
  };
  const answerAsk = async (type) => { const a = askFor; if (!a || busy) return; closeAsk(); setBusy(true); await recordEvent(a.emp, a.via, type); };

  // --- v24.1: بطاقة QR الشخصية للموظف — يمسحها جهاز الفرع (كاميرا أو ماسح USB) بدل كتابة PIN ---
  const [scanBuf, setScanBuf] = useState('');
  const handleBadge = async (raw) => {
    if (!branch || busy) return;
    const t = String(raw || '').trim();
    setScanBuf('');
    const m = t.match(/^ATT:([^:]+):(.+)$/);
    if (!m) return say('رمز غير معروف — ليست بطاقة حضور صالحة', 'no');
    const emp = emps.find(e => e.id === m[1]);
    if (!emp) return say('البطاقة لموظف ليس ضمن هذا الفرع', 'no');
    setBusy(true);
    const h = await sha(m[2]);
    if (!badgeHashOf(emp.id) || badgeHashOf(emp.id) !== h) { setBusy(false); return say('بطاقة ملغاة أو غير صالحة — أعد إصدارها من مدير الفرع', 'no'); }
    await decideAndRecord(emp, 'badge');
  };
  const [cam, setCam] = useState(false);
  const videoRef = useRef(null); const streamRef = useRef(null); const rafRef = useRef(0);
  const stopCam = () => {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafRef.current);
    try { ((streamRef.current && streamRef.current.getTracks()) || []).forEach(t => t.stop()); } catch { }
    streamRef.current = null; setCam(false);
  };
  const loadJsQR = () => new Promise((res, rej) => {
    if (window.jsQR) return res(window.jsQR);
    const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
    sc.onload = () => res(window.jsQR); sc.onerror = () => rej(new Error('jsqr')); document.head.appendChild(sc);
  });
  const startCam = async () => {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return say('المتصفح لا يدعم الكاميرا — استخدم ماسح USB أو رقم PIN', 'no');
    setCam(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      const v = videoRef.current; if (!v) { stopCam(); return; }
      v.srcObject = stream; await v.play();
      let detector = null;
      if ('BarcodeDetector' in window) { try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { detector = null; } }
      let jsQR = null;
      if (!detector) { try { jsQR = await loadJsQR(); } catch { stopCam(); return say('تعذّر تحميل قارئ QR — تحقّق من الاتصال أو استخدم ماسح USB / رقم PIN', 'no'); } }
      const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let lastTry = 0;
      const tick = async () => {
        if (!streamRef.current) return;
        const now = Date.now();
        if (now - lastTry > 250 && v.readyState >= 2) {
          lastTry = now; let text = '';
          try {
            if (detector) { const codes = await detector.detect(v); text = ((codes || [])[0] || {}).rawValue || ''; }
            else { canvas.width = v.videoWidth; canvas.height = v.videoHeight; ctx.drawImage(v, 0, 0); const img = ctx.getImageData(0, 0, canvas.width, canvas.height); const r = jsQR(img.data, img.width, img.height); text = r ? r.data : ''; }
          } catch { }
          if (text) { stopCam(); handleBadge(text); return; }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) { stopCam(); say('تعذّر فتح الكاميرا — اسمح بالوصول للكاميرا أو استخدم ماسح USB / رقم PIN', 'no'); }
  };
  useEffect(() => () => stopCam(), []); // eslint-disable-line

  // --- ضبط أرقام PIN للموظفين ---
  const [pinSetFor, setPinSetFor] = useState(null);
  const [np1, setNp1] = useState('');
  const [np2, setNp2] = useState('');
  const savePin = async () => {
    if (!pinSetFor) return;
    if (!/^\d{4,6}$/.test(np1)) return say('رقم PIN يجب أن يكون 4 إلى 6 أرقام', 'no');
    if (np1 !== np2) return say('رقما PIN غير متطابقين', 'no');
    const hash = await pinMake(np1);   // v56.255 (HR-07): ملح لكل رقم + PBKDF2
    if (await commit(d => { const prev = (d.hrPins || []).find(p => p.employeeId === pinSetFor.id) || {}; return { ...d, hrPins: [...(d.hrPins || []).filter(p => p.employeeId !== pinSetFor.id), { id: prev.id || uid('pin'), branchId: pinSetFor.branchId, employeeId: pinSetFor.id, badgeHash: prev.badgeHash || '', pinHash: hash, updatedAt: nowISO() }] }; },
      { actionType: 'update', targetType: 'user_account', targetId: pinSetFor.id, title: 'ضبط رقم PIN للحضور', details: pinSetFor.name }) === false) return;
    say('حُفظ رقم PIN ✓');
    setPinSetFor(null); setNp1(''); setNp2('');
  };
  const clearPin = async (e) => {
    if (!window.confirm('إلغاء رقم PIN الحالي لـ«' + e.name + '»؟ لن يستطيع تسجيل حضوره حتى يُضبط رقم جديد.')) return;
    if (await commit(d => ({ ...d, hrPins: (d.hrPins || []).map(p => p.employeeId === e.id ? { ...p, pinHash: '', updatedAt: nowISO() } : p).filter(p => p.pinHash || p.badgeHash) }),
      { actionType: 'update', targetType: 'user_account', targetId: e.id, title: 'إلغاء رقم PIN للحضور', details: e.name }) === false) return;
    say('أُلغي رقم PIN ✓');
  };
  // v24.1: إصدار/تجديد بطاقة QR — السرّ يُطبع مرة واحدة على البطاقة ولا يُخزَّن إلا مُجزَّأً في مستند الفرع؛ التجديد يُلغي البطاقة السابقة
  const issueBadge = async (e) => {
    if (badgeHashOf(e.id) && !window.confirm('إصدار بطاقة جديدة لـ«' + e.name + '»؟ البطاقة الحالية ستتوقف فورًا عن العمل.')) return;
    const w = openDocWin('width=520,height=720');   // تُفتح قبل أي انتظار كي لا يحجبها المتصفح
    // v27.13: النافذة لا تبقى فارغة أبدًا — رسالة فورية، ثم البطاقة أو سبب الفشل صريحًا
    const showMsg = (msg, err) => { try { if (w) { w.document.open(); w.document.write('<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>بطاقة حضور</title></head><body style="font-family:Tahoma,sans-serif;padding:28px;text-align:center;font-size:14px;color:' + (err ? '#b00' : '#333') + '">' + escH(msg) + '</body></html>'); w.document.close(); } } catch (_) { } };
    if (w) showMsg('جارٍ إصدار البطاقة…');
    try {
      const secret = uid('b').slice(2) + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
      const hash = await sha(secret);
      const ok = await commit(d => { const prev = (d.hrPins || []).find(p => p.employeeId === e.id) || {}; return { ...d, hrPins: [...(d.hrPins || []).filter(p => p.employeeId !== e.id), { id: prev.id || uid('pin'), branchId: e.branchId, employeeId: e.id, pinHash: prev.pinHash || '', badgeHash: hash, badgeIssuedAt: nowISO(), updatedAt: nowISO() }] }; },
        { actionType: 'update', targetType: 'user_account', targetId: e.id, branchName: branch ? branch.name : '', title: 'إصدار بطاقة QR للحضور', details: e.name });
      if (!ok) { showMsg('تعذّر حفظ البطاقة — تحقّق من الصلاحية أو الاتصال ثم أعِد المحاولة.', true); say('تعذّر إصدار البطاقة — لم تُحفظ', 'no'); return; }
      const payload = 'ATT:' + e.id + ':' + secret;
      const co = (org.company || {}).name || '';
      const svg = qrSvg(payload, { ecl: 2, px: 240 });
      const html = '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>بطاقة حضور — ' + escH(e.name) + '</title>' +
        '<style>' + tbCss(tenantBrand(org)) + 'body{font-family:Tahoma,sans-serif;margin:0;padding:24px;display:flex;justify-content:center}.card{width:320px;border:2px solid var(--tb-p,#1F2A37);border-radius:14px;padding:18px;text-align:center}' +
        '.co{font-size:12px;color:var(--tb-p,#1F2A37);font-weight:700}.nm{font-size:20px;font-weight:800;margin:8px 0 2px}.br{font-size:12px;color:#666;margin-bottom:10px}.code{font-family:monospace;font-size:9px;color:#888;word-break:break-all;margin-top:8px;direction:ltr}.hint{font-size:10.5px;color:#666;margin-top:8px}@media print{body{padding:0}}</style></head><body><div class="card">' +
        '<div class="co">' + escH(co) + '</div><div class="nm">' + escH(e.name) + '</div><div class="br">' + escH(branch ? branch.name : '') + ' · بطاقة حضور</div>' +
        (svg || '<div style="color:#b00;font-size:12px">تعذّر توليد رمز QR — استخدم الرمز النصّي أدناه.</div>') + '<div class="code">' + escH(payload) + '</div><div class="hint">امسح البطاقة على جهاز الفرع لتسجيل الحضور/الانصراف. البطاقة شخصية — لا تُعِرها لأحد.</div></div></body></html>';
      if (w) { w.document.open(); w.document.write(html); w.document.close(); } else say('اسمح بالنوافذ المنبثقة لطباعة البطاقة', 'no');
      say('صدرت بطاقة QR لـ' + e.name + ' ✓');
    } catch (err) {
      showMsg('تعذّر إصدار البطاقة: ' + (err && err.message ? err.message : 'خطأ غير متوقع'), true);
      say('تعذّر إصدار البطاقة: ' + (err && err.message ? err.message : 'خطأ غير متوقع'), 'no');
    }
  };

  // --- v26.1: حذف حدث حضور خاطئ (مدير الفرع/المركز) — بسبب موثَّق في سجل التدقيق ---
  const canFixLog = me.role === 'branch_manager' || (ROLES[me.role] || {}).scope === 'all';
  const delEvent = async (ev) => {
    const held = hrDelHeld(org, ops, 'attendanceEvents', ev, hrCentralOf(org)); if (held) return say(held, 'no');   // v56.83 (قرار المالك 4)
    const reason = window.prompt('سبب حذف حدث «' + (ev.type === 'in' ? 'حضور' : 'انصراف') + '» لـ' + ev.employeeName + ' (' + arDT(ev.at) + ')؟');
    if (reason == null) return;
    if (!String(reason).trim()) return say('السبب إلزامي لحذف حدث حضور', 'no');
    const ok = await commit(d => ({ ...d, attendanceEvents: (d.attendanceEvents || []).filter(x => x.id !== ev.id) }),
      { actionType: 'delete', targetType: 'attendance', targetId: ev.id, branchName: ev.branchName, title: 'حذف حدث حضور', details: ev.employeeName + ' · ' + (ev.type === 'in' ? 'حضور' : 'انصراف') + ' · ' + arDT(ev.at) + ' — السبب: ' + String(reason).trim() });
    if (ok) say('حُذف الحدث وسُجِّل السبب في التدقيق');
  };
  // --- سجل الحضور ---
  const [logBranch, setLogBranch] = useState('');
  const [logEmp, setLogEmp] = useState('');
  // v56.87 (إصلاح v56.83): الافتراضي يوم الرياض كالمرشح (attDay) — today() بيوم الجهاز كان يخفي أحداث 00:00–03:00 بالرياض على جهاز بتوقيت آخر
  const [logFrom, setLogFrom] = useState(attToday());
  const [logTo, setLogTo] = useState(attToday());
  const branchIds = branches.map(b => b.id);
  const heldOf = hrDelHeldFn(org, ops, hrCentralOf(org));   // v56.83: مخزّن بالشهر لصفوف السجل
  const longOf = attLongOuts(events);   // v56.83: انصراف يُغلق وردية أطول من 12 ساعة ⇒ «للمراجعة»
  const logRows = events
    .filter(ev => branchIds.includes(ev.branchId))
    .filter(ev => !logBranch || ev.branchId === logBranch)
    .filter(ev => !logEmp || ev.employeeId === logEmp)
    .filter(ev => (!logFrom || attDay(ev.at) >= logFrom) && (!logTo || attDay(ev.at) <= logTo))   // v56.83: اليوم المحلي
    .sort((a, b) => (a.at < b.at ? 1 : -1));

  if (!branch && branches.length === 0) {
    return <div className="card"><div className="empty">لا يوجد فرع مُسند لحسابك — راجع مسؤول النظام.</div></div>;
  }

  return (
    <div className="grid" style={{ gap: 12 }}>
      {!isCashier && (
        <div className="card" style={{ padding: '8px 12px' }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button className={'btn sm' + (view === 'kiosk' ? ' pri' : ' gh')} onClick={() => setView('kiosk')}><Fingerprint size={13} />تسجيل حضور/انصراف</button>
              {pinWriter && <button className={'btn sm' + (view === 'pin' ? ' pri' : ' gh')} onClick={() => setView('pin')}><ShieldCheck size={13} />أرقام PIN</button>}
              <button className={'btn sm' + (view === 'log' ? ' pri' : ' gh')} onClick={() => setView('log')}><Clock size={13} />سجل الحضور</button>
            </div>
            {branches.length > 1 && (
              <select className="inp sel" style={{ width: 180 }} value={branchId} onChange={e => setBranchId(e.target.value)}>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
          </div>
        </div>
      )}

      {hold && <div className="card" role="alert" data-att-hold style={{ padding: 12, border: '1px solid var(--rose)', color: 'var(--rose)', fontWeight: 700 }}><XCircle size={15} /> {hold}</div>}
      {gone > 0 && seeAlerts && <div className="card" role="alert" data-att-pre-gone style={{ padding: 12, border: '1px solid var(--rose)' }}>
        <b style={{ color: 'var(--rose)' }}><AlertTriangle size={15} /> {'تنبيه: أحداث حضور من قبل التفعيل تغيّرت أو حُذفت في ملف الفرع'}</b>
        <div style={{ fontSize: 12.5, marginTop: 4 }}><span>{'عدد الأحداث:'}</span> <span className="num">{gone}</span> — <span>{'لا تدخل الرواتب (تُستبعد) — راجعها مع المركز.'}</span></div></div>}
      {pastHid > 0 && seeAlerts && <div className="card" role="alert" data-att-past-hid style={{ padding: 12, border: '1px solid var(--rose)' }}>
        <b style={{ color: 'var(--rose)' }}><AlertTriangle size={15} /> {'تنبيه: أحداث حضور في ملف الفرع داخل فترة تفعيل الحضور عبر الخادم أُضيفت أو عُدّلت بعد التفعيل'}</b>
        <div style={{ fontSize: 12.5, marginTop: 4 }}><span>{'عدد الأحداث:'}</span> <span className="num">{pastHid}</span> — <span>{'لا تدخل الرواتب (تُستبعد) وتبقى في الملف كما هي — راجعها مع المركز.'}</span></div></div>}
      {view === 'kiosk' && branch && srv && (me.role === 'system_admin' && attAdminKioskTest(org)
        ? <AttKioskSrv branchId={branch.id} branchName={branch.name} testMode />
        : <div className="card" data-att-kiosk-only style={{ padding: 16 }}>
            <div className="card-t" style={{ marginBottom: 6 }}><Fingerprint size={15} color="var(--brass)" />{'تسجيل الحضور — '}{branch.name}</div>
            <div className="note">{'الحضور في هذا الفرع يُسجَّل من جهاز «كشك الحضور» المخصص للفرع فقط (حساب الكشك) — لا من حسابات الموظفين. عند انقطاع الاتصال يُدخله مدير الفرع يدويًا مع ذكر السبب من «أرقام PIN».'}</div>
          </div>)}
      {view === 'kiosk' && branch && !srv && (
        <div className="card">
          <div className="card-t" style={{ marginBottom: 4 }}><Fingerprint size={15} color="var(--brass)" />تسجيل الحضور — {branch.name}</div>
          <div className="note" style={{ marginBottom: 10 }}>امسح بطاقة QR الخاصة بك (بالكاميرا أو بماسح USB)، أو اختر اسمك ثم أدخل رقم PIN — يُحدَّد الحضور أو الانصراف تلقائيًا.</div>
          <div className="card" style={{ marginBottom: 12, padding: 12, border: '1px solid var(--frame-o)' }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <Field label="مسح بطاقة QR (ماسح USB أو لصق الرمز)" style={{ flex: 1, minWidth: 220 }}>
                <input className="inp" autoFocus value={scanBuf} onChange={e => setScanBuf(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') handleBadge(scanBuf); }} placeholder="وجّه الماسح للبطاقة…" />
              </Field>
              <button className="btn pri" disabled={busy} onClick={startCam}><Camera size={14} />فتح الكاميرا</button>
            </div>
          </div>
          <div className="grid g3">
            {emps.map(e => {
              const nt = nextType(e.id);
              return (
                <button key={e.id} className="card" style={{ padding: 12, textAlign: 'center', cursor: 'pointer', border: '1px solid var(--frame-o)' }}
                  onClick={(ev) => { openerRef.current = ev.currentTarget; setPinFor(e); setPinVal(''); }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{e.name}</div>
                  <div style={{ marginTop: 6 }}>
                    <span className={'badge ' + (nt === 'in' ? 'b-mint' : 'b-amber')}>{nt === 'in' ? 'تسجيل حضور' : 'تسجيل انصراف'}</span>
                  </div>
                  {!pinHashOf(e.id) && !badgeHashOf(e.id) && <div style={{ fontSize: 9.5, color: 'var(--rose)', marginTop: 4 }}>لا يوجد رقم PIN ولا بطاقة — راجع مدير الفرع</div>}
                </button>
              );
            })}
            {emps.length === 0 && <div className="empty">لا يوجد موظفون في هذا الفرع بعد — أضِفهم من «البيانات الرئيسية».</div>}
          </div>
        </div>
      )}

      {view === 'pin' && pinWriter && branch && (srv || me.role === 'system_admin') && <AttSrvPanel org={org} me={me} branch={branch} srv={srv} say={say} scopeAll={scopeAll} />}
      {view === 'pin' && pinWriter && !srv && (
        <div className="card">
          <div className="card-t" style={{ marginBottom: 6 }}><ShieldCheck size={15} color="var(--brass)" />أرقام PIN للحضور</div>
          <InfoNote t="أرقام PIN للحضور" className="note" style={{ marginBottom: 10 }}>رقم PIN من 4 إلى 6 أرقام، أو بطاقة QR شخصية تُطبع ويمسحها جهاز الفرع — كلاهما لتسجيل الحضور من جهاز الفرع فقط، لا لتسجيل الدخول للنظام. إعادة إصدار البطاقة تُلغي السابقة فورًا.</InfoNote>
          <div className="tw">
            <table className="tb">
              <thead><tr><th>الموظف</th><th>PIN</th><th>بطاقة QR</th><th /></tr></thead>
              <tbody>
                {emps.map(e => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 600, fontSize: 12.5 }}>{e.name}</td>
                    <td>{pinHashOf(e.id) ? <span className="badge b-mint">مُفعَّل</span> : <span className="badge b-dim">غير مُفعَّل</span>}</td>
                    <td>{badgeHashOf(e.id) ? <span className="badge b-mint">صادرة</span> : <span className="badge b-dim">لا توجد</span>}</td>
                    <td>
                      <div className="row" style={{ gap: 5, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button className="btn sm gh" onClick={() => { setPinSetFor(e); setNp1(''); setNp2(''); }}><Lock size={13} />{pinHashOf(e.id) ? 'إعادة ضبط' : 'ضبط رقم PIN'}</button>
                        {pinHashOf(e.id) && <button className="btn sm gh" onClick={() => clearPin(e)}><Trash2 size={13} />إلغاء</button>}
                        <button className="btn sm gh" onClick={() => issueBadge(e)}><QrCode size={13} />{badgeHashOf(e.id) ? 'إعادة إصدار البطاقة' : 'بطاقة QR'}</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {emps.length === 0 && <tr><td colSpan={4}><div className="empty">لا يوجد موظفون في هذا الفرع بعد.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'log' && !isCashier && (
        <div className="card">
          <div className="card-t" style={{ marginBottom: 10 }}><Clock size={15} color="var(--brass)" />سجل الحضور</div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            {branches.length > 1 && (
              <select className="inp sel" style={{ width: 160 }} value={logBranch} onChange={e => setLogBranch(e.target.value)}>
                <option value="">كل الفروع</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
            <select className="inp sel" style={{ width: 160 }} value={logEmp} onChange={e => setLogEmp(e.target.value)}>
              <option value="">كل الموظفين</option>
              {(org.employees || []).filter(e => branchIds.includes(e.branchId)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <input className="inp" type="date" style={{ width: 140 }} value={logFrom} onChange={e => setLogFrom(e.target.value)} />
            <input className="inp" type="date" style={{ width: 140 }} value={logTo} onChange={e => setLogTo(e.target.value)} />
          </div>
          <div className="tw">
            <table className="tb">
              <thead><tr><th>الوقت</th><th>الموظف</th><th>الفرع</th><th>النوع</th><th>الطريقة</th><th>الموقع</th>{canFixLog && <th />}</tr></thead>
              <tbody>
                {logRows.map(ev => (
                  <tr key={ev.id}>
                    <td style={{ fontSize: 12 }}>{arDT(ev.at)}</td>
                    <td style={{ fontWeight: 600, fontSize: 12.5 }}>{ev.employeeName}</td>
                    <td style={{ fontSize: 12 }}>{ev.branchName}</td>
                    <td><span className={'badge ' + (ev.type === 'in' ? 'b-mint' : 'b-amber')}>{ev.type === 'in' ? 'حضور' : 'انصراف'}</span>{longOf.has(ev) && <span className="badge b-rose" style={{ marginInlineStart: 6 }} title={'وردية ' + (Math.round(longOf.get(ev) / 6) / 10) + ' ساعة — أطول من 12 ساعة'} data-att-review>{'للمراجعة · ' + (Math.round(longOf.get(ev) / 6) / 10) + ' س'}</span>}</td>
                    <td>{ev.srv ? (ev.manual ? <><span className="badge b-amber" data-att-manual={ev.id}>{'يدوي'}</span><div data-att-reason={ev.id} style={{ fontSize: 11.5, marginTop: 3 }}><span>{'السبب:'}</span> <span data-noi18n>{ev.reason || '—'}</span></div></> : <span className="badge b-mint">{ev.via === 'badge' ? 'بطاقة + رقم (خادم)' : 'رقم (خادم)'}</span>)
                      : <><span className="badge b-dim">{ev.via === 'badge' ? 'بطاقة QR' : 'PIN'}</span>{ev.pre && <span className="badge b-dim" data-att-pre={ev.id} title={'سُجّل قبل تفعيل التحقق في الخادم'} style={{ marginInlineStart: 4 }}>{'قبل التحقق'}</span>}</>}</td>
                    <td>
                      {ev.withinGeofence === true && <span className="badge b-mint">ضمن النطاق</span>}
                      {ev.withinGeofence === false && <span className="badge b-rose">خارج النطاق ({ev.distanceMeters}م)</span>}
                      {ev.withinGeofence == null && <span className="badge b-dim">—</span>}
                    </td>
                    {canFixLog && (ev.srv || ev.pre) && <td>{ev.srv && srvFixOk(ev.branchId) ? <button className="btn sm gh" style={{ minHeight: 44, minWidth: 44 }} title={'إلغاء بسبب (عبر الخادم)'} aria-label={'إلغاء بسبب (عبر الخادم)'} data-att-void={ev.id} onClick={() => srvVoid(ev)}><Trash2 size={13} /></button> : <span className="badge b-dim">—</span>}</td>}
                    {canFixLog && !ev.srv && !ev.pre && <td>{(() => { const held = heldOf('attendanceEvents', ev); return <button className="btn sm gh" style={{ minHeight: 44, minWidth: 44, ...(held ? { opacity: 0.45, cursor: 'not-allowed' } : {}) }} title={held || 'حذف حدث خاطئ'} aria-label={held || 'حذف حدث خاطئ'} aria-disabled={held ? 'true' : undefined} data-att-del={ev.id} onClick={() => delEvent(ev)}><Trash2 size={13} /></button>; })()}</td>}
                  </tr>
                ))}
                {logRows.length === 0 && <tr><td colSpan={canFixLog ? 7 : 6}><div className="empty">لا توجد سجلات حضور ضمن هذه الفلاتر.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {geoAsk && (
        <Modal title={'تسجيل الموقع — ' + geoAsk.emp.name} icon={ShieldCheck} onClose={() => setGeoAsk(null)}
          foot={<><button className="btn pri" data-attgeo-yes style={{ minHeight: 44 }} onClick={() => { const a = geoAsk; setGeoAsk(null); setBusy(true); recordEvent(a.emp, a.via, a.forced, true); }}><Check size={14} />أوافق</button>
            <button className="btn gh" data-attgeo-no style={{ minHeight: 44 }} onClick={() => { const a = geoAsk; setGeoAsk(null); setBusy(true); recordEvent(a.emp, a.via, a.forced, false); }}>لا أوافق — سجّل بلا موقع</button></>}>
          <p data-attgeo-notice style={{ fontSize: 13.5, lineHeight: 1.8, margin: 0 }}>{ATT_GEO_NOTICE}</p>
        </Modal>
      )}
      {cam && (
        <Modal title="مسح بطاقة QR" icon={Camera} onClose={stopCam} foot={<button className="btn gh" onClick={stopCam}>إغلاق</button>}>
          <div style={{ textAlign: 'center' }}>
            <video ref={videoRef} playsInline muted style={{ width: '100%', maxWidth: 380, borderRadius: 12, background: '#000' }} />
            <div className="note" style={{ marginTop: 8 }}>وجّه الكاميرا نحو بطاقة الموظف — يُسجَّل الحضور فور قراءتها.</div>
          </div>
        </Modal>
      )}
      {pinFor && (
        <Modal title={'تسجيل ' + (nextType(pinFor.id) === 'in' ? 'حضور' : 'انصراف') + ' — ' + pinFor.name} icon={Fingerprint} onClose={() => { setPinFor(null); setPinVal(''); }}
          foot={<>
            <button className="btn gh" onClick={() => { setPinFor(null); setPinVal(''); }}>إلغاء</button>
            <button className="btn pri" disabled={busy} onClick={doCheck}><Check size={14} />{busy ? 'جارٍ...' : 'تأكيد'}</button>
          </>}>
          {(() => { const pl = attKioskPlan(events, pinFor.id); return <div className={'note ' + (pl.type === 'in' ? 'ok' : 'warn')} style={{ marginBottom: 10, fontSize: 15, fontWeight: 700 }} data-att-kind={pl.type}>
            {pl.type === 'in' ? 'سيُسجَّل: دخول' : 'سيُسجَّل: خروج'}{pl.ask ? <div style={{ fontSize: 12, fontWeight: 400, marginTop: 4 }}>{'الوردية المفتوحة منذ ' + pl.ageH + ' ساعة — ستختار بعد التأكيد'}</div> : null}</div>; })()}
          <Field label="رقم PIN">
            <input className="inp" type="password" inputMode="numeric" maxLength={6} autoFocus value={pinVal}
              onChange={e => setPinVal(e.target.value.replace(/\D/g, ''))}
              onKeyDown={e => { if (e.key === 'Enter') doCheck(); }} placeholder="••••" />
          </Field>
        </Modal>
      )}

      {voidFor && (
        <Modal title={'إلغاء حدث حضور بسبب (عبر الخادم)'} icon={Trash2} onClose={() => { if (!voidBusy) setVoidFor(null); }}
          foot={<><button className="btn gh" style={{ minHeight: 44 }} onClick={() => setVoidFor(null)} disabled={voidBusy}>{'إلغاء'}</button>
            <button className="btn pri" style={{ minHeight: 44 }} data-att-void-ok disabled={voidBusy} onClick={srvVoidGo}><Trash2 size={14} />{'إلغاء الحدث'}</button></>}>
          <div data-att-void-form="1" style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 13 }}><span className={'badge ' + (voidFor.type === 'in' ? 'b-mint' : 'b-amber')}>{voidFor.type === 'in' ? 'حضور' : 'انصراف'}</span> <span data-noi18n>{voidFor.employeeName}</span> · <span className="num">{arDT(voidFor.at)}</span></div>
            <div className="note">{'إلغاء ظاهر — لا حذف. يبقى الحدث في السجل ملغًى مع السبب واسمك.'}</div>
            <Field label="سبب الإلغاء (إلزامي)"><input className="inp" autoFocus value={voidWhy} maxLength={300} aria-invalid={voidErr ? 'true' : undefined} aria-describedby="att-void-err"
              onChange={e => { setVoidErr(''); setVoidWhy(e.target.value); }} onKeyDown={e => { if (e.key === 'Enter') srvVoidGo(); }} /></Field>
            {voidErr && <div id="att-void-err" role="alert" data-att-void-err style={{ color: 'var(--rose)', fontWeight: 700, fontSize: 12.5 }}><XCircle size={14} /> {voidErr}</div>}
          </div>
        </Modal>
      )}
      {askFor && (
        <Modal title="تسجيل خروج للوردية المفتوحة أم بدء وردية جديدة؟" icon={Clock} onClose={closeAsk}
          foot={<button className="btn gh" style={{ minHeight: 44 }} autoFocus onClick={closeAsk} data-att-ask-cancel>إلغاء</button>}>
          <div data-att-ask style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 13 }}>{askFor.emp.name + ' — لديه دخول مفتوح منذ ' + askFor.ageH + ' ساعة (أكثر من 12 ساعة).'}</div>
            <button className="btn" style={{ minHeight: 44 }} disabled={busy} data-att-ask-out onClick={() => answerAsk('out')}>تسجيل خروج للوردية المفتوحة</button>
            <button className="btn pri" style={{ minHeight: 44 }} disabled={busy} data-att-ask-in onClick={() => answerAsk('in')}>بدء وردية جديدة (دخول)</button>
          </div>
        </Modal>
      )}
      {pinSetFor && (
        <Modal title={'ضبط رقم PIN — ' + pinSetFor.name} icon={Lock} onClose={() => setPinSetFor(null)}
          foot={<>
            <button className="btn gh" onClick={() => setPinSetFor(null)}>إلغاء</button>
            <button className="btn pri" onClick={savePin}><Check size={14} />حفظ</button>
          </>}>
          <div className="grid" style={{ gap: 10 }}>
            <Field label="رقم PIN الجديد (4-6 أرقام)">
              <input className="inp" type="password" inputMode="numeric" maxLength={6} autoFocus value={np1} onChange={e => setNp1(e.target.value.replace(/\D/g, ''))} placeholder="••••" />
            </Field>
            <Field label="تأكيد رقم PIN">
              <input className="inp" type="password" inputMode="numeric" maxLength={6} value={np2} onChange={e => setNp2(e.target.value.replace(/\D/g, ''))} placeholder="••••" />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
