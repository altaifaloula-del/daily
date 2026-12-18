/** v56.113 — سند الصرف اليدوي لمورد: إعادة فحص المتبقي على أحدث نسخة داخل commit (كان الفحص على نسخة الشاشة فقط فيسدَّد زيادة من شاشة قديمة). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false }, suppliers: [{ id: 's1', name: 'أ' }] };
const inv = () => [{ id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 1000, date: '2026-11-01', paidAmount: 0 }];
const mk = (id, amt) => ({ id, kind: 'pv', date: '2026-12-06', amount: amt, fund: '1201', pm: 'bank_transfer', party: { t: 'sup', key: 'sup:s1', name: 'أ' }, alloc: [{ id: 'i1', no: 'A-1', amount: amt }], by: 'م', byId: 'u1', at: '2026-12-06T09:00:00Z' });
const me = { id: 'u1', name: 'م', role: 'system_admin' };
const paid = (d) => d.invoices[0].payments.reduce((t, p) => t + p.amount, 0);

test('الثغرة موثّقة: بلا إعادة الفحص يُسدَّد سندان من النسخة نفسها 2000 على فاتورة 1000؛ والفحص على أحدث نسخة يمنع الثاني', () => {
  const base = { invoices: inv(), cashVouchers: [] };
  const v1 = mk('cv1', 1000), v2 = mk('cv2', 1000);   // الشاشتان قرأتا النسخة نفسها
  const d1 = E.applyCashVoucher(base, { ...v1, no: 'PV-1' }, me);
  assert.equal(E.payRunStale(base, v2), '', 'على النسخة القديمة يبدو سليمًا (وهذا أصل الثغرة)');
  assert.equal(paid(E.applyCashVoucher(d1, { ...v2, no: 'PV-2' }, me)), 2000, 'applyCashVoucher وحدها لا تفحص — يلزم الفحص قبلها');
  assert.match(E.payRunStale(d1, v2), /تغيّر متبقي الفاتورة A-1/, 'الفحص على أحدث نسخة يرفض الثاني');
  const manual = E.applyCashVoucher(base, { ...mk('cv3', 600), no: 'PV-3' }, me);
  assert.match(E.payRunStale(manual, mk('cv4', 1000)), /تغيّر متبقي/, 'سداد جزئي من شاشة أخرى');
  assert.equal(E.payRunStale(manual, mk('cv5', 400)), '', 'ما يدخل في المتبقي الجديد يمرّ');
});

test('المسار اليدوي في CashVouchers.jsx يستدعي الفحص على d داخل commit لسند المورد ذي التوزيع فقط، وقبل cvNextNo وapplyCashVoucher', () => {
  const src = fs.readFileSync(new URL('../mods/acct/CashVouchers.jsx', import.meta.url), 'utf8');
  const i = src.indexOf('const ok = await commit(d => {'); assert.ok(i > 0); const end = src.indexOf('if (lbErr) return say', i);
  assert.ok(end > i);
  const block = src.slice(i, end);
  const receiptGuard = block.indexOf('receiptMatches(partyOpenDocs(org, d, v.party), v)');
  assert.ok(receiptGuard > 0 && receiptGuard < block.indexOf('cvNextNo(d'));
  assert.ok(block.includes('skip: () => !!lbErr'));
  assert.match(block, /const lb = cvLegacyBlock\(d, v\); if \(lb\) \{ lbErr = lb; return d; \}/);
  assert.match(block, /v\.party\.t === 'sup' && \(v\.alloc \|\| \[\]\)\.length \? payRunStale\(d, v\) : ''/);
  assert.match(block, /if \(st\) \{ lbErr = st \+/);
  assert.ok(block.indexOf('payRunStale(d, v)') < block.indexOf('cvNextNo(d'), 'الفحص قبل الإصدار'); assert.ok(block.indexOf('payRunStale(d, v)') < block.indexOf('applyCashVoucher(d'));
});

test('سند غير المورد (قبض/جهة أخرى/بلا توزيع) لا يتأثر بالفحص: الشرط على المورد ذي التوزيع فقط', () => {
  const emp = { id: 'cv6', kind: 'pv', date: '2026-12-06', amount: 50, fund: '1101', pm: 'cash', party: { t: 'emp', key: 'emp:e1', name: 'ع' }, by: 'م', byId: 'u1', at: 'x' };
  assert.equal(E.payRunStale({ invoices: inv() }, emp), '', 'بلا توزيع ⇒ لا شيء للفحص');
});
