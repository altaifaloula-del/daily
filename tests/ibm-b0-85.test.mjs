/* v56.85 — تحسينات الإدارة المتكاملة (IBM) الدفعة 0 (قرار المالك 2026-11-30): تطبيع الجوال السعودي الموحّد، الجنسية غير المحدّدة في الرواتب،
   نسبة الضريبة الصفرية بدل `|| 15`، وتأكيد استيراد الأصناف فوق رصيد قائم. كل الأرقام والأسماء وهمية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { phoneKSA, phoneKSALoose, phoneKSAOk, isPhoneKSAKey, phoneKSAIntl, phoneKSASame, PHONE_KSA_RE,
  natKnown, payNatBlockOn, payNatGaps, payNatBlock, payNatBlockMsg, payNatNames, vatRateOf, netOfPrice, vatRateInput, impQtyClash, fmtQty, autoAccrualNotice } from '../ibm-core.js';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

// التعريف السابق حرفيًا (App.jsx حتى v56.84) — مرجع اختبار المطابقة
const OLD_normPhone = (x) => { let d = String(x || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, ''); d = d.replace(/^(00966|966)/, '').replace(/^0/, ''); return d; };
const OLD_commsPhoneOk = (ph) => /^5\d{8}$/.test(String(ph || ''));
const AR = (s) => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const FA = (s) => s.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

test('الجوال: جدول الصيغ السعودية كلها ⇒ «5XXXXXXXX» (مفتاح أعضاء الولاء)', () => {
  const K = '501234567';
  const same = ['0501234567', '501234567', '966501234567', '+966501234567', '00966501234567', '+966 50 123 4567', '050-123-4567', '(050) 123 4567',
    '+966-50-123-4567', ' 0501234567 ', '+9660501234567', '009660501234567', AR('0501234567'), AR('+966501234567'), '٠٥٠ ١٢٣ ٤٥٦٧', FA('0501234567'), FA('00966501234567'),
    '0501234567\n', '‏0501234567', 'جوال: 0501234567'];
  for (const s of same) assert.equal(phoneKSA(s), K, JSON.stringify(s));
  for (const s of same) assert.equal(phoneKSAOk(s), true, JSON.stringify(s));
  assert.equal(phoneKSAIntl('0501234567'), '966501234567');
  assert.equal(PHONE_KSA_RE.source, '^5\\d{8}$');
});

test('الجوال: غير الجوال السعودي ⇒ «» (أرضي، قصير، طويل، دولي، فارغ)', () => {
  const bad = ['', null, undefined, 0, false, '0112345678', '112345678', '05012345', '050123456789', '5012345678', '+447700900123', '00447700900123', '+20 100 123 4567',
    '966', '+966', '0', 'abc', '4501234567', '0401234567', '96650123456', '+9661501234567', '٠١١٢٣٤٥٦٧٨'];
  for (const s of bad) { assert.equal(phoneKSA(s), '', JSON.stringify(s)); assert.equal(phoneKSAOk(s), false, JSON.stringify(s)); assert.equal(phoneKSAIntl(s), '', JSON.stringify(s)); }
});

test('الجوال: phoneKSALoose مطابق حرفيًا للتعريف السابق لـ normPhone لكل مدخل (جدول + 20,000 مدخل عشوائي)', () => {
  const table = ['0501234567', '+966501234567', '00966501234567', '966501234567', '501234567', '12345', '0112345678', '+447700900123', '0096605', '9669665', '000966501234567',
    '', null, undefined, 0, false, NaN, 966, 501234567, '٠٥٠١٢٣٤٥٦٧', '۰۵۰۱۲۳۴۵۶۷', '+966 (0) 50-123', '00', '0', '٠', 'abc٥', [5, 0, 1], { a: 1 }, '٩٦٦٥٠١٢٣٤٥٦٧'];
  for (const s of table) assert.equal(phoneKSALoose(s), OLD_normPhone(s), JSON.stringify(s));
  const ch = '0123456789٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹ +-()96650a';
  let seed = 85; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 20000; i++) { const pre = ['', '0', '00', '966', '00966', '+966', '05', '9660', '+'][rnd(9)]; let s = pre; const L = rnd(14); for (let j = 0; j < L; j++) s += ch[rnd(ch.length)];
    assert.equal(phoneKSALoose(s), OLD_normPhone(s), JSON.stringify(s)); }
});

test('الجوال: normPhone وcommsPhoneOk في المحرك صارا الدالة الموحّدة بالناتج نفسه', () => {
  for (const s of ['0501234567', '+966501234567', '12345', '', null, '٠٥٠١٢٣٤٥٦٧', '۰۵۰۱۲۳۴۵۶۷', '+44 7700 900123']) assert.equal(E.normPhone(s), OLD_normPhone(s), JSON.stringify(s));
  for (const s of ['501234567', '0501234567', '966501234567', '50123456', '', null, '5012345678', 501234567]) {
    assert.equal(E.commsPhoneOk(s), OLD_commsPhoneOk(s), JSON.stringify(s)); assert.equal(isPhoneKSAKey(s), OLD_commsPhoneOk(s), JSON.stringify(s)); }
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(src, /const normPhone = phoneKSALoose;/); assert.match(src, /const commsPhoneOk = isPhoneKSAKey;/);
});

test('الجوال: مفاتيح الولاء القائمة تبقى مطابقة — رصيد العضو بأي صيغة إدخال', () => {
  const loy = { members: { '501234567': { name: 'عميل وهمي' } }, tx: [{ id: 't1', phone: '501234567', pts: 40 }, { id: 't2', phone: '501234567', pts: -10 }] };
  for (const s of ['0501234567', '+966 50 123 4567', '00966501234567', '٠٥٠١٢٣٤٥٦٧']) { const k = E.normPhone(s); assert.equal(k, '501234567'); assert.equal(E.loyBal(loy, k), 30, s); assert.ok(loy.members[k], s); }
});

test('الجوال: phoneKSASame لكشف تكرار جهات الاتصال (05 و+9665 رقم واحد) — الفارغ وغير السعودي لا يطابقان', () => {
  assert.equal(phoneKSASame('0501234567', '+966501234567'), true);
  assert.equal(phoneKSASame('+966 50-123-4567', '٠٥٠١٢٣٤٥٦٧'), true);
  assert.equal(phoneKSASame('0501234567', '0501234568'), false);
  assert.equal(phoneKSASame('', ''), false); assert.equal(phoneKSASame(null, undefined), false);
  assert.equal(phoneKSASame('+447700900123', '+447700900123'), false, 'الدولي يبقى على المقارنة الحرفية القائمة');
  const ci = fs.readFileSync(new URL('../mods/inv/ContactsImport.jsx', import.meta.url), 'utf8');
  assert.match(ci, /const phoneNorm = \(s\) => normDigits\(clean\(s\)\)\.replace\(\/\[\^\\d\+\]\/g, ''\);/, 'الرقم المحفوظ يبقى كما كان («+» محفوظ)');
  assert.match(ci, /phoneNorm\(p\.phone\) === r\.phone \|\| phoneKSASame\(p\.phone, r\.phone\)/, 'كشف التكرار: الحرفي كما كان أو الجوال السعودي نفسه');
});

test('الجوال: الدوال المستثناة عمدًا بلا تغيير (waNum للدولي وgrrPhone للسجلات المحمية وتحقق الخادم)', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.ok(src.includes("const waNum = (ph) => { let d = String(ph || '').replace(/\\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('05')) d = '966' + d.slice(1); else if (d.startsWith('5') && d.length === 9) d = '966' + d; return d; };"));
  assert.ok(src.includes("const grrPhone = (p) => { const x = String(p || '').replace(/\\D/g, ''); return /^[0-9]{6,15}$/.test(x) ? x : ''; };"));
  const pv = fs.readFileSync(new URL('../server-provider.js', import.meta.url), 'utf8');
  assert.ok(pv.includes('/^(05[0-9]{8}|\\+9665[0-9]{8}|9665[0-9]{8})$/'));
  const pos = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.ok(pos.includes('const phoneN = normPhone(cust.phone); const phoneOk = phoneN.length >= 9;'), 'نقطة البيع: قبول 9 أرقام فأكثر كما كان (R-C3 لدفعة لاحقة)');
});

const emp = (id, nat, extra) => ({ id, name: 'موظف ' + id, branchId: 'b1', baseSalary: 4000, housingAllowance: 1000, hireDate: '2020-01-01', ...(nat !== undefined ? { nationality: nat } : {}), ...(extra || {}) });

test('الجنسية: المعروفة saudi/nonSaudi فقط — الفارغ والنص الحر وغير المحدد «غير معروفة»', () => {
  assert.equal(natKnown(emp('e1', 'saudi')), true); assert.equal(natKnown(emp('e2', 'nonSaudi')), true);
  for (const n of [undefined, '', null, 'سعودي', 'Saudi', 'other']) assert.equal(natKnown(emp('x', n)), false, String(n));
  assert.equal(natKnown(null), false);
});

test('الجنسية: التنبيه يسرد كل موظفي الكشف بلا جنسية، ويوسم المشمول بالتأمينات المفعّلة، ويعرض النص الحر', () => {
  const rows = [{ e: emp('e1', 'saudi'), gross: 5000 }, { e: emp('e2', ''), gross: 5000 }, { e: emp('e3', undefined, { gosiSubject: true }), gross: 0 }, { e: emp('e4', 'مصري', { gosiSubject: true }), gross: 3000 }];
  const G = payNatGaps(rows, { gosiOn: true });
  assert.deepEqual(G.map(g => [g.id, g.raw, g.gosi]), [['e2', '', false], ['e3', '', true], ['e4', 'مصري', true]]);
  assert.deepEqual(payNatGaps(rows, { gosiOn: false }).map(g => g.gosi), [false, false, false], 'التأمينات مطفأة ⇒ لا أثر في الأرقام');
  assert.deepEqual(payNatGaps(rows, { included: true }).map(g => g.id), ['e2', 'e4'], 'المنع: من له استحقاق فقط');
  assert.deepEqual(payNatGaps([], {}), []); assert.deepEqual(payNatGaps(null), []);
});

test('الجنسية: مفتاح المنع مطفأ افتراضيًا ولا يُفعَّل إلا بـ true حرفيًا', () => {
  for (const o of [null, {}, { payrollCfg: {} }, { payrollCfg: { blockUnknownNat: 'true' } }, { payrollCfg: { blockUnknownNat: 1 } }, { payrollCfg: null }]) assert.equal(payNatBlockOn(o), false, JSON.stringify(o));
  assert.equal(payNatBlockOn({ payrollCfg: { blockUnknownNat: true } }), true);
  const rows = [{ e: emp('e2', ''), gross: 5000 }];
  assert.deepEqual(payNatBlock({}, rows, true), [], 'مطفأ ⇒ لا منع');
  assert.equal(payNatBlock({ payrollCfg: { blockUnknownNat: true } }, rows, true).length, 1);
  assert.deepEqual(payNatBlock({ payrollCfg: { blockUnknownNat: true } }, [{ e: emp('e1', 'saudi'), gross: 1 }], true), [], 'كلهم معروفو الجنسية');
});

test('الجنسية: رسالة المنع بالأسماء ومختصرة فوق 5، وترجمتها الإنجليزية', async () => {
  const G = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز'].map((n, i) => ({ id: 'e' + i, name: 'موظف ' + n }));
  assert.equal(payNatNames(G), 'موظف أ، موظف ب، موظف ج، موظف د، موظف هـ (+2 أخرى)');
  const m = payNatBlockMsg(G.slice(0, 2));
  assert.equal(m, 'لم يُرحَّل الاستحقاق — 2 موظف بلا جنسية محدّدة: موظف أ، موظف ب. حدّد الجنسية من «تعديل الراتب» ثم أعد الترحيل.');
  const B = await import('../i18n-en/b51-ibm-b0.js');
  const hit = B.RX.find(([re]) => re.test(m)); assert.ok(hit, 'RX للرسالة');
  assert.equal(m.replace(hit[0], hit[1]), 'Accrual not posted — 2 employee(s) without a set nationality: موظف أ، موظف ب. Set the nationality from “Edit salary”, then post again.');
});

test('الجنسية: الأتمتة (payrollAccrualApply) تحترم المنع، ومطفأً تُرحّل كما كانت', () => {
  const org = { branches: [{ id: 'b1' }], employees: [emp('e1', 'saudi'), emp('e2', '')] };
  const off = E.payrollAccrualApply({ ledgerEntries: [], advances: [] }, org, '2026-10');
  assert.deepEqual(off.entries.map(x => x.id), ['le_acc_e1_2026-10', 'le_acc_e2_2026-10'], 'مطفأ ⇒ كما كان');
  assert.equal(off.natBlock, undefined);
  const on = E.payrollAccrualApply({ ledgerEntries: [], advances: [] }, { ...org, payrollCfg: { blockUnknownNat: true } }, '2026-10');
  assert.deepEqual(on.entries, []); assert.deepEqual(on.natBlock.map(x => x.id), ['e2']); assert.match(on.msg, /لم يُرحَّل الاستحقاق — 1 موظف/);
  const fixed = E.payrollAccrualApply({ ledgerEntries: [], advances: [] }, { ...org, payrollCfg: { blockUnknownNat: true }, employees: [emp('e1', 'saudi'), emp('e2', 'nonSaudi')] }, '2026-10');
  assert.equal(fixed.entries.length, 2, 'بعد تحديد الجنسية ⇒ يُرحَّل');
  // مراجعة المحاسبة (3): الأتمتة لا تمر بصمت — إشعار بالسبب، والشهر كله لا يُرحَّل (لا ترحيل جزئي)
  assert.equal(autoAccrualNotice(on, '2026-10'), 'استحقاق رواتب 2026-10 (تلقائي): ' + on.msg);
  assert.equal(autoAccrualNotice(off, '2026-10'), ''); assert.equal(autoAccrualNotice(null, '2026-10'), '');
  assert.deepEqual(on.next.ledgerEntries, [], 'لا قيد لأي موظف — حتى معروف الجنسية (الحالة كما هي)');
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.ok(src.includes("if (pre && pre.natBlock) say(autoAccrualNotice(pre, pm), 'no');"), 'المستدعي الآلي يُظهر السبب');
});

test('الجنسية: حساب التأمينات لم يتغير — غير المحدد بنِسَب السعودي القديم وبلا سقف (بانتظار التحقق الرسمي)', () => {
  const org = { branches: [{ id: 'b1' }], gosiCfg: { enabled: true, ceiling: 45000 } };
  const big = (n) => emp('e9', n, { baseSalary: 50000, housingAllowance: 10000, gosiSubject: true });
  const [u] = E.payrollRowsOf(org, [], [big('')], '2026-10'); const [s] = E.payrollRowsOf(org, [], [big('saudi')], '2026-10');
  assert.equal(u.gEmp, 5850, '60,000 × 9.75% بلا سقف'); assert.equal(u.gEr, 7050, '60,000 × 11.75%');
  assert.equal(s.gEmp, 4387.5, 'السعودي القديم بسقف 45,000');
  const [blocked] = E.payrollRowsOf({ ...org, payrollCfg: { blockUnknownNat: true } }, [], [big('')], '2026-10');
  assert.deepEqual([blocked.gEmp, blocked.gEr], [u.gEmp, u.gEr], 'المفتاح لا يمس الحساب');
});

test('الضريبة (قرار المالك): vatRateOf = `Number(rate) || 15` كبقية المنصة — الصفر يُعامَل 15', () => {
  const OLD = (tc) => Number((tc || {}).rate) || 15;
  for (const tc of [{ rate: 15 }, { rate: 5 }, { rate: '15' }, { rate: 0 }, { rate: '0' }, { rate: '' }, {}, null, undefined, { rate: 'abc' }, { rate: -3 }, { rate: 0.5 }])
    assert.equal(vatRateOf(tc), OLD(tc), JSON.stringify(tc));
  assert.equal(netOfPrice({ enabled: true, rate: 15 }, 23), 20); assert.equal(netOfPrice({ enabled: true, rate: 0 }, 23), 20, 'الصفر = 15 كما في نقطة البيع');
  assert.equal(netOfPrice({ enabled: false, rate: 15 }, 23), 23);
  const inv = fs.readFileSync(new URL('../mods/inv/Inventory.jsx', import.meta.url), 'utf8');
  assert.ok(inv.includes('const netOf = (p) => netOfPrice(taxCfg, p);'));
});

test('الضريبة: صافي السعر في المخزون (netOf) يطابق هندسة القائمة (menuEngineering) لكل نسبة محفوظة', () => {
  for (const taxCfg of [{ enabled: true, rate: 15 }, { enabled: true, rate: 0 }, { enabled: true }, { enabled: true, rate: '' }, { enabled: true, rate: 5 }, { enabled: false, rate: 15 }]) {
    const org = { taxCfg, items: [{ id: 'i1', name: 'لحم', unit: 'كجم', cost: 10, isActive: true }], products: [{ id: 'p1', name: 'برجر', sellPrice: 23, parts: [{ itemId: 'i1', qty: 0.2 }] }, { id: 'p2', name: 'عصير', sellPrice: 12.5, parts: [{ itemId: 'i1', qty: 0.1 }] }] };
    const ops = { productSales: [{ id: 'ps1', branchId: 'b1', from: '2026-10-01', to: '2026-10-31', lines: [{ productId: 'p1', qty: 10 }, { productId: 'p2', qty: 4 }] }] };
    const M = E.menuEngineering(org, ops, { from: '2026-10-01', to: '2026-10-31' });
    assert.equal(M.rows.length, 2, JSON.stringify(taxCfg));
    for (const r of M.rows) assert.equal(netOfPrice(taxCfg, r.price), r.net, JSON.stringify(taxCfg) + ' ' + r.name);
  }
});

test('الضريبة (قرار المالك): حقل النسبة — لا حفظ أثناء الكتابة، والحفظ بزر: 15 مباشرة، وغيرها (ومنها 0) بتأكيد، والسالب مرفوض', () => {
  for (const t of ['', ' ', '%']) assert.equal(vatRateInput(t).kind, 'empty', JSON.stringify(t));
  for (const t of ['-5', '−5', '-0', ' -15']) assert.equal(vatRateInput(t).kind, 'neg', JSON.stringify(t) + ' — لا تُحذف الإشارة');
  for (const t of ['15', '15%', '١٥', '15.0', ' 15 ']) assert.deepEqual(vatRateInput(t), { kind: 'std', v: 15 }, JSON.stringify(t));
  for (const [t, v] of [['0', 0], ['0.0', 0], ['٠', 0], ['1', 1], ['5', 5], ['0.5', 0.5], ['.5', 0.5], ['12٫5', 12.5], ['50', 50]]) assert.deepEqual(vatRateInput(t), { kind: 'other', v }, t);
  for (const t of ['51', '100', '1.2.3', 'abc', '.', '5a', '1e1']) assert.equal(vatRateInput(t).kind, 'bad', t);
  const src = fs.readFileSync(new URL('../mods/acct/VatRateField.jsx', import.meta.url), 'utf8');
  assert.match(src, /onChange=\{e => \{ setDraft\(e\.target\.value\); setMsg\(''\); \}\}/, 'الكتابة محلية فقط — لا saveTax في onChange');
  assert.equal((src.match(/saveTax\(/g) || []).length, 1, 'موضع حفظ واحد (commit)');
  assert.match(src, /if \(c\.kind === 'std'\) return commit\(c\.v\);\s*setAsk\(c\.v\);/, '15 مباشرة وغيرها بتأكيد');
  assert.doesNotMatch(src, /window\.confirm/);
  const acc = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(acc, /saveTax\(\{ \.\.\.taxCfg, rate: v \}/, 'المسار القديم (حفظ مع كل ضغطة) أُزيل');
});

test('الاستيراد: impQtyClash — الأصناف الموجودة بكمية فقط، والحالي والمستورد وما بعده (إضافة لا استبدال)', () => {
  const bal = { i1: 12.5, i2: 0 };
  const rows = [{ name: 'لحم', qty: 10, ex: { id: 'i1', name: 'لحم غنم' } }, { name: 'جديد', qty: 5 }, { name: 'طماطم', qty: 3.3333, ex: { id: 'i2', name: 'طماطم', unit: 'كجم' } }, { name: 'صفر', qty: 0, ex: { id: 'i3', name: 'صفر' } }];
  assert.deepEqual(impQtyClash(rows, (id) => bal[id] || 0), [
    { itemId: 'i1', name: 'لحم غنم', unit: '', cur: 12.5, add: 10, after: 22.5 }, { itemId: 'i2', name: 'طماطم', unit: 'كجم', cur: 0, add: 3.333, after: 3.333 }]);
  assert.deepEqual([fmtQty(1234.5), fmtQty(3.3333), fmtQty(0), fmtQty(-2)], ['1,234.5', '3.333', '0', '-2']);
  assert.deepEqual(impQtyClash([{ name: 'جديد', qty: 5 }], () => 9), [], 'الجديد لا يحتاج تأكيدًا');
  assert.deepEqual(impQtyClash(null, null), []);
  assert.equal(impQtyClash([{ qty: 1, ex: { id: 'i1', name: 'x' } }], () => -2)[0].after, -1, 'الرصيد السالب يظهر كما هو');
});

test('الترجمة: دفعة b51 مسجّلة في P55 وكل نص جديد له إنجليزية', async () => {
  const idx = fs.readFileSync(new URL('../i18n-en/index.js', import.meta.url), 'utf8');
  assert.match(idx, /import \* as P55 from '\.\/b51-ibm-b0\.js';/); assert.match(idx, /P54, P55[,\]]/);   // v56.86: دفعات لاحقة (P56) لا تكسر هذا الاختبار
  const B = (await import('../i18n-en/b51-ibm-b0.js')).default;
  for (const k of ['منع ترحيل الرواتب بلا جنسية', 'تأكيد إضافة رصيد لأصناف موجودة', 'تأكيد الإضافة فوق الرصيد', 'الكمية المستوردة', 'الرصيد بعد الاستيراد', 'الرصيد الحالي (المستودع الرئيسي)'])
    assert.ok(B[k], k);
});

test('الإصدار: v56.85 فأحدث في APP_VER وpackage.json معًا', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'); const pk = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const v = /const APP_VER = 'v56\.(\d+)';/.exec(src); assert.ok(v && +v[1] >= 85, 'APP_VER ≥ v56.85'); assert.equal(pk.version, '56.' + v[1] + '.0');   // v56.86: الإصدار التالي لا يكسر هذا الاختبار assert.match(pk.scripts.test, /tests\/ibm-b0-85\.test\.mjs/);
});
