/* v56.70 — «إعدادات التطبيق»: اللوحة الجانبية الموحّدة لكل تطبيق + بنود الدفعة الأولى (نقطة البيع، الإغلاق اليومي، المالية والمحاسبة)
   • لا نقل بيانات ولا منطق جديد: البطاقة تعرض المكوّن القائم نفسه بحراسه (التأكيدات والشروط)، والمفتاح يستدعي دالة الشاشة القائمة نفسها،
     والرابط يفتح الشاشة القائمة داخل التطبيق. كل حفظ يمر بـ commitOrg نفسه ويُوسم في التدقيق بـ app_settings:<التطبيق>.
   • التعديل لمسؤول النظام وحده؛ غيره يرى اللوحة للاطلاع فقط (الحقول معطّلة) — والبطاقة لا تُعرض إلا لمن يراها في شاشتها اليوم.
   • v56.72: مسؤول النظام يفوّض من يختار لكل تطبيق؛ المفوَّض يعدّل مفاتيح التشغيل المسموحة على الخادم فقط (APS_SERVER_KEYS) عبر
     /api/app-settings/flip، والبطاقات والروابط تبقى لمسؤول النظام. بلا مفوَّضين لا يتغير شيء عن v56.70. */
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Settings, X, ExternalLink, UserPlus, Trash2, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { isEn, TX } from '../../i18n';
import { ROLES, apsFlipApi, PosSettings, budVOn, chqOn, stmtLinkOn, subChkOn, apDueOn, autoRevOn, payRunOn, payVoidOn, cvCopyOn, stmtRulesOn, ppOn, finStrictOn, flOn, eclOn, impOn, posrOn, clrOn, fjOn, posGlOpen, closeAlertsCfg, cvApprRanges, dsRouteOpen, depBrFrom } from '../../App.jsx';
import { brOn } from '../../bank-core.js';   // v56.149
import { vatLockOn } from '../../vat-core.js';   // v56.151
import { taxPlusOn } from '../../tax-plus.js';   // v56.152
import { siItemsOn, siNegMode, SI_NEG_MODES, budAlertOn, ndOn, faRevOn, faCatOn, faTradeOn, zkJeOn, ppfOn, rsvSwOn, fsNotesOn, apAdvOn, apApprOn, apDraftOn, nrvOn, tkOn, arAdvOn, lsOn, rpOn, budPlusOn, budFlexOn, budXlOn, hlOn, prOn, hsOn, hhOn, mrOn, coOn, faCwipOn, icOn, dpOn, pfOn, soOn, soAdvOn } from '../../App.jsx';   // v56.162، v56.164
import { loyV2On } from '../../loy-v2.js';   // v56.157
import { APS_APPS, apsCanEdit, appSettingsOf, apsGroup, apsDefaultAr, apsAudit, apsToggleTitle, registerAppSettings,
  apsCanEditItem, apsIsDelegate, apsEditorsOf, apsSetEditors, apsEditorsAudit, apsEmail, APS_MAX_EDITORS, apsCandidates } from '../../settings-registry.js';
import { batch6Flip, PosRecordsCard, PosGlCard, ClosingRecordsCard, FinStrictCard, LedgerCard, JournalRecordsCard, EclCfgCard, ImpairCfgCard, CvApprCard, DsRouteCard, DepBrCard } from './SystemMaintenance.jsx';
import { JeMemoCard } from './SystemMaintenance.jsx';   // v56.98 البيان ومركز التكلفة لكل سطر
import { jeMemoOf } from '../../App.jsx';
import { CloseAlertsCard } from './CloseAlertsCard.jsx';
import { InfoTipsSwitch, KeepTabSwitch, MotionSwitch, BrandPreviewSwitch, UiV3Switch, AcctPickSwitch, PartyPickSwitch, AttGeoSwitch, BdayConsentSwitch, LoyGuardSwitch, LoyMemSwitch, ActLogSwitch, CurSymSwitch, ProdBrowseSwitch } from './InfoTipsSetting.jsx';   // v56.86 شرح الأقسام خلف «i» — مفتاح واحد للمنصة
import './AppSettingsB2.jsx';
import { shOn, shSet, apsTabs, apsPass, apsChanged, APS_FILTERS, navOn, navSet, attnOn, attnSet, spNavOn, spNavSet, apsSummary, APS_NAV_MOVE } from '../../settings-hub.js';   // v56.362 النموذج «ب»   // v56.74 الدفعة الثانية: المشتريات · المخزون والمنتجات · الخزينة · الموارد البشرية · التسويق

const openNow = (rs) => (rs || []).some(r => r && !r.to);
const isAdmR = (R) => !!R.admin;

/* v56.269 — سياسة الرصيد السالب لفواتير المبيعات المربوطة بالأصناف (org.siItems.negStock) — توصية المجلس بانتظار المالك؛ تُبدَّل بلا برمجة */
const SI_NEG_AR = { block_admin_override: 'المنع، ومسؤول النظام يتجاوز بتأكيد يُسجَّل في سجل التدقيق', warn: 'تنبيه فقط — لا يمنع الإصدار (الافتراضي)', block: 'المنع دائمًا — لا تجاوز لأحد' };
function SiNegCard({ org, commitOrg, say, canEdit }) {
  const cur = siNegMode(org);
  const set = async (v) => { if (!canEdit || v === cur) return;
    const ok = await commitOrg(o => ({ ...o, siItems: { ...((o.siItems && typeof o.siItems === 'object') ? o.siItems : {}), negStock: v, negAt: new Date().toISOString() } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'siItems.negStock', title: 'سياسة الرصيد السالب في فواتير المبيعات', details: SI_NEG_AR[cur] + ' ← ' + SI_NEG_AR[v] });
    if (ok) say('حُفظ ✓'); };
  return <div data-si-neg-cfg>
    {!siItemsOn(org) && <div className="hint" style={{ marginBottom: 6 }}>تسري حين يُفعَّل «ربط بنود المبيعات بالأصناف».</div>}
    <select className="sel" aria-label="سياسة الرصيد السالب" value={cur} disabled={!canEdit} onChange={e => set(e.target.value)}>
      {SI_NEG_MODES.map(m => <option key={m} value={m}>{SI_NEG_AR[m]}</option>)}</select>
  </div>;
}

/* ===== الدفعة الأولى — كل بند يشير إلى مفتاح المنشأة نفسه وشاشته القائمة ===== */
registerAppSettings('pos', [
  { key: 'posCfg', type: 'card', section: 'general', ar: 'إعدادات نقطة البيع', en: 'Point of Sale settings',
    help: 'الفروع المفعّلة وطرق الدفع والطاولات والمرتجع وحد الخصم والبيع الآجل والعمل دون اتصال — الشاشة نفسها في «نقطة البيع ← المزيد ← الإعدادات».',
    defAr: 'كل الخيارات مُطفأة حتى تُفعّل', viewFor: (R) => !!(R.admin || R.scope === 'all'),
    render: (c) => <PosSettings org={c.org} commitOrg={c.commitOrg} say={c.say} me={c.me} /> },
  { key: 'posGl', type: 'card', section: 'accounts', ar: 'قيد الإيراد من فواتير نقطة البيع', en: 'Revenue entry from POS invoices',
    help: 'من تاريخ تختاره تُبنى ضريبة الإغلاق ومبيعاته والخصومات والتزام نقاط الولاء من الفواتير نفسها — الشاشة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: (o) => posGlOpen(o), viewFor: isAdmR,
    render: (c) => <PosGlCard org={c.org} ops={c.ops} me={c.me} commit={c.commit} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'posRecords', type: 'card', section: 'advanced', ar: 'فواتير نقطة البيع سجلات مستقلة محمية', en: 'POS invoices as protected records',
    help: 'نسخة من كل فاتورة في سجل مستقل يحرسه الخادم، ومستندات الفروع تبقى المصدر — الشاشة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: (o) => posrOn(o), viewFor: isAdmR,
    render: (c) => <PosRecordsCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

registerAppSettings('closing', [
  { key: 'closeAlerts', type: 'card', section: 'alerts', ar: 'ملخصات الإغلاق للإدارة', en: 'Closing summaries for management',
    help: 'لمن تصل ملخصات الوردية وتنبيه الفرق النقدي والتقرير اليومي — البطاقة نفسها في «الإعدادات ← بيانات الشركة».',
    defAr: 'مُطفأ', get: (o) => !!closeAlertsCfg(o).on, viewFor: isAdmR,
    render: (c) => <CloseAlertsCard org={c.org} me={c.me} commitOrg={c.commitOrg} say={c.say} /> },
  { key: 'closingRecords', type: 'card', section: 'advanced', ar: 'الإغلاقات سجلات مستقلة محمية', en: 'Closings as protected records',
    help: 'نسخة من كل إغلاق في سجل مستقل تحرسه القواعد، وخيار قراءة الإغلاقات منه — الشاشة نفسها في «صيانة النظام».',
    defAr: 'النسخ مُفعّل · القراءة من السجل مُطفأة', get: (o) => clrOn(o), viewFor: isAdmR,
    render: (c) => <ClosingRecordsCard org={c.org} ops={c.ops} me={c.me} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

const acctLink = (key, view, ar, en, help, section) => ({ key, type: 'link', section, ar, en, help, defAr: 'حسب إعداد المنشأة', go: (c) => { c.setTab && c.setTab('acct'); c.openAcctView && c.openAcctView(view); } });
const b6 = (key, ar, en, help, get) => ({ key, type: 'toggle', section: 'general', ar, en, help, def: false, get,
  flip: (c, on) => batch6Flip({ commitOrg: c.commitOrg, say: c.say, isAdm: c.canEdit }, key, on, ar, { title: apsToggleTitle(ar, on) }) });
registerAppSettings('acct', [
  acctLink('taxCfg', 'vat', 'ضريبة القيمة المضافة', 'VAT', 'نسبة الضريبة وتفعيلها والإقرار — تُفتح شاشة المحاسبة نفسها (قائمة «إعدادات» في المحاسبة).', 'general'),
  acctLink('ccAlloc', 'cc', 'توزيع مراكز التكلفة', 'Cost-center allocation', 'طريقة توزيع مصروفات المركز على الفروع — تُفتح شاشة المحاسبة نفسها.', 'general'),
  acctLink('periodLock', 'lock', 'الإقفال الشهري', 'Monthly close', 'إقفال الأشهر ومنع التعديل فيها — تُفتح شاشة المحاسبة نفسها.', 'general'),
  acctLink('openingBalances', 'ob', 'الأرصدة الافتتاحية', 'Opening balances', 'أرصدة بداية التشغيل لكل حساب — تُفتح شاشة المحاسبة نفسها.', 'general'),
  b6('budgetV', 'الموازنات بالإصدارات', 'Versioned budgets', 'موازنة لكل سنة بإصدارات يعدّها المحاسب ويعتمدها غيره، والتعديل إصدار جديد.', budVOn),
  b6('chequeV', 'دورة حياة الشيك', 'Cheque lifecycle', 'سجل تتبّع حالة الشيكات المقبوضة والمصدَرة (مسجَّل ← مودَع ← محصَّل/مرتجع) دون قيود محاسبية.', chqOn),
  b6('stmtLink', 'ربط سطر الكشف بقيده', 'Statement line ↔ entry link', 'يمنع قيد سطر الكشف مرتين: السطر الذي له قيد قائم أو بانتظار الاعتماد يظهر في المطابقة بحالته ولا يُقيَّد ثانيةً.', stmtLinkOn),
  b6('subledgerChk', 'فحوص السجل الفرعي عند الإقفال', 'Subledger checks at close', 'تنبيه (لا يمنع القفل) إن اختلف رصيد الموردين أو الأصول أو المخزون (مع الجرد المستمر) في الأستاذ عن سجلاتها الفرعية، ويعرض الفرق.', subChkOn),
  b6('apAgeDue', 'أعمار الموردين بتاريخ الاستحقاق', 'Supplier aging by due date', 'يحسب عمر فاتورة المورد من تاريخ استحقاقها بدل تاريخ الفاتورة (كأعمار العملاء). مجموع الأعمار لا يتغير.', apDueOn),
  b6('autoRev', 'عكس القيد اليدوي المجدول', 'Scheduled reversal of manual entries', 'جدولة تاريخ عكس لقيد مرحَّل؛ يُنشأ القيد العكسي بزر المحاسب بعد نافذة تأكيد، ويُرحَّل مباشرة إن كان المستخدم المالك وإلا بانتظار الاعتماد، ولا يُرحَّل تلقائيًا.', autoRevOn),
  b6('payVoid', 'إلغاء دفعة مورد وتعديلها', 'Cancel / edit a supplier payment', 'للمالك فقط وبسبب إلزامي: إلغاء دفعة مورد مباشرة (زر «سداد») مع بقاء سجلها ظاهرًا في الفاتورة، وتعديلها (إلغاء ثم دفعة مطابقة). تُرفض في فترة مقفلة وللدفعات بسند صرف أو عملة أجنبية أو استقطاع أو خصم تعجيل (المرحلة 1).', payVoidOn),
  b6('cvCopy', 'نسخ سند مطابق', 'Duplicate a voucher', 'زر «نسخ» لسند الصرف/القبض/المقاصّة/التحويل: يفتح نموذج سند جديد معبّأً من السند المنسوخ بتاريخ السند نفسه (دون إنشاء شيء). الحفظ بالمسار القائم بكل فحوصه (ويرفض فترة مقفلة)؛ لا يُنسخ التوزيع على الفواتير ولا مرجع الشيك.', cvCopyOn),
  b6('payRun', 'جولة سداد الموردين', 'Supplier payment run', 'اقتراح بالفواتير المستحقة حتى تاريخ، وإنشاء سندات صرف تتبع قاعدة سند الصرف اليدوي: حيث يلزم الاعتماد يُرحَّل سند المالك مباشرة (خروج نقد فعلي) وغيره بانتظار الاعتماد. بلا ملف بنكي.', payRunOn),
  b6('stmtRulesV', 'قواعد اقتراح حساب سطر الكشف', 'Statement line suggestion rules', 'قواعد يعرّفها المحاسب (نص في البيان + الاتجاه ← حساب مقابل) تقترح الحساب في المطابقة البنكية؛ تقترح ولا ترحّل والقيد يمر بالاعتماد.', stmtRulesOn),
  b6('bankRecV2', 'التسوية البنكية المتقدمة', 'Advanced bank reconciliation', 'المعلّق يُحمل للشهر التالي حتى يُطابق، ومطابقة يدوية بمجموع متساوٍ، وسبب إلزامي للفرق، واعتماد من غير المُعدّ، وإلغاء بسبب، وتنبيه عند قيد داخل فترة مسوّاة مع شارة «تحتاج إعادة».', (o) => brOn(o)),
  b6('vatLockV2', 'الإقرار الضريبي المتقدم', 'Advanced VAT return', 'المعاملة المتأخرة بتاريخ فترة أُقفل إقرارها تدخل أول إقرار مفتوح في البند 14 دون تغيير الإقرار المقدَّم، والرصيد الدائن يُرحَّل إلى البند 15 ما لم يُسجَّل طلب استرداده.', (o) => vatLockOn(o)),
  b6('taxPlus', 'أدوات ضريبية إضافية', 'Additional tax tools', 'أدوات جاهزة عند الحاجة في شاشة الضريبة: تصنيف ما بلا ضريبة (صفرية ومعفاة وصادرات وخارج النطاق) للبنود 3 و4 و5 و10 و11، ومستند ضريبة الاستيراد في الجمارك للبند 8، ومطابقة الإقرار مع ملف «فاتورة»، وفحص سجل ضريبة الاستقطاع مع الدفتر.', (o) => taxPlusOn(o)),
  b6('loyV2', 'نقاط الولاء بالتوزيع النسبي', 'Loyalty points — relative allocation', 'قياس نقاط الولاء الممنوحة مع الشراء بالتوزيع النسبي على سعر الفاتورة (القسم 23 وIFRS 15)، وإطفاء الالتزام بالقيمة الدفترية عند الاستبدال والانتهاء، وإعادة تصنيف استبدال النقاط المجانية من الإيراد إلى المصروف الترويجي (عدا الإحالة) — في التسوية الشهرية.', (o) => loyV2On(o)),
  b6('faRev', 'مراجعة تقدير الأصول الثابتة', 'Fixed asset estimate revision', 'تعديل العمر الإنتاجي أو القيمة المتبقية أو الطريقة بعد بدء الإهلاك من «مراجعة التقدير» بأثر لاحق (القسم 10 و17): لا تتغير الأشهر الماضية والدفترية تُوزَّع على المتبقي، مع حقل اختياري «جاهز للاستخدام» يبدأ الإهلاك من شهره.', (o) => faRevOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('faCat', 'فئات الأصول الثابتة وإيضاح الحركة', 'Fixed asset classes & movement note', 'فئات للأصول في السجل (معدات مطبخ، أثاث وتجهيزات، سيارات، تحسينات مبانٍ مستأجرة، أجهزة وبرامج) بعمر افتراضي يضبطه المسؤول، وإيضاح حركة الأصول بالفئة يطابق الدفتر (17.31)، وتنبيه إن تجاوز إهلاك تحسينات المستأجَر نهاية الإيجار. لا تتغير أي قيود.', (o) => faCatOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('faTrade', 'الأصول: الشراء الآجل وضريبة البيع', 'Fixed assets: credit purchase & sale VAT', 'ربط الأصل بفاتورة مورد مقيّدة على 1701 (شراء آجل بضريبة مدخلاته) فيعمل إهلاكه دون قيد شراء مكرر، وضريبة مخرجات 15% على بيع الأصل مع استثناء مسبَّب (سيارة حُجبت مدخلاتها، تصدير، نقل نشاط)، والتوريد المفترض عند الإهداء بعد خصم المدخلات (دليل الأصول الرأسمالية).', (o) => faTradeOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('zakatJe', 'قيد مخصص الزكاة', 'Zakat provision entry', 'قيد مخصص الزكاة السنوي بمستند يعتمده غير معدّه: مدين «مصروف الزكاة» 5850 / دائن «زكاة مستحقة» 2401، بمبلغ تقترحه حاسبة الوعاء واختلافه بسبب، وفرق الربط النهائي من الهيئة يُقيَّد في سنة صدوره مع سببه.', (o) => zkJeOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('priorFix', 'تصحيح أخطاء فترات سابقة', 'Prior-period error corrections', 'تصحيح خطأ جوهري في سنة سابقة بقيد على الأرباح المبقاة أول المدة دون فتح الأشهر المقفلة (القسم 10.21): يُدخل جانب المركز المالي والفرق آليًا على 3201، بسبب وتأكيد الجوهرية واعتماد غير المعدّ، ويظهر سطرًا مستقلًا في قائمة التغيرات في حقوق الملكية.', (o) => ppfOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('reserveV', 'الاحتياطي الاختياري', 'Optional reserve', 'احتياطي اختياري بنسبة يحددها المالك من صافي الربح، وبحد أعلى اختياري من رأس المال، لا يعمل حتى تُدخل النسبة ومرجع السند (قرار الشركاء أو النظام الأساسي)؛ التجنيب بمستند يعتمده غير معدّه: مدين الأرباح المبقاة / دائن الاحتياطي 3202.', (o) => rsvSwOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('fsNotesV', 'إيضاحات القوائم المالية', 'Notes to the financial statements', 'حزمة إيضاحات مرقّمة تُطبع مع القوائم وتُصدَّر إلى Excel: نصوص السياسات المحاسبية مسودة مما هو مفعّل في المنصة يعدّلها المحاسب ويعتمدها، والإيضاحات الرقمية (النقد، الذمم، المخزون، الأصول، المكافأة، الزكاة، الضريبة، حقوق الملكية) من الدفاتر وتُطابَق بالميزان.', (o) => fsNotesOn(o)),   // v56.171: مغلّف (درس v56.170 — لا تمرير مباشر عند تحميل الحزمة)
  b6('apAdvV', 'دفعات مقدمة للموردين في المركز المالي', 'Supplier advances on the balance sheet', 'المورد الذي دُفع له أكثر من فواتيره يُعرض رصيده المدين أصلًا متداولًا «دفعات مقدمة للموردين» في المركز المالي بدل طرحه من ذمم الموردين (لا مقاصّة — 2.52)؛ إعادة تبويب في العرض فقط مورّدًا مورّدًا من دفتر الشركاء، بلا أي قيد.', (o) => apAdvOn(o)),
  b6('apApprV', 'اعتماد فاتورة المورد المباشرة', 'Direct supplier invoice approval', 'فاتورة المورد المباشرة الجديدة (الخدمات والمشتريات المخزنية بلا أمر شراء) التي يزيد مبلغها على حد يحدده المسؤول (صفر = كل فاتورة) تُحفظ مسودة بفاتورتها وحركات مخزونها، ولا تدخل الدفاتر أو المخزون أو كشف المورد حتى يعتمدها غير من سجّلها.', (o) => apApprOn(o)),
  b6('apDraftV', 'مسودة فاتورة المورد ثم الترحيل', 'Supplier bill draft then post', 'زران في فاتورة المورد (توريد أو خدمات): «حفظ مسودة» يحفظ النموذج بلا قيد ولا مخزون ولا رصيد مورد ولا ضريبة، و«حفظ وترحيل» يسجّلها بالمسار المعتاد ويمنحها رقمها. المسودة تُحذف بأثر في سجل التدقيق، والفاتورة غير المسددة في فترة مفتوحة تُعاد إلى مسودة، ومسودة بتاريخ شهر تمنع قفله. مع اعتماد الفاتورة المباشرة: ترحيل ما فوق الحد يذهب للاعتماد.', (o) => apDraftOn(o)),   // v56.232
  b6('invNrv', 'هبوط المخزون إلى صافي القيمة القابلة للتحقق', 'Inventory write-down to net realisable value', 'تخفيض المخزون إلى صافي القيمة القابلة للتحقق (التالف والمنتهي والراكد وما سعر بيعه دون تكلفته) بمخصص مقابل لا يمس تكلفة الأصناف: مستند يعتمده غير معدّه، مدين «هبوط المخزون» 5508 ضمن تكلفة المبيعات / دائن 1690، وعكسه في حدود المخصص (13.19).', (o) => nrvOn(o)),
  b6('arAdvV', 'دفعات مقدمة من العملاء في المركز المالي', 'Customer advances on the balance sheet', 'العميل الذي دفع أكثر من فواتيره يُعرض رصيده الدائن التزامًا متداولًا «دفعات مقدمة من العملاء» في المركز المالي بدل طرحه من الذمم المدينة (لا مقاصّة — 2.52)؛ إعادة تبويب في العرض فقط عميلًا عميلًا من دفتر الشركاء، بلا أي قيد.', (o) => arAdvOn(o)),
  b6('leasePp', 'دفعات الإيجار المقدمة من العقود', 'Prepaid rent from lease contracts', 'دفعة عقد الإيجار التي تغطي أكثر من شهر (ربع سنوي أو نصف سنوي أو سنوي) تظهر في «المصروفات المدفوعة مقدمًا» مقترحًا جاهزًا من العقد بضغطة، يعتمده غير المعدّ، فيُحمَّل الإيجار على أشهره بدل شهر الدفع (القسم 20)؛ مع تنبيه في قائمة الإقفال لكل دفعة بلا مستند، وإيضاح التزامات الإيجار المستقبلية في حزمة الإيضاحات. يتطلب تفعيل «المصروفات المدفوعة مقدمًا».', (o) => lsOn(o)),
  b6('relParty', 'الأطراف ذات العلاقة في الإيضاحات', 'Related parties in the notes', 'تعليم الجهات ذات العلاقة بالمنشأة في دفتر الشركاء (الشركاء وأقاربهم وشركاتهم) وطبيعة العلاقة، وتعليم كبار موظفي الإدارة؛ فيجمع إيضاح الأطراف ذات العلاقة من الدفاتر حركة الفترة والرصيد في آخرها لكل طرف (33.9)، ومكافآت كبار الإدارة قصيرة الأجل من استحقاقات الرواتب (33.7). بلا أي قيد. يظهر في حزمة إيضاحات القوائم.', (o) => rpOn(o)),
  b6('budPlus', 'الموازنة: المقارنة التراكمية والسنوية والمجاميع', 'Budget: cumulative, annual and totals', 'في شاشة الموازنة بالإصدارات: اختيار نطاق المقارنة (الشهر، أو من أول السنة حتى الشهر، أو السنة كاملة)، مع نسبة الانحراف والموازنة السنوية والمتبقي منها لكل حساب، وصفوف إجمالي الإيرادات وتكلفة المبيعات ومجمل الربح والمصروفات التشغيلية وصافي الربح، والتصدير إلى Excel. عرض فقط بلا قيود. يتطلب تفعيل «الموازنات بالإصدارات».', (o) => budPlusOn(o)),
  b6('budFlex', 'الموازنة المرنة بنسبة من المبيعات', 'Flexible budget as % of sales', 'في محرر الموازنة: سطر مصروف بنسبة من مبيعات الفرع (مثال: تكلفة الطعام 32%) بدل المبلغ الثابت. الموازنة المرنة = النسبة × المبيعات الفعلية؛ ويُفصل انحراف الحجم (أثر تغيّر المبيعات) عن انحراف الكفاءة (أثر الإنفاق)، وتنبيه التجاوز يقيس الكفاءة. عرض فقط بلا قيود. يتطلب «الموازنة: المقارنة التراكمية والسنوية والمجاميع».', (o) => budFlexOn(o)),
  b6('budXl', 'الموازنة: استيراد وتصدير Excel', 'Budget: Excel import and export', 'في شاشة الموازنة بالإصدارات: «قالب Excel» يصدّر سطور أي إصدار (الحساب، الفرع، النوع مبلغ أو نسبة، 12 شهرًا)، و«استيراد» يستبدل سطور المسودة كلها من الملف بعد التحقق من الحسابات والفروع والقيم؛ وأي خطأ يوقف الاستيراد كله ويعرض الأسطر الخاطئة. المعتمد لا يُستورد إليه. يتطلب «الموازنات بالإصدارات».', (o) => budXlOn(o)),
  b6('mrBooks', 'التقارير الإدارية من الدفاتر', 'Management reports from the books', 'حزمة مجلس الإدارة: ربحية الفروع من مراكز التكلفة في القيود مع توزيع مصروفات المركز (مجموعها = قائمة الدخل) والنمو من إيراد الدفاتر؛ وتكلفة الطعام والتكلفة الأولية ونقطة التعادل والسيناريو بتصنيف صريح للمصروفات بلا تخمين من الاسم؛ وتسمية «التقدير التشغيلي من الإغلاقات» مع جسر إلى الدفاتر.', (o) => mrOn(o)),
  b6('coEnt', 'ضبط تعدد المنشآت', 'Multi-entity safeguards', 'إيصال نقطة البيع باسم منشأة الفرع ورقمها الضريبي؛ ولقطة ثابتة لبيانات البائع في فاتورة المبيعات عند الإصدار فلا يغيّرها تعديل المنشأة أو حذفها؛ ومنع حذف منشأة لها فواتير أو فروع؛ وتحذير صريح إن اختلف الرقم الضريبي لأن الدفتر والإقرار واحد.', (o) => coOn(o)),
  b6('faCwip', 'الأصول تحت الإنشاء (مشروعات تحت التنفيذ)', 'Assets under construction (CWIP)', 'في الأصول الثابتة: مشروعات تُجمع تكاليفها على حساب 1790 بلا إهلاك — من البنك أو الخزينة أو بإعادة تصنيف فاتورة مورد مقيّدة على 1701 — ثم تُرسمل عند الجاهزية مقسّمة أصولًا حسب الفئة، ويبدأ الإهلاك من تاريخ الجاهزية.', (o) => faCwipOn(o)),
  b6('icCtl', 'الصلاحيات والرقابة الداخلية', 'Access & internal controls', 'قيود وسندات «مسؤول النظام» تمر بالاعتماد كغيره (الترحيل المباشر للإدارة العليا وحدها — تحقّق من دورك قبل التفعيل)؛ وتنبيه فوري للمسؤولين عند منح دور مسؤول أو معتمد؛ ومراجعة وصول ربع سنوية بتقرير وتسجيل؛ وفحص «لا يعتمد من أنشأ» في الجرد والهدر بهوية المستخدم.', (o) => icOn(o)),
  b6('docPlus', 'سند القيد وعروض الأسعار', 'Journal vouchers & quotations', 'زر «سند قيد» لطباعة أي قيد مرحّل في دفتر اليومية بسطوره والمعدّ والمعتمد؛ وعروض أسعار للعملاء في فواتير المبيعات (مستند غير محاسبي برقم وصلاحية، يُطبع ويتحوّل إلى فاتورة بالبنود نفسها).', (o) => dpOn(o)),
  b6('printFix', 'الطباعة على الأجهزة اللوحية وتنزيل PDF', 'Tablet printing & PDF download', 'في عارض المستندات: تُطلب الطباعة فور النقرة (متصفحات بعض الأجهزة اللوحية تتجاهل الطباعة المتأخرة)، ورسالة إن لم تُفتح نافذة الطباعة، وزر «تنزيل PDF» يعمل بلا نافذة الطباعة (صورة للمستند).', (o) => pfOn(o)),
  b6('ndPack', 'إيضاحات الأعمار والاستحقاق ونهاية الخدمة', 'Ageing, maturity & EOSB notes', 'في إيضاحات القوائم: أعمار الذمم المدينة بتاريخ الاستحقاق مع المخصص والصافي (11.43)، واستحقاق ذمم الموردين بالتدفقات التعاقدية (11.43A)، ونص سياسة مكافأة نهاية الخدمة بتبسيط 28.19 (28.41).', (o) => ndOn(o)),
  b6('budAlert', 'تنبيه الموازنة في فاتورة المورد', 'Budget alert on supplier bills', 'في فاتورة المورد: المتبقي من موازنة حسابات المصروف للشهر ومن أول السنة قبل الفاتورة وبعدها (موازنة الفرع وإلا الشركة). تنبيه لا يمنع، ويراه من له شاشة الموازنات فقط. يتطلب الموازنات بالإصدارات.', (o) => budAlertOn(o)),
  b6('siItems', 'ربط بنود المبيعات بالأصناف', 'Item-linked sales lines', 'في فاتورة المبيعات وعرض السعر: اختيار صنف من المخزون لكل بند (البند النصي الحر يبقى للخدمات) ومستودع للفاتورة (الافتراضي مستودع فرعها). الإصدار يخصم الكمية من المستودع، والإشعار الدائن يعيدها بتكلفة البيع الأصلية؛ في الجرد المستمر يقيّد المحرك القائم تكلفة المبيعات، وفي الدوري حركة كمية فقط. الرصيد السالب حسب السياسة في البطاقة التالية (الافتراضي: تنبيه فقط بقرار المالك)، وفي الإشعار الدائن خيار «إرجاع البضاعة للمستودع». الفواتير السابقة كما هي.', (o) => siItemsOn(o)),
  { key: 'siItemsNeg', type: 'card', section: 'general', ar: 'الرصيد السالب في فواتير المبيعات المربوطة بالأصناف', en: 'Negative stock on item-linked sales invoices',
    help: 'حين تكون كمية بند مربوط بصنف أكبر من المتاح في المستودع: تنبيه فقط لا يمنع الإصدار (الافتراضي بقرار المالك)، أو المنع مع تجاوز مسؤول النظام بتأكيد يُسجَّل في سجل التدقيق، أو المنع دائمًا.', defAr: 'تنبيه فقط',
    get: (o) => siItemsOn(o), viewFor: isAdmR, render: (c) => <SiNegCard org={c.org} commitOrg={c.commitOrg} say={c.say} canEdit={c.canEdit} /> },
  b6('soFlow', 'أوامر البيع والتسليم', 'Sales orders & delivery', 'عرض السعر لا يصير أمر بيع إلا بعد تسجيل موافقة العميل (التاريخ والطريقة والمرجع)، ثم إذن تسليم كلي أو جزئي من مستودع يُنقص المخزون ويقيّد تكلفة المبيعات بتاريخ التسليم (في الجرد المستمر؛ والدوري كمية فقط)، ثم «فاتورة من الأمر» بالكمية المسلَّمة غير المفوترة بلا حركة مخزون ثانية، وقائمة «بانتظار الفوترة». الإرجاع قبل الفاتورة بتكلفة التسليم الأصلية. يتطلب «ربط بنود المبيعات بالأصناف» و«سند القيد وعروض الأسعار». الدفعات المقدمة ليست ضمنه بعد.', (o) => soOn(o)),   // v56.300
  b6('soAdv', 'الدفعات المقدمة على أوامر البيع', 'Advance payments on sales orders', 'في أمر البيع: «استلام دفعة مقدمة» تصدر فاتورة ضريبية من نوع 386 بتاريخ الاستلام (المبلغ شامل الضريبة؛ الصافي إلى 2108 والضريبة إلى 2301)، وتُخصم في فواتير الأمر النهائية نسبيًا وتأخذ آخر فاتورة الباقي بالضبط. الأمر الملغى بدفعة متبقية يُسوّى برد نقدي بإشعار دائن على فاتورة الدفعة أو بنقلها إلى أمر جديد لنفس العميل وبنفس النسبة. كشف العميل يعرض الدفعات في مربع مستقل. يتطلب «أوامر البيع والتسليم» وتفعيل الضريبة.', (o) => soAdvOn(o)),   // v56.326
  b6('prepaid', 'المصروفات المدفوعة مقدمًا', 'Prepaid expenses', 'الإيجار وما شابهه لعدة أشهر: أصل متداول يُطفأ شهريًا بعد اعتماد غير المنشئ.', ppOn),
  { key: 'ecl', type: 'card', section: 'accounts', ar: 'هبوط قيمة الذمم المدينة (مخصص محدد)', en: 'Impairment of trade receivables (specific allowance)',
    help: 'حسابا المصروف والمخصص من دليل الحسابات، والتفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: eclOn, viewFor: isAdmR,
    render: (c) => <EclCfgCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'impair', type: 'card', section: 'accounts', ar: 'هبوط قيمة الأصول', en: 'Asset impairment',
    help: 'حسابا خسارة الهبوط ومجمّعه من الدليل، والتفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: impOn, viewFor: isAdmR,
    render: (c) => <ImpairCfgCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'cvAppr', type: 'card', section: 'approvals', ar: 'اعتماد سندات الصرف', en: 'Cash voucher approval',
    help: 'سند الصرف الجديد بانتظار الاعتماد حتى يعتمده غير منشئه — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: (o) => openNow(cvApprRanges(o)), viewFor: isAdmR,
    render: (c) => <CvApprCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'dsRoute', type: 'card', section: 'approvals', ar: 'ضوابط أوامر الصرف', en: 'Disbursement order controls',
    help: 'منع سداد الموردين والضريبة والرواتب من أوامر الصرف، واعتماد الأمر بغير منشئه — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: dsRouteOpen, viewFor: isAdmR,
    render: (c) => <DsRouteCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'finStrict', type: 'card', section: 'advanced', ar: 'التطابق التام بالهللات في القيود', en: 'Exact halala balance in entries',
    help: 'يجب أن يتساوى المدين والدائن بالهللة تمامًا بدل سماح أقل من هللة — الشاشة نفسها بفحصها وتأكيدها في «صيانة النظام».', defAr: 'مُطفأ', get: finStrictOn, viewFor: isAdmR,
    render: (c) => <FinStrictCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'ledger', type: 'card', section: 'advanced', ar: 'دفتر القيود المخزّن وقراءة القوائم منه', en: 'Stored journal and reading statements from it',
    help: 'قيود بأرقام ثابتة لا تُعدَّل، وخيار قراءة الميزان والقوائم منها — الشاشة نفسها بشروطها وتأكيدها في «صيانة النظام».', defAr: 'مُطفأ', get: flOn, viewFor: isAdmR,
    render: (c) => <LedgerCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'finRecords', type: 'card', section: 'advanced', ar: 'القيود والفواتير والسندات سجلات مستقلة', en: 'Entries, invoices and vouchers as protected records',
    help: 'نسخة محمية من القيود اليدوية وفواتير الموردين والسندات وقفل الفترات على الخادم — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: fjOn, viewFor: isAdmR,
    render: (c) => <JournalRecordsCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'depBranch', type: 'card', section: 'advanced', ar: 'توزيع الإهلاك على الفروع', en: 'Depreciation by branch',
    help: 'إهلاك الأصل الذي له مركز تكلفة فرع يُقيَّد في قيد لفرعه من شهر التفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: (o) => !!depBrFrom(o), viewFor: isAdmR,
    render: (c) => <DepBrCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'jeMemo', type: 'card', section: 'advanced', ar: 'البيان ومركز التكلفة لكل سطر في القيود', en: 'Description and cost center per entry line',
    help: 'بيان لكل سطر ونقل النص القائم إلى القيد بإخفاء البيانات الشخصية، ومركز تكلفة لكل سطر في القيد اليدوي والسند — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: (o) => { const j = jeMemoOf(o); return j.on || j.lineCc; }, viewFor: isAdmR,
    render: (c) => <JeMemoCard org={c.org} me={c.me} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);
/* v56.373 — قرار المالك (بطاقة 2026-12-19 «نعم، انقلها»): بنود الموظفين الخمسة تُعرض في إعدادات «الموارد البشرية» بدل «المالية والمحاسبة».
   المفتاح نفسه والكتابة نفسها (batch6Flip) — يتغير مكان العرض ووسم التدقيق الجديد فقط (app_settings:hr)، والقيم والسجل القديم كما هي.
   سجل «الموارد البشرية» يُبنى في AppSettingsB2.jsx المستورد أعلاه (يُقيَّم قبل هذا الملف)، فتُضاف البنود إلى آخره. */
registerAppSettings('hr', [...appSettingsOf('hr').filter(it => !['hrHealth', 'hrProb', 'hrSaudi', 'hrHours', 'ticketsV'].includes(it.key)),
  b6('hrHealth', 'الشهادات الصحية للعاملين في الغذاء', 'Health certificates for food handlers', 'نوع مستند «شهادة صحية» في ملف الموظف، وتعليم من يعمل في تداول الغذاء (المطبخ والخدمة) بأنه يتطلب شهادة صحية؛ وبطاقة «امتثال الموارد البشرية» تعرض لكل فرع من لا شهادة له أو انتهت شهادته أو تنتهي خلال 30 يومًا. عرض وتنبيه فقط.', (o) => hlOn(o)),
  b6('hrProb', 'فترة التجربة (المادة 53)', 'Probation period (Article 53)', 'مدة فترة التجربة في ملف الموظف (لا تتجاوز 180 يومًا)، وتاريخ انتهائها محسوبًا من تاريخ التعيين بلا إجازتي العيدين واليوم الوطني ويوم التأسيس والإجازة المرضية المعتمدة (نظام العمل م53 المعدّلة)، وتنبيه قبل انتهائها بـ 14 يومًا. أيام العيدين يُدخلها المالك. عرض وتنبيه فقط.', (o) => prOn(o)),
  b6('hrSaudi', 'مؤشر نسبة السعوديين', 'Saudization ratio indicator', 'في بطاقة «امتثال الموارد البشرية»: عدد السعوديين وغيرهم ونسبتهم لكل فرع وللمنشأة من الموظفين النشطين حسب الجنسية في ملفاتهم. مؤشر داخلي للعرض، وليس حساب «نطاقات» الرسمي.', (o) => hsOn(o)),
  b6('hrHours', 'تحذير ساعات العمل الأسبوعية (م98)', 'Weekly working hours warning (Art. 98)', 'في تقويم التعيين الأسبوعي للورديات: ساعات كل موظف من قوالب الورديات مقابل الحد النظامي 48 ساعة أسبوعيًا و36 في رمضان (بالتناسب إن وقع جزء من الأسبوع فيه)، مع تحذير لا يمنع عند التجاوز. نطاق رمضان يُدخله المالك.', (o) => hhOn(o)),
  b6('ticketsV', 'مخصص تذاكر السفر', 'Air ticket provision', 'مخصص شهري لتذاكر السفر وما شابهها من منافع العقد لكل موظف مستحق (قيمة التذكرة ÷ أشهر الاستحقاق من ملفه)، يُرحَّل بمستند شهري مجمّد القيم: مدين «مصروف تذاكر السفر» 5205 / دائن «مخصص تذاكر السفر» 2205 بفرع الموظف، وصرف التذكرة بسند على 2205 (28.6).', (o) => tkOn(o)),
]);

const T = (ar, en) => (isEn() ? en : ar);

function ApsItem({ it, ctx, R }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const see = it.viewFor ? !!it.viewFor(R, ctx.me) : true;
  const cur = typeof it.get === 'function' ? !!it.get(ctx.org) : null;
  const title = T(it.ar, it.en);
  // v56.72: مسؤول النظام كل البنود؛ المفوَّض مفاتيح التشغيل المسموحة على الخادم فقط
  const canItem = apsCanEditItem(ctx.me, ROLES, ctx.org, ctx.appId, it);
  // كل حفظ من البند: commitOrg نفسه (بوسم التدقيق) — ولا كتابة لغير مسؤول النظام
  const c = useMemo(() => ({ ...ctx,
    commitOrg: async (fn, log) => { if (!ctx.canEdit) { ctx.say(TX('لا تملك صلاحية التعديل'), 'no'); return false; } return ctx.commitOrg(fn, apsAudit(ctx.appId, it.key, log)); },
    commit: async (fn) => { if (!ctx.canEdit) { ctx.say(TX('لا تملك صلاحية التعديل'), 'no'); return false; } return ctx.commit(fn); } }), [ctx, it.key]);
  const flip = async () => { if (!canItem || busy) return; setBusy(true);
    try {
      if (ctx.canEdit) await it.flip(c, cur);
      else { await apsFlipApi(ctx.appId, it.key, !cur); ctx.say(cur ? 'أُوقف — ما اعتُمد يبقى كما هو' : 'فُعّل ✓'); }   // المفوَّض: الخادم يكتب، والتحديث يصل بالاستماع اللحظي
    } catch (e) { ctx.say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); }
    finally { setBusy(false); } };
  const adminOnly = ctx.isDel && !canItem;
  return (<div className="aps-it" data-aps-item={it.key}>
    <div className="aps-row">
      <div className="aps-tx"><b id={'aps-t-' + it.key}>{title}</b><small>{it.help}</small>
        <span className="aps-def">{TX('الافتراضي:')} {apsDefaultAr(it)}</span></div>
      {ctx.v2 && apsChanged(it, ctx.org) && <span className="aps-chg" data-aps-chg={it.key}>{TX('متغيّر عن الافتراضي')}</span>}
      {ctx.v2 && it.type === 'toggle' && <span className="aps-st" aria-hidden="true">{cur ? TX('مُفعّل') : TX('مُطفأ')}</span>}
      {it.type === 'toggle' ? <label className="aps-sw" title={title}><input type="checkbox" role="switch" aria-labelledby={'aps-t-' + it.key} checked={!!cur} disabled={!canItem || busy} onChange={flip} data-aps-toggle={it.key} /></label>
        : cur !== null ? <span className={'badge ' + (cur ? 'b-sky' : 'b-dim')} data-aps-state={it.key}>{cur ? 'مُفعّل' : 'مُطفأ'}</span> : null}
    </div>
    {adminOnly && <div className="aps-def" data-aps-adminonly={it.key}>هذا البند يعدّله مسؤول النظام</div>}
    {it.type === 'link' && <div className="aps-act"><button type="button" className="btn sm" onClick={() => { it.go(ctx); if (!it.stay) ctx.onClose(); }} data-aps-link={it.key}><ExternalLink size={13} />{it.btnAr || 'فتح الشاشة'}</button></div>}
    {it.type === 'card' && (see ? <>
      <div className="aps-act"><button type="button" className="btn sm gh" aria-expanded={open} onClick={() => setOpen(v => !v)} data-aps-open={it.key}>{open ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}</button></div>
      {open && <fieldset className="aps-fs" disabled={!ctx.canEdit} data-aps-card={it.key}>{it.render(c)}</fieldset>}
    </> : <div className="aps-def" data-aps-hidden={it.key}>التفاصيل لمسؤول النظام.</div>)}
  </div>);
}

/* v56.72 — «من يعدّل إعدادات هذا التطبيق»: لمسؤول النظام وحده. الاختيار من مستخدمي المنشأة أنفسهم (org.users — مصدر شاشة المستخدمين)،
   والحفظ بـ commitOrg (كتابة المدير العادية) بسجل تدقيق عنوانه بالأعداد وحدها. */
function ApsEditors({ appId, org, commitOrg, say }) {
  const [adding, setAdding] = useState(false); const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false);
  const eds = apsEditorsOf(org, appId);
  const users = (org && org.users) || [];
  const byEmail = (e) => users.find(u => u && apsEmail(u.email) === e);
  const cands = apsCandidates(org).filter(u => !eds.includes(apsEmail(u.email)));   // أدوار مركزية غير «عرض فقط» وبلا مسؤول النظام
  const save = async (next) => { if (busy) return false; setBusy(true);
    try { return await commitOrg(o => apsSetEditors(o, appId, next(apsEditorsOf(o, appId))), apsEditorsAudit(appId, eds, next(eds), org)); }
    catch (e) { say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); return false; } finally { setBusy(false); } };
  const add = async () => { const e = apsEmail(pick); if (!e) return say('اختر مستخدمًا', 'no');
    if (eds.length >= APS_MAX_EDITORS) return say('بلغت الحد الأعلى للمفوَّضين', 'no');
    if (await save(L => [...L.filter(x => x !== e), e])) { say('أُضيف المفوَّض ✓'); setPick(''); setAdding(false); } };
  const rem = async (e) => { if (await save(L => L.filter(x => x !== e))) say('أُزيل المفوَّض ✓'); };
  return (<section className="aps-sec" data-aps-editors={appId}>
    <h3>من يعدّل إعدادات هذا التطبيق</h3>
    <div className="aps-it">
      <small className="aps-def" style={{ marginTop: 0 }}>مسؤول النظام يعدّل كل البنود. المفوَّض يعدّل مفاتيح التشغيل المسموحة فقط ويُسجَّل باسمه في سجل التدقيق، والبطاقات والروابط تبقى لمسؤول النظام.</small>
      {!eds.length ? <div className="aps-def" data-aps-noeditors>لا مفوَّضين — التعديل لمسؤول النظام وحده.</div>
        : <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>{eds.map(e => { const u = byEmail(e); return (
          <div key={e} className="aps-row" style={{ alignItems: 'center' }} data-aps-editor={e}>
            <div className="aps-tx"><b>{(u && u.name) || e}</b>{u && u.name ? <small><bdi>{e}</bdi></small> : <small>غير موجود في قائمة المستخدمين</small>}</div>
            <button type="button" className="btn sm gh aps-btn" disabled={busy} aria-label={TX('إزالة المفوَّض') + ' ' + ((u && u.name) || e)} title={TX('إزالة المفوَّض')} onClick={() => rem(e)} data-aps-editor-rm={e}><Trash2 size={15} /></button>
          </div>); })}</div>}
      <div className="aps-act">
        {!adding ? <button type="button" className="btn sm" disabled={busy || !cands.length} onClick={() => setAdding(true)} data-aps-editor-add><UserPlus size={14} />إضافة مفوَّض</button>
          : <>
            <select className="sel" aria-label={TX('اختر المستخدم')} value={pick} onChange={ev => setPick(ev.target.value)} data-aps-editor-pick style={{ minHeight: 44, maxWidth: '100%' }}>
              <option value="">— اختر المستخدم —</option>
              {cands.map(u => <option key={u.id || u.email} value={apsEmail(u.email)}>{(u.name || apsEmail(u.email)) + ' · ' + apsEmail(u.email)}</option>)}
            </select>
            <button type="button" className="btn sm pri" disabled={busy || !pick} onClick={add} data-aps-editor-save>إضافة</button>
            <button type="button" className="btn sm gh" disabled={busy} onClick={() => { setAdding(false); setPick(''); }}>إلغاء</button>
          </>}
      </div>
      {!cands.length && !adding && <div className="aps-def">لا مستخدم نشط بدور مركزي يمكن تفويضه (أدوار الفروع والعرض فقط لا تُفوَّض) — أضف المستخدمين من «الفروع والمستخدمون».</div>}
    </div>
  </section>);
}

export function AppSettingsPanel({ appId: appId0, onClose, org, ops, me, commit, commitOrg, say, setTab, openAcctView, openInvView, openView, q0 }) {
  // v56.74: بند «مرجع» ينقل اللوحة نفسها إلى إعدادات تطبيق آخر (مثل ضوابط أوامر الصرف في «المالية والمحاسبة») بلا تكرار البند
  const [appId, openApp] = useState(appId0);
  const app = APS_APPS[appId] || { ar: appId, en: appId };
  const R = ROLES[me && me.role] || {};
  const canEdit = apsCanEdit(me, ROLES);
  const isDel = !canEdit && apsIsDelegate(me, org, appId);   // v56.72
  const groups = apsGroup(appSettingsOf(appId));
  const closeRef = useRef(null);
  useEffect(() => { const prev = document.activeElement; try { closeRef.current && closeRef.current.focus(); } catch { }
    const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); try { prev && prev.focus && prev.focus(); } catch { } }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const v2 = shOn(org);   // v56.362 النموذج «ب»
  const ctx = useMemo(() => ({ appId, org, ops, me, commit, commitOrg, say, setTab, openAcctView, openInvView, openView, openApp, canEdit, isDel, onClose, v2 }), [appId, org, ops, me, commit, commitOrg, say, setTab, openAcctView, openInvView, openView, canEdit, isDel, onClose, v2]);
  // تُصيَّر داخل جذر المنصة (.rms) لا داخل رأس التطبيق — فلا يحصرها عنصر أب فيه transform، وتبقى رموز الوضع (فاتح/داكن) سارية
  const plat = canEdit ? <section className="aps-sec" data-aps-platform><h3>{T('المنصة — كل التطبيقات', 'Platform — all apps')}</h3>
          <InfoTipsSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'infoTips', log)} />
          <KeepTabSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'keepTab', log)} />
          <MotionSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'motion', log)} />
          <BrandPreviewSwitch isAdm={canEdit} say={say} />
          <AcctPickSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'acctPick', log)} />
          <PartyPickSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'partyPick', log)} />   {/* v56.286 */}
          <CurSymSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'curSym', log)} />   {/* v56.342 رمز الريال ⃁ */}
          <ProdBrowseSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'prodBrowse', log)} />   {/* v56.371 استعراض المنتجات */}
          <ActLogSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'actLog', log)} />   {/* v56.316 */}
          <AttGeoSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'attGeo', log)} />
          <BdayConsentSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'bdayConsent', log)} />
          <LoyGuardSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'loyGuard', log)} />
          <LoyMemSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'loyMem', log)} />
          <UiV3Switch isAdm={canEdit} say={say} />
          {v2 && <SetHubSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'setHub', log)} />}
          {v2 && <ApsNavSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'apsNav', log)} />}
          {v2 && <ShAttnSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'shAttn', log)} />}
          {v2 && <SpNavSwitch org={org} commitOrg={commitOrg} say={say} isAdm={canEdit} audit={(log) => apsAudit(appId, 'sysNav', log)} />}</section> : null;   // v56.86 + v56.122 + v56.132 + v56.213
  if (v2 && navOn(org)) return <ApsPanelNav app={app} appId={appId} groups={groups} ctx={ctx} R={R} canEdit={canEdit} isDel={isDel} closeRef={closeRef} onClose={onClose} plat={plat} q0={q0} />;   // v56.370 النموذج «1»
  if (v2) return <ApsPanelV2 app={app} appId={appId} groups={groups} ctx={ctx} R={R} canEdit={canEdit} isDel={isDel} closeRef={closeRef} onClose={onClose} plat={plat} q0={q0} />;
  const host = (typeof document !== 'undefined' && (document.querySelector('.rms') || document.body)) || null;
  const ui = (<>
    <div className="aps-bg" onClick={onClose} />
    <div className="aps-dr" role="dialog" aria-modal="true" aria-labelledby="aps-title" data-aps-panel={appId}>
      <div className="aps-hd">
        <Settings size={17} color="var(--brass)" />
        <h2 id="aps-title">{T(app.ar, app.en)}</h2>
        {isDel ? <span className="badge b-sky" data-aps-del>مفوَّض بتعديل بعض البنود</span>
          : !canEdit && <span className="badge b-amber" data-aps-ro>لا تملك صلاحية التعديل</span>}
        <button ref={closeRef} type="button" className="btn sm gh aps-btn" aria-label={TX('إغلاق')} onClick={onClose} data-aps-close><X size={16} /></button>
      </div>
      <div className="aps-bd">
        <div className="aps-def" style={{ marginTop: 0, marginBottom: 12 }}>إعدادات التطبيق — الإعدادات نفسها في شاشاتها المعتادة، والتعديل لمسؤول النظام ويُسجَّل في سجل التدقيق.</div>
        {!groups.length ? <div className="aps-empty" data-aps-empty>لا إعدادات لهذا التطبيق بعد</div>
          : groups.map(g => <section key={g.id} className="aps-sec" data-aps-sec={g.id}><h3>{T(g.ar, g.en)}</h3>
            {g.items.map(it => <ApsItem key={appId + ':' + it.key} it={it} ctx={ctx} R={R} />)}</section>)}
        {plat}
        {canEdit && <ApsEditors key={appId} appId={appId} org={org} commitOrg={commitOrg} say={say} />}
      </div>
    </div>
  </>);
  return host ? createPortal(ui, host) : ui;
}

/* ===== v56.362 — النموذج «ب» (اختيار المالك): لوحة أوسع بتبويبات وبحث وتصفية — البنود نفسها بمكوّناتها ووسوم تدقيقها ===== */
export function SetHubSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = shOn(org); const [busy, setBusy] = useState(false);
  const AR = 'تصميم الإعدادات الجديد (بطاقات وتبويبات وبحث)';
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.setHub', title: AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => shSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'عاد شكل الإعدادات السابق' : 'فُعّل تصميم الإعدادات الجديد ✓');
    } catch (e) { if (say) say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-sethub-item><div className="aps-row">
    <div className="aps-tx"><b id="sethub-t">{TX(AR)}</b><small>{TX('صفحة إعدادات رئيسية ببطاقات، ولوحة أوسع لكل تطبيق بتبويبات وبحث وتصفية. إطفاؤه يعيد الشكل السابق، والإعدادات نفسها لا تتغير.')}</small>
      <span className="aps-def">{TX('الافتراضي:')} {TX('مُفعّل')}</span></div>
    <span className="aps-st" aria-hidden="true">{on ? TX('مُفعّل') : TX('مُطفأ')}</span>
    <label className="aps-sw" title={TX(AR)}><input type="checkbox" role="switch" aria-labelledby="sethub-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-sethub-toggle /></label>
  </div></div>);
}

function ApsPanelV2({ app, appId, groups, ctx, R, canEdit, isDel, closeRef, onClose, plat, q0 }) {
  const { org, commitOrg, say } = ctx;
  const tabs = useMemo(() => apsTabs(appId, groups), [appId, groups]);
  const allTabs = useMemo(() => [...tabs, ...(plat ? [{ id: 'platform', ar: 'المنصة', en: 'Platform', items: null }] : []), ...(canEdit ? [{ id: 'editors', ar: 'المفوَّضون', en: 'Delegates', items: null }] : [])], [tabs, plat, canEdit]);
  const [tab, setTabId] = useState(() => (allTabs[0] && allTabs[0].id) || '');
  const [q, setQ] = useState(q0 || ''); const [f, setF] = useState('all');
  useEffect(() => { if (!allTabs.some(t => t.id === tab)) setTabId((allTabs[0] && allTabs[0].id) || ''); }, [allTabs, tab]);
  const items = tabs.flatMap(t => t.items);
  const pass = (it) => apsPass(it, org, q, f);
  const filtering = !!q.trim() || f !== 'all';
  const cnt = { all: items.filter(it => apsPass(it, org, q, 'all')).length, on: items.filter(it => apsPass(it, org, q, 'on')).length, changed: items.filter(it => apsPass(it, org, q, 'changed')).length };
  const shown = filtering ? tabs.map(t => ({ ...t, items: t.items.filter(pass) })).filter(t => t.items.length) : allTabs.filter(t => t.id === tab);
  const host = (typeof document !== 'undefined' && (document.querySelector('.rms') || document.body)) || null;
  const ui = (<>
    <div className="aps-bg" onClick={onClose} />
    <div className="aps-dr aps-v2" role="dialog" aria-modal="true" aria-labelledby="aps-title" data-aps-panel={appId} data-aps-v2>
      <div className="aps-hd aps-hd2">
        <div className="aps-hr">
          <Settings size={18} color="var(--brass)" />
          <h2 id="aps-title">{T('إعدادات ' + app.ar, app.en + ' settings')}</h2>
          {isDel ? <span className="badge b-sky" data-aps-del>مفوَّض بتعديل بعض البنود</span>
            : !canEdit && <span className="badge b-amber" data-aps-ro>لا تملك صلاحية التعديل</span>}
          <button ref={closeRef} type="button" className="btn sm gh aps-btn" aria-label={TX('إغلاق')} onClick={onClose} data-aps-close><X size={16} /></button>
        </div>
        <div className="aps-tools">
          <label className="aps-q"><Search size={16} aria-hidden="true" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={TX('ابحث في إعدادات هذا التطبيق')} aria-label={TX('ابحث في إعدادات هذا التطبيق')} data-aps-q /></label>
          <div className="aps-chips" role="group" aria-label={TX('تصفية')}>
            {APS_FILTERS.map(x => <button key={x.id} type="button" className="aps-chip" aria-pressed={f === x.id} onClick={() => setF(x.id)} data-aps-f={x.id}>{T(x.ar, x.en)} <span className="aps-n">{cnt[x.id]}</span></button>)}
          </div>
        </div>
        {!filtering && allTabs.length > 1 && <div className="aps-tabs" role="tablist" aria-label={TX('أقسام الإعدادات')}>
          {allTabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="aps-tab" onClick={() => setTabId(t.id)} data-aps-tab={t.id}>{T(t.ar, t.en)}{t.items && <span className="aps-n">{t.items.length}</span>}</button>)}
        </div>}
      </div>
      <div className={'aps-bd' + (filtering ? '' : ' aps-tabbed')} role={filtering ? undefined : 'tabpanel'}>
        {!groups.length ? <div className="aps-empty" data-aps-empty>لا إعدادات لهذا التطبيق بعد</div>
          : filtering && !shown.length ? <div className="aps-empty" data-aps-none>{TX('لا إعدادات تطابق البحث أو التصفية')}<div style={{ marginTop: 10 }}><button type="button" className="btn sm" onClick={() => { setQ(''); setF('all'); }} data-aps-reset>{TX('عرض الكل')}</button></div></div>
          : shown.map(t => t.id === 'platform' ? <React.Fragment key="p">{plat}</React.Fragment>
            : t.id === 'editors' ? <ApsEditors key={'e' + appId} appId={appId} org={org} commitOrg={commitOrg} say={say} />
            : <section key={t.id} className="aps-sec" data-aps-sec={t.id}><h3>{T(t.ar, t.en)}</h3>
              {t.items.map(it => <ApsItem key={appId + ':' + it.key} it={it} ctx={ctx} R={R} />)}</section>)}
        <div className="aps-def aps-foot">{TX('كل تغيير يُحفظ فور تنفيذه ويُسجَّل في سجل التدقيق باسمك. التعديل لمسؤول النظام ومن يفوّضه.')}</div>
      </div>
    </div>
  </>);
  return host ? createPortal(ui, host) : ui;
}

/* ===== v56.370 — النموذج «1» (اختيار المالك 2026-12-19): قائمة أقسام جانبية + صفحة القسم؛ وعلى الجوال القائمة ثم القسم بزر رجوع =====
   البنود والبحث والتصفية والمنصة والمفوَّضون كما في «ب» تمامًا — تغيّر الترتيب البصري وحده. */
export function ApsNavSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = navOn(org); const [busy, setBusy] = useState(false);
  const AR = 'إعدادات التطبيق بقائمة أقسام جانبية';
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.apsNav', title: AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => navSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'عادت التبويبات الأفقية' : 'فُعّلت القائمة الجانبية ✓');
    } catch (e) { if (say) say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-apsnav-item><div className="aps-row">
    <div className="aps-tx"><b id="apsnav-t">{TX(AR)}</b><small>{TX('أقسام كل تطبيق في قائمة ثابتة بجانب الإعدادات، وعلى الجوال قائمة الأقسام ثم صفحة القسم. إطفاؤه يعيد التبويبات الأفقية، والإعدادات نفسها لا تتغير.')}</small>
      <span className="aps-def">{TX('الافتراضي:')} {TX('مُفعّل')}</span></div>
    <span className="aps-st" aria-hidden="true">{on ? TX('مُفعّل') : TX('مُطفأ')}</span>
    <label className="aps-sw" title={TX(AR)}><input type="checkbox" role="switch" aria-labelledby="apsnav-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-apsnav-toggle /></label>
  </div></div>);
}

function ApsPanelNav({ app, appId, groups, ctx, R, canEdit, isDel, closeRef, onClose, plat, q0 }) {
  const { org, commitOrg, say } = ctx;
  const tabs = useMemo(() => apsTabs(appId, groups), [appId, groups]);
  const main = tabs.filter(t => !APS_NAV_MOVE.has(t.id)); const moved = tabs.filter(t => APS_NAV_MOVE.has(t.id));
  const extra = useMemo(() => [...(plat ? [{ id: 'platform', ar: 'المنصة — كل التطبيقات', en: 'Platform — all apps', items: null }] : []), ...(canEdit ? [{ id: 'editors', ar: 'من يعدّل الإعدادات', en: 'Who can edit', items: null }] : [])], [plat, canEdit]);
  const allIds = [...tabs, ...extra].map(t => t.id);
  const [tab, setTabId] = useState(() => (tabs[0] || extra[0] || {}).id || '');
  const [mv, setMv] = useState('list');   // الجوال: list | sec
  const [q, setQ] = useState(q0 || ''); const [f, setF] = useState('all');
  useEffect(() => { if (!allIds.includes(tab)) setTabId(allIds[0] || ''); }, [allIds.join('|'), tab]);   // eslint-disable-line react-hooks/exhaustive-deps
  const items = tabs.flatMap(t => t.items);
  const pass = (it) => apsPass(it, org, q, f);
  const filtering = !!q.trim() || f !== 'all';
  const cnt = { all: items.filter(it => apsPass(it, org, q, 'all')).length, on: items.filter(it => apsPass(it, org, q, 'on')).length, changed: items.filter(it => apsPass(it, org, q, 'changed')).length };
  const shown = filtering ? tabs.map(t => ({ ...t, items: t.items.filter(pass) })).filter(t => t.items.length) : [...tabs, ...extra].filter(t => t.id === tab);
  const cur = [...tabs, ...extra].find(t => t.id === tab) || null;
  const sm = cur && cur.items ? apsSummary(cur.items, org) : null;
  const pick = (id) => { setTabId(id); setMv('sec'); };
  const navBtn = (t) => { const x = t.items ? apsSummary(t.items, org) : null; const on = !filtering && tab === t.id;
    return <button key={t.id} type="button" className="aps-nb" aria-current={on ? 'page' : undefined} onClick={() => pick(t.id)} data-aps-tab={t.id}>
      <span className="aps-nt">{T(t.ar, t.en)}</span>
      {x && x.changed > 0 && <span className="aps-nc" title={TX('متغيّر عن الافتراضي')}>{x.changed} {TX('متغيّر')}</span>}
      {x && <span className="aps-n">{x.total}</span>}
      <ChevronLeft size={16} className="aps-ng" aria-hidden="true" />
    </button>; };
  const host = (typeof document !== 'undefined' && (document.querySelector('.rms') || document.body)) || null;
  const ui = (<>
    <div className="aps-bg" onClick={onClose} />
    <div className="aps-dr aps-v2 aps-v3" role="dialog" aria-modal="true" aria-labelledby="aps-title" data-aps-panel={appId} data-aps-v2 data-aps-v3>
      <div className="aps-hd aps-hd2">
        <div className="aps-hr">
          <Settings size={18} color="var(--brass)" />
          <h2 id="aps-title">{T('إعدادات ' + app.ar, app.en + ' settings')}</h2>
          {isDel ? <span className="badge b-sky" data-aps-del>مفوَّض بتعديل بعض البنود</span>
            : !canEdit && <span className="badge b-amber" data-aps-ro>لا تملك صلاحية التعديل</span>}
          <button ref={closeRef} type="button" className="btn sm gh aps-btn" aria-label={TX('إغلاق')} onClick={onClose} data-aps-close><X size={16} /></button>
        </div>
      </div>
      <div className="aps-v3b" data-m={filtering ? 'q' : mv}>
        <nav className="aps-nav" aria-label={TX('أقسام الإعدادات')}>
          <label className="aps-q"><Search size={16} aria-hidden="true" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={TX('ابحث في إعدادات هذا التطبيق')} aria-label={TX('ابحث في إعدادات هذا التطبيق')} data-aps-q /></label>
          <div className="aps-chips" role="group" aria-label={TX('تصفية')}>
            {APS_FILTERS.map(x => <button key={x.id} type="button" className="aps-chip" aria-pressed={f === x.id} onClick={() => setF(x.id)} data-aps-f={x.id}>{T(x.ar, x.en)} <span className="aps-n">{cnt[x.id]}</span></button>)}
          </div>
          <div className="aps-nl">
            {main.length > 0 && <div className="aps-nh">{TX('الأقسام')}</div>}
            {main.map(navBtn)}
            {moved.length > 0 && <div className="aps-nh aps-nh-mv">{TX('مسجّلة هنا ومقترح نقلها')}</div>}
            {moved.map(navBtn)}
            {extra.length > 0 && <div className="aps-nh">{TX('المنصة والصلاحيات')}</div>}
            {extra.map(navBtn)}
          </div>
        </nav>
        <div className="aps-bd aps-main" role="region" aria-label={filtering ? TX('نتائج البحث') : (cur ? T(cur.ar, cur.en) : '')}>
          {!filtering && <button type="button" className="aps-back" onClick={() => setMv('list')} data-aps-back><ChevronRight size={18} aria-hidden="true" />{TX('الأقسام')}</button>}
          {!groups.length ? <div className="aps-empty" data-aps-empty>لا إعدادات لهذا التطبيق بعد</div>
            : filtering && !shown.length ? <div className="aps-empty" data-aps-none>{TX('لا إعدادات تطابق البحث أو التصفية')}<div style={{ marginTop: 10 }}><button type="button" className="btn sm" onClick={() => { setQ(''); setF('all'); }} data-aps-reset>{TX('عرض الكل')}</button></div></div>
            : <>
              {!filtering && cur && <div className="aps-sh" data-aps-sh={cur.id}><h3>{T(cur.ar, cur.en)}</h3>
                {sm && <div className="aps-pills"><span className="aps-pill">{sm.total} {TX('بند')}</span><span className="aps-pill">{sm.on} {TX('مُفعّل')}</span>{sm.changed > 0 && <span className="aps-pill aps-pill-c">{sm.changed} {TX('متغيّر عن الافتراضي')}</span>}</div>}
                {APS_NAV_MOVE.has(cur.id) && <div className="aps-mv" data-aps-mv>{TX('هذه البنود تخص الموظفين ومكانها الطبيعي إعدادات الموارد البشرية. تعمل هنا كما هي حتى يُقرَّر نقلها، ونقلها لا يغيّر قيمها.')}</div>}
              </div>}
              {shown.map(t => t.id === 'platform' ? <React.Fragment key="p">{plat}</React.Fragment>
                : t.id === 'editors' ? <ApsEditors key={'e' + appId} appId={appId} org={org} commitOrg={commitOrg} say={say} />
                : <section key={t.id} className="aps-sec" data-aps-sec={t.id}>{filtering && <h3>{T(t.ar, t.en)}</h3>}
                  {t.items.map(it => <ApsItem key={appId + ':' + it.key} it={it} ctx={ctx} R={R} />)}</section>)}
            </>}
          <div className="aps-def aps-foot">{TX('كل تغيير يُحفظ فور تنفيذه ويُسجَّل في سجل التدقيق باسمك. التعديل لمسؤول النظام ومن يفوّضه.')}</div>
        </div>
      </div>
    </div>
  </>);
  return host ? createPortal(ui, host) : ui;
}

/* v56.379 — مفتاح شريط «يحتاج انتباهك» أعلى صفحة الإعدادات (عرض فقط؛ الافتراضي مُفعّل مع تصميم الإعدادات الجديد) */
export function ShAttnSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = attnOn(org); const [busy, setBusy] = useState(false);
  const AR = 'شريط «يحتاج انتباهك» في صفحة الإعدادات';
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.shAttn', title: AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => attnSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُخفي الشريط' : 'فُعّل الشريط ✓');
    } catch (e) { if (say) say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-shattn-item><div className="aps-row">
    <div className="aps-tx"><b id="shattn-t">{TX(AR)}</b><small>{TX('ملخص فحوص «صيانة النظام» أعلى صفحة الإعدادات: ما فيه خلل أو تنبيه، وطريقة علاجه. عرض فقط، ولا يغيّر أي بيانات.')}</small>
      <span className="aps-def">{TX('الافتراضي:')} {TX('مُفعّل')}</span></div>
    <span className="aps-st" aria-hidden="true">{on ? TX('مُفعّل') : TX('مُطفأ')}</span>
    <label className="aps-sw" title={TX(AR)}><input type="checkbox" role="switch" aria-labelledby="shattn-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-shattn-toggle /></label>
  </div></div>);
}

/* v56.380 — مفتاح تبويب «بيانات المنشأة والنسخ الاحتياطي» بأقسام (عرض فقط؛ الافتراضي مُفعّل مع تصميم الإعدادات الجديد) */
export function SpNavSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = spNavOn(org); const [busy, setBusy] = useState(false);
  const AR = 'بيانات المنشأة والنسخ الاحتياطي بأقسام';
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.sysNav', title: AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => spNavSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'عادت الصفحة الواحدة' : 'فُعّلت الأقسام ✓');
    } catch (e) { if (say) say(String((e && e.message) || 'تعذّر الحفظ'), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-spnav-item><div className="aps-row">
    <div className="aps-tx"><b id="spnav-t">{TX(AR)}</b><small>{TX('تبويب بيانات المنشأة في أقسام بقائمة جانبية، ومنطقة الحذف في قسم منفصل آخرها. إطفاؤه يعيد الصفحة الواحدة، والبيانات نفسها لا تتغير.')}</small>
      <span className="aps-def">{TX('الافتراضي:')} {TX('مُفعّل')}</span></div>
    <span className="aps-st" aria-hidden="true">{on ? TX('مُفعّل') : TX('مُطفأ')}</span>
    <label className="aps-sw" title={TX(AR)}><input type="checkbox" role="switch" aria-labelledby="spnav-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-spnav-toggle /></label>
  </div></div>);
}
