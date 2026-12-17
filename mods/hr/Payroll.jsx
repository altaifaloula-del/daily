/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useMemo } from 'react';
import { Wallet, FileBarChart, ChevronDown, Printer, Check, Landmark, Banknote, Signature, Plus, TrendingDown, ShieldCheck, AlertTriangle, Users, PenLine, Receipt, Download } from 'lucide-react';
import { ui3On } from '../../App.jsx';   // v56.229: «طباعة وتصدير» بدل «التقارير» في مُتوازن (لا يلتبس بقائمة التقارير في الشريط)
import { attHold } from '../../App.jsx';   // v56.341 (الجولة 2، ش5): تعذّر قراءة الحضور عبر الخادم ⇒ تنبيه ظاهر (اعتماد الإضافي محجوب في كشفه)
import { ibanNorm, ibanStatus, loadIbanSigs, requestIban } from '../../App.jsx';
import { _xe } from '../../App.jsx';   // v56.94 (إصلاح أمني): تهريب النص في المطبوعات
import { lvUnpaidFor } from '../../App.jsx';   // v56.44 H1
import { fiVoidLbl } from '../../App.jsx';   // v56.83 (مراجعة التصميم 5): زر الإلغاء المالي بمفتاح ترجمة مستقل (Void)
import { finImmutOn, fiVoided, fiHeld, fiCanVoid, fiVoidApply, fiAskReason, FI_REASON_MSG, FI_ROLE_MSG, fiAdvPaid, fiAdjItem, fiAdjMonth, fiRecMsg, fiPayMonthBlock, fiPayMonthVoid, FI_ADJ_HINT, FI_CASH_HINT, fiRepostDate } from '../../App.jsx';   // v56.79 قرار المالك O1: إلغاء السلفة/الخصم الثابت
import { tbCss, tenantBrand } from '../../App.jsx';   // v56.0 ألوان مستندات المنشأة
import { tbLogo } from '../../App.jsx';   // v56.0 شعار المستند من هوية المنشأة   // v40.9
import { gosiNewSched, gosiNewAuto } from '../../App.jsx';   // v47.2
import { gosiSysAssumed } from '../../App.jsx';   // v56.185: نظام التأمينات لكل موظف
import { loanVoidBlock, loanRemaining, loanAlloc, isLoanInst, payNegRows, payNegMsg, payNegBlockOn } from '../../App.jsx';   // v56.186: القرض بأقساط
import { payNatGaps, payNatBlock, payNatBlockMsg, payNatBlockOn } from '../../ibm-core.js';   // v56.85 IBM B0: الجنسية غير المحدّدة (تنبيه + منع بمفتاح مطفأ افتراضيًا)
import { lvState, eosLeaveDaysAt, eosProvOffBlock, eosAgreeState, eosAgreeCanApprove } from '../../App.jsx';   // v56.81 ملاحظات المجلس
import { eosSettle, eosLegacySettle, eosAccrualCompare, eosTrueUpPlan, eosCtx, eosbCfg, eosbYmdTxt, EOSB_REASONS, EOSB_WAGE_PARTS, EOSB_METHODS } from '../../App.jsx';   // v56.81 محرك نهاية الخدمة
import { EosBreakdown, eosbSlipHtml } from './EosBreakdown.jsx';
import { EosNote } from './EosNote.jsx';   // v56.154 إيضاح 28.41
import { AdvanceForm, Field, Kpi, LOCK_MSG, MZ_LOGO_HTML, Modal, NUM_FACE, PAY_ADD_TYPES, ROLES, SignDocsModal, arDT, arDate, branchBanks, buildPayslipSignDocs, eosAccrualLines, eosCumAt, eosState, isoD, leaveBalance, lockedThru, makeXlsx, money, monthEnd, nowISO, openDocWin, payrollRowsOf, periodLocked, printA4, rolePost, sigBlockHtml, sigSvg, sum, attToday, uid } from '../../App.jsx';
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { sodOn } from '../admin/SodCtlCard.jsx';   // v56.130 فصل المهام
import { canApproveJe, autoCfgOf, payReviewOf, payReviewGross, PAY_REVIEW_ROLES_MSG, payAccrualGap, payGapFix, payGapMsg, payrollSuppApply, payLoanExcess, payoutBlockMsg, payoutRowsOf } from '../../App.jsx';   // v56.250 (HR-02/HR-03)
import { TicketsCard } from './TicketsCard.jsx';   // v56.175 (PY-01)
import { tkOn } from '../../App.jsx';
import { hrpReadyNow, HRP_PAY_MSG, hrpCanAll } from '../../hr-pii.js';   // v56.239 (H2a)
const SAL_KEYS = ['baseSalary', 'housingAllowance', 'transportAllowance', 'otherAllowance'];   // v56.130 مبالغ الراتب التي يشملها اعتماد التعديل
const SAL_AR = { baseSalary: 'الأساسي', housingAllowance: 'بدل السكن', transportAllowance: 'بدل النقل', otherAllowance: 'بدلات أخرى' };

export function Payroll({ org, ops, me, myBranches, scoped, commit, commitOrg, say }) {
  const [month, setMonth] = useState(attToday().slice(0, 7));
  const [add, setAdd] = useState(false);
  const [payFund, setPayFund] = useState('1201');   // v15.19: مصدر صرف الرواتب — بنك (افتراضي) أو خزينة رئيسية
  const [repOpen, setRepOpen] = useState(false);    // v9.5 قائمة تقارير التطبيق
  const [compF, setCompF] = useState(null);         // v11.0 تعديل راتب/بدلات موظف
  const [eosF, setEosF] = useState(null);           // v12.3 حاسبة نهاية الخدمة
  const [eosStart, setEosStart] = useState(null);   // v30.8 بدء المخصص
  const [eosTu, setEosTu] = useState(false);        // v56.81 إعادة احتساب المخصص (مقترح للمراجعة)
  const [eosCfgF, setEosCfgF] = useState(null);     // v56.81 إعدادات المحرك
  const ids = myBranches.map(b => b.id);
  const emps = (org.employees || []).filter(e => ids.includes(e.branchId));
  const canPay = ROLES[me.role]?.scope !== 'own';
  // ترحيل الاستحقاق/الصرف قرار على مستوى المنشأة كلها — يُقصر على الأدوار شاملة النطاق
  const canPost = rolePost(me.role);

  // v11.0 — التأمينات الاجتماعية (GOSI): موقوفة افتراضيًا، بنِسَب قابلة للتعديل، وعلى وعاء الأساسي+السكن
  const gosi = org.gosiCfg || {};
  const gosiOn = !!gosi.enabled;
  const gosiEmpRate = Number(gosi.empRate != null ? gosi.empRate : 9.75) || 0;
  const gosiErRate = Number(gosi.erRate != null ? gosi.erRate : 11.75) || 0;
  const r2 = (n) => Math.round(n * 100) / 100;
  const rows = payrollRowsOf(org, scoped.advances, emps, month, ops);   // v56.186: أقساط القروض من الدفتر   // v36.9: حساب موحّد مع مسير الرواتب (يشمل الإضافي المعتمد)

  const totalNet = sum(rows, r => r.net);
  const totalGross = sum(rows, r => r.gross);
  const totalGEmp = r2(sum(rows, r => r.gEmp));
  const totalGEr = r2(sum(rows, r => r.gEr));
  const totalGosi = r2(totalGEmp + totalGEr);

  // م10 (v27.0) — إقرارات استلام الراتب الموقَّعة إلكترونيًا (ops.hrSignDocs): تُصدر تلقائيًا مع تسجيل الصرف، ويوقّعها الموظف من كشك الفرع أو من هنا
  const slipDocOf = (empId) => (ops.hrSignDocs || []).find(d => d.docType === 'payslip' && d.month === month && d.employeeId === empId && d.status !== 'voided') || null;
  const slipDocs = rows.map(r => slipDocOf(r.e.id)).filter(Boolean);
  const slipSigned = slipDocs.filter(d => d.status === 'signed').length;
  const missingSlips = rows.filter(r => r.net > 0 && !slipDocOf(r.e.id)).length;
  const [signRow, setSignRow] = useState(null);   // {emp, doc} — توقيع الاستلام من شاشة الرواتب (المكتب)
  const issueSlips = async () => {
    if (!missingSlips) return say('كل قسائم هذا الشهر صادرة للتوقيع مسبقًا', 'no');
    const ok = await commit(d => ({ ...d, hrSignDocs: [...buildPayslipSignDocs(rows, month, d.hrSignDocs || [], org.branches || [], me), ...(d.hrSignDocs || [])] }), {
      actionType: 'create', targetType: 'hr_sign_doc', targetId: 'payslips-' + month,
      title: 'إصدار قسائم الشهر للتوقيع الإلكتروني', details: month + ' · ' + missingSlips + ' قسيمة'
    });
    if (ok) say('صدرت ' + missingSlips + ' قسيمة للتوقيع — يوقّعها الموظفون من كشك الفرع أو من هنا ✓');
  };
  // خلية توقيع الموظف في المسير المطبوع: التوقيع الإلكتروني إن وُجد، وإلا فراغ للتوقيع اليدوي
  const musterSigCell = (r) => { const sd = slipDocOf(r.e.id); return sd && sd.status === 'signed' ? sigSvg(sd.sig, { width: 90 }) : (sd ? '<span style="font-size:9px;color:#999">بانتظار التوقيع</span>' : ''); };

  const printMuster = () => {
    const monthName = new Date(month + '-01').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' });
    const gc = gosiOn ? '<th>تأمينات</th>' : '';
    const rws = rows.map(r => `<tr><td>${_xe(r.e.name ?? '')}</td><td>${_xe((org.branches.find(b => b.id === r.e.branchId) || {}).name || '')}</td><td class="n">${money(r.e.baseSalary || 0)}</td><td class="n">${r.allow ? money(r.allow) : '—'}</td><td class="n">${r.bonus ? money(r.bonus) : '—'}</td><td class="n">${money(r.gross)}</td><td class="n">${r.draws ? money(r.draws) : '—'}</td><td class="n">${r.cuts ? money(r.cuts) : '—'}</td>${gosiOn ? `<td class="n">${r.gEmp ? money(r.gEmp) : '—'}</td>` : ''}<td class="n">${money(r.net)}</td><td style="width:100px;height:36px;text-align:center">${musterSigCell(r)}</td></tr>`).join('');
    const span = gosiOn ? 9 : 8;
    printA4(org, 'مسير الرواتب — ' + monthName, arDate(attToday()) + ' · ' + rows.length + ' موظف' + (slipDocs.length ? ' · توقيعات إلكترونية ' + slipSigned + '/' + slipDocs.length : ''),
      `<table><thead><tr><th>الموظف</th><th>الفرع</th><th>الأساسي</th><th>البدلات</th><th>مكافآت</th><th>الإجمالي</th><th>سلف/سحب</th><th>خصومات</th>${gc}<th>الصافي</th><th>توقيع الموظف</th></tr></thead><tbody>${rws}
      <tr class="tot"><td colspan="${span}">إجمالي صافي المسير</td><td class="n">${money(totalNet)}</td><td></td></tr>${gosiOn ? `<tr class="tot"><td colspan="${span}">إجمالي التأمينات للتحويل (موظف + صاحب عمل)</td><td class="n">${money(totalGosi)}</td><td></td></tr>` : ''}</tbody></table>
      ${slipDocs.length ? '<div class="ft" style="text-align:right">التوقيعات الإلكترونية مسجَّلة عبر كشك الفرع/المكتب بعد التحقق بـPIN أو بحضور مستخدم مركزي — تفاصيلها في «التوقيع الإلكتروني ← سجل الإقرارات».</div>' : ''}`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  // ===== v12.3: حماية الأجور (WPS) ونهاية الخدمة =====
  const empGrossOf = (e) => r2((e.baseSalary || 0) + (e.housingAllowance || 0) + (e.transportAllowance || 0) + (e.otherAllowance || 0));
  // v56.81: كل حسابات نهاية الخدمة من المحرك الموحّد (eosb-core.js) — كانت هنا نسخة محلية بـ 365.25 يومًا ونهاية غير شاملة
  const eosCfgV = eosbCfg(org);
  const eosNow = (e) => eosSettle(org, ops, { emp: e, endDate: attToday(), reason: 'termination' });
  // ===== v30.8: مخصص نهاية الخدمة في الدفاتر =====
  const EOS = useMemo(() => eosState(ops), [ops]);
  const eosCentral = canPost && ROLES[me.role]?.scope === 'all';
  const eosMonthLines = useMemo(() => (EOS.open && month >= EOS.from) ? eosAccrualLines(org, ops, month) : [], [org, ops, month, EOS]);
  const eosTotalBal = r2(Object.values(EOS.bal).reduce((a, v) => a + v, 0));
  const eosPending = useMemo(() => { if (!EOS.open) return []; const out = []; let m = EOS.from; const cur = attToday().slice(0, 7);
    while (m < cur && out.length < 36) { if (!EOS.months.has(m)) out.push(m); const [y, mo] = m.split('-').map(Number); m = isoD(new Date(y, mo, 1)).slice(0, 7); } return out; }, [EOS]);
  const startEos = async () => {
    const f = eosStart; const m = f.month; if (!/^\d{4}-\d{2}$/.test(m)) return say('اختر الشهر', 'no');
    if (periodLocked(org, m + '-01')) return say(LOCK_MSG(m + '-01'), 'no');
    if (EOS.open) return say('المخصص مُفعّل مسبقًا من ' + EOS.from, 'no');
    const prevD = isoD(new Date(Date.parse(m + '-01T12:00:00') - 86400000));
    const X = eosCtx(org, ops);
    const lines = (org.employees || []).filter(e => e.hireDate && e.hireDate <= prevD).map(e => { const v = eosCumAt(e, prevD, X); return { empId: e.id, name: e.name, branchId: e.branchId || '', cum: v, amt: v }; }).filter(l => l.amt > 0);
    const rec = { id: uid('eos'), kind: 'eos_open', month: m, date: m + '-01', asOf: prevD, lines, total: r2(sum(lines, l => l.amt)), ...(f.post ? {} : { noPost: true }), ...(eosCfgV.prov81 ? { eng: 'v81' } : {}), by: me.name, at: nowISO() };
    const ok = await commit(d => ({ ...d, ledgerEntries: [rec, ...(d.ledgerEntries || [])] }), { actionType: 'create', targetType: 'daily_closing', targetId: 'eos-open', need: 'post', title: 'بدء مخصص نهاية الخدمة', details: 'من ' + m + ' · المتراكم ' + money(rec.total) + (f.post ? ' (قيد على الأرباح المبقاة)' : ' (مسجّل مسبقًا في الأرصدة الافتتاحية — بلا قيد)') });
    if (ok) { setEosStart(null); say('فُعّل مخصص نهاية الخدمة من ' + m + ' ✓'); }
  };
  const postEos = async () => {
    if (!EOS.open) return; if (month < EOS.from) return say('الشهر قبل بداية المخصص (' + EOS.from + ')', 'no');
    if (EOS.months.has(month)) return say('مخصص هذا الشهر مُرحّل مسبقًا', 'no');
    if (month > attToday().slice(0, 7)) return say('لا يُرحَّل شهر مستقبلي', 'no');
    const D = monthEnd(month); if (periodLocked(org, D)) return say(LOCK_MSG(D), 'no');
    const miss = eosPending.filter(m => m < month); if (miss.length) return say('رحّل الأشهر السابقة أولًا بالترتيب: ' + miss.join('، '), 'no');
    const lines = eosMonthLines;
    // v56.81: المحرك المصحَّح مفعّل ⇒ إن اختلف الترحيل عن الحساب القديم يُعرض الفرق ويُطلب تأكيد صريح (لا إعادة ترحيل صامتة)
    if (eosCfgV.prov81) { const cmp = eosAccrualCompare(org, ops, month);
      if (Math.abs(cmp.diff) > 0.004 && !window.confirm('ترحيل مخصص ' + month + ' بالمحرك المصحَّح (v56.81): ' + money(cmp.v81) + '\nبالحساب القديم كان: ' + money(cmp.legacy) + '\nالفرق: ' + money(cmp.diff) + ' (يشمل تصحيح المتراكم السابق)\n\nتأكيد الترحيل؟')) return; }
    const rec = { id: uid('eos'), kind: 'eos_accrual', month, date: D, lines, total: r2(sum(lines, l => l.amt)), ...(eosCfgV.prov81 ? { eng: 'v81' } : {}), by: me.name, at: nowISO() };
    const ok = await commit(d => ({ ...d, ledgerEntries: [rec, ...(d.ledgerEntries || [])] }), { actionType: 'create', targetType: 'daily_closing', targetId: 'eos-' + month, need: 'post', title: 'رحّل مخصص نهاية الخدمة', details: month + ' · ' + lines.length + ' موظف · ' + money(rec.total) });
    if (ok) say('رُحّل مخصص ' + month + ' بـ ' + money(rec.total) + ' ✓');
  };
  const payEos = async (emp, calc, f) => {
    if (!EOS.open) return say('فعّل مخصص نهاية الخدمة أولًا', 'no');
    if (EOS.paid[emp.id]) return say('صُرفت مخالصة هذا الموظف مسبقًا', 'no');
    const D = (f.payDate || attToday());
    const empEnded = { ...emp, isActive: false, endDate: calc.endDate };
    { const AG = eosAgreeState(ops, emp.id, calc.c, org); if (AG.need && !AG.ok) return say('المبلغ المتفق عليه يختلف عن المكافأة النظامية — يحتاج اعتمادًا ثانيًا من المالية أو الإدارة العليا أو مسؤول النظام (غير من أدخله) قبل تسجيل الصرف', 'no'); }
    if (calc.dedTot > 0) return say('الخصومات تُعرض وتُطبع فقط في هذا الإصدار — تسجيل الصرف مع خصم يحتاج اعتماد المعالجة المحاسبية؛ احذف الخصم لتسجيل الصرف وسجّله بسند مستقل', 'no');
    const cumEnd = eosCumAt(empEnded, calc.endDate, eosCtx(org, ops));
    const topUp = r2(cumEnd - (EOS.bal[emp.id] || 0));
    const recs = [];
    if (Math.abs(topUp) > 0.004) recs.push({ id: uid('eos'), kind: 'eos_accrual', month: calc.endDate.slice(0, 7) + '~' + emp.id, date: calc.endDate, lines: [{ empId: emp.id, name: emp.name, branchId: emp.branchId || '', cum: cumEnd, amt: topUp }], total: topUp, final: true, ...(eosCfgV.prov81 ? { eng: 'v81' } : {}), by: me.name, at: nowISO() });
    const LR = loanRemaining(ops, emp.id), loanDed = r2(Math.min(LR.total, r2(calc.entitled + calc.leavePay))), loanIds = loanDed > 0.004 ? loanAlloc(LR.by, loanDed) : null;   // v56.186 (قرار المالك): باقي القرض المحصَّل فعلًا من المخالصة
    const loanOver = r2(LR.total - loanDed);
    recs.push({ id: uid('eos'), kind: 'eos_pay', empId: emp.id, name: emp.name, branchId: emp.branchId || '', date: D, endDate: calc.endDate, reason: calc.reason, years: r2(calc.years), entitled: calc.entitled, leavePay: calc.leavePay, fund: f.fund || '1201', ...(loanDed > 0.004 ? { loanDed, loanIds } : {}),
      ...(lvState(ops).open ? { lvProv: true, lvUse: r2(lvState(ops).bal[emp.id] || 0) } : {}),   // v56.81: بدل الإجازة من مخصص الإجازات 2204 والفرق 5204
      eosb: { ver: calc.c.ver, rule: calc.c.rule.id, method: calc.c.method, art: calc.c.reason.art, days: calc.c.service.days, excl: calc.c.service.excludedDays, wage: calc.c.wage, full: calc.c.full, frac: Math.round(calc.c.frac * 1e6) / 1e6, ...(calc.c.eventDate ? { ev: calc.c.eventDate } : {}), ...(calc.c.agreed ? { agreed: calc.c.agreed, computed: calc.c.computed } : {}) }, by: me.name, at: nowISO() });
    const lockedR = recs.find(r => periodLocked(org, r.date)); if (lockedR) return say(LOCK_MSG(lockedR.date), 'no');
    if (!window.confirm('صرف مخالصة ' + emp.name + ' بـ ' + money(calc.total) + (loanDed > 0.004 ? '\nيُخصم منها باقي القرض ' + money(loanDed) + ' — الصافي المصروف ' + money(r2(calc.total - loanDed)) : '') + (loanOver > 0.004 ? '\nتنبيه: يبقى من القرض ' + money(loanOver) + ' لا تغطيه المخالصة — يُحصَّل بسند قبض مرتبط بالقرض' : '') + ' وإيقاف الموظف بتاريخ ' + calc.endDate + '؟')) return;
    if (!hrpReadyNow(org)) return say(HRP_PAY_MSG, 'no');   // v56.239 (H2a): الحارس قبل إيقاف الموظف — لا حالة جزئية (منتهٍ بلا مخالصة)
    const ok1 = await commitOrg(d => ({ ...d, employees: (d.employees || []).map(x => x.id === emp.id ? { ...x, isActive: false, endDate: calc.endDate } : x) }), { actionType: 'update', targetType: 'user_account', targetId: emp.id, title: 'إنهاء خدمة موظف', details: emp.name + ' · ' + calc.endDate });
    if (!ok1) return;
    const ok = await commit(d => ({ ...d, ledgerEntries: [...recs, ...(d.ledgerEntries || [])] }), { actionType: 'create', targetType: 'daily_closing', targetId: 'eos-pay-' + emp.id, need: 'post', title: 'صرف مخالصة نهاية الخدمة', details: emp.name + ' · ' + money(calc.total) + (eosAgreeState(ops, emp.id, calc.c, org).appr ? ' · اعتماد ثانٍ: ' + eosAgreeState(ops, emp.id, calc.c, org).appr.byName : '') + (calc.c.agreed ? ' · مبلغ متفق عليه ' + money(calc.c.agreed.amt) + ' بدل المحسوب ' + money(calc.c.computed) + ' (مرجع: ' + calc.c.agreed.ref + ')' : '') });
    if (ok) { setEosF(null); say('سُجّل صرف المخالصة واستُخدم المخصص ✓'); }
  };
  const exportWPS = async () => {
    // v40.9: الملف يحمل الآيبان الموثّق فقط (آخر اعتماد موقّع أو المعتمد غير المطبَّق) — وإلا يُمنع
    const sigs = await loadIbanSigs();
    if (sigs === 'err') return say('تعذّر التحقق من توثيق الآيبانات — تحقق من الاتصال وأعد المحاولة (لم يُصدَر الملف)', 'no');
    // v56.130 (قرار المالك): بلا هوية سحابية لا يمكن التحقق من التوثيق ⇒ لا يُصدَر الملف (كان يُصدَر بالآيبان كما هو دون تحقق)
    if (!hrpCanAll(org, ['iban', 'id', 'sal', 'nat'])) return say('لا يُصدَر ملف حماية الأجور: يتطلب صلاحيات الآيبان والهوية والرواتب والجنسية بدخول التحقق بخطوتين', 'no');   // v56.241 (H2b): لا ملف ببيانات ناقصة
    if (sigs === null) return say('لا يُصدَر ملف حماية الأجور: تعذّر التحقق من توثيق الآيبانات (لا اتصال سحابي موثّق) — سجّل الدخول بحساب المنشأة وأعد المحاولة', 'no');
    const IS = ibanStatus(org, sigs); const effOf = (e) => { const p = IS.payees.find(x => x.ent === 'emp:' + e.id); return sigs === null ? ibanNorm(e.iban) : (p && p.effective) || ''; };
    const blocked = sigs === null ? [] : rows.filter(r => r.e.iban && !effOf(r.e));
    if (blocked.length) return say('لا يُصدَر ملف حماية الأجور: ' + blocked.length + ' موظف بآيبان غير موثّق (' + blocked.slice(0, 4).map(r => r.e.name).join('، ') + (blocked.length > 4 ? '…' : '') + ') — وثّقه من «المالية والمحاسبة ← ضبط حسابات الدفع»', 'no');
    const head = ['رقم الهوية/الإقامة', 'اسم الموظف', 'الآيبان IBAN', 'الأساسي', 'بدل السكن', 'بدلات أخرى', 'الاستقطاعات', 'صافي الراتب', 'أيام العمل'];
    const lines = rows.map(r => [r.e.idNumber || r.e.iqamaNo || r.e.nationalId || '', r.e.name, effOf(r.e), r.e.baseSalary || 0, r.e.housingAllowance || 0, r2((r.e.transportAllowance || 0) + (r.e.otherAllowance || 0) + (r.bonus || 0)), r2(r.draws + r.cuts + r.gEmp), r.net, 30]);
    try {
      const blob = makeXlsx([{ name: ('حماية الأجور ' + month).slice(0, 28), rows: [head, ...lines] }]);
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'حماية_الأجور_WPS_' + month + '.xlsx'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1500);
      const missing = rows.filter(r => !(r.e.iban && (r.e.idNumber || r.e.iqamaNo || r.e.nationalId))).length;
      say(missing ? ('نُزّل ملف Excel — لكن ' + missing + ' موظف بلا آيبان/هوية كاملة؛ أكمِلها من «تعديل الراتب»') : 'نُزّل ملف حماية الأجور (Excel) ✓', missing ? 'no' : 'ok');
    } catch (e) { say('تعذّر توليد ملف Excel', 'no'); }
  };
  const printEOSlip = (emp, calc) => {
    const pr = (ops.ledgerEntries || []).find(x => x.kind === 'eos_pay' && x.empId === emp.id && !fiVoided(x));   // v56.186: خصم القرض في المخالصة المطبوعة
    const ld = pr ? r2(Math.min(Number(pr.loanDed) || 0, r2((Number(pr.entitled) || 0) + (Number(pr.leavePay) || 0)))) : r2(Math.min(loanRemaining(ops, emp.id).total, calc.total));
    const lnH = ld > 0.004 ? `<table style="margin-top:8px"><tbody><tr><td>إجمالي المخالصة</td><td class="n">${money(calc.total)}</td></tr><tr><td>يُخصم: باقي قرض الموظف</td><td class="n">- ${money(ld)}</td></tr><tr class="tot"><td><b>الصافي المصروف للموظف</b></td><td class="n"><b>${money(r2(calc.total - ld))}</b></td></tr></tbody></table>` : '';
    printA4(org, 'مخالصة نهاية الخدمة — ' + emp.name, 'حتى ' + arDate(calc.endDate) + ' · ' + calc.c.reason.ar, eosbSlipHtml(calc.c) + lnH) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  const printPayslip = (r) => {
    const co = org.company || {};
    const b = org.branches.find(x => x.id === r.e.branchId);
    const m = (n) => money(n);
    const monthName = new Date(month + '-01').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' });
    const lnRows = Object.entries(r.loans || {}).map(([id, v]) => { const a = (ops.advances || []).find(x => x.id === id) || {}; return `<tr><td>${arDate(a.date)}</td><td>قسط قرض (${m(a.amount)})</td><td class="n">${m(v)}</td><td>${_xe(a.reason || '—')}</td></tr>`; }).join('');   // v56.186
    const adRows = r.ads.filter(a => !isLoanInst(a)).map(a => `<tr>
      <td>${arDate(a.date)}</td>
      <td>${['advance', 'salary_draw'].includes(a.type) ? 'سلفة/سحب' : a.type === 'overtime' ? 'عمل إضافي' : a.type === 'bonus' ? 'مكافأة' : 'خصم/جزاء'}</td>
      <td class="n">${m(a.amount)}</td>
      <td>${_xe(a.reason || '—')}</td></tr>`).join('') + lnRows || '<tr><td colspan="4" class="ce">لا سلف أو خصومات هذا الشهر</td></tr>';
    const w = openDocWin('width=850,height=1000');
    if (!w) return;
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
      <title>قسيمة راتب - ${_xe(r.e.name ?? '')} - ${_xe(monthName)}</title>
      <style>${tbCss(tenantBrand(org))}${NUM_FACE}
        *{margin:0;padding:0;box-sizing:border-box;font-family:'MizanNum','IBM Plex Sans Arabic','Noto Sans Arabic','Segoe UI',Tahoma,sans-serif}
        body{padding:32px;color:#222;background:#fff}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #D9A83E;padding-bottom:16px;margin-bottom:20px}
        .logo{width:64px;height:64px;object-fit:contain}
        .co-n{font-size:19px;font-weight:bold;color:var(--tb-p,#1F2A37)}
        .co-m{font-size:11px;color:#666;margin-top:3px}
        .title{text-align:center;font-size:16px;font-weight:bold;margin:8px 0}
        .sub{text-align:center;font-size:13px;color:#666;margin-bottom:20px}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 20px;margin-bottom:20px}
        .fld{display:flex;justify-content:space-between;padding:8px 12px;background:#F3F5F8;border-radius:6px;font-size:13px}
        .fld b{color:var(--tb-p,#1F2A37)}
        table{width:100%;border-collapse:collapse;margin:16px 0;font-size:12.5px}
        th{background:var(--tb-p,#1F2A37);color:#fff;padding:8px;text-align:right}
        td{border:1px solid #ddd;padding:7px 10px}
        td.n{text-align:left;font-variant-numeric:tabular-nums}
        td.ce{text-align:center;color:#999}
        .totals{margin-top:20px;border:2px solid #D9A83E;border-radius:10px;overflow:hidden}
        .totals .row{display:flex;justify-content:space-between;padding:11px 16px;font-size:14px;border-bottom:1px solid #eee}
        .totals .net{background:var(--tb-p,#1F2A37);color:#fff;font-size:17px;font-weight:bold;border:none}
        .sign{display:flex;justify-content:space-between;margin-top:48px;gap:40px}
        .sign div{flex:1;text-align:center;border-top:1px solid #999;padding-top:8px;font-size:12px;color:#666}
        @media print{body{padding:16px}}
      </style></head><body>
      <div class="head">
        <div style="display:flex;gap:14px;align-items:center">
          ${tbLogo(org) ? `<img class="logo" src="${_xe(tbLogo(org))}">` :MZ_LOGO_HTML}
          <div><div class="co-n">${_xe(co.name || 'المنشأة')}</div>
          <div class="co-m">الرقم الضريبي: ${_xe(co.taxNumber || '—')} · س.تجاري: ${_xe(co.commercialReg || '—')}</div></div>
        </div>
        <div style="text-align:left;font-size:11px;color:#888">تاريخ الإصدار<br><b>${arDate(attToday())}</b></div>
      </div>
      <div class="title">قسيمة راتب</div>
      <div class="sub">عن شهر ${_xe(monthName)}</div>
      <div class="grid">
        <div class="fld"><span>اسم الموظف</span><b>${_xe(r.e.name ?? '')}</b></div>
        <div class="fld"><span>المسمى الوظيفي</span><b>${_xe(r.e.jobTitle || '—')}</b></div>
        <div class="fld"><span>الفرع</span><b>${_xe(b?.name || '—')}</b></div>
        <div class="fld"><span>رقم الموظف</span><b>${_xe(r.e.empNo || r.e.id.slice(-5))}</b></div>
      </div>
      <table><thead><tr><th>التاريخ</th><th>البند</th><th class="n">المبلغ</th><th>السبب</th></tr></thead>
        <tbody>${adRows}</tbody></table>
      <div class="totals">
        <div class="row"><span>الراتب الأساسي</span><b>${m(r.e.baseSalary || 0)} ر.س</b></div>
        <div class="row"><span>بدل السكن</span><b>${m(r.e.housingAllowance || 0)} ر.س</b></div>
        ${(r.e.transportAllowance || 0) ? `<div class="row"><span>بدل النقل</span><b>${m(r.e.transportAllowance || 0)} ر.س</b></div>` : ''}
        ${(r.e.otherAllowance || 0) ? `<div class="row"><span>بدلات أخرى</span><b>${m(r.e.otherAllowance || 0)} ر.س</b></div>` : ''}
        <div class="row"><span>إجمالي الاستحقاق</span><b>${m(r.gross)} ر.س</b></div>
        <div class="row"><span>السلف والسحوبات</span><b style="color:#C0392B">- ${m(r.draws)} ر.س</b></div>
        <div class="row"><span>الخصومات والجزاءات</span><b style="color:#C0392B">- ${m(r.cuts)} ر.س</b></div>
        ${r.gEmp ? `<div class="row"><span>التأمينات الاجتماعية (حصة الموظف)</span><b style="color:#C0392B">- ${m(r.gEmp)} ر.س</b></div>` : ''}
        <div class="row net"><span>صافي المستحق</span><b>${m(r.net)} ر.س</b></div>
      </div>
      ${r.gEr ? `<div style="margin-top:10px;font-size:11px;color:#666;text-align:center">حصة صاحب العمل من التأمينات: ${m(r.gEr)} ر.س (على المنشأة، خارج صافي الموظف)</div>` : ''}
      <div class="sign">
        <div>${(() => { const sd = slipDocOf(r.e.id); return sd && sd.status === 'signed' ? sigBlockHtml(sd, 150) + '<div style="margin-top:4px">توقيع الموظف — إقرار استلام</div>' : (sd ? 'توقيع الموظف <span style="font-size:9px;color:#999">(بانتظار التوقيع الإلكتروني)</span>' : 'توقيع الموظف'); })()}</div>
        <div>المحاسب</div>
        <div>اعتماد الإدارة</div>
      </div>
      </body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 500);
  };

  // ترحيل استحقاق الشهر وقيد الصرف إلى دفتر الشركاء — قيود دائمة لا تتغيّر بتغيّر الشهر (إصلاح المراجعة #4)
  const accrualPosted = (ops.ledgerEntries || []).some(x => x.kind === 'salary_accrual' && x.month === month);
  const payoutPosted = (ops.ledgerEntries || []).some(x => x.kind === 'salary_payout' && x.month === month);
  const postAccrual = async () => {
    if (lockedThru(org) && month <= lockedThru(org)) return say(LOCK_MSG(month + '-01'), 'no');
    if (accrualPosted) return say('استحقاق هذا الشهر مُرحّل مسبقاً', 'no');
    { const nb = payNatBlock(org, rows, gosiOn); if (nb.length) return say(payNatBlockMsg(nb), 'no'); }   // v56.85 (قرار المالك): منع الترحيل بلا جنسية — بمفتاح مطفأ افتراضيًا
    { const ng = payNegRows(org, rows); if (ng.length) return say(payNegMsg(ng), 'no'); }   // v56.186: منع الصافي السالب (org.payrollCfg.blockNegNet — مطفأ افتراضيًا)
    const entries = rows.filter(r => r.gross > 0).map(r => ({
      id: uid('le'), partnerKey: 'emp:' + r.e.id, date: month + '-28', month, kind: 'salary_accrual',
      desc: 'استحقاق راتب شهر ' + month, src: 'salary', debit: 0, credit: r.gross,
      ...(r.loan > 0.004 ? { loans: r.loans } : {}),   // v56.186: قسط القرض يُثبَّت على قيد الاستحقاق ولا يتغير بعده
      ...(sodOn(org, 'payroll') ? { postedBy: me.name } : {})   // v56.130 فصل المهام: يُعرف مرحّل الاستحقاق (مطفأً لا حقل جديد)
    }));
    if (!entries.length) return say('لا رواتب لترحيلها هذا الشهر', 'no');
    if (await commit(d => ({ ...d, ledgerEntries: [...entries, ...(d.ledgerEntries || [])] }), {
      actionType: 'create', targetType: 'daily_closing', targetId: 'payroll-' + month,
      title: 'رحّل استحقاق رواتب الشهر للدفتر', details: month + ' · ' + entries.length + ' موظف · إجمالي ' + money(sum(rows.filter(r => r.gross > 0), r => r.gross))
    }) === false) return;
    say('رُحّل استحقاق ' + month + ' إلى دفتر الشركاء ✓');
  };
  // v56.250 (HR-03 — قرار المالك): الصرف يطابق الاستحقاق — زيادة الإجمالي بعد ترحيله تُرحَّل «استحقاقًا تكميليًا» قبل الصرف
  // وبعد المراجعة المستقلة وقرار المالك: النقص يُرحَّل «تخفيضًا» (مدين للموظف)، والقسط الزائد عن المتاح يُخفَّض — زر واحد «تسوية الاستحقاق»
  const payGap = accrualPosted && !payoutPosted ? payAccrualGap(ops, month, rows, org) : [];
  const payGapPlus = payGapFix(payGap), payLoanX = accrualPosted && !payoutPosted ? payLoanExcess(rows) : [];
  const postSupp = async () => {
    if (lockedThru(org) && month <= lockedThru(org)) return say(LOCK_MSG(month + '-01'), 'no');
    if (!payGapPlus.length && !payLoanX.length) return say('لا فرق يحتاج تسوية للاستحقاق', 'no');
    let n = 0, tot = 0; const by = sodOn(org, 'payroll') ? me.name : '';
    // صفوف الشاشة نفسها التي يُصرف عليها (rows)، والفرق يُعاد حسابه على الدفتر الحي داخل الحفظ
    const ok = await commit(d => { const r = payrollSuppApply(d, org, month, rows, by); n = r.entries.length; tot = sum(r.entries, e => (Number(e.credit) || 0) - (Number(e.debit) || 0)); return r.next; }, {
      skip: () => !n, actionType: 'create', targetType: 'daily_closing', targetId: 'payroll-' + month, need: 'post',
      title: 'رحّل تسوية استحقاق رواتب الشهر', details: month + ' · ' + [...payGapPlus.map(x => x.name + ' ' + (x.diff > 0 ? '+' : '−') + money(Math.abs(x.diff))), ...payLoanX.map(x => x.name + ' قسط −' + money(x.ex))].join('، ') });
    if (ok === false) return;
    say(n ? 'رُحّلت تسوية استحقاق ' + month + ' — ' + n + ' موظف · صافي ' + money(tot) + ' ر.س ✓' : 'لا فرق يحتاج تسوية للاستحقاق', n ? undefined : 'no');
  };
  // v56.250 (HR-02): «تمت مراجعة مسير الشهر» — شرط الترحيل التلقائي في وضع «بعد المراجعة»؛ يسجّلها معتمد القيود
  const autoC = autoCfgOf(org), review = payReviewOf(org, month), reviewStale = !!review && Math.abs((Number(review.gross) || 0) - payReviewGross(org, ops, month)) > 0.004;
  const markReview = async () => {
    if (!canApproveJe(me)) return say(PAY_REVIEW_ROLES_MSG, 'no');
    if (accrualPosted) return say('استحقاق هذا الشهر مُرحّل مسبقاً', 'no');
    if (lockedThru(org) && month <= lockedThru(org)) return say(LOCK_MSG(month + '-01'), 'no');
    const g = payReviewGross(org, ops, month);
    if (!window.confirm('تسجيل أنك راجعت مسير رواتب ' + month + ' (إجمالي ' + money(g) + ')؟ يُرحَّل الاستحقاق تلقائيًا عند أول دخول في يوم الترحيل أو بعده ما دام الإجمالي لم يتغير ولا طلبات معلّقة — أو رحّله الآن يدويًا.')) return;
    const ok = await commitOrg(d => ({ ...d, payrollReview: { ...(d.payrollReview || {}), [month]: { by: me.name, byId: me.id, at: nowISO(), gross: g } } }), {
      actionType: 'approve', targetType: 'settings', targetId: 'payroll-review-' + month, title: 'سجّل مراجعة مسير الرواتب', details: month + ' · إجمالي ' + money(g) });
    if (ok !== false) say('سُجّلت مراجعة مسير ' + month + ' ✓');
  };
  const postPayout = async () => {
    if (lockedThru(org) && month <= lockedThru(org)) return say(LOCK_MSG(month + '-01'), 'no');
    if (!accrualPosted) return say('رحّل استحقاق الشهر أولاً', 'no');
    if (payoutPosted) return say('صرف هذا الشهر مسجّل مسبقاً', 'no');
    { const bm = payoutBlockMsg(ops, month, rows, org); if (bm) return say(bm, 'no'); }   // v56.250 (HR-03): فرق الإجمالي، والصافي السالب بعد الاستحقاق (دائمًا)، والقسط الزائد — مجتمعة
    { const ng = payNegRows(org, rows); if (ng.length) return say(payNegMsg(ng), 'no'); }   // v56.186: منع الصافي السالب (org.payrollCfg.blockNegNet — مطفأ افتراضيًا)
    if (sodOn(org, 'payroll') && (ops.ledgerEntries || []).some(x => x.kind === 'salary_accrual' && x.month === month && x.postedBy && x.postedBy === me.name))
      return say('فصل المهام مفعّل: رحّلت استحقاق هذا الشهر بنفسك — يسجّل الصرف مستخدم آخر', 'no');   // v56.130
    // v56.79 (مجلس): إعادة الصرف بعد إلغاء الشهر بتاريخ الصرف الأصلي ما دام مفتوحًا، وإلا تاريخ مفتوح يختاره المستخدم مع السبب
    const RP = fiRepostDate(org, ops, month); let payD = attToday();
    if (RP.orig) { const v = (window.prompt('إعادة صرف رواتب ' + month + ' بعد إلغائها' + (RP.why ? '\n' + RP.why : ' — التاريخ المقترح = تاريخ الصرف الأصلي') + ':', RP.date || attToday()) || '').trim();
      if (!v) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return say('تاريخ غير صالح (YYYY-MM-DD)', 'no'); if (periodLocked(org, v)) return say(LOCK_MSG(v), 'no'); payD = v; }
    // v56.186: من استنفد القسط أو الخصم صافيه (صفر) يُسجَّل له صرف بصفر — لتُرحَّل تسويته (1401) وحصتا التأمينات
    const entries = payoutRowsOf(rows).map(r => ({
      id: uid('le'), partnerKey: 'emp:' + r.e.id, date: payD, month, kind: 'salary_payout',
      desc: 'صرف راتب شهر ' + month + ' (صافي بعد السلف والخصوم' + (r.gEmp > 0.004 ? ' والتأمينات' : '') + ')', src: 'salary', debit: Math.max(0, r.net), credit: 0,
      gosi: r.gEmp || 0, gosiEr: r.gEr || 0,
      adv: Math.round(((r.draws || 0) - (r.loan || 0)) * 100) / 100, loan: r.loan || 0, cut: Math.round((r.cuts || 0) * 100) / 100,   // v56.250: مكوّنات التسوية لكل موظف (لا تقدير يعبر بين الموظفين)
      fund: payFund   // v15.19: مصدر صرف الرواتب المختار (بنك 1201 أو خزينة رئيسية 1101)
    }));
    if (!entries.length) return say('لا صافي مستحق للصرف', 'no');
    // م10 (v27.0): مع قيد الصرف تُصدر قسيمة إقرار استلام لكل موظف (تُكتب في مستند فرعه كي يوقّعها من كشك الفرع)
    let gapErr = '';   // v56.250: إعادة فحص الفرق على الدفتر الحي داخل الحفظ (استحقاق أو مكافأة سُجّلا من جهاز آخر بعد فتح الشاشة)
    const ok = await commit(d => { gapErr = payoutBlockMsg(d, month, rows, org); if (gapErr) return d;   // صفوف الشاشة مقابل الدفتر الحي
      return { ...d, ledgerEntries: [...entries, ...(d.ledgerEntries || [])], hrSignDocs: [...buildPayslipSignDocs(rows, month, d.hrSignDocs || [], org.branches || [], me), ...(d.hrSignDocs || [])] }; }, {
      skip: () => !!gapErr, actionType: 'create', targetType: 'daily_closing', targetId: 'payout-' + month,
      title: 'سجّل صرف رواتب الشهر', details: month + ' · صافي ' + money(sum(rows.filter(r => r.net > 0), r => r.net)) + (payFund === '1101' ? ' · نقداً من الخزينة' : ' · من البنك') + (totalGosi > 0.004 ? ' · تأمينات ' + money(totalGosi) : '') + ' · صدرت ' + entries.filter(x => x.debit > 0).length + ' قسيمة للتوقيع الإلكتروني'
    });
    if (!ok) return;
    if (gapErr) return say(gapErr, 'no');
    say('سُجّل صرف رواتب ' + month + (payFund === '1101' ? ' نقداً من الخزينة الرئيسية' : ' من البنك') + ' — أُقفل استحقاق الشهر وصدرت قسائم الإقرار للتوقيع الإلكتروني ✓');
  };
  // v56.79 (O1): إلغاء سلفة نقدية أو خصم ثبت بصرف رواتب شهره — يبقى أثره ولا يدخل الدفاتر ولا المسير (للمالك/المالية/الإدارة العليا، وفترة مفتوحة)
  const fiOn = finImmutOn(org);
  const voidAdv = async (a) => {
    { const lb = loanVoidBlock(a, ops); if (lb) return say(lb, 'no'); }   // v56.186 (قرار المالك): لا إلغاء لقرض حُصّل منه شيء
    if (fiAdvPaid(ops, a)) return say(FI_ADJ_HINT, 'no');   // قرار المالك 1: لا إلغاء بأثر رجعي بعد صرف الشهر
    if (!fiCanVoid(me.role)) return say(FI_ROLE_MSG, 'no');
    { const rm = fiRecMsg(ops, 'advances', a); if (rm) return say(rm, 'no'); }
    const D = (a.date || '').slice(0, 10) || (a.month + '-15'); if (periodLocked(org, D)) return say(LOCK_MSG(D) + ' — التصحيح بقيد يدوي من المحاسبة', 'no');
    const why = fiAskReason('الحركة'); if (!why) return say(FI_REASON_MSG, 'no');
    let lbErr = '';
    const ok = await commit(d => { const lb = loanVoidBlock(a, d); if (lb) { lbErr = lb; return d; } return fiVoidApply(d, 'advances', [a.id], me.name, why); },   // v56.186: إعادة الفحص على أحدث نسخة
      { actionType: 'update', targetType: 'payroll', targetId: a.id, branchName: a.branchName, title: 'ألغى سلفة/خصمًا ثابتًا', details: (a.employeeName || '') + ' · ' + money(a.amount) + ' · ' + why });
    if (lbErr) return say(lbErr, 'no');
    if (ok) say('أُلغيت الحركة — يبقى أثرها ولا تدخل الدفاتر ولا المسير ✓');
  };
  // v56.79 (قرار المالك 1): تسوية بند شهر مصروف في مسير أول شهر تالٍ غير مصروف — إضافة (مكافأة) أو خصم، بمرجع البند الأصلي adjOf
  const [adj, setAdj] = useState(null);
  const saveAdj = async () => {
    const f = adj; const amt = Math.round((Number(String(f.amount || '').replace(/,/g, '')) || 0) * 100) / 100;
    if (!(amt > 0)) return say('أدخل مبلغ التسوية', 'no');
    if (String(f.reason || '').trim().length < 5) return say('اكتب سبب التسوية (5 أحرف على الأقل)', 'no');
    const m = fiAdjMonth(ops, f.a.month); if (periodLocked(org, m + '-28')) return say(LOCK_MSG(m + '-28'), 'no');
    const rec = fiAdjItem(ops, f.a, f.dir, amt, f.reason, me.name, uid('ad'));
    const ok = await commit(d => ({ ...d, advances: [rec, ...(d.advances || [])] }),
      { actionType: 'payroll_record', targetType: 'payroll', targetId: rec.id, branchName: rec.branchName, title: 'سجّل تسوية لبند شهر مصروف', details: (rec.employeeName || '') + ' · ' + (f.dir === 'add' ? 'إضافة ' : 'خصم ') + money(amt) + ' في مسير ' + rec.month + ' · عن ' + f.a.id });
    if (ok) { setAdj(null); say('سُجّلت التسوية في مسير ' + rec.month + ' ✓'); }
  };
  // v56.79 (قرار المالك 3): «إلغاء رواتب الشهر» — كل الاستحقاق والصرف للشهر معًا ثم يُعاد الترحيل
  const voidPayMonth = async () => {
    const why0 = fiPayMonthBlock(org, ops, month, me.role); if (why0) return say(why0, 'no');
    if (!window.confirm('إلغاء رواتب شهر ' + month + ' بالكامل (كل قيود الاستحقاق والصرف لكل الموظفين معًا)؟\nتبقى القيود في الملف ملغاة بأثرها ولا تدخل الدفاتر، ثم يُعاد الترحيل والصرف من جديد.')) return;
    const why = fiAskReason('رواتب الشهر'); if (!why) return say(FI_REASON_MSG, 'no');
    const ok = await commit(d => fiPayMonthVoid(d, month, me.name, why),
      { actionType: 'update', targetType: 'payroll', targetId: 'payroll-' + month, title: 'ألغى رواتب الشهر (الاستحقاق والصرف معًا)', details: month + ' · ' + why });
    if (ok) say('أُلغيت رواتب ' + month + ' — أعد الترحيل والصرف ✓');
  };
  // v11.0 — حفظ راتب وبدلات موظف
  const saveComp = async () => {
    const f = compF;
    const patch = { baseSalary: Number(f.baseSalary) || 0, housingAllowance: Number(f.housingAllowance) || 0, transportAllowance: Number(f.transportAllowance) || 0, otherAllowance: Number(f.otherAllowance) || 0, gosiSubject: !!f.gosiSubject, nationality: f.nationality || '', hireDate: (f.hireDate || '').trim(), iban: (f.iban || '').trim().replace(/\s/g, ''), idNumber: (f.idNumber || '').trim() };
    // v40.9: آيبان الموظف لا يتغيّر مباشرة — طلب يعتمده شخص آخر (الإزالة مباشرة)
    const empOld = ibanNorm(((org.employees || []).find(x => x.id === f.id) || {}).iban), empNew = ibanNorm(patch.iban);
    const empReq = empNew && empNew !== empOld; if (empReq) patch.iban = empOld;
    // v56.130 (أثر تدقيقي): كل حقل تغيّر بقيمته قبل وبعد — لا الأساسي الجديد وحده
    const prevE = (org.employees || []).find(x => x.id === f.id) || {};
    // v56.130 (قرار المالك): مع «تعديل الراتب يتطلب شخصًا آخر» تُحفظ مبالغ الراتب طلبًا معلّقًا، وباقي الحقول مباشرة
    const salKeys = sodOn(org, 'salary') ? SAL_KEYS.filter(k => Number(prevE[k] || 0) !== Number(patch[k] || 0)) : [];
    const salReq = salKeys.length ? { id: 'sr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), empId: f.id, name: f.name, patch: Object.fromEntries(salKeys.map(k => [k, patch[k]])), old: Object.fromEntries(salKeys.map(k => [k, Number(prevE[k] || 0)])), by: me.name, byId: me.id || '', at: new Date().toISOString() } : null;
    if (salReq) salKeys.forEach(k => { patch[k] = Number(prevE[k] || 0); });
    const chg = Object.keys(patch).filter(k => k !== 'iban' && String(prevE[k] ?? '') !== String(patch[k] ?? '')).map(k => k + ': ' + (prevE[k] ?? '—') + ' ← ' + (patch[k] ?? '—'))
      .concat(salReq ? salKeys.map(k => k + ': ' + salReq.old[k] + ' ← ' + salReq.patch[k] + ' (بانتظار الاعتماد)') : []);
    if (await commitOrg(d => ({ ...d, employees: (d.employees || []).map(x => x.id === f.id ? { ...x, ...patch } : x), ...(salReq ? { salaryReqs: [...(d.salaryReqs || []).filter(r => r.empId !== f.id), salReq] } : {}) }), {
      actionType: 'update', targetType: 'user_account', targetId: f.id,
      title: 'حدّث راتب/بدلات موظف', details: f.name + ' · أساسي ' + money(patch.baseSalary) + (chg.length ? ' · التغييرات: ' + chg.join('، ') : ' · بلا تغيير')
    }) === false) return;
    if (empReq) { const r = await requestIban(me, commitOrg, { ent: 'emp:' + f.id, name: f.name, iban: empOld }, empNew); setCompF(null); return say(r.ok ? 'حُفظ راتب ' + f.name + ' ✓ — وتغيير الآيبان أُرسل للاعتماد (يعتمده شخص آخر من المالية/الإدارة)' : (r.msg || 'تعذّر طلب الآيبان'), r.ok ? undefined : 'no'); }
    if (salReq) { setCompF(null); return say('حُفظت بيانات ' + f.name + ' — وتعديل الراتب أُرسل للاعتماد (يعتمده مسؤول آخر) ✓'); }
    setCompF(null); say('حُفظ راتب ' + f.name + ' ✓');
  };
  // v56.130: اعتماد/رفض طلب تعديل الراتب — من مسؤول غير مقدّم الطلب، وعلى القيم نفسها التي قُدّم عليها
  const salDecide = async (r, ok) => {
    if (!ROLES[me.role]?.admin) return say('اعتماد تعديل الراتب لمسؤول النظام', 'no');
    if (r.byId ? r.byId === me.id : r.by === me.name) return say('لا تعتمد طلبًا قدّمته — يعتمده مسؤول آخر', 'no');
    let stale = false;
    if (await commitOrg(d => { const e = (d.employees || []).find(x => x.id === r.empId); const live = (d.salaryReqs || []).some(x => x.id === r.id);
      stale = !live || !e || (ok && Object.keys(r.old).some(k => Number(e[k] || 0) !== Number(r.old[k])));
      if (stale) return d;
      return { ...d, salaryReqs: (d.salaryReqs || []).filter(x => x.id !== r.id), employees: ok ? d.employees.map(x => x.id === r.empId ? { ...x, ...r.patch } : x) : d.employees }; },
      { actionType: 'update', targetType: 'user_account', targetId: r.empId, title: ok ? 'اعتمد تعديل راتب موظف' : 'رفض تعديل راتب موظف',
        details: r.name + ' · ' + Object.keys(r.patch).map(k => k + ': ' + r.old[k] + ' ← ' + r.patch[k]).join('، ') + ' · قدّمه ' + r.by }) === false) return;
    if (stale) return say('تغيّر الطلب أو راتب الموظف منذ تقديمه — لم يُطبَّق شيء؛ حدّث الشاشة', 'no');
    say((ok ? 'اعتُمد تعديل راتب ' : 'رُفض تعديل راتب ') + r.name + ' ✓');
  };
  const salReqs = org.salaryReqs || [];

  return (
    <div className="grid" style={{ gap: 14 }}>
      <PayNatWarn rows={rows} org={org} gosiOn={gosiOn} month={month} />
      <PayGosiSysWarn rows={rows} org={org} gosiOn={gosiOn} />
      {tkOn(org) && <TicketsCard org={org} ops={ops} me={me} commit={commit} say={say} />}   {/* v56.175 (PY-01) */}
      {salReqs.length > 0 && ROLES[me.role]?.admin && <div className="card" data-sal-reqs style={{ borderColor: 'var(--amber)' }}>
        <div className="card-t" style={{ marginBottom: 8 }}><ShieldCheck size={15} color="var(--brass)" />تعديلات رواتب بانتظار الاعتماد ({salReqs.length})</div>
        <table className="tb"><thead><tr><th>الموظف</th><th>التغيير</th><th>قدّمه</th><th></th></tr></thead>
          <tbody>{salReqs.map(r => <tr key={r.id}><td>{r.name}</td><td>{Object.keys(r.patch).map(k => <div key={k}>{SAL_AR[k] || k}: <span className="num">{money(r.old[k])}</span> ← <span className="num">{money(r.patch[k])}</span></div>)}</td><td>{r.by}</td>
            <td className="row" style={{ gap: 6 }}>{(r.byId ? r.byId !== me.id : r.by !== me.name) ? <><button className="btn sm pri" data-sal-ok onClick={() => salDecide(r, true)}><Check size={13} />اعتماد</button><button className="btn sm gh" data-sal-no onClick={() => salDecide(r, false)}>رفض</button></> : <span className="hint">يعتمده مسؤول آخر</span>}</td></tr>)}</tbody></table>
      </div>}
      {(myBranches || []).map(b => ({ b, why: attHold(b.id) })).filter(x => x.why).map(x => <div key={x.b.id} className="note" role="alert" data-pay-att-hold={x.b.id} style={{ borderColor: 'var(--rose)', color: 'var(--rose)', fontWeight: 700 }}><span data-noi18n>{x.b.name}</span>: {x.why}</div>)}
      {(() => { const R = ROLES[(me || {}).role] || {}; const U = lvUnpaidFor(ops, month, R.scope === 'all' || R.admin ? null : (myBranches || []).map(b => b.id)); return U.length > 0 && <div className="note" data-pay-unpaid style={{ borderColor: 'var(--amber)' }}>غياب بلا أجر في {month} (من التأخر عن المباشرة بعد استنفاد الرصيد) — راجعه وطبّق الخصم يدويًا إن انطبق، فلا خصم آلي: {U.map(x => x.employeeName + ' ' + x.daysInMonth + ' يوم هذا الشهر').join('، ')}</div>; })()}
      {/* شريط التطبيق — v9.5 */}
      <div className="abar">
        <div className="abar-id"><span className="abar-ic"><Wallet size={17} /></span>الرواتب والسلف<small>مسير الرواتب · السلف والخصومات</small></div>
        <div className="abar-sp" />
        <div className="abar-dd">
          <button className="btn sm" onClick={() => setRepOpen(o => !o)}><FileBarChart size={14} />{ui3On() ? 'طباعة وتصدير' : 'التقارير'}<ChevronDown size={13} /></button>
          {repOpen && (<>
            <div className="abar-back" onClick={() => setRepOpen(false)} />
            <div className="abar-menu">
              <div className="abar-hd">تقارير الرواتب</div>
              <button onClick={() => { setRepOpen(false); printMuster(); }}><Printer size={13} />مسير الرواتب الشهري</button>
            </div>
          </>)}
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div className="row">
          <input type="month" className="inp" style={{ width: 165 }} value={month} onChange={e => setMonth(e.target.value)} />
          <span className="badge b-dim">{emps.length} موظف</span>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {canPost && (accrualPosted
            ? <span className="badge b-mint"><Check size={11} />استحقاق {month} مُرحّل للدفتر</span>
            : <button className="btn" onClick={postAccrual} data-pay-accrual><Landmark size={14} />ترحيل استحقاق الشهر للدفتر</button>)}
          {canPost && !accrualPosted && autoC.payroll && autoC.payrollMode === 'post' && (review && !reviewStale
            ? <span className="badge b-mint" data-pay-reviewed title={'سجّلها ' + review.by + ' · ' + arDT(review.at)}><ShieldCheck size={11} />راجع المسير: {review.by}</span>
            : canApproveJe(me) && <button className="btn gh" onClick={markReview} data-pay-review data-stale={reviewStale ? '1' : undefined} title="شرط الترحيل التلقائي للاستحقاق"><ShieldCheck size={14} />{reviewStale ? 'تغيّر المسير — أعد المراجعة' : 'تمت مراجعة المسير'}</button>)}
          {canPost && (payGapPlus.length > 0 || payLoanX.length > 0) && <button className="btn" onClick={postSupp} data-pay-supp title={payGapMsg(month, payGap) || 'قسط قرض مثبّت أكبر من المتاح'}><Landmark size={14} /><span>تسوية الاستحقاق</span><span className="badge b-dim">{new Set([...payGapPlus, ...payLoanX].map(x => x.id)).size} موظف</span></button>}
          {canPost && !payoutPosted && (
            <select className="sel" style={{ width: 'auto' }} value={payFund} title="مصدر صرف الرواتب"
              onChange={e => setPayFund(e.target.value)}>
              <option value="1201">الصرف من البنك التجميعي</option>
              {branchBanks(org).map(bb => <option key={bb.code} value={bb.code}>الصرف من {bb.name}</option>)}
              <option value="1101">الصرف نقداً من الخزينة الرئيسية</option>
            </select>
          )}
          {canPost && (payoutPosted
            ? <span className="badge b-mint"><Check size={11} />صرف {month} مسجّل</span>
            : <button className="btn" disabled={!accrualPosted} onClick={postPayout}><Banknote size={14} />تسجيل صرف الرواتب</button>)}
          {fiOn && fiCanVoid(me.role) && (accrualPosted || payoutPosted) && <button className="btn gh" onClick={voidPayMonth} data-fi-paymonth title="الشهر كاملًا معًا — لا إلغاء لموظف واحد">إلغاء رواتب الشهر</button>}
          {canPost && payoutPosted && missingSlips > 0 && <button className="btn" onClick={issueSlips} title="لأشهر صُرفت قبل تفعيل التوقيع الإلكتروني"><Signature size={14} />إصدار قسائم الشهر للتوقيع ({missingSlips})</button>}
          {slipDocs.length > 0 && <span className={'badge ' + (slipSigned === slipDocs.length ? 'b-mint' : 'b-amber')} title="إقرارات استلام الراتب الموقَّعة إلكترونيًا"><Signature size={11} />التوقيعات {slipSigned}/{slipDocs.length}</span>}
          <button className="btn pri" onClick={() => setAdd(true)}><Plus size={15} />تسجيل سلفة أو خصم</button>
        </div>
      </div>

      <div className="grid g4">
        <Kpi label="إجمالي الاستحقاق (أساسي + بدلات)" value={money(totalGross)} icon={Wallet} color="#D9A83E" />
        <Kpi label="السلف والمسحوبات" value={money(sum(rows, r => r.draws))} icon={TrendingDown} color="#E0A458" />
        {gosiOn
          ? <Kpi label="التأمينات (موظف + عمل)" value={money(totalGosi)} sub={'استقطاع ' + money(totalGEmp) + ' · صاحب العمل ' + money(totalGEr)} icon={ShieldCheck} color="#5B93C4" />
          : <Kpi label="الخصومات والجزاءات" value={money(sum(rows, r => r.cuts))} icon={AlertTriangle} color="#D9544D" />}
        <Kpi label="صافي المستحق للصرف" value={money(totalNet)} sub={gosiOn ? 'بعد السلف والخصوم والتأمينات' : 'بعد السلف والخصوم'} icon={Banknote} color="#4FB286" />
      </div>

      {canPost && <GosiCfgCard org={org} commitOrg={commitOrg} say={say} />}
      {canPost && <PayNatCard org={org} commitOrg={commitOrg} say={say} isAdm={!!(ROLES[me.role] || {}).admin} />}
      {canPost && <PayNegCard org={org} commitOrg={commitOrg} say={say} isAdm={!!(ROLES[me.role] || {}).admin} />}

      <div className="card">
        <div className="card-t" style={{ marginBottom: 12 }}><Users size={15} color="var(--brass)" />كشف رواتب {month}</div>
        <div className="tw">
          <table className="tb">
            <thead><tr>
              <th>الموظف</th><th>الفرع</th><th style={{ textAlign: 'end' }}>الأساسي</th><th style={{ textAlign: 'end' }}>البدلات</th><th style={{ textAlign: 'end' }}>الإجمالي</th>
              <th style={{ textAlign: 'end' }}>سلف</th><th style={{ textAlign: 'end' }}>خصومات</th>{gosiOn && <th style={{ textAlign: 'end' }}>تأمينات</th>}<th style={{ textAlign: 'end' }}>الصافي</th><th>التوقيع</th><th></th>
            </tr></thead>
            <tbody>
              {rows.map(r => { const sd = slipDocOf(r.e.id); return (
                <tr key={r.e.id}>
                  <td>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{r.e.name}<span style={{ fontSize: 9.5, color: 'var(--faint)', marginInlineStart: 6 }}>{r.e.jobTitle}</span></div>
                    <div className="row" style={{ gap: 4, marginTop: 3 }}>
                      {r.flags > 0 && <span className="badge b-rose">{r.flags} سحبية غير مبررة</span>}
                      {gosiOn && r.e.gosiSubject && <span className="badge b-sky" style={{ fontSize: 9 }}>مشمول تأمينات</span>}
                    </div>
                  </td>
                  <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{org.branches.find(b => b.id === r.e.branchId)?.name}</td>
                  <td className="num" style={{ textAlign: 'end' }}>{money(r.e.baseSalary || 0)}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--dim)' }}>{r.allow ? money(r.allow) : '—'}</td>
                  <td className="num" style={{ textAlign: 'end', fontWeight: 600 }}>{money(r.gross)}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{r.draws ? money(r.draws) : '—'}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{r.cuts ? money(r.cuts) : '—'}</td>
                  {gosiOn && <td className="num" style={{ textAlign: 'end', color: 'var(--sky)' }}>{r.gEmp ? money(r.gEmp) : '—'}</td>}
                  <td className="num" style={{ textAlign: 'end', color: 'var(--mint)', fontWeight: 700 }}>{money(r.net)}</td>
                  <td>
                    {!sd && (payoutPosted && r.net > 0 ? <span className="badge b-dim" title="أصدرها من زر «إصدار قسائم الشهر للتوقيع»">لم تُصدر</span> : <span style={{ color: 'var(--faint)' }}>—</span>)}
                    {sd && sd.status === 'signed' && <span className="badge b-mint" title={'وُقِّع ' + arDT(sd.signedAt) + (sd.pinVerified ? ' · PIN' : ' · بحضور ' + sd.witnessName)}><Check size={11} />موقَّع</span>}
                    {sd && sd.status === 'pending' && <span className="badge b-amber">بانتظار التوقيع</span>}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 5, justifyContent: 'flex-end' }}>
                      {canPost && <button className="btn sm gh" onClick={() => setCompF({ id: r.e.id, name: r.e.name, baseSalary: String(r.e.baseSalary || 0), housingAllowance: String(r.e.housingAllowance || 0), transportAllowance: String(r.e.transportAllowance || 0), otherAllowance: String(r.e.otherAllowance || 0), gosiSubject: !!r.e.gosiSubject, nationality: r.e.nationality || '', hireDate: r.e.hireDate || '', iban: r.e.iban || '', idNumber: r.e.idNumber || r.e.iqamaNo || r.e.nationalId || '' })}>تعديل الراتب</button>}
                      {sd && sd.status === 'pending' && <button className="btn sm gh" onClick={() => setSignRow({ emp: r.e, doc: sd })} title="يوقّع الموظف هنا بحضورك (PIN أو شاهد)"><PenLine size={13} />توقيع الاستلام</button>}
                      <button className="btn sm gh" onClick={() => printPayslip(r)} title="قسيمة راتب"><Printer size={13} />قسيمة</button>
                    </div>
                  </td>
                </tr>
              ); })}
              {rows.length === 0 && <tr><td colSpan={gosiOn ? 11 : 10}><div className="empty">لا يوجد موظفون ضمن نطاقك.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {gosiOn && rows.some(r => r.gEmp > 0.004 || r.gEr > 0.004) && (
        <div className="card">
          <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />التأمينات الاجتماعية — للتحويل عن شهر {month}</div>
            <span className="badge b-brass">الإجمالي للتحويل: <b className="num">{money(totalGosi)}</b></span></div>
          <div className="tw" style={{ marginTop: 8 }}>
            <table className="tb">
              <thead><tr><th>الموظف</th><th style={{ textAlign: 'end' }}>وعاء التأمين</th><th style={{ textAlign: 'end' }}>حصة الموظف</th><th style={{ textAlign: 'end' }}>حصة صاحب العمل</th><th style={{ textAlign: 'end' }}>الإجمالي</th></tr></thead>
              <tbody>
                {rows.filter(r => r.gEmp > 0.004 || r.gEr > 0.004).map(r => (
                  <tr key={r.e.id}>
                    <td style={{ fontSize: 12.5 }}>{r.e.name}</td>
                    <td className="num" style={{ textAlign: 'end', color: 'var(--dim)' }} data-gosi-base>{money(r.gBase != null ? r.gBase : (r.e.gosiWage != null ? Number(r.e.gosiWage) || 0 : (r.e.baseSalary || 0) + (r.e.housingAllowance || 0)))}</td>
                    <td className="num" style={{ textAlign: 'end', color: 'var(--sky)' }}>{money(r.gEmp)}</td>
                    <td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{money(r.gEr)}</td>
                    <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(r2(r.gEmp + r.gEr))}</td>
                  </tr>
                ))}
                <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                  <td>الإجمالي</td><td /><td className="num" style={{ textAlign: 'end' }}>{money(totalGEmp)}</td><td className="num" style={{ textAlign: 'end' }}>{money(totalGEr)}</td><td className="num" style={{ textAlign: 'end' }}>{money(totalGosi)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="note" style={{ marginTop: 8 }}>حصة الموظف مُستقطعة من صافي راتبه، وحصة صاحب العمل مصروف على المنشأة — كلاهما التزام يُحوَّل للتأمينات (حساب 2202). يُرحَّل قيدهما تلقائيًا عند «تسجيل صرف الرواتب».</div>
        </div>
      )}

      <div className="card">
        <div className="card-t" style={{ marginBottom: 12 }}><Receipt size={15} color="var(--brass)" />حركة السلف والخصومات</div>
        <div className="tw">
          <table className="tb">
            <thead><tr><th>التاريخ</th><th>الموظف</th><th>النوع</th><th>المبلغ</th><th>السبب</th><th>سجّله</th>{fiOn && <th />}</tr></thead>
            <tbody>
              {scoped.advances.filter(a => a.month === month).sort((a, b) => b.date.localeCompare(a.date)).map(a => (
                <tr key={a.id}>
                  <td className="dt" style={{ whiteSpace: 'nowrap' }}>{arDate(a.date)}</td>
                  <td style={{ fontSize: 12 }}>{a.employeeName}</td>
                  <td><span className={'badge ' + (['advance', 'salary_draw'].includes(a.type) ? 'b-amber' : PAY_ADD_TYPES.includes(a.type) ? 'b-mint' : 'b-rose')}>
                    {{ overtime: 'عمل إضافي', advance: 'سلفة', salary_draw: 'مسحوبة', discount: 'خصم', absence_penalty: 'غياب', lateness_penalty: 'تأخير', bonus: 'مكافأة معتمدة', discipline_penalty: 'جزاء معتمد', unpaid_leave: 'إجازة بدون راتب', sick_leave_cut: 'خصم إجازة مرضية', other: 'أخرى' }[a.type] || a.type}
                  </span></td>
                  <td className="num">{money(a.amount)}</td>
                  <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{a.reason}</td>
                  <td style={{ fontSize: 11.5, color: 'var(--faint)' }}>{a.createdByName}</td>
                  {fiOn && <td>{fiAdvPaid(ops, a) ? <span style={{ whiteSpace: 'nowrap' }}><span style={{ fontSize: 10.5, color: 'var(--faint)' }} data-fi-adj-hint>{FI_ADJ_HINT}{['advance', 'salary_draw'].includes(a.type) ? ' — ' + FI_CASH_HINT : ''}</span>{canPay && <button className="btn sm gh" style={{ marginInlineStart: 6 }} onClick={() => setAdj({ a, dir: PAY_ADD_TYPES.includes(a.type) ? 'cut' : 'add', amount: '', reason: '' })} data-fi-adj>تسوية</button>}</span>
                    : fiHeld(org, ops, 'advances', a) ? <button className="btn sm gh" onClick={() => voidAdv(a)} data-fi-void-adv title="ثابتة بعد إنشائها — التصحيح بالإلغاء">{fiVoidLbl()}</button> : null}</td>}
                </tr>
              ))}
              {scoped.advances.filter(a => a.month === month).length === 0 &&
                <tr><td colSpan={fiOn ? 7 : 6}><div className="empty">لا حركات مسجلة لهذا الشهر.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <div className="card-t"><ShieldCheck size={15} color="var(--brass)" />الأجور والتسويات — حماية الأجور ونهاية الخدمة</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {eosCentral && !EOS.open && <button className="btn sm pri" onClick={() => setEosStart({ month: attToday().slice(0, 7), post: true })}>تفعيل مخصص نهاية الخدمة في الدفاتر</button>}
            {eosCentral && EOS.open && <button className="btn sm pri" disabled={EOS.months.has(month) || month < EOS.from || month > attToday().slice(0, 7)} onClick={postEos}>{EOS.months.has(month) ? 'مخصص ' + month + ' مُرحّل ✓' : 'ترحيل مخصص ' + month + ' (' + money(r2(sum(eosMonthLines, l => l.amt))) + ')'}</button>}
            {eosCentral && EOS.open && <button className="btn sm" onClick={() => setEosTu({ dc: '5203', why: '' })} data-eosb-recalc>إعادة احتساب المخصص</button>}
            {eosCentral && <button className="btn sm gh" onClick={() => setEosCfgF({ prov81: eosCfgV.prov81, method: eosCfgV.method, unpaidExclude: eosCfgV.unpaidExclude, unpaidGrace: eosCfgV.unpaidGrace == null ? '' : String(eosCfgV.unpaidGrace), wageParts: eosCfgV.wageParts })} data-eosb-cfg-open>إعدادات نهاية الخدمة</button>}
            {canPay && <button className="btn sm" onClick={exportWPS}><Download size={13} />ملف حماية الأجور (WPS)</button>}
          </div>
        </div>
        {EOS.open && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <span className="badge b-mint">المخصص مُفعّل من {EOS.from}</span>
          <span className={'badge ' + (eosCfgV.prov81 ? 'b-sky' : 'b-dim')} data-eosb-prov-badge>{eosCfgV.prov81 ? 'المخصص بالمحرك المصحَّح (v56.81)' : 'المخصص بالحساب القديم'}</span>
          <span className="badge b-dim">رصيد المخصص في الدفاتر: <span className="num">{money(eosTotalBal)}</span></span>
          {eosPending.length > 0 && <span className="badge b-amber">أشهر لم تُرحَّل: {eosPending.join('، ')} — اختر الشهر من أعلى الصفحة ثم رحّله</span>}
        </div>}
        {EOS.open && eosCfgV.prov81 && eosCentral && <EosNote org={org} ops={ops} />}
        <div className="tw">
          <table className="tb">
            <thead><tr><th>الموظف</th><th>تاريخ التعيين</th><th>مدة الخدمة</th><th style={{ textAlign: 'end' }}>الأجر الشهري</th>{EOS.open && <th style={{ textAlign: 'end' }}>المخصص المسجّل</th>}<th style={{ textAlign: 'end' }}>مكافأة نهاية الخدمة (لو انتهت اليوم)</th><th /></tr></thead>
            <tbody>
              {emps.map(e => { const wage = empGrossOf(e); const cN = e.hireDate ? eosNow(e) : null; const full = cN && cN.ok ? cN.full : 0; return (
                <tr key={e.id}>
                  <td style={{ fontWeight: 600, fontSize: 12.5 }}>{e.name}</td>
                  <td className="dt" style={{ fontSize: 12 }}>{e.hireDate ? arDate(e.hireDate) : <span style={{ color: 'var(--amber)' }}>غير محدّد</span>}</td>
                  <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{cN && cN.ok ? eosbYmdTxt(cN.service) : '—'}</td>
                  <td className="num" style={{ textAlign: 'end' }}>{money(wage)}</td>
                  {EOS.open && <td className="num" style={{ textAlign: 'end', color: 'var(--dim)' }}>{EOS.paid[e.id] ? <span className="badge b-mint">صُرفت</span> : money(EOS.bal[e.id] || 0)}</td>}
                  <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{e.hireDate ? money(full) : '—'}</td>
                  <td><button className="btn sm gh" onClick={() => { const lb = eosLeaveDaysAt(org, ops, e, attToday()); setEosF({ id: e.id, reason: 'termination', endDate: attToday(), eventDate: '', variable: '', dedAmt: '', dedNote: '', leaveAuto: true, leaveDays: lb > 0 ? String(lb) : '' }); }} data-eosb-open={e.id}>تسوية</button></td>
                </tr>
              ); })}
              {emps.length === 0 && <tr><td colSpan={7}><div className="empty">لا موظفون في نطاقك.</div></td></tr>}
              {emps.length > 0 && (() => { const tot = r2(sum(emps, e => { const c = e.hireDate ? eosNow(e) : null; return c && c.ok ? c.full : 0; })); return (
                <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                  <td colSpan={EOS.open ? 5 : 4}>مخصّص نهاية الخدمة التقديري (لو انتهت خدمة الجميع اليوم)</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(tot)}</td><td />
                </tr>
              ); })()}
            </tbody>
          </table>
        </div>
        <InfoNote t="حماية الأجور ونهاية الخدمة" className="note" style={{ marginTop: 10 }}>ملف حماية الأجور (WPS) يُصدَّر CSV من مسير الشهر — أكمِل الآيبان ورقم الهوية لكل موظف من «تعديل الراتب». مكافأة نهاية الخدمة وفق نظام العمل السعودي (م84: نصف شهر لكل سنة في الخمس الأولى، وشهر كامل لما بعدها، وأجزاء السنة بنسبتها). أضِف تاريخ التعيين ليظهر حسابها. اضغط «تسوية» لمخالصة مفصّلة بسبب الانتهاء وبدل الإجازة.</InfoNote>
      </div>

      {adj && <Modal title={'تسوية بند شهر ' + adj.a.month + ' في مسير ' + fiAdjMonth(ops, adj.a.month)} onClose={() => setAdj(null)}>
        <InfoNote t="حماية الأجور ونهاية الخدمة" className="note" style={{ marginBottom: 8 }}>البند الأصلي يبقى كما هو (صُرفت رواتب شهره). التسوية بند جديد في مسير أول شهر غير مصروف يحمل مرجع الأصل.</InfoNote>
        <Field label="نوع التسوية"><select className="sel" value={adj.dir} onChange={e => setAdj(f => ({ ...f, dir: e.target.value }))} data-fi-adj-dir>
          <option value="add">إضافة للموظف (مكافأة)</option><option value="cut">خصم من الموظف</option></select></Field>
        <Field label="المبلغ"><input className="inp" inputMode="decimal" value={adj.amount} onChange={e => setAdj(f => ({ ...f, amount: e.target.value }))} data-fi-adj-amt /></Field>
        <Field label="السبب"><input className="inp" value={adj.reason} onChange={e => setAdj(f => ({ ...f, reason: e.target.value }))} data-fi-adj-why /></Field>
        <button className="btn pri" onClick={saveAdj} data-fi-adj-save>حفظ التسوية</button>
      </Modal>}
      {add && <AdvanceForm emps={emps} org={org} ops={ops} me={me} commit={commit} say={say} onClose={() => setAdd(false)} />}
      {signRow && <SignDocsModal org={org} ops={ops} me={me} emp={signRow.emp} docs={[signRow.doc]} onClose={() => setSignRow(null)} commit={commit} say={say} via="central" />}

      {eosStart && (() => { const m = eosStart.month || ''; const prevD = /^\d{4}-\d{2}$/.test(m) ? isoD(new Date(Date.parse(m + '-01T12:00:00') - 86400000)) : '';
        const X = eosCtx(org, ops); const tot = prevD ? r2(sum(org.employees || [], e => (e.hireDate && e.hireDate <= prevD) ? eosCumAt(e, prevD, X) : 0)) : 0;
        const noHire = (org.employees || []).filter(e => e.isActive !== false && !e.hireDate).length;
        return (
        <Modal title="تفعيل مخصص نهاية الخدمة" icon={ShieldCheck} onClose={() => setEosStart(null)}
          foot={<><button className="btn gh" onClick={() => setEosStart(null)}>إلغاء</button><button className="btn pri" onClick={startEos}><Check size={14} />تفعيل</button></>}>
          <Field label="بداية المخصص (شهر)"><input type="month" className="inp" value={m} onChange={e => setEosStart(f => ({ ...f, month: e.target.value }))} /></Field>
          <div className="mono-b" style={{ margin: '6px 0' }}><span style={{ fontSize: 12 }}>المتراكم حتى {prevD || '—'}</span><span className="num">{money(tot)}</span></div>
          <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '6px 0' }}>
            <input type="radio" checked={!!eosStart.post} onChange={() => setEosStart(f => ({ ...f, post: true }))} />قيّد المتراكم الآن: من ح/ الأرباح المبقاة إلى ح/ مخصص نهاية الخدمة
          </label>
          <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '6px 0' }}>
            <input type="radio" checked={!eosStart.post} onChange={() => setEosStart(f => ({ ...f, post: false }))} />المتراكم مسجّل مسبقًا في الأرصدة الافتتاحية (حساب 2203) — لا تُنشئ قيدًا
          </label>
          {noHire > 0 && <div className="note" style={{ color: 'var(--amber)' }}>⚠ {noHire} موظف بلا تاريخ تعيين — لن يُحتسب لهم مخصص حتى يُضاف من «تعديل الراتب».</div>}
          <InfoNote t="تفعيل مخصص نهاية الخدمة" className="note">بعد التفعيل: رحّل كل شهر من زر «ترحيل مخصص الشهر» (من ح/ مصروف نهاية الخدمة إلى ح/ المخصص بالفرق). عند انتهاء خدمة موظف سجّل الصرف من «تسوية» فيُستخدم مخصصه.</InfoNote>
        </Modal>); })()}

      {eosF && (() => {
        const emp = emps.find(e => e.id === eosF.id); if (!emp) return null;
        const num = (v) => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
        const leaveDays = num(eosF.leaveDays);
        // v56.81: التفصيل من المحرك الموحّد — السبب والمدة والأجر والإجازات بلا أجر والمستحقات والخصومات
        const c = eosSettle(org, ops, { emp, endDate: eosF.endDate, reason: eosF.reason, eventDate: eosF.eventDate, leaveDays, variablePay: num(eosF.variable),
          agreed: eosF.reason === 'mutual' && String(eosF.agreedAmt || '') !== '' ? { amt: num(eosF.agreedAmt), ref: eosF.agreedRef || '' } : null,
          deductions: num(eosF.dedAmt) > 0 ? [{ ar: (eosF.dedNote || '').trim() || 'خصم نظامي من المستحقات (م92)', amt: num(eosF.dedAmt) }] : [] });
        const legacy = emp.hireDate && /^\d{4}-\d{2}-\d{2}$/.test(eosF.endDate || '') ? eosLegacySettle(emp, eosF.endDate, eosF.reason) : null;
        const calc = c.ok ? { c, endDate: eosF.endDate, reason: c.reason.key, years: c.service.years, wage: c.wage, full: c.full, entitled: c.statutory, leaveDays, leavePay: c.leavePay, dedTot: c.dedTot, total: c.net } : null;
        const R = EOSB_REASONS.find(x => x.key === eosF.reason) || EOSB_REASONS[0];
        return (
          <Modal title={'تسوية نهاية الخدمة — ' + emp.name} icon={ShieldCheck} onClose={() => setEosF(null)}
            foot={<><button className="btn gh" onClick={() => setEosF(null)}>إغلاق</button><button className="btn" disabled={!calc} onClick={() => printEOSlip(emp, calc)} data-eosb-print><Printer size={14} />طباعة المخالصة</button>
              {eosCentral && EOS.open && !EOS.paid[emp.id] && calc && <button className="btn pri" onClick={() => payEos(emp, calc, eosF)}><Check size={14} />تسجيل الصرف وإنهاء الخدمة</button>}</>}>
            {!emp.hireDate ? <div className="note">أضف «تاريخ التعيين» لهذا الموظف من «تعديل الراتب» أولًا لحساب المدة والمكافأة.</div> : <>
              <div className="grid g2">
                <Field label="سبب انتهاء الخدمة">
                  <select className="inp" value={eosF.reason} onChange={e => setEosF(f => ({ ...f, reason: e.target.value }))} data-eosb-reason>
                    {EOSB_REASONS.map(x => <option key={x.key} value={x.key}>{x.ar}</option>)}
                  </select>
                </Field>
                <Field label="آخر يوم خدمة (يُحتسب ضمن المدة)"><input className="inp" type="date" value={eosF.endDate} onChange={e => { const v = e.target.value; setEosF(f => { if (!f.leaveAuto) return { ...f, endDate: v }; const lb = eosLeaveDaysAt(org, ops, emp, v); return { ...f, endDate: v, leaveDays: lb > 0 ? String(lb) : '' }; }); }} data-eosb-end /></Field>
                {R.agreed && <Field label="المبلغ المتفق عليه في اتفاق الإنهاء (اختياري — يحل محل المحسوب)"><input className="inp n" inputMode="decimal" value={eosF.agreedAmt || ''} onChange={e => setEosF(f => ({ ...f, agreedAmt: e.target.value.replace(/[^\d.]/g, '') }))} data-eosb-agreed /></Field>}
                {R.agreed && String(eosF.agreedAmt || '') !== '' && <Field label="مرجع مستند الاتفاق (إلزامي)"><input className="inp" value={eosF.agreedRef || ''} onChange={e => setEosF(f => ({ ...f, agreedRef: e.target.value.slice(0, 80) }))} data-eosb-agreed-ref /></Field>}
                {R.basis === 'art87' && <Field label={R.ev === 'marriageMonths' ? 'تاريخ عقد الزواج' : 'تاريخ الوضع'}><input className="inp" type="date" value={eosF.eventDate || ''} onChange={e => setEosF(f => ({ ...f, eventDate: e.target.value }))} data-eosb-event /></Field>}
                <Field label={eosF.leaveAuto ? 'رصيد الإجازة في تاريخ انتهاء الخدمة (يُحدَّث مع التاريخ)' : 'أيام إجازة متبقية (معدّلة يدويًا)'}><input className="inp n" inputMode="decimal" value={eosF.leaveDays} onChange={e => setEosF(f => ({ ...f, leaveAuto: false, leaveDays: e.target.value.replace(/[^\d.]/g, '') }))} data-eosb-leave /></Field>
                <Field label="متوسط العمولات/الأجر المتغير الشهري (اختياري)"><input className="inp n" inputMode="decimal" value={eosF.variable || ''} onChange={e => setEosF(f => ({ ...f, variable: e.target.value.replace(/[^\d.]/g, '') }))} data-eosb-var /></Field>
                <Field label="خصم نظامي من المستحقات (اختياري)"><input className="inp n" inputMode="decimal" value={eosF.dedAmt || ''} onChange={e => setEosF(f => ({ ...f, dedAmt: e.target.value.replace(/[^\d.]/g, '') }))} data-eosb-ded /></Field>
                {num(eosF.dedAmt) > 0 && <Field label="بيان الخصم"><input className="inp" value={eosF.dedNote || ''} onChange={e => setEosF(f => ({ ...f, dedNote: e.target.value.slice(0, 80) }))} /></Field>}
              </div>
              <EosBreakdown c={c} legacy={legacy} />
              {(() => { const AG = eosAgreeState(ops, emp.id, c, org); if (!AG.need) return null;
                const reqA = async () => { const rec = { id: uid('eag'), kind: 'eos_agree', empId: emp.id, name: emp.name, branchId: emp.branchId || '', reason: 'mutual', endDate: c.endDate, amt: c.agreed.amt, ref: c.agreed.ref, computed: c.computed, by: me.id, byName: me.name, at: nowISO() };
                  const ok = await commit(d => ({ ...d, ledgerEntries: [rec, ...(d.ledgerEntries || [])] }), { actionType: 'create', targetType: 'daily_closing', targetId: 'eos-agree-' + emp.id, title: 'طلب اعتماد مبلغ اتفاق إنهاء أقل من المكافأة النظامية', details: emp.name + ' · ' + money(c.agreed.amt) + ' بدل ' + money(c.computed) + ' (مرجع: ' + c.agreed.ref + ')' });
                  if (ok) say('أُرسل الطلب — يعتمده شخص آخر من المالية أو الإدارة العليا أو مسؤول النظام ✓'); };
                const apA = async () => { if (!eosAgreeCanApprove(me, AG.req)) return; const rec = { id: uid('eag'), kind: 'eos_agree_ok', reqId: AG.req.id, empId: emp.id, by: me.id, byName: me.name, role: me.role, at: nowISO() };
                  const ok = await commit(d => ({ ...d, ledgerEntries: [rec, ...(d.ledgerEntries || [])] }), { actionType: 'approve', targetType: 'daily_closing', targetId: 'eos-agree-' + emp.id, title: 'اعتماد مبلغ اتفاق إنهاء أقل من المكافأة النظامية', details: emp.name + ' · ' + money(AG.req.amt) + ' بدل ' + money(AG.req.computed) + ' (مرجع: ' + AG.req.ref + ') · طلبه ' + (AG.req.byName || '') });
                  if (ok) say('اعتُمد المبلغ المتفق عليه ✓'); };
                return <div className="note" data-eosb-agree style={{ marginTop: 8, color: AG.ok ? undefined : 'var(--amber)' }}>
                  {AG.ok ? <span data-eosb-agree-ok>اعتُمد المبلغ المتفق عليه اعتمادًا ثانيًا — {AG.appr.byName}</span>
                    : !AG.req ? <><span>المبلغ المتفق عليه يختلف عن المكافأة النظامية — يحتاج اعتمادًا ثانيًا (المالية أو الإدارة العليا أو مسؤول النظام، غير من أدخله) قبل تسجيل الصرف.</span> <button className="btn sm" onClick={reqA} data-eosb-agree-req>طلب الاعتماد</button></>
                    : eosAgreeCanApprove(me, AG.req) ? <><span>طلب اعتماد مبلغ الاتفاق من {AG.req.byName}</span> <button className="btn sm pri" onClick={apA} data-eosb-agree-ap>اعتماد المبلغ المتفق عليه</button></>
                    : <span data-eosb-agree-wait>بانتظار اعتماد شخص آخر من المالية أو الإدارة العليا أو مسؤول النظام</span>}
                </div>; })()}
              {calc && <div className="row" style={{ justifyContent: 'space-between', fontWeight: 900, fontSize: 14, marginTop: 6 }} data-eosb-total><span>إجمالي المخالصة</span><b className="num" style={{ color: 'var(--brass-t)' }}>{money(calc.total)}</b></div>}
              {calc && !EOS.paid[emp.id] && (() => { const lr = loanRemaining(ops, emp.id).total; if (!(lr > 0.004)) return null; const ld = r2(Math.min(lr, calc.total));
                return <div className="note" data-eosb-loan style={{ marginTop: 6 }}>يُخصم باقي قرض الموظف <b className="num">{money(ld)}</b> — الصافي المصروف <b className="num">{money(r2(calc.total - ld))}</b>{lr - ld > 0.004 ? <span style={{ color: 'var(--amber)' }}> · يبقى {money(r2(lr - ld))} لا تغطيه المخالصة (يُحصَّل بسند قبض مرتبط بالقرض)</span> : null}</div>; })()}
              {eosCentral && EOS.open && !EOS.paid[emp.id] && <div className="grid g2" style={{ marginTop: 10 }}>
                <Field label="تاريخ الصرف"><input className="inp" type="date" value={eosF.payDate || attToday()} onChange={e => setEosF(f => ({ ...f, payDate: e.target.value }))} /></Field>
                <Field label="مصدر الصرف"><select className="sel" value={eosF.fund || '1201'} onChange={e => setEosF(f => ({ ...f, fund: e.target.value }))}>
                  <option value="1201">البنك التجميعي</option>{branchBanks(org).map(bb => <option key={bb.code} value={bb.code}>{bb.name}</option>)}<option value="1101">نقدًا من الخزينة الرئيسية</option></select></Field>
                <div className="note" style={{ gridColumn: 'span 2' }}>المسجّل في المخصص لهذا الموظف: <b className="num">{money(EOS.bal[emp.id] || 0)}</b> — يُستكمل حتى تاريخ الانتهاء ثم يُستخدم في الصرف، وأي فرق (كالاستقالة قبل سنتين) يُرد لحساب المصروف.</div>
              </div>}
              {EOS.paid[emp.id] && <div className="note" style={{ marginTop: 8 }}>صُرفت مخالصة هذا الموظف بتاريخ {EOS.paid[emp.id].date}.</div>}
            </>}
          </Modal>
        );
      })()}

      {eosTu && (() => {
        const P = eosTrueUpPlan(org, ops);
        const tuDc = eosTu.dc || '5203', tuWhy = (eosTu.why || '').trim();
        const canRec = eosCentral && eosCfgV.prov81 && P.lines.length > 0 && !periodLocked(org, attToday()) && (tuDc === '5203' || tuWhy.length >= 5);
        const recTu = async () => {
          if (!canRec) return;
          if (!window.confirm('تسجيل قيد إعادة احتساب مخصص نهاية الخدمة حتى ' + P.asOf + ' بمبلغ ' + money(P.total) + ' (' + P.lines.length + ' موظف)؟\nالقيود المرحّلة لا تتغير؛ هذا قيد تسوية جديد بتاريخ اليوم.')) return;
          const rec = { id: uid('eos'), kind: 'eos_accrual', month: attToday().slice(0, 7) + '~trueup', date: attToday(), asOf: P.asOf, lines: P.lines.map(l => ({ empId: l.empId, name: l.name, branchId: l.branchId, cum: l.req, amt: l.amt })), total: P.total, trueUp: true, eng: 'v81', dc: tuDc, ...(tuDc === '3201' ? { dcWhy: tuWhy.slice(0, 200) } : {}), by: me.name, at: nowISO() };
          const ok = await commit(d => ({ ...d, ledgerEntries: [rec, ...(d.ledgerEntries || [])] }), { actionType: 'create', targetType: 'daily_closing', targetId: 'eos-trueup-' + P.asOf, need: 'post', title: 'إعادة احتساب مخصص نهاية الخدمة (v56.81)', details: P.asOf + ' · ' + P.lines.length + ' موظف · ' + money(P.total) + ' · مدين ' + tuDc + (tuDc === '3201' ? ' — ' + tuWhy : '') });
          if (ok) { setEosTu(false); say('سُجّل قيد إعادة احتساب المخصص ✓'); }
        };
        return (
          <Modal title="إعادة احتساب مخصص نهاية الخدمة" icon={ShieldCheck} onClose={() => setEosTu(false)}
            foot={<><button className="btn gh" onClick={() => setEosTu(false)}>إغلاق</button>{eosCentral && <button className="btn pri" disabled={!canRec} onClick={recTu} data-eosb-tu-rec><Check size={14} />تسجيل قيد التسوية المقترح</button>}</>}>
            <div data-eosb-tu>
              <div className="note">مقترح للمراجعة فقط: المخصص المطلوب بالمحرك المصحَّح حتى آخر شهر مُرحَّل مقابل الرصيد المسجّل. القيود المرحّلة لا تُمس؛ والتسوية إن اعتُمدت قيد جديد في الفترة المفتوحة (مدين مصروف نهاية الخدمة 5203 / دائن المخصص 2203).</div>
              <div className="mono-b" style={{ margin: '6px 0' }}><span style={{ fontSize: 12 }}>حتى تاريخ</span><span className="num">{P.asOf || '—'}</span></div>
              <div className="tw"><table className="tb" style={{ fontSize: 12 }}>
                <thead><tr><th>الموظف</th><th style={{ textAlign: 'end' }}>المسجّل</th><th style={{ textAlign: 'end' }}>بالحساب القديم</th><th style={{ textAlign: 'end' }}>المطلوب (المصحَّح)</th><th style={{ textAlign: 'end' }}>التسوية المقترحة</th></tr></thead>
                <tbody>{P.lines.map(l => <tr key={l.empId} data-eosb-tu-row={l.empId}><td>{l.name}</td><td className="num" style={{ textAlign: 'end' }}>{money(l.bal)}</td><td className="num" style={{ textAlign: 'end' }}>{money(l.legacy)}</td><td className="num" style={{ textAlign: 'end' }}>{money(l.req)}</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(l.amt)}</td></tr>)}
                  {P.lines.length === 0 && <tr><td colSpan={5}><div className="empty">لا فرق — الرصيد المسجّل يطابق المحرك المصحَّح.</div></td></tr>}
                  {P.lines.length > 0 && <tr style={{ fontWeight: 800 }}><td colSpan={4}>إجمالي التسوية المقترحة</td><td className="num" style={{ textAlign: 'end' }} data-eosb-tu-total>{money(P.total)}</td></tr>}</tbody></table></div>
              {P.lines.length > 0 && <div className="grid g2" style={{ marginTop: 8 }}>
                <Field label="الطرف المدين للتسوية"><select className="sel" value={tuDc} onChange={e => setEosTu(x => ({ ...x, dc: e.target.value }))} data-eosb-tu-dc>
                  <option value="5203">5203 مصروف نهاية الخدمة (تصحيح خطأ غير جوهري في الفترة الحالية — الافتراضي)</option><option value="3201">3201 الأرباح المبقاة (تصحيح خطأ جوهري لفترات سابقة)</option></select></Field>
                {tuDc === '3201' && <Field label="سبب اعتباره خطأً جوهريًا لفترات سابقة (إلزامي)"><input className="inp" value={eosTu.why || ''} onChange={e => setEosTu(x => ({ ...x, why: e.target.value.slice(0, 200) }))} data-eosb-tu-why /></Field>}
              </div>}
              <div className="note" data-eosb-tu-disc>إفصاح: التسوية ناتجة عن تصحيح طريقة احتساب المكافأة (v56.81: المدة الشاملة بالتقويم بدل القسمة على 365.25). الافتراضي مصروف الفترة الحالية (تصحيح خطأ غير جوهري)؛ وتحميلها على الأرباح المبقاة يُختار صراحةً مع سبب إن كان الخطأ جوهريًا لفترات سابقة (المعيار الدولي للمنشآت الصغيرة والمتوسطة، القسم 10، الفقرات 10.19–10.21) ويُفصح عنه في القوائم.</div>
              {!eosCfgV.prov81 && <div className="note" style={{ color: 'var(--amber)' }}>المخصص يُحسب بالطريقة القديمة — التسجيل متاح بعد تفعيل «المخصص بالمحرك المصحَّح» من إعدادات نهاية الخدمة (يحتاج موافقة المالك).</div>}
              <InfoNote t="إعادة احتساب مخصص نهاية الخدمة" className="note">معالجة التسوية (مصروف الفترة أو الأرباح المبقاة إن كان التصحيح جوهريًا لفترات سابقة) قرار محاسبي يعتمده المالك.</InfoNote>
            </div>
          </Modal>);
      })()}

      {eosCfgF && (() => {
        const f = eosCfgF; const isAdm = me.role === 'system_admin';   // v56.81 (المراجعة الأمنية): التعديل لمسؤول النظام وحده (كقاعدة كتابة مستند المنشأة)
        const save = async () => {
          if (!isAdm) return;
          const g = String(f.unpaidGrace).trim(); if (g !== '' && !(/^\d{1,3}$/.test(g))) return say('أيام الإجازة بلا أجر المحتسبة رقم صحيح', 'no');
          const nx = { prov81: !!f.prov81, method: f.method, unpaidExclude: !!f.unpaidExclude, unpaidGrace: g !== '' ? Number(g) : null, wageParts: f.wageParts, at: nowISO(), by: me.name };
          if (eosCfgV.prov81 && !nx.prov81) { const B = eosProvOffBlock(org, ops);
            if (B.blocked) return say('لا يُوقف المحرك المصحَّح بعد الترحيل به (' + B.n + ' ترحيل): الترحيل التالي بالحساب القديم سيعكس ' + money(-B.reversal) + ' من المخصص حتى ' + B.asOf + ' دون قرار. العودة للحساب القديم تحتاج قرار المالك وقيد عكس مستقل.', 'no'); }
          if (nx.prov81 !== eosCfgV.prov81 && !window.confirm(nx.prov81 ? 'تفعيل المخصص بالمحرك المصحَّح: الترحيلات القادمة تُحسب به (مع عرض الفرق وطلب التأكيد)، والقيود المرحّلة لا تتغير. متابعة؟' : 'إيقاف المحرك المصحَّح للمخصص والعودة للحساب القديم؟')) return;
          const ok = await commitOrg(o => ({ ...o, eosCfg: { ...((o && o.eosCfg) || {}), ...nx } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'eosCfg', title: 'إعدادات مكافأة نهاية الخدمة', details: (nx.prov81 ? 'المخصص بالمحرك المصحَّح' : 'المخصص بالحساب القديم') + ' · ' + nx.method + ' · ' + nx.wageParts.join('+') });
          if (ok) { setEosCfgF(null); say('حُفظت إعدادات نهاية الخدمة ✓'); }
        };
        return (
          <Modal title="إعدادات مكافأة نهاية الخدمة" icon={ShieldCheck} onClose={() => setEosCfgF(null)}
            foot={<><button className="btn gh" onClick={() => setEosCfgF(null)}>إغلاق</button>{isAdm && <button className="btn pri" onClick={save} data-eosb-cfg-save><Check size={14} />حفظ</button>}</>}>
            <div data-eosb-cfg style={{ fontSize: 12.5 }}>
              {!isAdm && <div className="note" data-eosb-cfg-ro>للاطلاع فقط — تعديل إعدادات نهاية الخدمة لمسؤول النظام وحده.</div>}
              <label className="row" style={{ gap: 7, cursor: 'pointer', margin: '6px 0' }}><input type="checkbox" disabled={!isAdm} checked={!!f.prov81} onChange={e => setEosCfgF(x => ({ ...x, prov81: e.target.checked }))} data-eosb-cfg-prov />المخصص الشهري بالمحرك المصحَّح (مطفأ افتراضيًا — يحتاج موافقة المالك)</label>
              <Field label="احتساب أجزاء السنة"><select className="sel" disabled={!isAdm} value={f.method} onChange={e => setEosCfgF(x => ({ ...x, method: e.target.value }))}>{EOSB_METHODS.map(m => <option key={m.k} value={m.k}>{m.ar}</option>)}</select></Field>
              {f.method === 'days365' && <div className="note" style={{ color: 'var(--amber)' }} data-eosb-cfg-warn>تنبيه: «الأيام ÷ 365» تحتسب السنوات الكبيسة أكثر من سنة (عشر سنوات تقويمية = 10.007 تقريبًا)، فتُغيّر النتيجة عند حدود المادة 85 (سنتان، خمس، عشر) بيوم أو يومين عن التقويم. الافتراضي التقويمي الدقيق؛ لا تختر هذه الطريقة إلا بتأكيد نظامي.</div>}
              <label className="row" style={{ gap: 7, cursor: 'pointer', margin: '6px 0' }}><input type="checkbox" disabled={!isAdm} checked={!!f.unpaidExclude} onChange={e => setEosCfgF(x => ({ ...x, unpaidExclude: e.target.checked }))} />استبعاد الإجازة بلا أجر من مدة الخدمة فيما زاد على الأيام المحتسبة (م116)</label>
              <Field label="الأيام المحتسبة من كل إجازة بلا أجر (فارغ = 20 وفق م116)"><input className="inp n" disabled={!isAdm} value={f.unpaidGrace} onChange={e => setEosCfgF(x => ({ ...x, unpaidGrace: e.target.value.replace(/[^\d]/g, '').slice(0, 3) }))} /></Field>
              <div style={{ margin: '8px 0 4px', fontWeight: 700 }}>مكوّنات الأجر الأخير (م2 الأجر الفعلي)</div>
              {EOSB_WAGE_PARTS.map(p => <label key={p.k} className="row" style={{ gap: 7, cursor: 'pointer', margin: '3px 0' }}><input type="checkbox" disabled={!isAdm || p.fixed} checked={f.wageParts.includes(p.k)} onChange={e => setEosCfgF(x => ({ ...x, wageParts: e.target.checked ? [...x.wageParts, p.k] : x.wageParts.filter(k => k !== p.k) }))} />{p.ar}</label>)}
              <InfoNote t="إعدادات مكافأة نهاية الخدمة" className="note">الافتراضي وفق النظام: كل البدلات الثابتة ضمن الأجر، وأجزاء السنة تقويميًا باليوم، واستبعاد ما زاد على 20 يومًا من الإجازة بلا أجر. هذه الخيارات تحتاج تأكيدًا نظاميًا قبل تغييرها.</InfoNote>
            </div>
          </Modal>);
      })()}

      {compF && (
        <Modal title={'راتب وبدلات — ' + compF.name} icon={Wallet} onClose={() => setCompF(null)}
          foot={<><button className="btn gh" onClick={() => setCompF(null)}>إلغاء</button>
            <button className="btn pri" onClick={saveComp}><Check size={14} />حفظ</button></>}>
          <div className="grid g2">
            <Field label="الراتب الأساسي"><input className="inp n" inputMode="decimal" value={compF.baseSalary} onChange={e => setCompF(f => ({ ...f, baseSalary: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="بدل السكن"><input className="inp n" inputMode="decimal" value={compF.housingAllowance} onChange={e => setCompF(f => ({ ...f, housingAllowance: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="بدل النقل"><input className="inp n" inputMode="decimal" value={compF.transportAllowance} onChange={e => setCompF(f => ({ ...f, transportAllowance: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="بدلات أخرى"><input className="inp n" inputMode="decimal" value={compF.otherAllowance} onChange={e => setCompF(f => ({ ...f, otherAllowance: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          </div>
          <div className="grid g2" style={{ marginTop: 8 }}>
            <Field label="الجنسية (لنِسبة التأمينات)"><select className="inp sel" value={compF.nationality || ''} onChange={e => setCompF(f => ({ ...f, nationality: e.target.value }))}><option value="">غير محدّد</option><option value="saudi">سعودي</option><option value="nonSaudi">غير سعودي</option></select></Field>
            <Field label="تاريخ التعيين (نهاية الخدمة + نظام التأمينات)"><input className="inp" type="date" value={compF.hireDate} onChange={e => setCompF(f => ({ ...f, hireDate: e.target.value }))} /></Field>
            <Field label="رقم الهوية/الإقامة (لحماية الأجور)"><input className="inp n" value={compF.idNumber} onChange={e => setCompF(f => ({ ...f, idNumber: e.target.value }))} /></Field>
            <Field label="الآيبان IBAN (لحماية الأجور)" style={{ gridColumn: '1 / -1' }}><input className="inp n" value={compF.iban} placeholder="SA00 0000 0000 0000 0000 0000" onChange={e => setCompF(f => ({ ...f, iban: e.target.value }))} /></Field>
          </div>
          <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer', marginTop: 8 }}>
            <input type="checkbox" checked={compF.gosiSubject} onChange={e => setCompF(f => ({ ...f, gosiSubject: e.target.checked }))} />
            مشمول بالتأمينات الاجتماعية (تُحتسب على الأساسي + السكن)
          </label>
          <div className="card" style={{ background: 'rgba(200,162,74,.05)', marginTop: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between', fontWeight: 800, fontSize: 13.5 }}>
              <span>إجمالي الاستحقاق الشهري</span>
              <b className="num">{money(r2((Number(compF.baseSalary) || 0) + (Number(compF.housingAllowance) || 0) + (Number(compF.transportAllowance) || 0) + (Number(compF.otherAllowance) || 0)))}</b>
            </div>
          </div>
          <div className="note">يُطبَّق على مسير هذا الشهر والأشهر القادمة. تعديل الراتب لا يغيّر أشهرًا سبق ترحيل استحقاقها.</div>
        </Modal>
      )}
    </div>
  );
}

/** v56.85 (IBM B0 — قرار المالك 2026-11-30): تنبيه بأسماء موظفي كشف الشهر بلا جنسية محدّدة (عرض فقط، يظهر دائمًا عند وجودهم).
 *  الجنسية غير المحدّدة تُعامَل اليوم في التأمينات بنِسَب السعودي وبلا سقف (gosiRatesFor) — لا تغيير في الحساب هنا. */
/** v56.185: سعوديون عُيّنوا من 3-7-2024 بلا نظام تأمينات محدّد — يُحسبون «جددًا» بتاريخ التعيين وقد يكون لهم اشتراك سابق (قديم).
 *  عرض فقط (قرار المالك: يبقى الحكم بتاريخ التعيين مع تنبيه حتى يُضبط الحقل من بطاقة الموظف). */
export function PayGosiSysWarn({ rows, org, gosiOn }) {
  if (!gosiOn) return null;
  const G = rows.filter(r => gosiSysAssumed(r.e, org.gosiCfg)); if (!G.length) return null;
  return (<div className="note" role="status" data-gosisys-warn style={{ borderColor: 'var(--amber)', lineHeight: 1.9 }}>
    <div className="row" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap', fontWeight: 700 }}><AlertTriangle size={15} color="var(--amber)" style={{ flexShrink: 0, marginTop: 5 }} /><span>{'نظام التأمينات غير محدّد لـ ' + G.length + ' موظف سعودي — يُحسبون «مشتركين جددًا» بتاريخ التعيين'}</span></div>
    <div style={{ fontSize: 12 }}>المشترك الجديد من لم يكن له اشتراك قبل 3-7-2024. إن كان للموظف اشتراك سابق عند جهة أخرى فهو «قديم» ونسبته أقل. حدّد النظام من «الموظفون ← تعديل» حسب منصة التأمينات.</div>
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{G.slice(0, 12).map(r => <span key={r.e.id} className="badge b-amber">{r.e.name}</span>)}{G.length > 12 && <span className="badge">+{G.length - 12}</span>}</div>
  </div>);
}

export function PayNatWarn({ rows, org, gosiOn, month }) {
  const G = payNatGaps(rows, { gosiOn }); if (!G.length) return null; const on = payNatBlockOn(org);
  return (<div className="note" role="status" data-paynat-warn style={{ borderColor: 'var(--amber)', lineHeight: 1.9 }}>
    <div className="row" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap', fontWeight: 700 }}><AlertTriangle size={15} color="var(--amber)" style={{ flexShrink: 0, marginTop: 5 }} /><span>{'موظفون بلا جنسية محدّدة في كشف ' + month + ': ' + G.length}</span></div>
    <div style={{ fontSize: 12 }}>الجنسية غير المحدّدة تُحسب لها التأمينات اليوم بنِسَب السعودي وبلا سقف للأجر الخاضع. اختر الجنسية من القائمة (سعودي أو غير سعودي) لكل موظف من «تعديل الراتب» — الجنسية المكتوبة نصًا لا تعرفها التأمينات.</div>
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }} data-paynat-list>
      {G.map(g => <span key={g.id} className={'badge ' + (g.gosi ? 'b-rose' : 'b-amber')} style={{ gap: 5, flexWrap: 'wrap', color: 'var(--txt)' }} data-paynat-emp={g.id}><span data-noi18n data-paynat-name>{g.name}</span>{g.raw && <><span aria-hidden="true">·</span><span data-paynat-raw>{'«' + g.raw + '» غير معروفة للتأمينات — اختر من القائمة'}</span></>}{g.gosi && <><span aria-hidden="true">·</span><span>مشمول بالتأمينات</span></>}</span>)}
    </div>
    <div style={{ fontSize: 11.5, marginTop: 4, color: 'var(--dim)' }} data-paynat-state>{on ? 'منع الترحيل مفعّل: لا يُرحَّل استحقاق الشهر حتى تُحدَّد الجنسية.' : 'منع الترحيل غير مفعّل — يفعّله مسؤول النظام من «منع ترحيل الرواتب بلا جنسية».'}</div>
  </div>);
}
/** v56.186 — مفتاح org.payrollCfg.blockNegNet (مطفأ افتراضيًا): منع ترحيل استحقاق أو صرف فيه صافي راتب سالب. التعديل لمسؤول النظام */
export function PayNegCard({ org, commitOrg, say, isAdm }) {
  const on = payNegBlockOn(org);
  const flip = async () => { if (!isAdm) return;
    const ok = await commitOrg(o => ({ ...o, payrollCfg: { ...(((o && o.payrollCfg) && typeof o.payrollCfg === 'object') ? o.payrollCfg : {}), blockNegNet: !on, at: nowISO() } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'payrollCfg', title: on ? 'أوقف منع ترحيل صافي راتب سالب' : 'فعّل منع ترحيل صافي راتب سالب', details: on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل' });
    if (ok !== false) say(on ? 'أُوقف المنع — يُرحَّل كما كان' : 'فُعّل المنع — لا يُرحَّل الشهر وفيه صافٍ سالب ✓'); };
  return (<div className="card" data-payneg-card>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />منع ترحيل صافي راتب سالب</div><span className={'badge ' + (on ? 'b-sky' : 'b-dim')} data-payneg-on>{on ? 'مفعّل' : 'غير مفعّل'}</span></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 8 }}>عند التفعيل لا يُرحَّل استحقاق الشهر ولا صرفه (يدويًا أو بالأتمتة) ما دام في الكشف موظف صافيه سالب. قيود الصافي السالب لا تظهر في الصرف، فتسقط معها سلفته وخصمه من الدفاتر. أقساط القروض لا تسبب صافيًا سالبًا لأنها تُحدّ بالمتاح.</div>
    {isAdm && <button className={'btn sm ' + (on ? 'gh' : 'pri')} style={{ minHeight: 44 }} onClick={flip} role="switch" aria-checked={on} aria-label="منع ترحيل صافي راتب سالب" data-payneg-toggle>{on ? 'إيقاف' : 'تفعيل'}</button>}
  </div>);
}

/** v56.85 — مفتاح org.payrollCfg.blockUnknownNat (مطفأ افتراضيًا): التعديل لمسؤول النظام وحده (كمستند المنشأة في القواعد)، والبقية يرون الحالة */
export function PayNatCard({ org, commitOrg, say, isAdm }) {
  const on = payNatBlockOn(org);
  const flip = async () => { if (!isAdm) return;
    const ok = await commitOrg(o => ({ ...o, payrollCfg: { ...(((o && o.payrollCfg) && typeof o.payrollCfg === 'object') ? o.payrollCfg : {}), blockUnknownNat: !on, at: nowISO() } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'payrollCfg', title: on ? 'أوقف منع ترحيل الرواتب بلا جنسية' : 'فعّل منع ترحيل الرواتب بلا جنسية', details: on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل' });
    if (ok !== false) say(on ? 'أُوقف المنع — يُرحَّل الاستحقاق كما كان مع بقاء التنبيه' : 'فُعّل المنع — لا يُرحَّل الاستحقاق حتى تُحدَّد الجنسية ✓'); };
  return (<div className="card" data-paynat-card>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />منع ترحيل الرواتب بلا جنسية</div><span className={'badge ' + (on ? 'b-sky' : 'b-dim')} data-paynat-on>{on ? 'مفعّل' : 'غير مفعّل'}</span></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 8 }}>عند التفعيل لا يُرحَّل استحقاق رواتب الشهر (يدويًا أو بالأتمتة) ما دام في الكشف موظف له استحقاق بلا جنسية محدّدة. لا يغيّر حساب التأمينات.</div>
    {isAdm && <button className={'btn sm ' + (on ? 'gh' : 'pri')} style={{ minHeight: 44 }} onClick={flip} role="switch" aria-checked={on} aria-label="منع ترحيل الرواتب بلا جنسية" data-paynat-toggle>{on ? 'إيقاف' : 'تفعيل'}</button>}
  </div>);
}

/** v56.74 — بطاقة إعداد التأمينات الاجتماعية (org.gosiCfg) مستخرجة كما هي لتُستعمل في الرواتب وفي «إعدادات التطبيق ← شؤون الموظفين» —
 *  المفتاح نفسه والحقول والافتراضيات والتدقيق أنفسها (لا تغيير في النسب ولا الحساب). */
export function GosiCfgCard({ org, commitOrg, say }) {
  const [gosiD, setGosiD] = useState(() => {
    const g = org.gosiCfg || {};
    return {
      enabled: !!g.enabled,
      empRate: String(g.empRate != null ? g.empRate : 9.75), erRate: String(g.erRate != null ? g.erRate : 11.75),
      saudiOldEmp: String(g.saudiOldEmp != null ? g.saudiOldEmp : (g.empRate != null ? g.empRate : 9.75)),
      saudiOldEr: String(g.saudiOldEr != null ? g.saudiOldEr : (g.erRate != null ? g.erRate : 11.75)),
      saudiNewEmp: String(g.saudiNewEmp != null ? g.saudiNewEmp : 10.75), saudiNewEr: String(g.saudiNewEr != null ? g.saudiNewEr : 12.75),
      nonSaudiEmp: String(g.nonSaudiEmp != null ? g.nonSaudiEmp : 0), nonSaudiEr: String(g.nonSaudiEr != null ? g.nonSaudiEr : 2),
      ceiling: String(g.ceiling != null ? g.ceiling : 45000), newAuto: gosiNewAuto(g), legalBase: g.legalBase === true,
    };
  });
  // v11.0 — حفظ إعداد التأمينات الاجتماعية
  const saveGosi = async () => {
    if (await commitOrg(d => ({ ...d, gosiCfg: {
      enabled: !!gosiD.enabled,
      empRate: Number(gosiD.saudiOldEmp) || 0, erRate: Number(gosiD.saudiOldEr) || 0,
      saudiOldEmp: Number(gosiD.saudiOldEmp) || 0, saudiOldEr: Number(gosiD.saudiOldEr) || 0,
      saudiNewEmp: Number(gosiD.saudiNewEmp) || 0, saudiNewEr: Number(gosiD.saudiNewEr) || 0, newAuto: !!gosiD.newAuto,
      nonSaudiEmp: Number(gosiD.nonSaudiEmp) || 0, nonSaudiEr: Number(gosiD.nonSaudiEr) || 0,
      ceiling: Number(gosiD.ceiling) || 45000, legalBase: !!gosiD.legalBase,
    } }), {
      actionType: 'update', targetType: 'year_end', targetId: 'gosi',
      title: gosiD.enabled ? 'فعّل/حدّث التأمينات الاجتماعية' : 'أوقف التأمينات الاجتماعية',
      details: gosiD.enabled ? ('سعودي قديم ' + gosiD.saudiOldEr + '% · جديد ' + gosiD.saudiNewEr + '% · غير سعودي ' + gosiD.nonSaudiEr + '%') : 'موقوفة'
    }) === false) return;
    say(gosiD.enabled ? 'حُفظ إعداد التأمينات — تُحتسب لكل موظف مشمول ✓' : 'أُوقفت التأمينات');
  };
  return (
    <div className="card" data-gosicfg>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={gosiD.enabled} onChange={e => setGosiD(s => ({ ...s, enabled: e.target.checked }))} />
          <ShieldCheck size={15} color="var(--brass)" />تفعيل التأمينات الاجتماعية (GOSI)
        </label>
        <button className="btn pri" onClick={saveGosi} disabled={!gosiD.enabled}><Check size={14} />حفظ إعداد التأمينات</button>
      </div>
      {gosiD.enabled && (
        <div className="grid g3" style={{ gap: 8, marginTop: 10 }}>
          <Field label="سعودي (قديم) — موظف %"><input className="inp n" inputMode="decimal" value={gosiD.saudiOldEmp} onChange={e => setGosiD(s => ({ ...s, saudiOldEmp: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <Field label="سعودي (قديم) — صاحب العمل %"><input className="inp n" inputMode="decimal" value={gosiD.saudiOldEr} onChange={e => setGosiD(s => ({ ...s, saudiOldEr: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <Field label="سقف الأجر الخاضع (ر.س)"><input className="inp n" inputMode="decimal" value={gosiD.ceiling} onChange={e => setGosiD(s => ({ ...s, ceiling: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', gridColumn: '1 / -1', alignItems: 'center' }}><input type="checkbox" aria-label="نسب النظام الجديد حسب الجدول النظامي" checked={!!gosiD.newAuto} onChange={e => setGosiD(s => ({ ...s, newAuto: e.target.checked }))} />
            سعودي (جديد 2024+): حسب الجدول النظامي تلقائيًا — +0.5% لكلٍّ من الطرفين كل يوليو حتى 2028 (هذا الشهر: موظف {gosiNewSched().emp}% · صاحب العمل {gosiNewSched().er}%)</label>
          {!gosiD.newAuto && <><Field label="سعودي (جديد 2024+) — موظف %"><input className="inp n" inputMode="decimal" value={gosiD.saudiNewEmp} onChange={e => setGosiD(s => ({ ...s, saudiNewEmp: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <Field label="سعودي (جديد 2024+) — صاحب العمل %"><input className="inp n" inputMode="decimal" value={gosiD.saudiNewEr} onChange={e => setGosiD(s => ({ ...s, saudiNewEr: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <div /></>}
          <label className="row" data-gosi-legal style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', gridColumn: '1 / -1', alignItems: 'center' }}><input type="checkbox" aria-label="تطبيق الحدين النظاميين للأجر الخاضع" checked={!!gosiD.legalBase} onChange={e => setGosiD(s => ({ ...s, legalBase: e.target.checked }))} />
            تطبيق الحدين النظاميين للأجر الخاضع: حد أدنى 1,500 ر.س للسعودي و400 ر.س لغير السعودي، والسقف على الجنسية غير المحددة أيضًا (مطفأ افتراضيًا — يغيّر اشتراكات الشهر الذي يُحسب بعد التفعيل)</label>
          <Field label="غير سعودي — موظف %"><input className="inp n" inputMode="decimal" value={gosiD.nonSaudiEmp} onChange={e => setGosiD(s => ({ ...s, nonSaudiEmp: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
          <Field label="غير سعودي — صاحب العمل % (أخطار مهنية)"><input className="inp n" inputMode="decimal" value={gosiD.nonSaudiEr} onChange={e => setGosiD(s => ({ ...s, nonSaudiEr: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
        </div>
      )}
      <div className="note" style={{ marginTop: 8 }}>تُحتسب على وعاء (الأساسي + السكن) بحدّ أقصى السقف، للموظفين المشمولين فقط. تُطبَّق النسبة حسب «جنسية» الموظف (تُحدَّد من «تعديل الراتب»): سعودي قديم/جديد بحسب تاريخ التعيين قبل/بعد 3 يوليو 2024، أو غير سعودي (2% أخطار مهنية على صاحب العمل فقط). عند عدم تحديد الجنسية تُستخدم نِسَب «سعودي (قديم)». القيم افتراضات نظامية حالية — راجِعها مع GOSI/مُدد. يظهر القيد في المحاسبة (5202/2202) عند تسجيل الصرف.</div>
    </div>
  );
}
