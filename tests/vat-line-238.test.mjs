/**
 * v56.238 — ضريبة القيمة المضافة لكل سطر في فواتير الموردين (قرارات المالك 2026-12-13):
 *   التقريب لكل فئة على مجموع الفاتورة، وضريبة المورد المطبوعة ضمن ريال، و«خارج النطاق» لا تظهر في الإقرار.
 *   ١) الحساب والتقريب والفرق المقبول والمرفوض.
 *   ٢) الإقرار: S في 7، Z في 10، E في 11، O خارج الإقرار، والقيد كما هو (1501 = الضريبة).
 *   ٣) بلا فئات: بنود الإقرار كما كانت حرفيًا.
 *   ٤) المفتاح مطفأ افتراضيًا، ويتطلب تفعيل الضريبة.
 *   ٥) ربط الواجهة.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org0 = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }], taxCfg: { enabled: true, rate: 15 }, suppliers: [{ id: 's1', name: 'مورد', vatNo: '300000000000003' }], ...x });

test('١) الحساب: تقريب واحد لكل فئة، والفرق ضمن ريال', () => {
  // ثلاثة بنود خاضعة 0.10 ⇒ على المجموع 0.30 × 15% = 0.045 ⇒ 0.05 (لكل سطر كانت 0.06)
  let r = E.vlCalc([{ net: 0.1 }, { net: 0.1 }, { net: 0.1 }], 0.15, '');
  assert.equal(r.vat, 0.05); assert.equal(r.adj, 0); assert.equal(r.err, '');
  r = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '150.40');
  assert.deepEqual(r.cats, { S: { net: 1000, vat: 150.4 }, Z: { net: 200 }, E: { net: 300 }, O: { net: 50 } });
  assert.equal(r.calc, 150); assert.equal(r.adj, 0.4); assert.equal(r.vat, 150.4);
  r = E.vlCalc([{ net: 1000 }], 0.15, '152');
  assert.match(r.err, /بأكثر من ريال/); assert.equal(r.vat, 150); assert.equal(r.adj, 0);
  r = E.vlCalc([{ net: 100, vc: 'Z' }], 0.15, '0.5'); assert.match(r.err, /لا بند خاضعًا/);
  assert.equal(E.vlCode('x'), 'S'); assert.equal(E.vlCode('O'), 'O');
});

test('٢) الإقرار والقيد بفئات السطر', () => {
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '');
  const inv = { id: 'i1', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-1', date: '2026-12-05', dueDate: '2026-12-05', amount: 1700, vatAmt: 150, taxable: true, paidAmount: 0,
    expLines: [{ desc: 'أ', accCode: '5301', net: 1000, vat: 150, vc: 'S' }, { desc: 'ب', accCode: '5301', net: 200, vat: 0, vc: 'Z' }, { desc: 'ج', accCode: '5301', net: 300, vat: 0, vc: 'E' }, { desc: 'د', accCode: '5301', net: 50, vat: 0, vc: 'O' }],
    vatCats: vl.cats };
  const A = E.buildAccounting(org0(), { invoices: [inv] });
  const e = A.entries.find(x => x.id === 'inv:i1');
  assert.equal(e.lines.find(l => l.code === '1501').debit, 150);
  assert.equal(e.lines.find(l => l.code === '2101').credit, 1700);
  const R = E.vatRegister(org0(), { invoices: [inv] }, { A });
  const b = Object.fromEntries(R.boxes.map(x => [x.n, x]));
  assert.equal(b['7'].net, 1000); assert.equal(b['7'].vat, 150);
  assert.equal(b['10'].net, 200); assert.equal(b['11'].net, 300);
  assert.equal(b['10–11'], undefined, 'لا بند غير مصنف');
  assert.equal(b['12'].net, 1500, 'الإجمالي يستبعد خارج النطاق'); assert.equal(b['12'].vat, 150); assert.match(b['12'].note, /خارج نطاق/);
  assert.ok(R.checks.some(c => c.sev === 'ok'), 'السجل مطابق للدفاتر');
});

test('٣) بلا فئات: بنود الإقرار كما كانت', () => {
  const inv = { id: 'i2', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-2', date: '2026-12-05', amount: 1150, vatAmt: 150, taxable: true, paidAmount: 0, expLines: [{ desc: 'أ', accCode: '5301', net: 1000, vat: 150 }] };
  const R = E.vatRegister(org0(), { invoices: [inv] });
  assert.deepEqual(R.boxes.map(x => x.n), ['1', '3–5', '6', '7', '10–11', '12', '13']);
  assert.deepEqual(R.boxes.filter(x => ['7', '10–11', '12'].includes(x.n)).map(x => [x.n, x.net, x.vat]), [['7', 1000, 150], ['10–11', 0, 0], ['12', 1000, 150]], 'الأرقام كما كانت (بلا غير مصنف)');
  // مزيج قديم ومصنّف: القديم بلا ضريبة يبقى في «10–11 غير مصنفة»
  const old0 = { id: 'i3', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'O-1', date: '2026-12-06', amount: 80, vatAmt: 0, paidAmount: 0 };
  const vl = E.vlCalc([{ net: 100, vc: 'Z' }], 0.15, '');
  const nw = { id: 'i4', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'N-1', date: '2026-12-06', amount: 100, vatAmt: 0, paidAmount: 0, expLines: [{ desc: 'ص', accCode: '5301', net: 100, vat: 0, vc: 'Z' }], vatCats: vl.cats };
  const R2 = E.vatRegister(org0(), { invoices: [old0, nw] }); const b = Object.fromEntries(R2.boxes.map(x => [x.n, x]));
  assert.equal(b['10'].net, 100); assert.equal(b['10–11'].net, 80); assert.equal(b['12'].net, 100, 'v56.243: غير المصنف خارج الإجمالي');
});

test('٤) المفتاح', () => {
  assert.equal(E.vlOn(org0()), false);
  assert.equal(E.vlOn(org0({ vatLineV: { on: true } })), true);
  assert.equal(E.vlOn(org0({ vatLineV: { on: true }, taxCfg: { enabled: false } })), false);
});

test('٥) ربط الواجهة', () => {
  const s = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(s, /const vlAct = \(f\) => !!f && vlOn\(org\) && !isFx\(f\.cur\) && !rcmSupOf\(org, f\.supplierId\);/);
  assert.equal((s.match(/if \(k\.vl && k\.vl\.err\) return say\(k\.vl\.err, 'no'\);/g) || []).length, 2);
  assert.equal((s.match(/vatCats: k\.vl\.cats/g) || []).length, 2);
  assert.match(s, /\.\.\.\(l\.vc \? \{ vc: l\.vc \} : \{\}\),( \.\.\.\(i\.brLines \? \{ br: l\.br \|\| '' \} : \{\}\))? \}; \}\), \.\.\.\(i\.vatAdj \? \{ vatPrinted: String\(i\.vatAmt\) \} : \{\}\)/, 'التعديل والنسخ يحملان الفئة وضريبة المورد');
  assert.match(s, /const vcOf = \(l, f, kind\) => \(l && \['S', 'Z', 'E', 'O'\]\.includes\(l\.vc\)\) \? l\.vc : \(\(kind === 'svc' \? \(l && l\.taxable === false\) : \(f && f\.taxable === false\)\) \? '' : 'S'\);/, 'البند القديم غير الخاضع بلا فئة');
  assert.match(s, /&& !\(i\.vatCats && !vlOn\(org\)\)/, 'المصنّفة لا تُعدَّل والميزة مطفأة');
  assert.match(s, /vatCats: vlNoteCats\(vcN, net, vat/); assert.match(s, /const dc = vlDiscCats\(inv, dsc, vRate\(\)\)/);
  const st = fs.readFileSync(new URL('../mods/admin/AppSettings.jsx', import.meta.url), 'utf8'); assert.match(st, /b6\('vatLineV'/);
});

test('٦) المراجعة الضريبية: الإشعار بفئة، وخصم التعجيل بنسبة الفئات، وخارج النطاق لا ينقص الإجمالي مرتين', () => {
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '');
  const inv = { id: 'i1', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-1', date: '2026-12-05', amount: 1700, vatAmt: 150, taxable: true, paidAmount: 0,
    expLines: [{ desc: 'أ', accCode: '5301', net: 1550, vat: 150 }], vatCats: vl.cats };
  // إشعار دائن 50 على «خارج النطاق»، و100 على «صفري»
  const cnO = { id: 'c1', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'PDN-1', date: '2026-12-06', amount: -50, vatAmt: 0, creditNote: true, debitNote: true, appliesTo: 'i1', accCode: '5301', vatCats: E.vlNoteCats('O', 50, 0, -1) };
  const cnZ = { id: 'c2', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'PDN-2', date: '2026-12-06', amount: -100, vatAmt: 0, creditNote: true, debitNote: true, appliesTo: 'i1', accCode: '5301', vatCats: E.vlNoteCats('Z', 100, 0, -1) };
  const R = E.vatRegister(org0(), { invoices: [inv, cnO, cnZ] }); const b = Object.fromEntries(R.boxes.map(x => [x.n, x]));
  assert.equal(b['10'].net, 100); assert.equal(b['11'].net, 300); assert.equal(b['7'].net, 1000); assert.equal(b['12'].net, 1400, '1000 + 100 + 300');
  assert.equal(b['10–11'], undefined);
  // المتاح بالفئة
  assert.equal(E.vlNoteRoom(inv, [cnZ], 'Z'), 100); assert.equal(E.vlNoteRoom(inv, [cnZ], 'S'), 1000);
  // خصم تعجيل 170 من 1700 (10%): S 115 (منها ضريبة 15)، Z 20، E 30، O 5
  const dc = E.vlDiscCats(inv, 170, 15);
  assert.deepEqual(dc.cats, { S: { net: -100, vat: -15 }, Z: { net: -20 }, E: { net: -30 }, O: { net: -5 } }); assert.equal(dc.vat, 15); assert.equal(dc.net, 155);
});

test('٧) البند القديم غير الخاضع يُلزم بالاختيار، والمورد غير المسجّل بصفري يُنبَّه عنه', () => {
  assert.match(E.vlCalc([{ net: 100, vc: 'S' }, { net: 50, vc: '' }], 0.15, '').err, /اختر فئة الضريبة/);
  assert.equal(E.vlCalc([{ net: 100, vc: 'S' }, { net: 0, vc: '' }], 0.15, '').err, '', 'البند الفارغ بلا مبلغ لا يمنع');
  const vl = E.vlCalc([{ net: 500, vc: 'Z' }], 0.15, '');
  const inv = { id: 'u1', kind: 'svc', supplierId: 's9', supplierName: 'غير مسجّل', invoiceNo: 'U-1', date: '2026-12-05', amount: 500, vatAmt: 0, paidAmount: 0, expLines: [{ desc: 'ص', accCode: '5301', net: 500, vat: 0, vc: 'Z' }], vatCats: vl.cats };
  const R = E.vatRegister(org0({ suppliers: [{ id: 's9', name: 'غير مسجّل' }] }), { invoices: [inv] });
  assert.ok(R.checks.some(c => c.sev === 'warn' && /صفرية أو معفاة/.test(c.msg)));
});

test('٨) نموذج الإقرار في المحاسبة: البند 7 من الخاضع فقط، والبندان 10 و11 من الفئات، والوسوم لا تمس المصنّف', async () => {
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }], 0.15, '');
  const inv = { id: 'i1', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V-1', date: '2026-12-05', amount: 1350, vatAmt: 150, taxable: true, paidAmount: 0, expLines: [{ desc: 'أ', accCode: '5301', net: 1200, vat: 150 }], vatCats: vl.cats };
  const A = E.buildAccounting(org0(), { invoices: [inv] }); const e = A.entries.find(x => x.id === 'inv:i1');
  assert.equal(e.vat.netPurch, 1000, 'صافي البند 7 في نموذج المحاسبة'); assert.deepEqual(e.reg.cats, vl.cats);
  const tp = await import('../tax-plus.js');
  const R = E.vatRegister(org0(), { invoices: [inv] }, { A });
  const cb = tp.vatCatBoxes(R.purch, [{ id: 'inv:i1', cat: 'E' }]); assert.equal(cb.B[11], 0, 'المصنّف لا يُوسم'); assert.equal(cb.un.length, 0);
  const a = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(a, /const SP = RG \? vatSplit\(\[\.\.\.RG\.sales, \.\.\.RG\.purch\]/); assert.match(a, /b12 = PB\.b12;/);   // v56.243: المصدر الموحد
});

test('٩) معادلة المشتريات مع الأدوات الضريبية: الموسوم بلا ضريبة لا يُطرح من 7، ويدخل صفريه ومعفاه في 12 (مثال المراجعة)', async () => {
  const tp = await import('../tax-plus.js');
  // F.p: الخاضع ذو الضريبة فقط = 1000 (مصنّفة) + 500 (قديمة) · موسوم معفى 800 وخارج النطاق 100 · فئات: صفري 200 ومعفى 300
  const F = { p: 1500, pV: 225, pAdj: 0, pVAdj: 0, rc: 0, rcIn: 0 };
  const TPC = { B: { 3: 0, 4: 0, 5: 0, 10: 0, 11: 800 }, outP: 100 }, TPI = { net: 0, vat: 0 }, VC = { z: 200, e: 300 };
  const b = tp.vatPurchBoxes(F, TPC, TPI, VC);
  assert.deepEqual([b.b7, b.b10, b.b11, b.b12], [1500, 200, 1100, 2800]);
  assert.equal(b.b7v, 225); assert.equal(b.b12v, 225);
  // مع استيراد جمركي 400 (ضريبته 60) داخل F.p
  const b2 = tp.vatPurchBoxes({ ...F, p: 1900, pV: 285 }, TPC, { net: 400, vat: 60 }, VC);
  assert.deepEqual([b2.b7, b2.b7v, b2.b8, b2.b12], [1500, 225, 400, 3200]);
});

test('١٠) v56.243 توحيد مصدر الإقرار: السجل ونموذج المحاسبة يتطابقان في فترة مختلطة (فئات + وسوم + قديم بلا ضريبة + خارج النطاق)', async () => {
  const tp = await import('../tax-plus.js');
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 200, vc: 'Z' }, { net: 300, vc: 'E' }, { net: 50, vc: 'O' }], 0.15, '');
  const inv = (id, x) => ({ id, supplierId: 's1', supplierName: 'مورد', invoiceNo: id, date: '2026-12-05', dueDate: '2026-12-05', paidAmount: 0, ...x });
  const invoices = [inv('c1', { kind: 'svc', amount: 1700, vatAmt: 150, taxable: true, expLines: [{ desc: 'أ', accCode: '5301', net: 1550, vat: 150 }], vatCats: vl.cats }),
    inv('o1', { amount: 575, vatAmt: 75, taxable: true }), inv('o2', { amount: 800, vatAmt: 0 }), inv('o3', { amount: 100, vatAmt: 0 }), inv('o4', { amount: 40, vatAmt: 0 })];
  const tags = [{ id: 'inv:o2', cat: 'E' }, { id: 'inv:o3', cat: 'O' }];
  const org = org0({ taxPlus: { on: true } });
  const A = E.buildAccounting(org, { invoices, vatTags: tags });
  const R = E.vatRegister(org, { invoices, vatTags: tags }, { A });
  const b = Object.fromEntries(R.boxes.map(x => [x.n, x]));
  // الصحيح: 7 = 1000 + 500 = 1500 · 10 = 200 · 11 = 300 + 800 = 1100 · غير مصنف 40 خارج الإجمالي · 12 = 2800 (خارج النطاق 50 + 100 مستبعد)
  assert.deepEqual([b['7'].net, b['10'].net, b['11'].net, b['10–11'].net, b['12'].net], [1500, 200, 1100, 40, 2800]);
  assert.equal(b['12'].vat, 225); assert.match(b['12'].note, /150/);
  // نموذج المحاسبة: F من القيود ذات الضريبة، وما بلا ضريبة من vatSplit على صفوف السجل نفسها
  const F = { p: 0, pV: 0, pAdj: 0, pVAdj: 0, rc: 0, rcIn: 0 };
  A.entries.filter(e => e.vat && Math.abs(e.vat.inn) > 0.004).forEach(e => { if (e.vat.inn > 0) { F.p += e.vat.netPurch; F.pV += e.vat.inn; } else { F.pAdj += e.vat.netPurch; F.pVAdj += e.vat.inn; } });
  const SP = tp.vatSplit([...R.sales, ...R.purch], tags);
  const PB = tp.vatPurchBoxes(F, { B: { 10: SP.p[10], 11: SP.p[11] } }, null, null);
  assert.deepEqual([PB.b7, SP.p[10], SP.p[11], SP.p.un, PB.b12], [1500, 200, 1100, 40, 2800], 'الشاشتان متطابقتان');
  // بلا وسوم ولا فئات: السجل كما كان
  const R0 = E.vatRegister(org0(), { invoices: invoices.slice(1) });
  assert.deepEqual(R0.boxes.map(x => x.n), ['1', '3–5', '6', '7', '10–11', '12', '13']);
});

test('١١) المبيعات: الموسوم بلا ضريبة لا يُطرح من البند 1، ويدخل في 6 (خلل v56.152 في جانب المبيعات)', () => {
  const a = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(a, /\{ n: '1', t: 'المبيعات الخاضعة للنسبة الأساسية', a: F\.s, adj: F\.sAdj/);
  assert.match(a, /b6 = r2x\(F\.s \+ SP\.s\[3\] \+ SP\.s\[4\] \+ SP\.s\[5\]\), b12 = PB\.b12;/);
  assert.ok(!a.includes('r2x(F.s - sTag)'), 'لا طرح للموسوم من البند 1');
});

test('١٢) السجل يفصل البند 8 (الاستيراد الجمركي) كما «نموذج الإقرار»، فيتطابق البند 7 مع الأدوات الضريبية', async () => {
  const tp = await import('../tax-plus.js');
  const org = org0({ taxPlus: { on: true } });
  const imp = tp.vatImportRec({ date: '2026-12-07', decl: 'D-1', base: 4000, vat: 600, acc: '1201' }, { name: 'م', id: 'u1' }, 'imp1', '2026-12-07T10:00:00Z');
  const invoices = [{ id: 'o1', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'O-1', date: '2026-12-05', amount: 575, vatAmt: 75, taxable: true, paidAmount: 0 }];
  const ops = { invoices, journalManual: [{ ...imp, status: 'posted' }] };
  const A = E.buildAccounting(org, ops);
  const R = E.vatRegister(org, ops, { A }); const b = Object.fromEntries(R.boxes.map(x => [x.n, x]));
  assert.equal(b['7'].net, 500); assert.equal(b['8'].net, 4000); assert.equal(b['8'].vat, 600); assert.equal(b['12'].net, 4500);
  const F = { p: 0, pV: 0, pAdj: 0, pVAdj: 0, rc: 0, rcIn: 0 };
  A.entries.filter(e => e.vat && Math.abs(e.vat.inn) > 0.004).forEach(e => { F.p += e.vat.netPurch; F.pV += e.vat.inn; });
  const PB = tp.vatPurchBoxes(F, { B: { 10: 0, 11: 0 } }, tp.vatImpBox(R.purch), null);
  assert.deepEqual([PB.b7, PB.b8, PB.b12], [500, 4000, 4500], 'الشاشتان متطابقتان في 7 و8 و12');
});
