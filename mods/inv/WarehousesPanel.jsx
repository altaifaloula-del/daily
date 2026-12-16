/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useMemo, useState } from 'react';
import { HardDrive, Plus, ClipboardCheck, Truck, Landmark, Send, PenLine, X, Check } from 'lucide-react';
import { ROLES, stockCosting, costMethod, MOVE_KINDS, CountScheduleCard, Field, Kpi, MAIN_WH, Modal, WH_KIND, WH_ST, WhLines, expiryLots, lotsFor, isCostCtl, isStocked, isoD, itemAvgCosts, money, nextWhAcc, nowISO, q3, rolePost, stockByWh, today, uid, whForBranch, whName, whOf, whOn } from '../../App.jsx';
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { whCfgOf, trfApplySend, trfLate, trfLateSummary, trfAgeDays, riyadhToday, WH_LATE_MAX, negTrfOn, negTrfShort } from '../../wh-transfer-core.js';   // v56.265 المتبقي والتأخر (مطفأ افتراضيًا)
import { whLevelsOn, whLevelOf, whLvFromForm, whForecast, whReplenish, whReplenishRequest, whSourceAvail } from '../../wh-levels-core.js';   // v56.271 حدود كل فرع وتجديده (مطفأة افتراضيًا)

import { docCodesOn, docNoNext, docNoPer } from '../../je-core.js';   // v56.338
export function WarehousesPanel({ org, ops, me, commit, commitOrg, say }) {
  const items = useMemo(() => (org.items || []).filter(isStocked), [org.items]);
  const whs = whOf(org);
  const branches = (org.branches || []).filter(b => b.isActive !== false);
  const canW = rolePost(me?.role) && !isCostCtl(me);
  const SB = useMemo(() => stockByWh(org, ops), [org, ops]);
  const AVG = useMemo(() => itemAvgCosts(org, ops), [org, ops]);
  const LOTS = useMemo(() => expiryLots(org, ops).sort((a, b) => String(a.expiry).localeCompare(String(b.expiry))), [org, ops]);
  const [sel, setSel] = useState('*');   // v44.3: الإجمالي أولًا
  const [sendF, setSendF] = useState(null);     // صرف تحويل (طلب قائم أو جديد)
  const [ren, setRen] = useState(null);
  const costOf = (id) => AVG[id] || 0;
  const itemOf = (id) => items.find(x => x.id === id) || { name: '—', unit: '' };
  const qOf = (wh, id) => q3(((SB.byWh[wh] || {})[id]) || 0);
  const valOf = (wh) => Math.round(Object.entries(SB.byWh[wh] || {}).reduce((s, [id, q]) => s + Math.max(0, q) * costOf(id), 0) * 100) / 100;
  const transfers = (ops.whTransfers || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const missing = branches.filter(b => !whForBranch(org, b.id));
  // v44.3 — متابعة المخزون: الإجمالي لكل الأصناف عبر المستودعات (عمود لكل فرع) + حركة المستودع المختار
  const ALL = '*';
  const totQ = (id) => q3(whs.reduce((s, w) => s + qOf(w.id, id), 0) + (SB.transit[id] || 0));
  const whMovesOf = (wid) => [
    ...(ops.stockMoves || []).filter(m => (m.whId || MAIN_WH) === wid).map(m => ({ id: 'sm' + m.id, date: m.date || String(m.at || '').slice(0, 10), at: m.at || '', itemId: m.itemId, k: (MOVE_KINDS[m.kind] || {}).ar || m.kind, c: (MOVE_KINDS[m.kind] || {}).c || 'b-dim', qty: Number(m.qty) || 0, by: m.by || '', note: m.note || '' })),
    ...(ops.whMoves || []).filter(m => m.whId === wid).map(m => ({ id: 'wm' + m.id, date: m.date || String(m.at || '').slice(0, 10), at: m.at || '', itemId: m.itemId, k: (MOVE_KINDS[m.kind] || {}).ar || m.kind, c: (MOVE_KINDS[m.kind] || {}).c || 'b-dim', qty: Number(m.qty) || 0, by: m.by || '', note: m.note || '' })),
    ...(ops.whTransfers || []).filter(t => ['sent', 'received'].includes(t.status) && t.kind !== 'b2b-in' && (t.fromWh || MAIN_WH) === wid).flatMap(t => (t.lines || []).map((l, i) => ({ id: 'to' + t.id + i, date: t.sentDate || '', at: t.sentAt || t.at || '', itemId: l.itemId, k: 'تحويل صادر إلى ' + whName(org, t.toWh), c: 'b-sky', qty: -(Number(l.qtySent) || 0), by: t.sentBy || '', note: t.no || '' }))),
    ...(ops.whTransfers || []).filter(t => t.status === 'received' && t.kind !== 'b2b' && t.toWh === wid).flatMap(t => (t.lines || []).map((l, i) => ({ id: 'ti' + t.id + i, date: t.receivedDate || '', at: t.receivedAt || '', itemId: l.itemId, k: 'تحويل وارد من ' + whName(org, t.fromWh || MAIN_WH), c: 'b-mint', qty: Number(l.qtyRecv) || 0, by: t.receivedBy || '', note: t.no || '' })))
  ].filter(m => m.qty).sort((a, b) => String(b.date + b.at).localeCompare(String(a.date + a.at)));
  const [mvItem, setMvItem] = useState('');
  // v56.265 — دورة التحويل (org.whCfg، مطفأة افتراضيًا): الطلب المتبقي عند الصرف الجزئي + وسم التحويلات المتأخرة
  const WC = whCfgOf(org);
  const cfgW = canW && !!ROLES[me?.role]?.admin;   // مستند المنشأة يكتبه مسؤول النظام وحده (firestore.rules) — لا زر يرفضه الخادم
  const [cfgF, setCfgF] = useState(null);
  // v56.309 — قرار المالك «السماح للكمية بالسالب»: صرف من الرئيسي قبل إدخال فاتورة المورد (org.whCfg.negTransfer، مطفأ، لا يعمل مع FIFO)
  const FIFO = costMethod(org) === 'fifo';
  const NEG = negTrfOn(org, costMethod(org));
  // v56.271 — حدود كل فرع وتجديده من الرئيسي (org.whCfg.levels — مطفأة افتراضيًا). الحدود في warehouses[i].lv وتُكتب في مستند المنشأة (مسؤول النظام)
  const LV = whLevelsOn(org);
  const [lvWh, setLvWh] = useState('');
  const [lvF, setLvF] = useState(null);   // نموذج التعديل { itemId: {min, max} }
  const todayR = riyadhToday();
  const SCx = useMemo(() => WC.lateDays > 0 ? stockCosting(org, ops) : null, [WC.lateDays, org, ops]);
  // القيمة بتكلفة لحظة الصرف للتحويلات المرحّلة فعلًا في 1609 (الجرد المستمر من شهر الصرف) — وإلا يُعرض العدد وحده (مدقق صحة العمليات المحاسبية)
  const perpFrom = String(((org.purchaseCfg || {}).perpetualFrom) || '').slice(0, 7);
  const LATE = useMemo(() => trfLateSummary(ops.whTransfers || [], todayR, WC.lateDays, (t, i) => SCx && perpFrom && String(t.sentDate || '').slice(0, 7) >= perpFrom ? (SCx.at || {})['tx:' + (t.kind === 'b2b-in' ? t.linkId : t.id) + ':' + i] || 0 : 0), [ops.whTransfers, todayR, WC.lateDays, SCx, perpFrom]);
  const lvW = whs.find(w => w.id === lvWh && w.kind === 'branch') || whs.find(w => w.kind === 'branch');
  const lvFc = useMemo(() => LV && lvW ? whForecast(SB.byWh[lvW.id] || {}, ops.whTransfers || [], lvW.id) : {}, [LV, lvW, SB, ops.whTransfers]);
  const lvSrc = lvW ? (lvW.parentId || MAIN_WH) : MAIN_WH;
  const lvPlan = useMemo(() => LV && lvW ? whReplenish(org, lvW, items, lvFc, whSourceAvail(SB.byWh[lvSrc] || {}, ops.whTransfers || [], lvSrc, lvW.id)) : [], [LV, lvW, org, items, lvFc, SB, lvSrc, ops.whTransfers]);
  const lvMap = useMemo(() => new Map(lvPlan.map(r => [r.itemId, r])), [lvPlan]);
  const [lvBusy, setLvBusy] = useState(false);
  const saveLv = async () => {
    if (!cfgW || !lvW) return say('تعديل الحدود لمسؤول النظام', 'no');
    const { lv, errs } = whLvFromForm(lvF);
    if (errs.length) return say('حد غير صحيح: ' + itemOf(errs[0].id).name + (errs[0].why === 'max<min' ? ' (الأعلى أقل من الأدنى)' : errs[0].why === 'nomin' ? ' (أدخل الحد الأدنى مع الأعلى)' : ' (رقم سالب)'), 'no');
    const n = Object.keys(lv).length;
    if (await commitOrg(d => ({ ...d, warehouses: (d.warehouses || []).map(w => w.id === lvW.id ? { ...w, lv } : w) }), { actionType: 'update', targetType: 'inventory', targetId: 'whLevels:' + lvW.id, need: 'post',
      title: 'حدود المخزون لمستودع ' + lvW.name, details: n + ' صنف · ' + Object.entries(lv).slice(0, 8).map(([id, [a, b]]) => itemOf(id).name + ' ' + a + '/' + (b || '—')).join('، ').slice(0, 140) }) === false) return;
    setLvF(null); say('حُفظت حدود ' + lvW.name + ' ✓');
  };
  const replenish = async () => {
    if (!canW || !lvW || lvBusy) return;
    const rec = whReplenishRequest(lvW, lvPlan, { id: uid('wtr'), no: 'REQ-' + today().replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(), by: 'تجديد آلي — ' + me.name, at: nowISO() });
    if (!rec) return say('لا كميات مقترحة — أو لا رصيد في المستودع الرئيسي', 'no');
    setLvBusy(true);
    const ok = await commit(d => ({ ...d, whTransfers: [rec, ...(d.whTransfers || [])] }), { actionType: 'create', targetType: 'stock_move', targetId: rec.id, branchName: lvW.name,
      title: 'طلب تجديد مخزون حسب الحدود إلى ' + lvW.name, details: rec.lines.map(l => itemOf(l.itemId).name + ' ' + l.qtyReq).join('، ').slice(0, 160) });
    setLvBusy(false); if (ok === false) return;
    say('أُنشئ طلب التجديد ' + rec.no + ' بحالة «مطلوب» — اصرفه من قائمة التحويلات ✓');
  };
  const saveCfg = async () => {
    if (!cfgW) return say('الإعداد للمركز فقط', 'no');
    const d0 = Math.floor(Number(cfgF.lateDays) || 0);
    if (d0 < 0 || d0 > WH_LATE_MAX) return say('أيام التأخر بين 0 و' + WH_LATE_MAX, 'no');
    // levels تُكتب إن فُعّلت أو كان المفتاح موجودًا — لا يتغير شكل الإعداد لمن لا يستعمل الميزة (مهندس الجودة)
    const next = { backorder: !!cfgF.backorder, lateDays: d0, ...(cfgF.levels || (org.whCfg && 'levels' in org.whCfg) ? { levels: !!cfgF.levels } : {}), ...(cfgF.negTransfer || (org.whCfg && 'negTransfer' in org.whCfg) ? { negTransfer: !!cfgF.negTransfer && !FIFO } : {}) };
    if (await commitOrg(d => ({ ...d, whCfg: { ...(d.whCfg || {}), ...next } }), { actionType: 'update', targetType: 'settings', targetId: 'whCfg', need: 'post', title: 'إعدادات دورة التحويل بين المستودعات',
      details: 'الطلب المتبقي: ' + (next.backorder ? 'مفعّل' : 'مطفأ') + ' · حدود كل فرع: ' + (next.levels ? 'مفعّلة' : 'مطفأة') + ' · الصرف بالسالب قبل الفاتورة: ' + (next.negTransfer ? 'مسموح' : 'ممنوع') + ' · التأخر بعد: ' + (next.lateDays ? next.lateDays + ' يوم' : 'مطفأ') }) === false) return;
    setCfgF(null); say('حُفظت إعدادات التحويل ✓');
  };

  const setup = async () => {
    if (!canW) return say('لا تملك صلاحية الإعداد', 'no');
    if (await commitOrg(d => {
      const list = [...(d.warehouses || [])];
      if (!list.some(w => w.id === MAIN_WH)) list.push({ id: MAIN_WH, name: 'المستودع الرئيسي', kind: 'main', branchId: '', parentId: '', accCode: nextWhAcc(list), active: true, at: nowISO() });
      (d.branches || []).filter(b => b.isActive !== false).forEach(b => {
        if (list.some(w => w.kind === 'branch' && w.branchId === b.id)) return;
        list.push({ id: 'wh-' + b.id, name: 'مستودع ' + (b.name || 'فرع'), kind: 'branch', branchId: b.id, parentId: MAIN_WH, accCode: nextWhAcc(list), active: true, at: nowISO() });
      });
      return { ...d, warehouses: list };
    }, { actionType: 'create', targetType: 'inventory', targetId: 'warehouses', need: 'post', title: 'إنشاء المستودعات وربطها بالفروع', details: 'رئيسي + ' + (missing.length || branches.length) + ' مستودع فرع' }) === false) return;
    say('أُنشئت المستودعات ورُبطت بالفروع ✓ — لكل مستودع حساب مخزون في الدليل');
  };
  const rename = async () => {
    const nm = String(ren.name || '').trim(); if (!nm) return say('أدخل الاسم', 'no');
    if (await commitOrg(d => ({ ...d, warehouses: (d.warehouses || []).map(w => w.id === ren.id ? { ...w, name: nm } : w) }),
      { actionType: 'update', targetType: 'inventory', targetId: ren.id, need: 'post', title: 'تعديل اسم مستودع', details: nm }) === false) return;
    setRen(null); say('حُفظ ✓');
  };

  // صرف من الرئيسي: لطلب قائم أو تحويل جديد بمبادرة المركز
  const openSend = (t) => setSendF(t
    ? { id: t.id, toWh: t.toWh, lines: (t.lines || []).map(l => ({ itemId: l.itemId, qtyReq: l.qtyReq, qtySent: String(Math.max(0, Math.min(Number(l.qtyReq) || 0, qOf(MAIN_WH, l.itemId)))) })), note: '' }
    : { id: '', toWh: (whs.find(w => w.kind === 'branch') || {}).id || '', lines: [{ itemId: '', qtySent: '' }], note: '' });
  const [sendBusy, setSendBusy] = useState(false);   // v56.309 منع النقر المزدوج على الصرف
  const send = async () => { if (sendBusy) return; setSendBusy(true); try { await send0(); } finally { setSendBusy(false); } };
  const send0 = async () => {
    const f = sendF; const to = whs.find(w => w.id === f.toWh);
    if (!to) return say('اختر المستودع المستلم', 'no');
    // v56.265: كل الأسطر (ومنها المصروف صفرًا) تُحفظ للمتبقي قبل حذف الصفرية من المصروف
    const allLines = f.lines.filter(l => l.itemId).map(l => ({ itemId: l.itemId, qtyReq: l.qtyReq != null ? Number(l.qtyReq) || 0 : Number(l.qtySent) || 0, qtySent: Math.max(0, q3(l.qtySent)) }));
    const lines = allLines.filter(l => l.qtySent > 0);
    if (!lines.length) return say('أدخل كميات الصرف', 'no');
    const shorts = negTrfShort(lines, SB.byWh[MAIN_WH] || {});
    const negWhy = String(f.negWhy || '').trim();
    if (shorts.length && !NEG) return say('الكمية تتجاوز رصيد المستودع الرئيسي: ' + itemOf(shorts[0].itemId).name + ' (المتاح ' + qOf(MAIN_WH, shorts[0].itemId) + ')', 'no');
    if (shorts.length && !negWhy) return say('الكمية تتجاوز رصيد المستودع الرئيسي — اكتب سبب الصرف قبل إدخال فاتورة المورد (مثل: وصلت البضاعة من المورد والفاتورة لم تصل)', 'no');
    const negOk = shorts.length ? { reason: negWhy.slice(0, 200), by: me.name, at: nowISO(), items: shorts.map(x => x.itemId), short: shorts.map(x => ({ itemId: x.itemId, q: x.short })) } : null;
    const stamp = { status: 'sent', sentDate: today(), sentBy: me.name, sentAt: nowISO(), sendNote: f.note || '', ...(negOk ? { negOk } : {}) };
    const orig = f.id ? (ops.whTransfers || []).find(t => t.id === f.id) : null;
    const boRem = WC.backorder && orig ? trfApplySend([orig], orig.id, allLines, stamp, { backorder: true }).bo : null;
    const boTxt = boRem ? (f.bo === false ? ' · أُسقط الباقي بلا متبقٍّ: ' : ' · متبقٍّ ' + boRem.no + ': ') + boRem.lines.map(l => itemOf(l.itemId).name + ' ' + l.qtyReq).join('، ') : '';
    let boMade = null;
    const ok = await commit(d => {
      const list = d.whTransfers || [];
      if (f.id) { const R = trfApplySend(list, f.id, allLines, stamp, { backorder: WC.backorder, keep: f.bo !== false, at: nowISO(), by: me.name }); boMade = R.bo; return { ...d, whTransfers: R.list }; }
      const rec = { id: uid('wtr'), no: docCodesOn(org) ? docNoNext(list, 'no', 'TRF', today(), docNoPer(org)) : 'TRF-' + today().replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(),   /* v56.338 الرموز الموحّدة: TRF-سنة-شهر-تسلسل على أحدث قائمة */ fromWh: MAIN_WH, toWh: to.id, branchId: to.branchId,
        lines, requestedBy: me.name, at: nowISO(), ...stamp };
      return { ...d, whTransfers: [rec, ...list] };
    }, { actionType: 'create', targetType: 'stock_move', targetId: f.id || 'new-transfer', title: (negOk ? 'صرف تحويل بالسالب قبل فاتورة المورد إلى ' : 'صرف تحويل مخزني إلى ') + to.name, details: (negOk ? 'السبب: ' + negOk.reason.slice(0, 60) + ' · ' : '') + (lines.map(l => itemOf(l.itemId).name + ' ' + l.qtySent).join('، ').slice(0, 160 - Math.min(80, boTxt.length)) + boTxt.slice(0, 80)) });
    if (ok) { setSendF(null); say('صُرف التحويل — البضاعة «في الطريق» حتى يستلمها الفرع ✓' + (boMade ? ' · أُنشئ طلب متبقٍّ ' + boMade.no : '')); }
  };
  // v30.1 — اعتماد تحويل فرع ← فرع: تُخصم الكمية من المرسِل وتُنشأ نسخة «واردة» في مستند المستلم (في الطريق)
  const inCopyOf = (t) => (ops.whTransfers || []).find(x => x.kind === 'b2b-in' && x.linkId === t.id);
  const approveB2B = async (t) => {
    const short = (t.lines || []).find(l => (Number(l.qtySent) || 0) > qOf(t.fromWh, l.itemId) + 0.0005);
    if (short) return say('رصيد ' + whName(org, t.fromWh) + ' لا يكفي: ' + itemOf(short.itemId).name + ' (المتاح ' + qOf(t.fromWh, short.itemId) + ')', 'no');
    const to = whs.find(w => w.id === t.toWh); if (!to) return say('المستودع المستلم غير موجود', 'no');
    const stamp = { status: 'sent', sentDate: today(), approvedBy: me.name, approvedAt: nowISO() };
    const ok = await commit(d => {
      let list = (d.whTransfers || []).map(x => x.id === t.id && x.status === 'proposed' ? { ...x, ...stamp } : x);
      if (!list.some(x => x.kind === 'b2b-in' && x.linkId === t.id)) {
        list = [{ id: t.id + '-in', kind: 'b2b-in', linkId: t.id, no: t.no, fromWh: t.fromWh, toWh: t.toWh, branchId: to.branchId, lines: (t.lines || []).map(l => ({ itemId: l.itemId, qtySent: l.qtySent, qtyRecv: 0 })),
          requestedBy: t.requestedBy, at: t.at, note: t.note || '', ...stamp }, ...list];
      }
      return { ...d, whTransfers: list };
    }, { actionType: 'update', targetType: 'stock_move', targetId: t.id, title: 'اعتماد تحويل ' + whName(org, t.fromWh) + ' ← ' + whName(org, t.toWh), details: (t.no || '') + ' · ' + (t.lines || []).map(l => itemOf(l.itemId).name + ' ' + l.qtySent).join('، ').slice(0, 150) });
    if (ok) say('اعتُمد التحويل — خُصم من ' + whName(org, t.fromWh) + ' وهو في الطريق حتى يستلمه ' + whName(org, t.toWh) + ' ✓');
  };
  const rejectT = async (t) => {
    const why = window.prompt('سبب رفض التحويل ' + (t.no || '') + ':'); if (why === null) return;
    if (await commit(d => ({ ...d, whTransfers: (d.whTransfers || []).map(x => x.id === t.id && x.status === 'proposed' ? { ...x, status: 'rejected', rejectedBy: me.name, rejectedAt: nowISO(), rejectNote: why } : x) }),
      { actionType: 'update', targetType: 'stock_move', targetId: t.id, title: 'رفض تحويل مخزني', details: (t.no || '') + ' · ' + why }) === false) return;
  };
  // إرجاع من فرع: يستلمه المستودع الرئيسي بالكميات الفعلية
  const [retF, setRetF] = useState(null);
  const receiveReturn = async () => {
    const t = retF; const lines = t.lines.map(l => ({ ...l, qtyRecv: q3(l.qtyRecv) }));
    const ok = await commit(d => ({ ...d, whTransfers: (d.whTransfers || []).map(x => x.id === t.id && x.status === 'sent' ? { ...x, lines, status: 'received', receivedDate: today(), receivedBy: me.name, receivedAt: nowISO() } : x) }),
      { actionType: 'update', targetType: 'stock_move', targetId: t.id, title: 'استلام إرجاع في المستودع الرئيسي', details: (t.no || '') + ' · ' + lines.map(l => itemOf(l.itemId).name + ' ' + l.qtyRecv).join('، ').slice(0, 150) });
    if (ok) { setRetF(null); say('استُلم الإرجاع في المستودع الرئيسي ✓'); }
  };
  const cancelT = async (t) => {
    if (t.status !== 'requested') return;
    // v56.265: إلغاء «طلب متبقٍّ» يحتاج سببًا يُحفظ ويُدقَّق (شرط المراقب المالي)
    let why = '';
    if (t.backOf) { why = window.prompt('سبب إلغاء الطلب المتبقي ' + (t.no || '') + ':'); if (why === null) return; why = String(why).trim(); if (!why) return say('أدخل سبب إلغاء الطلب المتبقي', 'no'); }
    if (await commit(d => ({ ...d, whTransfers: (d.whTransfers || []).map(x => x.id === t.id && x.status === 'requested' ? { ...x, status: 'cancelled', cancelledBy: me.name, cancelledAt: nowISO(), ...(why ? { cancelNote: why } : {}) } : x) }),
      { actionType: 'update', targetType: 'stock_move', targetId: t.id, title: t.backOf ? 'إلغاء طلب متبقٍّ' : 'إلغاء طلب تحويل', details: (t.no || '') + (why ? ' · ' + why : '') }) === false) return;
  };

  if (!whOn(org)) return (
    <div className="card">
      <div className="card-t" style={{ marginBottom: 8 }}><HardDrive size={15} color="var(--brass)" />المستودعات — رئيسي + مستودع لكل فرع</div>
      <div style={{ fontSize: 12.5, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 10 }}>
        يُنشأ <b>مستودع رئيسي</b> (يستلم من الموردين ويصرف للفروع) و<b>مستودع لكل فرع</b> ({branches.length} فرع) مربوط بالرئيسي.
        لكل مستودع حساب مخزون مستقل في دليل الحسابات. الأرصدة الحالية تُنسب للمستودع الرئيسي.
        بعد الإنشاء: الفرع يطلب ← الرئيسي يصرف ← الفرع يستلم بالكميات الفعلية، ويسجّل موظفو الفرع الصرف للمطبخ والهدر والجرد لمستودعهم.
      </div>
      {canW ? <button className="btn pri" onClick={setup}><Plus size={14} />إنشاء المستودعات وربطها بالفروع</button> : <div className="empty">الإعداد لمن يملك صلاحية الإدخال في المركز</div>}
    </div>
  );

  const pendingReq = transfers.filter(t => t.status === 'requested' || (t.kind === 'b2b' && t.status === 'proposed') || (t.kind === 'return' && t.status === 'sent'));
  const inTransit = transfers.filter(t => t.status === 'sent');
  return (
    <>
      <div className="grid g4">
        <Kpi label="المستودعات" value={String(whs.length)} sub={'رئيسي + ' + whs.filter(w => w.kind === 'branch').length + ' فرعي'} icon={HardDrive} color="#D9A83E" />
        <Kpi label="بانتظار إجراء المركز" value={String(pendingReq.length)} sub="صرف · اعتماد فرع←فرع · استلام إرجاع" icon={ClipboardCheck} color="#E0A458" />
        <Kpi label="تحويلات في الطريق" value={String(inTransit.filter(t => t.kind !== 'b2b').length)} sub={money(Math.round(Object.entries(SB.transit).reduce((s, [id, q]) => s + q * costOf(id), 0) * 100) / 100) + ' ر.س'} icon={Truck} color="#5B93C4" />
        <Kpi label="قيمة المخزون — كل المستودعات" value={money(whs.reduce((s, w) => s + valOf(w.id), 0))} sub="بالتكلفة" icon={Landmark} color="#4FB286" />
      </div>

      {/* v56.265 — التحويلات المتأخرة وإعدادات دورة التحويل (org.whCfg — مطفأة افتراضيًا) */}
      {WC.lateDays > 0 && (LATE.recv > 0 || LATE.send > 0) && <div className="note" data-trf-late style={{ borderInlineStart: '3px solid var(--rose)' }}>
        <b>تحويلات متأخرة</b> (أكثر من {WC.lateDays} يوم): في الطريق ولم تُستلم <b className="num">{LATE.recv}</b>
        {LATE.recvVal > 0 ? <> بقيمة <b className="num">{money(LATE.recvVal)}</b> ر.س معلّقة في «بضاعة في الطريق» 1609</> : null}
        {' · '}طلبات لم تُصرف أو لم تُعتمد <b className="num">{LATE.send}</b>
      </div>}
      {NEG && (() => { const ng = items.filter(it => qOf(MAIN_WH, it.id) < -0.0005); if (!ng.length) return null;
        return <div className="note" data-neg-open style={{ borderInlineStart: '3px solid var(--amber, #E0A458)' }}>
          <b>أرصدة سالبة في المستودع الرئيسي بانتظار فاتورة المورد</b> ({ng.length} صنف، بقيمة تقديرية <b className="num">{money(Math.round(ng.reduce((s, it) => s - qOf(MAIN_WH, it.id) * costOf(it.id), 0) * 100) / 100)}</b> ر.س): {ng.slice(0, 8).map(it => it.name + ' ' + qOf(MAIN_WH, it.id)).join('، ')}{ng.length > 8 ? '…' : ''} — أدخل فاتورة الشراء (أو استلام أمر الشراء) لتغطيتها.
        </div>; })()}
      {cfgW && <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn sm gh" data-whcfg onClick={() => setCfgF({ backorder: WC.backorder, lateDays: String(WC.lateDays || ''), levels: whLevelsOn(org), negTransfer: NEG })}>إعدادات دورة التحويل{WC.backorder || WC.lateDays || whLevelsOn(org) || NEG ? ' (مفعّلة)' : ''}</button>
      </div>}

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <div className="card-t"><HardDrive size={15} color="var(--brass)" />المستودعات وربطها</div>
          <div className="row" style={{ gap: 6 }}>
            {canW && missing.length > 0 && <button className="btn sm" onClick={setup}><Plus size={13} />مستودع لـ {missing.length} فرع جديد</button>}
            {canW && <button className="btn sm pri" onClick={() => openSend(null)}><Send size={13} />تحويل جديد من الرئيسي</button>}
          </div>
        </div>
        <div className="tw"><table className="tb">
          <thead><tr><th>المستودع</th><th>النوع</th><th>الفرع المرتبط</th><th>يتبع</th><th>حساب المخزون</th><th style={{ textAlign: 'end' }}>القيمة</th><th></th></tr></thead>
          <tbody>{whs.map(w => (
            <tr key={w.id} style={{ cursor: 'pointer', background: sel === w.id ? 'var(--soft, rgba(200,162,74,.08))' : undefined }} onClick={() => setSel(w.id)}>
              <td style={{ fontWeight: 600 }}>{w.name}</td>
              <td><span className={'badge ' + (w.kind === 'main' ? 'b-brass' : 'b-sky')}>{w.kind === 'main' ? 'رئيسي' : 'فرعي'}</span></td>
              <td style={{ fontSize: 12 }}>{w.branchId ? ((org.branches || []).find(b => b.id === w.branchId) || {}).name || '—' : '—'}</td>
              <td style={{ fontSize: 12 }}>{w.parentId ? whName(org, w.parentId) : '—'}</td>
              <td className="num" style={{ fontSize: 11.5 }}>{w.accCode}</td>
              <td className="num" style={{ textAlign: 'end' }}>{money(valOf(w.id))}</td>
              <td>{canW && <button className="btn sm gh" onClick={e => { e.stopPropagation(); setRen({ id: w.id, name: w.name }); }}><PenLine size={12} /></button>}</td>
            </tr>))}
          </tbody>
        </table></div>
      </div>

      <div className="card" data-whstock>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <div className="card-t"><ClipboardCheck size={15} color="var(--brass)" />{sel === ALL ? 'إجمالي المخزون — كل المستودعات' : 'أرصدة ' + whName(org, sel)}</div>
          <select className="sel" style={{ maxWidth: 260 }} aria-label="مخزون المستودع" value={sel} onChange={e => { setSel(e.target.value); setMvItem(''); }}>
            <option value={ALL}>الإجمالي — كل المستودعات</option>
            {whs.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        {sel === ALL ? (
          <div className="tw"><table className="tb" data-whall>
            <thead><tr><th>الصنف</th><th>الوحدة</th>{whs.map(w => <th key={w.id} style={{ textAlign: 'end', cursor: 'pointer' }} onClick={() => setSel(w.id)} title="عرض أرصدة المستودع وحركته">{w.name}</th>)}<th style={{ textAlign: 'end' }}>في الطريق</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th style={{ textAlign: 'end' }}>القيمة</th></tr></thead>
            <tbody>
              {items.filter(it => totQ(it.id) !== 0 || whs.some(w => qOf(w.id, it.id) !== 0)).map(it => (
                <tr key={it.id}><td>{it.name}</td><td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{it.unit}</td>
                  {whs.map(w => { const q = qOf(w.id, it.id), mn = whLevelOf(org, w, it).min; return <td key={w.id} className="num" style={{ textAlign: 'end', color: q < 0 ? 'var(--rose)' : w.kind === 'branch' && mn > 0 && q <= mn ? 'var(--amber, #E0A458)' : undefined }}>{q || '—'}</td>; })}
                  <td className="num" style={{ textAlign: 'end', color: 'var(--dim)' }}>{q3(SB.transit[it.id] || 0) || '—'}</td>
                  <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{totQ(it.id)}</td>
                  <td className="num" style={{ textAlign: 'end' }}>{money(Math.max(0, totQ(it.id)) * costOf(it.id))}</td></tr>))}
              {items.every(it => totQ(it.id) === 0) && <tr><td colSpan={whs.length + 5}><div className="empty">لا أرصدة بعد</div></td></tr>}
            </tbody>
          </table><InfoNote t="أرصدة المستودعات" className="hint" style={{ marginTop: 6 }}>اضغط اسم مستودع لعرض أرصدته وحركته · اللون البرتقالي: رصيد الفرع عند حد الطلب أو دونه</InfoNote></div>
        ) : (<>
        <div className="tw"><table className="tb">
          <thead><tr><th>الصنف</th><th>الوحدة</th><th style={{ textAlign: 'end' }}>الرصيد</th><th style={{ textAlign: 'end' }}>القيمة</th></tr></thead>
          <tbody>
            {items.filter(it => qOf(sel, it.id) !== 0).map(it => (
              <tr key={it.id}><td>{it.name}</td><td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{it.unit}</td>
                <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: qOf(sel, it.id) < 0 ? 'var(--rose)' : undefined }}>{qOf(sel, it.id)}</td>
                <td className="num" style={{ textAlign: 'end' }}>{money(Math.max(0, qOf(sel, it.id)) * costOf(it.id))}</td></tr>))}
            {items.every(it => qOf(sel, it.id) === 0) && <tr><td colSpan={4}><div className="empty">لا أرصدة في هذا المستودع</div></td></tr>}
          </tbody>
        </table></div>
        {(() => { const mv = whMovesOf(sel).filter(m => !mvItem || m.itemId === mvItem); return (<>
          <div className="row" style={{ justifyContent: 'space-between', margin: '14px 0 8px', flexWrap: 'wrap', gap: 8 }}>
            <div className="card-t" style={{ fontSize: 13 }}>حركة {whName(org, sel)}</div>
            <select className="sel" style={{ maxWidth: 220 }} aria-label="تصفية الحركة بالصنف" value={mvItem} onChange={e => setMvItem(e.target.value)}><option value="">كل الأصناف</option>{items.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}</select>
          </div>
          <div className="tw"><table className="tb" data-whmoves><thead><tr><th>التاريخ</th><th>الصنف</th><th>الحركة</th><th style={{ textAlign: 'end' }}>الكمية</th><th>بواسطة</th></tr></thead><tbody>
            {mv.slice(0, 100).map(m => (<tr key={m.id}><td className="num" style={{ fontSize: 11 }}>{m.date}</td><td>{itemOf(m.itemId).name}</td><td><span className={'badge ' + m.c}>{m.k}</span>{m.note ? <div style={{ fontSize: 10, color: 'var(--faint)' }}>{m.note}</div> : null}</td>
              <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: m.qty < 0 ? 'var(--rose)' : 'var(--mint)' }}>{m.qty > 0 ? '+' + q3(m.qty) : q3(m.qty)}</td><td style={{ fontSize: 11, color: 'var(--faint)' }}>{m.by}</td></tr>))}
            {!mv.length && <tr><td colSpan={5}><div className="empty">لا حركات</div></td></tr>}
          </tbody></table></div></>); })()}
        </>)}
      </div>

      <CountScheduleCard org={org} ops={ops} me={me} commitOrg={commitOrg} say={say} />

      {LOTS.length > 0 && (() => { const td2 = today(), lim30 = isoD(new Date(Date.now() + 30 * 86400000)); const near = LOTS.filter(l => l.expiry <= lim30);
        return (
        <div className="card">
          <div className="card-t" style={{ marginBottom: 8 }}><ClipboardCheck size={15} color="var(--brass)" />دفعات الصلاحية — المنتهية والقريبة (30 يومًا)
            <span className="badge b-dim" style={{ marginInlineStart: 8 }}>{LOTS.length} دفعة قائمة</span></div>
          <div className="tw"><table className="tb">
            <thead><tr><th>الصنف</th><th>المستودع</th><th>الدفعة</th><th>الانتهاء</th><th style={{ textAlign: 'end' }}>المتبقي التقديري</th></tr></thead>
            <tbody>
              {near.map(l => { const it = itemOf(l.itemId); const dl = Math.round((new Date(l.expiry + 'T12:00:00') - new Date(td2 + 'T12:00:00')) / 86400000); return (
                <tr key={l.id}><td>{it.name}</td><td style={{ fontSize: 12 }}>{whName(org, l.whId)}</td><td className="num" style={{ fontSize: 11.5 }}>{l.batch || '—'}</td>
                  <td><span className={'badge ' + (dl < 0 ? 'b-rose' : dl <= 7 ? 'b-amber' : 'b-sky')}>{l.expiry} · {dl < 0 ? 'منتهية منذ ' + (-dl) + ' يوم' : dl === 0 ? 'تنتهي اليوم' : 'باقٍ ' + dl + ' يوم'}</span></td>
                  <td className="num" style={{ textAlign: 'end' }}>{l.left} {it.unit}</td></tr>); })}
              {near.length === 0 && <tr><td colSpan={5}><div className="empty">لا دفعات تنتهي خلال 30 يومًا ✓</div></td></tr>}
            </tbody>
          </table></div>
          <InfoNote t="دفعات الصلاحية" className="note">المتبقي تقديري: يُفترض صرف الأقرب انتهاءً أولًا (FEFO) من رصيد المستودع الحالي.</InfoNote>
        </div>); })()}

      {LV && lvW && <div className="card" data-lv-card>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <div className="card-t"><ClipboardCheck size={15} color="var(--brass)" />حدود المخزون وتجديده للفروع</div>
          <div className="row" style={{ gap: 6 }}>
            <select className="inp sel" aria-label="مستودع الحدود" style={{ maxWidth: 220 }} value={lvW.id} onChange={e => { setLvWh(e.target.value); setLvF(null); }}>{whs.filter(w => w.kind === 'branch').map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            {cfgW && !lvF && <button className="btn sm" data-lv-edit onClick={() => setLvF(Object.fromEntries(items.map(it => { const v = (lvW.lv || {})[it.id]; return [it.id, { min: v ? String(v[0] || '') : '', max: v ? String(v[1] || '') : '' }]; })))}><PenLine size={12} />تعديل الحدود</button>}
            {cfgW && lvF && <><button className="btn sm pri" data-lv-save onClick={saveLv}><Check size={12} />حفظ الحدود</button><button className="btn sm gh" onClick={() => setLvF(null)}>إلغاء</button></>}
            {canW && !lvF && <button className="btn sm pri" data-lv-req disabled={lvBusy || !lvPlan.some(r => r.qty > 0)} onClick={replenish}><Send size={12} />إنشاء طلب تجديد ({lvPlan.filter(r => r.qty > 0).length})</button>}
          </div>
        </div>
        <div className="hint" style={{ marginBottom: 8 }}>الرصيد المتوقع = الرصيد + الوارد في الطريق + الطلبات المفتوحة − الصادر بانتظار الاعتماد. حين يبلغ الحد الأدنى أو دونه يُقترح ما يرفعه إلى الحد الأعلى (بلا حد أعلى: ضعف الأدنى)، بما لا يتجاوز المتاح في الرئيسي. طلب التجديد «مطلوب» فقط ويُصرف من قائمة التحويلات.</div>
        <div className="tw"><table className="tb" data-lv-table>
          <thead><tr><th>الصنف</th><th>الوحدة</th><th style={{ textAlign: 'end' }}>الرصيد</th><th style={{ textAlign: 'end' }}>المتوقع</th><th>الأدنى</th><th>الأعلى</th><th style={{ textAlign: 'end' }}>المقترح</th></tr></thead>
          <tbody>{items.filter(it => it.isActive !== false).map(it => { const L = whLevelOf(org, lvW, it); const r = lvMap.get(it.id); const fc = q3(lvFc[it.id] || 0);
            if (!lvF && !(L.min > 0) && !qOf(lvW.id, it.id)) return null;
            return (<tr key={it.id}><td>{it.name}</td><td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{it.unit}</td>
              <td className="num" style={{ textAlign: 'end' }}>{qOf(lvW.id, it.id)}</td><td className="num" style={{ textAlign: 'end' }}>{fc}</td>
              {lvF ? <><td><input className="inp n" style={{ width: 80 }} inputMode="decimal" aria-label={'الأدنى ' + it.name} value={lvF[it.id]?.min ?? ''} onChange={e => setLvF(f => ({ ...f, [it.id]: { ...(f[it.id] || {}), min: e.target.value.replace(/[^\d.]/g, '') } }))} /></td>
                <td><input className="inp n" style={{ width: 80 }} inputMode="decimal" aria-label={'الأعلى ' + it.name} value={lvF[it.id]?.max ?? ''} onChange={e => setLvF(f => ({ ...f, [it.id]: { ...(f[it.id] || {}), max: e.target.value.replace(/[^\d.]/g, '') } }))} /></td></>
                : <><td className="num">{L.min || '—'}{L.src === 'item' && L.min > 0 ? <span style={{ fontSize: 9.5, color: 'var(--faint)' }}> عام</span> : null}</td><td className="num">{L.max || '—'}</td></>}
              <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{r ? <>{r.qty}{r.upDef ? <span className="badge b-dim" style={{ marginInlineStart: 4 }}>افتراضي</span> : null}{r.short ? <span className="badge b-rose" style={{ marginInlineStart: 4 }}>الرئيسي لا يكفي ({r.need})</span> : null}</> : '—'}</td></tr>); })}
          </tbody></table></div>
      </div>}

      <div className="card">
        <div className="card-t" style={{ marginBottom: 8 }}><Truck size={15} color="var(--brass)" />التحويلات بين المستودعات</div>
        <div className="tw"><table className="tb">
          <thead><tr><th>الرقم</th><th>إلى</th><th>الأصناف</th><th>الحالة</th><th>التواريخ</th><th></th></tr></thead>
          <tbody>
            {transfers.filter(t => t.kind !== 'b2b-in').slice(0, 150).map(t => {
              const inC = t.kind === 'b2b' ? inCopyOf(t) : null;
              const stShown = inC ? inC.status : t.status;
              const [c, tx] = WH_ST[stShown] || ['b-dim', stShown];
              const diff = t.status === 'received' && (t.lines || []).some(l => Math.abs((Number(l.qtySent) || 0) - (Number(l.qtyRecv) || 0)) > 0.0005);
              return (
                <tr key={t.id}>
                  <td className="num" style={{ fontSize: 11 }}>{t.no}</td>
                  <td style={{ fontSize: 12 }}>{t.kind ? <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>{WH_KIND[t.kind]}<br /></span> : null}{t.kind ? whName(org, t.fromWh) + ' ← ' : ''}{whName(org, t.toWh)}</td>
                  <td style={{ fontSize: 11.5 }}>{(t.lines || []).map(l => itemOf(l.itemId).name + ' ' + (t.status === 'requested' ? l.qtyReq : t.status === 'received' ? (l.qtyRecv + (Math.abs((Number(l.qtySent) || 0) - (Number(l.qtyRecv) || 0)) > 0.0005 ? ' من ' + l.qtySent : '')) : l.qtySent)).join('، ')}</td>
                  <td><span className={'badge ' + c}>{tx}</span>{diff && <span className="badge b-rose" style={{ marginInlineStart: 4 }}>فرق استلام</span>}
                    {t.backOf && <span className="badge b-dim" style={{ marginInlineStart: 4 }} title={'متبقٍّ من طلب ' + (t.boRoot || '')}>متبقٍّ</span>}
                    {t.boSkipped && <span className="badge b-dim" style={{ marginInlineStart: 4 }}>أُسقط الباقي</span>}
                    {(() => { const lt = trfLate(inC || t, todayR, WC.lateDays); return lt ? <span className="badge b-rose" data-trf-late style={{ marginInlineStart: 4 }}>{lt === 'recv' ? 'متأخر بالاستلام' : 'متأخر بالصرف'} · {trfAgeDays(inC || t, todayR)} يوم</span> : null; })()}
                    {t.cancelNote && <div style={{ fontSize: 10, color: 'var(--faint)' }}>سبب الإلغاء: {t.cancelNote}</div>}</td>
                  <td style={{ fontSize: 10.5, color: 'var(--dim)' }}>{(t.at || '').slice(0, 10)}{t.sentDate ? ' · صُرف ' + t.sentDate : ''}{t.receivedDate ? ' · استُلم ' + t.receivedDate : ''}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{canW && t.status === 'requested' && <><button className="btn sm pri" onClick={() => openSend(t)}><Send size={12} />صرف</button>
                    <button className="btn sm gh" onClick={() => cancelT(t)}><X size={12} /></button></>}
                    {canW && t.kind === 'b2b' && t.status === 'proposed' && <><button className="btn sm pri" onClick={() => approveB2B(t)}><Check size={12} />اعتماد</button>
                    <button className="btn sm gh" style={{ color: 'var(--rose)' }} onClick={() => rejectT(t)}><X size={12} />رفض</button></>}
                    {canW && t.kind === 'return' && t.status === 'sent' && <button className="btn sm pri" onClick={() => setRetF({ id: t.id, no: t.no, lines: (t.lines || []).map(l => ({ ...l, qtyRecv: l.qtySent })) })}><Check size={12} />استلام</button>}</td>
                </tr>);
            })}
            {transfers.length === 0 && <tr><td colSpan={6}><div className="empty">لا تحويلات بعد — تطلبها الفروع من شاشة «مستودع الفرع» أو يبادر بها المركز</div></td></tr>}
          </tbody>
        </table></div>
      </div>

      {sendF && (
        <Modal title={sendF.id ? 'صرف طلب تحويل' : 'تحويل جديد من المستودع الرئيسي'} icon={Send} onClose={() => setSendF(null)}
          foot={<><button className="btn pri" disabled={sendBusy} onClick={send}><Send size={14} />صرف — تصبح البضاعة في الطريق</button><button className="btn gh" onClick={() => setSendF(null)}>إلغاء</button></>}>
          <Field label="إلى المستودع">
            <select className="inp sel" value={sendF.toWh} disabled={!!sendF.id} onChange={e => setSendF(f => ({ ...f, toWh: e.target.value }))}>
              {whs.filter(w => w.kind === 'branch').map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
          <Field label="الكميات المصروفة (يمكن صرف أقل من المطلوب)">
            <WhLines items={items} lines={sendF.lines} setLines={(fn) => setSendF(f => ({ ...f, lines: typeof fn === 'function' ? fn(f.lines) : fn }))} field="qtySent" max={(id) => qOf(MAIN_WH, id)} lotsOf={(id) => lotsFor(LOTS, MAIN_WH, id)} />
          </Field>
          <Field label="ملاحظة"><input className="inp" value={sendF.note} onChange={e => setSendF(f => ({ ...f, note: e.target.value }))} /></Field>
          {(() => { const sh = negTrfShort(sendF.lines.filter(l => l.itemId).map(l => ({ itemId: l.itemId, qtySent: Number(l.qtySent) || 0 })), SB.byWh[MAIN_WH] || {}); if (!sh.length || !NEG) return null;
            return <div className="note" data-neg-send style={{ borderInlineStart: '3px solid var(--amber, #E0A458)' }}>
              <b>صرف بالسالب قبل إدخال فاتورة المورد:</b> {sh.map(x => itemOf(x.itemId).name + ' (المتاح ' + x.have + '، يصبح ' + q3(x.have - x.send) + ')').join('، ')}
              <Field label="السبب (إلزامي)"><input className="inp" aria-label="سبب الصرف بالسالب" value={sendF.negWhy || ''} placeholder="مثال: وصلت البضاعة من المورد والفاتورة لم تصل" onChange={e => setSendF(f => ({ ...f, negWhy: e.target.value }))} /></Field>
            </div>; })()}
          {WC.backorder && sendF.id && (() => { const o = (ops.whTransfers || []).find(t => t.id === sendF.id); const bo = o ? trfApplySend([o], o.id, sendF.lines.filter(l => l.itemId).map(l => ({ itemId: l.itemId, qtySent: Number(l.qtySent) || 0 })), {}, { backorder: true }).bo : null;
            return bo ? <label className="row" data-bo-opt style={{ gap: 6, fontSize: 12.5, alignItems: 'center' }}><input type="checkbox" checked={sendF.bo !== false} onChange={e => setSendF(f => ({ ...f, bo: e.target.checked }))} />
              إنشاء طلب متبقٍّ بالباقي ({bo.lines.map(l => itemOf(l.itemId).name + ' ' + l.qtyReq).join('، ')}) — يبقى «مطلوبًا» حتى يُصرف أو يُلغى بسبب</label> : null; })()}
        </Modal>
      )}
      {cfgF && (
        <Modal title="إعدادات دورة التحويل بين المستودعات" icon={Truck} onClose={() => setCfgF(null)}
          foot={<><button className="btn pri" onClick={saveCfg}><Check size={14} />حفظ</button><button className="btn gh" onClick={() => setCfgF(null)}>إلغاء</button></>}>
          <label className="row" style={{ gap: 6, fontSize: 13, alignItems: 'center', marginBottom: 6 }}><input type="checkbox" aria-label="الطلب المتبقي" checked={!!cfgF.backorder} onChange={e => setCfgF(f => ({ ...f, backorder: e.target.checked }))} />الطلب المتبقي عند الصرف الجزئي</label>
          <div className="hint" style={{ marginBottom: 10 }}>حين يصرف المستودع الرئيسي أقل مما طلبه الفرع، يُنشأ طلب جديد بالباقي بحالة «مطلوب» (مثل Backorder في Odoo). لا حركة مخزون ولا قيد حتى يُصرف.</div>
          <Field label="تنبيه التأخر بعد (أيام، 0 = مطفأ)"><input className="inp n" inputMode="numeric" aria-label="أيام التأخر" value={cfgF.lateDays} placeholder="2" onChange={e => setCfgF(f => ({ ...f, lateDays: e.target.value.replace(/[^\d]/g, '') }))} /></Field>
          <label className="row" style={{ gap: 6, fontSize: 13, alignItems: 'center', margin: '10px 0 6px' }}><input type="checkbox" aria-label="حدود كل فرع" checked={!!cfgF.levels} onChange={e => setCfgF(f => ({ ...f, levels: e.target.checked }))} />حد أدنى وأعلى لكل فرع وتجديد المخزون</label>
          <div className="hint" style={{ marginBottom: 10 }}>لكل صنف حدّان في كل مستودع فرع (مثل قواعد إعادة الطلب في Odoo وحدود المستودع في SAP Business One). الصنف بلا حد للفرع يبقى على حده العام.</div>
          <label className="row" style={{ gap: 6, fontSize: 13, alignItems: 'center', margin: '10px 0 6px' }}><input type="checkbox" aria-label="الصرف بالسالب" disabled={FIFO} checked={!!cfgF.negTransfer && !FIFO} onChange={e => setCfgF(f => ({ ...f, negTransfer: e.target.checked }))} />السماح بصرف التحويل بالسالب قبل إدخال فاتورة المورد</label>
          <div className="hint" style={{ marginBottom: 10 }}>{FIFO ? 'غير متاح مع طريقة «الوارد أولًا يصرف أولًا» — طبقات التكلفة لا تُصحَّح بعد الصرف.' : 'من المستودع الرئيسي فقط وبسبب مكتوب. يُصرف بالمتوسط المرجّح الحالي، ويُعاد حساب المتوسط حين تُدخل فاتورة الشراء. الأرصدة السالبة تظهر تنبيهًا حتى تُغطّى.'}</div>
          <div className="hint">تحويل في الطريق لم يُستلم، أو طلب لم يُصرف، بعد هذا العدد من الأيام (بتوقيت الرياض) يظهر «متأخرًا» مع قيمته المعلّقة في «بضاعة في الطريق».</div>
        </Modal>
      )}
      {retF && (
        <Modal title={'استلام إرجاع ' + (retF.no || '')} icon={Truck} onClose={() => setRetF(null)}
          foot={<><button className="btn pri" onClick={receiveReturn}><Check size={14} />تأكيد الاستلام في الرئيسي</button><button className="btn gh" onClick={() => setRetF(null)}>إلغاء</button></>}>
          {retF.lines.map((l, i) => (
            <div key={i} className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <span style={{ flex: 1, fontSize: 12.5 }}>{itemOf(l.itemId).name} <span style={{ color: 'var(--faint)', fontSize: 11 }}>(مُرسَل {l.qtySent})</span></span>
              <input className="inp n" style={{ width: 120 }} inputMode="decimal" value={l.qtyRecv} onChange={e => setRetF(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, qtyRecv: e.target.value } : x) }))} />
            </div>))}
        </Modal>
      )}
      {ren && (
        <Modal title="تعديل اسم المستودع" icon={PenLine} onClose={() => setRen(null)} foot={<><button className="btn pri" onClick={rename}><Check size={14} />حفظ</button><button className="btn gh" onClick={() => setRen(null)}>إلغاء</button></>}>
          <Field label="الاسم"><input className="inp" value={ren.name} onChange={e => setRen(r => ({ ...r, name: e.target.value }))} /></Field>
        </Modal>
      )}
    </>
  );
}
