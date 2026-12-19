/* v50.2 — حزمة الترجمة الإنجليزية الكاملة (المرحلة 06) — مولّد: كل ملف دفعة { 'نص عربي': 'English' } مع قواعد RX/RX_END اختيارية.
   القاعدة: نصوص الواجهة فقط؛ بيانات المستخدم (أسماء الفروع والأصناف) لا تُترجم، والمطبوعات الرسمية تبقى عربية. */
import * as P0 from './b00-rules.js';
import * as P1 from './b01-core.js';
import * as P2 from './b02-mkt.js';
import * as P3 from './b03-acct1.js';
import * as P4 from './b04-acct2.js';
import * as P5 from './b05-acct3.js';
import * as P6 from './b06-app1.js';
import * as P7 from './b07-app2.js';
import * as P8 from './b08-app3.js';
import * as P9 from './b09-app4.js';
import * as P10 from './b10-app5.js';
import * as P11 from './b11-sysm.js';
import * as P12 from './b12-inv.js';
import * as P13 from './b13-pay-sys.js';
import * as P14 from './b14-hr-partners.js';
import * as P15 from './b15-mix.js';
import * as P16 from './b16-mix2.js';
import * as P17 from './b17.js';
import * as P18 from './b18.js';
import * as P19 from './b19.js';
import * as P20 from './b20.js';
import * as P21 from './b21.js';
import * as P22 from './b22.js';
import * as P23 from './b23-tail.js';
import * as P24 from './b24-saas.js';
import * as P25 from './b25-editperms.js';
import * as P26 from './b26-auto.js';
import * as P27 from './b27-camp.js';
import * as P28 from './b28-recs.js';
import * as P29 from './b29-time.js';
import * as P30 from './b30-brr.js';
import * as P31 from './b31-ai-comms.js';
import * as P32 from './b32-loyaudit.js';
import * as P33 from './b33-possplit.js';
import * as P34 from './b34-useradmin.js';
import * as P35 from './b35-domains.js';
import * as P36 from './b36-xi.js';
import * as P37 from './b37-login.js';
import * as P38 from './b38-aiinv.js';
import * as P39 from './b39-posdec.js';
import * as P40 from './b40-aisvc.js';
import * as P41 from './b41-appsettings.js';
import * as P42 from './b42-apsdelegate.js';
import * as P43 from './b42-phase3.js';
import * as P44 from './b43-appsettings2.js';
import * as P45 from './b44-phase3read.js';
import * as P46 from './b45-invrecords.js';
import * as P47 from './b46-invread.js';
import * as P48 from './b47-trsrecords.js';
import * as P49 from './b47h-reads.js';   // v56.78.1
import * as P50 from './b48-finimmut.js';   // v56.79 قرار المالك O1
import * as P51 from './b48-homereorder.js';   // v56.80
import * as P52 from './b48e-eosb.js';   // v56.81 نهاية الخدمة
import * as P53 from './b49-hrrecords.js';   // v56.83 سجلات الموارد البشرية المحمية ورقابة حذف الحضور والنقاط
import * as P54 from './b50-poscaticons.js';   // v56.84 أيقونات تصنيفات نقطة البيع
import * as P55 from './b51-ibm-b0.js';   // v56.85 IBM B0: الجنسية في الرواتب وتأكيد استيراد الأصناف
import * as P56 from './b52-infotips.js';   // v56.86 شرح الأقسام خلف «i» 
import * as P57 from './b53-unpaidprev.js';   // v56.88 بطاقة الغياب بلا أجر: الشهر السابق حتى صرف رواتبه
import * as P58 from './b54-shell-batch1.js';   // v56.90 «واجهة العمل v2» الدفعة 1: المشتريات والمخزون
import * as P59 from './b55-inv-unlink.js';   // v56.91 حذف فاتورة مربوطة باستلام يفك الربط
import * as P60 from './b56-shell-batch2.js';   // v56.92 «واجهة العمل v2» الدفعة 2: الخزينة والمحاسبة
import * as P61 from './b57-grni-unify.js';   // v56.93 حدود مطابقة «مستلم لم يُفوتر» مع 2105
const parts = [P0, P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11, P12, P13, P14, P15, P16, P17, P18, P19, P20, P21, P22, P23, P24, P25, P26, P27, P28, P29, P30, P31, P32, P33, P34, P35, P36, P37, P38, P39, P40, P41, P42, P43, P44, P45, P46, P47, P48, P49, P50, P51, P52, P53, P54, P55, P56, P57, P58, P59, P60, P61];
import * as P62 from './b58-sup-balance.js';   // v56.95 بطاقة رصيد المورد
parts.push(P62);   // v56.95 بطاقة رصيد المورد
import * as P63 from './b59-je-memo.js';   // v56.98 البيان ومركز التكلفة لكل سطر (المرحلة 1)
parts.push(P63);   // v56.98 البيان ومركز التكلفة لكل سطر (المرحلة 1)
import * as P65 from './b61-audit-b1.js';   // إصلاحات فحص النواة المحاسبية (الدفعة الأولى)
parts.push(P65);
import * as P66 from './b62-delivery-codes.js';   // v56.121 أكواد ذمم تطبيقات التوصيل الثابتة
parts.push(P66);
import * as P67 from './b63-keep-tab.js';   // v56.122 البقاء في التطبيق بعد تحديث الصفحة
parts.push(P67);
import * as P68 from './b64-maint-layout.js';   // v56.124 ترتيب «صيانة النظام»
parts.push(P68);
import * as P69 from './b65-swipe.js';   // v56.125 السحب للتفعيل/الإلغاء
parts.push(P69);
import * as P70 from './b66-ui-motion.js';   // v56.132 حركات الواجهة (كان v56.125)
parts.push(P70);
import * as P71 from './b67-qr-task.js';   // الربط بين الأنظمة: شكوى ← مهمة، ومؤشرات الأداء من البيانات
parts.push(P71);
import * as P72 from './b68-payroll-loans.js';   // v56.185/v56.186 نظام التأمينات لكل موظف والقرض بأقساط
parts.push(P72);
import * as P73 from './b69-ui3.js';   // v56.213 واجهة مُتوازن الجديدة
parts.push(P73);
import * as P74 from './b70-app-comm-vat.js';   // v56.222 RC-07 ضريبة مدخلات عمولة التطبيقات
parts.push(P74);
import * as P75 from './b71-acct-pick.js';   // v56.225 (حُجز v56.223) البحث في الحسابات برقمها أو اسمها
parts.push(P75);
import * as P76 from './b72-je-line-partner.js';   // v56.227 الشريك على سطر القيد اليدوي
parts.push(P76);
import * as P77 from './b73-gosi-legal.js';   // v56.228 حدا الأجر الخاضع للتأمينات
parts.push(P77);
import * as P78 from './b74-ui3-fixes.js';   // v56.229 إصلاحات مراجعة تصاميم مُتوازن
parts.push(P78);
import * as P80 from './b76-att-geo.js';   // v56.230 إشعار وموافقة الموقع في الحضور
parts.push(P80);
import * as P79 from './b75-loy-guard.js';   // v56.231 حماية مرحلية لنقاط الولاء
parts.push(P79);
import * as P81 from './b77-sup-draft.js';   // v56.232 مسودة فاتورة المورد ثم الترحيل
parts.push(P81);
import * as P82 from './b78-loy-mem.js';   // v56.235 حماية جوالات الولاء م2
parts.push(P82);
import * as P83 from './b79-sup-gaps.js';   // v56.237 ثغرات مسار فواتير الموردين
parts.push(P83);
import * as P85 from './b81-hr-pii.js';   // v56.236 صلاحيات بيانات الموظفين الحساسة H1
parts.push(P85);
import * as P84 from './b80-hr-pii-h2.js';   // v56.239 حجب بيانات الموظفين H2a
parts.push(P84);
import * as P86 from './b82-hr-pii-h2b.js';   // v56.241 حجب بيانات الموظفين H2b
parts.push(P86);
import * as P87 from './b83-close-guard.js';   // v56.248 حارس الإقفال (AC-3/AC-4)
parts.push(P87);
import * as P88 from './b84-cogs-cls.js';   // v56.249 موضع بنود المصروفات في قائمة الدخل (AC-1)
parts.push(P88);
import * as P89 from './b85-payroll-review.js';   // v56.250 مراجعة الرواتب قبل ترحيلها وتطابق الصرف مع الاستحقاق (HR-02/HR-03)
parts.push(P89);
import * as P90 from './b86-cogs-lock.js';   // v56.251 بند مصروف غير مؤكد الموضع يمنع قفل الفترات (AC-1 «يمنع»)
parts.push(P90);
import * as P91 from './b87-pos-return-recheck.js';   // v56.253 إعادة فحص مرتجع نقطة البيع داخل الحفظ (OP-2)
parts.push(P91);
import * as P92 from './b88-pos-return-exact.js';   // v56.254 آخر مرتجع يطابق الفاتورة بالضبط
parts.push(P92);
import * as P93 from './b89-pin-kdf.js';   // v56.255 رقم PIN بملح لكل رقم وقفل المحاولات (HR-07)
parts.push(P93);
import * as P94 from './b90-hr-sign.js';   // v56.258 التوقيع عبر الخادم H3b
parts.push(P94);
import * as P96 from './b92-wh-transfer.js';   // v56.265 دورة التحويل: الطلب المتبقي والتحويلات المتأخرة
parts.push(P96);
import * as P99 from './b95-data-hub.js';   // v56.312 تطبيق «لوحة البيانات»
parts.push(P99);
import * as P95 from './b91-pin-doc.js';   // v56.274 أرقام PIN في مستند خاص لكل فرع لا يكتبه الكاشير (HR-07)
parts.push(P95);
import * as P97 from './b93-wh-levels.js';   // v56.271 حدود كل فرع وتجديد المخزون
parts.push(P97);
import * as P98 from './b94-si-items.js';   // v56.269 ربط بنود المبيعات بالأصناف
parts.push(P98);
import * as P100 from './b96-i18n-cov.js';   // v56.299 رفع تغطية الترجمة الإنجليزية (الواجهة الناقصة في App وصيانة النظام والمحاسبة وبقية الشاشات)
parts.push(P100);
import * as P102 from './b98-party-pick.js';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء والشركاء
parts.push(P102);
import * as P104 from './b100-rfq-sup-search.js';   // منتقي موردي طلب عروض الأسعار بالبحث (b100/P104؛ b99/P103 لفرع inv-bin-picker)
parts.push(P104);
import * as P103 from './b91-pos-barcode.js';   // v56.293 المعارض م1: الباركود في شاشة البيع
parts.push(P103);
import * as P101 from './b97-closing-report.js';   // v56.277 الإغلاق اليومي: الفترة والإحصائية والتصدير
parts.push(P101);
import * as P106 from './b99-inv-bin.js';   // v56.313 موقع التخزين بقائمة منسدلة
parts.push(P106);
import * as P120 from './b94-neg-transfer.js';   // v56.309 صرف التحويل بالسالب قبل فاتورة المورد
parts.push(P120);
import * as P105 from './b101-hr-pii-h4.js';   // v56.303 حجب بيانات الموظفين H4: بطاقة التشغيل
parts.push(P105);
import * as P107 from './b93-pos-units.js';   // v56.275 المعارض م2: وحدات القياس ورفع الصور من نقطة البيع
parts.push(P107);
import * as P108 from './b97-pos-terminals.js';   // v56.279 المعارض م3: أجهزة الشبكة لكل فرع من أكثر من مزوّد
parts.push(P108);
import * as P109 from './b102-act-log.js';   // v56.316 سجل النشاط لمستندات المبيعات والعملاء
parts.push(P109);
import * as P110 from './b103-bank-links.js';   // v56.317 (كان v56.290 ثم v56.302 ثم v56.316) روابط الحسابات البنكية في إعدادات المنشأة (بدل قائمة ثابتة في الكود)
parts.push(P110);
import * as P142 from './b132-home-hero.js';   // v56.332 رأس الرئيسية: لوحة البيانات مع التحية والتاريخ الهجري، وبحث «/» في الصفحة
parts.push(P142);
import * as P121 from './b104-so-flow.js';   // v56.300 أوامر البيع والتسليم (b104/P121)
parts.push(P121);
import * as P122 from './b105-so-adv.js';   // v56.326 الدفعات المقدمة على أوامر البيع (b105/P122)
parts.push(P122);
import * as P155 from './b145-doc-codes.js';   // v56.338 الرموز الموحّدة MISC / BILL / INV (b145/P155)
parts.push(P155);
import * as P193 from './b193-inv-scan.js';   // v56.345 قراءة الفاتورة من الماسح والكاميرا وPDF + رمز QR الضريبي (b193/P193)
parts.push(P193);
import * as P130 from './b105-att-watch.js';   // v56.337 مؤشرات الحضور قبل اعتماد الرواتب (R1 المرحلة 1) (b105/P130)
parts.push(P130);
import * as P131 from './b106-att-srv.js';   // v56.341 الحضور المتحقق منه في الخادم (R1 المرحلة 2) (b106/P131)
parts.push(P131);
import * as P141 from './b131-po-merge.js';   // v56.328 دمج عدة أوامر شراء لنفس المورد في فاتورة واحدة + تنبيه الفاتورة بلا أمر شراء مستلم
parts.push(P141);
import * as P194 from './b194-mcp-je-ctl.js';   // v56.350 ضوابط قيد Claude المقترح (AC-7)
parts.push(P194);
import * as P210 from './b210-switch-err.js';   // v56.356 رسالة عند تعذّر حفظ مفاتيح المنصة
parts.push(P210);
import * as P171 from './b171-cur-sym.js';   // v56.342 رمز الريال ⃁ ورموز العملات بجانب المبالغ
parts.push(P171);
import * as P160 from './b146-zatca-monitor.js';   // v56.343 متابعة الفواتير المرسلة إلى «فاتورة» (b146/P160)
parts.push(P160);
import * as accountingDelivery from './b354-accounting-delivery.js';
parts.push(accountingDelivery);
import * as operationsReview from './b360-operations.js';
parts.push(operationsReview);
import * as P362 from './b362-settings-hub.js';   // v56.362 شاشات الإعدادات بالنموذج «ب»
parts.push(P362);
import * as P370 from './b370-settings-nav.js';   // v56.370 إعدادات التطبيق بالنموذج «1»
parts.push(P370);
import * as bizAct from './b363-biz-act.js';   // v56.363 نشاط لكل فرع (b363)
parts.push(bizAct);
import * as entGroup from './b364-ent-group.js';   // v56.364 مجموعة المنشآت (b364)
parts.push(entGroup);
import * as entTpl from './b365-ent-template.js';   // v56.365 قالب منشأة جديدة (b365)
parts.push(entTpl);
import * as entReady from './b366-ent-ready.js';   // v56.366 جاهزية المنشأة (b366)
parts.push(entReady);
import * as prodBrowse from './b371-prod-browse.js';   // v56.371 استعراض المنتجات (b371)
parts.push(prodBrowse);
import * as finTruth from './b372-fin-truth.js';   // v56.372 السجل المحمي مصدر الحقيقة (b372)
parts.push(finTruth);
import * as ctlPkg from './b369-ctl-pkg.js';   // v56.369 حزمة الضوابط الموصى بها (b369)
parts.push(ctlPkg);
import * as councilW1 from './b368-council-w1.js';   // v56.368 قرارات المجلس م1 (b368)
parts.push(councilW1);
import * as P379 from './b379-settings-attn.js';   // v56.379 شريط «يحتاج انتباهك» في الإعدادات (b379)
parts.push(P379);
import * as P380 from './b380-sys-nav.js';   // v56.380 بيانات المنشأة بأقسام (b380)
parts.push(P380);
const D = {};
parts.forEach(p => Object.assign(D, p.default || {}));
export default D;
export const RX = parts.flatMap(p => p.RX || []);
export const RX_END = parts.flatMap(p => p.RX_END || []);
