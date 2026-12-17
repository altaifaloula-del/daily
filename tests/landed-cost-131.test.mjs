/* v56.131 — التكاليف الإضافية للمشتريات (قرار المالك 2026-12-08): مطفأ ⇒ الدفاتر والتكلفة كما هي حرفيًا؛
   مفعّل ⇒ قيد lnd: بتاريخ فاتورة الشحن، الباقي للمستودع والمستهلك لـ5501، والمخزون في الأستاذ = تقييمه، والميزان متوازن. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const r2 = (n) => Math.round(n * 100) / 100;

const baseOrg = (on, extra) => ({ branches: [{ id: 'b1', name: 'فرع' }], items: [{ id: 'i1', name: 'دقيق', unit: 'كيلو', cost: 10, type: 'stock' }, { id: 'i2', name: 'زيت', unit: 'لتر', cost: 5, type: 'stock' }],
  purchaseCfg: { perpetualFrom: '2026-01' }, ...(on ? { landedCfg: { on: true, by: 'value' } } : {}), ...(extra || {}) });
const landed = (rows, acc) => ({ acc: acc || '5199', amt: r2(rows.reduce((a, r) => a + r.amt, 0)), by: 'value', refs: ['p1'], rows, at: '2026-01-10T10:00:00Z', byName: 'ليلى' });
const baseOps = (withLanded) => ({
  invoices: [
    { id: 'p1', supplierName: 'مورد الدقيق', invoiceNo: 'P-1', amount: 1250, date: '2026-01-05', branchId: '', lines: [{ stock: true, net: 1000, itemId: 'i1' }, { stock: true, net: 250, itemId: 'i2' }] },
    { id: 'f1', kind: 'svc', supplierName: 'شركة الشحن', invoiceNo: 'F-1', amount: 200, vatAmt: 0, date: '2026-01-10', branchId: '', expLines: [{ desc: 'شحن', accCode: '5199', net: 200 }],
      ...(withLanded ? { landed: landed([{ key: 'sm:m1', itemId: 'i1', whId: 'main', qty: 100, base: 1000, amt: 160 }, { key: 'sm:m2', itemId: 'i2', whId: 'main', qty: 50, base: 250, amt: 40 }]) } : {}) }],
  stockMoves: [
    { id: 'm1', date: '2026-01-05', at: '2026-01-05T09:00:00Z', itemId: 'i1', kind: 'purchase', qty: 100, unitCost: 10, invoiceId: 'p1' },
    { id: 'm2', date: '2026-01-05', at: '2026-01-05T09:00:01Z', itemId: 'i2', kind: 'purchase', qty: 50, unitCost: 5, invoiceId: 'p1' },
    { id: 'o1', date: '2026-01-07', at: '2026-01-07T09:00:00Z', itemId: 'i1', kind: 'out', qty: -40 },
    { id: 'o2', date: '2026-01-15', at: '2026-01-15T09:00:00Z', itemId: 'i1', kind: 'out', qty: -60 }] });
const bal = (A, re) => r2(A.entries.reduce((t, e) => t + e.lines.filter(l => re.test(String(l.code))).reduce((a, l) => a + l.debit - l.credit, 0), 0));

test('مطفأ: الحقل على الفاتورة لا يغيّر الدفاتر ولا التكلفة (مطابقة حرفية)', () => {
  const A0 = E.buildAccounting(baseOrg(false), baseOps(false)), A1 = E.buildAccounting(baseOrg(false), baseOps(true));
  assert.equal(JSON.stringify(A1.entries), JSON.stringify(A0.entries));
  assert.equal(JSON.stringify(E.stockCosting(baseOrg(false), baseOps(true))), JSON.stringify(E.stockCosting(baseOrg(false), baseOps(false))));
  assert.ok(!A1.entries.some(e => /^lnd:/.test(e.id)));
  // مفعّل بلا فاتورة محمّلة = كما هو
  assert.equal(JSON.stringify(E.buildAccounting(baseOrg(true), baseOps(false)).entries), JSON.stringify(A0.entries));
  // مفعّل في الطريقة الدورية (بلا جرد مستمر) = لا أثر
  const per = baseOrg(true, { purchaseCfg: {} });
  assert.equal(JSON.stringify(E.buildAccounting(per, baseOps(true)).entries), JSON.stringify(E.buildAccounting({ ...per, landedCfg: undefined }, baseOps(true)).entries));
});

test('مفعّل (المتوسط): الباقي للمستودع والمستهلك لـ5501 بتاريخ فاتورة الشحن، والمتوسط يرتفع، والمخزون = تقييمه', () => {
  const org = baseOrg(true), A = E.buildAccounting(org, baseOps(true));
  const e = A.entries.find(x => x.id === 'lnd:f1'); assert.ok(e, 'قيد التكاليف الإضافية');
  assert.equal(e.date, '2026-01-10'); assert.equal(e.balanced, true);
  const ln = (c) => e.lines.filter(l => l.code === c).reduce((a, l) => a + l.debit - l.credit, 0);
  // الدقيق: 60 من 100 باقية ⇒ 96 للمستودع و64 لـ5501 · الزيت: 50 من 50 ⇒ 40 للمستودع
  assert.equal(r2(ln('1601')), 136); assert.equal(r2(ln('5501')), 64); assert.equal(r2(ln('5199')), -200);
  const SC = E.stockCosting(org, baseOps(true));
  assert.equal(SC.lnd['lnd:f1:0'], 96); assert.equal(SC.lnd['lnd:f1:1'], 40);
  assert.equal(SC.at['sm:o2'], 11.6, 'الصرف بعد الفاتورة بالمتوسط الجديد (600+96)/60');
  assert.equal(SC.avg.i2, 5.8);
  // قيد الفاتورة نفسها لم يتغير
  const A0 = E.buildAccounting(baseOrg(false), baseOps(true));
  assert.equal(JSON.stringify(A.entries.find(x => x.id === 'inv:f1')), JSON.stringify(A0.entries.find(x => x.id === 'inv:f1')));
  // المخزون في الأستاذ = الكمية × المتوسط: الدقيق صفر، الزيت 50 × 5.8 = 290
  assert.equal(bal(A, /^1601/), 290);
  // الميزان متوازن والمصروف نُقل كاملًا
  assert.equal(r2(A.entries.reduce((t, x) => t + x.debit - x.credit, 0)), 0);
  assert.ok(A.entries.every(x => x.balanced));
  assert.equal(bal(A, /^5199$/), 0, 'الشحن خرج من المصروف إلى المخزون والاستهلاك');
  // فحص السجل الفرعي للمخزون (v56.109) بلا فرق
  const chk = E.subledgerChecks(A, { ...org, subledgerChk: { on: true } }, baseOps(true), '2026-01').find(x => x.k === 'stksub');
  assert.equal(chk.n, 0, chk.ar);
});

test('مفعّل (الوارد أولًا): يُضاف لطبقة الاستلام بقدر الباقي منها، والمخزون = تقييمه', () => {
  const org = baseOrg(true, { costCfg: { method: 'fifo' } }), A = E.buildAccounting(org, baseOps(true));
  const SC = E.stockCosting(org, baseOps(true));
  assert.equal(SC.lnd['lnd:f1:0'], 96); assert.equal(SC.at['sm:o2'], 11.6);
  assert.equal(bal(A, /^1601/), 290); assert.ok(A.entries.every(x => x.balanced));
});

test('فاتورة شحن قبل بداية الجرد المستمر أو ملغاة لا أثر لها', () => {
  const ops = baseOps(true); ops.invoices[1] = { ...ops.invoices[1], status: 'void' };
  assert.ok(!E.buildAccounting(baseOrg(true), ops).entries.some(e => /^lnd:/.test(e.id)));
  assert.equal(E.landedLive(baseOrg(true), ops).length, 0);
  const org2 = baseOrg(true, { purchaseCfg: { perpetualFrom: '2026-02' } });
  assert.equal(E.landedLive(org2, baseOps(true)).length, 0);
});

test('التوزيع: بالقيمة افتراضيًا، وبالكمية، وبالوزن، وفرق التقريب على أكبر سطر', () => {
  const recs = E.landedReceipts(baseOps(false), baseOps(false).invoices[0]);
  assert.deepEqual(recs.map(r => r.key), ['sm:m1', 'sm:m2']);
  assert.deepEqual(E.landedAlloc(recs, 200, 'value').rows.map(r => r.amt), [160, 40]);
  assert.deepEqual(E.landedAlloc(recs, 200, 'qty').rows.map(r => r.amt), [133.33, 66.67]);
  assert.deepEqual(E.landedAlloc(recs, 100, 'weight', { 'sm:m1': 1, 'sm:m2': 2 }).rows.map(r => r.amt), [33.33, 66.67]);
  const t = E.landedAlloc(recs, 100, 'qty').rows; assert.equal(r2(t[0].amt + t[1].amt), 100);
  assert.ok(E.landedAlloc(recs, 100, 'weight', { 'sm:m1': 1 }).err, 'الوزن إلزامي لكل سطر');
  assert.ok(E.landedAlloc([], 100, 'value').err); assert.ok(E.landedAlloc(recs, 0, 'value').err);
  assert.equal(E.landedBy({}), 'value'); assert.equal(E.landedBy({ landedCfg: { by: 'weight' } }), 'weight');
  assert.deepEqual(E.landedSrcAccs({}, baseOps(false).invoices[1]), [{ acc: '5199', net: 200 }]);
});

test('المصدر: الإعداد معطّل افتراضيًا ولا يُكتب إلا إن فُعّل، والزر خلف المفتاح والجرد المستمر، والحفظ يتحقق من القفل والتاريخ', () => {
  const pc = rd('mods/inv/PurchaseCfg.jsx');
  assert.match(pc, /data-landedcfg/);
  assert.match(pc, /landedOn\(org\) \|\| \(org && org\.landedCfg\) != null/);
  const lc = rd('mods/inv/LandedCost.jsx');
  assert.match(lc, /periodLocked\(org, d\)/);
  assert.match(lc, /if \(ok === false\) return/);
  assert.match(lc, /r\.date > d/);
  const sp = rd('mods/inv/Suppliers.jsx');
  assert.match(sp, /landedOn\(org\) && lndPerpFrom0 && i\.source === 'stored'/);
});

test('الشحن: لا حصة سالبة ولا ترحيل يتجاوز المصدر عند أنصاف الهللات', () => {
  for (const n of [4, 6, 10, 100]) {
    const ops = baseOps(false);
    const receipts = Array.from({ length: n }, (_, i) => ({
      key: 'sm:m' + i, itemId: 'i1', whId: 'main', qty: 1, unitCost: 10
    }));
    const amount = n / 200;
    const { rows } = E.landedAlloc(receipts, amount, 'qty');
    assert.ok(rows.every(r => r.amt >= 0));
    assert.equal(r2(rows.reduce((s, r) => s + r.amt, 0)), amount);
    assert.deepEqual(E.landedAlloc([...receipts].reverse(), amount, 'qty').rows.reverse(), rows);
    ops.invoices[1].landed = landed(rows);
    const entry = E.buildAccounting(baseOrg(true), ops).entries.find(e => e.id === 'lnd:f1');
    assert.equal(r2(entry.lines.reduce((t, l) => t + l.credit, 0)), amount);
  }
});
