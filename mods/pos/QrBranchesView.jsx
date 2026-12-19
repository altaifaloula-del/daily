/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState } from 'react';
import { QrCode, Plus, Check, X, RefreshCw, Printer, Download } from 'lucide-react';
import { BranchForm, Modal, escH, newBranchDraft, openDocWin, qrAvg, qrF1, qrFs, qrOverall, qrRateUrl, qrSvg } from '../../App.jsx';
import { tbCss, tenantBrand } from '../../App.jsx';   // v56.0 ألوان مستندات المنشأة

import { brCodeNext } from '../../je-core.js';   // v56.344
import { qrDlvOn, qrDlvClean, qrDlvErr, qrBranchDoc, QR_DLV_TPL, QR_DLV_MAX } from '../../qr-dlv.js';   // v56.376 قرار المجلس 10
import { nowISO } from '../../App.jsx';
export function QrBranchesView({ org, brs, fb, pub, canPublish, canAddBranch, commitOrg, say, me }) {
  const [busyId, setBusyId] = useState('');
  const [show, setShow] = useState(null);
  const [bNew, setBNew] = useState(null);   // مسودة فرع جديد (نفس نموذج «الفروع والمستخدمون»)
  const company = String((org.company || {}).name || '').slice(0, 80);
  // v56.376 قرار المجلس 10: «تقييم ما بعد التسليم» (مطفأ افتراضيًا) — مفتاح المنشأة لمسؤول النظام، ونوع كل فرع وبنوده من المركز
  const dlvOn = qrDlvOn(org);
  // المراجعة: فرع منشور بتقييم التسليم يبقى ظاهرًا بنوعه وزر الرجوع حتى لو أُطفئ المفتاح (الصفحة العامة تتبع مستند الفرع لا المفتاح)
  const dlvAny = dlvOn || Object.values(pub || {}).some(x => x && x.mode === 'dlv');
  const [dlvEd, setDlvEd] = useState(null);   // { b, text }
  const [dlvBusy, setDlvBusy] = useState(false);
  const flipDlv = async () => {
    if (dlvBusy) return; setDlvBusy(true);
    try {
      const ok = await commitOrg(o => ({ ...o, qrCfg: { ...(o.qrCfg || {}), dlv: !dlvOn, at: nowISO() } }),
        { actionType: 'settings', targetType: 'system_settings', targetId: 'qrCfg', title: (dlvOn ? 'أوقف ' : 'فعّل ') + 'تقييم ما بعد التسليم' });
      if (ok) say(dlvOn ? 'أُوقف — الفروع المنشورة بتقييم التسليم تبقى كما هي حتى تُعاد لتقييم المطعم' : 'فُعّل ✓ — اختر «بنود التسليم» لكل فرع');
    } finally { setDlvBusy(false); }
  };

  /** dlv: undefined = يبقى نوع الفرع وبنوده كما هي، مصفوفة = تقييم ما بعد التسليم ببنودها، null = تقييم المطعم */
  const publish = async (b, active, dlv) => {
    setBusyId(b.id);
    try {
      const f = await qrFs();
      await f.setDoc(f.doc(f.db, 'qr_branches', b.id), { ...qrBranchDoc(b, company, active, pub[b.id], dlv), updatedAt: f.serverTimestamp() });
      say(dlv !== undefined ? (dlv ? 'صار فرع ' + b.name + ' يستقبل تقييم ما بعد التسليم ✓' : 'عاد فرع ' + b.name + ' لتقييم المطعم') : active ? 'فُعِّل استقبال التقييمات لفرع ' + b.name + ' ✓' : 'أُوقف استقبال التقييمات لفرع ' + b.name);
    } catch (e) {
      say('تعذّر الحفظ: ' + ((e && e.code) === 'permission-denied' ? 'تفعيل الفروع لحسابات المركز فقط (أو لم تُنشر قواعد Firestore الجديدة)' : ((e && e.message) || 'خطأ')), 'no');
    }
    setBusyId('');
  };

  const copy = async (url) => {
    try { await navigator.clipboard.writeText(url); say('نُسخ الرابط ✓'); } catch { window.prompt('انسخ الرابط:', url); }
  };

  const downloadPng = (b) => {
    const svg = qrSvg(qrRateUrl(b.id), { ecl: 2, px: 1024 });
    if (!svg) return say('تعذّر توليد رمز QR', 'no');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024); x.drawImage(img, 0, 0, 1024, 1024);
      const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'QR-' + (b.name || b.id) + '.png'; a.click();
    };
    img.onerror = () => say('تعذّر تحويل الرمز إلى صورة', 'no');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  const printQr = (b) => {
    const w = openDocWin();
    if (!w) return say('اسمح بالنوافذ المنبثقة لطباعة الرمز', 'no');
    const url = qrRateUrl(b.id);
    const svg = qrSvg(url, { ecl: 2, px: 300 });
    const html = '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>رمز تقييم — ' + escH(b.name) + '</title>' +
      '<style>' + tbCss(tenantBrand(org)) + 'body{font-family:Tahoma,sans-serif;margin:0;padding:28px;display:flex;justify-content:center}.card{width:360px;border:2px solid var(--tb-p,#1F2A37);border-radius:16px;padding:22px;text-align:center}' +
      '.co{font-size:13px;color:var(--tb-p,#1F2A37);font-weight:700}.t{font-size:24px;font-weight:800;margin:8px 0 2px}.br{font-size:13px;color:#555;margin-bottom:12px}.h{font-size:12px;color:#444;margin-top:10px}.u{font-family:monospace;font-size:9.5px;color:#888;direction:ltr;word-break:break-all;margin-top:8px}@media print{body{padding:0}}</style></head><body><div class="card">' +
      '<div class="co">' + escH(company) + '</div><div class="t">' + (pub[b.id] && pub[b.id].mode === 'dlv' ? 'قيّم تجربة التسليم' : 'قيّم تجربتك') + '</div><div class="br">' + escH(b.name) + '</div>' +
      (svg || '<div style="color:#b00">تعذّر توليد الرمز</div>') +
      '<div class="h">امسح الرمز بكاميرا الجوال — دقيقة واحدة وبدون تسجيل دخول</div><div class="u">' + escH(url) + '</div></div>' +
      '</body></html>';
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (_) { } }, 400);
  };

  // إضافة فرع للمنصة (نفس حفظ شاشة «الفروع والمستخدمون» وسجل تدقيقها) ثم تفعيل استقبال تقييماته مباشرة
  const addBranch = async (b) => {
    if (!String(b.name || '').trim()) return say('أدخل اسم الفرع', 'no');
    const ok = await commitOrg(d => ({ ...d, branches: [...(d.branches || []), b.posCode ? b : { ...b, posCode: brCodeNext(d.branches) }] }), {   // v56.344 رمز الفرع تلقائيًا   // v56.73: صف ربط حسابات الفرع يكتبه commitOrg في الحفظ نفسه حين يُفعَّل (مع رموز قيود التاريخ)
      actionType: 'create', targetType: 'branch', targetId: b.id, branchName: b.name,
      title: 'أضاف فرعاً جديداً', details: `${b.name} — ${b.city || ''} (من وحدة تقييم العملاء)`
    });
    if (!ok) return;
    setBNew(null);
    say('تمت إضافة الفرع ✓');
    await publish(b, true);
  };

  const showB = show ? (brs.find(b => b.id === show) || null) : null;

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <div className="card-h">
          <div className="card-t"><QrCode size={15} color="var(--brass)" />رموز التقييم للفروع</div>
          {canAddBranch && <button className="btn sm pri" onClick={() => setBNew(newBranchDraft())}><Plus size={13} />إضافة فرع</button>}
        </div>
        {me && me.role === 'system_admin' && commitOrg && <label className="row" style={{ gap: 6, fontSize: 12, minHeight: 44, cursor: 'pointer', marginBottom: 6 }}>
          <input type="checkbox" role="switch" checked={dlvOn} disabled={dlvBusy} onChange={flipDlv} data-qrdlv-switch />تقييم ما بعد التسليم (لمعارض الأثاث والسجاد بدل بنود المطعم)
        </label>}
        <div className="note" style={{ marginBottom: 10, fontSize: 11.5 }}>
          {canPublish
            ? 'فعّل استقبال التقييمات لكل فرع أولًا (ينشر للعامة اسم الفرع وبنود التقييم فقط)، ثم اطبع الرمز وضعه على الطاولات. الإيقاف يمنع الإرسال فورًا دون حذف أي تقييم.'
            : 'يفعّل حساب المركز استقبال التقييمات للفروع — يمكنك عرض رمز فرعك وطباعته بعد التفعيل.'}
        </div>
        <div className="tw">
          <table className="tb">
            <thead><tr><th>الفرع</th><th>الاستقبال</th>{dlvAny && <th>نوع التقييم</th>}<th>المتوسط</th><th>التقييمات</th><th>إجراءات</th></tr></thead>
            <tbody>
              {brs.map(b => {
                const p = pub[b.id];
                const mine = fb.filter(f => f.branchId === b.id);
                const stale = p && p.name !== b.name;
                return (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 700 }}>{b.name}{b.isActive === false && <span className="badge b-dim" style={{ marginInlineStart: 6 }}>فرع موقوف</span>}</td>
                    <td>
                      {p === undefined ? <span className="badge b-dim">…</span>
                        : p === null ? <span className="badge b-dim">غير مفعّل</span>
                          : p.active ? <span className="badge b-mint">يستقبل</span> : <span className="badge b-amber">موقوف</span>}
                      {stale && <span className="badge b-amber" style={{ marginInlineStart: 4 }}>الاسم يحتاج تحديث</span>}
                    </td>
                    {dlvAny && <td data-qrdlv-mode={b.id}>{p && p.mode === 'dlv' ? <span className="badge b-mint">ما بعد التسليم · {(p.items || []).length}</span> : <span className="badge b-dim">المطعم</span>}</td>}
                    <td><span className="num">{mine.length ? qrF1(qrAvg(mine.map(qrOverall))) + ' ★' : '—'}</span></td>
                    <td><span className="num">{mine.length}</span></td>
                    <td>
                      <div className="row" style={{ gap: 5 }}>
                        {canPublish && (!p || !p.active) && <button className="btn sm ok" disabled={busyId === b.id} onClick={() => publish(b, true)}><Check size={13} />تفعيل الاستقبال</button>}
                        {canPublish && p && p.active && <button className="btn sm gh" disabled={busyId === b.id} onClick={() => publish(b, false)}><X size={13} />إيقاف</button>}
                        {canPublish && stale && <button className="btn sm gh" disabled={busyId === b.id} onClick={() => publish(b, !!p.active)}><RefreshCw size={13} />تحديث الاسم</button>}
                        {p && <button className="btn sm" onClick={() => setShow(b.id)}><QrCode size={13} />رمز QR</button>}
                        {canPublish && (dlvOn || (p && p.mode === 'dlv')) && <button className="btn sm gh" disabled={busyId === b.id} onClick={() => setDlvEd({ b, text: ((p && p.mode === 'dlv' && p.items) || QR_DLV_TPL).join('\n') })} data-qrdlv-edit={b.id}>بنود التسليم</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!brs.length && <tr><td colSpan={dlvAny ? 6 : 5}><div className="empty">لا توجد فروع ضمن صلاحيتك.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {dlvEd && (() => { const err = qrDlvErr(dlvEd.text), p = pub[dlvEd.b.id];
        return <Modal title={'بنود تقييم ما بعد التسليم — ' + dlvEd.b.name} icon={QrCode} onClose={() => setDlvEd(null)}
          foot={<>
            {dlvOn && <button className="btn pri" disabled={!!err || busyId === dlvEd.b.id} onClick={async () => { await publish(dlvEd.b, p ? !!p.active : true, qrDlvClean(dlvEd.text)); setDlvEd(null); }} data-qrdlv-save>حفظ كتقييم ما بعد التسليم</button>}
            {p && p.mode === 'dlv' && <button className="btn gh" disabled={busyId === dlvEd.b.id} onClick={async () => { await publish(dlvEd.b, !!p.active, null); setDlvEd(null); }} data-qrdlv-food>رجوع لتقييم المطعم</button>}
            <button className="btn gh" onClick={() => setDlvEd(null)}>إغلاق</button>
          </>}>
          <div className="note" style={{ fontSize: 12, marginBottom: 8 }}>بند في كل سطر، من 1 إلى {QR_DLV_MAX} بنود. يرى العميل هذه البنود بعد مسح الرمز، ويُحفظ مع كل تقييم نص بنوده وقت الإرسال، فتعديل البنود لاحقًا لا يغيّر معنى التقييمات السابقة.</div>
          <textarea className="inp" rows={8} value={dlvEd.text} onChange={e => setDlvEd({ ...dlvEd, text: e.target.value })} data-qrdlv-text />
          {err && <div style={{ color: 'var(--rose)', fontSize: 12, marginTop: 6 }} data-qrdlv-err>{err}</div>}
        </Modal>; })()}

      {bNew && <BranchForm b={bNew} org={org} say={say} onSave={addBranch} onClose={() => setBNew(null)} />}

      {showB && (() => {
        const url = qrRateUrl(showB.id);
        return (
          <Modal title={'رمز تقييم — ' + showB.name} icon={QrCode} onClose={() => setShow(null)}
            foot={<>
              <button className="btn pri" onClick={() => printQr(showB)}><Printer size={14} />طباعة</button>
              <button className="btn" onClick={() => downloadPng(showB)}><Download size={14} />تحميل PNG</button>
              <button className="btn gh" onClick={() => copy(url)}>نسخ الرابط</button>
              <button className="btn gh" onClick={() => setShow(null)}>إغلاق</button>
            </>}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ display: 'inline-block', background: '#fff', padding: 10, borderRadius: 12, border: '1px solid var(--frame-o)' }}
                dangerouslySetInnerHTML={{ __html: qrSvg(url, { ecl: 2, px: 240 }) }} />
              <div style={{ direction: 'ltr', fontSize: 11.5, color: 'var(--sky)', marginTop: 10, wordBreak: 'break-all' }}>
                <a href={url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{url}</a>
              </div>
              {pub[showB.id] && !pub[showB.id].active && <div className="note" style={{ marginTop: 10, color: 'var(--amber)' }}>استقبال التقييمات موقوف لهذا الفرع — الرمز لن يقبل إرسالًا حتى التفعيل.</div>}
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
