// v56.371 — استعراض المنتجات (prod-browse.js) — دوال نقية، قراءة فقط، مطفأ افتراضيًا
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { prodBrowseOn, prodBrowseSet, pbLink, pbDirLink, pbNorm, pbRows, pbCats, pbFilter, pbByWh, pbScope } from '../prod-browse.js';
import { uiCfgDir } from '../infotips.js';

const ORG = {
  items: [
    { id: 'i1', name: 'سجادة تركية 2×3', cat: 'سجاد', unit: 'حبة', code: 'C-01', barcode: '6281000000011', minQty: 2 },
    { id: 'i2', name: 'كنبة ثلاثية', cat: 'أثاث', unit: 'حبة', minQty: 0 },
    { id: 'i3', name: 'قماش ستائر', cat: 'مفروشات', unit: 'متر', minQty: 10 },
    { id: 'i4', name: 'خدمة تركيب', type: 'service', unit: 'مرة' },
    { id: 'i5', name: 'صنف مؤرشف', isActive: false },
  ],
  products: [
    { id: 'p1', name: 'سجادة تركية 2×3', cat: 'سجاد', sellPrice: 1150, img: 'data:image/png;base64,AA', parts: [{ itemId: 'i1', qty: 1 }] },
    { id: 'p2', name: 'كنبة ثلاثية', cat: 'أثاث', sellPrice: 3450, parts: [{ itemId: 'i2', qty: 1 }], posOff: true },
    { id: 'p3', name: 'طقم مجلس', cat: 'أثاث', sellPrice: 9000, parts: [{ itemId: 'i2', qty: 2 }, { itemId: 'i1', qty: 1 }] },
    { id: 'p4', name: 'ستارة غرفة', cat: '', sellPrice: 400, parts: [{ itemId: 'i3', qty: 4 }] },
  ],
};
const BAL = { i1: 3, i2: 0, i3: 22, i4: 5 };

test('مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة', () => {
  assert.equal(prodBrowseOn({}), false); assert.equal(prodBrowseOn(null), false);
  assert.equal(prodBrowseOn({ uiCfg: { prodBrowse: 'true' } }), false); assert.equal(prodBrowseOn({ uiCfg: { prodBrowse: 1 } }), false);
  assert.equal(prodBrowseOn({ uiCfg: { prodBrowse: true } }), true);
  const o = prodBrowseSet({ uiCfg: { infoTips: true }, x: 1 }, true);
  assert.deepEqual(o.uiCfg, { infoTips: true, prodBrowse: true }); assert.equal(o.x, 1);
  assert.equal(prodBrowseOn(prodBrowseSet(o, false)), false);
});

test('دليل الفروع: مطفأ ⇒ لا حقل جديد (الدليل كما كان حرفيًا)، ومُفعّل ⇒ الربط وحده بلا تكلفة', () => {
  assert.deepEqual(pbDirLink(ORG, ORG.products[0]), {});
  assert.equal('prodBrowse' in uiCfgDir({ uiCfg: {} }), false);
  const on = prodBrowseSet(ORG, true);
  assert.deepEqual(pbDirLink(on, on.products[0]), { pbItem: { itemId: 'i1', q: 1 } });
  assert.deepEqual(pbDirLink(on, on.products[2]), {});   // وصفة بأكثر من صنف ⇒ بلا ربط
  assert.equal(uiCfgDir(on).prodBrowse, true);
  // نسخة الفرع (بلا وصفة) تعود فتُقرأ بالربط
  assert.deepEqual(pbLink({ id: 'p1', pbItem: { itemId: 'i1', q: 1 } }), { itemId: 'i1', q: 1 });
  assert.equal(pbLink({ id: 'x', parts: [{ prepId: 'r1', qty: 1 }] }), null);
  assert.equal(pbLink({ id: 'x', parts: [{ itemId: 'i1', qty: 0 }] }), null);
});

test('صفوف المنتجات: الرصيد بوحدة المنتج، والحالة، والتكلفة لا تظهر دون showCost', () => {
  const R = pbRows(ORG, { bal: BAL, costOf: () => 999 });
  const by = Object.fromEntries(R.prods.map(r => [r.id, r]));
  assert.equal(by.p1.bal, 3); assert.equal(by.p1.st, 'in'); assert.equal(by.p1.cost, null);
  assert.deepEqual(by.p1.code, ['6281000000011', 'C-01']); assert.equal(by.p1.unit, 'حبة');
  assert.equal(by.p2.bal, 0); assert.equal(by.p2.st, 'out'); assert.equal(by.p2.off, true);
  assert.equal(by.p3.bal, null); assert.equal(by.p3.st, 'na');   // وصفة بأكثر من صنف
  assert.equal(by.p4.bal, 5.5); assert.equal(by.p4.minQty, 2.5); assert.equal(by.p4.st, 'in');   // 22 متر ÷ 4 لكل ستارة
  const R2 = pbRows(ORG, { bal: BAL, costOf: (p) => p.id === 'p1' ? 812.345 : null, showCost: true });
  assert.equal(R2.prods.find(r => r.id === 'p1').cost, 812.35); assert.equal(R2.prods.find(r => r.id === 'p4').cost, null);
});

test('صفوف الأصناف: المؤرشف مستبعد، والخدمة بلا رصيد، والصورة والسعر من منتجها', () => {
  const R = pbRows(ORG, { bal: { ...BAL, i1: 2 }, avg: { i1: 800 }, showCost: true });
  assert.deepEqual(R.items.map(r => r.id), ['i1', 'i2', 'i3', 'i4']);
  const i1 = R.items[0]; assert.equal(i1.st, 'low'); assert.equal(i1.img, 'data:image/png;base64,AA'); assert.equal(i1.price, 1150); assert.equal(i1.cost, 800); assert.equal(i1.prodId, 'p1');
  const i4 = R.items[3]; assert.equal(i4.bal, null); assert.equal(i4.st, 'na'); assert.equal(i4.price, null);
  assert.equal(pbRows(ORG, { bal: BAL, avg: { i1: 800 } }).items[0].cost, null);
  assert.equal(R.items[1].cost, null, 'تكلفة غير معروفة ⇒ null لا صفر');
  assert.equal(R.items[2].price, null, 'منتج بـ4 متر لكل ستارة ⇒ لا سعر بوحدة الصنف (المتر)');
});

test('نسخة الفروع بلا وصفات ولا تكلفة: الرصيد من الربط، والتكلفة غير معروفة', () => {
  const dir = { items: ORG.items.map(({ id, name, unit, minQty, type }) => ({ id, name, unit, minQty, type })), products: [{ id: 'p1', name: 'سجادة', sellPrice: 1150, cat: 'سجاد', pbItem: { itemId: 'i1', q: 1 } }, { id: 'p3', name: 'طقم', sellPrice: 9000 }] };
  const R = pbRows(dir, { bal: BAL, showCost: true, costOf: (p) => (p.parts || []).length ? 1 : null });
  assert.equal(R.prods[0].bal, 3); assert.equal(R.prods[0].cost, null); assert.equal(R.prods[1].bal, null);
});

test('مجال الفرع يُحترم', () => {
  const R = pbRows(ORG, { bal: BAL, domOk: (p) => p.cat === 'سجاد' });
  assert.deepEqual(R.prods.map(r => r.id), ['p1']);
});

test('البحث العربي المطبّع والباركود والفئة والتوفر', () => {
  const R = pbRows(ORG, { bal: BAL });
  assert.deepEqual(pbFilter(R.prods, { q: 'سجاده' }).map(r => r.id), ['p1']);   // ة/ه
  assert.deepEqual(pbFilter(R.prods, { q: '٦٢٨١٠٠٠' }).map(r => r.id), ['p1']);   // أرقام هندية
  assert.deepEqual(pbFilter(R.prods, { q: 'طقم اثاث' }).map(r => r.id), ['p3']);   // كلمتان: الاسم والفئة
  assert.deepEqual(pbFilter(R.prods, { cat: 'أثاث' }).map(r => r.id), ['p2', 'p3']);
  assert.deepEqual(pbFilter(R.prods, { cat: '-' }).map(r => r.id), ['p4']);
  assert.deepEqual(pbFilter(R.prods, { st: 'in' }).map(r => r.id), ['p1', 'p4']);
  assert.deepEqual(pbFilter(R.prods, { st: 'out' }).map(r => r.id), ['p2']);
  assert.deepEqual(pbFilter(R.prods, { hideOff: true }).map(r => r.id), ['p1', 'p3', 'p4']);
  assert.equal(pbNorm('  أحمـــد  إبراهيم '), 'احمد ابراهيم');
});

test('الفئات بعددها و«بلا فئة» آخرًا', () => {
  const R = pbRows(ORG, { bal: BAL });
  assert.deepEqual(pbCats(R.prods), [{ cat: 'أثاث', n: 2 }, { cat: 'سجاد', n: 1 }, { cat: '-', n: 1 }]);
});

test('الرصيد بالمستودع ونطاق الفرع', () => {
  const SB = { total: { i1: 3 }, byWh: { main: { i1: 1, i3: 8 }, w2: { i1: 2, i3: 14 }, w3: { i1: 0 } } };
  const whs = [{ id: 'w2', name: 'معرض الشمال', kind: 'branch', branchId: 'b1' }, { id: 'w3', name: 'معرض الجنوب', kind: 'branch', branchId: 'b2', active: false }];
  assert.deepEqual(pbByWh(SB.byWh, whs, 'i1', 1, (id) => id === 'main' ? 'الرئيسي' : ''), [{ id: 'w2', name: 'معرض الشمال', qty: 2 }, { id: 'main', name: 'الرئيسي', qty: 1 }]);
  assert.deepEqual(pbByWh(SB.byWh, whs, 'i3', 4).map(x => x.qty), [3.5, 2]);
  assert.equal(pbScope(SB, whs, 'b1').whId, 'w2'); assert.equal(pbScope(SB, whs, 'b1').bal.i1, 2);
  assert.equal(pbScope(SB, whs, 'b2').whId, '');   // مستودع غير نشط ⇒ إجمالي المنشأة
  assert.equal(pbScope(SB, whs, '').bal, SB.total);
  // جهاز الفرع (نسخة الدليل) بلا مستودع فرع: لا «إجمالي» ناقص مضلل
  const na = pbScope(SB, whs, 'b2', false); assert.equal(na.bal, null); assert.equal(na.na, true);
  assert.equal(pbScope(SB, whs, 'b1', false).whId, 'w2', 'مستودع الفرع متاح على جهازه');
  const R = pbRows(ORG, { bal: null }); assert.ok(R.prods.every(r => r.bal == null && r.st === 'na')); assert.ok(R.items.every(r => r.bal == null));
});

test('لا كتابة: الوحدة والنافذة بلا commit ولا حفظ ولا شبكة', () => {
  for (const f of ['prod-browse.js', 'mods/ui/ProductBrowser.jsx', 'mods/pos/ItemSales.jsx']) {
    const src = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\bcommit(Org)?\s*\(|cloud\.|fetch\(|localStorage|setDoc|updateDoc/, f);
  }
});
