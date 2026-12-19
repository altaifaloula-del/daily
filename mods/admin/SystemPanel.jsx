/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useRef, useEffect } from 'react';
import { cloud, KEYS, bfKey, kb, authApi } from '../../storage';
import { Settings, Check, Clock, HardDrive, Download, ShieldCheck, Upload, X, ShieldAlert, RefreshCw, Trash2, FileBarChart, Building2, Lock, FileText, Database, ChevronLeft, ChevronRight } from 'lucide-react';
import { TX } from '../../i18n';
import { spNavOn } from '../../settings-hub.js';   // v56.380 التبويب بأقسام (org.uiCfg.sysNav=false يعيد الصفحة الواحدة)
import { CloseAlertsCard } from './CloseAlertsCard.jsx';
import { SubscriptionCard } from './SubscriptionCard.jsx';
import { AutomationCard } from './AutomationCard.jsx';
import { TenantBranding } from './TenantBranding.jsx';   // v56.0 الهوية التجارية للمنشأة
import { HrPiiPermCard } from './HrPiiPermCard.jsx';
import { HrPiiModeCard } from './HrPiiModeCard.jsx';   // v56.263 (H4)
import { hrpMode } from '../../hr-pii.js';
import { CloudHealth, Field, MfaPolicyCard, Modal, NationalAddressFields, PhotoField, ROLES, fmtNA, isoD, lockedThru, money, naClean, naErr, naHas, nowISO, periodLocked, snapAll, snapPut, today, uid, verifyBackup, logAudit, isMzbk, mzbkDecrypt, dtLocal } from '../../App.jsx';
import { SodCtlCard } from './SodCtlCard.jsx';   // v56.130
import { DocNoCard } from './DocNoCard.jsx';   // v56.144
import { finImmutOn, pinBranchesOf } from '../../App.jsx';   // v56.79 قرار المالك O1
import { trReceivedOf, trDeleteBlock, TR_DEL_MSG } from '../../App.jsx';   // v56.78 (قرار المالك «ممنوع على الجميع»): لا حذف ولا أرشفة لإغلاق استُلم توريده
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

export function SystemPanel({ org, ops, me, commit, commitOrg, say, orgExtra }) {
  const [hist, setHist] = useState({ closings: [] });
  const [working, setWorking] = useState(false);
  const [c, setC] = useState(() => ({ ...(org.company || {}) }));
  const fileRef = useRef();
  const set = (k, v) => setC(p => ({ ...p, [k]: v }));

  useEffect(() => {
    (async () => {
      const h = await cloud.get(KEYS.hist, { closings: [] });
      setHist(h && Array.isArray(h.closings) ? h : { closings: [] });
    })();
  }, []);

  const cutoff = (() => { const d = new Date(); d.setDate(d.getDate() - 90); return isoD(d); })();
  const oldOnes = (ops.closings || []).filter(x => x.date < cutoff && !trDeleteBlock(ops.transfers, x.id));   // v56.78: المستلم توريده لا يُؤرشف (المسار موقوف أصلًا)

  const archiveOld = async () => {
    // v28.1: موقوفة — كانت تُخرج إيرادات الإغلاقات المؤرشفة من الدفاتر وتحذف ما يزيد عن 800 إغلاق
    return say('أرشفة الإغلاقات موقوفة مؤقتًا لأنها تُخرج إيرادات الفترات السابقة من الدفاتر. بياناتك باقية كما هي.', 'no');
    // eslint-disable-next-line no-unreachable
    if (oldOnes.length === 0) return say('لا توجد إغلاقات أقدم من 90 يوماً', 'no');
    setWorking(true);
    try {
      const cur = await cloud.get(KEYS.hist, { closings: [] });
      const prev = (cur && Array.isArray(cur.closings)) ? cur.closings : [];
      const ids = oldOnes.map(x => x.id);
      const okStore = await cloud.set(KEYS.hist, { closings: [...oldOnes, ...prev].slice(0, 800), updatedAt: nowISO() });
      if (!okStore) { setWorking(false); return say('تعذّر حفظ الأرشيف — أعد المحاولة', 'no'); }
      if (await commit(d => ({
        ...d,
        closings: (d.closings || []).filter(x => x.date >= cutoff),
        transfers: (d.transfers || []).filter(t => !ids.includes(t.closingId))
      }), {
        actionType: 'update', targetType: 'system_settings', targetId: 'archive',
        title: 'أرشف إغلاقات قديمة', details: `${oldOnes.length} إغلاق أقدم من ${cutoff}`
      }) === false) { setWorking(false); return; }   // v56.129: الأرشيف حُفظ لكن الإغلاقات لم تُزل من الملف — لا «تمت الأرشفة»
      const after = await cloud.get(KEYS.hist, { closings: [] });
      setHist(after && Array.isArray(after.closings) ? after : { closings: [] });
      say(`تمت أرشفة ${oldOnes.length} إغلاق — بيانات التشغيل أصبحت أخف`);
    } catch { say('تعذّرت الأرشفة — أعد المحاولة', 'no'); }
    setWorking(false);
  };

  // v29.2 — حذف كل بيانات الإغلاق اليومي (لمسؤول النظام فقط): الإغلاقات + توريداتها + تنبيهاتها
  //   + صور توثيقها في أرشيف المستندات + أرشيف الإغلاقات القديم. قبل الحذف: لقطة أمان محلية
  //   وملف تنزيل بكل ما سيُحذف (قابل للرجوع إليه). القيود المحاسبية للإغلاقات مشتقّة حسابيًا فتزول معها.
  const isSysAdmin = !!ROLES[me.role]?.admin;
  const [wipe, setWipe] = useState({ open: false, text: '', busy: false, done: null });
  // v34.17: اختيار الفرع — حذف إغلاقات فرع واحد أو كل الفروع
  const [wBr, setWBr] = useState('all');
  const wBrName = wBr === 'all' ? 'كل الفروع' : (((org.branches || []).find(b => b.id === wBr)) || { name: wBr }).name;
  // v56.78 (قرار المالك «ممنوع على الجميع»): الإغلاق الذي استُلم توريده يُستثنى من الحذف الجماعي ويُبلَّغ عنه — يبقى هو وتوريده
  const wAll = (ops.closings || []).filter(c => wBr === 'all' || c.branchId === wBr);
  const wHeld = wAll.filter(c => trReceivedOf(ops.transfers, c.id).length > 0);
  const wClosings = wAll.filter(c => !wHeld.includes(c));
  const wIds = new Set(wClosings.map(x => x.id));
  const wTransfers = (ops.transfers || []).filter(t => t.closingId && wIds.has(t.closingId));
  const wNotes = (ops.notifications || []).filter(n => n.closingId && wIds.has(n.closingId));
  const wLocked = wClosings.filter(x => periodLocked(org, x.date));
  const WIPE_WORD = 'احذف الإغلاقات';
  const wipeClosings = async () => {
    if (!isSysAdmin) return say('هذا الإجراء لمسؤول النظام فقط', 'no');
    if (wipe.text.trim() !== WIPE_WORD) return say('اكتب «' + WIPE_WORD + '» للتأكيد', 'no');
    if (wLocked.length) return say('يوجد ' + wLocked.length + ' إغلاق في فترة مقفلة — افتح الفترة أولًا من «الإقفال الشهري»', 'no');
    setWipe(w => ({ ...w, busy: true }));
    try {
      // 1) أرشيف المستندات: صور توثيق الإغلاقات في مستند كل فرع + المركز
      const bIds = wBr === 'all' ? [...(org.branches || []).map(b => b.id), 'hq'] : [wBr];
      const arch = {};
      for (const b of bIds) {
        const doc = await cloud.get(bfKey(b), { items: [] });
        const items = (doc && Array.isArray(doc.items)) ? doc.items : [];
        const gone = items.filter(it => (it.closingId && wIds.has(it.closingId)) || (it.source === 'closing' && (wBr === 'all' || it.branchId === wBr)));
        if (gone.length) arch[b] = { keep: items.filter(it => !gone.includes(it)), gone };
      }
      const h = await cloud.get(KEYS.hist, { closings: [] });
      const histAll = (h && Array.isArray(h.closings)) ? h.closings : [];
      const histClosings = histAll.filter(c => wBr === 'all' || c.branchId === wBr);
      // 2) ملف بكل ما سيُحذف + لقطة أمان محلية — قبل أي كتابة
      const removed = { meta: { app: 'rms8', kind: 'deleted-closings', at: nowISO(), by: me?.name || '' },
        closings: wClosings, transfers: wTransfers, notifications: wNotes, histClosings,
        archive: Object.fromEntries(Object.entries(arch).map(([b, v]) => [b, v.gone])) };
      try {
        const blob = new Blob([JSON.stringify(removed)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a');
        a.href = url; a.download = 'الإغلاقات-المحذوفة-' + (wBr === 'all' ? 'كل-الفروع' : wBrName.replace(/\s+/g, '-')) + '-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch { }
      try { await snapPut('pre-wipe-closings-' + nowISO().slice(0, 19).replace(/[:T]/g, '-'), { at: nowISO(), by: me?.name || '', org, ops, preWipe: true }); } catch { }
      // 3) الحذف من بيانات التشغيل (مستندات الفروع) — كتابة موجَّهة عبر البوابة المركزية
      const ok = await commit(d => ({
        ...d,
        closings: (d.closings || []).filter(c => !wIds.has(c.id) || trReceivedOf(d.transfers, c.id).length > 0),   // v56.78: لا يُحذف ما استُلم توريده (على أحدث نسخة أيضًا)
        transfers: (d.transfers || []).filter(t => !(t.closingId && wIds.has(t.closingId) && !trReceivedOf(d.transfers, t.closingId).length)),
        notifications: (d.notifications || []).filter(n => !(n.closingId && wIds.has(n.closingId)))
      }), { actionType: 'delete', targetType: 'daily_closing', targetId: 'all', need: 'edit',
        title: 'حذف بيانات الإغلاق اليومي — ' + wBrName, details: wBrName + ' · ' + wClosings.length + ' إغلاق · ' + wTransfers.length + ' توريد · ' + wNotes.length + ' تنبيه' });
      if (!ok) { setWipe(w => ({ ...w, busy: false })); return; }
      // 4) الأرشيف وأرشيف الإغلاقات القديم
      let archDone = 0, archFail = 0;
      for (const [b, v] of Object.entries(arch)) {
        if (await cloud.set(bfKey(b), { items: v.keep })) archDone += v.gone.length; else archFail++;
      }
      let histOk = true;
      const histKeep = histAll.filter(c => !histClosings.includes(c));
      if (histClosings.length) histOk = !!(await cloud.set(KEYS.hist, { closings: histKeep, updatedAt: nowISO() }));
      if (histOk) setHist({ closings: histKeep });
      setWipe({ open: false, text: '', busy: false, done: { closings: wClosings.length, transfers: wTransfers.length, notes: wNotes.length, archDone, archFail, hist: histOk ? histClosings.length : -1 } });
      say((archFail || !histOk ? 'حُذفت الإغلاقات — بقيت أجزاء من الأرشيف لم تُحذف، أعد المحاولة' : 'حُذفت بيانات الإغلاق اليومي — ' + wBrName + ' ✓') + (wHeld.length ? ' — واستُثني ' + wHeld.length + ' إغلاق استُلم توريده' : ''));
    } catch (e) {
      setWipe(w => ({ ...w, busy: false }));
      say('تعذّر الحذف — لم يكتمل، تحقق من الاتصال وأعد المحاولة', 'no');
    }
  };

  // v29.8 — حذف كل البيانات المحاسبية (لمسؤول النظام فقط) تمهيدًا لإعادة الرفع من جديد:
  //   الإغلاقات وتوريداتها وتنبيهاتها وصورها · فواتير الموردين · السدادات · القيود اليدوية والمستوردة ·
  //   أوامر الصرف · تسويات التطبيقات · التسويات البنكية · الأرصدة الافتتاحية · قيد إقفال السنة · دفعات ميزان (تُعلَّم ملغاة).
  //   الرواتب والسلف اختيارية. يبقى: الشركة والفروع والمستخدمون والموظفون والموردون ودليل الحسابات والأصول والمخزون والإعدادات.
  const [acWipe, setAcWipe] = useState({ open: false, text: '', busy: false, payroll: false, done: null });
  const AC_WORD = 'احذف البيانات المحاسبية';
  const acCols = ['invoices', 'closingInvPays', 'journalManual', 'disbursements', 'appSettlements', 'bankRecs'];
  const acPayCols = ['ledgerEntries', 'advances'];
  const acCount = (k) => (ops[k] || []).length;
  const acAllTransfers = ops.transfers || [];
  const acObLines = ((org.openingBalances || {}).lines || []).filter(l => (l.debit || 0) || (l.credit || 0)).length;
  const acLockedNow = lockedThru(org);
  const wipeAccounting = async () => {
    if (!isSysAdmin) return say('هذا الإجراء لمسؤول النظام فقط', 'no');
    if (acWipe.text.trim() !== AC_WORD) return say('اكتب «' + AC_WORD + '» للتأكيد', 'no');
    // v56.79 (O1): الأداة تحذف سجلات ثابتة بعد إنشائها (السداد المركزي، التسويات، دفتر الرواتب، السلف) — مفعّلًا يرفضها الحارس المركزي؛ نُبلغ قبل البدء
    if (finImmutOn(org)) return say('إعادة التهيئة المحاسبية تحذف سجلات ثابتة بعد إنشائها (قرار المالك) — أطفئ «ثبات السجلات المالية» من صيانة النظام أولًا بقرار موثّق', 'no');
    if (acLockedNow) return say('الفترات مقفلة حتى ' + acLockedNow + ' — افتح الإقفال أولًا من المحاسبة ← الإقفال (فتح موثّق)، ثم أعد المحاولة', 'no');
    setAcWipe(w => ({ ...w, busy: true }));
    try {
      const cols = [...acCols, ...(acWipe.payroll ? acPayCols : [])];
      // 1) صور توثيق الإغلاقات في الأرشيف + أرشيف الإغلاقات القديم (كما في أداة حذف الإغلاقات)
      const bIds = [...(org.branches || []).map(b => b.id), 'hq'];
      const arch = {};
      for (const b of bIds) {
        const doc = await cloud.get(bfKey(b), { items: [] });
        const items = (doc && Array.isArray(doc.items)) ? doc.items : [];
        const gone = items.filter(it => it.source === 'closing' || (it.closingId && wIds.has(it.closingId)));
        if (gone.length) arch[b] = { keep: items.filter(it => !gone.includes(it)), gone };
      }
      const h = await cloud.get(KEYS.hist, { closings: [] });
      const histClosings = (h && Array.isArray(h.closings)) ? h.closings : [];
      // 2) ملف بكل ما سيُحذف + لقطة أمان محلية — قبل أي كتابة
      const removed = { meta: { app: 'rms8', kind: 'deleted-accounting', at: nowISO(), by: me?.name || '', payroll: !!acWipe.payroll },
        closings: wClosings, transfers: acAllTransfers, notifications: wNotes, histClosings,
        ...Object.fromEntries(cols.map(k => [k, ops[k] || []])),
        openingBalances: org.openingBalances || null, yearEnd: org.yearEnd || null, mizanBatches: (org.mizanCfg || {}).batches || [],
        archive: Object.fromEntries(Object.entries(arch).map(([b, v]) => [b, v.gone])) };
      try {
        const blob = new Blob([JSON.stringify(removed)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a');
        a.href = url; a.download = 'البيانات-المحاسبية-المحذوفة-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch { }
      try { await snapPut('pre-wipe-accounting-' + nowISO().slice(0, 19).replace(/[:T]/g, '-'), { at: nowISO(), by: me?.name || '', org, ops, preWipe: true }); } catch { }
      // 3) بيانات التشغيل (المركز + الفروع)
      const ok = await commit(d => ({
        ...d,
        closings: [], transfers: [],
        notifications: (d.notifications || []).filter(n => !(n.closingId && wIds.has(n.closingId))),
        ...Object.fromEntries(cols.map(k => [k, []]))
      }), { actionType: 'delete', targetType: 'journal_entry', targetId: 'accounting-all', need: 'edit',
        title: 'حذف كل البيانات المحاسبية (تمهيدًا لإعادة الرفع)',
        details: [wClosings.length + ' إغلاق', acAllTransfers.length + ' توريد', ...cols.map(k => acCount(k) + ' ' + k), acObLines + ' سطر افتتاحي'].join(' · ') });
      if (!ok) { setAcWipe(w => ({ ...w, busy: false })); return; }
      // 4) إعدادات المنشأة: الأرصدة الافتتاحية وقيد إقفال السنة ودفعات ميزان (تبقى خريطة الربط لإعادة الاستيراد)
      const okOrg = await commitOrg(d => ({
        ...d,
        openingBalances: { ...(d.openingBalances || {}), enabled: false, lines: [] },
        yearEnd: d.yearEnd ? { ...d.yearEnd, enabled: false } : d.yearEnd,
        mizanCfg: d.mizanCfg ? { ...d.mizanCfg, batches: (d.mizanCfg.batches || []).map(b => b.undoneAt ? b : { ...b, undoneAt: nowISO(), undoneBy: (me?.name || '') + ' — حذف شامل' }) } : d.mizanCfg
      }), { actionType: 'delete', targetType: 'tax_settings', targetId: 'accounting-all', need: 'edit', title: 'مسح الأرصدة الافتتاحية وإقفال السنة ودفعات ميزان', details: acObLines + ' سطر افتتاحي' });
      // 5) الأرشيف
      let archDone = 0, archFail = 0;
      for (const [b, v] of Object.entries(arch)) { if (await cloud.set(bfKey(b), { items: v.keep })) archDone += v.gone.length; else archFail++; }
      let histOk = true;
      if (histClosings.length) histOk = !!(await cloud.set(KEYS.hist, { closings: [], updatedAt: nowISO() }));
      if (histOk) setHist({ closings: [] });
      setAcWipe({ open: false, text: '', busy: false, payroll: false, done: { okOrg, archFail, histOk } });
      say(!okOrg ? 'حُذفت السجلات — لكن تعذّر مسح الأرصدة الافتتاحية؛ أعد تشغيل الأداة لإكمالها' : (archFail || !histOk) ? 'حُذفت البيانات المحاسبية — بقي جزء من الأرشيف، أعد المحاولة' : 'حُذفت كل البيانات المحاسبية ✓ — المنصة جاهزة لإعادة الرفع');
    } catch (e) {
      setAcWipe(w => ({ ...w, busy: false }));
      say('تعذّر الحذف — لم يكتمل، تحقق من الاتصال وأعد المحاولة', 'no');
    }
  };

  const saveCompany = async () => {
    if (naErr(c.na)) return say('العنوان الوطني: ' + naErr(c.na), 'no');
    const na = naClean(c.na);
    if (await commitOrg(d => ({ ...d, company: { ...c, na, ...(naHas(na) ? { address: fmtNA(na) } : {}) } }), {
      actionType: 'update', targetType: 'system_settings', targetId: 'company',
      title: 'حدّث بيانات الشركة', details: c.name
    }) === false) return;
    setC(p => ({ ...p, na, ...(naHas(na) ? { address: fmtNA(na) } : {}) }));   // v56.380: مؤشر «غير محفوظ» يعود نظيفًا بعد الحفظ
    say('تم حفظ بيانات الشركة');
  };

  // v15.24 — مهلة انتهاء الجلسة التلقائية (معطّلة افتراضياً — تفعيل صريح من الإدارة)
  const [sessD, setSessD] = useState(() => { const s = org.sessionCfg || {}; return { enabled: !!s.enabled, minutes: String(s.minutes || 15), onTimeout: s.onTimeout || 'logout' }; });
  const saveSess = async () => {
    const mins = Math.max(1, Math.min(480, Number(sessD.minutes) || 15));
    const ok = await commitOrg(d => ({ ...d, sessionCfg: { enabled: !!sessD.enabled, minutes: mins, onTimeout: sessD.onTimeout || 'logout' } }), {
      actionType: 'update', targetType: 'system_settings', targetId: 'sessionCfg', need: 'edit',
      title: sessD.enabled ? 'فعّل مهلة انتهاء الجلسة' : 'أوقف مهلة انتهاء الجلسة',
      details: sessD.enabled ? ('خمول ' + mins + ' دقيقة ثم تحذير دقيقة ثم ' + (sessD.onTimeout === 'lock' ? 'قفل بدخول سريع' : 'خروج كامل')) : ''
    });
    if (!ok) return;
    setSessD(s => ({ ...s, minutes: String(mins) }));
    say(sessD.enabled
      ? 'فُعّلت مهلة الجلسة: بعد ' + mins + ' دقيقة خمول ← ' + (sessD.onTimeout === 'lock' ? 'قفل الشاشة (عودة برقم سري/بصمة)' : 'خروج كامل') + ' ✓'
      : 'أُوقفت مهلة انتهاء الجلسة');
  };

  // v8.5: حالات النسخ والاستعادة المحصّنة
  const [vReport, setVReport] = useState(null);       // تقرير فحص نسخة
  const [encArm, setEncArm] = useState(null);         // v41.8 نسخة ليلية مشفّرة بانتظار المفتاح
  const [restoreArm, setRestoreArm] = useState(null); // {data, report, text} تأكيد الاستعادة
  const [snaps, setSnaps] = useState([]);
  const verifyRef = useRef();
  const reloadSnaps = () => snapAll().then(a => setSnaps(a.sort((x, y) => (y.key || '').localeCompare(x.key || '')))).catch(() => setSnaps([]));
  useEffect(() => { reloadSnaps(); }, []);
  const lastDl = (org.backupMeta || {}).lastDownloadAt || '';
  const dlAgeDays = lastDl ? Math.floor((Date.now() - new Date(lastDl).getTime()) / 864e5) : null;

  const backup = async () => {
    const meta = {
      app: 'rms8', appVersion: 'v8.5', exportedAt: nowISO(), by: me?.name || '',
      counts: { branches: (org.branches || []).length, users: (org.users || []).length, closings: (ops.closings || []).length }
    };
    const blob = new Blob([JSON.stringify({ meta, org, ops, hist, exportedAt: meta.exportedAt }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `نسخة-احتياطية-${today()}.json`; a.click();
    await commitOrg(d => ({ ...d, backupMeta: { lastDownloadAt: nowISO(), by: me?.name || '' } }), {
      actionType: 'update', targetType: 'system_settings', targetId: 'backup',
      title: 'نزّل نسخة احتياطية كاملة', details: (ops.closings || []).length + ' إغلاق'
    });
    URL.revokeObjectURL(url);
    say('تم تنزيل النسخة الاحتياطية الكاملة');
  };

  const readJson = (f) => new Promise((res) => {
    const rd = new FileReader();
    rd.onload = () => { try { res(JSON.parse(String(rd.result))); } catch { res(null); } };
    rd.onerror = () => res(null);
    rd.readAsText(f);
  });
  // فحص نسخة دون أي تغيير — «تجربة الاستعادة» قبل الحاجة إليها
  const verifyFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    setEncArm(null);
    // v41.8: النسخة الليلية المشفّرة (.enc) ⇒ يُطلب مفتاح النسخ هنا داخل المنصة ثم تُفك محليًا
    const buf = await f.arrayBuffer().catch(() => null);
    if (buf && isMzbk(buf)) { setVReport(null); setEncArm({ name: f.name, buf, pass: '', busy: false, err: '' }); return; }
    const data = await readJson(f);
    setVReport({ name: f.name, ...(data ? verifyBackup(data) : { ok: false, err: 'الملف ليس JSON صالحًا' }) });
  };
  const decryptArm = async () => {
    if (!encArm || encArm.busy) return;
    setEncArm({ ...encArm, busy: true, err: '' });
    try {
      const d = await mzbkDecrypt(encArm.buf, encArm.pass);
      setVReport({ name: encArm.name, enc: true, plain: d, ...verifyBackup(d.logical) });
      setEncArm(null);
    } catch (er) { setEncArm(a => a && { ...a, busy: false, pass: '', err: er.message || 'تعذّر فك النسخة' }); }
  };
  const dlPlain = () => {
    if (!vReport?.plain) return;
    const blob = new Blob([JSON.stringify(vReport.plain.logical)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = String(vReport.name || 'mizan-backup').replace(/\.enc$/, '') + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  // الاستعادة: فحص ← عرض ← تأكيد كتابي ← لقطة أمان ← استبدال موثق
  // v28.1: الاستعادة موقوفة من الواجهة — غير ذرّية وتُطلق هجرة قديمة قد تكتب بيانات مجمّدة فوق الحالية
  const RESTORE_OFF = 'الاستعادة من الواجهة موقوفة مؤقتًا لأنها قد تكتب بيانات قديمة فوق الحالية. «فحص نسخة» ما زال متاحًا، وللاستعادة الطارئة تواصل مع المطوّر.';
  const restore = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    return say(RESTORE_OFF, 'no');
    // eslint-disable-next-line no-unreachable
    const data = await readJson(f);
    const rep = data ? verifyBackup(data) : { ok: false, err: 'الملف ليس JSON صالحًا' };
    if (!rep.ok) return say('النسخة مرفوضة: ' + rep.err, 'no');
    setRestoreArm({ data, report: rep, name: f.name, text: '' });
  };
  const doRestore = async () => {
    const ra = restoreArm;
    return say(RESTORE_OFF, 'no');
    // eslint-disable-next-line no-unreachable
    if (hrpMode(org) === 'split') return say('الاستعادة غير متاحة في وضع فصل بيانات الموظفين المحمية — تتطلب مسار استعادة يفصل البيانات أولًا', 'no');   // v56.239 (H2a): لا تعيد البيانات الحساسة إلى مستند المنشأة
    if (!ra || ra.text.trim() !== 'استعادة') return say('اكتب كلمة «استعادة» للتأكيد', 'no');
    try { await snapPut('pre-restore-' + nowISO().slice(0, 19).replace(/[:T]/g, '-'), { at: nowISO(), by: me?.name || '', org, ops, preRestore: true }); } catch { }
    const o2 = { ...ra.data.org }; delete o2.migratedV9; delete o2.membersSyncedV9; delete o2.hrPinDoc;   // v56.274: الأرقام المستعادة تعود للحقل القديم ويُعاد النقل يدويًا
    await cloud.set(KEYS.org, o2);                      // v9: بلا علم الهجرة — التحديث يعيد تقسيمها للمستندات
    if (ra.data.ops) await cloud.set(KEYS.ops, ra.data.ops);
    if (ra.data.hist) await cloud.set(KEYS.hist, ra.data.hist);
    try {
      await logAudit({ id: uid('lg'), at: Date.now(), timestamp: nowISO(), userName: me?.name || '', userRole: me?.role || '',
        title: 'استعاد نسخة احتياطية كاملة', details: ra.name + ' · ' + (ra.report.exportedAt || '').slice(0, 10) + ' · ' + ra.report.counts.closings + ' إغلاق' });   // v40.0: السجل المحصّن
    } catch { }
    setRestoreArm(null); reloadSnaps();
    say('تمت الاستعادة ووُثّقت — حدّث الصفحة لعرض البيانات المستعادة');
  };
  const restoreSnap = (sn) => (sn ? say(RESTORE_OFF, 'no') : null) || setRestoreArm({ data: { org: sn.org, ops: sn.ops }, report: verifyBackup({ org: sn.org, ops: sn.ops }), name: 'لقطة محلية ' + sn.key, text: '' });
  const downloadSnap = (sn) => {
    const blob = new Blob([JSON.stringify({ meta: { app: 'rms8', exportedAt: sn.at, by: sn.by, source: 'local-snapshot' }, org: sn.org, ops: sn.ops }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `لقطة-${sn.key}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
  };

  const stats = [
    ['الفروع', (org.branches || []).length], ['المستخدمون', (org.users || []).length],
    ['الموظفون', (org.employees || []).length], ['الإغلاقات', (ops.closings || []).length],
    ['سندات التحويل', (ops.transfers || []).length], ['فواتير الموردين', (ops.invoices || []).length]
  ];
  const sizes = [
    ['بيانات المنشأة', kb(org)], ['بيانات التشغيل', kb(ops)],
    ['الأرشيف التاريخي', kb(hist)], ['إصدار البيانات', ops.rev || 0]
  ];

  // v56.380 — التبويب بأقسام (قائمة جانبية مثل إعدادات التطبيق): نفس البطاقات ونفس الحفظ، مرتبة بالموضوع ومنطقة الخطر آخرها
  const nav = spNavOn(org);
  const [sec, setSec] = useState('org');
  const [mob, setMob] = useState('list');   // الجوال: قائمة الأقسام ثم صفحة القسم
  const dirty = SP_CO_KEYS.some(k => JSON.stringify(c[k] == null ? '' : c[k]) !== JSON.stringify((org.company || {})[k] == null ? '' : (org.company || {})[k]));
  const B_company = (<>
      <div className="card">
        <div className="card-t" style={{ marginBottom: 14 }}><Settings size={15} color="var(--brass)" />بيانات المنشأة</div>
        <Field label="اسم الشركة"><input className="inp" value={c.name} onChange={e => set('name', e.target.value)} /></Field>
        <Field label="النشاط"><input className="inp" value={c.activity} onChange={e => set('activity', e.target.value)} /></Field>
        <div className="grid g2">
          <Field label="الرقم الضريبي"><input className="inp n" value={c.taxNumber} onChange={e => set('taxNumber', e.target.value)} /></Field>
          <Field label="السجل التجاري"><input className="inp n" value={c.commercialReg} onChange={e => set('commercialReg', e.target.value)} /></Field>
        </div>
        <div className="grid g2">
          <Field label="الهاتف"><input className="inp n" value={c.phone} onChange={e => set('phone', e.target.value)} /></Field>
          <Field label="البريد الإلكتروني"><input className="inp" type="email" style={{ direction: 'ltr', textAlign: 'right' }} value={c.email || ''} onChange={e => set('email', e.target.value)} /></Field>
        </div>
        <NationalAddressFields value={c.na} legacy={c.address} onChange={na => set('na', na)} />
        {!naHas(c.na) && !!c.address && <Field label="العنوان القديم (نص حر) — يُستبدل بالحقول أعلاه"><input className="inp" value={c.address} onChange={e => set('address', e.target.value)} /></Field>}
        <Field label="شعار المنشأة (يظهر في الإيصالات)">
          <PhotoField value={c.logoUrl} onChange={v => set('logoUrl', v)} say={say} />
        </Field>
        <button className="btn pri" onClick={saveCompany}><Check size={14} />حفظ بيانات المنشأة</button>
      </div>
  </>);
  const B_branding = (<>
      <div style={{ gridColumn: '1 / -1' }}><TenantBranding org={org} me={me} commitOrg={commitOrg} say={say} /></div>
  </>);
  const B_sub = (<>
        <SubscriptionCard branches={(org.branches || []).length} />
  </>);
  const B_auto = (<>
        <AutomationCard org={org} commitOrg={commitOrg} say={say} />
  </>);
  const B_mfa = (<>
        {authApi.enabled && <MfaPolicyCard org={org} me={me} commitOrg={commitOrg} say={say} />}
  </>);
  const B_piiPerm = (<>
        {authApi.enabled && <HrPiiPermCard org={org} me={me} commitOrg={commitOrg} say={say} />}
  </>);
  const B_piiMode = (<>
        {authApi.enabled && <HrPiiModeCard org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} />}
  </>);
  const B_sod = (<>
        <SodCtlCard org={org} me={me} commitOrg={commitOrg} say={say} />
  </>);
  const B_docno = (<>
        <DocNoCard org={org} me={me} commitOrg={commitOrg} say={say} />   {/* v56.130 فصل المهام (معطّل افتراضيًا) */}
  </>);
  const B_alerts = (<>
        <CloseAlertsCard org={org} me={me} commitOrg={commitOrg} say={say} />
  </>);
  const B_session = (<>
        <div className="card" style={nav ? undefined : { marginTop: 12, background: 'var(--ink)' }} data-sp-session>
          <div className="card-t" style={{ marginBottom: 8 }}><Clock size={15} color="var(--brass)" />مهلة انتهاء الجلسة التلقائية</div>
          <InfoNote t="مهلة انتهاء الجلسة التلقائية" className="note" style={{ marginBottom: 10 }}>
            عند التفعيل: أي مستخدم يترك المنصّة بلا نشاط للمدة المحددة يظهر له تحذير لمدة دقيقة
            (مع زر «متابعة الجلسة»)، فإن لم يستجب يُسجَّل خروجه تلقائياً — حماية مهمة للأجهزة
            المشتركة كأجهزة الكاشير. <b>معطّلة افتراضياً.</b>
          </InfoNote>
          <div className="row" style={{ gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label className="row" style={{ gap: 6, cursor: 'pointer', fontSize: 12.5, paddingBottom: 10 }}>
              <input type="checkbox" checked={sessD.enabled} onChange={e => setSessD(s => ({ ...s, enabled: e.target.checked }))} />
              تفعيل مهلة الجلسة
            </label>
            <Field label="مدة الخمول (بالدقائق)" style={{ width: 150 }}>
              <input className="inp n" inputMode="numeric" value={sessD.minutes} disabled={!sessD.enabled}
                onChange={e => setSessD(s => ({ ...s, minutes: e.target.value.replace(/[^\d]/g, '') }))} />
            </Field>
            <Field label="عند انتهاء المهلة" style={{ width: 260 }}>
              <select className="sel" value={sessD.onTimeout} disabled={!sessD.enabled}
                onChange={e => setSessD(s => ({ ...s, onTimeout: e.target.value }))}>
                <option value="logout">تسجيل خروج كامل</option>
                <option value="lock">قفل الشاشة — عودة بالدخول السريع (رقم سري/بصمة)</option>
              </select>
            </Field>
            <button className="btn pri" style={{ marginBottom: 1 }} onClick={saveSess}><Check size={14} />حفظ إعداد الجلسة</button>
          </div>
        </div>
  </>);
  const B_cloud = (<>
        {ROLES[me.role]?.admin && <CloudHealth org={org} say={say} commit={commit} me={me} />}
  </>);
  const B_backup = (<>
        <div className="card">
          <div className="card-h">
            <div className="card-t"><HardDrive size={15} color="var(--brass)" />النسخ الاحتياطي والاستعادة</div>
            {dlAgeDays === null
              ? <span className="badge b-rose">لم تُنزّل نسخة بعد — نزّل الأولى الآن</span>
              : dlAgeDays > 7
                ? <span className="badge b-amber">آخر تنزيل قبل {dlAgeDays} يومًا — يُنصح أسبوعيًا</span>
                : <span className="badge b-mint">آخر تنزيل قبل {dlAgeDays} يومًا ✓ {((org.backupMeta || {}).by) ? '· ' + org.backupMeta.by : ''}</span>}
          </div>
          <InfoNote t="النسخ الاحتياطي والاستعادة" style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 12, lineHeight: 1.9 }}>
            الحماية ثلاث طبقات: <b>نسخة ليلية مشفّرة على الخادم</b> (تلقائية)، و<b>لقطات يومية محلية</b> على
            أجهزة الإدارة (أدناه)، و<b>النسخة الملفية</b>: نزّلها أسبوعيًا واحفظها خارج الجهاز.
            وزر «فحص نسخة» يجري تجربة استعادة حقيقية دون أي تغيير: يقرأ الملف ويشغّل المحرك المحاسبي عليه ويثبت توازنه.
          </InfoNote>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button className="btn pri" onClick={backup}><Download size={14} />تنزيل نسخة احتياطية</button>
            <button className="btn" onClick={() => verifyRef.current?.click()}><ShieldCheck size={14} />فحص نسخة (تجربة استعادة)</button>
            <button className="btn" onClick={() => fileRef.current?.click()}><Upload size={14} />استعادة من ملف</button>
            <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={restore} />
            <input ref={verifyRef} type="file" accept="application/json,.json,.enc" style={{ display: 'none' }} onChange={verifyFile} />
          </div>
          <InfoNote t="النسخ الاحتياطي والاستعادة" style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 8, lineHeight: 1.8 }}>
            🌙 <b>النسخة الليلية على الخادم</b>: تُؤخذ كل ليلة 03:17 من GitHub Actions، تُفحص بالمحرك نفسه وتُشفَّر، وتُحفظ 30 يومًا.
            لفحص إحداها نزّل الملف المشفّر (امتداده <span className="num">enc</span>) واختره من «فحص نسخة» وأدخل مفتاح النسخ هنا.
          </InfoNote>
          {encArm && (
            <div className="card" data-enc-arm style={{ marginTop: 12, background: 'var(--ink)' }}>
              <div className="card-t" style={{ fontSize: 14 }}>🔒 نسخة مشفّرة: <span className="num">{encArm.name}</span></div>
              <div style={{ fontSize: 12, color: 'var(--dim)', margin: '6px 0 10px' }}>أدخل مفتاح النسخ (BACKUP_KEY). يُفك الملف على هذا الجهاز فقط ولا يُرسل المفتاح لأي جهة.</div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input className="inp" type="password" autoComplete="off" aria-label="مفتاح النسخ" style={{ flex: '1 1 220px' }} value={encArm.pass}
                  onChange={e => setEncArm({ ...encArm, pass: e.target.value })} onKeyDown={e => e.key === 'Enter' && decryptArm()} />
                <button className="btn pri" disabled={!encArm.pass || encArm.busy} onClick={decryptArm}>{encArm.busy ? 'جارٍ الفك…' : 'فك وفحص'}</button>
                <button className="btn gh" onClick={() => setEncArm(null)}>إلغاء</button>
              </div>
              {encArm.err && <div style={{ color: 'var(--rose)', fontSize: 12, marginTop: 8 }}>{encArm.err}</div>}
            </div>
          )}
          {vReport && (
            <div className="card" style={{ marginTop: 12, background: 'var(--ink)', borderColor: vReport.ok ? 'rgba(79,178,134,.45)' : 'rgba(217,84,77,.45)' }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div className="card-t" style={{ fontSize: 14 }}>{vReport.ok ? '✅ النسخة سليمة وقابلة للاستعادة' : '❌ النسخة غير صالحة'}</div>
                <button className="btn sm gh" onClick={() => setVReport(null)}><X size={13} /></button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 2 }}>
                الملف: <span className="num">{vReport.name}</span>
                {vReport.ok ? <>
                  {vReport.exportedAt ? <> · صادرة بتاريخ <span className="num">{(vReport.exportedAt || '').slice(0, 10)}</span></> : null}
                  <br />المحتوى: <b>{vReport.counts.branches}</b> فرع · <b>{vReport.counts.users}</b> مستخدمًا · <b>{vReport.counts.closings}</b> إغلاقًا · <b>{vReport.counts.suppliers}</b> موردًا · <b>{vReport.counts.assets}</b> أصلًا
                  <br />المحاسبة: <b>{vReport.counts.entries}</b> قيدًا — {vReport.balanced ? <b style={{ color: 'var(--mint)' }}>متوازنة ✓ (إجمالي {money(vReport.totalDebit)})</b> : <b style={{ color: 'var(--rose)' }}>غير متوازنة!</b>}
                </> : <><br /><span style={{ color: 'var(--rose)' }}>{vReport.err}</span></>}
              </div>
              {vReport.ok && vReport.plain && <div className="row" style={{ marginTop: 8 }}>
                <button className="btn sm" onClick={dlPlain}><Download size={13} />تنزيل النسخة مفكوكة (JSON)</button>
                <span style={{ fontSize: 11, color: 'var(--dim)' }}>احفظها في مكان آمن — الملف المفكوك غير مشفّر.</span>
              </div>}
            </div>
          )}
        </div>
  </>);
  const B_snaps = (<>
        <div className="card">
          <div className="card-h">
            <div className="card-t"><Clock size={15} color="var(--brass)" />اللقطات اليومية المحلية (هذا الجهاز)</div>
            <span className={'badge ' + (snaps.some(x => x.key === 'day-' + today()) ? 'b-mint' : 'b-dim')}>
              {snaps.some(x => x.key === 'day-' + today()) ? 'لقطة اليوم محفوظة ✓' : 'ستُحفظ تلقائيًا عند فتح المنصة'}</span>
          </div>
          <InfoNote t="اللقطات اليومية المحلية" style={{ fontSize: 11.5, color: 'var(--dim)', marginBottom: 10, lineHeight: 1.8 }}>
            تُحفظ لقطة كاملة تلقائيًا أول دخول كل يوم على أجهزة أدوار الإدارة (يُحتفظ بآخر 7 أيام) —
            ولقطة أمان إضافية قبل كل استعادة. محلية على هذا الجهاز فقط.
          </InfoNote>
          {snaps.length === 0 ? <div className="empty">لا لقطات محفوظة على هذا الجهاز بعد.</div> : (
            <div className="tw"><table className="tb">
              <thead><tr><th>اللقطة</th><th>وقتها</th><th>محتواها</th><th /></tr></thead>
              <tbody>{snaps.slice(0, 10).map(sn => (
                <tr key={sn.key}>
                  <td><span className="num" style={{ fontSize: 11 }}>{sn.key}</span> {sn.preRestore && <span className="badge b-amber" style={{ fontSize: 8.5 }}>أمان ما قبل استعادة</span>}</td>
                  <td className="num" style={{ fontSize: 11 }}>{dtLocal(sn.at || '')}</td>
                  <td style={{ fontSize: 11, color: 'var(--dim)' }}>{((sn.ops || {}).closings || []).length} إغلاقًا · {((sn.org || {}).users || []).length} مستخدمًا</td>
                  <td><div className="row" style={{ gap: 5 }}>
                    <button className="btn sm gh" onClick={() => downloadSnap(sn)}><Download size={12} /></button>
                    <button className="btn sm" onClick={() => restoreSnap(sn)}>استعادة</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
  </>);
  const B_restore = (<>
        {restoreArm && (
          <Modal title="تأكيد الاستعادة — إجراء جوهري" icon={ShieldAlert} onClose={() => setRestoreArm(null)}
            foot={<>
              <button className="btn gh" onClick={() => setRestoreArm(null)}>إلغاء</button>
              <button className="btn no" disabled={restoreArm.text.trim() !== 'استعادة'} onClick={doRestore}><Check size={14} />استبدال البيانات الآن</button>
            </>}>
            <div className="note" style={{ marginBottom: 10 }}>
              ستحل النسخة <b>{restoreArm.name}</b> محل بيانات المنصة الحالية <b>لدى جميع المستخدمين</b>.
              قبل الاستبدال تُحفظ لقطة أمان من الوضع الحالي على هذا الجهاز، ويُوثَّق الإجراء في سجل التدقيق باسمك.
            </div>
            {pinBranchesOf(org).length > 0 && <div className="note" data-restore-pinwarn style={{ marginBottom: 10, borderColor: 'var(--rose)' }}>
              تنبيه أمني: <b>{pinBranchesOf(org).length}</b> فرعًا أرقام PIN فيه في مستند خاص (HR-07). الاستعادة تُزيل هذه الحماية: تعود الأرقام إلى مستند الفرع
              (يكتبه أي عضو فيه ومنهم الكاشير). بعد الاستعادة انقل أرقام هذه الفروع ثانيةً من «صيانة النظام».
            </div>}
            <div style={{ fontSize: 12, lineHeight: 2, marginBottom: 10 }}>
              فحص النسخة: {restoreArm.report.balanced ? <b style={{ color: 'var(--mint)' }}>محاسبتها متوازنة ✓</b> : <b style={{ color: 'var(--rose)' }}>غير متوازنة!</b>}
              · <b>{restoreArm.report.counts.closings}</b> إغلاقًا مقابل <b>{(ops.closings || []).length}</b> حاليًا
              · <b>{restoreArm.report.counts.users}</b> مستخدمًا مقابل <b>{(org.users || []).length}</b>
            </div>
            <Field label="اكتب كلمة «استعادة» للتأكيد">
              <input className="inp" value={restoreArm.text} onChange={e => setRestoreArm(r => ({ ...r, text: e.target.value }))} placeholder="استعادة" />
            </Field>
          </Modal>
        )}
  </>);
  const B_maint = (<>
        <div className="card">
          <div className="card-t" style={{ marginBottom: 12 }}><HardDrive size={15} color="var(--brass)" />الصيانة وتخفيف البيانات</div>
          <InfoNote t="الصيانة وتخفيف البيانات" style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 12 }}>
            نقل الإغلاقات الأقدم من 90 يوماً إلى أرشيف منفصل يقلّل حجم المزامنة اللحظية ويسرّع المنصة لدى الجميع.
            الأرشيف يبقى متاحاً للاسترجاع ضمن النسخة الاحتياطية.
          </InfoNote>
          <div className="grid g4" style={{ gap: 9, marginBottom: 12 }}>
            {sizes.map(([k, v]) => (
              <div key={k} className="mono-b" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>{k}</span>
                <span className="num" style={{ fontSize: 16, color: 'var(--brass)' }}>
                  {k === 'إصدار البيانات' ? v : v + ' ك.ب'}
                </span>
              </div>
            ))}
          </div>
          <div className="row">
            <button className="btn" disabled={working} onClick={archiveOld}>
              {working ? <RefreshCw size={14} className="spin" /> : <HardDrive size={14} />}
              أرشفة {oldOnes.length} إغلاق قديم
            </button>
            <span className="badge b-dim">
              الأرشيف يضم <span className="num">{(hist?.closings || []).length}</span> إغلاق
            </span>
          </div>
        </div>
  </>);
  const B_wipe1 = (<>
        {isSysAdmin && (
          <div className="card" style={{ borderColor: 'rgba(217,84,77,.45)' }}>
            <div className="card-t" style={{ marginBottom: 10, color: '#D9544D' }}><Trash2 size={15} />حذف كل بيانات الإغلاق اليومي</div>
            <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 10 }}>
              يحذف نهائيًا إغلاقات الفرع المختار (أو كل الفروع)، مع توريداتها وتنبيهاتها وصور توثيقها في أرشيف المستندات.
              قيود الإيراد والمصروفات المشتقّة من الإغلاقات تختفي من المحاسبة والتقارير فورًا.
              قبل الحذف يُنزَّل تلقائيًا ملف بكل ما سيُحذف للرجوع إليه.
            </div>
            <Field label="الفرع" style={{ maxWidth: 320 }}><select className="sel" value={wBr} disabled={wipe.busy} onChange={e => { setWBr(e.target.value); setWipe(w => ({ ...w, open: false, text: '', done: null })); }}>
              <option value="all">كل الفروع</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name} ({(ops.closings || []).filter(c => c.branchId === b.id).length} إغلاق)</option>)}</select></Field>
            <div className="grid g4" style={{ gap: 9, marginBottom: 10 }}>
              {[['الإغلاقات', wClosings.length], ['التوريدات المرتبطة', wTransfers.length], ['التنبيهات المرتبطة', wNotes.length], ['في فترة مقفلة', wLocked.length]].map(([k, v]) => (
                <div key={k} className="mono-b" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>{k}</span>
                  <span className="num" style={{ fontSize: 16, color: k === 'في فترة مقفلة' && v ? '#D9544D' : 'var(--brass)' }}>{v}</span>
                </div>
              ))}
            </div>
            {wHeld.length > 0 && <div className="note warn" data-wipe-held style={{ marginBottom: 10 }}>{TR_DEL_MSG} — يُستثنى {wHeld.length} إغلاق: {wHeld.slice(0, 10).map(c => c.date + ' · ' + (c.branchName || '') + ' · ' + (c.closingNo || c.id)).join('، ')}{wHeld.length > 10 ? '…' : ''}</div>}
            {wipe.done && (
              <div className="note" style={{ marginBottom: 10 }}>
                ✓ حُذف {wipe.done.closings} إغلاق و{wipe.done.transfers} توريد و{wipe.done.notes} تنبيه، و{wipe.done.archDone} صورة من الأرشيف
                {wipe.done.hist > 0 ? ' و' + wipe.done.hist + ' إغلاق من الأرشيف القديم' : ''}.
                {(wipe.done.archFail > 0 || wipe.done.hist < 0) && <b style={{ color: '#D9544D' }}> بقي جزء من الأرشيف لم يُحذف — أعد المحاولة.</b>}
              </div>
            )}
            {!wipe.open ? (
              <button className="btn" style={{ color: '#D9544D', borderColor: 'rgba(217,84,77,.5)' }} disabled={wipe.busy} onClick={() => setWipe(w => ({ ...w, open: true, text: '' }))}>
                <Trash2 size={14} />{wClosings.length ? 'حذف ' + wClosings.length + ' إغلاق — ' + wBrName + ' — وكل ما يرتبط بها' : 'تنظيف صور الإغلاقات المتبقية في الأرشيف'}
              </button>
            ) : (
              <div className="grid" style={{ gap: 9 }}>
                <div style={{ fontSize: 12, color: 'var(--txt)' }}>للتأكيد اكتب: <b>{WIPE_WORD}</b></div>
                <input className="inp" value={wipe.text} onChange={e => setWipe(w => ({ ...w, text: e.target.value }))} placeholder={WIPE_WORD} disabled={wipe.busy} />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn" style={{ background: '#D9544D', color: '#fff', borderColor: '#D9544D' }} disabled={wipe.busy || wipe.text.trim() !== WIPE_WORD} onClick={wipeClosings}>
                    {wipe.busy ? <RefreshCw size={14} className="spin" /> : <Trash2 size={14} />}حذف نهائي
                  </button>
                  <button className="btn gh" disabled={wipe.busy} onClick={() => setWipe(w => ({ ...w, open: false, text: '' }))}>إلغاء</button>
                </div>
              </div>
            )}
          </div>
        )}
  </>);
  const B_wipe2 = (<>
        {isSysAdmin && (
          <div className="card" style={{ borderColor: 'rgba(217,84,77,.6)' }}>
            <div className="card-t" style={{ marginBottom: 10, color: '#D9544D' }}><Trash2 size={15} />حذف كل البيانات المحاسبية (لإعادة الرفع من جديد)</div>
            <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 10 }}>
              يحذف نهائيًا: الإغلاقات اليومية وتوريداتها وصورها، فواتير الموردين، السدادات، القيود اليدوية والمستوردة، أوامر الصرف، تسويات التطبيقات والبنوك، الأرصدة الافتتاحية،
              وتُعلَّم دفعات ميزان ملغاة (تبقى خريطة الربط لإعادة الاستيراد).
              <b> يبقى:</b> الشركة والفروع والمستخدمون والموظفون والموردون ودليل الحسابات والأصول والمخزون والإعدادات.
              قبل الحذف يُنزَّل تلقائيًا ملف بكل ما سيُحذف. نزّل نسخة احتياطية كاملة أولًا.
            </div>
            <div className="grid g4" style={{ gap: 9, marginBottom: 10 }}>
              {[['إغلاقات', wClosings.length], ['توريدات', acAllTransfers.length], ['فواتير موردين', acCount('invoices')], ['سدادات', acCount('closingInvPays')],
                ['قيود يدوية/مستوردة', acCount('journalManual')], ['أوامر صرف', acCount('disbursements')], ['أسطر افتتاحية', acObLines], ['مقفل حتى', acLockedNow || '—']].map(([k, v]) => (
                <div key={k} className="mono-b" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>{k}</span>
                  <span className="num" style={{ fontSize: 16, color: k === 'مقفل حتى' && acLockedNow ? '#D9544D' : 'var(--brass)' }}>{v}</span>
                </div>
              ))}
            </div>
            {acLockedNow && <div className="note" style={{ marginBottom: 10, borderColor: 'rgba(217,84,77,.5)' }}>الفترات مقفلة حتى {acLockedNow} — افتح الإقفال أولًا من المحاسبة ← الإقفال، ثم عد إلى هنا.</div>}
            {acWipe.done && (
              <div className="note" style={{ marginBottom: 10 }}>
                ✓ حُذفت البيانات المحاسبية.{!acWipe.done.okOrg && <b style={{ color: '#D9544D' }}> لم تُمسح الأرصدة الافتتاحية — أعد تشغيل الأداة.</b>}
                {(acWipe.done.archFail > 0 || !acWipe.done.histOk) && <b style={{ color: '#D9544D' }}> بقي جزء من الأرشيف — أعد المحاولة.</b>}
                {' '}الخطوة التالية: أعد الاستيراد من «دمج بيانات ميزان».
              </div>
            )}
            {!acWipe.open ? (
              <button className="btn" style={{ color: '#D9544D', borderColor: 'rgba(217,84,77,.5)' }} disabled={acWipe.busy} onClick={() => setAcWipe(w => ({ ...w, open: true, text: '' }))}>
                <Trash2 size={14} />حذف كل البيانات المحاسبية
              </button>
            ) : (
              <div className="grid" style={{ gap: 9 }}>
                <label className="row" style={{ gap: 8, fontSize: 12.5, alignItems: 'center' }}>
                  <input type="checkbox" checked={acWipe.payroll} onChange={e => setAcWipe(w => ({ ...w, payroll: e.target.checked }))} disabled={acWipe.busy} />
                  حذف قيود الرواتب ({acCount('ledgerEntries')}) والسلف ({acCount('advances')}) أيضًا — اتركه غير محدد إن كانت الرواتب تُدار من المنصة ولن تُعاد من ميزان
                </label>
                <div style={{ fontSize: 12, color: 'var(--txt)' }}>للتأكيد اكتب: <b>{AC_WORD}</b></div>
                <input className="inp" value={acWipe.text} onChange={e => setAcWipe(w => ({ ...w, text: e.target.value }))} placeholder={AC_WORD} disabled={acWipe.busy} />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn" style={{ background: '#D9544D', color: '#fff', borderColor: '#D9544D' }} disabled={acWipe.busy || acWipe.text.trim() !== AC_WORD || !!acLockedNow} onClick={wipeAccounting}>
                    {acWipe.busy ? <RefreshCw size={14} className="spin" /> : <Trash2 size={14} />}حذف نهائي
                  </button>
                  <button className="btn gh" disabled={acWipe.busy} onClick={() => setAcWipe(w => ({ ...w, open: false, text: '' }))}>إلغاء</button>
                </div>
              </div>
            )}
          </div>
        )}
  </>);
  const B_size = (<>
        <div className="card">
          <div className="card-t" style={{ marginBottom: 12 }}><FileBarChart size={15} color="var(--brass)" />حجم قاعدة البيانات</div>
          <div className="grid g3" style={{ gap: 9 }}>
            {stats.map(([k, v]) => (
              <div key={k} className="mono-b" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>{k}</span>
                <span className="num" style={{ fontSize: 18, color: 'var(--brass)' }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
  </>);
  if (nav) {
    const S = spSections(isSysAdmin);
    const cur = S.find(s => s.id === sec) || S[0];
    const body = {
      org: <>{spCompanyForm({ c, set, saveCompany, dirty, say, naHas })}{orgExtra}{B_branding}<div className="card">{B_sub}</div></>,
      sec: <>{B_mfa}{B_piiPerm}{B_piiMode}{B_sod}{B_session}</>,
      docs: <><div className="card">{B_docno}{B_alerts}{B_auto}</div></>,
      backup: <>{B_cloud}{B_backup}{B_snaps}</>,
      data: <>{B_maint}{B_size}</>,
      danger: <><div className="note warn" data-sp-danger-note>{TX('هذه الإجراءات تحذف بيانات نهائيًا. نزّل نسخة احتياطية كاملة قبل أي منها، وكل إجراء يطلب كلمة تأكيد.')}</div>{B_wipe1}{B_wipe2}</>,
    };
    return (<div className="spn" data-sp-nav data-m={mob}>
      <nav className="spn-nav" aria-label={TX('أقسام بيانات المنشأة والنسخ الاحتياطي')}>
        {S.map(s => { const I = s.ic; return <button key={s.id} type="button" className={'spn-nb' + (s.id === 'danger' ? ' spn-dz' : '')} aria-current={cur.id === s.id ? 'page' : undefined}
          onClick={() => { setSec(s.id); setMob('sec'); }} data-sp-sec={s.id}>
          <I size={17} aria-hidden="true" /><span className="spn-tx"><b>{TX(s.ar)}</b><small>{TX(s.d)}</small></span>
          {s.id === 'org' && dirty && <span className="spn-dirty" title={TX('تغييرات غير محفوظة')}>{TX('غير محفوظ')}</span>}
          <ChevronLeft size={15} className="spn-go" aria-hidden="true" /></button>; })}
      </nav>
      <section className="spn-main" aria-labelledby="spn-h" data-sp-main={cur.id}>
        <button type="button" className="spn-back" onClick={() => setMob('list')} data-sp-back><ChevronRight size={16} aria-hidden="true" />{TX('الأقسام')}</button>
        <header className={'spn-hd' + (cur.id === 'danger' ? ' spn-dz' : '')}><h3 id="spn-h">{TX(cur.ar)}</h3><p>{TX(cur.d)}</p></header>
        <div className="spn-body">{body[cur.id]}</div>
      </section>
      {B_restore}
    </div>);
  }

  return (
    <div className="grid g2">
        {B_company}
      {/* v56.0 — الهوية التجارية للمنشأة: بطاقة مستقلة بعرض الصفحة */}
        {B_branding}
      <div className="card">

        {B_sub}
        {B_auto}

        {B_mfa}
        {B_piiPerm}
        {B_piiMode}
        {B_sod}
        {B_docno}
        {B_alerts}

        {/* v15.24 — مهلة انتهاء الجلسة */}
        {B_session}
      </div>

      <div className="grid" style={{ gap: 12, alignContent: 'start' }}>
        {B_cloud}
        {B_backup}

        {B_snaps}

        {B_restore}
        {B_maint}
        {B_wipe1}
        {B_wipe2}
        {B_size}
      </div>
    </div>
  );
}

/* v56.380 — أقسام تبويب «بيانات المنشأة والنسخ الاحتياطي» بالترتيب المقترح في مراجعة الإعدادات (§4.2، SET-04/05/12) */
const SP_CO_KEYS = ['name', 'activity', 'taxNumber', 'commercialReg', 'phone', 'email', 'na', 'address', 'logoUrl'];
export function spSections(isSysAdmin) {
  return [
    { id: 'org', ic: Building2, ar: 'المنشأة', d: 'البيانات النظامية والتواصل والعنوان والشعار، والهوية التجارية، والاشتراك.' },
    { id: 'sec', ic: Lock, ar: 'الأمان والجلسة', d: 'التحقق بخطوتين، وبيانات الموظفين الحساسة، وفصل المهام، ومهلة الجلسة.' },
    { id: 'docs', ic: FileText, ar: 'المستندات والتنبيهات', d: 'ترقيم المستندات، وملخصات الإغلاق للإدارة، والأتمتة.' },
    { id: 'backup', ic: ShieldCheck, ar: 'النسخ الاحتياطي', d: 'فحص البيانات السحابية، والنسخ الاحتياطي والاستعادة، واللقطات اليومية.' },
    { id: 'data', ic: Database, ar: 'البيانات والحجم', d: 'تخفيف البيانات وحجم قاعدة البيانات.' },
    ...(isSysAdmin ? [{ id: 'danger', ic: Trash2, ar: 'منطقة الخطر', d: 'حذف بيانات الإغلاق أو البيانات المحاسبية نهائيًا.' }] : []),
  ];
}
function spCompanyForm({ c, set, saveCompany, dirty, say, naHas: has }) {
  return (<div className="card spn-co" data-sp-company>
    <div className="spn-grp"><h4>{TX('البيانات النظامية')}</h4>
      <Field label="اسم الشركة"><input className="inp" value={c.name || ''} onChange={e => set('name', e.target.value)} /></Field>
      <Field label="النشاط"><input className="inp" value={c.activity || ''} onChange={e => set('activity', e.target.value)} /></Field>
      <div className="grid g2">
        <Field label="الرقم الضريبي"><input className="inp n" value={c.taxNumber || ''} onChange={e => set('taxNumber', e.target.value)} /></Field>
        <Field label="السجل التجاري"><input className="inp n" value={c.commercialReg || ''} onChange={e => set('commercialReg', e.target.value)} /></Field>
      </div></div>
    <div className="spn-grp"><h4>{TX('التواصل')}</h4>
      <div className="grid g2">
        <Field label="الهاتف"><input className="inp n" value={c.phone || ''} onChange={e => set('phone', e.target.value)} /></Field>
        <Field label="البريد الإلكتروني"><input className="inp" type="email" style={{ direction: 'ltr', textAlign: 'right' }} value={c.email || ''} onChange={e => set('email', e.target.value)} /></Field>
      </div></div>
    <div className="spn-grp"><h4>{TX('العنوان الوطني')}</h4>
      <NationalAddressFields value={c.na} legacy={c.address} onChange={na => set('na', na)} />
      {!has(c.na) && !!c.address && <Field label="العنوان القديم (نص حر) — يُستبدل بالحقول أعلاه"><input className="inp" value={c.address} onChange={e => set('address', e.target.value)} /></Field>}</div>
    <div className="spn-grp"><h4>{TX('الشعار')}</h4>
      <Field label="شعار المنشأة (يظهر في الإيصالات)"><PhotoField value={c.logoUrl} onChange={v => set('logoUrl', v)} say={say} /></Field></div>
    <div className="spn-save">
      <span className={'spn-st' + (dirty ? ' on' : '')} data-sp-dirty={dirty ? '1' : '0'} aria-live="polite">{dirty ? TX('تغييرات غير محفوظة') : TX('كل التغييرات محفوظة')}</span>
      <button className="btn pri" onClick={saveCompany} data-sp-save><Check size={14} />{TX('حفظ بيانات المنشأة')}</button>
    </div>
  </div>);
}
