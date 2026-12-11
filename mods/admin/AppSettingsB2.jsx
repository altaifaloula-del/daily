/* v56.74 — «إعدادات التطبيق» الدفعة الثانية: المشتريات · المخزون والمنتجات · الخزينة والترحيل · الموارد البشرية · التسويق والنمو الذكي
   • القاعدة نفسها في v56.70: لا نقل بيانات ولا منطق جديد. كل بند يقرأ ويكتب مفتاح المنشأة نفسه الذي تستعمله شاشته القائمة،
     والبطاقة تعرض المكوّن القائم نفسه (أو المستخرج منه حرفًا ليُستعمل في المكانين)، والرابط يفتح الشاشة القائمة.
   • البطاقة لا تُعرض إلا لمن يراها في شاشتها اليوم (viewFor)، والتعديل من اللوحة لمسؤول النظام وحده (الحاوية معطّلة لغيره).
   • لا تكرار بين التطبيقات: ضوابط أوامر الصرف واعتماد سندات الصرف مسجّلة في «المالية والمحاسبة» (v56.70)، والخزينة تشير إليهما بمرجع
     ينقل اللوحة إلى هناك. */
import React from 'react';
import { roleEdit, rolePost, isCostCtl, cvApprRanges, dsRouteOpen, dsPreRanges, lrUnpaidOn, mktCtlOn, mktBrOn, loyPiiOn, grrOn } from '../../App.jsx';
import { registerAppSettings } from '../../settings-registry.js';
import { LateRetCard, MktCtlCard, MktBranchCard, LoyPiiCard, GrowthRecordsCard } from './SystemMaintenance.jsx';
import { DsPreCard } from '../acct/DsBatch11.jsx';
import { PurchaseCfgEditor } from '../inv/PurchaseCfg.jsx';
import { CostPolicy } from '../inv/CostPolicy.jsx';
import { CountScheduleCard } from '../inv/CountScheduleCard.jsx';
import { WasteRulesCard } from '../inv/WasteControl.jsx';
import { GosiCfgCard, PayNatCard, PayNegCard } from '../hr/Payroll.jsx';
import { payNatBlockOn } from '../../ibm-core.js';   // v56.85
import { payNegBlockOn } from '../../App.jsx';   // v56.186
import { LaborCfgEditor } from '../hr/Workforce.jsx';

const isAdmR = (R) => !!R.admin;
const openNow = (rs) => (rs || []).some(r => r && !r.to);

/* ===== المشتريات — org.purchaseCfg (كان نافذة «⚙ الإعدادات» في «أوامر الشراء») ===== */
registerAppSettings('purchases', [
  { key: 'purchaseCfg', type: 'card', section: 'general', ar: 'إعدادات المشتريات والمخزون', en: 'Purchasing & inventory settings',
    help: 'حد اعتماد أمر الشراء وتنبيه ارتفاع السعر والجرد المستمر ومسار الفحص وتعدد العملات وقراءة الفاتورة بالذكاء الاصطناعي وخصم المبيعات من المخزون — النموذج نفسه في «المشتريات ← أوامر الشراء ← الإعدادات».',
    defAr: 'كل الخيارات مُطفأة حتى تُفعّل', viewFor: (R, me) => roleEdit(me && me.role),
    render: (c) => <PurchaseCfgEditor org={c.org} commitOrg={c.commitOrg} say={c.say} inline /> },
]);

/* ===== المخزون والمنتجات — costCfg · countCfg · wasteCfg والمستودعات ===== */
registerAppSettings('inventory', [
  { key: 'costCfg', type: 'card', section: 'general', ar: 'سياسة تكلفة المخزون', en: 'Inventory costing policy',
    help: 'المتوسط المرجّح أو الوارد أولًا يصرف أولًا، مع مقارنة الطريقتين قبل الاعتماد — البطاقة نفسها أسفل «المخزون والمنتجات».',
    defAr: 'المتوسط المرجّح', viewFor: (R, me) => R.scope === 'all' && !isCostCtl(me),
    render: (c) => <CostPolicy org={c.org} ops={c.ops} me={c.me} commitOrg={c.commitOrg} say={c.say} /> },
  { key: 'countCfg', type: 'card', section: 'general', ar: 'جدولة الجرد الدوري', en: 'Cycle count schedule',
    help: 'تكرار الجرد ونطاقه وحدود التسامح — البطاقة نفسها في «المخزون والمنتجات ← المستودعات».',
    defAr: 'مُطفأ', get: (o) => !!((o && o.countCfg) || {}).freq,
    render: (c) => <CountScheduleCard org={c.org} ops={c.ops} me={c.me} commitOrg={c.commitOrg} say={c.say} /> },
  { key: 'warehouses', type: 'link', section: 'general', ar: 'المستودعات', en: 'Warehouses',
    help: 'إضافة المستودعات وربطها بالفروع وحساباتها — تُفتح شاشة المستودعات نفسها.', defAr: 'حسب إعداد المنشأة',
    go: (c) => { if (c.openView) c.openView('wh'); else if (c.openInvView) { c.setTab && c.setTab('inv'); c.openInvView('wh'); } } },
  { key: 'wasteCfg', type: 'card', section: 'approvals', ar: 'ضوابط الهدر', en: 'Waste controls',
    help: 'الصورة الإلزامية واعتماد شخص آخر فوق مبلغ، وسقف الهدر اليومي من المبيعات — البطاقة نفسها في «المخزون والمنتجات ← ضبط الهدر».',
    defAr: 'حسب إعداد المنشأة',
    render: (c) => <WasteRulesCard org={c.org} me={c.me} commitOrg={c.commitOrg} say={c.say} /> },
]);

/* ===== الخزينة والترحيل — dsPre، ومرجعان لبندين مسجّلين في «المالية والمحاسبة» ===== */
const acctRef = (key, ar, en, help, get) => ({ key, type: 'link', section: 'approvals', ar, en, help, defAr: 'مُطفأ', get, stay: true,
  btnAr: 'فتح في «المالية والمحاسبة»', go: (c) => { c.openApp && c.openApp('acct'); } });
registerAppSettings('treasury', [
  acctRef('dsRouteRef', 'ضوابط أوامر الصرف', 'Disbursement order controls',
    'مسجّلة في إعدادات «المالية والمحاسبة» ← الاعتمادات (بند واحد لا يتكرر) — الزر ينقل اللوحة إليها.', dsRouteOpen),
  acctRef('cvApprRef', 'اعتماد سندات الصرف', 'Cash voucher approval',
    'مسجّل في إعدادات «المالية والمحاسبة» ← الاعتمادات (بند واحد لا يتكرر) — الزر ينقل اللوحة إليه.', (o) => openNow(cvApprRanges(o))),
  { key: 'dsPre', type: 'card', section: 'approvals', ar: 'النقد المسلَّم قبل اعتماد أمر الصرف', en: 'Cash handed over before order approval',
    help: 'تسجيل النقد المسلَّم على أمر الصرف المعلّق من تاريخ تختاره، ويتطلب تفعيل «ضوابط أوامر الصرف» أولًا — البطاقة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: (o) => openNow(dsPreRanges(o)), viewFor: isAdmR,
    render: (c) => <DsPreCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

/* ===== الموارد البشرية — hrPolicies · laborCfg · gosiCfg · lateRet ===== */
registerAppSettings('hr', [
  { key: 'hrPolicies', type: 'link', section: 'general', ar: 'السياسات والأدوار', en: 'Policies & roles',
    help: 'سياسات الحضور والإجازات ونطاقات المواقع ورموز الحضور ومسؤولو الأقسام — تُفتح شاشة «السياسات والأدوار» نفسها.', defAr: 'حسب إعداد المنشأة',
    go: (c) => { c.setTab && c.setTab('hrpolicy'); } },
  { key: 'laborCfg', type: 'card', section: 'general', ar: 'إعدادات تحسين العمالة', en: 'Labor optimization settings',
    help: 'هدف نسبة العمالة من المبيعات والساعات الشهرية المعيارية — النموذج نفسه في «تخطيط العمالة والتكلفة ← الإعدادات».',
    defAr: 'هدف 25% · 208 ساعة', viewFor: (R) => R.scope === 'all',
    render: (c) => <LaborCfgEditor org={c.org} commitOrg={c.commitOrg} say={c.say} inline /> },
  { key: 'gosiCfg', type: 'card', section: 'general', ar: 'التأمينات الاجتماعية', en: 'Social insurance (GOSI)',
    help: 'تفعيل التأمينات ونسبها وسقف الأجر الخاضع — البطاقة نفسها في «الرواتب والسلف».',
    defAr: 'مُطفأ', get: (o) => !!((o && o.gosiCfg) || {}).enabled, viewFor: (R, me) => rolePost(me && me.role),
    render: (c) => <GosiCfgCard org={c.org} commitOrg={c.commitOrg} say={c.say} /> },
  // v56.85 (IBM B0 — قرار المالك): منع ترحيل الرواتب بلا جنسية — البطاقة نفسها في «الرواتب والسلف»، مطفأ افتراضيًا
  { key: 'payrollCfg', type: 'card', section: 'general', ar: 'منع ترحيل الرواتب بلا جنسية', en: 'Block payroll posting without nationality',
    help: 'لا يُرحَّل استحقاق رواتب الشهر ما دام في الكشف موظف له استحقاق بلا جنسية محدّدة — البطاقة نفسها في «الرواتب والسلف». لا يغيّر حساب التأمينات.',
    defAr: 'مُطفأ', get: (o) => payNatBlockOn(o), viewFor: (R, me) => rolePost(me && me.role),
    render: (c) => <PayNatCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  // v56.186: منع ترحيل صافي راتب سالب — مطفأ افتراضيًا
  { key: 'payrollNeg', type: 'card', section: 'general', ar: 'منع ترحيل صافي راتب سالب', en: 'Block posting negative net pay',
    help: 'لا يُرحَّل استحقاق الشهر ولا صرفه ما دام في الكشف موظف صافيه سالب — البطاقة نفسها في «الرواتب والسلف».',
    defAr: 'مُطفأ', get: (o) => payNegBlockOn(o), viewFor: (R, me) => rolePost(me && me.role),
    render: (c) => <PayNegCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'lateRet', type: 'card', section: 'general', ar: 'التأخر عن المباشرة بعد الإجازة', en: 'Late return from leave',
    help: 'أيام التأخر بعد الإجازة غياب بلا أجر فيما زاد على رصيد السنوية، للمراجعة بلا خصم آلي — البطاقة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: lrUnpaidOn, viewFor: isAdmR,
    render: (c) => <LateRetCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

/* ===== التسويق والنمو الذكي — تبويبا الإعدادات داخل التطبيق + ضوابط صيانة النظام ===== */
const mktTab = (key, view, ar, en, help) => ({ key, type: 'link', section: 'general', ar, en, help, defAr: 'حسب إعداد المنشأة', go: (c) => { c.openView && c.openView(view); } });
registerAppSettings('mkt', [
  mktTab('mktCfg', 'cfg', 'إعدادات التسويق', 'Marketing settings', 'الشرائح وحد اعتماد الخصم — يُفتح تبويب «الإعدادات» نفسه في التطبيق.'),
  mktTab('mktComms', 'com', 'إعدادات التواصل', 'Communication settings', 'قنوات التواصل مع العملاء ومسار الإرسال — يُفتح تبويب «إعدادات التواصل» نفسه في التطبيق.'),
  { key: 'mktCtl', type: 'card', section: 'advanced', ar: 'ضوابط التسويق (حماية بيانات العملاء)', en: 'Marketing controls (customer data protection)',
    help: 'تصدير أرقام العملاء للمركز وحده والموافقين فقط، واعتماد التراجع عن دمج الملفات بغير صاحبه — البطاقة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: mktCtlOn, viewFor: isAdmR,
    render: (c) => <MktCtlCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'mktBranch', type: 'card', section: 'advanced', ar: 'سجلات التسويق في الفروع', en: 'Marketing records in branches',
    help: 'الموافقات وبيانات العملاء والإحالات الجديدة تُحفظ برقم فرع العميل — البطاقة نفسها بشرطها وتأكيدها في «صيانة النظام».',
    defAr: 'مُطفأ', get: mktBrOn, viewFor: isAdmR,
    render: (c) => <MktBranchCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'loyPii', type: 'card', section: 'advanced', ar: 'أسماء عملاء الولاء في سجل كل فرع', en: 'Loyalty customer names per branch record',
    help: 'النقاط تبقى مشتركة والاسم يُحفظ في سجل فرعه — البطاقة نفسها بخطواتها وتأكيداتها في «صيانة النظام».',
    defAr: 'مُطفأ', get: loyPiiOn, viewFor: isAdmR,
    render: (c) => <LoyPiiCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'growthRecords', type: 'card', section: 'advanced', ar: 'الموافقات التسويقية وحركات الولاء سجلات محمية', en: 'Marketing consents and loyalty moves as protected records',
    help: 'نسخة للإضافة فقط يحرسها الخادم مع المطابقة — البطاقة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: grrOn, viewFor: isAdmR,
    render: (c) => <GrowthRecordsCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);
