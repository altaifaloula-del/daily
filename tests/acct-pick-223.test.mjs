/* v56.223 — البحث برقم الحساب أو اسمه في قوائم اختيار الحساب (org.uiCfg.acctPick، مطفأ افتراضيًا). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acctPickOn, acctPickSet, acctNorm, acctMatch, acctFilter } from '../acct-pick.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const A = [{ code: '1101', name: 'الصندوق' }, { code: '1201', name: 'البنك — الراجحي' }, { code: '2101', name: 'ذمم الموردين' }, { code: '5310', name: 'مصروف الكهرباء' }, { code: '5311', name: 'مصروف المياه' }, { code: '1380', name: 'ذمم العملاء — مبيعات آجلة' }];

test('المفتاح مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة، والكتابة لا تمس باقي uiCfg', () => {
  assert.equal(acctPickOn({}), false); assert.equal(acctPickOn({ uiCfg: { acctPick: 'true' } }), false); assert.equal(acctPickOn({ uiCfg: { acctPick: true } }), true);
  assert.deepEqual(acctPickSet({ uiCfg: { motion: true } }, true).uiCfg, { motion: true, acctPick: true });
});
test('البحث بأي جزء من الرقم', () => {
  assert.deepEqual(acctFilter(A, '53').map(a => a.code), ['5310', '5311']);
  assert.deepEqual(acctFilter(A, '01').map(a => a.code), ['1101', '1201', '2101'], 'جزء من وسط الرقم');
  assert.deepEqual(acctFilter(A, '١٣٨').map(a => a.code), ['1380'], 'أرقام هندية');
});
test('البحث بأي جزء من الاسم مع تطبيع العربية وعدة كلمات', () => {
  assert.deepEqual(acctFilter(A, 'كهر').map(a => a.code), ['5310'], 'جزء من كلمة');
  assert.deepEqual(acctFilter(A, 'مصروف مي').map(a => a.code), ['5311'], 'كلمتان');
  assert.deepEqual(acctFilter(A, 'اجلة').map(a => a.code), ['1380'], 'آ ⇐ ا');
  assert.deepEqual(acctFilter(A, 'راجحى').map(a => a.code), ['1201'], 'ى ⇐ ي');
  assert.deepEqual(acctFilter(A, 'ذمم').map(a => a.code), ['2101', '1380']);
  assert.equal(acctFilter(A, 'لا شيء هنا').length, 0); assert.equal(acctFilter(A, '').length, A.length);
});
test('الترتيب: ما يبدأ رقمه بالبحث أولًا', () => {
  assert.deepEqual(acctFilter(A, '1').map(a => a.code).slice(0, 3), ['1101', '1201', '1380']);
  assert.equal(acctNorm('مَصْرُوف'), 'مصروف'); assert.equal(acctMatch({ code: '1', name: 'الـصندوق' }, 'صندوق'), true);
});
test('المكوّن: مطفأ ⇒ القائمة القديمة (children) حرفيًا، ولا كتابة إلا onChange بالرمز', () => {
  const c = rd('mods/ui/AcctPick.jsx');
  assert.match(c, /if \(!acctPickOn\(org\)\) return children \|\| null;/);
  assert.ok(!/commit|setDoc|updateDoc|localStorage/.test(c));
  assert.match(c, /onChange\(a\._empty \? '' : String\(a\.code\)\)/);
  assert.match(c, /role="combobox"/); assert.match(c, /role="listbox"/); assert.match(c, /minHeight: 44/);
});
test('كل قائمة اختيار حساب في المنصة ملفوفة بالمكوّن والقائمة القديمة داخله', () => {
  const files = ['mods/admin/SystemMaintenance.jsx', 'mods/inv/ExpImport.jsx', 'mods/acct/DsBatch11.jsx', 'mods/acct/PrepaidCard.jsx', 'mods/acct/GeneralLedger.jsx', 'mods/acct/CashVouchers.jsx', 'mods/acct/TaxPlus.jsx', 'mods/acct/PriorFixCard.jsx', 'mods/acct/StmtRules.jsx', 'mods/acct/Accounting.jsx', 'mods/inv/Suppliers.jsx'];
  let total = 0;
  for (const f of files) {
    const s = rd(f); const sel = s.split('<option key={a.code} value={a.code}>').length - 1; const wr = s.split('<AcctPick org={org}').length - 1;
    assert.equal(wr, sel, f + ': كل قائمة حساب ملفوفة'); total += wr;
    assert.ok(!/onChange=\{_acc => [^}]*_acc => /.test(s), f + ': بلا تظليل للمتغير');
  }
  assert.equal(total, 20);
  const acc = rd('mods/acct/Accounting.jsx');
  assert.match(acc, /<AcctPick org=\{org\} accounts=\{A\.accounts\.filter\(a => !a\.susp && !a\.off\)\} value=\{l\.code\} onChange=\{_acc => jmUp\(i, 'code', _acc\)\}/, 'القيد اليدوي');
  assert.match(acc, /A\.accounts\.filter\(a => a\.kind === k && \(!coaQ \|\| acctMatch\(a, coaQ\)\)\)/, 'دليل الحسابات');
  assert.match(rd('mods/inv/Suppliers.jsx'), /accounts=\{svcGroups\.flatMap\(\(\[, g\]\) => g\)\}/, 'بنود فاتورة الخدمات');
  assert.match(rd('mods/admin/AppSettings.jsx'), /<AcctPickSwitch org=\{org\} commitOrg=\{commitOrg\}/);
});
test('v56.266 (مراجعة التصميم): التركيز يُبرز الحساب المختار أو لا شيء فلا يغيّر Enter القيمة، وTab يغلق القائمة', () => {
  const c = rd('mods/ui/AcctPick.jsx');
  assert.ok(!/onFocus=\{\(\) => \{ setOpen\(true\); setHi\(0\)/.test(c));
  assert.match(c, /const curIdx = \(\) => opts\.findIndex\(a => String\(a\.code\) === String\(value \|\| ''\)\);/);
  assert.match(c, /onFocus=\{\(\) => \{ setOpen\(true\); setHi\(curIdx\(\)\); \}\} onBlur=\{\(\) => \{ setOpen\(false\); setQ\(''\); \}\}/);
  assert.match(c, /e\.key === 'Enter'\) \{ if \(open && hi >= 0 && opts\[hi\]\)/);
  assert.match(c, /setHi\(v\.trim\(\) \? \(emptyLabel \? 1 : 0\) : -1\)/, 'الكتابة لا تُبرز خيار «بلا»');
  assert.match(c, /data-acctpick-list onMouseDown=\{e => e\.preventDefault\(\)\}/);
});
