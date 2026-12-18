/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useMemo, useEffect } from 'react';
import { authApi } from '../../storage';
import { Trash2, ChevronRight, Plus, Printer, Settings, ArrowUp, Check, Bell, X, TrendingUp, TrendingDown, ArrowLeftRight, Users, Search } from 'lucide-react';
import { DocLink, ibanNorm, requestIban } from '../../App.jsx';   // v40.9
import { fiVoidLbl } from '../../App.jsx';   // v56.83 (مراجعة التصميم 5): زر الإلغاء المالي بمفتاح ترجمة مستقل (Void)
import { whtOn, whtTypes } from '../../App.jsx';   // v56.47 (E7) ضريبة الاستقطاع
import { rcmOn } from '../../App.jsx';
import { jeMemoOf } from '../../App.jsx';   // v56.227 تنبيه الحركة اليدوية مع «الشريك على سطر القيد»
import { supBalOn, custBalOf } from '../../App.jsx';   // v56.214 بطاقة رصيد العميل (معطّلة افتراضيًا)
import { CustBalCard } from './CustBalCard.jsx';   // v56.51 (1) الوسم نفسه للاحتساب العكسي
import { finImmutOn, fiCanVoid, fiVoidApply, fiReversal, fiRevOk, fiAskReason, FI_REASON_MSG, FI_ROLE_MSG, today as fiToday } from '../../App.jsx';   // v56.79 قرار المالك O1: إلغاء/قيد عكسي بدل الحذف
// v56.47 (E7): وسم «غير مقيم» والدولة ونوع الاستقطاع الافتراضي على بطاقة المورد — يُحفظ فقط إن وُسم (البطاقة بلا وسم كما كانت)
const whtOfSup = (s) => (s && s.nonResident ? { nonResident: true, country: s.country || '', whtType: s.whtType || '' } : {});
const whtPatch = (c) => (c.nonResident ? { nonResident: true, ...(String(c.country || '').trim() ? { country: String(c.country).trim().slice(0, 60) } : {}), ...(c.whtType ? { whtType: c.whtType } : {}) } : {});
const whtStrip = (s) => { const { nonResident: _a, country: _b, whtType: _c, ...r } = s; return r; };
import { ContactsImport } from './ContactsImport.jsx';   // v46.6
import { BalCell, Field, Kpi, LOCK_MSG, Modal, MoneyField, NationalAddressFields, PT_SRC, PT_TYPE, PartnerChip, ROLES, buildPartners, contactFields, contactOf, money, naErr, naHas, naMissing, nextPartnerCode, nowISO, periodLocked, printPartnerStatement, today, uid, waNum } from '../../App.jsx';
import { soAdvCust } from '../../App.jsx';   // v56.326 مربع الدفعات المقدمة في كشف العميل
import { InfoNote } from '../ui/InfoTip.jsx';
import { ActLogButton } from '../ui/ActLog.jsx';   // v56.316 سجل النشاط لبطاقة العميل/المورد (org.actLog.sales، مُفعّل افتراضيًا منذ v56.322)
import { hrpCan } from '../../hr-pii.js';   // v56.241 (H2b) قرار المالك: رواتب الموظفين بالإجمالي فقط لمن لا يملك صلاحيتها   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { PartyPick } from '../ui/PartyPick.jsx';
import { partyPickOn, partyFieldsMatch } from '../../party-pick.js';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)

export function Partners({ org, ops, me, commit, commitOrg, say, pulse }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [openKey, setOpenKey] = useState(null);
  const [addP, setAddP] = useState(null);
  const [tx, setTx] = useState(null);
  const canEdit = ROLES[me.role]?.scope !== 'own';
  const canPosCredit = !!(ROLES[me.role]?.admin || me.role === 'finance_department');   // v56.46: وسم «مؤهل للآجل من الكاشير» لمسؤول النظام والإدارة المالية
  const pcFlag = (c, prev) => canPosCredit ? (c.type || 'customer') === 'customer' && !!c.posCredit && !String(c.tax || '').trim() : !!(prev && prev.posCredit);
  // كتابة سجل الرئيسي (مع المصادقة السحابية) للمدراء فقط
  const canWriteOrgP = !(typeof window !== 'undefined' && window.__forceOrgReadonly) && (!authApi.enabled || !!ROLES[me.role]?.admin);
  const pendReqs = ops.partnerRequests || [];

  const partners = useMemo(() => buildPartners(org, ops), [org, ops]);
  const cur = partners.find(p => p.key === openKey);
  const [merged, setMerged] = useState(false);
  const [impC, setImpC] = useState(false);   // v46.6 استيراد جهات الاتصال
  // v46.6 — ربط مورد بعميل (نفس الجهة) في الاتجاهين، أو فكّه
  const linkTo = async (a, otherKey) => {
    const b = otherKey ? partners.find(p => p.key === otherKey) : partners.find(p => p.key === a.linkKey);
    const pairs = {}; const set = (p, v) => { if (p) pairs[p.key] = v; };
    if (otherKey) { set(a, otherKey); set(b, a.key); } else { set(a, ''); set(b, ''); }
    const keyOf = (x, pre) => x.key || (pre + x.id);
    const ok = await commitOrg(d => ({ ...d,
      suppliers: (d.suppliers || []).map(x => keyOf(x, 'sup:') in pairs ? { ...x, linkKey: pairs[keyOf(x, 'sup:')] } : x),
      partners: (d.partners || []).map(x => keyOf(x, 'cust:') in pairs ? { ...x, linkKey: pairs[keyOf(x, 'cust:')] } : x) }),
      { actionType: 'update', targetType: 'partner', targetId: a.key, title: otherKey ? 'ربط عميل بمورد (نفس الجهة)' : 'فك ربط عميل ومورد', details: a.name + (b ? ' ⇄ ' + b.name : '') });
    if (ok !== false) { say(otherKey ? 'رُبطت الجهتان ✓ — الكشف الموحّد والمقاصّة متاحان' : 'فُكّ الربط'); if (!otherKey) setMerged(false); }
  };
  // v30.6 — موردون سُجّلوا سابقًا كشركاء عامين (لا تراهم المشتريات): نقلهم لسجل الموردين بنفس المفتاح فتبقى حركاتهم
  const strayS = (org.partners || []).filter(pt => pt.type === 'supplier');
  const moveStray = async () => {
    const ok = await commitOrg(d => {
      const mv = (d.partners || []).filter(pt => pt.type === 'supplier');
      const have = new Set((d.suppliers || []).map(x => x.id));
      return { ...d, partners: (d.partners || []).filter(pt => pt.type !== 'supplier'),
        suppliers: [...(d.suppliers || []), ...mv.filter(pt => !have.has(pt.id)).map(pt => ({ ...contactOf(pt), id: pt.id, key: pt.key || ('cust:' + pt.id), code: pt.code, name: pt.name, category: pt.cat || '', phone: pt.phone || '', vatNo: pt.vatNo || pt.tax || '', address: pt.address || '', taxable: !!pt.taxable, terms: Number(pt.terms) || 0 }))] };
    }, { actionType: 'update', targetType: 'user_account', targetId: 'stray-suppliers', need: 'edit', title: 'نقل موردين إلى سجل الموردين', details: strayS.map(x => x.name).join('، ') });
    if (ok) say('نُقل ' + strayS.length + ' مورد إلى سجل الموردين — يظهرون الآن في المشتريات وأرصدتهم كما هي ✓');
  };

  // ترسيخ الأكواد على البطاقات القديمة مرة واحدة — حتى لا تتغير الأرقام بعد أي حذف مستقبلي
  useEffect(() => {
    if (!commitOrg || !canEdit || !canWriteOrgP) return;
    const missing = (org.suppliers || []).some(s => !s.code) || (org.employees || []).some(e => !e.code) || (org.partners || []).some(pt => !pt.code);
    if (!missing) return;
    const codeMap = new Map(partners.map(p => [p.key, p.code]));
    commitOrg(d => ({
      ...d,
      suppliers: (d.suppliers || []).map(s => s.code ? s : { ...s, code: codeMap.get('sup:' + s.id) }),
      employees: (d.employees || []).map(e => e.code ? e : { ...e, code: codeMap.get('emp:' + e.id) }),
      partners: (d.partners || []).map(pt => pt.code ? pt : { ...pt, code: codeMap.get(pt.key || ('cust:' + pt.id)) })
    }), { actionType: 'update', targetType: 'user_account', targetId: 'partner-codes', title: 'تثبيت أرقام الشركاء', details: 'ترسيخ الترقيم التلقائي على بطاقات الشركاء' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let cr = 0, dr = 0, cCust = 0, cSupp = 0, cEmp = 0;
  partners.forEach(p => {
    if (p.balance > 0) cr += p.balance; else dr += -p.balance;
    if (p.type === 'customer') cCust++; else if (p.type === 'supplier') cSupp++; else cEmp++;
  });
  const net = cr - dr;
  const qq = (q || '').trim();
  const mobHideS = !hrpCan(org, 'mob'), idHideS = !hrpCan(org, 'id');   // v56.241 (H2b، مدقق الأمن): البحث لا يطابق جوالًا أو هوية محجوبين
  const ppOn = partyPickOn(org), qMatch = (_f) => ppOn ? partyFieldsMatch(_f, qq) : _f.some(v => v && String(v).includes(qq));   // v56.286: البحث مُطبَّع (أ/ا، ة/ه، ى/ي، أرقام هندية) وبكل كلمة بأي ترتيب — مطفأ ⇒ المطابقة القديمة حرفيًا
  const list = partners.filter(p => (filter === 'all' || p.type === filter) && (!qq || qMatch(p.type === 'employee' && (mobHideS || idHideS) ? [p.name, p.code, mobHideS ? '' : p.phone, mobHideS ? '' : p.mobile2, p.contactPerson, p.email, idHideS ? '' : p.tax, p.cat, p.city] : [p.name, p.code, p.phone, p.mobile2, p.contactPerson, p.email, p.tax, p.cat, p.city])));

  // اعتماد/رفض طلبات الإضافة الواردة من الفروع
  const approveReq = async (r) => {
    const id = uid('pt');
    const t = r.type === 'supplier' ? 'supplier' : r.type === 'employee' ? 'employee' : (r.type || 'customer');
    const code = nextPartnerCode(partners, t);
    let key, mut;
    if (t === 'supplier') { key = 'sup:' + id; mut = d => ({ ...d, suppliers: [...(d.suppliers || []), { id, code, name: r.name, category: r.cat || '', phone: r.phone || '', vatNo: '', address: '', taxable: false, terms: 0 }] }); }
    else if (t === 'employee') { key = 'emp:' + id; mut = d => ({ ...d, employees: [...(d.employees || []), { id, code, name: r.name, jobTitle: r.cat || '', phone: r.phone || '', baseSalary: 0, housingAllowance: 0, transportAllowance: 0, branchId: r.branchId || '', isActive: true }] }); }
    else { key = 'cust:' + id; mut = d => ({ ...d, partners: [...(d.partners || []), { id, key, code, name: r.name, type: t, cat: r.cat || '', phone: r.phone || '', tax: '', terms: 0 }] }); }
    const ok = await commitOrg(mut, { actionType: 'create', targetType: 'user_account', targetId: id, title: 'اعتمد طلب إضافة شريك', details: `${r.name} · ${code} · طلب من ${r.requestedBy || '—'}` });
    if (!ok) return;
    const openAmt = Number((r.opening || '').toString().replace(/,/g, '')) || 0;
    const okR = await commit(d => ({   // v56.129: الشريك أُضيف فعلًا — فشل إغلاق الطلب/الرصيد الافتتاحي تحذير لا إعادة (وإلا تكرر الشريك)
      ...d,
      partnerRequests: (d.partnerRequests || []).filter(x => x.id !== r.id),
      ...(openAmt > 0 ? { ledgerEntries: [{ id: uid('le'), partnerKey: key, date: today(), desc: 'رصيد افتتاحي', src: 'open', ...(r.openingSide === 'debit' ? { debit: openAmt, credit: 0 } : { credit: openAmt, debit: 0 }) }, ...(d.ledgerEntries || [])] } : {})
    }), { actionType: 'update', targetType: 'user_account', targetId: r.id, title: 'إغلاق طلب إضافة شريك', details: r.name });
    say(okR === false ? 'اعتُمد الشريك ' + code + ' — ⚠ لكن تعذّر إغلاق الطلب' + (openAmt > 0 ? ' وتسجيل رصيده الافتتاحي' : '') + ' — لا تعتمده مرة أخرى؛ أكمل يدويًا' : 'اعتُمد الشريك ' + code + ' ✓', okR === false ? 'no' : undefined);
  };
  const rejectReq = async (r) => {
    if (await commit(d => ({ ...d, partnerRequests: (d.partnerRequests || []).filter(x => x.id !== r.id) }),
      { actionType: 'delete', targetType: 'user_account', targetId: r.id, title: 'رفض طلب إضافة شريك', details: r.name }) === false) return;
    say('رُفض الطلب');
  };

  // v15.14 — ترقية شريك أضافه فرع (بلا اعتماد) إلى دفتر الشركاء الرسمي بالرئيسي.
  // يُكتب بنفس المفتاح والمعرّف فتبقى كل حركاته (المصروفات/السدادات المرتبطة) مربوطة دون تغيير.
  const promotePartner = async (p) => {
    if (!canWriteOrgP) return say('الترقية للسجل المركزي للإدارة فقط', 'no');
    const id = p.id;
    let mut;
    if (p.type === 'supplier') mut = d => ({ ...d, suppliers: [...(d.suppliers || []), { id, code: p.code, name: p.name, category: p.cat || '', phone: p.phone || '', vatNo: '', address: '', taxable: false, terms: 0 }] });
    else if (p.type === 'employee') mut = d => ({ ...d, employees: [...(d.employees || []), { id, code: p.code, name: p.name, jobTitle: p.cat || '', phone: p.phone || '', baseSalary: 0, housingAllowance: 0, transportAllowance: 0, branchId: p.branchOrigin || '', isActive: true }] });
    else mut = d => ({ ...d, partners: [...(d.partners || []), { id, key: p.key, code: p.code, name: p.name, type: p.type, cat: p.cat || '', phone: p.phone || '', tax: '', terms: 0 }] });
    const ok = await commitOrg(mut, { actionType: 'update', targetType: 'user_account', targetId: id, need: 'edit', title: 'رقّى شريك فرع إلى السجل المركزي', details: p.name + ' — من فرع ' + (p.branchOriginName || '') });
    if (!ok) return;
    const okB = await commit(d => ({ ...d, branchPartners: (d.branchPartners || []).filter(x => x.id !== p.id) }),
      { actionType: 'delete', targetType: 'user_account', targetId: p.id, title: 'إزالة شريك من دفتر الفرع بعد الترقية', details: p.name });
    setOpenKey(null);   // v56.129: الترقية تمت — فشل إزالته من دفتر الفرع تحذير لا إعادة
    say(okB === false ? 'رُقّي «' + p.name + '» إلى السجل المركزي — ⚠ لكن تعذّرت إزالته من دفتر الفرع؛ لا تكرر الترقية' : 'رُقّي «' + p.name + '» إلى السجل المركزي الرسمي ✓ — وكل حركاته السابقة بقيت مربوطة', okB === false ? 'no' : undefined);
  };

  const saveCustomer = async () => {
    const c = addP;
    if (!c.name?.trim()) return say('اكتب اسم الجهة', 'no');
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email).trim())) return say('البريد الإلكتروني غير صحيح', 'no');
    if (c.iban && !/^SA\d{22}$/.test(String(c.iban).trim())) return say('الآيبان السعودي: SA متبوعًا بـ 22 رقمًا', 'no');
    if (naErr(c.na)) return say('العنوان الوطني: ' + naErr(c.na), 'no');
    // v27.5 (إصلاح §12/18): «موظف» لا يُنشأ من دفتر الشركاء — كان يكتب بطاقة وهمية في org.partners
    // (مفتاح cust:) بلا فرع ولا راتب، لا تظهر في الحضور/الرواتب. الموظف الحقيقي يُنشأ في «البيانات
    // الرئيسية» (بفرع إلزامي) ويظهر هنا تلقائيًا عبر buildPartners (مفتاح emp:).
    // v34.1: الموظف يُنشأ هنا في سجل الموظفين الحقيقي (org.employees) بفرع إلزامي — فيظهر في الحضور والرواتب ودفتر الشركاء معًا
    if (c.type === 'employee') {
      if (!canWriteOrgP) return say('إضافة الموظفين وتعديلهم للإدارة فقط', 'no');
      if (!c.branchId) return say('اختر فرع الموظف', 'no');
      const empPatch = { name: c.name.trim(), jobTitle: (c.cat || '').trim(), phone: c.phone || '', branchId: c.branchId, ...(c.email ? { email: String(c.email).trim() } : {}), ...(c.notes ? { notes: c.notes } : {}) };
      if (c.edit) {
        const okE = await commitOrg(d => ({ ...d, employees: (d.employees || []).map(e => e.id === c.id ? { ...e, ...empPatch } : e) }), { actionType: 'update', targetType: 'user_account', targetId: c.id, title: 'حدّث بيانات موظف من جهات الاتصال', details: c.name });
        if (okE) { say('حُدّثت بيانات الموظف ✓'); setAddP(null); } return;
      }
      const dupE = (org.employees || []).find(e => (e.name || '').trim() === c.name.trim() && e.branchId === c.branchId);
      if (dupE && !window.confirm('يوجد موظف بنفس الاسم في هذا الفرع (' + (dupE.code || '') + '). إضافة موظف جديد رغم ذلك؟')) return;
      const idE = uid('em'); const codeE = nextPartnerCode(partners, 'employee');
      const okN = await commitOrg(d => ({ ...d, employees: [...(d.employees || []), { id: idE, code: codeE, ...empPatch, baseSalary: 0, housingAllowance: 0, transportAllowance: 0, isActive: true }] }),
        { actionType: 'create', targetType: 'user_account', targetId: idE, title: 'أضاف موظفًا من جهات الاتصال', details: c.name.trim() + ' · ' + ((org.branches || []).find(b => b.id === c.branchId) || {}).name });
      if (okN) { say('أُضيف الموظف «' + c.name.trim() + '» (' + codeE + ') ✓ — أكمل راتبه وبياناته من «شؤون الموظفين ← البيانات الرئيسية»'); setAddP(null); }
      return;
    }
    if (c.edit) {
      if (!canWriteOrgP) return say('تعديل بيانات الكرت للإدارة فقط', 'no');
      const patch = { name: c.name.trim(), cat: c.cat || '', phone: c.phone || '', terms: Number(c.terms) || 0, address: c.address || '', taxable: !!c.taxable, ...contactFields(c) };
      // v40.9: آيبان المورد لا يتغيّر مباشرة — طلب يعتمده شخص آخر (الإزالة مباشرة)
      const supOld = c.isSup ? ibanNorm(((org.suppliers || []).find(s => s.id === c.id) || {}).iban) : '';
      const supNew = c.isSup ? ibanNorm(c.iban) : '';
      const supReq = c.isSup && supNew && supNew !== supOld; if (supReq) patch.iban = supOld;
      const okU = c.isSup ? await commitOrg(d => ({ ...d, suppliers: (d.suppliers || []).map(s => s.id === c.id ? { ...((c.nonResident || s.nonResident) ? whtStrip(s) : s), ...patch, category: c.cat || '', vatNo: c.tax || '', ...whtPatch(c) } : s) }), { actionType: 'update', targetType: 'user_account', targetId: c.id, title: 'حدّث بيانات كرت مورد', details: c.name })
        : await commitOrg(d => ({ ...d, partners: (d.partners || []).map(p => { if (p.id !== c.id) return p; const { posCredit: _pc, ...p0 } = p; return { ...p0, ...patch, tax: c.tax || '', vatNo: c.tax || '', ...(pcFlag(c, p) ? { posCredit: true } : {}) }; }) }), { actionType: 'update', targetType: 'user_account', targetId: c.id, title: 'حدّث بيانات كرت عميل', details: c.name });
      if (okU === false) return;   // v56.129 لا «حُدّثت بيانات الكرت ✓» قبل نجاح الحفظ
      if (supReq) { const r = await requestIban(me, commitOrg, { ent: 'sup:' + c.id, name: c.name.trim(), iban: supOld }, supNew); say(r.ok ? 'حُدّثت بيانات الكرت ✓ — وتغيير الآيبان أُرسل للاعتماد (يعتمده شخص آخر من المالية/الإدارة)' : (r.msg || 'تعذّر طلب الآيبان'), r.ok ? undefined : 'no'); setAddP(null); return; }
      say('حُدّثت بيانات الكرت ✓'); setAddP(null); return;
    }
    if (!canWriteOrgP) {
      // دور غير إداري (كالمكتب الرئيسي المقيّد): يُرسل طلب اعتماد بدل كتابة تُرفض
      const req = {
        id: uid('pr'), name: c.name.trim(), type: c.type || 'customer', cat: c.cat || '', phone: c.phone || '',
        opening: c.opening || '', openingSide: c.openingSide || 'debit',
        requestedBy: me.name, branchId: '', branchName: '', at: nowISO()
      };
      const okReq = await commit(d => ({ ...d, partnerRequests: [req, ...(d.partnerRequests || [])] }), {
        actionType: 'create', targetType: 'user_account', targetId: req.id,
        title: 'طلب إضافة شريك للرئيسي', details: req.name + ' · بانتظار اعتماد الإدارة'
      });
      if (okReq) { say('أُرسل طلب اعتماد «' + req.name + '» لمسؤول النظام ✓'); setAddP(null); }
      return;
    }
    const dupe = partners.find(p => p.type === (c.type || 'customer') && (p.name || '').trim() === c.name.trim());
    if (dupe && !window.confirm('توجد جهة بنفس الاسم (' + dupe.code + '). إضافة جهة جديدة رغم ذلك؟')) return;
    const isSupNew = c.type === 'supplier';
    // v30.6: المورد الجديد يُسجَّل في سجل الموردين نفسه الذي تقرأه المشتريات (كان يُحفظ كشريك عام فلا يظهر في أوامر الشراء)
    const id = uid(isSupNew ? 'sp' : 'pt'); const key = (isSupNew ? 'sup:' : 'cust:') + id;
    const code = nextPartnerCode(partners, c.type || 'customer');
    const rec = isSupNew
      ? { id, code, name: c.name.trim(), category: c.cat || '', phone: c.phone || '', vatNo: c.tax || '', address: c.address || '', taxable: !!c.taxable, terms: Number(c.terms) || 0, ...contactFields(c), iban: '', ...whtPatch(c) }   // v40.9: الآيبان بطلب اعتماد
      : { id, key, code, name: c.name.trim(), type: c.type || 'customer', cat: c.cat || '', phone: c.phone || '', tax: c.tax || '', vatNo: c.tax || '', address: c.address || '', taxable: !!c.taxable, terms: Number(c.terms) || 0, ...contactFields(c), ...(pcFlag(c, null) ? { posCredit: true } : {}) };
    if (await commitOrg(d => (isSupNew ? { ...d, suppliers: [...(d.suppliers || []), rec] } : { ...d, partners: [...(d.partners || []), rec] }),
      { actionType: 'create', targetType: 'user_account', targetId: id, title: 'أضاف جهة اتصال', details: rec.name + ' — ' + (PT_TYPE[c.type || 'customer']?.ar || '') }) === false) return;
    if (isSupNew && ibanNorm(c.iban)) { const r = await requestIban(me, commitOrg, { ent: 'sup:' + id, name: rec.name, iban: '' }, c.iban); if (!r.ok) say(r.msg || 'تعذّر طلب الآيبان', 'no'); }
    const openAmt = Number((c.opening || '').toString().replace(/,/g, '')) || 0;
    let okOp = true;   // v56.129: الجهة أُضيفت فعلًا — فشل رصيدها الافتتاحي تحذير لا إعادة (وإلا تكررت)
    if (openAmt > 0) {
      const side = c.openingSide === 'debit' ? { debit: openAmt, credit: 0 } : { credit: openAmt, debit: 0 };
      okOp = await commit(d => ({ ...d, ledgerEntries: [{ id: uid('le'), partnerKey: key, date: today(), desc: 'رصيد افتتاحي', src: 'open', ...side }, ...(d.ledgerEntries || [])] }),
        { actionType: 'create', targetType: 'daily_closing', targetId: key, title: 'رصيد افتتاحي لشريك', details: rec.name });
    }
    say(okOp === false ? 'أُضيفت الجهة — ⚠ لكن تعذّر تسجيل رصيدها الافتتاحي؛ سجّله من كشف حسابها ولا تُضفها مرة أخرى' : 'تمت إضافة الشريك ✓', okOp === false ? 'no' : undefined); setAddP(null);
  };

  const addEntry = async () => {
    const amt = Math.abs(Number((tx.amount || '').toString().replace(/,/g, ''))) || 0;
    if (amt <= 0) return say('أدخل مبلغاً صحيحاً', 'no');
    const side = tx.side === 'debit' ? { debit: amt, credit: 0 } : { credit: amt, debit: 0 };
    if (periodLocked(org, tx.date || today())) return say(LOCK_MSG(tx.date || today()), 'no');
    const entry = { id: uid('le'), partnerKey: cur.key, date: tx.date || today(), desc: tx.desc?.trim() || 'حركة يدوية', src: 'manual', ...side };
    if (await commit(d => ({ ...d, ledgerEntries: [entry, ...(d.ledgerEntries || [])] }),
      { actionType: 'create', targetType: 'daily_closing', targetId: cur.key, title: 'حركة يدوية في كشف حساب', details: `${cur.name} · ${tx.side === 'debit' ? 'مدين' : 'دائن'} ${money(amt)}` }) === false) return;
    say('تم تسجيل الحركة ✓'); setTx(null);
  };

  // v56.79 (O1): الثبات مفعّل ⇒ لا حذف — «إلغاء» في فترة مفتوحة (للمالك/المالية/الإدارة العليا)، و«قيد عكسي» بتاريخ اليوم إن كان شهرها مقفلًا
  const fiOn = finImmutOn(org);
  const voidEntry = async (entryId) => {
    const e = (ops.ledgerEntries || []).find(x => x.id === entryId); if (!e) return;
    if (!fiCanVoid(me.role)) return say(FI_ROLE_MSG, 'no');
    if (periodLocked(org, e.date)) return say(LOCK_MSG(e.date) + ' — استعمل «قيد عكسي»', 'no');
    const why = fiAskReason('الحركة'); if (!why) return say(FI_REASON_MSG, 'no');
    const ok = await commit(d => fiVoidApply(d, 'ledgerEntries', [entryId], me.name, why),
      { actionType: 'update', targetType: 'daily_closing', targetId: cur.key, title: 'ألغى حركة في كشف حساب (ثابتة بعد الإنشاء)', details: cur.name + ' · ' + why });
    if (ok) say('أُلغيت الحركة — يبقى أثرها ولا تدخل الرصيد ✓');
  };
  const reverseEntry = async (entryId) => {
    const e = (ops.ledgerEntries || []).find(x => x.id === entryId); if (!e || !fiRevOk(ops, e)) return say('عُكست هذه الحركة مسبقًا', 'no');
    const td = fiToday(); if (periodLocked(org, td)) return say(LOCK_MSG(td), 'no');
    const why = fiAskReason('الحركة بقيد عكسي'); if (!why) return say(FI_REASON_MSG, 'no');
    const ok = await commit(d => ({ ...d, ledgerEntries: [fiReversal(e, td, me.name, why, undefined, d), ...(d.ledgerEntries || [])] }),   // v56.79 (مجلس 6): معرّف حر rev_<id>_<n>
      { actionType: 'create', targetType: 'daily_closing', targetId: cur.key, title: 'قيد عكسي لحركة في كشف حساب', details: cur.name + ' · ' + why });
    if (ok) say('سُجّل القيد العكسي بتاريخ ' + td + ' ✓');
  };
  const delEntry = async (entryId) => {
    if (await commit(d => ({ ...d, ledgerEntries: (d.ledgerEntries || []).filter(e => e.id !== entryId) }),
      { actionType: 'delete', targetType: 'daily_closing', targetId: cur.key, title: 'حذف حركة يدوية', details: cur.name }) === false) return;
    say('حُذفت الحركة');
  };

  // v56.97: نافذة إضافة/تعديل الكرت تُرسم في القائمة وفي صفحة الكرت معًا (كان زر «تعديل بيانات الكرت» في صفحة الكرت لا يفتح شيئًا)
  const addPModal = addP ? (
      <Modal title={addP.edit ? 'تعديل بيانات الكرت' : 'جهة اتصال جديدة'} icon={Users} onClose={() => setAddP(null)}
        foot={<><button className="btn pri" onClick={saveCustomer}><Check size={14} />{addP.edit ? 'حفظ التعديلات' : 'حفظ الشريك'}</button>
          <button className="btn gh" onClick={() => setAddP(null)}>إلغاء</button></>}>
        {!addP.edit && (<>
        <Field label="نوع الشريك">
          <select className="sel" value={addP.type} onChange={e => setAddP({ ...addP, type: e.target.value })}>
            <option value="customer">عميل (يدين لنا عادةً)</option>
            <option value="supplier">مورد</option>
            <option value="employee">موظف</option>
          </select>
        </Field>
        <InfoNote t="إضافة الشركاء" style={{ fontSize: 10.5, color: 'var(--faint)', marginBottom: 8, marginTop: -4 }}>العميل والمورد يُسجَّلان في دفتر الشركاء، والموظف في سجل الموظفين (بفرع إلزامي) ويظهر هنا تلقائيًا.</InfoNote>
        </>)}
        <Field label="الاسم"><input className="inp" value={addP.name || ''} onChange={e => setAddP({ ...addP, name: e.target.value })} placeholder={addP.type === 'employee' ? 'اسم الموظف' : 'اسم الشريك أو الجهة'} /></Field>
        {addP.type === 'employee' ? (<>
          <div className="grid g2">
            <Field label="الفرع (إلزامي)"><select className="sel" value={addP.branchId || ''} onChange={e => setAddP({ ...addP, branchId: e.target.value })}><option value="">— اختر —</option>{(org.branches || []).filter(b => b.isActive !== false).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="المسمى الوظيفي"><input className="inp" value={addP.cat || ''} onChange={e => setAddP({ ...addP, cat: e.target.value })} placeholder="كاشير، طباخ، محاسب…" /></Field>
            <Field label="الجوال"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.phone || ''} onChange={e => setAddP({ ...addP, phone: e.target.value })} /></Field>
            <Field label="البريد الإلكتروني"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} type="email" value={addP.email || ''} onChange={e => setAddP({ ...addP, email: e.target.value })} /></Field>
          </div>
          <Field label="ملاحظات"><input className="inp" value={addP.notes || ''} onChange={e => setAddP({ ...addP, notes: e.target.value })} /></Field>
          <InfoNote t="إضافة الشركاء" className="note">يُسجَّل في سجل الموظفين نفسه (الحضور والرواتب والسلف). الراتب والهوية والعقد تُكمَّل من «شؤون الموظفين ← البيانات الرئيسية».</InfoNote>
        </>) : (<>
        <div className="grid g2">
          <Field label="التصنيف"><input className="inp" value={addP.cat || ''} onChange={e => setAddP({ ...addP, cat: e.target.value })} placeholder="مثال: عميل جملة" /></Field>
          <Field label="الجوال"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.phone || ''} onChange={e => setAddP({ ...addP, phone: e.target.value })} /></Field>
          <Field label="الرقم الضريبي (15 رقمًا للمسجّل)"><input className="inp n" value={addP.tax || ''} onChange={e => setAddP({ ...addP, tax: e.target.value })} placeholder="3XXXXXXXXXXXX03" /></Field>
          <Field label="مهلة السداد (يوم)"><input className="inp" inputMode="numeric" value={addP.terms || ''} onChange={e => setAddP({ ...addP, terms: e.target.value })} /></Field>
          <Field label="الشخص المسؤول"><input className="inp" value={addP.contactPerson || ''} onChange={e => setAddP({ ...addP, contactPerson: e.target.value })} placeholder="اسم المندوب أو المحاسب" /></Field>
          <Field label="جوال إضافي"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.mobile2 || ''} onChange={e => setAddP({ ...addP, mobile2: e.target.value })} /></Field>
          <Field label="البريد الإلكتروني"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} type="email" value={addP.email || ''} onChange={e => setAddP({ ...addP, email: e.target.value })} /></Field>
          <Field label="السجل التجاري"><input className="inp n" value={addP.crNo || ''} onChange={e => setAddP({ ...addP, crNo: e.target.value })} /></Field>
          {(addP.type || 'customer') === 'customer'
            ? <Field label="حد الائتمان (ر.س)"><input className="inp n" inputMode="decimal" value={addP.creditLimit || ''} onChange={e => setAddP({ ...addP, creditLimit: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
            : <Field label="البنك"><input className="inp" value={addP.bankName || ''} onChange={e => setAddP({ ...addP, bankName: e.target.value })} /></Field>}
        </div>
        {addP.type === 'supplier' && (whtOn(org) || rcmOn(org) || addP.nonResident) && <div className="note" style={{ margin: '4px 0 8px' }} data-sup-wht>
          <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}><input type="checkbox" aria-label="مورد غير مقيم" checked={!!addP.nonResident} onChange={e => setAddP({ ...addP, nonResident: e.target.checked })} />مورد غير مقيم ({whtOn(org) ? 'ضريبة الاستقطاع — يُسدَّد بسند صرف فقط' : 'الاحتساب العكسي'}{whtOn(org) && rcmOn(org) ? '، والاحتساب العكسي' : ''})</label>
          {addP.nonResident && <div className="grid g2" style={{ marginTop: 6 }}>
            <Field label="الدولة"><input className="inp" aria-label="دولة المورد" value={addP.country || ''} onChange={e => setAddP({ ...addP, country: e.target.value })} /></Field>
            <Field label="نوع الاستقطاع الافتراضي (اختياري)"><select className="sel" aria-label="نوع الاستقطاع الافتراضي" value={addP.whtType || ''} onChange={e => setAddP({ ...addP, whtType: e.target.value })}><option value="">—</option>{whtTypes(org).map(t => <option key={t.id} value={t.id}>{t.name}{t.rate !== '' && t.rate != null ? ' — ' + t.rate + '%' : ''}{t.ok ? '' : ' (غير مؤكَّد)'}</option>)}</select></Field>
          </div>}</div>}
        {addP.type === 'supplier' && <Field label="الآيبان (للسداد بالتحويل)"><input className="inp n" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.iban || ''} placeholder="SA…" onChange={e => setAddP({ ...addP, iban: e.target.value.toUpperCase().replace(/\s/g, '') })} /></Field>}
        <Field label="ملاحظات"><input className="inp" value={addP.notes || ''} onChange={e => setAddP({ ...addP, notes: e.target.value })} /></Field>
        <NationalAddressFields value={addP.na} legacy={addP.address} onChange={na => setAddP(a => ({ ...a, na }))} />
        <Field label="العنوان القديم (نص حر) — يُستبدل بالحقول أعلاه" style={{ display: naHas(addP.na) || !addP.edit || !addP.address ? 'none' : undefined }}><input className="inp" value={addP.address || ''} onChange={e => setAddP({ ...addP, address: e.target.value })} placeholder="المدينة، الحي، الشارع، الرمز البريدي" /></Field>
        <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer', marginTop: 4 }}>
          <input type="checkbox" checked={!!addP.taxable} onChange={e => setAddP({ ...addP, taxable: e.target.checked })} />
          خاضع لضريبة القيمة المضافة (مسجّل ضريبيًا)
        </label>
        {canPosCredit && (addP.type || 'customer') === 'customer' && !addP.isSup && <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: String(addP.tax || '').trim() ? 'not-allowed' : 'pointer', marginTop: 4, alignItems: 'flex-start' }}>
          <input type="checkbox" aria-label="مؤهل للبيع الآجل من الكاشير" disabled={!!String(addP.tax || '').trim()} checked={!!addP.posCredit && !String(addP.tax || '').trim()} onChange={e => setAddP({ ...addP, posCredit: e.target.checked })} />
          <span>مؤهل للبيع الآجل من الكاشير (نقطة البيع) — يلزم حد ائتمان أكبر من صفر.{String(addP.tax || '').trim() ? ' العميل المسجّل ضريبيًا لا يُباع له آجلًا من الكاشير — يُصدر له من «فواتير المبيعات».' : ' الفرع يرى اسم العميل فقط (لا الحد ولا الرصيد).'}</span>
        </label>}
        {!addP.edit && (
        <div className="card" style={{ background: 'var(--ink)', padding: 12, marginTop: 6 }}>
          <div className="lbl">رصيد افتتاحي (اختياري)</div>
          <div className="grid g2">
            <Field label="الجهة"><select className="sel" value={addP.openingSide} onChange={e => setAddP({ ...addP, openingSide: e.target.value })}>
              <option value="debit">مدين — الطرف مدين لنا</option>
              <option value="credit">دائن — نحن مدينون للطرف</option></select></Field>
            <Field label="المبلغ"><MoneyField value={addP.opening || ''} onChange={v => setAddP({ ...addP, opening: v })} /></Field>
          </div>
        </div>
        )}
        </>)}
      </Modal>
  ) : null;

  // ===== كشف حساب شريك =====
  // v56.241 (H2b): بلا صلاحية «الرواتب» ⇒ أرصدة الموظفين بالإجمالي فقط، وكشف الموظف الفردي محجوب (إجمالي موظف واحد = راتبه)؛ والجوال بصلاحيته
  const salHide = !hrpCan(org, 'sal'), mobHide = !hrpCan(org, 'mob');
  if (cur && cur.type === 'employee' && salHide) return (
    <div className="grid" style={{ gap: 12 }} data-emp-hidden>
      <div className="row" style={{ gap: 8 }}><button className="btn sm gh" onClick={() => setOpenKey(null)}><ChevronRight size={14} />رجوع</button><b>{cur.name}</b><PartnerChip type="employee" /></div>
      <div className="card"><div className="empty">كشف حساب الموظف الفردي محجوب — يُعرض لمن يملك صلاحية «الرواتب والبدلات والتأمينات». إجمالي أرصدة الموظفين في قائمة الشركاء.</div></div>
    </div>);
  if (cur) {
    let run = 0, sdr = 0, scr = 0;
    // v46.6 — العميل المورد: ربط الحسابين وكشف موحّد بالصافي
    const lk = cur.linkKey ? partners.find(p => p.key === cur.linkKey) : null;
    const showTx = merged && lk ? [...cur.txns.map(t => ({ ...t, who: cur.type })), ...lk.txns.map(t => ({ ...t, who: lk.type }))].sort((a, b) => String(a.date).localeCompare(String(b.date))) : cur.txns;
    const rows = showTx.map((t, i) => {
      run += (t.credit || 0) - (t.debit || 0); sdr += t.debit || 0; scr += t.credit || 0;
      const src = PT_SRC[t.src] || PT_SRC.manual;
      const rbCol = Math.abs(run) < 0.005 ? 'var(--faint)' : (run > 0 ? 'var(--rose)' : 'var(--mint)');
      return (
        <tr key={i}>
          <td className="num" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{t.date}</td>
          <td style={{ fontSize: 12.5 }}>{t.ref && ['si', 'inv', 'cv'].includes(t.src) ? <DocLink to={{ ref: t.ref, src: t.src }}>{t.desc}</DocLink> : t.desc}{t.who ? <span className={'badge ' + (t.who === 'supplier' ? 'b-sky' : 'b-mint')} style={{ fontSize: 9, marginInlineStart: 6 }}>{t.who === 'supplier' ? 'كمورد' : 'كعميل'}</span> : null}
            <div style={{ fontSize: 10, color: src.c, marginTop: 3 }}>● {src.t}{t.ref ? ' · ' + t.ref : ''}</div></td>
          <td className="num" style={{ textAlign: 'end' }}>{t.debit ? money(t.debit) : '—'}</td>
          <td className="num" style={{ textAlign: 'end' }}>{t.credit ? money(t.credit) : '—'}</td>
          <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: rbCol }}>{Math.abs(run) < 0.005 ? '0.00' : money(Math.abs(run))}</td>
          <td style={{ textAlign: 'center' }}>{(t.src === 'manual' || t.src === 'open') && canEdit && fiOn && t.entryId
            ? (periodLocked(org, t.date) ? (() => { const le = (ops.ledgerEntries || []).find(x => x.id === t.entryId); return le && le.revOf ? null : fiRevOk(ops, le) ? <button className="btn sm gh" onClick={() => reverseEntry(t.entryId)} data-fi-rev>قيد عكسي</button> : <span style={{ fontSize: 9, color: 'var(--faint)' }} data-fi-reversed>معكوسة</span>; })()
              : <button className="btn sm gh" onClick={() => voidEntry(t.entryId)} data-fi-void>{fiVoidLbl()}</button>)
            : (t.src === 'manual' || t.src === 'open') && canEdit
            ? <button className="btn sm gh" onClick={() => delEntry(t.entryId)} title="حذف"><Trash2 size={12} color="#D9544D" /></button>
            : <span style={{ fontSize: 9, color: 'var(--faint)' }} title="حركة تلقائية — تُصحَّح من مصدرها">🔒</span>}</td>
        </tr>
      );
    });
    const bal = scr - sdr;
    return (
      <div className="grid" style={{ gap: 14 }}>
        <button className="btn gh" style={{ alignSelf: 'flex-start' }} onClick={() => { setOpenKey(null); setTx(null); }}>
          <ChevronRight size={15} />رجوع إلى جهات الاتصال</button>

        <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, alignItems: 'center' }}>
          <div>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className="card-t" style={{ fontSize: 20 }}>{cur.name}</span><PartnerChip type={cur.type} />
              <span className="badge b-dim num" style={{ fontSize: 10, color: 'var(--brass)' }}>{cur.code}</span>
              {cur.linked && <span className="badge b-mint" style={{ fontSize: 10 }}>◍ مرتبط بالفروع</span>}
              {cur.source === 'branch' && <span className="badge b-amber" style={{ fontSize: 10 }}>🏬 من فرع {cur.branchOriginName || ''} — لم يُرقَّ للرئيسي بعد</span>}
            </div>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              <span className="badge b-dim">{cur.cat || '—'}</span>
              {cur.phone && <span className="badge b-dim">الجوال <span className="num">{cur.phone}</span></span>}
              {cur.tax && <span className="badge b-dim">الرقم الضريبي <span className="num">{cur.tax}</span></span>}
              {cur.taxable && <span className="badge b-mint">خاضع للضريبة</span>}
              {cur.address && <span className="badge b-dim">📍 {cur.address}</span>}
              {cur.type === 'customer' && cur.taxable && naMissing(cur.na).length > 0 && <span className="badge b-amber">العنوان الوطني ناقص للفاتورة الضريبية</span>}
              {cur.terms ? <span className="badge b-dim">مهلة <span className="num">{cur.terms}</span> يوم</span> : null}
              {cur.contactPerson && <span className="badge b-dim">👤 {cur.contactPerson}</span>}
              {cur.mobile2 && <span className="badge b-dim">جوال 2 <span className="num">{cur.mobile2}</span></span>}
              {cur.email && <a className="badge b-dim" href={'mailto:' + cur.email}>✉ {cur.email}</a>}
              {cur.city && <span className="badge b-dim">{cur.city}</span>}
              {cur.crNo && <span className="badge b-dim">س.ت <span className="num">{cur.crNo}</span></span>}
              {cur.iban && <span className="badge b-dim">{cur.bankName ? cur.bankName + ' · ' : ''}<span className="num">{cur.iban}</span></span>}
              {cur.creditLimit ? <span className="badge b-dim">حد ائتمان <span className="num">{money(cur.creditLimit)}</span></span> : null}
              {cur.posCredit ? <span className="badge b-mint">مؤهل للآجل من الكاشير</span> : null}
            </div>
            {cur.phone && <div className="row" style={{ gap: 6, marginTop: 8 }}>
              <a className="btn sm" href={'tel:' + cur.phone}>📞 اتصال</a>
              <a className="btn sm gh" target="_blank" rel="noreferrer" href={'https://wa.me/' + waNum(cur.phone)}>واتساب</a>
            </div>}
            {cur.notes && <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 8 }}>📝 {cur.notes}</div>}
            {(cur.type === 'supplier' || cur.type === 'customer') && <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }} data-partnerlink>
              {lk ? <>
                <span className="badge b-violet">⇄ مرتبط {cur.type === 'supplier' ? 'بالعميل' : 'بالمورد'}: {lk.name}</span>
                <button className={'btn sm' + (merged ? ' pri' : ' gh')} data-mergedstmt onClick={() => setMerged(m => !m)}>{merged ? 'الكشف الموحّد ✓' : 'كشف موحّد'}</button>
                {canEdit && <button className="btn sm gh" onClick={() => linkTo(cur, '')}>فك الربط</button>}
              </> : canEdit && <PartyPick org={org} parties={partners.filter(p => p.type === (cur.type === 'supplier' ? 'customer' : 'supplier') && !p.linkKey && p.source !== 'branch')} value="" onChange={_k => _k && linkTo(cur, _k)} ariaLabel="ربط الجهة" placeholder={cur.type === 'supplier' ? '⇄ ربط بعميل (نفس الجهة)… ابحث بالاسم' : '⇄ ربط بمورد (نفس الجهة)… ابحث بالاسم'} dataTag="link" style={{ maxWidth: 300, flex: '1 1 220px' }}><select className="sel" style={{ maxWidth: 260 }} aria-label="ربط الجهة" value="" onChange={e => e.target.value && linkTo(cur, e.target.value)}>
                <option value="">⇄ ربط {cur.type === 'supplier' ? 'بعميل (نفس الجهة)' : 'بمورد (نفس الجهة)'}…</option>
                {partners.filter(p => p.type === (cur.type === 'supplier' ? 'customer' : 'supplier') && !p.linkKey && p.source !== 'branch').map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
              </select></PartyPick>}
            </div>}
          </div>
          <div style={{ textAlign: 'center', background: 'var(--ink3)', border: '1px solid var(--line)', borderRadius: 14, padding: 14 }}>
            <div style={{ fontSize: 11.5, color: 'var(--dim)' }}>الرصيد الحالي</div>
            <div className="num" style={{ fontSize: 28, fontWeight: 800, margin: '4px 0', color: Math.abs(bal) < 0.005 ? 'var(--faint)' : (bal > 0 ? 'var(--rose)' : 'var(--mint)') }}>{money(Math.abs(bal))}</div>
            <div style={{ fontSize: 11, color: 'var(--faint)' }}>{Math.abs(bal) < 0.005 ? 'الحساب مسدّد' : (bal > 0 ? 'دائن — مستحق للطرف علينا' : 'مدين — مستحق لنا على الطرف')}</div>
          </div>
        </div>

        {cur.type === 'customer' && (() => { const SA = soAdvCust(ops, cur.key); return SA ? <div className="note" data-partner-adv style={{ marginBottom: 10 }}>   {/* v56.326 (قرار المالك 4): مربع مستقل خارج الرصيد الجاري */}
          <div style={{ fontWeight: 700, marginBottom: 4 }}>دفعات مقدمة على أوامر البيع — خارج الرصيد أعلاه (شامل الضريبة)</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="badge b-dim">{'المستلم ' + money(SA.received.gross)}</span><span className="badge b-dim">{'المخصوم ' + money(SA.used.gross)}</span><span className="badge b-dim">{'المردود ' + money(SA.credited.gross)}</span><span className="badge b-sky" data-partner-adv-rem>{'المتبقي ' + money(SA.remaining.gross)}</span></div>
          {SA.rows.length > 0 && <div className="hint" style={{ marginTop: 4 }}>{SA.rows.map(r => r.soNo + ': ' + money(r.rem.gross)).join(' · ')}</div>}
        </div> : null; })()}
        {cur.type === 'customer' && supBalOn(org) && (() => { const cb = custBalOf(org, ops, cur.key, today(), partners); return cb ? <CustBalCard bal={cb} /> : null; })()}

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {canEdit && <button className="btn pri" onClick={() => setTx({ side: 'debit', date: today(), amount: '', desc: '' })}><Plus size={14} />إضافة حركة يدوية</button>}
          <button className="btn" onClick={() => printPartnerStatement(cur, org, ops)}><Printer size={14} />طباعة كشف الحساب</button>
          {(cur.type === 'customer' || cur.type === 'supplier') && <ActLogButton org={org} me={me} pulse={pulse} kind="partner" rec={cur} title={cur.name} size="md" />}
          {canEdit && cur.type === 'employee' && (org.employees || []).some(e => e.id === cur.id) && <button className="btn" onClick={() => { const e0 = (org.employees || []).find(e => e.id === cur.id) || {}; setAddP({ edit: true, id: cur.id, type: 'employee', name: e0.name || cur.name, cat: e0.jobTitle || '', phone: e0.phone || '', email: e0.email || '', notes: e0.notes || '', branchId: e0.branchId || '' }); }}><Settings size={14} />تعديل بيانات الموظف</button>}
          {canEdit && (cur.type === 'customer' || cur.type === 'supplier') && <button className="btn" onClick={() => setAddP({ edit: true, id: cur.id, isSup: (org.suppliers || []).some(x => x.id === cur.id), type: cur.type, name: cur.name, cat: (cur.cat === 'مورد' || cur.cat === 'عميل') ? '' : (cur.cat || ''), phone: cur.phone || '', tax: cur.tax || '', address: cur.address || '', taxable: !!cur.taxable, terms: cur.terms || '', ...contactOf(cur), creditLimit: cur.creditLimit || '', posCredit: !!cur.posCredit, ...whtOfSup((org.suppliers || []).find(x => x.id === cur.id)) })}><Settings size={14} />تعديل بيانات الكرت</button>}
          {cur.type === 'employee' && <span className="badge b-dim" style={{ alignSelf: 'center' }}>بيانات الموظف تُعدَّل من «شؤون الموظفين ← البيانات الرئيسية»</span>}
          {canWriteOrgP && cur.source === 'branch' && <button className="btn pri" onClick={() => promotePartner(cur)}><ArrowUp size={14} />ترقية للسجل المركزي</button>}
        </div>

        {tx && (
          <div className="card" style={{ border: '1px dashed var(--brass-d)', background: 'var(--ink3)' }}>
            {jeMemoOf(org).partnerLine && (cur.type === 'supplier' || cur.type === 'customer') && <div className="note" data-ledger-jmwarn style={{ marginBottom: 8, color: 'var(--amber)' }}>هذه الحركة تُسجَّل في كشف الشريك فقط ولا تُرحَّل إلى الأستاذ العام، فتصنع فرقًا في مطابقة {cur.type === 'supplier' ? '2101' : '1380'}. الأفضل: قيد يدوي على {cur.type === 'supplier' ? '2101 بهذا المورد' : '1380 بهذا العميل'} — يحرّك الأستاذ والكشف معًا.</div>}
            <div className="grid g4" style={{ alignItems: 'end', gap: 10 }}>
              <Field label="التاريخ"><input className="inp" type="date" value={tx.date} onChange={e => setTx({ ...tx, date: e.target.value })} /></Field>
              <Field label="البيان" style={{ gridColumn: 'span 2' }}><input className="inp" value={tx.desc} placeholder="مثال: دفعة سداد نقدية" onChange={e => setTx({ ...tx, desc: e.target.value })} /></Field>
              <Field label="النوع"><select className="sel" value={tx.side} onChange={e => setTx({ ...tx, side: e.target.value })}>
                <option value="debit">مدين (سداد/تخفيض ما علينا)</option>
                <option value="credit">دائن (فاتورة/زيادة ما علينا)</option></select></Field>
              <Field label="المبلغ"><MoneyField value={tx.amount} onChange={v => setTx({ ...tx, amount: v })} /></Field>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn pri" onClick={addEntry}><Check size={14} />حفظ الحركة</button>
                <button className="btn gh" onClick={() => setTx(null)}>إلغاء</button>
              </div>
            </div>
          </div>
        )}

        <div className="card">
          <div className="tw">
            <table className="tb">
              <thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>مدين</th><th style={{ textAlign: 'end' }}>دائن</th><th style={{ textAlign: 'end' }}>الرصيد</th><th></th></tr></thead>
              <tbody>{rows.length ? rows : <tr><td colSpan={6}><div className="empty">لا حركات على هذا الحساب بعد.</div></td></tr>}</tbody>
              <tfoot><tr style={{ background: 'var(--ink3)', fontWeight: 700 }}>
                <td colSpan={2} style={{ padding: '11px 14px' }}>الإجماليات</td>
                <td className="num" style={{ textAlign: 'end' }}>{money(sdr)}</td>
                <td className="num" style={{ textAlign: 'end' }}>{money(scr)}</td>
                <td className="num" style={{ textAlign: 'end', color: bal > 0 ? 'var(--rose)' : bal < 0 ? 'var(--mint)' : 'var(--faint)' }}>{money(Math.abs(bal))}</td>
                <td></td></tr></tfoot>
            </table>
          </div>
        </div>
        <div style={{ fontSize: 11, color: 'var(--faint)', lineHeight: 1.7 }}>الحركات المعلَّمة 🔒 مصدرها فواتير/إغلاقات/سلف — تُصحَّح من مصدرها للحفاظ على تطابق التدقيق. الحركات اليدوية فقط قابلة للحذف من هنا.</div>
        {addPModal}
      </div>
    );
  }

  // ===== قائمة جهات الاتصال =====
  return (
    <div className="grid" style={{ gap: 14 }}>
      {impC && <ContactsImport partners={partners} commitOrg={commitOrg} say={say} onClose={() => setImpC(false)} />}
      {canWriteOrgP && strayS.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(224,164,88,.5)' }}>
          <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.8 }}><b>{strayS.length} مورد</b> مسجّلون كشركاء عامين فلا يظهرون في أوامر الشراء والفواتير: {strayS.map(x => x.name).join('، ')}.
              <InfoNote t="نقل الشركاء" style={{ fontSize: 11, color: 'var(--faint)' }}>النقل يحفظ أكوادهم وكشوف حساباتهم كما هي.</InfoNote></div>
            <button className="btn sm pri" onClick={moveStray}>نقلهم إلى سجل الموردين</button>
          </div>
        </div>
      )}
      {canWriteOrgP && pendReqs.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(200,162,74,.45)' }}>
          <div className="card-t" style={{ marginBottom: 10 }}><Bell size={15} color="var(--brass)" />طلبات إضافة شركاء بانتظار اعتمادك ({pendReqs.length})</div>
          <div className="grid" style={{ gap: 8 }}>
            {pendReqs.map(r => (
              <div key={r.id} className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '9px 12px', background: 'var(--ink)', borderRadius: 10, border: '1px solid var(--line)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{r.name} <PartnerChip type={r.type === 'supplier' ? 'supplier' : r.type === 'employee' ? 'employee' : 'customer'} /></div>
                  <div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 3 }}>
                    {r.cat ? r.cat + ' · ' : ''}طلب من {r.requestedBy || '—'}{r.branchName ? ' — ' + r.branchName : ''}
                  </div>
                </div>
                <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                  <button className="btn sm pri" onClick={() => approveReq(r)}><Check size={13} />اعتماد</button>
                  <button className="btn sm gh" onClick={() => rejectReq(r)}><X size={13} color="#D9544D" />رفض</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid g4">
        <Kpi label="إجمالي دائن (علينا)" value={money(cr)} sub="مستحق للموردين والموظفين" icon={TrendingUp} color="#D9544D" />
        <Kpi label="إجمالي مدين (لنا)" value={money(dr)} sub="مستحق من العملاء والسلف" icon={TrendingDown} color="#4FB286" />
        <Kpi label="صافي المركز" value={money(Math.abs(net))} sub={net >= 0 ? 'صافي التزام علينا' : 'صافي مستحق لنا'} icon={ArrowLeftRight} color="#D9A83E" />
        <Kpi label="عدد الشركاء" value={String(partners.length)} sub={`${cCust} عميل · ${cSupp} مورد · ${cEmp} موظف`} icon={Users} color="#5B93C4" />
      </div>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {[['all', 'الكل', partners.length], ['supplier', 'الموردون', cSupp], ['customer', 'العملاء', cCust], ['employee', 'الموظفون', cEmp]].map(([k, lbl, n]) => (
          <button key={k} className={'btn sm' + (filter === k ? ' pri' : ' gh')} onClick={() => setFilter(k)}>{lbl} <span className="num" style={{ opacity: .7 }}>{n}</span></button>
        ))}
        <div style={{ marginInlineStart: 'auto', position: 'relative' }}>
          <input className="inp" style={{ width: 210, paddingInlineStart: 32 }} value={q} placeholder="ابحث بالاسم أو الجوال أو الكود…" onChange={e => setQ(e.target.value)} />
          <Search size={14} style={{ position: 'absolute', insetInlineStart: 10, top: 11, color: 'var(--faint)' }} />
        </div>
        {canEdit && <button className="btn sm" onClick={() => setAddP({ type: 'customer', openingSide: 'debit' })}><Plus size={14} />إضافة جهة اتصال</button>}
        {canEdit && <button className="btn sm gh" data-cimp onClick={() => setImpC(true)}><ArrowUp size={14} />استيراد جهات اتصال</button>}
      </div>

      {salHide && cEmp > 0 && (filter === 'all' || filter === 'employee') && <div className="note" data-emp-total><span>صافي أرصدة الموظفين (رواتب مستحقة وسلف وعُهد)</span> <span className="num">({cEmp})</span>: <b className="num"><BalCell bal={partners.filter(p => p.type === 'employee').reduce((a, p) => a + (Number(p.balance) || 0), 0)} /></b> <span>الأرصدة الفردية لمن يملك صلاحية «الرواتب والبدلات والتأمينات».</span></div>}
      <div className="card">
        <div className="tw">
          <table className="tb cards">
            <thead><tr><th>الجهة</th><th>النوع</th><th>الاتصال</th><th>الربط بالفروع</th><th>الرصيد</th><th></th></tr></thead>
            <tbody>
              {list.map(p => (
                <tr key={p.key} style={{ cursor: 'pointer' }} onClick={() => setOpenKey(p.key)}>
                  <td data-label="الشريك"><div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.name}{p.source === 'branch' && <span className="badge b-amber" style={{ fontSize: 9, marginInlineStart: 6 }}>فرع</span>}</div><div style={{ fontSize: 11, color: 'var(--faint)' }}><span className="num" style={{ color: 'var(--brass)' }}>{p.code}</span> · {p.cat}</div></td>
                  <td data-label="النوع"><PartnerChip type={p.type} /></td>
                  <td data-label="الاتصال" style={{ fontSize: 12, color: 'var(--dim)' }} onClick={e => e.stopPropagation()}>
                    {p.contactPerson && <div style={{ fontSize: 11.5 }}>{p.contactPerson}</div>}
                    {(p.type === 'employee' && mobHide) ? null : p.phone ? <a className="num" href={'tel:' + p.phone} style={{ color: 'var(--sky)' }}>{p.phone}</a> : (!p.email && !p.contactPerson ? '—' : null)}
                    {p.email && <div style={{ fontSize: 10.5 }}><a href={'mailto:' + p.email} style={{ color: 'var(--faint)' }}>{p.email}</a></div>}
                  </td>
                  <td data-label="الربط">{p.linked ? <span className="badge b-mint" style={{ fontSize: 10 }}>◍ مرتبط</span> : <span style={{ color: 'var(--faint)' }}>—</span>}</td>
                  <td data-label="الرصيد" className="num">{p.type === 'employee' && salHide ? <span style={{ color: 'var(--faint)' }}>—</span> : <BalCell bal={p.balance} />}</td>
                  <td style={{ textAlign: 'end', color: 'var(--faint)', fontSize: 11.5 }}>كشف الحساب ←</td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={6}><div className="empty">لا شركاء مطابقون.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {addPModal}
    </div>
  );
}
