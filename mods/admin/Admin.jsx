/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useEffect } from 'react';
import { authApi, ACCESS_MFA_MSG } from '../../storage';
import { SystemMaintenance } from './SystemMaintenance.jsx';
import { braWillAlloc, braSyncWith, braLedgerLoad, BRA_FL_MSG } from '../../App.jsx';   // v56.73 ربط حسابات الفروع
import { icOn, icGrantRec } from '../../App.jsx';   // v56.201 (IC-03)
import { pinMake } from '../../App.jsx';   // v56.255 (HR-07)
import { IcAccessCard } from './IcAccessCard.jsx';   // v56.201 (IC-02/IC-03)
import { ClaudeLink } from './ClaudeLink.jsx';   // v53.5 ربط Claude (MCP)
import { ProviderConsole, probeProvider } from './ProviderConsole.jsx';
import { TENANT } from '../../tenant.js';
import { Building2, Users, Receipt, Truck, ShieldCheck, Grid3x3, Settings, Plus, Store, Lock, Check, Trash2, Activity, Link2 } from 'lucide-react';
import { Top3Tabs, ui3On } from '../../App.jsx';   // v56.229
import { brCodeNext, brCodeErr } from '../../je-core.js';   // v56.344 رمز الفرع
import { EDIT_KINDS, editPermOf, usersApi, ALL_TABS, AppPermsPanel, BranchForm, CategoriesPanel, DeliveryAppsPanel, ROLES, SystemPanel, TAB_AR, UserForm, clr, money, newBranchDraft, sha, today, uid, domCfgOf, catListOf, CAT_FOR, DomainChips, Field } from '../../App.jsx';
import { actOn, actCounts, brActRaw, ACT_TPL, ACT_TITLE } from '../../biz-act.js';   // v56.363 نشاط لكل فرع
import { InfoNote } from '../ui/InfoTip.jsx';
import { GroupCard, AppsEntCard, TplCard, EntReadyCard } from './EntGroupCards.jsx';   // v56.364 مجموعة المنشآت + تطبيقات لكل منشأة (مطفأ افتراضيًا)
import { SettingsHome } from './SettingsHome.jsx';   // v56.362 النموذج «ب»: الصفحة الرئيسية للإعدادات
import { shOn, spNavOn } from '../../settings-hub.js';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

export function Admin({ org, ops, me, commit, commitOrg, say, setTab: setAppTab, openAcctView, openInvView }) {
  const hub = shOn(org);   // v56.362: «الإعدادات» أول تبويب وافتراضي (org.uiCfg.setHub=false يعيد البدء بالفروع)
  const [tab, setTab] = useState(hub ? 'home' : 'branches');
  useEffect(() => { if (!hub && tab === 'home') setTab('branches'); }, [hub, tab]);
  // v51.5 (S6): «لوحة مُكتسَب» تظهر لمزوّد المنصة فقط — الخادم يقرر (والمسارات تفحصه من جديد)
  const [isProv, setIsProv] = useState(false);
  useEffect(() => { let on = true; if (TENANT.id === 'default' && authApi.enabled) probeProvider().then(v => { if (on) setIsProv(v); }); return () => { on = false; }; }, []);
  const [bEdit, setBEdit] = useState(null);
  const [uEdit, setUEdit] = useState(null);
  // v56.63 (م-1): تنبيه دائم في شاشة المستخدمين متى كانت إدارة العضويات تتطلب جلسة بخطوتين
  const [mfaHold, setMfaHold] = useState(false);
  useEffect(() => { let on = true; if (tab === 'users' && authApi.enabled) authApi.accessMfaBlocked().then(v => { if (on) setMfaHold(!!v); }, () => { }); return () => { on = false; }; }, [tab]);

  const saveBranch = async (b0) => {
    const isNew = !org.branches.some(x => x.id === b0.id);
    // v56.344 (طلب المالك): رمز الفرع لفواتير نقاط البيع يتولد تلقائيًا للفرع الجديد B01، B02… ويُعدَّل من النموذج
    const b = { ...b0, posCode: String(b0.posCode || '').trim().toUpperCase() || (isNew ? brCodeNext(org.branches) : '') }; if (!b.posCode) delete b.posCode;
    { const e = brCodeErr(org.branches, b); if (e) return say(e, 'no'); }
    // v56.73 (قرار المجلس): ربط حسابات الفروع مفعّل ⇒ صف الفرع الجديد (أو رمز البنك المضاف) يُكتب في الحفظ نفسه
    //   («مستعمل أبدًا» يشمل رموز قيود التاريخ كله، والدفتر المخزّن مفعّل ⇒ يُحمَّل fin_ledger أولًا وإلا يُرفض الحفظ)
    const put = (d) => ({ ...d, branches: isNew ? [...d.branches, b] : d.branches.map(x => x.id === b.id ? b : x) });
    let lr = null;
    if (braWillAlloc(put(org))) { lr = await braLedgerLoad(org); if (braSyncWith(put(org), ops, lr).err) return say('لم يُحفظ الفرع: ' + BRA_FL_MSG, 'no'); }
    let ok;
    try {
      ok = await commitOrg(d => { const r = braSyncWith(put(d), ops, lr); if (r.err) throw new Error(r.err); return r.org; }, {
      actionType: isNew ? 'create' : 'update', targetType: 'branch', targetId: b.id, branchName: b.name,
      title: isNew ? 'أضاف فرعاً جديداً' : 'عدّل بيانات فرع', details: `${b.name} — ${b.city}`
    });
    } catch (e) { return say('لم يُحفظ الفرع: ' + ((e && e.message) || BRA_FL_MSG), 'no'); }
    if (ok === false) return;   // رُفض الحفظ (مثل ربط بنك يبدّل شهرًا مقفلًا): رسالة الرفض ظاهرة والنافذة تبقى — لا رسالة نجاح
    say(isNew ? 'تمت إضافة الفرع' : 'تم تحديث بيانات الفرع'); setBEdit(null);
  };
  const saveUser = async (u) => {
    const isNew = !org.users.some(x => x.id === u.id);
    const email = (u.email || '').trim().toLowerCase();
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('أدخل بريداً إلكترونياً صحيحاً', 'no');
    if (org.users.some(x => x.id !== u.id && (x.email || '').toLowerCase() === email)) return say('هذا البريد مستخدم بحساب آخر', 'no');
    if (isNew && (!u.newPass || u.newPass.length < 6)) return say('كلمة سر الحساب الجديد يجب ألا تقل عن 6 أحرف', 'no');
    if (isNew && u.newPass && u.newPass !== u.newPass.trim()) return say('كلمة السر تبدأ أو تنتهي بمسافة — احذفها ثم أعد الحفظ (المسافات الخفية أشهر سبب لفشل الدخول لاحقاً)', 'no');
    // v15.15 — إصلاح جذري: كان إنشاء حساب المصادقة يجري «بعد» حفظ السجل، وفشله (خصوصاً بريد
    // ما زال قائماً في Firebase من محاولة سابقة) يُبتلع بصمت وتظهر رسالة «تم إنشاء الحساب»
    // بينما كلمة السر الجديدة لم تصل لحساب الدخول إطلاقاً — فيفشل دخول الموظف للأبد بلا
    // تفسير. الصحيح: إنشاء حساب المصادقة أولاً، وعند فشله نوقف الحفظ ونشرح بدقة ماذا يُفعل.
    // v56.3 (V56-019): عند إيقاف التسجيل الذاتي في Firebase يرفض المتصفح الإنشاء، فيُنشأ حساب الدخول
    // من الخادم بحساب الخدمة «بعد» حفظ العضوية (الخادم يشترط أن يكون البريد عضوًا). مع التسجيل مفعّلًا: السلوك السابق كما هو.
    // v56.63 (م-1): سياسة الخطوتين قائمة وجلستك بلا خطوة ثانية ⇒ الخادم يرفض كتابة العضوية — نوقف قبل أي حفظ (لا حفظ نصفي ولا فشل صامت)
    // v56.341 (ش11): حساب «كشك الحضور» جهاز لفرع واحد — لا يُسند إلى حسابك ولا إلى بريد مدير (القواعد ترفضه أيضًا)
    if (u.role === 'kiosk') {
      if (email === String(me.email || '').toLowerCase()) return say('لا يُحوَّل حسابك إلى كشك حضور — أنشئ حسابًا مستقلًا للجهاز', 'no');
      if (!u.branchId) return say('حدد فرع جهاز الكشك', 'no');
      const was = org.users.find(x => x.id === u.id);
      if (was && (ROLES[was.role] || {}).admin) return say('هذا البريد لحساب مدير — لا يصبح كشك حضور. أنشئ حسابًا مستقلًا للجهاز', 'no');
    }
    if (authApi.enabled && await authApi.accessMfaBlocked()) return say(ACCESS_MFA_MSG + ' — من «حسابي ← التحقق بخطوتين» ثم ادخل بالرمز (لم يُحفَظ شيء)', 'no');
    let viaServer = false; const initPass = u.newPass;
    if (authApi.enabled && isNew && u.newPass) {
      try { await authApi.createUser(email, u.newPass); }
      catch (e) {
        const c = String((e && e.code) || '');
        if (c.includes('admin-restricted-operation') || c.includes('operation-not-allowed')) {
          const pw = String(u.newPass);
          if (pw.length < 8 || !/[0-9]/.test(pw) || !/[^0-9]/.test(pw)) return say('كلمة سر الحساب الجديد 8 أحرف على الأقل وتجمع أرقامًا وحروفًا (سياسة الإنشاء من الخادم) — لم يُحفَظ شيء', 'no');
          viaServer = true;
        } else {
          if (c.includes('email-already-in-use')) return say('يوجد حساب دخول قديم بهذا البريد في Firebase وكلمة سره القديمة هي التي ستبقى سارية — لن تُطبَّق كلمة السر الجديدة. الحل: احذف هذا البريد من لوحة Firebase (Authentication → Users) ثم أعد إنشاء المستخدم هنا.', 'no');
          if (c.includes('weak-password')) return say('كلمة السر ضعيفة وفق سياسة Firebase — اختر كلمة أقوى ثم أعد المحاولة', 'no');
          if (c.includes('invalid-email')) return say('البريد الإلكتروني غير مقبول لدى Firebase — تأكد من صياغته', 'no');
          if (c.includes('network')) return say('تعذّر الاتصال بخادم المصادقة — تحقق من الشبكة وأعد المحاولة (لم يُحفَظ شيء)', 'no');
          return say('تعذّر إنشاء حساب الدخول (' + c.replace('auth/', '') + ') — لم يُحفَظ المستخدم. أعد المحاولة', 'no');
        }
      }
    }
    const rec = { ...u, email };
    // v28.1: مع Firebase لا تُخزَّن بصمة كلمة السر في مستند المنشأة، وتغيير كلمة سر حساب قائم يتم برابط على بريده
    if (u.newPass && !authApi.enabled) { rec.passHash = await sha(u.newPass); }
    if (authApi.enabled) { delete rec.passHash; delete rec.pin; }
    let resetMail = '';
    if (authApi.enabled && !isNew && u.newPass) {
      try { await authApi.resetPass(email); resetMail = 'sent'; } catch { resetMail = 'failed'; }
    }
    if (u.newPin) { rec.pinHash = await pinMake(u.newPin); }   // v56.255 (HR-07): ملح لكل رقم + PBKDF2
    delete rec.newPass; delete rec.newPin; delete rec.pin;
    const icG = icOn(org) ? icGrantRec(org.users.find(x => x.id === rec.id), rec, me) : null;   // v56.201 (IC-03): منح دور مميّز ⇒ تنبيه للمالك
    if (await commitOrg(d => ({ ...d, users: isNew ? [...d.users, rec] : d.users.map(x => x.id === rec.id ? rec : x), ...(icG ? { icGrants: [...(d.icGrants || []), icG] } : {}) }), {
      actionType: isNew ? 'create' : 'permission_change', targetType: 'user_account', targetId: rec.id,
      title: isNew ? 'أنشأ مستخدماً جديداً' : 'عدّل بيانات مستخدم', details: `${rec.name} — ${ROLES[rec.role].ar}`
    }) === false) return;
    // مزامنة العضوية وصفة المدير حسب الدور
    // v27.2: فشل المزامنة كان يُبتلع بصمت (upsertMember تعيد false) فيُحفظ المستخدم بلا عضوية خادمية صحيحة
    // ⇒ جهاز فرعه لا يستطيع قراءة/كتابة بياناته. نُبلغ صراحةً.
    let memOk = true;
    if (authApi.enabled) {
      // v56.341 ش11: الكشك يُزال من قائمة المدراء أولًا (القواعد ترفض دور الكشك لبريد في القائمة)
      if (rec.role === 'kiosk' && !(await authApi.syncAdmin(email, false))) memOk = false;
      else memOk = await authApi.upsertMember(email, { active: rec.isActive !== false, editDeny: Object.keys(EDIT_KINDS).filter(k => editPermOf(rec, k).mode === 'deny'), role: rec.role, branchId: rec.branchId || '', branchIds: rec.allowedBranchIds || [], scope: (ROLES[rec.role]?.scope === 'all') ? 'all' : 'branch', employeeId: rec.role === 'kiosk' ? '' : (rec.employeeId || ''), noEmpRec: rec.role !== 'kiosk' && !rec.employeeId && rec.noEmpRec === true });
      const admOk = await authApi.syncAdmin(email, !!ROLES[rec.role]?.admin && rec.isActive !== false);   // v28.1: الموقوف يخرج من قائمة المدراء
      if (memOk && !admOk && ROLES[rec.role]?.admin) say('حُفظ المستخدم لكن تعذّر إدراجه في قائمة المدراء على الخادم — نفّذ الحفظ من حساب مسؤول النظام الأول', 'no');
    }
    // v56.3: إنشاء حساب الدخول من الخادم بعد ثبوت العضوية (التسجيل الذاتي موقوف)
    let srvErr = '';
    if (viaServer && memOk) {
      try { await usersApi('password', { email, password: initPass }); }
      catch (e) { srvErr = (e && e.message) || 'خطأ غير معروف'; }
    }
    if (viaServer && memOk && srvErr) { setUEdit(null); return say('حُفظ المستخدم وعضويته، لكن تعذّر إنشاء حساب الدخول من الخادم (' + srvErr + ') — عالج السبب ثم افتح المستخدم واضغط «تعيين كلمة السر»', 'no'); }
    if (!memOk) say('حُفظ المستخدم في المنصة، لكن تعذّرت مزامنة عضويته على الخادم (حسابك ليس ضمن قائمة المدراء على الخادم) — لن يستطيع هذا المستخدم قراءة/كتابة بيانات فرعه حتى تُنفَّذ «مزامنة صلاحيات الأعضاء» من حساب مسؤول النظام الأول', 'no');
    else if (resetMail === 'sent') say('تم تحديث الحساب — كلمة السر لا تُغيَّر من هنا؛ أُرسل للمستخدم رابط تعيين كلمة سر جديدة على بريده ✓');
    else if (resetMail === 'failed') say('تم تحديث الحساب، لكن كلمة السر لم تتغير: تعذّر إرسال رابط التعيين إلى بريد المستخدم — أعد المحاولة', 'no');
    else say(isNew ? 'تم إنشاء الحساب — يدخل ببريده وكلمة سره ✓' : 'تم تحديث الحساب');
    setUEdit(null);
  };

  const delUser = async (u) => {
    if (u.id === me.id) return say('لا يمكنك حذف حسابك الحالي', 'no');
    if ((ROLES[u.role] || {}).admin && org.users.filter(x => x.isActive && (ROLES[x.role] || {}).admin).length <= 1) {
      return say('لا يمكن حذف آخر حساب مدير نشط في المنصة', 'no');
    }
    if (authApi.enabled && await authApi.accessMfaBlocked()) return say(ACCESS_MFA_MSG + ' — من «حسابي ← التحقق بخطوتين» ثم ادخل بالرمز (لم يُحذف شيء)', 'no');   // v56.63
    if (!window.confirm(`سيُحذف حساب «${u.name}» (${u.email}) نهائياً من المنصة، ويصبح بريده متاحاً لإنشاء حساب جديد به. إغلاقاته وسجلاته السابقة تبقى محفوظة في فرعها. هل أنت متأكد؟`)) return;
    // v56.130 (ضابط): إيقاف العضوية على الخادم أولًا — إن فشل لا يُحذف شيء (كان يُحذف من القائمة وتبقى صلاحيته على البيانات فعّالة بصمت)
    if (authApi.enabled) {
      let offOk = false; try { offOk = await authApi.upsertMember(u.email, { active: false }); } catch { offOk = false; }
      if (offOk === false) return say('تعذّر إيقاف عضوية «' + u.name + '» على الخادم — لم يُحذف شيء؛ تحقق من الاتصال وأعد المحاولة', 'no');
    }
    if (await commitOrg(d => ({ ...d, users: d.users.filter(x => x.id !== u.id) }), {
      actionType: 'delete', targetType: 'user_account', targetId: u.id, title: 'حذف مستخدماً', details: `${u.name} — ${u.email}`
    }) === false) return say('أُوقفت عضوية «' + u.name + '» (لا يصل إلى البيانات)، لكن تعذّر حذفه من قائمة المستخدمين — أعد المحاولة', 'no');
    if (authApi.enabled) {
      // v28.1: المحذوف يخرج من قائمة المدراء على الخادم — وإلا بقي قادرًا على إعادة تفعيل عضويته بنفسه
      let admOut = false;
      try { admOut = await authApi.syncAdmin(u.email, false); } catch { admOut = false; }
      if (!admOut && (ROLES[u.role] || {}).admin) return say('حُذف الحساب من المنصة، لكن تعذّر إخراجه من قائمة المدراء على الخادم — نفّذ الحذف من حساب مسؤول النظام الأول أو أزل بريده من platform/admins في Firebase', 'no');
    }
    say('تم حذف الحساب');
  };

  // v27.1 — إعادة مزامنة عضويات الخادم (members/{email}: الفرع/النطاق/الدور) لكل المستخدمين — هي ما تعتمد عليه
  // قواعد Firestore لعزل الفروع؛ عضوية بلا فرع صحيح = جهاز الفرع يقرأ نسخة قديمة ولا يستطيع حفظ أي شيء سحابيًا.
  const [memSync, setMemSync] = useState(null);
  const syncMembers = async () => {
    if (!authApi.enabled) return say('المصادقة السحابية غير مفعّلة في هذه النسخة', 'no');
    if (await authApi.accessMfaBlocked()) return say(ACCESS_MFA_MSG + ' — من «حسابي ← التحقق بخطوتين» ثم ادخل بالرمز', 'no');   // v56.63
    setMemSync('busy');
    let ok = 0, fail = 0; const failed = [];
    for (const u of (org.users || [])) {
      if (!u.email) continue;
      const r = await authApi.upsertMember(u.email, { active: u.isActive !== false, editDeny: Object.keys(EDIT_KINDS).filter(k => editPermOf(u, k).mode === 'deny'), role: u.role, branchId: u.branchId || '', branchIds: u.allowedBranchIds || [], scope: (ROLES[u.role]?.scope === 'all') ? 'all' : 'branch', employeeId: u.role === 'kiosk' ? '' : (u.employeeId || ''), noEmpRec: u.role !== 'kiosk' && !u.employeeId && u.noEmpRec === true });
      if (r) { ok++; try { await authApi.syncAdmin(u.email, !!ROLES[u.role]?.admin && u.isActive !== false); } catch { } } else { fail++; failed.push(u.name || u.email); }
    }
    setMemSync({ ok, fail, failed });
    if (fail) say('تعذّرت مزامنة ' + fail + ' عضوية (' + failed.slice(0, 3).join('، ') + (fail > 3 ? '…' : '') + ') — حسابك ليس ضمن قائمة المدراء على الخادم (platform/admins)؛ نفّذها من حساب مسؤول النظام الأول', 'no');
    else say('زُومنت عضويات ' + ok + ' مستخدم مع الخادم ✓ — أعد الدخول على أجهزة الفروع');
  };

  const admTabs = [hub && { id: 'home', ar: 'الإعدادات' }, { id: 'branches', ar: 'الفروع' }, { id: 'users', ar: 'المستخدمون والصلاحيات' }, { id: 'cats', ar: 'بنود المصروف والميزانيات' }, { id: 'delivery', ar: 'تطبيقات التوصيل' },
    { id: 'perms', ar: 'مصفوفة الصلاحيات' }, { id: 'appperms', ar: 'ظهور التطبيقات للمستخدمين' }, { id: 'system', ar: 'بيانات الشركة والنسخ الاحتياطي' }, { id: 'maint', ar: 'صيانة النظام' },
    me && me.role === 'system_admin' && { id: 'claude', ar: 'ربط Claude' }, isProv && { id: 'provider', ar: 'لوحة مُكتسَب' }].filter(Boolean);
  return (
    <div className="grid" style={{ gap: 14 }}>
      <Top3Tabs cur={tab} onPick={setTab} items={admTabs} />   {/* v56.229: في مُتوازن التبويبات في الشريط العلوي */}
      <div className="row">
        {!ui3On() && <>
        {hub && <button className={'btn sm' + (tab === 'home' ? ' pri' : ' gh')} onClick={() => setTab('home')} data-adm-home><Settings size={14} />الإعدادات</button>}
        <button className={'btn sm' + (tab === 'branches' ? ' pri' : ' gh')} onClick={() => setTab('branches')}>
          <Building2 size={14} />الفروع
        </button>
        <button className={'btn sm' + (tab === 'users' ? ' pri' : ' gh')} onClick={() => setTab('users')}>
          <Users size={14} />المستخدمون والصلاحيات
        </button>
        <button className={'btn sm' + (tab === 'cats' ? ' pri' : ' gh')} onClick={() => setTab('cats')}>
          <Receipt size={14} />بنود المصروف والميزانيات
        </button>
        <button className={'btn sm' + (tab === 'delivery' ? ' pri' : ' gh')} onClick={() => setTab('delivery')}>
          <Truck size={14} />تطبيقات التوصيل
        </button>
        <button className={'btn sm' + (tab === 'perms' ? ' pri' : ' gh')} onClick={() => setTab('perms')}>
          <ShieldCheck size={14} />مصفوفة الصلاحيات
        </button>
        <button className={'btn sm' + (tab === 'appperms' ? ' pri' : ' gh')} onClick={() => setTab('appperms')}>
          <Grid3x3 size={14} />ظهور التطبيقات للمستخدمين
        </button>
        <button className={'btn sm' + (tab === 'system' ? ' pri' : ' gh')} onClick={() => setTab('system')}>
          <Settings size={14} />بيانات الشركة والنسخ الاحتياطي
        </button>
        <button className={'btn sm' + (tab === 'maint' ? ' pri' : ' gh')} onClick={() => setTab('maint')}>
          <Activity size={14} />صيانة النظام
        </button>
        {me && me.role === 'system_admin' && <button className={'btn sm' + (tab === 'claude' ? ' pri' : ' gh')} data-tab-claude onClick={() => setTab('claude')}><Link2 size={14} />ربط Claude</button>}
        {isProv && <button className={'btn sm mq-prov-tab' + (tab === 'provider' ? ' pri' : ' gh')} onClick={() => setTab('provider')}>
          <Store size={14} />لوحة مُكتسَب
        </button>}
        </>}
        {(tab === 'branches' || tab === 'users') && <button className="btn pri" style={{ marginInlineStart: 'auto' }}
          onClick={() => tab === 'branches'
            ? setBEdit(newBranchDraft())
            : setUEdit({ id: uid('u'), name: '', email: '', role: 'branch_manager', newPass: '', branchId: org.branches[0]?.id, allowedBranchIds: [], isActive: true, createdAt: today() })}>
          <Plus size={15} />{tab === 'branches' ? 'فرع جديد' : 'مستخدم جديد'}
        </button>}
      </div>

      {tab === 'branches' && <ActCard org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'branches' && <DomainsCard org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'branches' && <CatsCard org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'branches' && (
        <div className="grid g2">
          {org.branches.map(b => (
            <div key={b.id} className="card">
              <div className="card-h">
                <div className="card-t"><Store size={15} color="var(--brass)" />{b.name}</div>
                <span className={'badge ' + (b.isActive ? 'b-mint' : 'b-dim')}>{b.isActive ? 'نشط' : 'موقوف'}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 2 }}>
                <div>المدينة: {b.city} · المسؤول: {b.managerName}</div>
                <div>الجوال: <span className="num">{b.phone}</span> · نهاية الوردية: <span className="num">{b.shiftEndTime}</span></div>
                <div>العهدة الافتراضية: <span className="num" style={{ color: 'var(--brass)' }}>{money(b.defaultFloat)}</span> ر.س</div>
                {b.posCode && <div data-br-poscode-show>رمز الفرع في فواتير نقاط البيع: <span className="num" dir="ltr" style={{ color: 'var(--brass)' }}>{b.posCode}</span></div>}   {/* v56.344 */}
                {actOn(org) && <div data-bract>النشاط: <b style={{ color: 'var(--brass)' }} data-noact>{ACT_TPL[brActRaw(b)].ar}</b></div>}   {/* v56.363 */}
                {domCfgOf(org).on && <div data-brdom>المجال: <b style={{ color: 'var(--brass)' }}>{(b.domains || []).length ? b.domains.join('، ') : 'كل المجالات'}</b></div>}
                {(b.bankName || b.bankIban) && <div>🏦 بنك الفرع: <b style={{ color: 'var(--brass)' }}>{b.bankName || '—'}</b>{b.bankIban ? <> · <span className="num" style={{ direction: 'ltr', unicodeBidi: 'embed' }}>{b.bankIban}</span></> : ''}</div>}
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn sm" onClick={() => setBEdit(b)}>تعديل</button>
                <button className="btn sm gh" onClick={() => saveBranch({ ...b, isActive: !b.isActive })}>
                  {b.isActive ? 'إيقاف' : 'تفعيل'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="card">
          {mfaHold && <div className="note" data-mfahold style={{ marginBottom: 10, borderColor: 'var(--rose)' }}><Lock size={13} /> {ACCESS_MFA_MSG} — سياسة التحقق بخطوتين مفعّلة على المنشأة، فلا يُضاف مستخدم ولا يُعدَّل دوره أو فرعه ولا يُحذف إلا من جلسة دخلت بالرمز (من «حسابي ← التحقق بخطوتين»).</div>}
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <InfoNote t="عضوية الحسابات وعزل الفروع" className="note" style={{ flex: 1, minWidth: 260 }}>قواعد الخادم تعزل الفروع اعتمادًا على «عضوية» كل حساب (الفرع/النطاق). إن ظهر على جهاز فرع شريط أحمر «لن تُحفظ أي بيانات» أو اختفى حضور/إغلاق بعد إعادة التحميل، اضغط «مزامنة صلاحيات الأعضاء» ثم أعد الدخول على ذلك الجهاز.</InfoNote>
            <button className="btn sm" disabled={memSync === 'busy'} onClick={syncMembers} title="إعادة كتابة members/{email} لكل المستخدمين من سجلاتهم هنا"><ShieldCheck size={13} />{memSync === 'busy' ? 'جارٍ المزامنة…' : 'مزامنة صلاحيات الأعضاء'}</button>
            {memSync && memSync !== 'busy' && <span className={'badge ' + (memSync.fail ? 'b-rose' : 'b-mint')}>{memSync.ok} ✓{memSync.fail ? ' · ' + memSync.fail + ' ✗' : ''}</span>}
          </div>
          <div className="tw">
            <table className="tb">
              <thead><tr><th>المستخدم</th><th>الدور</th><th>النطاق</th><th>الحالة</th><th></th></tr></thead>
              <tbody>
                {org.users.map((u, i) => (
                  <tr key={u.id}>
                    <td>
                      <div className="row" style={{ gap: 9, flexWrap: 'nowrap' }}>
                        <div className="av" style={{ background: clr(i), margin: 0 }}>{u.name.charAt(0)}</div>
                        <div><div style={{ fontSize: 12.5, fontWeight: 600 }}>{u.name}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--faint)' }}>{u.email}</div></div>
                      </div>
                    </td>
                    <td><span className={'badge ' + (ROLES[u.role] || ROLES.cashier).badge}>{(ROLES[u.role] || ROLES.cashier).ar.split('—')[0]}</span></td>
                    <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>
                      {(ROLES[u.role] || ROLES.cashier).scope === 'all' ? 'جميع الفروع'
                        : (ROLES[u.role] || ROLES.cashier).scope === 'own' ? (org.branches.find(b => b.id === u.branchId)?.name || '—')
                          : `${(u.allowedBranchIds || []).length} فرع مصرّح`}
                    </td>
                    <td><span className={'badge ' + (u.isActive ? 'b-mint' : 'b-dim')}>{u.isActive ? 'نشط' : 'موقوف'}</span></td>
                    <td>
                      <div className="row" style={{ gap: 5, flexWrap: 'nowrap' }}>
                        <button className="btn sm" onClick={() => setUEdit(u)}>تعديل</button>
                        <button className="btn sm gh" onClick={() => saveUser({ ...u, isActive: !u.isActive })} title={u.isActive ? 'إيقاف الحساب' : 'تفعيل الحساب'}>
                          {u.isActive ? <Lock size={12} /> : <Check size={12} />}
                        </button>
                        <button className="btn sm gh" onClick={() => delUser(u)} title="حذف الحساب نهائياً" style={{ color: 'var(--rose)' }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'cats' && <CategoriesPanel org={org} ops={ops} commitOrg={commitOrg} say={say} />}
      {tab === 'delivery' && <DeliveryAppsPanel org={org} ops={ops} commitOrg={commitOrg} say={say} />}
      {tab === 'appperms' && <AppsEntCard org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'appperms' && <AppPermsPanel org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'provider' && isProv && <ProviderConsole say={say} />}
      {tab === 'claude' && <ClaudeLink org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} />}
      {tab === 'home' && hub && <SettingsHome tabs={admTabs} setAdminTab={setTab} org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} setTab={setAppTab} openAcctView={openAcctView} openInvView={openInvView} />}
      {tab === 'maint' && <SystemMaintenance org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} />}
      {tab === 'system' && !spNavOn(org) && <GroupCard org={org} commitOrg={commitOrg} say={say} />}
      {tab === 'system' && !spNavOn(org) && <EntReadyCard org={org} ops={ops} commitOrg={commitOrg} say={say} />}   {/* v56.366 جاهزية المنشأة — مطفأة افتراضيًا */}
      {tab === 'system' && !spNavOn(org) && <TplCard org={org} ops={ops} commitOrg={commitOrg} say={say} />}   {/* v56.365 قالب منشأة جديدة — يظهر مع منشآت المجموعة فقط */}
      {tab === 'system' && <SystemPanel org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say}
        orgExtra={<><GroupCard org={org} commitOrg={commitOrg} say={say} /><EntReadyCard org={org} ops={ops} commitOrg={commitOrg} say={say} /><TplCard org={org} ops={ops} commitOrg={commitOrg} say={say} /></>} />}   {/* v56.380: مع الأقسام تنتقل بطاقات المجموعة إلى قسم «المنشأة» */}
      {tab === 'perms' && (() => {
        const roleIds = ['system_admin', 'general_management', 'head_office', 'finance_department', 'cost_controller', 'regional_manager', 'branch_manager', 'cashier'];
        return (
          <div className="grid" style={{ gap: 12 }}>
            {icOn(org) && <IcAccessCard org={org} me={me} commitOrg={commitOrg} say={say} />}
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><ShieldCheck size={15} color="var(--brass)" />مصفوفة الصلاحيات — من يرى ماذا (المصدر الواحد للحقيقة)</div>
              <div className="tw">
                <table className="tb" style={{ fontSize: 11.5 }}>
                  <thead><tr><th>الشاشة</th>{roleIds.map(r => <th key={r} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{(ROLES[r]?.ar || r).split(' — ')[0]}</th>)}</tr></thead>
                  <tbody>
                    {ALL_TABS.map(t => (
                      <tr key={t}>
                        <td style={{ fontWeight: 600 }}>{TAB_AR[t] || t}</td>
                        {roleIds.map(r => {
                          const ok = (ROLES[r]?.tabs || []).includes(t);
                          return <td key={r} style={{ textAlign: 'center', color: ok ? 'var(--mint)' : 'var(--faint)', fontWeight: ok ? 800 : 400 }}>{ok ? '✓' : '—'}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card" style={{ background: 'rgba(200,162,74,.04)', borderStyle: 'dashed' }}>
              <div style={{ fontSize: 11.5, color: 'var(--dim)', lineHeight: 2 }}>
                <b style={{ color: 'var(--brass-t)' }}>صلاحيات الكتابة الحساسة (إضافة إلى رؤية الشاشات):</b><br />
                • القيود اليدوية والأصول والتسوية البنكية وأوامر الشراء والمخزون: الأدوار كاملة النطاق (مسؤول النظام، الإدارة العليا، المكتب الرئيسي، المحاسب الرئيسي)<br />
                • تفعيل الضريبة ونسبتها، إدارة المستخدمين والفروع، إدارة التطبيقات: أدوار الإدارة فقط (مسؤول النظام، الإدارة العليا)<br />
                • الاعتماد النهائي للإغلاقات: أصحاب صفة «معتمِد» — والقيود التلقائية لا يعدّلها أحد: تصحيح المصدر يصحّح قيده<br />
                • مدير الفرع والكاشير: إدخال إغلاقات فرعهم فقط، وإضافة الشركاء عبر «طلب اعتماد» يقرّه المركز
              </div>
            </div>
          </div>
        );
      })()}

      {bEdit && <BranchForm b={bEdit} org={org} say={say} onSave={saveBranch} onClose={() => setBEdit(null)} />}
      {uEdit && <UserForm u={uEdit} org={org} onSave={saveUser} onClose={() => setUEdit(null)} canPw={me && me.role === 'system_admin'} />}
    </div>
  );
}

/* v56.363 — نشاط لكل فرع (طلب المالك 2026-12-18): مفتاح المنشأة وشرحه. نشاط كل فرع يُختار من «تعديل» الفرع. عرض فقط. */
function ActCard({ org, commitOrg, say }) {
  const on = actOn(org); const c = actCounts(org); const [busy, setBusy] = useState(false);
  const flip = async (v) => { if (busy) return; setBusy(true);
    try { const ok = await commitOrg(d => ({ ...d, actCfg: { ...(d.actCfg || {}), on: !!v } }), { actionType: 'update', targetType: 'system_settings', targetId: 'actCfg', title: (v ? 'فعّل' : 'أطفأ') + ' «' + ACT_TITLE + '»', details: JSON.stringify({ on: !!v }) });
      if (ok !== false) say(v ? 'فُعّل — اختر نشاط كل فرع من «تعديل» الفرع ✓' : 'أُطفئ — كل الفروع بالسلوك السابق ✓'); }
    finally { setBusy(false); } };
  return (<div className="card" data-actcard data-noact style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Store size={15} color="var(--brass)" />{ACT_TITLE}</div>
      <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label={ACT_TITLE} checked={on} disabled={busy} onChange={e => flip(e.target.checked)} />تفعيل اختلاف النشاط بين الفروع</label></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      لكل فرع نشاط رئيسي: <b>{ACT_TPL.food.ar}</b> (الوضع الحالي) أو <b>{ACT_TPL.retail.ar}</b>. في فرع التجزئة تُخفى أقسام المطعم في نقطة البيع (نوع الطلب والطاولات والمطبخ والنادل)
      وقسم تطبيقات التوصيل في الإغلاق اليومي ما لم يكن فيه مبلغ، وأقسام التحضير والإنتاج وهندسة القائمة في المخزون، وتصير «تكلفة الطعام» «تكلفة البضاعة» حين تكون كل فروعك تجزئة.
      عرض فقط: لا يتغير رقم ولا قيد ولا حركة مخزون، والتقارير المجمعة كما هي. الإطفاء يعيد كل شيء كما كان فورًا.
      {on && <div data-actcounts style={{ marginTop: 4 }}>الفروع الآن: {ACT_TPL.food.ar} <b className="num">{c.food}</b> · {ACT_TPL.retail.ar} <b className="num">{c.retail}</b></div>}</div>
  </div>);
}

/* v53.0 — مجالات النشاط: خيار إظهار الأصناف والمنتجات في كل فرع حسب مجاله */
function DomainsCard({ org, commitOrg, say }) {
  const C = domCfgOf(org); const [txt, setTxt] = useState(C.list.join('، ')); const [open, setOpen] = useState(false);
  const save = async (next) => {
    const ok = await commitOrg(d => ({ ...d, domainCfg: { ...(d.domainCfg || {}), ...next } }), { actionType: 'update', targetType: 'system_settings', targetId: 'domainCfg', title: 'عدّل إعداد مجالات النشاط', details: JSON.stringify(next) });
    if (ok !== false) say('حُفظ ✓');
  };
  const saveList = () => { const L = [...new Set(txt.split(/[،,\n]/).map(x => x.trim()).filter(Boolean))].slice(0, 20); if (!L.length) return say('اكتب مجالًا واحدًا على الأقل', 'no'); save({ list: L }); };
  return (<div className="card" data-domcard style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Grid3x3 size={15} color="var(--brass)" />مجالات النشاط</div>
      <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label="إظهار حسب المجال" checked={C.on} onChange={e => save({ on: e.target.checked })} />إظهار الأصناف والمنتجات في كل فرع حسب مجاله</label></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      عند التفعيل يرى كل فرع في نقطة البيع والمستودع والجرد أصناف ومنتجات مجاله فقط. حدّد مجال الفرع من «تعديل» الفرع، ومجال الصنف أو المنتج من شاشة المخزون.
      الصنف أو المنتج بلا مجال مشترك لكل الفروع، والفرع بلا مجال يرى الكل، والصنف الذي له رصيد في مستودع الفرع لا يُخفى. التقارير المركزية لا تتأثر.
      <button type="button" className="pos-link" style={{ marginInlineStart: 6 }} onClick={() => setOpen(o => !o)}>{open ? 'إخفاء القائمة' : 'تعديل قائمة المجالات (' + C.list.length + ')'}</button></div>
    {open && <div className="row" style={{ gap: 6, marginTop: 8 }}><input className="inp" aria-label="قائمة المجالات" style={{ flex: 1 }} value={txt} onChange={e => setTxt(e.target.value)} placeholder="مطعم، مقهى، كشك" />
      <button className="btn sm pri" onClick={saveList}>حفظ القائمة</button></div>}
  </div>);
}

/* v53.0 — فئات المنتجات والأصناف المُدارة: لكل فئة نطاقها ومجالاتها، ويرثها ما لا مجال خاص له */
function CatsCard({ org, commitOrg, say }) {
  const L = catListOf(org); const [ed, setEd] = useState(null); const [open, setOpen] = useState(false);
  const legacy = [...new Set([...(org.products || []), ...(org.items || [])].map(p => String(p.cat || '').trim()).filter(Boolean))].filter(n => !L.some(c => c.name === n));
  const write = (next, title, details, rename) => commitOrg(d => {
    let out = { ...d, catList: next };
    if (rename && rename.from !== rename.to) { const fx = (arr) => (arr || []).map(x => String(x.cat || '').trim() === rename.from ? { ...x, cat: rename.to } : x); out = { ...out, products: fx(d.products), items: fx(d.items) }; }
    return out; }, { actionType: 'update', targetType: 'system_settings', targetId: 'catList', title, details });
  const save = async () => {
    const name = String(ed.name || '').trim(); if (name.length < 2) return say('اسم الفئة مطلوب', 'no');
    if (L.some(c => c.name === name && c.id !== ed.id)) return say('الفئة «' + name + '» موجودة', 'no');
    const old = L.find(c => c.id === ed.id); const rec = { id: ed.id || uid('cat'), name, for: ed.for || 'both', domains: ed.domains || [] };
    const next = old ? L.map(c => c.id === rec.id ? rec : c) : [...L, rec];
    const ok = await write(next, old ? 'عدّل فئة' : 'أضاف فئة', name + ' · ' + CAT_FOR[rec.for] + (rec.domains.length ? ' · ' + rec.domains.join('، ') : ''), old ? { from: old.name, to: name } : null);
    if (ok !== false) { setEd(null); say('حُفظت الفئة ✓'); }
  };
  const del = async (c) => { const n = [...(org.products || []), ...(org.items || [])].filter(x => String(x.cat || '').trim() === c.name).length;
    if (!window.confirm('حذف الفئة «' + c.name + '»؟' + (n ? '\n' + n + ' منتج/صنف يحمل اسمها يبقى كما هو بلا مجال موروث.' : ''))) return;
    if (await write(L.filter(x => x.id !== c.id), 'حذف فئة', c.name) !== false) say('حُذفت الفئة'); };
  const importLegacy = async () => { const next = [...L, ...legacy.map(n => ({ id: uid('cat'), name: n, for: 'both', domains: [] }))];
    if (await write(next, 'استورد الفئات الحالية', legacy.join('، ')) !== false) say('استُوردت ' + legacy.length + ' فئة ✓'); };
  return (<div className="card" data-catscard style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Grid3x3 size={15} color="var(--brass)" />فئات المنتجات والأصناف</div>
      <button className="btn sm" onClick={() => setOpen(o => !o)}>{open ? 'إخفاء' : 'إدارة الفئات (' + L.length + ')'}</button></div>
    <InfoNote t="فئات المنتجات والأصناف" style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>اختر لكل فئة مجالها مرة واحدة (مثل «مشروبات ساخنة» ← مقهى)، فيرث كل منتج أو صنف في الفئة مجالها ما لم يُحدَّد له مجال خاص. الفئة تظهر في نماذج المنتج والصنف وفي تصفية القوائم ونقطة البيع.</InfoNote>
    {open && <div style={{ marginTop: 8 }}>
      {L.map(c => <div key={c.id} className="row" data-cat={c.name} style={{ gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
        <b>{c.name}</b><span className="badge b-dim">{CAT_FOR[c.for]}</span><span style={{ fontSize: 12, color: 'var(--dim)', flex: 1 }}>{c.domains.length ? c.domains.join('، ') : 'كل المجالات'}</span>
        <button className="btn sm gh" onClick={() => setEd({ ...c })}>تعديل</button><button className="btn sm gh" onClick={() => del(c)}><Trash2 size={13} /></button></div>)}
      {!L.length && <div className="empty">لا فئات بعد.</div>}
      <div className="row" style={{ gap: 6, marginTop: 8 }}><button className="btn sm pri" onClick={() => setEd({ name: '', for: 'both', domains: [] })}><Plus size={13} />فئة جديدة</button>
        {legacy.length > 0 && <button className="btn sm gh" onClick={importLegacy}>استيراد الفئات المكتوبة حاليًا ({legacy.length})</button>}</div>
      {ed && <div className="card" style={{ marginTop: 8, background: 'var(--ink)' }} data-catedit>
        <div className="grid g2"><Field label="اسم الفئة"><input className="inp" aria-label="اسم الفئة" value={ed.name} onChange={e => setEd(x => ({ ...x, name: e.target.value }))} placeholder="مشروبات ساخنة" /></Field>
          <Field label="تخص"><select className="sel" aria-label="تخص" value={ed.for} onChange={e => setEd(x => ({ ...x, for: e.target.value }))}>{Object.entries(CAT_FOR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field></div>
        <Field label="مجال الفئة"><DomainChips org={org} value={ed.domains} onChange={v => setEd(x => ({ ...x, domains: v }))} /></Field>
        <div className="row" style={{ gap: 6 }}><button className="btn sm pri" onClick={save}>حفظ الفئة</button><button className="btn sm gh" onClick={() => setEd(null)}>إلغاء</button></div>
      </div>}
    </div>}
  </div>);
}

