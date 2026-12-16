/** v56.309 — صرف تحويل بالسالب قبل فاتورة المورد (قرار المالك «السماح للكمية بالسالب») — بيانات اصطناعية فقط */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { negTrfOn, negTrfExempt, negTrfShort } from '../wh-transfer-core.js';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const WH = [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'الفرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }];
const ORG = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الفرع', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'i1', name: 'زيت', unit: 'لتر', type: 'stock', cost: 10 }, { id: 'i2', name: 'أرز', unit: 'كجم', type: 'stock', cost: 5 }],
  suppliers: [{ id: 's1', name: 'مورد' }], warehouses: WH, ...x });
const NEG = { reason: 'الفاتورة لم تصل', by: 'أمين المستودع', at: '2026-03-02T08:00:00Z', items: ['i1'], short: [{ itemId: 'i1', have: 0, send: 10, short: 10 }] };
const T = (x = {}) => ({ id: 't1', no: 'TRF-1', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', status: 'sent', sentDate: '2026-03-02', at: '2026-03-02T08:00:00Z',
  lines: [{ itemId: 'i1', qtyReq: 10, qtySent: 10, qtyRecv: 0 }], ...x });

test('المفتاح: مطفأ افتراضيًا، true فقط يفعّله، ولا يعمل مع FIFO', () => {
  assert.equal(negTrfOn({}, 'avg'), false);
  assert.equal(negTrfOn(null, 'avg'), false);
  assert.equal(negTrfOn({ whCfg: { negTransfer: 'yes' } }, 'avg'), false);
  assert.equal(negTrfOn({ whCfg: { negTransfer: true } }, 'avg'), true);
  assert.equal(negTrfOn({ whCfg: { negTransfer: true } }, 'fifo'), false);
});

test('الأصناف المتجاوزة للرصيد: تجميع بالصنف، وما يكفي رصيده لا يُذكر', () => {
  assert.deepEqual(negTrfShort([{ itemId: 'i1', qtySent: 6 }, { itemId: 'i1', qtySent: 4 }, { itemId: 'i2', qtySent: 3 }], { i1: 2, i2: 3 }),
    [{ itemId: 'i1', have: 2, send: 10, short: 8 }]);
  // رصيد سالب قائم: العجز = كل المصروف
  assert.deepEqual(negTrfShort([{ itemId: 'i1', qtySent: 5 }], { i1: -3 }), [{ itemId: 'i1', have: -3, send: 5, short: 5 }]);
  assert.deepEqual(negTrfShort([{ itemId: 'i1', qtySent: 0 }], {}), []);
});

test('الاستثناء: فقط التحويل الموسوم الذي صار «في الطريق» في هذا الحفظ، من الرئيسي، ولأصناف الوسم، وبكميته', () => {
  assert.deepEqual([...negTrfExempt([T({ status: 'requested', negOk: undefined })], [T({ negOk: NEG })])], [['wh-main|i1', 10]]);
  assert.equal(negTrfExempt([], [T()]).size, 0, 'بلا وسم لا استثناء');
  assert.equal(negTrfExempt([T({ negOk: NEG })], [T({ negOk: NEG })]).size, 0, 'كان في الطريق قبل الحفظ: لا يُعاد الاستثناء');
  assert.equal(negTrfExempt([T({ negOk: NEG, status: 'received' })], [T({ negOk: NEG })]).size, 0, 'من «مستلم» إلى «في الطريق»: لا استثناء');
  assert.equal(negTrfExempt([], [T({ negOk: NEG, status: 'requested' })]).size, 0, 'طلب لم يُصرف');
  assert.equal(negTrfExempt([], [T({ negOk: NEG, fromWh: 'wh-b1', toWh: 'wh-main' })]).size, 0, 'من غير الرئيسي: لا استثناء');
  assert.equal(negTrfExempt([], [T({ negOk: NEG, kind: 'b2b' })]).size, 0, 'تحويل فرع لفرع: لا استثناء');
  assert.equal(negTrfExempt([], [T({ negOk: { reason: 'x' } })]).size, 0, 'وسم بلا أصناف: لا استثناء');
  assert.equal(negTrfExempt([], [T({ negOk: NEG, lines: [{ itemId: 'i2', qtySent: 5 }] })]).size, 0, 'صنف خارج الوسم');
});

test('الحارس المركزي: يمنع بلا تفعيل، ويسمح بالتحويل الموسوم وحده عند التفعيل، ولا يسمح بغيره', () => {
  const base = { stockMoves: [], whMoves: [], whTransfers: [] };
  const withT = (t) => ({ ...base, whTransfers: [t] });
  // قبل: مطفأ ⇒ يُمنع (كما كان)
  assert.equal(E.negStockChanges(ORG(), base, withT(T({ negOk: NEG }))).length, 1, 'مطفأ: يمنع');
  // مفعّل + موسوم ⇒ يُسمح
  assert.deepEqual(E.negStockChanges(ORG({ whCfg: { negTransfer: true } }), base, withT(T({ negOk: NEG }))), [], 'مفعّل وموسوم: يُسمح');
  // مفعّل لكن بلا وسم ⇒ يُمنع
  assert.equal(E.negStockChanges(ORG({ whCfg: { negTransfer: true } }), base, withT(T())).length, 1, 'بلا سبب: يمنع');
  // مفعّل مع FIFO ⇒ يُمنع
  assert.equal(E.negStockChanges(ORG({ whCfg: { negTransfer: true }, costCfg: { method: 'fifo' } }), base, withT(T({ negOk: NEG }))).length, 1, 'FIFO: يمنع');
  // صرف مستودع عادي في الحفظ نفسه لصنف آخر يبقى ممنوعًا
  const mixed = { ...withT(T({ negOk: NEG })), stockMoves: [{ id: 'm9', itemId: 'i2', qty: -4, kind: 'out', whId: 'wh-main' }] };
  assert.deepEqual(E.negStockChanges(ORG({ whCfg: { negTransfer: true } }), base, mixed).map(x => x.itemId), ['i2'], 'صنف آخر سالب بغير التحويل: يمنع');
  // الصنف نفسه بصرف إضافي في الحفظ نفسه: النقص يتجاوز كمية التحويل ⇒ يمنع
  const same = { ...withT(T({ negOk: NEG })), stockMoves: [{ id: 'm8', itemId: 'i1', qty: -500, kind: 'out', whId: 'wh-main' }] };
  assert.equal(E.negStockChanges(ORG({ whCfg: { negTransfer: true } }), base, same).length, 1, 'صرف زائد للصنف نفسه: يمنع');
  // نقرتان: التحويل الثاني بمعرّف جديد يُحكم عليه برصيده بعد الأول — كل منهما بكميته فقط
  const one = withT(T({ negOk: NEG }));
  assert.deepEqual(E.negStockChanges(ORG({ whCfg: { negTransfer: true } }), one, { ...one, whTransfers: [T({ id: 't2', negOk: NEG }), ...one.whTransfers] }), [], 'التحويل الثاني بسببه: يُسمح بكميته');
});

test('المحاسبة: صرف 10 بالسالب ثم فاتورة 10×12 ⇒ الكمية في الرئيسي تعود صفرًا، والميزان متوازن، وإجمالي المخزون في الأستاذ = التقييم', () => {
  const org = ORG({ purchaseCfg: { perpetualFrom: '2026-01' }, whCfg: { negTransfer: true } });
  const trf = T({ status: 'received', receivedDate: '2026-03-02', negOk: NEG, lines: [{ itemId: 'i1', qtyReq: 10, qtySent: 10, qtyRecv: 10 }] });
  const inv = { id: 'inv1', supplierId: 's1', supplierName: 'مورد', amount: 138, vatAmt: 18, taxable: true, date: '2026-03-04', paidAmount: 0, whId: 'wh-main', lines: [{ itemId: 'i1', qty: 10, unitCost: 12, net: 120, stock: true }] };
  const mv = { id: 'm1', whId: 'wh-main', itemId: 'i1', kind: 'purchase', qty: 10, unitCost: 12, invoiceId: 'inv1', date: '2026-03-04', at: '2026-03-04T08:00:00Z' };
  // قبل الفاتورة: الرئيسي -10
  assert.equal(E.stockByWh(org, { invoices: [], whMoves: [], stockMoves: [], whTransfers: [trf] }).byWh['wh-main'].i1, -10);
  const ops = { invoices: [inv], whMoves: [mv], stockMoves: [], whTransfers: [trf] };
  const Q = E.stockByWh(org, ops).byWh;
  assert.equal(Q['wh-main'].i1, 0, 'تعدّلت الكمية بعد الفاتورة');
  assert.equal(Q['wh-b1'].i1, 10);
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; }));
  assert.equal(t['1609'] || 0, 0, 'لا شيء عالق في البضاعة في الطريق');
  const gl = (t['160101'] || 0) + (t['160102'] || 0);
  const val = 10 * E.stockCosting(org, ops).avg.i1;
  assert.ok(Math.abs(gl - 120) < 0.011 && Math.abs(val - 120) < 0.011, `الأستاذ ${gl} والتقييم ${val} = تكلفة الفاتورة 120`);
});

test('الربط بالواجهة: سبب إلزامي، وسم negOk، سجل تدقيق، والخيار في الإعدادات مطفأ مع FIFO', () => {
  const src = fs.readFileSync(new URL('../mods/inv/WarehousesPanel.jsx', import.meta.url), 'utf8');
  assert.match(src, /negTrfShort\(/);
  assert.match(src, /negOk/);
  assert.match(src, /data-neg-send/);
  assert.match(src, /سبب الصرف بالسالب/);
  assert.match(src, /صرف تحويل بالسالب قبل فاتورة المورد/);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /negTrfOn\(org, costMethod\(org\)\)/);
});

test('قرار المالك «يمنع قفل الشهر»: رصيد سالب في الرئيسي آخر الشهر يمنع القفل مع التفعيل فقط، وتغطيته بالفاتورة ترفع المنع', () => {
  const org = ORG({ purchaseCfg: { perpetualFrom: '2026-01' }, whCfg: { negTransfer: true } });
  const trf = T({ status: 'received', receivedDate: '2026-03-02', negOk: NEG, lines: [{ itemId: 'i1', qtyReq: 10, qtySent: 10, qtyRecv: 10 }] });
  const ops = { invoices: [], whMoves: [], stockMoves: [], whTransfers: [trf] };
  const A = E.buildAccounting(org, ops);
  assert.deepEqual(E.negTrfLockRows(org, ops, '2026-03').map(x => [x.itemId, x.q]), [['i1', -10]]);
  assert.match(E.closeHardBlock(A, ops, '2026-03', '', org), /رصيده سالب في المستودع الرئيسي آخر 2026-03[\s\S]*زيت -10/);
  // شهر سابق للصرف: لا منع
  assert.doesNotMatch(E.closeHardBlock(A, ops, '2026-02', '', org), /رصيده سالب/);
  // الإعداد مطفأ: لا منع (توافق رجعي)
  const off = ORG({ purchaseCfg: { perpetualFrom: '2026-01' } });
  assert.deepEqual(E.negTrfLockRows(off, ops, '2026-03'), []);
  assert.doesNotMatch(E.closeHardBlock(E.buildAccounting(off, ops), ops, '2026-03', '', off), /رصيده سالب/);
  // بعد إدخال الفاتورة في الشهر نفسه: يرتفع المنع
  const ops2 = { ...ops, invoices: [{ id: 'inv1', supplierId: 's1', supplierName: 'مورد', amount: 138, vatAmt: 18, taxable: true, date: '2026-03-04', paidAmount: 0, whId: 'wh-main', lines: [{ itemId: 'i1', qty: 10, unitCost: 12, net: 120, stock: true }] }],
    whMoves: [{ id: 'm1', whId: 'wh-main', itemId: 'i1', kind: 'purchase', qty: 10, unitCost: 12, invoiceId: 'inv1', date: '2026-03-04', at: '2026-03-04T08:00:00Z' }] };
  assert.deepEqual(E.negTrfLockRows(org, ops2, '2026-03'), []);
  assert.doesNotMatch(E.closeHardBlock(E.buildAccounting(org, ops2), ops2, '2026-03', '', org), /رصيده سالب/);
  // قفل عدة أشهر دفعة: فبراير سالب وفاتورته في مارس ⇒ القفل حتى مارس يُمنع بسبب فبراير، وبعد قفل فبراير لا يُعاد فحصه
  const febT = T({ status: 'received', sentDate: '2026-02-20', receivedDate: '2026-02-20', negOk: NEG, lines: [{ itemId: 'i1', qtyReq: 10, qtySent: 10, qtyRecv: 10 }] });
  const ops3 = { ...ops2, whTransfers: [febT] };
  const A3 = E.buildAccounting(org, ops3);
  assert.match(E.closeHardBlock(A3, ops3, '2026-03', '2026-01', org), /رصيده سالب في المستودع الرئيسي آخر 2026-02/);
  assert.doesNotMatch(E.closeHardBlock(A3, ops3, '2026-03', '2026-02', org), /رصيده سالب/);
});
