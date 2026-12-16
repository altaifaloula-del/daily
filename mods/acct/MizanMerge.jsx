/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useMemo } from 'react';
import { Upload, Check, BarChart3, AlertTriangle, Trash2, ClipboardCheck, FileText, TrendingUp, Landmark, Scale, Lock, Plus } from 'lucide-react';
import { Field, MZ_FIXED, MZ_KIND_AR, MZ_SUGGEST, ROLES, lockedThru, mizanPlan, money, mzNewCode, mzR2, nowISO, periodLocked, rolePost, sum, uid } from '../../App.jsx';
import { finImmutOn, fiCanVoid, fiVoidApply, FI_ROLE_MSG, fiAddNew, fiRecMsg, invPaidSum, fiVoided } from '../../App.jsx';   // v56.79 قرار المالك O1: السداد المركزي يُلغى ولا يُحذف
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

// v56.317 روابط الحسابات البنكية: آخر 4 خانات فقط (قرار المالك 2026-12-16)؛ الصيغة القديمة { acctNo } تُقرأ وتُحوَّل ولا يبقى الرقم الكامل
const blTail = (n) => String(n || '').replace(/[\s-]/g, '').toUpperCase().slice(-4);
const blList = (m) => { const seen = new Set(); return (Array.isArray((m || {}).bankLinks) ? m.bankLinks : []).map(l => (l && l.code && (l.last4 || l.acctNo)) ? { last4: blTail(l.last4 || l.acctNo), code: String(l.code) } : null)
  .filter(l => l && l.last4 && !seen.has(l.last4) && seen.add(l.last4)); };
/** إعدادات ميزان قبل الحفظ: روابط البنوك بآخر 4 خانات فقط (تحويل الصيغة القديمة وإزالة الرقم الكامل) — بلا روابط تبقى كما هي */
export const mzCfgClean = (m) => { const c = { ...(m || {}) }; if (Array.isArray(c.bankLinks)) c.bankLinks = blList(c); return c; };

export function MizanMerge({ org, ops, me, commit, commitOrg, say, A }) {
  const cfg = org.mizanCfg || {};
  const canPost = rolePost(me?.role);
  const [pkg, setPkg] = useState(null);
  const [map, setMap] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState('');
  const [unlockWhy, setUnlockWhy] = useState('');
  const [blNo, setBlNo] = useState('');           // v56.317: إضافة رابط حساب بنكي (مسؤول النظام)
  const [blCode, setBlCode] = useState('');
  const [confirmBl, setConfirmBl] = useState('');
  const [withSales, setWithSales] = useState(true);   // v28.5: استيراد المبيعات الربعية (للأرباع بلا إغلاقات يومية فقط)   // v28.3: سبب الفتح المؤقت للأشهر المقفلة أثناء الدمج
  const canUnlock = !!ROLES[me?.role]?.admin;        // نفس صلاحية الفتح الاستثنائي في شاشة الإقفال
  const batches = cfg.batches || [];
  const loadFile = (f) => {
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const p = JSON.parse(String(rd.result || ''));
        if (p.format !== 'mizan-export' || !Array.isArray(p.invoices) || !Array.isArray(p.accounts)) return say('الملف ليس حزمة تصدير من «ميزان المحاسبي»', 'no');
        const m = {};
        (p.accounts || []).forEach(a => { if (!MZ_FIXED[a.code]) m[a.code] = (cfg.lastMap || {})[a.code] || MZ_SUGGEST[a.code] || '__new'; });
        setMap(m); setPkg(p);
      } catch (e) { say('تعذّرت قراءة الملف: ' + (e.message || e), 'no'); }
    };
    rd.readAsText(f);
  };
  const plan = useMemo(() => pkg ? mizanPlan(org, ops, pkg, map, withSales) : null, [org, ops, pkg, map, withSales]);
  const accOpts = useMemo(() => A.accounts.slice().sort((a, b) => a.code.localeCompare(b.code)), [A]);
  const enable = async (on) => {
    if (await commitOrg(d => ({ ...d, mizanCfg: { ...mzCfgClean(d.mizanCfg), enabled: on } }),
      { actionType: 'update', targetType: 'tax_settings', targetId: 'mizanCfg', need: 'post', title: on ? 'تفعيل دمج بيانات ميزان' : 'إيقاف دمج بيانات ميزان', details: '' }) === false) return;
  };
  const doImport = async (viaUnlock) => {
    if (!plan || busy) return;
    // v28.3: الأشهر المقفلة — إما فتحها يدويًا من شاشة الإقفال، أو فتح مؤقت موثّق بسبب يعاد بعده القفل تلقائيًا
    const prevLock = lockedThru(org);
    const tmpUnlock = !!(viaUnlock && plan.lockedMonths.length);
    if (plan.lockedMonths.length && !tmpUnlock) return say('أشهر مقفلة محاسبيًا: ' + plan.lockedMonths.join('، ') + ' — افتحها أولًا', 'no');
    if (tmpUnlock && !canUnlock) return say('الفتح المؤقت للأشهر المقفلة لمسؤول النظام فقط', 'no');
    if (tmpUnlock && !unlockWhy.trim()) return say('اكتب سبب الفتح المؤقت — إلزامي للتوثيق', 'no');
    if (plan.missing.length) return say('حسابات مربوطة بأكواد غير موجودة: ' + plan.missing.join('، '), 'no');
    if (plan.noSup) return say('سجلات بلا مورد مطابق — راجع الحزمة', 'no');
    if ((plan.unbalanced || []).length) return say('قيود غير متوازنة في الحزمة (المدين ≠ الدائن): ' + plan.unbalanced.slice(0, 10).join('، ') + (plan.unbalanced.length > 10 ? ' …' : '') + ' — صحّح الحزمة أولًا', 'no');   // v56.130
    setBusy(true);
    try {
      const rec = { batch: pkg.batch, at: nowISO(), by: me?.name || '', counts: { suppliers: plan.newSups.length, accounts: plan.newAccs.length, invoices: plan.invoices.length, payments: plan.payments.length, journals: plan.journals.length }, map };
      const okOrg = await commitOrg(d => {
        const haveS = new Set((d.suppliers || []).map(s => s.id)); const haveA = new Set((d.customAccounts || []).map(a => String(a.code)));
        const pl = d.periodLocks || {};
        const plNext = tmpUnlock ? { periodLocks: { ...pl, lockedThrough: '', log: [{ id: uid('pl'), at: nowISO(), by: me?.name || '', action: 'unlock', month: 'فتح مؤقت لدمج ميزان', reason: unlockWhy.trim() }, ...(pl.log || [])].slice(0, 60) } } : {};
        return { ...d, ...plNext,
          suppliers: [...(d.suppliers || []), ...plan.newSups.filter(s => !haveS.has(s.id))],
          customAccounts: [...(d.customAccounts || []), ...plan.newAccs.filter(a => !haveA.has(a.code))],
          mizanCfg: { ...mzCfgClean(d.mizanCfg), enabled: true, lastMap: map, batches: [...((d.mizanCfg || {}).batches || []).filter(b => b.batch !== rec.batch), rec] } };
      }, { actionType: 'create', targetType: 'tax_settings', targetId: pkg.batch, need: 'post', title: 'دمج ميزان — الموردون والحسابات', details: plan.newSups.length + ' مورد · ' + plan.newAccs.length + ' حساب' });
      if (okOrg === false) { setBusy(false); return; }
      // v28.4: الحافظ يعيد تطبيق الدالة عند تعارض الكتابة (حتى 3 مرات) — لا نضيف سجلًا موجودًا بمعرّفه أبدًا
      // v56.79 (مجلس 5): التكرار مقابل غير الملغى ومعرّف حر إن اصطدم بملغى (إعادة الاستيراد بعد الإلغاء تعيد السدادات)، والعدد = ما حُفظ فعلًا
      const cnt = { i: 0, p: 0, j: 0 };
      const ok = await commit(d => { const I = fiAddNew(d.invoices, plan.invoices), P = fiAddNew(d.closingInvPays, plan.payments), Jr = fiAddNew(d.journalManual, plan.journals);
        cnt.i = I.n; cnt.p = P.n; cnt.j = Jr.n; return { ...d, invoices: I.list, closingInvPays: P.list, journalManual: Jr.list }; },
        { actionType: 'create', targetType: 'journal_entry', targetId: pkg.batch, need: 'post', title: 'دمج ميزان — الفواتير والسدادات وقيود البنوك',
          details: plan.invoices.length + ' فاتورة · ' + plan.payments.length + ' سداد · ' + plan.journals.length + ' قيد' });
      if (ok) { say('تم الدمج ✓ — ' + cnt.i + ' فاتورة و' + cnt.p + ' سدادًا و' + cnt.j + ' قيدًا' + (tmpUnlock ? ' — وأُعيد القفل حتى ' + prevLock : '')); setPkg(null); setUnlockWhy(''); }
    } finally {
      // v28.3: إعادة القفل كما كان دائمًا — نجح الدمج أو فشل
      if (tmpUnlock && prevLock) {
        const okRl = await commitOrg(d => { const pl = d.periodLocks || {}; return { ...d, periodLocks: { ...pl, lockedThrough: prevLock, log: [{ id: uid('pl'), at: nowISO(), by: me?.name || '', action: 'lock', month: prevLock, reason: 'إعادة القفل تلقائيًا بعد دمج ميزان' }, ...(pl.log || [])].slice(0, 60) } }; },
          { actionType: 'update', targetType: 'period_lock', targetId: 'periodLocks', need: 'edit', title: 'إعادة قفل الفترات بعد دمج ميزان', details: 'حتى ' + prevLock });
        // v56.130: فشل إعادة القفل يترك كل الفترات مفتوحة — تنبيه صريح لا يُستبدل
        if (okRl === false) say('⚠ تعذّرت إعادة قفل الفترات حتى ' + prevLock + ' — الفترات مفتوحة الآن؛ أعد القفل يدويًا من المحاسبة ← الإقفال فورًا', 'no');
      }
      setBusy(false);
    }
  };
  const undo = async (batch) => {
    // v56.130 (قرار المالك): إلغاء الدفعة لمسؤول النظام فقط، ويُمنع إن سُدِّد شيء من فواتيرها من داخل المنصة
    if (!canUnlock) return say('إلغاء دفعة ميزان لمسؤول النظام فقط', 'no');
    const paidIn = (ops.invoices || []).filter(x => x.mizanBatch === batch && invPaidSum(x) > 0).length
      + (ops.closingInvPays || []).filter(p => p.mizanBatch !== batch && !fiVoided(p) && (p.alloc || []).some(a => String(a[0] || '').startsWith('mz-') && (ops.invoices || []).some(i => i.id === a[0] && i.mizanBatch === batch))).length;
    if (paidIn) return say('لا يُلغى: ' + paidIn + ' سداد مسجَّل من المنصة على فواتير هذه الدفعة — ألغِ السداد أولًا', 'no');
    // v28.3: الإلغاء يحذف قيودًا — يحترم الإقفال الشهري (يُفتح من المحاسبة ← الإقفال عند الحاجة)
    const bDates = [...(ops.invoices || []), ...(ops.closingInvPays || []), ...(ops.journalManual || [])].filter(x => x.mizanBatch === batch).map(x => x.date);
    const lk = [...new Set(bDates.filter(d => periodLocked(org, d)).map(d => d.slice(0, 7)))].sort();
    if (lk.length) return say('لا يُلغى: الدفعة تشمل أشهرًا مقفلة (' + lk.join('، ') + ') — افتحها من المحاسبة ← الإقفال أولًا', 'no');
    const fiOn = finImmutOn(org), fiPays = (ops.closingInvPays || []).some(x => x.mizanBatch === batch);
    if (fiOn && fiPays && !fiCanVoid(me && me.role)) return say(FI_ROLE_MSG, 'no');   // v56.79 (O1)
    if (fiOn) { const rm = (ops.closingInvPays || []).filter(x => x.mizanBatch === batch).map(x => fiRecMsg(ops, 'closingInvPays', x)).find(Boolean); if (rm) return say(rm, 'no'); }   // v56.79 (مجلس 7)
    if (confirmUndo !== batch) { setConfirmUndo(batch); return; }
    setConfirmUndo('');
    const ok = await commit(d => ({ ...d,
      invoices: (d.invoices || []).filter(x => x.mizanBatch !== batch),
      // v56.79 (O1): مفعّلًا يُلغى السداد المركزي للدفعة (يبقى أثره ولا يدخل الدفاتر) بدل حذفه
      closingInvPays: fiOn ? fiVoidApply(d, 'closingInvPays', (d.closingInvPays || []).filter(x => x.mizanBatch === batch).map(x => x.id), (me && me.name) || '', 'إلغاء دفعة دمج ميزان ' + batch).closingInvPays : (d.closingInvPays || []).filter(x => x.mizanBatch !== batch),
      journalManual: (d.journalManual || []).filter(x => x.mizanBatch !== batch) }),
      { actionType: 'delete', targetType: 'journal_entry', targetId: batch, need: 'edit', title: 'إلغاء دفعة دمج ميزان', details: batch });
    if (ok) {
      const okU = await commitOrg(d => ({ ...d, mizanCfg: { ...mzCfgClean(d.mizanCfg), batches: ((d.mizanCfg || {}).batches || []).map(b => b.batch === batch ? { ...b, undoneAt: nowISO(), undoneBy: me?.name || '' } : b) } }),
        { actionType: 'update', targetType: 'tax_settings', targetId: batch, need: 'edit', title: 'تعليم دفعة ميزان كملغاة', details: batch });
      say(okU === false ? 'أُلغيت سجلات الدفعة — ⚠ لكن تعذّر تعليمها «ملغاة» في سجل الدفعات' : 'أُلغيت سجلات الدفعة ✓ (الموردون والحسابات المضافة باقية بلا حركة)', okU === false ? 'no' : undefined);   // v56.129
    }
  };
  // v28.4: كشف وإزالة النسخ المكررة من سجلات ميزان (نتيجة إعادة محاولة الحفظ في v28.2/v28.3) — يُبقي نسخة واحدة لكل معرّف
  const dupCount = (arr) => { const seen = new Set(); let n = 0, amt = 0; (arr || []).forEach(x => { if (!x || !x.mizanBatch) return; if (seen.has(x.id)) { n++; amt += Number(x.amount) || 0; } else seen.add(x.id); }); return { n, amt: mzR2(amt) }; };
  const dups = { inv: dupCount(ops.invoices), pay: dupCount(ops.closingInvPays), jr: dupCount(ops.journalManual) };
  const dupTotal = dups.inv.n + dups.pay.n + dups.jr.n;
  const dedupe = async () => {
    if (!canUnlock) return say('إزالة المكرر لمسؤول النظام فقط', 'no');
    const uniq = (arr) => { const seen = new Set(); return (arr || []).filter(x => { if (!x || !x.mizanBatch) return true; if (seen.has(x.id)) return false; seen.add(x.id); return true; }); };
    const ok = await commit(d => ({ ...d, invoices: uniq(d.invoices), closingInvPays: uniq(d.closingInvPays), journalManual: uniq(d.journalManual) }),
      { actionType: 'delete', targetType: 'journal_entry', targetId: 'mizan-dedupe', need: 'edit', title: 'إزالة النسخ المكررة من دمج ميزان',
        details: dups.inv.n + ' فاتورة · ' + dups.pay.n + ' سداد · ' + dups.jr.n + ' قيد (نسخ مطابقة بنفس المعرّف — تصحيح خطأ حفظ)' });
    if (ok) say('أُزيلت النسخ المكررة ✓ — بقيت نسخة واحدة من كل سجل');
  };
  // أرصدة البنوك المربوطة الآن مقابل كشوف الحزمة المستوردة
  const live = batches.filter(b => !b.undoneAt);
  const bankNow = (code) => { const a = A.accounts.find(x => x.code === code); return a ? mzR2((a.debit || 0) - (a.credit || 0)) : null; };
  // v56.317 (قرارا المالك 2026-12-15 و2026-12-16): روابط الحسابات البنكية في إعدادات المنشأة org.mizanCfg.bankLinks = [{ last4, code }].
  //   يُحفظ آخر 4 خانات فقط ولا يُحفظ الرقم الكامل أبدًا. code = رمز الحساب كما في حزمة ميزان (يُترجم بربط آخر دفعة، وإلا mzNewCode كما كان).
  //   الصيغة القديمة { acctNo } تُقرأ (آخر 4 منها) وتُحوَّل عند أي حفظ لإعدادات ميزان من هذه الشاشة. فارغة افتراضيًا؛ يعدّلها مسؤول النظام فقط.
  const bankLinks = blList(cfg);
  const blMask = (n) => '•••' + blTail(n);
  const addBankLink = async () => {
    if (!canUnlock) return say('ربط الحسابات البنكية لمسؤول النظام فقط', 'no');
    const raw = blNo.replace(/[\s-]/g, '').toUpperCase(), code = blCode.trim();
    if (!/^[A-Z0-9]{4,34}$/.test(raw)) return say('رقم الحساب البنكي غير صحيح — أرقام أو حروف لاتينية من 4 إلى 34 خانة', 'no');
    if (!/^[A-Za-z0-9._-]{1,20}$/.test(code)) return say('اكتب رمز الحساب كما في حزمة ميزان', 'no');
    const last4 = blTail(raw);
    if (bankLinks.some(l => raw.endsWith(l.last4))) return say('حساب بنكي بنفس آخر 4 خانات مربوط مسبقًا — لا يُميَّز بينهما', 'no');
    const ok = await commitOrg(d => { const m = mzCfgClean(d.mizanCfg); const cur = m.bankLinks || [];
      return cur.some(l => l.last4 === last4) ? d : { ...d, mizanCfg: { ...m, bankLinks: [...cur, { last4, code }] } }; },
      { actionType: 'update', targetType: 'system_settings', targetId: 'mizanCfg.bankLinks', need: 'edit', title: 'ربط حساب بنكي بحساب في الدليل', details: blMask(last4) + ' ← ' + code });
    if (ok === false) return;
    setBlNo(''); setBlCode(''); say('رُبط الحساب البنكي ✓');
  };
  const delBankLink = async (last4) => {
    if (!canUnlock) return say('ربط الحسابات البنكية لمسؤول النظام فقط', 'no');
    if (confirmBl !== last4) { setConfirmBl(last4); return; }
    setConfirmBl('');
    const ok = await commitOrg(d => { const m = mzCfgClean(d.mizanCfg); return { ...d, mizanCfg: { ...m, bankLinks: (m.bankLinks || []).filter(l => l.last4 !== last4) } }; },
      { actionType: 'delete', targetType: 'system_settings', targetId: 'mizanCfg.bankLinks', need: 'edit', title: 'حذف ربط حساب بنكي', details: blMask(last4) });
    if (ok !== false) say('حُذف ربط الحساب البنكي ✓');
  };

  if (!canPost) return <div className="card"><div className="empty">دمج بيانات ميزان متاح لمن يملك صلاحية الترحيل فقط.</div></div>;
  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-h">
          <div className="card-t"><Upload size={15} color="var(--brass)" />استيراد البيانات التاريخية — حزمة «ميزان المحاسبي» (النموذج الأولي)</div>
          {cfg.enabled ? <span className="badge b-mint">مفعّل</span> : <span className="badge b-dim">غير مفعّل</span>}
        </div>
        <div className="note" style={{ lineHeight: 1.9 }}>
          يستورد من حزمة <b>mizan-export</b>: الموردين، وفواتير المشتريات بحسابها وضريبتها الفعلية، وسداد الموردين من كشوف البنك مع تخصيصه على الفواتير، وقيود مطابقة البنوك الشهرية والأرصدة الافتتاحية للبنوك.
          <br />المبيعات <b>لا</b> تُستورد — مصدرها الإغلاقات اليومية. لا يتغيّر شيء قبل ضغط «دمج».
        </div>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {!cfg.enabled && <button className="btn sm pri" onClick={() => enable(true)}><Check size={14} />تفعيل الدمج</button>}
          {cfg.enabled && <label className="btn sm pri" style={{ cursor: 'pointer' }}><Upload size={14} />اختيار ملف الحزمة (JSON)
            <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={e => { loadFile(e.target.files && e.target.files[0]); e.target.value = ''; }} /></label>}
          {cfg.enabled && !live.length && <button className="btn sm gh" onClick={() => enable(false)}>إيقاف</button>}
        </div>
      </div>

      {/* v28.7: تشخيص — من أين تأتي القيود؟ لكشف أي تضخّم في الأرقام بمصدره */}
      {(() => {
        const g = {}; (A.entries || []).forEach(e => { const k = e.src || 'غير محدد'; const o = g[k] || (g[k] = { n: 0, dr: 0, from: '9999', to: '' }); o.n++; o.dr += e.debit || 0; if ((e.date || '') < o.from) o.from = e.date || ''; if ((e.date || '') > o.to) o.to = e.date || ''; });
        const rows = Object.entries(g).sort((a, b) => b[1].dr - a[1].dr);
        const mz = (arr) => { const a = (arr || []).filter(x => x && x.mizanBatch); return a.length + ' (' + new Set(a.map(x => x.id)).size + ' فريد)'; };
        const revT = sum(A.accounts.filter(a => a.kind === 'rev'), a => (a.credit || 0) - (a.debit || 0));
        const expT = sum(A.accounts.filter(a => a.kind === 'exp'), a => (a.debit || 0) - (a.credit || 0));
        return <div className="card">
          <div className="card-t" style={{ marginBottom: 8 }}><BarChart3 size={15} color="var(--brass)" />تشخيص: مصادر القيود في المنصة (كل الفترات)</div>
          <table className="tb"><thead><tr><th>المصدر</th><th style={{ textAlign: 'end' }}>عدد القيود</th><th style={{ textAlign: 'end' }}>إجمالي المدين</th><th>من</th><th>إلى</th></tr></thead>
            <tbody>{rows.map(([k, o]) => <tr key={k}><td>{k}</td><td className="n">{o.n}</td><td className="n">{money(o.dr)}</td><td>{o.from}</td><td>{o.to}</td></tr>)}</tbody></table>
          <div className="hint" style={{ marginTop: 8 }}>
            سجلات ميزان المخزّنة: فواتير {mz(ops.invoices)} · سدادات {mz(ops.closingInvPays)} · قيود {mz(ops.journalManual)}
            {' '}· الإيرادات {money(revT)} · المصروفات {money(expT)} · الصافي {money(revT - expT)}
          </div>
        </div>;
      })()}

      {dupTotal > 0 && (
        <div className="card" style={{ borderColor: '#D9544D' }}>
          <div className="card-t" style={{ marginBottom: 8, color: '#D9544D' }}><AlertTriangle size={15} />سجلات مكررة من الدمج — الأرقام مضاعفة</div>
          <div className="note" style={{ lineHeight: 1.9 }}>
            حُفظت بعض سجلات ميزان أكثر من مرة بنفس المعرّف (إعادة محاولة الحفظ عند تعارض الكتابة): {dups.inv.n} فاتورة ({money(dups.inv.amt)}) · {dups.pay.n} سداد ({money(dups.pay.amt)}) · {dups.jr.n} قيد.
            <br />الإزالة تُبقي نسخة واحدة من كل سجل ولا تمسّ أي بيانات أخرى، وتُسجَّل في سجل التدقيق.
          </div>
          <div className="row" style={{ marginTop: 10 }}>{canUnlock ? <button className="btn pri" onClick={dedupe}><Trash2 size={14} />إزالة النسخ المكررة</button> : <span className="hint">لمسؤول النظام فقط</span>}</div>
        </div>
      )}

      {live.length > 0 && (
        <div className="card">
          <div className="card-t" style={{ marginBottom: 8 }}><ClipboardCheck size={15} color="var(--brass)" />الدفعات المدموجة</div>
          <table className="tb"><thead><tr><th>الدفعة</th><th>التاريخ</th><th>بواسطة</th><th>فواتير</th><th>سدادات</th><th>قيود</th><th></th></tr></thead>
            <tbody>{live.map(b => (
              <tr key={b.batch}><td>{b.batch}</td><td>{(b.at || '').slice(0, 10)}</td><td>{b.by}</td><td className="n">{b.counts?.invoices}</td><td className="n">{b.counts?.payments}</td><td className="n">{b.counts?.journals}</td>
                <td>{canUnlock && <button className={'btn sm ' + (confirmUndo === b.batch ? 'pri' : 'gh')} onClick={() => undo(b.batch)}><Trash2 size={13} />{confirmUndo === b.batch ? 'تأكيد الإلغاء' : 'إلغاء الدفعة'}</button>}</td></tr>))}</tbody></table>
          {(() => { const lm = live[live.length - 1].map || {};
            if (!bankLinks.length && !canUnlock) return null;
            return <div style={{ marginTop: 10 }} data-bank-links=""><div className="lbl">أرصدة البنوك المربوطة الآن (كل الحركات في المنصة)</div>
              {bankLinks.length ? <div className="tw"><table className="tb"><thead><tr><th>الحساب البنكي</th><th>الحساب في الدليل</th><th style={{ textAlign: 'end' }}>الرصيد الدفتري الآن</th>{canUnlock && <th></th>}</tr></thead>
                <tbody>{bankLinks.map(({ last4: m, code: c }) => { const code = lm[c] && lm[c] !== '__new' ? lm[c] : mzNewCode(c); const v = bankNow(code);
                  return <tr key={m}><td><bdi dir="ltr" title="آخر 4 خانات فقط">{blMask(m)}</bdi></td><td>{code} — {(A.accounts.find(a => a.code === code) || {}).name || '—'}</td><td style={{ textAlign: 'end' }}><span className="num">{v == null ? '—' : money(v)}</span></td>
                    {canUnlock && <td><button className={'btn sm ' + (confirmBl === m ? 'pri' : 'gh')} onClick={() => delBankLink(m)} aria-label={(confirmBl === m ? 'تأكيد حذف ربط الحساب ' : 'حذف ربط الحساب ') + blMask(m)}><Trash2 size={13} />{confirmBl === m ? 'تأكيد الحذف' : 'حذف'}</button></td>}</tr>; })}</tbody></table></div>
                : <div className="hint">لا حسابات بنكية مربوطة بعد — يضيفها مسؤول النظام هنا لمتابعة أرصدتها.</div>}
              {canUnlock && <div className="row" style={{ marginTop: 8, gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <Field label="رقم الحساب البنكي" style={{ flex: '1 1 180px' }}><input className="inp" dir="ltr" aria-label="رقم الحساب البنكي" inputMode="text" autoCapitalize="characters" spellCheck={false} autoComplete="off" maxLength={40} value={blNo} onChange={e => setBlNo(e.target.value)} placeholder="0000000000" /></Field>
                <Field label="رمز الحساب في حزمة ميزان" style={{ flex: '1 1 140px' }}><input className="inp" dir="ltr" aria-label="رمز الحساب في حزمة ميزان" autoComplete="off" maxLength={20} list="mz-bl-codes" value={blCode} onChange={e => setBlCode(e.target.value)} placeholder="1111" />
                  <datalist id="mz-bl-codes">{Object.keys(lm).map(k => <option key={k} value={k} />)}</datalist></Field>
                <button className="btn pri" disabled={!blNo.trim() || !blCode.trim()} onClick={addBankLink}><Plus size={14} />ربط حساب بنكي</button>
                <div className="hint" style={{ flexBasis: '100%' }}>يُحفظ في إعدادات المنشأة آخر 4 خانات فقط، ولا يُحفظ الرقم الكامل. الرمز كما في حزمة ميزان، ويُترجم بربط آخر دفعة إلى حساب الدليل.</div>
              </div>}</div>; })()}
        </div>
      )}

      {pkg && plan && (
        <>
          <div className="card">
            <div className="card-t" style={{ marginBottom: 8 }}><FileText size={15} color="var(--brass)" />محتوى الحزمة — {pkg.company || ''} · {pkg.period?.from} إلى {pkg.period?.to}</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="badge b-sky">{pkg.suppliers.length} مورد ({plan.newSups.length} جديد · {plan.supByVat} بالرقم الضريبي · {plan.supByName} بالاسم)</span>
              <span className="badge b-sky">{plan.invoices.length} فاتورة جديدة{plan.dup.inv ? ' · ' + plan.dup.inv + ' مستوردة سابقًا' : ''}</span>
              <span className="badge b-sky">{plan.payments.length} سداد{plan.dup.pay ? ' · ' + plan.dup.pay + ' سابق' : ''}</span>
              <span className="badge b-sky">{plan.journals.length - plan.salesJr.length} قيد بنك{plan.dup.jr ? ' · ' + plan.dup.jr + ' سابق' : ''}</span>
              {plan.salesJr.length > 0 && <span className="badge b-mint">{plan.salesJr.length} قيد مبيعات ربعية</span>}
              <span className="badge b-brass">إجمالي الفواتير {money(pkg.totals?.invoices)} · الضريبة {money(pkg.totals?.vat)}</span>
            </div>
            {pkg.note && <div className="hint" style={{ marginTop: 8 }}>{pkg.note}</div>}
            {plan.lockedMonths.length > 0 && <div className="note" style={{ marginTop: 8, borderColor: '#D9544D' }}>
              أشهر مقفلة محاسبيًا: {plan.lockedMonths.join('، ')} (مقفل حتى {lockedThru(org)}).
              {canUnlock ? <div style={{ marginTop: 8 }}>
                يمكن الدمج بفتح مؤقت موثّق: تُفتح الأشهر، يتم الدمج، ثم يُعاد القفل حتى {lockedThru(org)} تلقائيًا — ويُسجَّل الفتح وإعادة القفل في سجل الإقفال والتدقيق.
                <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <input className="inp" style={{ flex: 1, minWidth: 260 }} placeholder="سبب الفتح المؤقت (إلزامي)" value={unlockWhy} onChange={e => setUnlockWhy(e.target.value)} />
                </div></div> : <div style={{ marginTop: 6 }}>الفتح المؤقت لمسؤول النظام فقط — أو افتحها من المحاسبة ← الإقفال.</div>}
            </div>}
          </div>

          {plan.salesAll.length > 0 && (
            <div className="card">
              <div className="card-h">
                <div className="card-t"><TrendingUp size={15} color="var(--brass)" />المبيعات الربعية الإجمالية (من ملفات المصدر)</div>
                <label className="row" style={{ gap: 6, cursor: 'pointer' }}><input type="checkbox" checked={withSales} onChange={e => setWithSales(e.target.checked)} />استيراد المبيعات</label>
              </div>
              <div className="hint" style={{ marginBottom: 8 }}>قيد لكل بند: مدين المتحصلات الوسيط (111901) / دائن المبيعات وضريبة المخرجات. يتعادل الوسيط مع متحصلات البنوك والباقي يمثّل النقدي وغير المحصّل. أي ربع فيه إغلاقات يومية يُستبعد تلقائيًا حتى لا تتكرر المبيعات.</div>
              <table className="tb"><thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>قبل الضريبة</th><th style={{ textAlign: 'end' }}>الضريبة</th><th>الحالة</th></tr></thead>
                <tbody>{plan.salesAll.map(x => {
                  const done = (ops.journalManual || []).some(j => j.mizanId === x.mid);
                  return <tr key={x.mid}><td>{x.date}</td><td>{x.desc}{x.note ? <span className="badge b-amber" style={{ marginInlineStart: 6 }}>{x.note}</span> : null}</td><td className="n">{money(x.net)}</td><td className="n">{money(x.vat)}</td>
                    <td>{done ? <span className="badge b-dim">مستورد سابقًا</span> : x.closings ? <span className="badge b-rose">مستبعد — {x.closings} إغلاق في الربع</span> : withSales ? <span className="badge b-mint">سيُستورد</span> : <span className="badge b-dim">غير محدد</span>}</td></tr>; })}</tbody></table>
            </div>
          )}

          <div className="card">
            <div className="card-t" style={{ marginBottom: 6 }}><Landmark size={15} color="var(--brass)" />ربط الحسابات — اختر لكل حساب في ميزان مقابله في الدليل</div>
            <InfoNote t="ربط حسابات ميزان بالدليل" className="hint" style={{ marginBottom: 8 }}>
              «حساب جديد» يُنشئ حسابًا مخصّصًا برمز MZ-… (آمن، لا يمسّ أي رصيد قائم). اربط بحساب قائم فقط إذا كان هو نفسه فعلًا.
              <b> تنبيه:</b> 111901 هو متحصلات الشبكة والتطبيقات في البنك؛ إن ربطت بنك الراجحي ببنك فرع تُرحَّل إليه مبيعات الشبكة من الإغلاقات فاربط 111901 بوسيط الشبكة تحت التسوية لذلك البنك وإلا تكررت المبيعات في البنك.
            </InfoNote>
            <div style={{ maxHeight: 420, overflow: 'auto' }}>
              <table className="tb"><thead><tr><th>حساب ميزان</th><th>النوع</th><th>المقابل في المنصة</th></tr></thead>
                <tbody>{pkg.accounts.map(a => (
                  <tr key={a.code}><td>{a.code} — {a.name}</td><td>{MZ_KIND_AR[a.kind] || a.kind}</td>
                    <td>{MZ_FIXED[a.code] ? <span>{MZ_FIXED[a.code]} — {(A.accounts.find(x => x.code === MZ_FIXED[a.code]) || {}).name} <span className="badge b-dim">ثابت</span></span> :
                      <select className="sel" value={map[a.code] || '__new'} onChange={e => setMap(m => ({ ...m, [a.code]: e.target.value }))}>
                        <option value="__new">حساب جديد {mzNewCode(a.code)} — {a.name}</option>
                        {accOpts.filter(x => x.kind === a.kind && x.code !== mzNewCode(a.code)).map(x => <option key={x.code} value={x.code}>{x.code} — {x.name}</option>)}
                      </select>}
                    </td></tr>))}</tbody></table>
            </div>
          </div>

          <div className="card">
            <div className="card-t" style={{ marginBottom: 8 }}><Scale size={15} color="var(--brass)" />فحص البنوك قبل الحفظ — أثر الحزمة على كل بنك = رصيد الكشف</div>
            <table className="tb"><thead><tr><th>الحساب</th><th>يُرحَّل إلى</th><th style={{ textAlign: 'end' }}>أثر الحزمة</th><th style={{ textAlign: 'end' }}>رصيد الكشف</th><th></th></tr></thead>
              <tbody>{plan.bankCheck.map(b => {
                const okB = plan.dup.jr === 0 && plan.dup.pay === 0 ? Math.abs(b.pkgNet - b.close) < 0.01 : null;
                return <tr key={b.mid}><td>{b.name}</td><td>{b.code}</td><td className="n">{money(b.pkgNet)}</td><td className="n">{money(b.close)}</td>
                  <td>{okB === null ? <span className="badge b-dim">دفعة جزئية</span> : okB ? <span className="badge b-mint">مطابق ✓</span> : <span className="badge b-rose">لا يطابق</span>}</td></tr>; })}</tbody></table>
            <div className="row" style={{ gap: 8, marginTop: 12 }}>
              {plan.lockedMonths.length === 0
                ? <button className="btn pri" disabled={busy || plan.missing.length > 0 || (plan.invoices.length + plan.payments.length + plan.journals.length) === 0} onClick={() => doImport(false)}>
                    <Check size={15} />{busy ? 'جارٍ الدمج…' : 'دمج'}</button>
                : <button className="btn pri" disabled={busy || !canUnlock || !unlockWhy.trim() || plan.missing.length > 0 || (plan.invoices.length + plan.payments.length + plan.journals.length) === 0} onClick={() => doImport(true)}>
                    <Lock size={15} />{busy ? 'جارٍ الدمج…' : 'فتح مؤقت ← دمج ← إعادة القفل'}</button>}
              <button className="btn gh" onClick={() => setPkg(null)}>إلغاء</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
