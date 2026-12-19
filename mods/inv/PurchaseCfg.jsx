/* v56.74 — إعدادات المشتريات والمخزون (org.purchaseCfg): نُقل نموذجها من Suppliers.jsx كما هو ليُستعمل في شاشة المشتريات
   وفي «إعدادات التطبيق ← المشتريات» — المفتاح نفسه والحقول نفسها والتأكيد نفسه. التغيير الوحيد: وسم التدقيق purchase_settings
   بدل tax_settings المضلّل (لا يقرؤه شيء آخر). */
import React, { useState } from 'react';
import { Check, ClipboardCheck } from 'lucide-react';
import { Field, Modal, Num, aiInvOn, money, today, whOf } from '../../App.jsx';
import { manInCfg, manInFromDefault, MANIN_ACCS, MANIN_DEFAULT_ACC, periodLocked } from '../../App.jsx';   // v56.368 (INV-01) حساب سند التوريد اليدوي بدل 3101 — مطفأ افتراضيًا
import { qrReadOn } from '../../App.jsx';   // v56.345 قراءة رمز QR الضريبي على الجهاز (معطّلة افتراضيًا)
import { supBalOn } from '../../App.jsx';   // v56.95 بطاقة رصيد المورد (معطّلة افتراضيًا)
import { landedOn, landedBy, LANDED_BY } from '../../App.jsx';
import { costAdjOn } from '../../App.jsx';   // v56.134 مستند تعديل التكلفة (org.costAdjCfg، معطّل افتراضيًا)   // v56.131 التكاليف الإضافية (org.landedCfg، معطّلة افتراضيًا)

/** قيم النموذج الابتدائية من المنشأة — الافتراضيات نفسها التي كانت في شاشة المشتريات */
export function purchaseCfgForm(org) {
  const pc = (org && org.purchaseCfg) || {};
  const alertPct = pc.priceAlertPct != null ? Number(pc.priceAlertPct) || 0 : 5;
  const varTol = pc.invVarPct != null && pc.invVarPct !== '' ? Math.max(0, Number(pc.invVarPct) || 0) : 2;
  return { approvalLimit: String(Number(pc.approvalLimit) || ''), priceAlertPct: String(alertPct), saleDeduct: !!pc.saleDeductFrom, saleDeductFrom: pc.saleDeductFrom || '',
    perpetual: !!pc.perpetualFrom, perpetualFrom: pc.perpetualFrom || today().slice(0, 7), inspect: !!pc.inspect, invVarPct: String(varTol), fx: !!pc.fx, aiRead: aiInvOn(org), supBal: supBalOn(org), landed: landedOn(org), landedBy: landedBy(org), costAdj: costAdjOn(org), mergeInv: pc.mergeInv === true, noPoWarn: pc.noPoWarn === true, qrRead: qrReadOn(org),
    manIn: manInCfg(org).on, manInAcc: manInCfg(org).acc || MANIN_DEFAULT_ACC, manInFrom: manInCfg(org).from || manInFromDefault(today()) };
}

/** النموذج: نافذة في شاشة المشتريات (inline=false)، أو داخل بطاقة «إعدادات التطبيق» (inline) بزر حفظ تحته */
export function PurchaseCfgEditor({ org, commitOrg, say, onClose, inline }) {
  const [F, setF] = useState(() => purchaseCfgForm(org));
  const saveCfg = async () => {
    const f = F;
    const next = { approvalLimit: Math.max(0, Number(f.approvalLimit) || 0), priceAlertPct: Math.max(0, Number(f.priceAlertPct) || 0), perpetualFrom: f.perpetual ? (f.perpetualFrom || today().slice(0, 7)) : '', inspect: !!f.inspect, invVarPct: Math.max(0, Number(f.invVarPct) || 0), fx: !!f.fx, aiRead: !!f.aiRead,   // v56.55 (F)
      saleDeductFrom: f.perpetual && f.saleDeduct ? (f.saleDeductFrom || today()) : '',   // v46.3
      // v56.95: لا يُكتب المفتاح إلا إن فُعّل أو كان مكتوبًا من قبل — حفظ الإعدادات بلا لمسه يبقى كما كان حرفيًا
      ...(f.supBal || supBalOn(org) || ((org && org.purchaseCfg) || {}).supBal != null ? { supBal: !!f.supBal } : {}),
      // v56.328: الدمج والتنبيه — لا يُكتب المفتاح إلا إن فُعّل أو كان مكتوبًا من قبل
      ...(f.mergeInv || ((org && org.purchaseCfg) || {}).mergeInv != null ? { mergeInv: !!f.mergeInv } : {}),
      // v56.345: قراءة رمز QR — لا يُكتب المفتاح إلا إن فُعّل أو كان مكتوبًا من قبل
      ...(f.qrRead || ((org && org.purchaseCfg) || {}).qrRead != null ? { qrRead: !!f.qrRead } : {}),
      ...(f.noPoWarn || ((org && org.purchaseCfg) || {}).noPoWarn != null ? { noPoWarn: !!f.noPoWarn } : {}),
      // v56.368 (INV-01): لا يُكتب المفتاح إلا إن فُعّل أو كان مكتوبًا من قبل
      ...(f.manIn || ((org && org.purchaseCfg) || {}).manIn != null ? { manIn: f.manIn && f.perpetual ? { acc: MANIN_ACCS[f.manInAcc] ? f.manInAcc : MANIN_DEFAULT_ACC, from: f.manInFrom } : null } : {}) };
    { const was = manInCfg(org);   // إطفاء الإعداد أو تغييره يعيد احتساب قيود من تاريخه القديم ⇒ لا يُقبل إن كان داخل فترة مقفلة
      if (was.on && next.manIn !== undefined && (!next.manIn || next.manIn.from !== was.from || next.manIn.acc !== was.acc) && periodLocked(org, next.manIn && next.manIn.from < was.from ? next.manIn.from : was.from)) return say('تاريخ السريان الحالي داخل فترة مقفلة — لا يُطفأ ولا يُغيَّر', 'no'); }
    if (next.manIn) { const was = manInCfg(org);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(next.manIn.from || '')) return say('اختر تاريخ سريان حساب التوريد اليدوي', 'no');
      if (periodLocked(org, next.manIn.from)) return say('تاريخ السريان داخل فترة مقفلة — اختر تاريخًا بعد آخر شهر مقفل', 'no');
      if ((!was.on || was.from !== next.manIn.from || was.acc !== next.manIn.acc) && !window.confirm('من ' + next.manIn.from + ' يُقيَّد سند التوريد اليدوي دائنًا على «' + MANIN_ACCS[next.manIn.acc] + '» (' + next.manIn.acc + ') بدل رأس المال 3101.\nالرصيد الافتتاحي يبقى على 3101، وما قبل هذا التاريخ لا يتغير.\n\nمتابعة؟')) return;
    }
    if (next.saleDeductFrom) { const noWh = (org.branches || []).filter(b => b.isActive !== false && !whOf(org).some(w => w.kind === 'branch' && w.branchId === b.id && w.active !== false));
      if (noWh.length && !window.confirm('خصم المبيعات يتم من مستودع الفرع. هذه الفروع بلا مستودع فلن تُخصم مبيعاتها: ' + noWh.map(b => b.name).join('، ') + '\n\nمتابعة؟')) return; }
    // v56.131: لا يُكتب org.landedCfg إلا إن فُعّل أو كان مكتوبًا من قبل — حفظ الإعدادات بلا لمسه يبقى كما كان حرفيًا
    const lndW = !!f.landed || landedOn(org) || (org && org.landedCfg) != null;
    const lndNext = { on: !!f.landed && !!next.perpetualFrom, by: LANDED_BY[f.landedBy] ? f.landedBy : 'value' };
    const lndChg = lndW && (lndNext.on !== landedOn(org) || lndNext.by !== landedBy(org));
    // v56.134: لا يُكتب org.costAdjCfg إلا إن فُعّل أو كان مكتوبًا من قبل
    const caW = !!f.costAdj || costAdjOn(org) || (org && org.costAdjCfg) != null, caNext = !!f.costAdj && !!next.perpetualFrom, caChg = caW && caNext !== costAdjOn(org);
    const ok = await commitOrg(d => ({ ...d, purchaseCfg: { ...(d.purchaseCfg || {}), ...next }, ...(lndW ? { landedCfg: { ...(d.landedCfg || {}), ...lndNext } } : {}), ...(caW ? { costAdjCfg: { ...(d.costAdjCfg || {}), on: caNext } } : {}) }), { actionType: 'update', targetType: 'purchase_settings', targetId: 'purchaseCfg', need: 'edit', title: 'إعدادات المشتريات والمخزون',
      details: 'حد الاعتماد ' + money(next.approvalLimit) + ' · تنبيه السعر ' + next.priceAlertPct + '% · الجرد المستمر ' + (next.perpetualFrom || 'موقوف') + ' · مسار الفحص ' + (next.inspect ? 'مفعّل (تسامح ' + next.invVarPct + '%)' : 'موقوف') + ' · خصم المبيعات من المخزون ' + (next.saleDeductFrom ? 'من ' + next.saleDeductFrom : 'موقوف') + ' · قراءة الفواتير بالذكاء الاصطناعي ' + (next.aiRead ? 'مفعّلة (مقترح فقط)' : 'موقوفة') + (next.qrRead != null ? ' · قراءة رمز QR الضريبي ' + (next.qrRead ? 'مفعّلة' : 'موقوفة') : '')
        + (next.supBal !== undefined && next.supBal !== supBalOn(org) ? ' · بطاقة رصيد المورد: ' + (next.supBal ? 'مُطفأة ← مُفعّلة' : 'مُفعّلة ← مُطفأة') : '')
        + (next.mergeInv !== undefined && next.mergeInv !== (((org && org.purchaseCfg) || {}).mergeInv === true) ? ' · دمج أوامر الشراء في فاتورة واحدة: ' + (next.mergeInv ? 'مُطفأ ← مُفعّل' : 'مُفعّل ← مُطفأ') : '')
        + (next.noPoWarn !== undefined && next.noPoWarn !== (((org && org.purchaseCfg) || {}).noPoWarn === true) ? ' · تنبيه الفاتورة بلا أمر شراء مستلم: ' + (next.noPoWarn ? 'مُطفأ ← مُفعّل' : 'مُفعّل ← مُطفأ') : '')
        + (next.manIn !== undefined && JSON.stringify(next.manIn) !== JSON.stringify(manInCfg(org).on ? { acc: manInCfg(org).acc, from: manInCfg(org).from } : null) ? ' · حساب التوريد اليدوي: ' + (next.manIn ? next.manIn.acc + ' من ' + next.manIn.from : '3101 (السلوك السابق)') : '')
        + (caChg ? ' · مستند تعديل التكلفة: ' + (costAdjOn(org) ? 'مُفعّل' : 'مُطفأ') + ' ← ' + (caNext ? 'مُفعّل' : 'مُطفأ') : '')
        + (lndChg ? ' · التكاليف الإضافية: ' + (landedOn(org) ? 'مُفعّلة' : 'مُطفأة') + ' ← ' + (lndNext.on ? 'مُفعّلة (' + LANDED_BY[lndNext.by] + ')' : 'مُطفأة') : '') });
    if (ok) { say('حُفظت الإعدادات ✓'); onClose && onClose(); }
    return ok;
  };
  const fields = (<>
      <div className="grid g2">
        <Num label="حد اعتماد أمر الشراء (ر.س)" value={F.approvalLimit} onChange={v => setF(f => ({ ...f, approvalLimit: v }))} hint="الأوامر الأعلى منه تحتاج اعتماد المدير/المعتمِد — 0 = بلا اعتماد" />
        <Num label="تنبيه ارتفاع السعر (%)" value={F.priceAlertPct} onChange={v => setF(f => ({ ...f, priceAlertPct: v }))} hint="يُنبَّه إذا زاد سعر البند عن متوسط آخر 3 مشتريات للصنف بأكثر من هذه النسبة، ويحتاج الأمر اعتمادًا — 0 = موقوف" />
      </div>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0' }}>
        <input type="checkbox" checked={!!F.perpetual} onChange={e => setF(f => ({ ...f, perpetual: e.target.checked }))} />تفعيل الجرد المستمر (قيود مخزون آلية مع كل حركة)
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0' }} data-inspect>
        <input type="checkbox" checked={!!F.inspect} onChange={e => setF(f => ({ ...f, inspect: e.target.checked }))} />مسار الفحص: استلام ← فحص بشخص غير المستلم ← مخزون ← تحويل لفاتورة
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0' }} data-fxcfg>
        <input type="checkbox" checked={!!F.fx} onChange={e => setF(f => ({ ...f, fx: e.target.checked }))} />تعدد العملات لفواتير الموردين (عملة وسعر صرف لكل فاتورة وسداد — فرق الصرف ربح/خسارة محقّقة)
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-qrcfg>
        <input type="checkbox" aria-label="قراءة رمز QR الضريبي في فاتورة المورد" checked={!!F.qrRead} onChange={e => setF(f => ({ ...f, qrRead: e.target.checked }))} />
        <span>قراءة رمز QR الضريبي في فاتورة المورد (مجانًا، على جهازك)
          <span className="hint" style={{ display: 'block' }}>عند إرفاق صورة الفاتورة أو ملف PDF من الماسح أو تصويرها بالكاميرا يُقرأ رمز QR الضريبي على الجهاز نفسه، ولا يُرسل شيء خارجه. يقترح المورد (بالرقم الضريبي) والتاريخ والإجمالي والضريبة، وتراجعها قبل الحفظ. رقم الفاتورة والبنود ليست في الرمز.</span></span>
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-aicfg>
        <input type="checkbox" aria-label="قراءة فواتير الموردين بالذكاء الاصطناعي" checked={!!F.aiRead} onChange={e => setF(f => ({ ...f, aiRead: e.target.checked }))} />
        <span>قراءة فاتورة المورد بالذكاء الاصطناعي (صورة أو PDF حتى 3 صفحات — مقترح فقط)
          <span className="hint" style={{ display: 'block' }}>عند التفعيل تُرسَل صورة الفاتورة إلى مزوّد الذكاء الاصطناعي (خارج المملكة) لقراءتها فقط؛ المنصة لا تحفظ الصورة ولا نتيجة القراءة، وقد يحتفظ المزوّد بالمدخلات مؤقتًا وفق سياسته. النتائج مقترحات تراجعها قبل الحفظ.</span></span>
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-supbalcfg>
        <input type="checkbox" aria-label="بطاقة رصيد المورد عند عرض فواتيره" checked={!!F.supBal} onChange={e => setF(f => ({ ...f, supBal: e.target.checked }))} />
        <span>بطاقة رصيد المورد عند عرض فواتيره (رصيده في الدفاتر وتفصيل فواتيره المفتوحة وأزرار السداد)
          <span className="hint" style={{ display: 'block' }}>تظهر عند اختيار مورد واحد في بحث فواتير الموردين. عرض فقط من الكشف والفواتير القائمة — لا قيد ولا بيانات جديدة.</span></span>
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-mergeinvcfg>
        <input type="checkbox" aria-label="دمج أوامر شراء المورد في فاتورة واحدة" checked={!!F.mergeInv} onChange={e => setF(f => ({ ...f, mergeInv: e.target.checked }))} />
        <span>دمج عدة أوامر شراء للمورد نفسه في فاتورة واحدة
          <span className="hint" style={{ display: 'block' }}>عند «تحويل لفاتورة» تظهر أوامر المورد الأخرى التي فيها استلام غير مفوتر في الفرع نفسه، فتختار ما تشمله فاتورته. تُفوتر الكميات المستلمة فقط.</span></span>
      </label>
      <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-nopowarncfg>
        <input type="checkbox" aria-label="تنبيه الفاتورة اليدوية بلا أمر شراء مستلم" checked={!!F.noPoWarn} onChange={e => setF(f => ({ ...f, noPoWarn: e.target.checked }))} />
        <span>تنبيه عند تسجيل فاتورة مورد يدويًا بلا أمر شراء مستلم
          <span className="hint" style={{ display: 'block' }}>ينبّه إن لم يوجد أمر شراء مستلم للمورد، أو إن وُجدت له استلامات غير مفوترة يجب تحويلها بدل فاتورة جديدة. تنبيه لا منع.</span></span>
      </label>
      {F.inspect && <Num label="تسامح فرق سعر الفاتورة عن أمر الشراء (% من الإجمالي)" value={F.invVarPct} onChange={v => setF(f => ({ ...f, invVarPct: v }))} hint="فاتورة المورد ضمن هذه النسبة تُقيَّد مباشرة، وفوقها تنتظر اعتماد شخص آخر. الفرق يُقيَّد في «فروق أسعار الشراء»" />}
      {F.perpetual && <Field label="بداية الجرد المستمر (شهر)"><input type="month" className="inp" value={F.perpetualFrom} onChange={e => setF(f => ({ ...f, perpetualFrom: e.target.value }))} /></Field>}
      {F.perpetual && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer' }} data-salededuct>
        <input type="checkbox" checked={!!F.saleDeduct} onChange={e => setF(f => ({ ...f, saleDeduct: e.target.checked, saleDeductFrom: f.saleDeductFrom || today() }))} />خصم المبيعات من المخزون تلقائيًا — مع كل فاتورة بيع حسب وصفات المنتجات
      </label>}
      {F.perpetual && F.saleDeduct && <Field label="يبدأ الخصم من تاريخ"><input type="date" className="inp" aria-label="بداية خصم المبيعات" value={F.saleDeductFrom || ''} onChange={e => setF(f => ({ ...f, saleDeductFrom: e.target.value }))} /></Field>}
      {F.perpetual && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-manincfg>
        <input type="checkbox" aria-label="حساب سند التوريد اليدوي" checked={!!F.manIn} onChange={e => setF(f => ({ ...f, manIn: e.target.checked }))} />
        <span>سند التوريد اليدوي لا يرفع رأس المال
          <span className="hint" style={{ display: 'block' }}>اليوم يُقيَّد التوريد اليدوي (بضاعة تدخل بلا مورد) دائنًا على رأس المال 3101. عند التفعيل يُقيَّد على الحساب المختار من تاريخ السريان. الرصيد الافتتاحي يبقى على 3101، والسندات السابقة لا تتغير.</span></span>
      </label>}
      {F.perpetual && F.manIn && <div className="grid g2" data-manin-fields>
        <Field label="الحساب الدائن"><select className="inp" aria-label="الحساب الدائن للتوريد اليدوي" value={F.manInAcc} onChange={e => setF(f => ({ ...f, manInAcc: e.target.value }))}>{Object.entries(MANIN_ACCS).map(([k, t]) => <option key={k} value={k}>{k} — {t}</option>)}</select></Field>
        <Field label="من تاريخ"><input type="date" className="inp" aria-label="تاريخ سريان حساب التوريد اليدوي" value={F.manInFrom} onChange={e => setF(f => ({ ...f, manInFrom: e.target.value }))} /></Field>
      </div>}
      {F.perpetual && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-landedcfg>
        <input type="checkbox" aria-label="التكاليف الإضافية للمشتريات" checked={!!F.landed} onChange={e => setF(f => ({ ...f, landed: e.target.checked }))} />
        <span>التكاليف الإضافية للمشتريات (شحن، جمارك، تخليص) — تحميل فاتورة الخدمات على تكلفة بضاعة مستلمة
          <span className="hint" style={{ display: 'block' }}>بتاريخ فاتورة الشحن: نصيب الكمية الباقية يرفع تكلفة الصنف في المستودع، ونصيب ما استُهلك قبلها إلى تكلفة الاستهلاك (5501). يظهر زر «تكاليف إضافية» على فاتورة الخدمات.</span></span>
      </label>}
      {F.perpetual && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '8px 0', alignItems: 'flex-start' }} data-costadjcfg>
        <input type="checkbox" aria-label="مستند تعديل التكلفة" checked={!!F.costAdj} onChange={e => setF(f => ({ ...f, costAdj: e.target.checked }))} />
        <span>مستند تعديل التكلفة — تغيير تكلفة وحدة صنف للرصيد الموجود دون تغيير كميته
          <span className="hint" style={{ display: 'block' }}>بسبب مكتوب، ويعتمده شخص غير المنشئ. الفرق على «فروق إعادة تقييم المخزون» (5506)، وما صُرف قبل تاريخ المستند لا يتغير. يظهر في «المخزون».</span></span>
      </label>}
      {F.perpetual && F.landed && <Field label="طريقة التوزيع الافتراضية"><select className="inp" aria-label="طريقة توزيع التكاليف الإضافية" data-landedby value={F.landedBy} onChange={e => setF(f => ({ ...f, landedBy: e.target.value }))}>
        {Object.entries(LANDED_BY).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>}
      {F.perpetual && F.saleDeduct && <div className="note" style={{ fontSize: 11 }}>تُخصم المواد من مستودع الفرع البائع بالكمية الإجمالية (مع الفاقد)، والتحضيرة المخزّنة يُخصم رصيدها هي. الفاتورة الملغاة تُعيد الكمية. يُقيَّد بالتكلفة على «تكلفة المبيعات» (5505). وصرف المواد الداخلة في الوصفات يدويًا يُمنع بعد تاريخ البدء.</div>}
      <div className="note">في الجرد المستمر: الاستلام يُقيَّد على حساب المستودع، والصرف والهالك والتسويات تُقيَّد بتكلفة المتوسط المرجّح لحظة الحركة، والتحويلات تمر بحساب «بضاعة في الطريق». يُنشأ قيد افتتاحي برصيد المخزون في أول يوم من الشهر المختار، ويتوقف قيد تقييم المخزون الدوري. يُفضَّل اختيار بداية شهر غير مقفل.</div>
  </>);
  if (inline) return (<div data-purchasecfg>{fields}
    <div className="row" style={{ gap: 8, marginTop: 10 }}><button type="button" className="btn sm pri" onClick={saveCfg} data-purchasecfg-save><Check size={14} />حفظ</button></div></div>);
  return (
    <Modal title="إعدادات المشتريات والمخزون" icon={ClipboardCheck} onClose={onClose}
      foot={<><button className="btn gh" onClick={onClose}>إلغاء</button><button className="btn pri" onClick={saveCfg}><Check size={14} />حفظ</button></>}>
      {fields}
    </Modal>
  );
}
