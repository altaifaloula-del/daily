/** v56.265 — دورة التحويل: الطلب المتبقي (Backorder) والتحويلات المتأخرة — بيانات اصطناعية فقط */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { whCfgOf, trfRemainder, trfBackorder, trfApplySend, trfLate, trfLateSummary, riyadhDay, riyadhToday } from '../wh-transfer-core.js';

const REQ = { id: 'wtr1', no: 'REQ-20261201-ABC', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', status: 'requested', requestedBy: 'مدير فرع', at: '2026-12-01T08:00:00.000Z',
  lines: [{ itemId: 'i1', qtyReq: 10, qtySent: 0, qtyRecv: 0 }, { itemId: 'i2', qtyReq: 5, qtySent: 0, qtyRecv: 0 }, { itemId: 'i3', qtyReq: 2, qtySent: 0, qtyRecv: 0 }] };
const SENT = [{ itemId: 'i1', qtyReq: 10, qtySent: 6 }, { itemId: 'i2', qtyReq: 5, qtySent: 5 }, { itemId: 'i3', qtyReq: 2, qtySent: 0 }];
const STAMP = { status: 'sent', sentDate: '2026-12-02', sentBy: 'أمين المستودع', sentAt: '2026-12-02T09:00:00.000Z' };

test('الإعداد: غياب المفتاح = مطفأ، والأيام بين 0 و60', () => {
  assert.deepEqual(whCfgOf({}), { backorder: false, lateDays: 0 });
  assert.deepEqual(whCfgOf(null), { backorder: false, lateDays: 0 });
  assert.deepEqual(whCfgOf({ whCfg: { backorder: 'yes', lateDays: -3 } }), { backorder: false, lateDays: 0 });
  assert.deepEqual(whCfgOf({ whCfg: { backorder: true, lateDays: 2.7 } }), { backorder: true, lateDays: 2 });
  assert.equal(whCfgOf({ whCfg: { lateDays: 999 } }).lateDays, 60);
});

test('الباقي يُحسب قبل حذف الأسطر الصفرية: البند المصروف صفرًا ينتقل كاملًا', () => {
  assert.deepEqual(trfRemainder(REQ.lines, SENT), [{ itemId: 'i1', qtyReq: 4, qtySent: 0, qtyRecv: 0 }, { itemId: 'i3', qtyReq: 2, qtySent: 0, qtyRecv: 0 }]);
  // صرف أكثر من المطلوب أو صنف مضاف عند الصرف لا يولّد باقيًا سالبًا
  assert.deepEqual(trfRemainder([{ itemId: 'i1', qtyReq: 3 }], [{ itemId: 'i1', qtySent: 5 }, { itemId: 'i9', qtySent: 1 }]), []);
  // التجميع بالصنف عند تكرار السطر
  assert.deepEqual(trfRemainder([{ itemId: 'i1', qtyReq: 3 }, { itemId: 'i1', qtyReq: 2 }], [{ itemId: 'i1', qtySent: 4.9995 }]), []);
});

test('سجل المتبقي: معرّف ثابت، ترقيم BO1 ثم BO2، backOf للطلب الأول، at جديد ووقت الطلب الأصلي محفوظ', () => {
  const bo = trfBackorder(REQ, SENT, { at: '2026-12-02T09:00:00.000Z', by: 'أمين المستودع' });
  assert.equal(bo.id, 'wtr1-bo'); assert.equal(bo.no, 'REQ-20261201-ABC-BO1'); assert.equal(bo.status, 'requested');
  assert.equal(bo.backOf, 'wtr1'); assert.equal(bo.backFrom, 'wtr1'); assert.equal(bo.reqAt, REQ.at); assert.equal(bo.at, '2026-12-02T09:00:00.000Z');
  assert.deepEqual([bo.fromWh, bo.toWh, bo.branchId], ['wh-main', 'wh-b1', 'b1']);
  const bo2 = trfBackorder(bo, [{ itemId: 'i1', qtySent: 1 }], { at: '2026-12-03T09:00:00.000Z' });
  assert.equal(bo2.no, 'REQ-20261201-ABC-BO2'); assert.equal(bo2.backOf, 'wtr1'); assert.equal(bo2.backFrom, 'wtr1-bo'); assert.equal(bo2.reqAt, REQ.at);
  assert.deepEqual(bo2.lines.map(l => [l.itemId, l.qtyReq]), [['i1', 3], ['i3', 2]]);
  // لا متبقي لفرع←فرع أو إرجاع أو طلب غير «مطلوب» أو صرف كامل
  assert.equal(trfBackorder({ ...REQ, kind: 'b2b' }, SENT), null);
  assert.equal(trfBackorder({ ...REQ, status: 'sent' }, SENT), null);
  assert.equal(trfBackorder(REQ, REQ.lines.map(l => ({ itemId: l.itemId, qtySent: l.qtyReq }))), null);
});

test('الصرف مع المتبقي: لا تكرار عند إعادة المحاولة، ومجموع المعلّق = المطلوب أصلًا', () => {
  const r1 = trfApplySend([REQ], 'wtr1', SENT, STAMP, { backorder: true, at: 'x' });
  assert.equal(r1.list.length, 2); assert.ok(r1.bo);
  const sent = r1.list.find(t => t.id === 'wtr1');
  assert.equal(sent.status, 'sent'); assert.deepEqual(sent.lines.map(l => l.itemId), ['i1', 'i2'], 'الأسطر الصفرية تُحذف من المصروف');
  const tot = (id) => r1.list.reduce((s, t) => s + (t.lines || []).filter(l => l.itemId === id).reduce((a, l) => a + (t.status === 'sent' ? l.qtySent : l.qtyReq), 0), 0);
  assert.deepEqual([tot('i1'), tot('i2'), tot('i3')], [10, 5, 2]);
  // إعادة تطبيق الحفظ نفسه (نقر مزدوج/إعادة محاولة) على القائمة الناتجة: الأصل لم يعد «مطلوبًا» فلا شيء يتغير
  const r2 = trfApplySend(r1.list, 'wtr1', SENT, STAMP, { backorder: true, at: 'y' });
  assert.equal(r2.list, r1.list); assert.equal(r2.bo, null);
  // سجل بالمعرّف نفسه موجود مسبقًا (سباق بين جهازين) لا يُضاف مرة ثانية
  const r3 = trfApplySend([REQ, { id: 'wtr1-bo', status: 'requested', lines: [] }], 'wtr1', SENT, STAMP, { backorder: true });
  assert.equal(r3.list.filter(t => t.id === 'wtr1-bo').length, 1);
});

test('الميزة مطفأة: الصرف كما كان تمامًا بلا متبقٍّ ولا حقول جديدة', () => {
  const r = trfApplySend([REQ], 'wtr1', SENT, STAMP, { backorder: false });
  assert.equal(r.list.length, 1); assert.equal(r.bo, null);
  const t = r.list[0]; assert.equal('boSkipped' in t, false); assert.equal('backOf' in t, false);
  assert.deepEqual(t.lines.map(l => [l.itemId, l.qtySent]), [['i1', 6], ['i2', 5]]);
});

test('إسقاط الباقي عمدًا يُعلَّم boSkipped على الأصل', () => {
  const r = trfApplySend([REQ], 'wtr1', SENT, STAMP, { backorder: true, keep: false });
  assert.equal(r.list.length, 1); assert.equal(r.skipped, true); assert.equal(r.list[0].boSkipped, true);
  const full = trfApplySend([REQ], 'wtr1', REQ.lines.map(l => ({ ...l, qtySent: l.qtyReq })), STAMP, { backorder: true, keep: false });
  assert.equal('boSkipped' in full.list[0], false, 'لا باقي = لا علامة');
});

test('يوم الرياض: 22:30 UTC = اليوم التالي، ونص تاريخ فقط كما هو', () => {
  assert.equal(riyadhDay('2026-12-01T22:30:00.000Z'), '2026-12-02');
  assert.equal(riyadhDay('2026-12-01T20:59:00.000Z'), '2026-12-01');
  assert.equal(riyadhDay('2026-12-01'), '2026-12-01');
  assert.equal(riyadhToday(Date.parse('2026-12-15T21:30:00Z')), '2026-12-16');
});

test('التأخر: في الطريق من يوم الصرف، والطلب من يوم الطلب، وفرع←فرع لا يُعدّ مرتين', () => {
  const T = '2026-12-05';
  assert.equal(trfLate({ status: 'sent', sentDate: '2026-12-02' }, T, 2), 'recv');
  assert.equal(trfLate({ status: 'sent', sentDate: '2026-12-03' }, T, 2), '', 'يومان بالضبط ليسا تأخرًا');
  assert.equal(trfLate({ status: 'requested', at: '2026-12-01T10:00:00Z' }, T, 2), 'send');
  assert.equal(trfLate({ status: 'proposed', kind: 'b2b', at: '2026-12-01T10:00:00Z' }, T, 2), 'send');
  assert.equal(trfLate({ status: 'sent', kind: 'b2b', sentDate: '2026-12-01' }, T, 2), '', 'الصادرة بعد الاعتماد تُعدّ بنسختها الواردة');
  assert.equal(trfLate({ status: 'sent', kind: 'b2b-in', sentDate: '2026-12-01' }, T, 2), 'recv');
  assert.equal(trfLate({ status: 'received', sentDate: '2026-11-01' }, T, 2), '');
  assert.equal(trfLate({ status: 'sent', sentDate: '2026-11-01' }, T, 0), '', 'مطفأ');
});

test('ملخص المتأخر بتكلفة لحظة الصرف (عرض فقط)', () => {
  const T = '2026-12-10';
  const L = [
    { id: 'a', status: 'sent', sentDate: '2026-12-01', lines: [{ itemId: 'i1', qtySent: 4 }, { itemId: 'i2', qtySent: 1 }] },
    { id: 'b2', kind: 'b2b', status: 'sent', sentDate: '2026-12-01', lines: [{ itemId: 'i1', qtySent: 9 }] },
    { id: 'b2-in', kind: 'b2b-in', linkId: 'b2', status: 'sent', sentDate: '2026-12-01', lines: [{ itemId: 'i1', qtySent: 9 }] },
    { id: 'r', status: 'requested', at: '2026-12-01T05:00:00Z', lines: [{ itemId: 'i1', qtyReq: 3 }] },
    { id: 'ok', status: 'sent', sentDate: '2026-12-09', lines: [{ itemId: 'i1', qtySent: 100 }] },
  ];
  const cost = { 'a:0': 2.5, 'a:1': 10, 'b2:0': 1 };
  const S = trfLateSummary(L, T, 3, (t, i) => cost[(t.kind === 'b2b-in' ? t.linkId : t.id) + ':' + i]);
  assert.equal(S.recv, 2); assert.equal(S.send, 1); assert.equal(S.recvVal, 4 * 2.5 + 10 + 9 * 1);
  assert.deepEqual(trfLateSummary(L, T, 0), { recv: 0, send: 0, recvVal: 0, ids: [] });
});

test('الربط بالواجهة: الصرف يمر بـ trfApplySend، والإعداد مدقَّق، وسبب إلزامي لإلغاء المتبقي', () => {
  const W = fs.readFileSync(new URL('../mods/inv/WarehousesPanel.jsx', import.meta.url), 'utf8');
  assert.match(W, /trfApplySend\(/);
  assert.match(W, /whCfgOf\(org\)/);
  assert.match(W, /targetId: 'whCfg'/);
  assert.match(W, /if \(t\.backOf\)[\s\S]{0,500}cancelNote: why/);
  assert.match(W, /data-trf-late/);
  const B = fs.readFileSync(new URL('../mods/inv/BranchWarehouse.jsx', import.meta.url), 'utf8');
  assert.match(B, /trfLate\(/);
});
