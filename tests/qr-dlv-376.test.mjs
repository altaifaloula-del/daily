// v56.376 — قرار المجلس 10: تقييم ما بعد التسليم (qr-dlv.js) + متوسط التقييم والشكوى في المحرك لنوعي التقييم. بيانات وهمية.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { QR_DLV_TPL, qrDlvOn, qrDlvClean, qrDlvErr, qrItemsOf, qrRatingOf, qrItemsAll, qrDlvDoc, qrBranchDoc } from '../qr-dlv.js';

let E; before(async () => { E = await buildEngine(); });
const L = ['الالتزام بموعد التسليم', 'حالة المنتج عند الوصول', 'فريق التوصيل والتركيب'];
const dlv = (r) => ({ kind: 'dlv', labels: L, ratings: r, branchId: 'b1' });
const FOOD = { quality: 5, taste: 4, temp: 4, size: 5, staff: 3, speed: 2, pro: 4, clean: 5, vibe: 4, comfort: 4 };

test('المفتاح مطفأ افتراضيًا، والقالب الافتراضي بنود معرض أثاث', () => {
  assert.equal(qrDlvOn({}), false); assert.equal(qrDlvOn({ qrCfg: { dlv: true } }), true);
  assert.equal(QR_DLV_TPL.length, 5); assert.equal(qrDlvErr(QR_DLV_TPL), '');
});

test('تنظيف البنود والتحقق: فارغ، أكثر من 8، تكرار، حرف واحد', () => {
  assert.deepEqual(qrDlvClean('  أ  ب \n\nج د\nأ  ب'), ['أ ب', 'ج د']);
  assert.match(qrDlvErr(''), /بندًا واحدًا/);
  assert.match(qrDlvErr(Array.from({ length: 9 }, (_, i) => 'بند ' + i)), /الحد 8/);
  assert.match(qrDlvErr(['بند', 'بند']), /مكرر/);
  assert.match(qrDlvErr(['ب']), /حرفان/);
});

test('المتوسط والشكوى في المحرك: تقييم التسليم من خاناته، وتقييم المطعم كما كان بالضبط', () => {
  assert.equal(E.qrOverall(dlv({ r1: 5, r2: 4, r3: 3 })), 4);
  assert.equal(E.qrIsComplaint(dlv({ r1: 2, r2: 2, r3: 3 })), true);
  assert.equal(E.qrIsComplaint(dlv({ r1: 5, r2: 4, r3: 3 })), false);
  assert.equal(E.qrOverall({ ratings: FOOD }), 4);   // 40/10
  assert.equal(E.qrOverall({ ratings: { ...FOOD, r1: 1 } }), 4, 'خانة r1 لا تُحسب في تقييم المطعم');
  const S = E.qrBranchStats([dlv({ r1: 1, r2: 2, r3: 2 }), { branchId: 'b1', ratings: FOOD }], [{ id: 'b1', name: 'ف' }]);
  assert.equal(S[0].n, 2); assert.equal(S[0].complaints, 1);
});

test('البنود الموحّدة لمجموعة مختلطة وقيمة كل بند', () => {
  const fb = [dlv({ r1: 5, r2: 3, r3: 4 }), { ...dlv({ r1: 2, r2: 4 }), labels: [L[1], 'خدمة ما بعد البيع'] }, { ratings: FOOD }];
  const items = qrItemsAll(fb, E.QR_ITEMS);
  assert.equal(items.length, 10 + 4);
  const it = (l) => items.find(i => i.label === l);
  assert.deepEqual(fb.map(f => qrRatingOf(f, it(L[1]))), [3, 2, 0], 'حالة المنتج: بالاسم أينما كان موضعه');
  assert.deepEqual(fb.map(f => qrRatingOf(f, E.QR_ITEMS[0])), [0, 0, 5]);
  assert.deepEqual(qrItemsOf(fb[0], E.QR_ITEMS).map(i => i.key), ['r1', 'r2', 'r3']);
  assert.equal(qrItemsAll([{ ratings: FOOD }], E.QR_ITEMS).length, 10, 'منشأة المطعم كما كانت');
});

test('مستند الإرسال ومستند الفرع: بالشكل الذي تقبله القواعد، والتفعيل/الإيقاف لا يمحو البنود', () => {
  const d = qrDlvDoc({ branchId: 'b1', items: L, ratings: { r1: 5, r2: 4, r3: 2, r9: 1 }, comment: '  جيد ', orderNo: ' SO-1 ' });
  assert.deepEqual(d, { branchId: 'b1', kind: 'dlv', labels: L, ratings: { r1: 5, r2: 4, r3: 2 }, comment: 'جيد', orderNo: 'SO-1', source: 'qr' });
  assert.equal(qrDlvDoc({ branchId: 'b1', items: L, ratings: {}, orderNo: '' }).orderNo, null);
  const prev = { name: 'م', active: true, mode: 'dlv', items: L };
  assert.deepEqual(qrBranchDoc({ name: 'معرض' }, 'ش', false, prev), { name: 'معرض', company: 'ش', active: false, mode: 'dlv', items: L });
  assert.deepEqual(qrBranchDoc({ name: 'معرض' }, 'ش', true, prev, null), { name: 'معرض', company: 'ش', active: true }, 'رجوع لتقييم المطعم');
  assert.deepEqual(qrBranchDoc({ name: 'مطعم' }, 'ش', true, null), { name: 'مطعم', company: 'ش', active: true }, 'فرع المطعم كما كان');
});
