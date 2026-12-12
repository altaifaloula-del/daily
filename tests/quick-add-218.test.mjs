/* v56.218 — «+ شريك جديد» من نماذج الفاتورة والسند (QuickAddPartner): يكتب بنفس شكل «اعتماد طلب شريك»، لمدير فقط، ومشروط بالمفتاح. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const q = rd('mods/inv/QuickAddPartner.jsx');

test('الشرط: المفتاح + commitOrg + مدير، ولا كتابة قبل الحفظ', () => {
  assert.ok(/supBalOn\(org\) && typeof commitOrg === 'function' && !!\(me && ROLES\[me\.role\] && ROLES\[me\.role\]\.admin\)/.test(q));
  assert.equal((q.match(/commitOrg\(/g) || []).length, 1, 'استدعاء كتابة واحد فقط داخل save');
});
test('الشكل مطابق لاعتماد طلب شريك في Partners.jsx (مورد في org.suppliers، عميل في org.partners بمفتاح cust:)', () => {
  assert.ok(/suppliers: \[\.\.\.\(d\.suppliers \|\| \[\]\), \{ id, code, name: nm, category: '', phone: ph, vatNo: vat, address: '', taxable: false, terms: 0 \}\]/.test(q));
  assert.ok(/partners: \[\.\.\.\(d\.partners \|\| \[\]\), \{ id, key, code, name: nm, type: t, cat: '', phone: ph, tax: vat, terms: 0 \}\]/.test(q));
  assert.ok(/key = \(sup \? 'sup:' : 'cust:'\) \+ id/.test(q) && /nextPartnerCode\(all, t\)/.test(q));
  const pr = rd('mods/inv/Partners.jsx');
  assert.ok(pr.includes("{ id, code, name: r.name, category: r.cat || '', phone: r.phone || '', vatNo: '', address: '', taxable: false, terms: 0 }") && pr.includes("{ id, key, code, name: r.name, type: t, cat: r.cat || '', phone: r.phone || '', tax: '', terms: 0 }"), 'الأصل الذي نُقل عنه الشكل لم يتغير');
});
test('منع الاسم المكرر ثم التحديد التلقائي بعد الحفظ', () => {
  assert.ok(/p\.type === t && String\(p\.name \|\| ''\)\.trim\(\) === nm/.test(q) && /onCreated\(key, id\)/.test(q));
});
test('موصول في النماذج الثلاثة ومعمّم commitOrg إلى الخزينة', () => {
  assert.ok(/<QuickAddPartner .*kind="sup".*setInvSupplier\(id\)/.test(rd('mods/inv/Suppliers.jsx')));
  assert.ok(/<QuickAddPartner .*kind="cust".*customerKey: k/.test(rd('mods/pos/SalesInvoices.jsx')) && /function SalesInvoicesIn\(\{[^}]*commitOrg/.test(rd('mods/pos/SalesInvoices.jsx')));
  assert.ok(/<QuickAddPartner .*kind=\{f\.pt\}/.test(rd('mods/acct/CashVouchers.jsx')) && /commitOrg=\{commitOrg\}/.test(rd('mods/acct/Treasury.jsx')));
});
