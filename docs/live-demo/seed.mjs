/* بيانات النموذج الحي — كلها اصطناعية. دالة نقية: تأخذ دوال المنصة وتعيد { org, ops }. */
export function seed(M) {
  const pad = (n) => String(n).padStart(2, '0'), iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const ago = (k) => { const d = new Date(); d.setDate(d.getDate() - k); return iso(d); };
  const branches = [{ id: 'b1', name: 'الفرع التجريبي الأول', isActive: true, defaultFloat: 300 }, { id: 'b2', name: 'الفرع التجريبي الثاني', isActive: true, defaultFloat: 300 }];
  const org = { ...M.emptyOrg({ name: 'مطاعم النموذج التجريبية', taxNumber: '300000000000003' }), branches, migratedV9: 'demo', membersSyncedV9: 'demo', hrMigratedV24: 'demo', taxCfg: { enabled: true, rate: 15 },
    users: [{ id: 'u1', name: 'مستخدم النموذج', email: 'demo@example.com', role: 'system_admin', isActive: true }],
    suppliers: [{ id: 's1', name: 'مورد اللحوم التجريبي' }, { id: 's2', name: 'مورد الخضار التجريبي' }],
    partners: [{ id: 's1', name: 'مورد اللحوم التجريبي', type: 'supplier' }, { id: 's2', name: 'مورد الخضار التجريبي', type: 'supplier' }],
    items: [{ id: 'i1', name: 'لحم', unit: 'كجم', cost: 40, type: 'stock', isActive: true }], purchaseCfg: { perpetualFrom: '2026-01' },
    products: [{ id: 'p1', name: 'وجبة لحم', sellPrice: 46, cat: 'وجبات', parts: [{ itemId: 'i1', qty: 0.25 }] }],
    warehouses: [{ id: 'wh-main', name: 'المستودع الرئيسي', kind: 'main', accCode: '160101', active: true }, { id: 'wh-b1', name: 'مستودع الفرع الأول', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102', active: true }],
    customAccounts: [{ code: '6101', name: 'إيجار تجريبي (مربوط بقيد دوري)', kind: 'exp' }, { code: '6102', name: 'حساب تجريبي غير مستعمل', kind: 'exp' }, { code: '2501', name: 'قرض بنكي تجريبي طويل الأجل', kind: 'liab' }, { code: '1650', name: 'معدات مطبخ تجريبية', kind: 'asset' }, { code: '5610', name: 'تكلفة تمويل تجريبية', kind: 'exp' }, { code: '2510', name: 'فوائد مستحقة تجريبية', kind: 'liab' }],
    coaV2: { on: true, meta: { 2501: { sub: 'loanL' }, 1650: { sub: 'fa' }, 5610: { sub: 'fin' }, 2510: { sub: 'intp' } } } };
  const closings = []; for (let k = 2; k <= 45; k++) branches.forEach((b, j) => { const r = 2300 + ((k * 137 + j * 311) % 900); closings.push({ id: 'c' + k + j, branchId: b.id, branchName: b.name, date: ago(k), status: 'approved', totalRevenue: r, cashSales: r * 0.4, cardSales: r * 0.6, deliverySales: [], expenses: [], variance: 0, createdAt: ago(k) + 'T20:00:00' }); });
  const je = (id, k, title, lines) => ({ id, date: ago(k), title, status: 'posted', by: 'مستخدم النموذج', byId: 'u1', createdAt: ago(k) + 'T10:00:00', approvedBy: 'مستخدم النموذج', lines: lines.map(([code, debit, credit]) => ({ code, debit, credit })) });
  const sales = []; for (let k = 2; k <= 45; k++) sales.push({ id: 'sm' + k, whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'sale', qty: -18, date: ago(k), at: ago(k) + 'T21:00:00Z' });
  const ops = { ...M.emptyOps(), closings,
    invoices: [{ id: 'v1', supplierId: 's1', supplierName: 'مورد اللحوم التجريبي', amount: 46000, vatAmt: 6000, taxable: true, date: ago(50), dueDate: ago(20), invoiceNo: 'INV-1001', branchId: 'b1', whId: 'wh-b1', paidAmount: 0, lines: [{ itemId: 'i1', qty: 1000, unitCost: 40, net: 40000, stock: true }] }],
    whMoves: [{ id: 'pm', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 1000, unitCost: 40, invoiceId: 'v1', date: ago(50), at: ago(50) + 'T08:00:00Z' }, ...sales],
    journalManual: [je('j1', 60, 'رأس المال', [['1201', 150000, 0], ['3101', 0, 150000]]), je('j2', 40, 'استلام قرض بنكي', [['1201', 100000, 0], ['2501', 0, 100000]]), je('j3', 35, 'شراء معدات مطبخ', [['1650', 40000, 0], ['1201', 0, 40000]]),
      je('i0', 400, 'قرض سابق', [['1201', 30000, 0], ['2501', 0, 30000]]), je('i1', 370, 'فائدة مدفوعة العام الماضي', [['5610', 1500, 0], ['1201', 0, 1500]]), je('i2', 30, 'استحقاق فائدة', [['5610', 800, 0], ['2510', 0, 800]]), je('i3', 20, 'سداد قسط وفائدة مستحقة', [['2501', 5000, 0], ['2510', 800, 0], ['1201', 0, 5800]]),
      je('j4', 12, 'قيد على رمز غير معرّف (مثال)', [['7799', 500, 0], ['1101', 0, 500]]),
      { ...je('j5', 3, 'استحقاق إيجار الشهر (بانتظار الاعتماد)', [['5199', 6000, 0], ['2101', 0, 6000]]), status: 'pending', approvedBy: '' }],
    coaReqs: [{ id: 'cq1', code: '6103', name: 'مصروف تسويق رقمي', kind: 'exp', reason: 'حملة إعلانية جديدة', st: 'pending', by: 'محاسب النموذج', at: ago(1) }, { id: 'cq2', code: '6104', name: 'إيجار مكرر', kind: 'exp', reason: 'حساب للإيجار', st: 'pending', by: 'محاسب النموذج', at: ago(1) }],
    jeRecurring: [{ id: 'jr1', title: 'إيجار شهري', every: 'm', day: 1, next: '2099-01-01', active: true, lines: [{ code: '6101', debit: 5000, credit: 0 }, { code: '1201', debit: 0, credit: 5000 }], by: 'مستخدم النموذج' }] };
  /* v56.149: التسوية البنكية المتقدمة مفعّلة في النموذج، وتسوية الشهر الماضي محفوظة بانتظار الاعتماد وفيها شيك معلّق يُحمل للشهر الجاري */
  org.bankRecV2 = { on: true };
  org.vatLockV2 = { on: true };   // v56.151
  org.taxPlus = { on: true };   // v56.152
  { const d = new Date(); d.setDate(1); d.setDate(0); const pe = iso(d), pm = pe.slice(0, 7);
    const A = M.buildAccounting(org, ops), E = A.entries.filter(e => String(e.date) <= pe && (e.lines || []).some(l => l.code === '1201'));
    const amt = (e) => Math.round(e.lines.filter(l => l.code === '1201').reduce((t, l) => t + l.debit - l.credit, 0) * 100) / 100;
    const book = Math.round(E.reduce((t, e) => t + amt(e), 0) * 100) / 100, out = E.filter(e => amt(e) < 0).sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
    if (out) ops.bankRecs = [{ id: 'brd1', v: 2, acc: '1201', month: pm, date: pe, stmtBalance: Math.round((book - amt(out)) * 100) / 100, bookBalance: book, diff: 0, method: 'full', cleared: [],
      outstanding: { book: [{ id: out.id, date: out.date, title: out.title, amount: amt(out) }], bank: [] }, note: 'تسوية مكتملة', status: 'pending', by: 'محاسب النموذج', byId: 'u2', at: pe + 'T18:00:00' }]; }
  return { org, ops };
}
