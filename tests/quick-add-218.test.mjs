/* v56.218 — «+ شريك جديد» من نماذج الفاتورة والسند (QuickAddPartner): يكتب بنفس شكل «اعتماد طلب شريك»، لمدير فقط، ومشروط بالمفتاح. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const q = rd('mods/inv/QuickAddPartner.jsx');

const card = rd('mods/inv/PartnerCardModal.jsx');
test('الشرط: المفتاح + commitOrg + commit + مدير', () => {
  assert.ok(/supBalOn\(org\) && typeof commitOrg === 'function' && typeof commit === 'function' && !!\(me && ROLES\[me\.role\] && ROLES\[me\.role\]\.admin\)/.test(q));
});
test('البطاقة الكاملة: نفس حقول وسجلات «إضافة» في جهات الاتصال (سجل تجاري، عنوان وطني، آيبان، حد ائتمان، موظف بفرع)', () => {
  assert.ok(/crNo/.test(card) && /NationalAddressFields/.test(card) && /iban/.test(card) && /creditLimit/.test(card) && /branchId/.test(card));
  const pr = rd('mods/inv/Partners.jsx');
  for (const frag of ["...contactFields(c), iban: '', ...whtPatch(c)", "ibanNorm(c.iban)", "nextPartnerCode(partners, 'employee')", "src: 'open'", "naErr(c.na)"]) assert.ok(pr.includes(frag) && card.includes(frag), 'مطابق للأصل: ' + frag);
  assert.equal((card.match(/commitOrg\(/g) || []).length, 2, 'كتابتان فقط: موظف أو جهة');
});
test('دعم المورد والعميل والموظف، وتحديد الجديد بعد الحفظ، ومنع الحفظ المزدوج', () => {
  assert.ok(/sup: 'supplier', cust: 'customer', emp: 'employee'/.test(q) && /onSaved\(key, id\)/.test(card) && /onSaved\('emp:' \+ idE, idE\)/.test(card) && /if \(busy\) return/.test(card));
});
test('موصول في النماذج الثلاثة ومعمّم commitOrg إلى الخزينة', () => {
  assert.ok(/<QuickAddPartner .*kind="sup".*setInvSupplier\(id\)/.test(rd('mods/inv/Suppliers.jsx')));
  assert.ok(/<QuickAddPartner .*kind="cust".*customerKey: k/.test(rd('mods/pos/SalesInvoices.jsx')) && /function SalesInvoicesIn\(\{[^}]*commitOrg/.test(rd('mods/pos/SalesInvoices.jsx')));
  assert.ok(/<QuickAddPartner .*kind=\{f\.pt\}/.test(rd('mods/acct/CashVouchers.jsx')) && /f\.pt === 'emp'/.test(rd('mods/acct/CashVouchers.jsx')) && /commitOrg=\{commitOrg\}/.test(rd('mods/acct/Treasury.jsx')));
});
