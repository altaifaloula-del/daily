/* v56.214 — بطاقة رصيد العميل (custBalOf): تجميع لدوال قائمة، عرض فقط، معطّلة افتراضيًا (تتبع org.purchaseCfg.supBal).
   أرقام وهمية محسوبة يدويًا، اليوم 2026-06-15: عميل C1 رصيد افتتاحي مدين 1,000 (2026-01-01) + سند قبض 400 على الحساب
   + قيد يدوي «سداد» دائن 100 ⇒ الرصيد المدين = 1,000 − 400 − 100 = 500؛ المفتوح بالأعمار = 500 (٩٠+ يومًا) والفرق صفر. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const DAY = '2026-06-15';
const org = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], partners: [{ id: 'C1', name: 'عميل أ', type: 'customer' }], ...x });
const ops = (x = {}) => ({
  ledgerEntries: [
    { id: 'l1', partnerKey: 'cust:C1', date: '2026-01-01', desc: 'رصيد افتتاحي', src: 'open', debit: 1000, credit: 0 },
    { id: 'l2', partnerKey: 'cust:C1', date: '2026-05-01', desc: 'قيد سداد يدوي', src: 'manual', debit: 0, credit: 100 }],
  cashVouchers: [{ id: 'rv1', no: 'RV-000001', kind: 'rv', date: '2026-04-01', amount: 400, fund: '1201', pm: 'bank', party: { t: 'cust', key: 'cust:C1', name: 'عميل أ' } }],
  invoices: [], closings: [], closingInvPays: [], salesInvoices: [], ...x });
const near = (a, b, m) => assert.ok(Math.abs((a || 0) - b) < 0.005, (m || '') + ` — المتوقع ${b} والفعلي ${a}`);

test('الرصيد المدين يخفضه سند القبض والقيد اليدوي، ويساوي رصيد كشف الجهة', () => {
  const o = org(), d = ops(); const p = E.buildPartners(o, d).find(x => x.key === 'cust:C1');
  const b = E.custBalOf(o, d, 'cust:C1', DAY);
  near(b.owed, 500, 'الرصيد'); near(b.owed, -p.balance, 'يطابق buildPartners'); near(b.openTot, 500, 'المفتوح'); near(b.diff, 0, 'الفرق'); near(b.b90, 500, 'عمر ٩٠+');
});
test('سداد كامل بقيد يدوي يجعل الرصيد صفرًا', () => {
  const o = org(), d = ops(); d.ledgerEntries.push({ id: 'l3', partnerKey: 'cust:C1', date: '2026-06-01', desc: 'سداد', src: 'manual', debit: 0, credit: 500 });
  const b = E.custBalOf(o, d, 'cust:C1', DAY); near(b.owed, 0, 'مسوّى'); near(b.openTot, 0);
});
test('عميل غير موجود أو مفتاح فارغ يعيد null، والمورد لا يُحسب عميلًا', () => {
  assert.equal(E.custBalOf(org(), ops(), 'cust:NONE', DAY), null); assert.equal(E.custBalOf(org(), ops(), '', DAY), null);
});
test('العرض فقط والمفتاح مُطفأ افتراضيًا ولا كتابة في البطاقة', () => {
  const c = rd('mods/inv/CustBalCard.jsx'), pr = rd('mods/inv/Partners.jsx');
  assert.ok(!/commit|setDoc|updateDoc|localStorage/.test(c), 'بلا كتابة');
  assert.ok(/supBalOn\(org\) && \(\(\) => \{ const cb = custBalOf/.test(pr), 'مشروطة بالمفتاح');
  assert.equal(E.supBalOn(org()), false);
});
