/** v56.271 — حد أدنى وأعلى لكل مستودع فرع وتجديد المخزون من الرئيسي — بيانات اصطناعية فقط */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { whLevelsOn, whLevelOf, whLvFromForm, whForecast, whReplenish, whReplenishRequest } from '../wh-levels-core.js';

const IT = [{ id: 'i1', name: 'لحم', minQty: 50, maxQty: 100 }, { id: 'i2', name: 'طماطم', minQty: 0 }, { id: 'i3', name: 'زيت', minQty: 5 }, { id: 'i4', name: 'مؤرشف', minQty: 9, isActive: false }];
const WH = { id: 'wh-b1', kind: 'branch', branchId: 'b1', parentId: 'wh-main', lv: { i1: [8, 20], i2: [3, 0] } };
const ON = { whCfg: { levels: true } }, OFF = {};

test('مطفأ = حد الصنف العام كما كان تمامًا؛ مفعّل = حد المستودع ثم العام', () => {
  assert.equal(whLevelsOn(OFF), false); assert.equal(whLevelsOn({ whCfg: { levels: 'yes' } }), false); assert.equal(whLevelsOn(ON), true);
  assert.deepEqual(whLevelOf(OFF, WH, IT[0]), { min: 50, max: 100, src: 'item' });
  assert.deepEqual(whLevelOf(ON, WH, IT[0]), { min: 8, max: 20, src: 'wh' });
  assert.deepEqual(whLevelOf(ON, WH, IT[2]), { min: 5, max: 0, src: 'item' }, 'بلا حد للمستودع ⇒ العام');
  assert.deepEqual(whLevelOf(ON, { id: 'x' }, IT[1]), { min: 0, max: 0, src: 'item' });
});

test('نموذج الحدود: يتجاهل الفارغ والصفر، ويرفض السالب والأعلى الأصغر من الأدنى', () => {
  const r = whLvFromForm({ i1: { min: '8', max: '20' }, i2: { min: '3', max: '' }, i3: { min: '', max: '' }, i5: { min: '0', max: '0' }, i6: { min: '-1', max: '' }, i7: { min: '10', max: '4' } });
  assert.deepEqual(r.lv, { i1: [8, 20], i2: [3, 0] });
  assert.deepEqual(r.errs, [{ id: 'i6', why: 'neg' }, { id: 'i7', why: 'max<min' }]);
});

test('الرصيد المتوقع: الفعلي + الوارد في الطريق + الطلبات المفتوحة − الصادر بانتظار الاعتماد، وفرع←فرع لا يُعدّ مرتين', () => {
  const T = [
    { status: 'sent', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtySent: 2 }] },                       // في الطريق إليه
    { status: 'requested', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtyReq: 3 }] },                    // طلب مفتوح (أو متبقٍّ)
    { status: 'proposed', kind: 'b2b', fromWh: 'wh-b2', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtySent: 1 }] },   // وارد بانتظار الاعتماد
    { status: 'sent', kind: 'b2b', fromWh: 'wh-b2', toWh: 'wh-b1', lines: [{ itemId: 'i3', qtySent: 4 }] },        // الصادرة: لا تُعدّ
    { status: 'sent', kind: 'b2b-in', fromWh: 'wh-b2', toWh: 'wh-b1', lines: [{ itemId: 'i3', qtySent: 4 }] },     // الواردة: تُعدّ
    { status: 'proposed', kind: 'b2b', fromWh: 'wh-b1', toWh: 'wh-b2', lines: [{ itemId: 'i1', qtySent: 1.5 }] },  // صادر مني بانتظار الاعتماد
    { status: 'received', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtySent: 99, qtyRecv: 99 }] },     // مُستلم: داخل الفعلي أصلًا
    { status: 'cancelled', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtyReq: 99 }] },
    { status: 'requested', kind: 'return', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtyReq: 99 }] },
  ];
  assert.deepEqual(whForecast({ i1: 1, i3: 0.5 }, T, 'wh-b1'), { i1: 5.5, i3: 4.5 });
});

test('خطة التجديد: حتى الأعلى، وبلا أعلى الأدنى × 2 «افتراضي»، ولا تتجاوز المتاح في الرئيسي', () => {
  const P = whReplenish(ON, WH, IT, { i1: 6, i2: 3, i3: 10 }, { i1: 100, i2: 1 });
  assert.deepEqual(P.map(r => [r.itemId, r.upTo, r.upDef, r.need, r.qty, r.short]), [['i1', 20, false, 14, 14, false], ['i2', 6, true, 3, 1, true]]);
  // i3: المتوقع 10 > الحد العام 5 ⇒ لا اقتراح؛ i4 مؤرشف لا يُقترح
  assert.equal(whReplenish(ON, WH, IT, { i1: 8.0004 }, null).find(r => r.itemId === 'i1').qty, 12, 'عند الحد بالضبط يُقترح، وبلا قيد المتاح = الحاجة');
  assert.equal(whReplenish(ON, WH, IT, { i1: 8.01 }, null).some(r => r.itemId === 'i1'), false);
  assert.equal(whReplenish(OFF, WH, IT, { i1: 60 }, null).some(r => r.itemId === 'i1'), false, 'مطفأ ⇒ حد الصنف العام 50');
});

test('طلب التجديد «مطلوب» فقط من المستودع الأب، بالكميات الموجبة', () => {
  const rows = [{ itemId: 'i1', qty: 14 }, { itemId: 'i2', qty: 0 }];
  const r = whReplenishRequest(WH, rows, { id: 'w1', no: 'REQ-X', by: 'المركز', at: 't' });
  assert.deepEqual(r, { id: 'w1', no: 'REQ-X', fromWh: 'wh-main', toWh: 'wh-b1', branchId: 'b1', lines: [{ itemId: 'i1', qtyReq: 14, qtySent: 0, qtyRecv: 0 }], status: 'requested', auto: 'levels', requestedBy: 'المركز', at: 't' });
  assert.equal(whReplenishRequest(WH, [{ itemId: 'i2', qty: 0 }]), null);
});

test('الربط بالواجهة: الفرع يقرأ حد مستودعه ويخفي الكميات في الجرد الأعمى، والمركز يحفظ الحدود مدقَّقة', () => {
  const B = fs.readFileSync(new URL('../mods/inv/BranchWarehouse.jsx', import.meta.url), 'utf8');
  assert.match(B, /whLevelOf\(org, wh, it\)/);
  assert.match(B, /!blind && whLevelsOn\(org\)/);
  const W = fs.readFileSync(new URL('../mods/inv/WarehousesPanel.jsx', import.meta.url), 'utf8');
  assert.match(W, /whLvFromForm\(/); assert.match(W, /targetId: 'whLevels:'/); assert.match(W, /whReplenishRequest\(/);
});

test('بعد المراجعة: أعلى بلا أدنى مرفوض، والمتاح للتجديد يطرح طلبات الفروع الأخرى المفتوحة، والدليل يحمل الإعداد لأجهزة الفروع', async () => {
  const { whSourceAvail } = await import('../wh-levels-core.js');
  assert.deepEqual(whLvFromForm({ i1: { min: '', max: '9' } }).errs, [{ id: 'i1', why: 'nomin' }]);
  const T = [{ status: 'requested', fromWh: 'wh-main', toWh: 'wh-b2', lines: [{ itemId: 'i1', qtyReq: 7 }] }, { status: 'requested', fromWh: 'wh-main', toWh: 'wh-b1', lines: [{ itemId: 'i1', qtyReq: 5 }] },
    { status: 'sent', fromWh: 'wh-main', toWh: 'wh-b2', lines: [{ itemId: 'i1', qtySent: 50 }] }, { status: 'requested', fromWh: 'wh-main', toWh: 'wh-b3', lines: [{ itemId: 'i2', qtyReq: 99 }] }];
  assert.deepEqual(whSourceAvail({ i1: 10, i2: 3 }, T, 'wh-main', 'wh-b1'), { i1: 3, i2: 0 });
  const A = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(A, /whLevelsOn\(org\) && w\.lv \? \{ lv: w\.lv \}/);
  assert.match(A, /whCfg: \{ lateDays: Number\(org\.whCfg\.lateDays\) \|\| 0, levels: org\.whCfg\.levels === true \}/);
  assert.match(A, /mn = whLevelOf\(org, wo, it\)\.min/);
});
