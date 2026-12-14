/**
 * v56.253 — OP-2 (مراجعة العمليات 2026-12-14): المرتجع في نقطة البيع يُعاد فحصه على أحدث نسخة داخل الحفظ نفسه.
 * السيناريو: فاتورة 2 برجر + 1 عصير. شاشتان فتحتا المرتجع على النسخة نفسها؛ الأولى حفظت 2 برجر، والثانية تحاول 1 برجر.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const inv = { id: 'o1', no: 'ف1', branchId: 'b1', date: '2026-12-14', status: 'paid', total: 57.5, vat: 7.5, lines: [{ productId: 'p1', name: 'برجر', qty: 2, price: 20 }, { productId: 'p2', name: 'عصير', qty: 1, price: 10 }] };
const ret = (id, i, qty, extra = {}) => ({ id, kind: 'return', refId: 'o1', status: 'paid', retLines: [{ i, qty }], ...extra });

test('OP-2: مرتجع ثانٍ بالأصناف نفسها بعد مرتجع حُفظ في هذه الأثناء ⇒ يُرفض', () => {
  const stale = { posOrders: [inv] };
  assert.equal(E.posReturnRecheck(stale, 'o1', { 0: 1 }, 'b1', '2026-12-14'), '', 'على النسخة القديمة كان مقبولًا');
  const live = { posOrders: [inv, ret('r1', 0, 2)] };
  assert.match(E.posReturnRecheck(live, 'o1', { 0: 1 }, 'b1', '2026-12-14'), /سُجّل مرتجع آخر على الفاتورة ف1 في هذه الأثناء/);
  assert.equal(E.posReturnRecheck(live, 'o1', { 1: 1 }, 'b1', '2026-12-14'), '', 'العصير ما زال قابلًا للإرجاع');
});
test('OP-2: جزئي ثم جزئي ضمن المتبقي مقبول، وتجاوزه مرفوض', () => {
  const live = { posOrders: [inv, ret('r1', 0, 1)] };
  assert.equal(E.posReturnRecheck(live, 'o1', { 0: 1 }, 'b1', '2026-12-14'), '');
  assert.match(E.posReturnRecheck(live, 'o1', { 0: 2 }, 'b1', '2026-12-14'), /الكمية أكبر من المتبقي الآن/);
});
test('OP-2: المرتجع الملغى لا يُحتسب', () => {
  assert.equal(E.posReturnRecheck({ posOrders: [inv, ret('r1', 0, 2, { status: 'void' })] }, 'o1', { 0: 2 }, 'b1', '2026-12-14'), '');
});
test('OP-2: الفاتورة أُلغيت من جهاز آخر في هذه الأثناء ⇒ يُرفض', () => {
  assert.match(E.posReturnRecheck({ posOrders: [{ ...inv, status: 'void' }] }, 'o1', { 0: 1 }, 'b1', '2026-12-14'), /أُلغيت الفاتورة ف1 في هذه الأثناء/);
  assert.match(E.posReturnRecheck({ posOrders: [] }, 'o1', { 0: 1 }, 'b1', '2026-12-14'), /الفاتورة غير موجودة/);
});
test('OP-2: رُحّل إغلاق اليوم في هذه الأثناء ⇒ يُرفض؛ إغلاق فرع آخر أو مسودة لا يمنع', () => {
  const mk = (c) => ({ posOrders: [inv], closings: [c] });
  assert.match(E.posReturnRecheck(mk({ branchId: 'b1', date: '2026-12-14', status: 'submitted' }), 'o1', { 0: 1 }, 'b1', '2026-12-14'), /إغلاق اليوم مُرحّل/);
  assert.match(E.posReturnRecheck(mk({ branchId: 'b1', date: '2026-12-14', status: 'approved' }), 'o1', { 0: 1 }, 'b1', '2026-12-14'), /إغلاق اليوم مُرحّل/);
  assert.equal(E.posReturnRecheck(mk({ branchId: 'b2', date: '2026-12-14', status: 'approved' }), 'o1', { 0: 1 }, 'b1', '2026-12-14'), '');
  assert.equal(E.posReturnRecheck(mk({ branchId: 'b1', date: '2026-12-14', status: 'draft' }), 'o1', { 0: 1 }, 'b1', '2026-12-14'), '');
});
test('OP-2: الواجهة تعيد الفحص داخل الحفظ وتقفل النقرة الثانية', () => {
  const src = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  const s = src.slice(src.indexOf('const saveReturnRun'), src.indexOf("const css = `"));
  assert.match(s, /commit\(d => \{ blocked = recheck\(d\); if \(blocked\) return d;/, 'الفحص داخل محدّث الحفظ على أحدث نسخة');
  assert.match(s, /\(\) => blocked \? null :/, 'لا سجل تدقيق لمرتجع رُفض');
  assert.match(src, /const saveReturn = async \(printNow\) => \{ if \(retBusy\.current\) return; retBusy\.current = true;/);
  assert.match(src, /data-ret-save disabled=\{!\(C\.total > 0\) \|\| retSaving\}/);
});
