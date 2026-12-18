/* v46.6 — سندات القبض والصرف والمقاصّة: على عميل/مورد (مع التوزيع على الفواتير المفتوحة)، أو أي حساب في الدليل، أو موظف (سلفة أو عهدة).
   الجهة التي هي عميل ومورد معًا: مقاصّة بين ذممها. ترقيم RV/PV/OV، طباعة A4 بالتفقيط، وتصدير Excel. */
import { receiptMatches } from '../../operations-review.js';
import React, { useEffect, useMemo, useState } from 'react';
import { deptOn, deptList, DEPT_SHARED } from '../../App.jsx';
import { cvLive, cvNeedsAppr, cvApprOpenFrom, cvApprove, jeOwner, jePoster, canApproveJe } from '../../App.jsx';   // v56.32 اعتماد سندات الصرف (T9)   // v56.28 E4: قسم سند الصرف على حساب مصروف (توصية المجلس)
import { cvLegacyBlock, payRunStale, offsetStale } from '../../App.jsx';   // v56.113: payRunStale = إعادة فحص متبقي فواتير المورد على أحدث نسخة   // v56.67 (قرار المجلس ب) منع السداد الجديد لفاتورة متأثرة بخلل السداد القديم
import { whtNonRes, whtOkTypes, whtApply, whtAmtOf } from '../../App.jsx';   // v56.47 (E7) ضريبة الاستقطاع
import { rcmSupOf, rcmApply, rcmRate, whtSettleWarn } from '../../App.jsx';   // v56.51 الاحتساب العكسي وتحذير التسوية
import { Receipt, Plus, Printer, Download, Check, Scale, X, Copy, AlertTriangle } from 'lucide-react';
import { loanLeft, isLoanInst } from '../../App.jsx';   // v56.186 سداد قرض الموظف نقدًا
import { cvCopyOn, cvCopyForm } from '../../App.jsx';   // v56.117 نسخ سند مطابق (معطّل افتراضيًا)
import { PayRun } from './PayRun.jsx';   // v56.107 ت4
import { QuickAddPartner } from '../inv/QuickAddPartner.jsx';   // v56.217 «+ شريك جديد» من نموذج السند
import { PartyBalNote } from '../inv/PartyBalNote.jsx';   // v56.217 رصيد الطرف في السند
import { DocLink, CV_KIND, cvNextNo, projList, partyOpenDocs, applyCashVoucher, cashVoucherHtml, tenantBrand, buildAccounting, buildPartners, branchBanks, Field, Modal, LOCK_MSG, makeXlsx, money, nowISO, periodLocked, printA4, today, uid } from '../../App.jsx';
import { InfoNote } from '../ui/InfoTip.jsx';
import { jeMemoOf, memoFix, memoClean, piiMask, CC_HQ } from '../../App.jsx';   // v56.98 (§11.1): بيان السند بالإخفاء ومركز التكلفة لسندي القبض والصرف — org.jeMemo (معطّل افتراضيًا)
import { CvApp } from '../shell/CvApp.jsx';   // v56.92 «واجهة العمل v2» الدفعة 2 — لا يُرسم إلا مع shell
import { L as shvL } from '../shell/ShellV2.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { soAdvRvWarn } from '../../App.jsx';   // v56.326 تنبيه القبض «على الحساب» لعميل له أمر بيع مفتوح بلا دفعة مقدمة (قرار المالك 5)
import { PartyPick } from '../ui/PartyPick.jsx';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)
import { AcctPick } from '../ui/AcctPick.jsx';   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const PT = { cust: 'عميل', sup: 'مورد', acc: 'حساب من الدليل', emp: 'موظف' };
const cvBlank = (k) => ({ kind: k, date: today(), amount: '', fund: '1101', pm: 'cash', ref: '', note: '', pt: k === 'rv' ? 'cust' : 'sup', key: '', acc: '', empPurpose: 'custody', alloc: {}, supKey: '', custKey: '' });

export function CashVouchers({ org, ops, me, commit, commitOrg, say, shell, pulse, canAudit, preset, onDone }) {
  // v56.95 preset (بطاقة رصيد المورد فقط): نافذة السند الجديد نفسها وحدها بجهة مختارة مسبقًا { kind:'pv', pt:'sup', key } — onDone عند إغلاقها أو حفظها. بدونه كما كان حرفيًا.
  // shell (واجهة العمل v2 فقط — org.uiShell.v2): قائمة/بطاقات/نموذج فوق ops.cashVouchers نفسها، ونافذة السند نفسها. بدونه كما كان حرفيًا.
  const [kind, setKind] = useState(''); const [q, setQ] = useState('');
  const [f, setF] = useState(() => preset ? { ...cvBlank(preset.kind || 'pv'), ...preset } : null);
  useEffect(() => { if (preset && !f && onDone) onDone(); }, [f]); // eslint-disable-line
  const P = useMemo(() => buildPartners(org, ops), [org, ops]);
  const bal = (key) => { const p = P.find(x => x.key === key); return p ? r2(p.txns.reduce((a, t) => a + (t.debit || 0) - (t.credit || 0), 0)) : 0; };
  const accs = useMemo(() => buildAccounting(org, {}).accounts.filter(a => !a.off).map(a => ({ code: String(a.code), name: a.name, kind: a.kind })).sort((x, y) => x.code.localeCompare(y.code)), [org]);
  // v56.28 (توصية المجلس): القسم لسند الصرف على حساب مصروف فقط، بصلاحية الترحيل، ويُثبَّت لحظة الإنشاء (التصحيح بقيد يدوي معتمد)
  const deptOk = !!(f && deptOn(org) && f.kind === 'pv' && f.pt === 'acc' && f.acc && (accs.find(a => a.code === f.acc) || {}).kind === 'exp');
  const ACC = useMemo(() => buildAccounting(org, ops), [org, ops]);
  const cashBal = (code) => r2(ACC.entries.reduce((t, e) => t + (e.lines || []).reduce((s, l) => s + (String(l.code) === String(code) ? (l.debit || 0) - (l.credit || 0) : 0), 0), 0));   // v47.3 رصيد الحساب النقدي قبل التحويل
  const funds = [{ code: '1101', name: 'الخزينة (نقدًا)' }, { code: '1201', name: 'البنك التجميعي' }, ...branchBanks(org).map(b => ({ code: b.code, name: b.name }))];
  const fname = (c) => (funds.find(x => x.code === c) || {}).name || c;
  const JM = jeMemoOf(org);
  const ccName = (id) => (!id || id === CC_HQ ? 'المركز الرئيسي' : ((org.branches || []).find(b => b.id === id) || {}).name || 'فرع غير معرّف');
  // مركز التكلفة لسندي القبض والصرف وحدهما (س11) — لا لسلفة موظف: مبلغ قيد السند صفر وتُقيَّد من سجل السلف (لا يُنقل فرع إليه)
  const ccOk = !!(f && JM.lineCc && (f.kind === 'rv' || f.kind === 'pv') && !(f.pt === 'emp' && f.kind === 'pv' && f.empPurpose === 'advance'));
  const piiHit = (t) => { const c = memoClean(t); return !!c && piiMask(c) !== c; };
  const list = (ops.cashVouchers || []).filter(v => (!kind || v.kind === kind) && (!q || [v.no, (v.party || {}).name, v.supName, v.custName, v.note].some(x => String(x || '').includes(q))))
    .sort((a, b) => String(b.date + b.at).localeCompare(String(a.date + a.at)));
  const parties = (t) => t === 'sup' ? P.filter(p => p.type === 'supplier') : t === 'cust' ? P.filter(p => p.type === 'customer') : t === 'emp' ? P.filter(p => p.type === 'employee') : [];
  const linked = P.filter(p => p.type === 'supplier' && p.linkKey && P.some(c => c.key === p.linkKey));

  const open = (k) => setF(cvBlank(k));
  const copyCv = (v) => { const nf = cvCopyForm(v, cvBlank(v.kind), today(), { projects: projList(org).map(p => p.id), depts: [DEPT_SHARED, ...deptList(org).map(d => d.id)], funds: funds.map(x => x.code) });
    if (nf) { setF(nf); const dropped = (v.projectId && !nf.projectId ? ' (أُسقط المشروع: لم يعد نشطًا)' : '') + (v.deptId && !nf.deptId ? ' (أُسقط القسم)' : '') + (v.fund && v.fund !== nf.fund && v.kind !== 'tv' ? ' (استُبدل مصدر الدفع: لم يعد موجودًا)' : ''); say('نُسخ السند بتاريخه نفسه — راجع التاريخ والمبلغ والتوزيع ومرجع الشيك قبل الحفظ' + dropped); } };   // v56.117: يفتح النموذج فقط — الحفظ بالمسار القائم نفسه
  // v56.186 (قرار المالك): سند قبض من موظف مرتبط بقرضه يخفض الباقي ويوقف الاستقطاع عند السداد
  const empLoanOpts = f && f.kind === 'rv' && f.pt === 'emp' && f.key ? (ops.advances || []).filter(a => isLoanInst(a) && 'emp:' + a.employeeId === f.key).map(a => ({ a, left: loanLeft(a, ops) })).filter(x => x.left > 0.004) : [];
  const party = f && f.kind !== 'ov' ? (f.pt === 'acc' ? (f.acc ? { t: 'acc', acc: f.acc, name: (accs.find(a => a.code === f.acc) || {}).name || f.acc } : null) : (f.key ? { t: f.pt, key: f.key, name: (P.find(p => p.key === f.key) || {}).name || '' } : null)) : null;
  const docs = f && party && ((f.kind === 'pv' && party.t === 'sup') || (f.kind === 'rv' && party.t === 'cust')) ? partyOpenDocs(org, ops, party) : [];
  const allocSum = r2(Object.values((f && f.alloc) || {}).reduce((a, x) => a + (Number(x) || 0), 0));
  // v56.47 (E7): سند صرف لمورد غير مقيم والميزة مفعّلة ⇒ نوع استقطاع مؤكَّد إلزامي (الافتراضي من بطاقة المورد إن كان مؤكَّدًا)
  const whtSup = f && f.kind === 'pv' && f.pt === 'sup' && f.key ? whtNonRes(org, f.key) : null;
  const whtTs = whtSup ? whtOkTypes(org) : [];
  const whtSel = whtSup ? (f.whtType != null ? f.whtType : (whtTs.some(t => t.id === whtSup.whtType) ? whtSup.whtType : '')) : '';
  const whtT = whtTs.find(t => t.id === whtSel); const whtPrev = whtT ? whtAmtOf(r2(f.amount), whtT.rate) : 0;
  // v56.51 (1): الاحتساب العكسي على الجزء «على الحساب» — مقترح افتراضيًا للمورد غير المقيم، قابل للإلغاء (خدمة مؤدّاة خارج المملكة)
  const rcmSup = f && f.kind === 'pv' && f.pt === 'sup' && f.key ? rcmSupOf(org, f.key) : null;
  const rcmGoods = !!(rcmSup && f.rcmKind === 'goods');   // (مراجعة المجلس 7) سلع مستوردة: ضريبتها في الجمارك — لا احتساب عكسي
  const rcmOwed = rcmSup ? (() => { const pp = P.find(x => x.key === f.key); return pp ? Math.max(0, -r2(pp.txns.filter(t => !t.date || String(t.date).slice(0, 10) <= String(f.date || '')).reduce((a, t) => a + (t.debit || 0) - (t.credit || 0), 0))) : 0; })() : 0;   // الرصيد المستحق بتاريخ السند   // المستحق للمورد قبل السند: ما يقابله سداد لا دفعة مقدمة
  const rcmUse = rcmSup && !rcmGoods ? f.rcmOn !== false : false; const rcmBase = rcmSup ? Math.max(0, r2(r2(f.amount) - allocSum - Math.max(0, rcmOwed - allocSum))) : 0;
  const autoAlloc = () => { let left = r2(f.amount); const al = {}; docs.forEach(d => { if (left <= 0) return; const a = Math.min(left, d.rem); al[d.id] = String(r2(a)); left = r2(left - a); }); setF(x => ({ ...x, alloc: al })); };

  const print = (v) => printA4(org, CV_KIND[v.kind].ar + ' — ' + v.no, '', cashVoucherHtml(org, v), { invTpl: tenantBrand(org, { branchId: v.branchId }).invoiceTpl, branchId: v.branchId });   // v56.202
  const xc = JM.lineCc;   // v56.98 (§11.3): عمود «مركز التكلفة» والمفتاح مشغّل — ومطفأ: الأعمدة كما هي
  const xlsx = () => { const rows = [['رقم السند', 'النوع', 'التاريخ', 'الجهة', 'نوع الجهة', 'المبلغ', 'الحساب', 'طريقة الدفع', 'المرجع', 'البيان', ...(xc ? ['مركز التكلفة'] : []), 'أعدّه'], ...list.map(v => [v.no, CV_KIND[v.kind].ar, v.date, v.kind === 'tv' ? fname(v.fund) + ' ← ' + fname(v.toFund) : v.kind === 'ov' ? v.supName + ' / ' + v.custName : (v.party || {}).name, v.kind === 'tv' ? 'تحويل بين الحسابات' : v.kind === 'ov' ? 'مقاصّة' : PT[(v.party || {}).t] || '', v.amount, v.kind === 'tv' ? v.fund + ' ← ' + v.toFund : v.fund || '', v.pm || '', v.ref || '', v.note || '', ...(xc ? [v.kind === 'rv' || v.kind === 'pv' ? ccName(v.branchId) : ''] : []), v.by || ''])];
    try { const blob = makeXlsx([{ name: 'سندات القبض والصرف', rows }]); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'سندات_القبض_والصرف.xlsx'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 4000); } catch (e) { console.warn(e); } };

  const save = async () => {
    const a = r2(f.amount);
    if (!(a > 0)) return say('أدخل المبلغ', 'no');
    if (periodLocked(org, f.date)) return say(LOCK_MSG(f.date), 'no');
    const st0 = f.kind === 'pv' ? cvApprOpenFrom(org) : ''; if (st0 && String(f.date) < st0) return say('تاريخ السند يسبق بداية اعتماد سندات الصرف (' + st0 + ')', 'no');   // v56.32
    if (ccOk && f.branchId && f.branchId !== CC_HQ && !(org.branches || []).some(b => b.id === f.branchId)) return say('مركز التكلفة غير معرّف — اختر فرعًا أو المركز الرئيسي', 'no');   // v56.98
    let v = { id: uid('cv'), kind: f.kind, date: f.date, amount: a, note: JM.on ? memoFix(f.note, 300) : String(f.note || '').trim(), ...(ccOk && f.branchId && f.branchId !== CC_HQ ? { branchId: f.branchId } : {}), by: me.name, at: nowISO(), ...(f.projectId && f.kind !== 'tv' ? { projectId: f.projectId } : {}), ...(deptOk && f.deptId ? { deptId: f.deptId } : {}) };   // v47.4 المشروع
    if (f.kind === 'tv') {   // v47.3 تحويل بين حسابين نقديين
      if (!f.fund || !f.toFund || f.fund === f.toFund) return say('اختر حسابين مختلفين للتحويل', 'no');
      v = { ...v, fund: f.fund, toFund: f.toFund, ...(String(f.ref || '').trim() ? { ref: String(f.ref).trim() } : {}) };
    } else if (f.kind === 'ov') {
      const s = P.find(p => p.key === f.supKey), c = P.find(p => p.key === f.custKey);
      if (!s || !c) return say('اختر المورد والعميل', 'no');
      const owe = -bal(s.key), due = bal(c.key);   // علينا للمورد (دائن) · لنا على العميل (مدين)
      if (a > Math.min(owe, due) + 0.004) return say('المقاصّة لا تتجاوز أقل الرصيدين: علينا للمورد ' + money(Math.max(0, owe)) + ' · لنا على العميل ' + money(Math.max(0, due)), 'no');
      v = { ...v, supKey: s.key, custKey: c.key, supName: s.name, custName: c.name };
    } else {
      if (!party) return say('اختر ' + (f.pt === 'acc' ? 'الحساب' : 'الجهة'), 'no');
      if (f.pm === 'cheque' && !String(f.ref || '').trim()) return say('أدخل رقم الشيك', 'no');
      const alloc = docs.map(d => ({ id: d.id, no: d.no, amount: r2(f.alloc[d.id]) })).filter(x => x.amount > 0);
      const over = alloc.find(x => x.amount > (docs.find(d => d.id === x.id) || {}).rem + 0.004);
      if (over) return say('المبلغ الموزَّع على ' + over.no + ' أكبر من المتبقي', 'no');
      if (r2(alloc.reduce((s2, x) => s2 + x.amount, 0)) > a + 0.004) return say('مجموع التوزيع أكبر من مبلغ السند', 'no');
      v = { ...v, fund: f.pm === 'cash' ? '1101' : (f.fund && f.fund !== '1101' ? f.fund : '1201'), pm: f.pm, ...(String(f.ref || '').trim() ? { ref: String(f.ref).trim() } : {}), party, ...(alloc.length ? { alloc } : {}), ...(party.t === 'emp' && f.kind === 'pv' ? { empPurpose: f.empPurpose } : {}), ...(party.t === 'emp' && f.kind === 'rv' && f.loanId && f.loanId !== '__none' && empLoanOpts.some(x => x.a.id === f.loanId) ? { loanId: f.loanId } : {}) };
      if (party.t === 'emp' && f.kind === 'rv' && empLoanOpts.length && !(f.loanId === '__none' || empLoanOpts.some(x => x.a.id === f.loanId))) return say('للموظف قرض قائم — حدّد في «سداد قرض» إن كان السند سدادًا للقرض أم لا', 'no');   // v56.186 (قرار المالك): اختيار إلزامي
      { const lo = party.t === 'emp' && f.kind === 'rv' && f.loanId ? empLoanOpts.find(x => x.a.id === f.loanId) : null; if (lo && a > lo.left + 0.004) return say('المبلغ أكبر من باقي القرض (' + money(lo.left) + ')', 'no'); }   // v56.186
    }
    if (whtSup) { const w = whtApply(org, (whtT && whtT.treaty) ? { ...v, whtTreaty: { ref: f.trRef || '', cert: f.trCert || '', exp: f.trExp || '' } } : v, whtSel); if (w.err) return say(w.err, 'no'); v = w.v; }   // v56.47 (E7) · v56.51 (2-ب) مستند الاتفاقية
    if (rcmSup) { const rk = rcmApply(org, v, { goods: rcmGoods, on: rcmUse, nr: !!f.rcmNr, owed: rcmOwed }); if (rk.err) return say(rk.err, 'no'); v = rk.doc; }   // v56.51 (1)
    if (f.kind === 'ov') { const ww = whtSettleWarn(org, v); if (ww && !window.confirm(ww + '\n\nمتابعة المقاصّة؟')) return; }   // v56.51 (2-ج) تحذير لا منع
    if (cvNeedsAppr(org, v)) v = jePoster(me) ? { ...v, status: 'posted', approvedBy: me.name, approvedAt: nowISO(), selfPosted: true } : { ...v, status: 'pending', byId: me.id || '' };   // v56.32 T9
    { const lb = cvLegacyBlock(ops, v); if (lb) return say(lb, 'no'); }   // v56.67 (ب)
    let no = '', lbErr = '';
    const ok = await commit(d => { lbErr = ''; const lb = cvLegacyBlock(d, v); if (lb) { lbErr = lb; return d; }
      if (v.kind === 'rv' && v.party?.t === 'cust' && v.alloc?.length &&
          !receiptMatches(partyOpenDocs(org, d, v.party), v)) {
        lbErr = 'تغيّر رصيد العميل أو توزيع التحصيل. حدّث البيانات وأعد التخصيص'; return d;
      }
      const st = v.party && v.party.t === 'sup' && (v.alloc || []).length ? payRunStale(d, v) : ''; if (st) { lbErr = st + ' — حدّث الشاشة وأعد المحاولة (قد يكون سُدِّدت من شاشة أو مستخدم آخر)'; return d; }   // v56.113: إعادة فحص المتبقي على أحدث نسخة قبل الترحيل
      const os = f.kind === 'ov' ? offsetStale(org, d, v) : ''; if (os) { lbErr = os + ' — حدّث الشاشة وأعد المحاولة'; return d; }   // v56.115: المقاصّة على أحدث نسخة
      if (v.loanId) { const la = (d.advances || []).find(x => x.id === v.loanId), lf = la ? loanLeft(la, d) : 0; if (!la || r2(v.amount) > lf + 0.004) { lbErr = 'المبلغ أكبر من باقي القرض على أحدث نسخة (' + money(lf) + ') — حدّث الشاشة وأعد المحاولة'; return d; } }   // v56.186
      no = cvNextNo(d, f.kind, org, v.date); return applyCashVoucher(d, { ...v, no }, me); },
      { skip: () => !!lbErr, actionType: 'create', targetType: 'cash_voucher', targetId: v.id, need: 'post', title: 'أصدر ' + CV_KIND[f.kind].ar, details: money(a) + (v.deptId ? ' · القسم: ' + ((deptList(org, true).find(d => d.id === v.deptId) || {}).name || (v.deptId === DEPT_SHARED ? 'مشترك' : v.deptId)) : '') + ' · ' + (f.kind === 'ov' ? v.supName + ' / ' + v.custName : f.kind === 'tv' ? fname(v.fund) + ' ← ' + fname(v.toFund) : party.name) });
    if (lbErr) return say(lbErr, 'no');
    if (ok === false) return;
    setF(null);
    if (v.status === 'pending') return say('أُرسل ' + CV_KIND[f.kind].ar + ' ' + no + ' للاعتماد — لا أثر له قبل اعتماده');
    say('صدر ' + CV_KIND[f.kind].ar + ' ' + no + ' ✓');
    const made = { ...v, no }; setTimeout(() => print(made), 50);
  };

  // v56.32 T9: اعتماد/رفض/سحب سند الصرف المعلّق — من «معلّق» فقط وعلى أحدث نسخة، وخارج فترة مقفلة
  const decideCv = async (v, act) => {
    const mine = v.byId ? v.byId === me.id : v.by === me.name;
    if (act === 'wd' ? !mine : !canApproveJe(me, v)) return say(act === 'wd' ? 'يسحب السندَ منشئه فقط' : 'لا يعتمد السند من أنشأه — يعتمده المحاسب أو الإدارة المالية أو المالك', 'no');
    if (act === 'ok' && periodLocked(org, v.date)) return say(LOCK_MSG(v.date), 'no');
    const r = act === 'no' ? window.prompt('سبب الرفض:', '') : ''; if (act === 'no' && r === null) return;
    let err = '';
    const ok = await commit(d => { if (act === 'ok') { const x = cvApprove(d, v.id, me); if (x.err) { err = x.err; return d; } return x.next; }
      const cur0 = (d.cashVouchers || []).find(x => x.id === v.id); if (!cur0 || cur0.status !== 'pending') { err = 'تغيّرت حالة السند قبل الحفظ — حدّث الشاشة'; return d; }
      return { ...d, cashVouchers: (d.cashVouchers || []).map(x => x.id === v.id ? { ...x, status: act === 'wd' ? 'withdrawn' : 'rejected', [act === 'wd' ? 'withdrawnBy' : 'rejectedBy']: me.name, [act === 'wd' ? 'withdrawnAt' : 'rejectedAt']: nowISO(), ...(r ? { rejectReason: r } : {}) } : x) }; },
      { actionType: act === 'ok' ? 'approve' : 'update', targetType: 'cash_voucher', targetId: v.id, need: 'post', title: act === 'ok' ? 'اعتمد سند صرف' : act === 'wd' ? 'سحب سند صرف معلّقًا' : 'رفض سند صرف', details: v.no + ' · ' + money(v.amount) + ' · المنشئ ' + v.by });
    if (err) return say(err, 'no'); if (ok === false) return;
    say(act === 'ok' ? 'اعتُمد السند ' + v.no + ' ✓' : act === 'wd' ? 'سُحب السند' : 'رُفض السند');
  };

  // v56.92: نافذة السند الجديد — مستخرجة حرفيًا لتُستعمل في الشكلين (القديم وواجهة العمل v2)
  const cvModal = f && (
        <Modal title={CV_KIND[f.kind].ar + ' جديد'} icon={Receipt} onClose={() => setF(null)} wide
          foot={<><button className="btn gh" onClick={() => setF(null)}>إلغاء</button><button className="btn pri" data-cvsave onClick={save}><Check size={14} />حفظ وطباعة</button></>}>
          {f.kind === 'tv' ? <>
            <InfoNote t="سندات القبض والصرف والتحويل" className="note" style={{ marginBottom: 8 }}>تحويل بين الخزينة والبنوك (إيداع نقدية، سحب، تحويل بين بنكين). لا أثر له على الإيرادات أو المصروفات.</InfoNote>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              <Field label="من حساب"><select className="sel" aria-label="من حساب" value={f.fund} onChange={e => setF(x => ({ ...x, fund: e.target.value }))}>{funds.map(x => <option key={x.code} value={x.code}>{x.name}</option>)}</select>
                <div className="hint">الرصيد الدفتري: <b className="num">{money(cashBal(f.fund))}</b>{r2(f.amount) > cashBal(f.fund) + 0.004 && <span data-tv-warn style={{ color: 'var(--rose)' }}> · المبلغ أكبر من الرصيد الدفتري</span>}</div></Field>
              <Field label="إلى حساب"><select className="sel" aria-label="إلى حساب" value={f.toFund} onChange={e => setF(x => ({ ...x, toFund: e.target.value }))}>{funds.map(x => <option key={x.code} value={x.code}>{x.name}</option>)}</select></Field>
              <Field label="مرجع (إيصال إيداع/تحويل)"><input className="inp" aria-label="مرجع السند" value={f.ref} onChange={e => setF(x => ({ ...x, ref: e.target.value }))} /></Field>
            </div>
          </> : f.kind === 'ov' ? <>
            <InfoNote t="سندات القبض والصرف والتحويل" className="note" style={{ marginBottom: 8 }}>المقاصّة تُسوّي ما لنا على العميل بما علينا للمورد نفسه (مدين ذمم الموردين / دائن ذمم العملاء).</InfoNote>
            {linked.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{linked.map(s => <button key={s.key} className={'btn sm' + (f.supKey === s.key ? ' pri' : ' gh')} data-ovpair onClick={() => setF(x => ({ ...x, supKey: s.key, custKey: s.linkKey }))}>{s.name} (مورد ⇄ عميل)</button>)}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              <Field label="المورد"><PartyPick org={org} parties={parties('sup')} value={f.supKey} onChange={_k => setF(x => ({ ...x, supKey: _k }))} ariaLabel="مورد المقاصّة" emptyLabel="— اختر —" dataTag="cv-ovsup"><select className="sel" aria-label="مورد المقاصّة" value={f.supKey} onChange={e => setF(x => ({ ...x, supKey: e.target.value }))}><option value="">— اختر —</option>{parties('sup').map(p => <option key={p.key} value={p.key}>{p.name}</option>)}</select></PartyPick>
                {f.supKey && <div className="hint">علينا له: <b className="num">{money(Math.max(0, -bal(f.supKey)))}</b></div>}</Field>
              <Field label="العميل"><PartyPick org={org} parties={parties('cust')} value={f.custKey} onChange={_k => setF(x => ({ ...x, custKey: _k }))} ariaLabel="عميل المقاصّة" emptyLabel="— اختر —" dataTag="cv-ovcust"><select className="sel" aria-label="عميل المقاصّة" value={f.custKey} onChange={e => setF(x => ({ ...x, custKey: e.target.value }))}><option value="">— اختر —</option>{parties('cust').map(p => <option key={p.key} value={p.key}>{p.name}</option>)}</select></PartyPick>
                {f.custKey && <div className="hint">لنا عليه: <b className="num">{money(Math.max(0, bal(f.custKey)))}</b></div>}</Field>
            </div>
          </> : <>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{Object.entries(PT).map(([k, t]) => <button key={k} className={'btn sm' + (f.pt === k ? ' pri' : ' gh')} data-cvpt={k} onClick={() => setF(x => ({ ...x, pt: k, key: '', acc: '', alloc: {} }))}>{t}</button>)}</div>
            {f.pt === 'acc'
              ? <Field label="الحساب"><AcctPick org={org} accounts={accs} value={f.acc} onChange={_acc => setF(x => ({ ...x, acc: _acc }))} ariaLabel="حساب السند" emptyLabel="— اختر الحساب —"><select className="sel" aria-label="حساب السند" value={f.acc} onChange={e => setF(x => ({ ...x, acc: e.target.value }))}><option value="">— اختر الحساب —</option>{accs.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick></Field>
              : <Field label={PT[f.pt]}><PartyPick org={org} parties={parties(f.pt)} value={f.key} onChange={_k => setF(x => ({ ...x, key: _k, alloc: {}, whtType: undefined, rcmOn: undefined, rcmNr: false, rcmKind: 'svc' }))} ariaLabel="جهة السند" emptyLabel="— اختر —" dataTag="cv-party"><select className="sel" aria-label="جهة السند" value={f.key} onChange={e => setF(x => ({ ...x, key: e.target.value, alloc: {}, whtType: undefined, rcmOn: undefined, rcmNr: false, rcmKind: 'svc' }))}><option value="">— اختر —</option>{parties(f.pt).map(p => <option key={p.key} value={p.key}>{p.name}</option>)}</select></PartyPick>
                {f.key && <div className="hint">الرصيد: <b className="num">{money(Math.abs(bal(f.key)))}</b> {bal(f.key) > 0 ? '(لنا)' : bal(f.key) < 0 ? '(علينا)' : ''}</div>}</Field>}
            {whtSup && <div className="note" style={{ margin: '6px 0' }} data-cv-whtbox>
              <div style={{ marginBottom: 6 }}>المورد <b>غير مقيم</b>{whtSup.country ? ' (' + whtSup.country + ')' : ''} — المبلغ أدناه هو <b>الإجمالي</b> الذي يخفض ذمته، ويُخصم الاستقطاع ويُدفع الصافي.</div>
              <Field label="نوع ضريبة الاستقطاع (المؤكَّد من المختص)"><select className="sel" aria-label="نوع ضريبة الاستقطاع" data-cv-whttype value={whtSel} onChange={e => setF(x => ({ ...x, whtType: e.target.value }))}><option value="">— اختر —</option>{whtTs.map(t => <option key={t.id} value={t.id}>{t.name} — {t.rate}%</option>)}</select></Field>
              {!whtTs.length && <div className="hint" style={{ color: 'var(--rose)' }}>لا نوع مؤكَّد — يضيفه المحاسب أو مسؤول النظام في «المحاسبة ← الزكاة وضريبة الدخل» بعد تأكيد المختص</div>}
              {whtT && whtT.treaty && <div className="grid g3" data-cv-treaty style={{ marginTop: 6 }}>
                <Field label="مرجع طلب البوابة"><input className="inp" aria-label="مرجع طلب البوابة" value={f.trRef || ''} onChange={e => setF(x => ({ ...x, trRef: e.target.value }))} /></Field>
                <Field label="رقم شهادة الإقامة الضريبية"><input className="inp" aria-label="رقم شهادة الإقامة الضريبية" value={f.trCert || ''} onChange={e => setF(x => ({ ...x, trCert: e.target.value }))} /></Field>
                <Field label="صلاحية الشهادة حتى"><input type="date" className="inp" aria-label="صلاحية شهادة الإقامة" value={f.trExp || ''} onChange={e => setF(x => ({ ...x, trExp: e.target.value }))} /></Field></div>}
              {whtT && r2(f.amount) > 0 && <div className="hint" data-cv-whtcalc>الإجمالي <b className="num">{money(r2(f.amount))}</b> · الاستقطاع {whtT.rate}% = <b className="num">{money(whtPrev)}</b> · الصافي المدفوع <b className="num">{money(r2(r2(f.amount) - whtPrev))}</b></div>}
            </div>}
            {rcmSup && <div className="note" style={{ margin: '6px 0' }} data-cv-rcm>
              <div className="row" style={{ gap: 6, marginBottom: 4 }}>{[['svc', 'خدمة'], ['goods', 'سلع مستوردة (ضريبتها في الجمارك)']].map(([k, t]) => <button key={k} type="button" className={'btn sm' + ((f.rcmKind || 'svc') === k ? ' pri' : ' gh')} data-cv-rcmkind={k} onClick={() => setF(x => ({ ...x, rcmKind: k }))}>{t}</button>)}</div>
              {rcmGoods ? <div className="hint">السلع المستوردة لا يُحتسب عليها عكسيًا — ضريبتها تُدفع في الجمارك.</div> : <>
              <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label="خدمة خاضعة للاحتساب العكسي" checked={rcmUse} onChange={e => setF(x => ({ ...x, rcmOn: e.target.checked }))} />خدمة خاضعة للاحتساب العكسي (ألغِ الاختيار إن أُدّيت الخدمة خارج المملكة)</label>
              {rcmUse && <label className="row" style={{ gap: 6, fontSize: 12.5, marginTop: 4 }}><input type="checkbox" aria-label="ضريبة غير قابلة للاسترداد" checked={!!f.rcmNr} onChange={e => setF(x => ({ ...x, rcmNr: e.target.checked }))} />غير قابلة للاسترداد (تُحمَّل على المصروف)</label>}
              {rcmUse && <div className="hint" data-cv-rcmcalc>على الجزء «على الحساب» <b className="num">{money(rcmBase)}</b> × {rcmRate(org)}% = <b className="num">{money(r2(rcmBase * rcmRate(org) / 100))}</b> — مدين {f.rcmNr ? 'المصروف' : '1501'} / دائن 2301 بلا أثر نقدي{allocSum > 0 ? ' (الموزَّع على الفواتير احتُسب عند تسجيلها)' : ''}{rcmOwed - allocSum > 0.004 ? ' — بعد خصم المستحق للمورد غير الموزَّع ' + money(r2(rcmOwed - allocSum)) + ' (سداد لا دفعة مقدمة)' : ''}</div>}</>}
            </div>}
            {empLoanOpts.length > 0 && <Field label="سداد قرض *"><select className="sel" aria-label="ربط السند بقرض الموظف" data-cv-loan value={f.loanId || ''} onChange={e => setF(x => ({ ...x, loanId: e.target.value }))}>
              <option value="">— اختر —</option><option value="__none">ليس سدادًا للقرض</option>{empLoanOpts.map(x => <option key={x.a.id} value={x.a.id}>{'قرض ' + money(x.a.amount) + ' (' + (x.a.month || '') + ') — الباقي ' + money(x.left)}</option>)}</select></Field>}
            {f.pt === 'emp' && f.kind === 'pv' && <div className="row" style={{ gap: 6, margin: '6px 0' }}>{[['custody', 'عهدة'], ['advance', 'سلفة تُستقطع من الراتب']].map(([k, t]) => <button key={k} className={'btn sm' + (f.empPurpose === k ? ' pri' : ' gh')} data-emppurpose={k} onClick={() => setF(x => ({ ...x, empPurpose: k }))}>{t}</button>)}</div>}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>{[['cash', 'نقدًا'], ['bank', 'تحويل بنكي'], ['cheque', 'شيك']].map(([k, t]) => <button key={k} className={'btn sm' + (f.pm === k ? ' pri' : ' gh')} data-cvpm={k} onClick={() => setF(x => ({ ...x, pm: k, fund: k === 'cash' ? '1101' : (x.fund === '1101' ? '1201' : x.fund) }))}>{t}</button>)}</div>
          </>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <Field label="المبلغ"><input className="inp n" inputMode="decimal" aria-label="مبلغ السند" value={f.amount} onChange={e => setF(x => ({ ...x, amount: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="التاريخ"><input type="date" className="inp" value={f.date} onChange={e => setF(x => ({ ...x, date: e.target.value }))} /></Field>
            {f.kind !== 'ov' && f.kind !== 'tv' && f.pm !== 'cash' && <Field label={f.kind === 'rv' ? 'إلى حساب' : 'من حساب'}><select className="sel" aria-label="حساب الصندوق أو البنك" value={f.fund} onChange={e => setF(x => ({ ...x, fund: e.target.value }))}>{funds.filter(x => x.code !== '1101').map(x => <option key={x.code} value={x.code}>{x.name}</option>)}</select></Field>}
            {f.kind !== 'ov' && f.kind !== 'tv' && f.pm !== 'cash' && <Field label={f.pm === 'cheque' ? 'رقم الشيك *' : 'مرجع التحويل'}><input className="inp" aria-label="مرجع السند" value={f.ref} onChange={e => setF(x => ({ ...x, ref: e.target.value }))} /></Field>}
          </div>
          <Field label="البيان"><input className="inp" aria-label="بيان السند" value={f.note} {...(JM.on ? { maxLength: 300 } : {})} onChange={e => setF(x => ({ ...x, note: e.target.value }))} />
            {JM.on && <div className="hint" data-cv-piinote>لا تكتب بيانات شخصية (هوية، آيبان، جوال، بطاقة) — تُخفى آليًا</div>}
            {JM.on && piiHit(f.note) && <div className="hint" data-cv-pii style={{ color: 'var(--amber)' }}>سيُخفى رقم شخصي في هذا البيان عند الحفظ (يبقى آخر 4 أرقام)</div>}</Field>
          {ccOk && <Field label="مركز التكلفة"><select className="sel" aria-label="مركز تكلفة السند" data-cv-cc value={f.branchId || ''} onChange={e => setF(x => ({ ...x, branchId: e.target.value }))}><option value="">المركز الرئيسي</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
          {deptOk && <Field label="القسم (اختياري)"><select className="sel" aria-label="قسم سند الصرف" data-cv-dept value={f.deptId || ''} onChange={e => setF(x => ({ ...x, deptId: e.target.value }))}><option value="">بلا قسم</option>{deptList(org).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}<option value={DEPT_SHARED}>مشترك</option></select></Field>}
          {f.kind !== 'tv' && f.kind !== 'ov' && projList(org).length > 0 && <Field label="المشروع (اختياري)"><select className="sel" aria-label="مشروع السند" value={f.projectId || ''} onChange={e => setF(x => ({ ...x, projectId: e.target.value }))}><option value="">—</option>{projList(org).map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></Field>}
          {party && party.key && (party.t === 'sup' || party.t === 'cust') && <PartyBalNote org={org} ops={ops} kind={party.t} partnerKey={party.key} />}
          {f && (f.kind === 'pv' || f.kind === 'rv') && (f.pt === 'sup' || f.pt === 'cust' || f.pt === 'emp') && <QuickAddPartner org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} kind={f.pt} onCreated={(k) => setF(x => ({ ...x, key: k }))} />}
          {f.kind === 'rv' && party && party.t === 'cust' && r2(f.amount) - allocSum > 0.004 && (() => { const W = soAdvRvWarn(org, ops, party.key); return W.length ? <div className="note row" data-cv-soadv style={{ marginTop: 8, borderColor: 'var(--amber)', gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap' }}><AlertTriangle size={15} color="var(--amber)" style={{ flexShrink: 0, marginTop: 3 }} /><span style={{ flex: 1, minWidth: 0 }}>{'تنبيه (لا يمنع الحفظ): للعميل أمر بيع مفتوح بلا دفعة مقدمة ('}{W.map((n, i) => <span key={n + i}>{i ? '، ' : ''}<bdi style={{ unicodeBidi: 'isolate', whiteSpace: 'nowrap' }}>{n}</bdi></span>)}{'). إن كان هذا المبلغ مقدمًا عن الأمر فسجّله من الأمر نفسه بـ«استلام دفعة مقدمة» لتصدر فاتورته الضريبية، لا سند قبض على الحساب.'}</span></div> : null; })()}
          {docs.length > 0 && <div style={{ marginTop: 8 }} data-cvalloc>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><span className="lbl">التوزيع على الفواتير المفتوحة (والباقي على الحساب)</span><button className="btn sm gh" onClick={autoAlloc} data-cvauto>توزيع تلقائي (الأقدم أولًا)</button></div>
            {docs.map(d => <div key={d.id} className="row" style={{ gap: 8, marginBottom: 4, alignItems: 'center', fontSize: 12 }}>
              <span style={{ flex: 1 }}>{d.no} · {d.date} · المتبقي <b className="num">{money(d.rem)}</b></span>
              <input className="inp n" style={{ width: 110 }} inputMode="decimal" aria-label={'توزيع ' + d.no} value={f.alloc[d.id] || ''} onChange={e => setF(x => ({ ...x, alloc: { ...x.alloc, [d.id]: e.target.value.replace(/[^\d.]/g, '') } }))} />
            </div>)}
            <div className="hint">الموزَّع <b className="num">{money(allocSum)}</b> · على الحساب <b className="num">{money(Math.max(0, r2(f.amount) - allocSum))}</b></div>
          </div>}
        </Modal>
  );
  /* v56.92 «واجهة العمل v2» (org.uiShell.v2 فقط): إجراءات السند بشروط الجدول القديم حرفيًا — نفس الدوال (print/decideCv)، لا مسار كتابة جديد */
  const cvActs = (v) => [
    cvLive(v) && { k: 'print', pri: true, ar: 'طباعة', en: 'Print', icon: Printer, on: () => print(v) },
    cvCopyOn(org) && { k: 'copy', ar: 'نسخ', en: 'Duplicate', icon: Copy, on: () => copyCv(v) },
    v.status === 'pending' && canApproveJe(me, v) && { k: 'ok', pri: true, ar: 'اعتماد', en: 'Approve', icon: Check, on: () => decideCv(v, 'ok') },
    v.status === 'pending' && canApproveJe(me, v) && { k: 'no', ar: 'رفض', en: 'Reject', icon: X, on: () => decideCv(v, 'no') },
    v.status === 'pending' && (v.byId ? v.byId === me.id : v.by === me.name) && { k: 'wd', ar: 'سحب', en: 'Withdraw', on: () => decideCv(v, 'wd') },
  ];
  if (preset) return f ? cvModal : null;   // v56.95
  const newTv = () => setF({ kind: 'tv', date: today(), amount: '', fund: '1101', toFund: '1201', ref: '', note: '' });
  if (shell) return (<>
    <CvApp me={me} pulse={pulse} list={ops.cashVouchers || []} fname={(c) => (c === '1101' ? shvL('الخزينة (نقدًا)', 'Treasury (cash)') : c === '1201' ? shvL('البنك التجميعي', 'Pooled bank') : fname(c))} acts={cvActs} onXlsx={xlsx} canAudit={canAudit}
      ccOf={JM.lineCc ? (v) => ((v.kind === 'rv' || v.kind === 'pv') ? { id: v.branchId || '', name: ccName(v.branchId) } : null) : null}
      dims={{ dept: (id) => id === DEPT_SHARED ? shvL('مشترك', 'Shared') : ((deptList(org, true).find(d => d.id === id) || {}).name || id), proj: (id) => { const p = projList(org).find(x => x.id === id); return p ? p.code + ' · ' + p.name : id; } }}
      newMenu={[{ ar: 'سند قبض', en: 'Receipt voucher', icon: Plus, onClick: () => open('rv'), data: 'data-shv-new-rv' }, { ar: 'سند صرف', en: 'Payment voucher', icon: Plus, onClick: () => open('pv'), data: 'data-shv-new-pv' },
        { ar: 'سند مقاصّة', en: 'Offset voucher', icon: Scale, onClick: () => open('ov'), data: 'data-shv-new-ov' }, { ar: 'سند تحويل', en: 'Transfer voucher', icon: Receipt, onClick: newTv, data: 'data-shv-new-tv' }]} />
    <div style={{ margin: '8px 0' }}><PayRun org={org} ops={ops} me={me} commit={commit} say={say} /></div>
    {cvModal}
  </>);

  return (
    <div className="card" data-cashvouchers>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <div className="card-t" style={{ margin: 0, flex: '1 1 160px' }}><Receipt size={15} color="var(--brass)" />سندات القبض والصرف والتحويل</div>
        <button className="btn sm pri" data-newcv="rv" onClick={() => open('rv')}><Plus size={14} />سند قبض</button>
        <button className="btn sm pri" data-newcv="pv" onClick={() => open('pv')}><Plus size={14} />سند صرف</button>
        <button className="btn sm" data-newcv="ov" onClick={() => open('ov')}><Scale size={14} />سند مقاصّة</button>
        <button className="btn sm" data-newcv="tv" onClick={() => setF({ kind: 'tv', date: today(), amount: '', fund: '1101', toFund: '1201', ref: '', note: '' })}><Receipt size={14} />سند تحويل</button>
        <PayRun org={org} ops={ops} me={me} commit={commit} say={say} />
        <button className="btn sm gh" onClick={xlsx}><Download size={13} />Excel</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 10 }}>
        <Field label="النوع"><select className="sel" aria-label="نوع السند المالي" value={kind} onChange={e => setKind(e.target.value)}><option value="">الكل</option>{Object.entries(CV_KIND).map(([k, x]) => <option key={k} value={k}>{x.ar}</option>)}</select></Field>
        <Field label="بحث"><input className="inp" placeholder="رقم السند أو الجهة" value={q} onChange={e => setQ(e.target.value)} /></Field>
      </div>
      <div className="tw">
        <table className="tb" data-cvlist>
          <thead><tr><th>رقم السند</th><th>النوع</th><th>التاريخ</th><th>الجهة</th><th style={{ textAlign: 'end' }}>المبلغ</th><th /></tr></thead>
          <tbody>
            {list.map(v => (
              <tr key={v.id}>
                <td className="num" style={{ fontWeight: 700, fontSize: 11.5 }}><DocLink to={{ cv: v.id }} title="استعراض السند">{v.no}</DocLink></td>
                <td><span className={'badge ' + (v.kind === 'rv' ? 'b-mint' : v.kind === 'pv' ? 'b-rose' : v.kind === 'tv' ? 'b-sky' : 'b-amber')}>{CV_KIND[v.kind].ar}</span></td>
                <td className="num" style={{ fontSize: 11.5 }}>{v.date}</td>
                <td style={{ fontSize: 12 }}>{v.kind === 'tv' ? fname(v.fund) + ' ← ' + fname(v.toFund) : v.kind === 'ov' ? v.supName + ' ⇄ ' + v.custName : (v.party || {}).name}<div style={{ fontSize: 10, color: 'var(--faint)' }}>{v.kind === 'tv' ? 'تحويل بين الحسابات' : v.kind === 'ov' ? 'مقاصّة' : PT[(v.party || {}).t]}{(v.alloc || []).length ? ' · ' + v.alloc.map(x => x.no).join('، ') : ''}</div></td>
                <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(v.amount)}{(Number(v.whtAmt) || 0) > 0 && <div style={{ fontSize: 10, fontWeight: 400, color: 'var(--faint)' }} data-cv-wht>استقطاع {money(v.whtAmt)} · صافٍ {money(r2(v.amount - v.whtAmt))}</div>}</td>
                <td>{cvLive(v) && <button className="btn sm gh" data-cvprint onClick={() => print(v)}><Printer size={13} />طباعة</button>}
                  {cvCopyOn(org) && <button className="btn sm gh" data-cvcopy onClick={() => copyCv(v)}><Copy size={13} />نسخ</button>}
                  {v.status === 'pending' && <div className="row" style={{ gap: 4, marginTop: 4, flexWrap: 'wrap' }} data-cv-pending><span className="badge b-amber">بانتظار الاعتماد</span>
                    {canApproveJe(me, v) && <><button className="btn sm" data-cv-ok onClick={() => decideCv(v, 'ok')}><Check size={12} />اعتماد</button><button className="btn sm gh" data-cv-no onClick={() => decideCv(v, 'no')}><X size={12} />رفض</button></>}
                    {(v.byId ? v.byId === me.id : v.by === me.name) && <button className="btn sm gh" data-cv-wd onClick={() => decideCv(v, 'wd')}>سحب</button>}</div>}
                  {v.status === 'rejected' && <span className="badge b-rose" title={v.rejectReason || ''}>مرفوض</span>}
                  {v.status === 'withdrawn' && <span className="badge b-dim">مسحوب</span>}
                  {v.selfPosted && <span className="badge b-sky" data-cv-self>رحّله المالك بنفسه</span>}</td>
              </tr>))}
            {!list.length && <tr><td colSpan={6}><div className="empty">لا سندات بعد</div></td></tr>}
          </tbody>
        </table>
      </div>

      {cvModal}
    </div>);
}
