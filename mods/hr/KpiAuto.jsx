/* اقتراح مؤشرات الأداء من بيانات المنصة (org.kpiAuto.on، معطّل افتراضيًا). المنطق في kpi-auto-core.js */
import React, { useEffect, useRef, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { ROLES, attToday, countedClosing, itemAvgCosts, money, nowISO, qrFs, qrOverall, wasteRows } from '../../App.jsx';
import { meterAdd } from '../../read-guard.js';
import { KPI_AUTO_LIMIT, kpiAutoKind, kpiAutoOn, kpiCsat, kpiMonthRange, kpiWaste } from '../../kpi-auto-core.js';

/** مفتاح التفعيل — لمسؤول النظام وحده */
export function KpiAutoSwitch({ org, me, commitOrg, say }) {
  const [busy, setBusy] = useState(false);
  if (!me || me.role !== 'system_admin') return null;
  const on = kpiAutoOn(org);
  const flip = async () => {
    if (busy) return; setBusy(true);
    try {
      const ok = await commitOrg(o => ({ ...o, kpiAuto: { ...(o.kpiAuto || {}), on: !on, at: nowISO() } }),
        { actionType: 'settings', targetType: 'system_settings', targetId: 'kpiAuto', title: (on ? 'أوقف ' : 'فعّل ') + 'اقتراح مؤشرات الأداء من البيانات' });
      if (ok) say(on ? 'أُوقف — القياسات المحفوظة تبقى كما هي' : 'فُعّل ✓');
    } finally { setBusy(false); }
  };
  return (
    <div className="card">
      <label className="row" style={{ gap: 6, minHeight: 44, cursor: 'pointer' }}>
        <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={flip} data-kpiauto-switch /><b>اقتراح مؤشرات الأداء من البيانات</b>
      </label>
      <div style={{ fontSize: 12, color: 'var(--dim)' }}>يقترح «رضا العملاء» من تقييمات QR و«نسبة الهدر» من الهدر والمبيعات. الرقم للفرع كله، ولا يُحفظ إلا بعد مراجعتك.</div>
    </div>
  );
}

// قراءة تقييمات الفرع للشهر — عند الطلب فقط (كل تقييم قراءة من حصة Firestore اليومية)
const _fbMemo = new Map();   // ذاكرة الجلسة 5 دقائق: التنقل بين الأشهر لا يعيد القراءة
async function loadMonth(branchId, range) {
  const mk = branchId + '|' + range[0], hit = _fbMemo.get(mk); if (hit && Date.now() - hit.at < 300000) return hit.v;
  const f = await qrFs(); if (!f) return null;
  const q = f.query(f.collection(f.db, 'qr_feedback'), f.where('branchId', '==', branchId), f.where('createdAt', '>=', f.Timestamp.fromMillis(range[0])),
    f.where('createdAt', '<', f.Timestamp.fromMillis(range[1])), f.orderBy('createdAt', 'desc'), f.limit(KPI_AUTO_LIMIT));
  return new Promise((ok, no) => { let un = null, done = false;
    const end = (fn, v) => { if (done) return; done = true; if (un) un(); fn(v); };
    // لا نسخة الذاكرة المحلية: العينة الناقصة تعطي نسبة خاطئة
    un = f.onSnapshot(q, { includeMetadataChanges: true }, s => { if (s.metadata.fromCache) return; const v = s.docs.map(d => d.data()); meterAdd('qr_feedback', Math.max(1, v.length)); _fbMemo.set(mk, { at: Date.now(), v }); end(ok, v); }, e => end(no, e));
    if (done) un();
    setTimeout(() => end(no, new Error('timeout')), 15000); });
}

export function KpiSuggest({ org, ops, me, k, branchId, ym, onUse, load = loadMonth }) {
  const [r, setR] = useState(null); const [busy, setBusy] = useState(false);
  const key = branchId + '|' + ym + '|' + k.id, cur = useRef(key); cur.current = key;
  useEffect(() => { setR(null); setBusy(false); }, [key]);
  const kind = kpiAutoKind(k), all = (ROLES[me.role] || {}).scope === 'all';
  if (!kpiAutoOn(org) || !kind || (kind === 'waste' && !all)) return null;   // الفرع لا يرى التكاليف
  const calc = async () => {
    const at = key;
    if (kind === 'waste') return setR(kpiWaste(wasteRows(org, ops, itemAvgCosts(org, ops)), (ops.closings || []).filter(countedClosing), branchId, ym));
    const range = kpiMonthRange(ym); if (!range) return setR({ err: 'الفرع أو الشهر غير صالح' });
    setBusy(true);
    let out; try { const L = await load(branchId, range); out = L ? kpiCsat(L.map(qrOverall)) : { err: 'التقييمات غير متاحة في هذا الوضع' }; }
    catch (e) { out = { fail: true, err: (e && e.code) === 'permission-denied' ? 'لا تملك صلاحية تقييمات هذا الفرع' : 'تعذّرت قراءة التقييمات' }; }
    if (cur.current === at) { setR(out); setBusy(false); }   // تغيّر الفرع أو الشهر أثناء القراءة ⇒ تُهمل
  };
  const st = { fontSize: 11, color: 'var(--dim)', marginTop: 4 };
  if (!r) return <button className="btn sm gh" style={{ marginTop: 4, minHeight: 44 }} disabled={busy} aria-busy={busy} onClick={calc} data-kpiauto-calc={kind}><RefreshCw size={12} className={busy ? 'spin' : ''} />اقترح</button>;
  if (r.err) return (
    <div data-kpiauto-err={kind}>
      <div role={r.fail ? 'alert' : 'status'} style={{ ...st, ...(r.fail ? { color: 'var(--rose)' } : {}) }}>{r.err}</div>
      <button className="btn sm gh" style={{ marginTop: 4, minHeight: 44 }} disabled={busy} onClick={calc} data-kpiauto-calc={kind} autoFocus><RefreshCw size={12} className={busy ? 'spin' : ''} />إعادة المحاولة</button>
    </div>
  );
  return (
    <div style={st} role="status" data-kpiauto={kind}>
      <div><span>المقترح</span> <b className="num">{r.value}%</b>{ym === attToday().slice(0, 7) && <> · <span>حتى اليوم</span></>}</div>
      <div>{kind === 'csat' ? <><span>عدد التقييمات</span> <span className="num">{r.n}</span></> : <><span>هدر</span> <span className="num">{money(r.waste)}</span> ÷ <span>مبيعات</span> <span className="num">{money(r.sales)}</span></>}</div>
      <div>رقم الفرع كله، لا الموظف وحده</div>
      {kind === 'csat' && <div>التقييمات مفتوحة للجميع وغير موثّقة</div>}
      <button className="btn sm" style={{ marginTop: 4, minHeight: 44 }} autoFocus onClick={() => onUse(String(r.value))} data-kpiauto-use={kind}><Check size={12} />استخدام</button>
    </div>
  );
}
