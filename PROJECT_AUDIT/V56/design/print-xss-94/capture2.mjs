import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = await import('/home/user/daily/node_modules/playwright/index.mjs');
const S = process.argv[2], OUT = process.argv[3], ONLY = process.argv[4];
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(path.join(S, process.env.PDF_DIR || 'pdf'), { recursive: true });
const serve = (dir) => new Promise(ok => { const sv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\//, ''));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
  sv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + sv.address().port + '/tests/ui/fixture.html#')); });
const bases = { before: await serve(path.join(S, 'out/before')), after: await serve(path.join(S, process.env.AFTER_DIR || 'out/after')) };
const browser = await chromium.launch();
const ORG = { company: { name: 'منشأة تجريبية & شركاه', taxNumber: '300000000000003', commercialReg: '1010000000' }, branches: [{ id: 'b1', name: 'فرع تجريبي "الأول"' }] };
const TXT = 'بيان عادي: R&D "مشتريات" A < B · O\'Neil';
// مستندات تُستدعى مباشرة عبر window.__M
const direct = {
  rpt_a4: (M, a) => { const rows = Array.from({ length: 45 }, (_, i) => '<tr><td>' + (1101 + i) + ' · حساب تجريبي</td><td class="n">' + (1000 + i).toLocaleString('en-US', { minimumFractionDigits: 2 }) + '</td><td class="n">(250.00)</td></tr>').join('');
    M.printA4(a.ORG, a.en ? 'Trial Balance & Summary' : 'ميزان المراجعة & الملخص', a.en ? 'Period: 2026-01-01 → 2026-11-30 · "Main"' : 'الفترة: 2026-01-01 ← 2026-11-30 · "الرئيسي"',
      '<table><thead><tr><th>' + (a.en ? 'Account' : 'الحساب') + '</th><th>' + (a.en ? 'Debit' : 'مدين') + '</th><th>' + (a.en ? 'Credit' : 'دائن') + '</th></tr></thead><tbody>' + rows + '</tbody></table>', a.en ? { lang: 'en' } : undefined); },
  sup_stmt: (M, a) => M.printPartnerStatement({ name: 'مورد تجريبي & أبناؤه', type: 'supplier', code: 'S-001', cat: 'لحوم', phone: '0500000000', tax: '300111222300003',
    txns: Array.from({ length: 12 }, (_, i) => ({ date: '2026-11-' + String(i + 1).padStart(2, '0'), desc: i % 3 ? 'فاتورة مشتريات' : a.TXT, ref: 'INV-' + (100 + i), debit: i % 4 === 0 ? 500 : 0, credit: i % 4 ? 1150.5 : 0 })) }, a.ORG),
  sales_inv: (M, a) => M.printSalesInvoice(a.ORG, { type: 'standard', kind: 'invoice', no: 'INV-2026-00007', date: '2026-11-20', time: '10:30', terms: 'credit', dueDate: '2026-12-20', total: 1150, vat: 150, net: 1000, icv: 7, hash: 'abcdefabcdefabcdefabcdefabcdefabcdefabcdef',
    buyer: { name: 'عميل تجريبي & شركاه', vat: '300222333400003', crNo: '1010101010', address: 'الرياض، حي "التجربة"' }, lines: [{ desc: 'وجبة تموين ' + a.TXT, qty: 10, price: 100, net: 1000, vatRate: 15, vat: 150 }] }),
  cash_pv: (M, a) => M.printA4(a.ORG, 'سند صرف — PV-000001', '', M.cashVoucherHtml(a.ORG, { kind: 'pv', no: 'PV-000001', date: '2026-11-20', by: 'محاسب تجريبي', amount: 1500, fund: '1101', ref: 'REF-1', note: a.TXT, party: { t: 'sup', name: 'مورد تجريبي & أبناؤه' }, supName: 'مورد تجريبي & أبناؤه' })),
  stock_trf: (M, a) => M.printA4(a.ORG, 'سند تحويل — TRF-1', '', M.voucherHtml(a.ORG, { type: 'trf', no: 'TRF-1', date: '2026-11-20', wh: 'main', toWh: 'x', st: 'received', recvDate: '2026-11-21', by: 'أمين مستودع', note: a.TXT, lines: [{ name: 'لحم غنم', unit: 'كجم', qty: 2, qtyRecv: 2, reason: 'تحويل' }] })),
  closing_a4: (M, a) => M.printClosingA4({ id: 'c1', branchId: 'b1', branchName: 'فرع تجريبي', date: '2026-11-18', status: 'approved', totalRevenue: 9420, cashSales: 5000, cardSales: 3000, deliverySales: [{ appName: 'تطبيق & توصيل', amount: 1420, orderCount: 12 }], expenses: [{ id: 'x', categoryName: 'خضار & فواكه', beneficiaryName: 'مورد "س"', amount: 120, paymentMethod: 'cash', receiptNumber: 'R-1' }], totalExpenses: 120, variance: -5, varianceReason: a.TXT, actualCashCount: 995, expectedCashInSafe: 1000, createdBy: 'موظف تجريبي', transferReferenceNo: 'TR-1', supplierPayments: [{ supplierName: 'مورد & شركاه', reference: 'P-1', cash: 20 }] }, a.ORG),
  closing_rcpt80: (M, a) => M.printReceipt({ id: 'c1', branchId: 'b1', branchName: 'فرع تجريبي', date: '2026-11-18', managerName: 'موظف تجريبي', openingBalance: 300, cashSales: 5000, cardSales: 3000, deliverySales: [{ appName: 'تطبيق & توصيل', amount: 1420, orderCount: 12 }], expenses: [{ categoryName: 'خضار & فواكه', amount: 120 }], expectedCashInSafe: 1000, actualCashCount: 995, variance: -5, varianceReason: a.TXT, transferredToMainTreasury: 700, retainedFloatForTomorrow: 300, transferReferenceNo: 'TR-1' }, a.ORG, '80'),
  pos_rcpt80: (M, a) => { const w = M.openDocWin('width=400,height=800'); w.document.write(M.posReceiptHtml({ company: { name: 'منشأة تجريبية & شركاه', taxNumber: '300000000000003' }, posCfg: { footer: 'شكرًا لزيارتكم — "نراكم قريبًا"' } }, { no: 'S-000123', at: '2026-11-20T10:00:00Z', lines: [{ name: 'برجر لحم & جبن', qty: 2, price: 23, total: 46 }, { name: 'عصير "برتقال"', qty: 1, price: 12, total: 12 }], total: 58, vat: 7.57, payments: [{ m: 'cash', amount: 58 }] }, { id: 'b1', name: 'فرع تجريبي' })); w.document.close(); },
  income_a4: (M, a) => M.printIncomeA4(a.ORG, { n: 30, R: { cash: 50000, card: 30000, bank: 0, del: 10000 }, grossRevenue: 90000, commissions: 1500, netRevenue: 88500, byCat: [{ n: 'خضار & فواكه', v: 12000 }, { n: 'لحوم "طازجة"', v: 25000 }], fixedTotal: 8000, payrollRemaining: 0, vatOut: 11000, vatIn: 4000, vatDue: 7000, totalCost: 52000, operatingProfit: 36500, netAfterVat: 29500, cashVariance: -20 }, { periodLabel: 'نوفمبر 2026', periodType: 'شهري', scopeLabel: 'كل الفروع' }),
};
// مستندات من الواجهة الحيّة
const ui = {
  jr: { hash: 'live/Accounting/admin/jr', prep: async (p) => { await p.evaluate((T) => window.setOps(o => ({ ...o, journalManual: [{ id: 'm94', date: '2026-11-15', title: T, status: 'posted', lines: [{ code: '1101', debit: 10, credit: 0 }, { code: '3101', debit: 0, credit: 10 }] }] })), TXT); await p.waitForTimeout(400); },
    click: async (p) => p.locator('button:has-text("طباعة دفتر اليومية"), button:has-text("Print journal")').first().click() },
  tb: { hash: 'live/Accounting/admin/tb', click: async (p) => { const b = p.locator('button.btn.sm:has(svg)').filter({ hasText: /^(طباعة|Print)$/ }); await b.first().click(); } },
  payslip: { hash: 'live/Hub/admin/hr:payroll', click: async (p) => p.locator('button[title="قسيمة راتب"], button[title="Payslip"]').first().click() },
  qr_card: { hash: 'live/Hub/admin/hr:attendance', click: async (p) => { await p.locator('button.btn.sm:has(svg.lucide-shield-check)').first().click(); await p.waitForTimeout(400); await p.locator('td button:has(svg.lucide-qr-code)').first().click(); } },
};
const results = [];
const VPF = process.argv[5]; const VPS0 = [['w390', { width: 390, height: 844 }], ['w1440', { width: 1440, height: 900 }]];
const VPS = VPS0.filter(([n]) => !VPF || n === VPF);
for (const lang of ['ar', 'en']) for (const [vn, vp] of VPS) for (const name of [...Object.keys(direct), ...Object.keys(ui)]) {
  if (ONLY && !name.match(ONLY)) continue;
  for (const ver of ['before', 'after']) {
    const tag = `${name}_${lang}_${vn}_${ver}`; const r = { name, lang, vp: vn, ver };
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, locale: lang === 'en' ? 'en-US' : 'ar-SA', timezoneId: 'Asia/Riyadh' });
    await ctx.clock.setFixedTime(new Date('2026-11-20T09:00:00+03:00'));
    await ctx.addInitScript(() => { if (window !== window.top) { window.print = () => { try { window.top.__ifrPrinted = (window.top.__ifrPrinted || 0) + 1; } catch { } }; window.__ranMark = 1; } });
    if (lang === 'en') await ctx.addInitScript(() => { try { localStorage.setItem('rms8:lang', 'en'); } catch { } });
    const p = await ctx.newPage(); const errs = [], cons = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.text().slice(0, 160)); }); p.on('dialog', d => d.accept().catch(() => { }));
    await p.route(/fonts\.googleapis|fonts\.gstatic/, x => x.abort());
    try {
      const U = ui[name];
      await p.goto(bases[ver] + (U ? U.hash : 'comp/Launcher')); await p.waitForTimeout(900);
      await p.waitForFunction(() => !document.querySelector('.mod-loading'), null, { timeout: 15000 }).catch(() => { });
      await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
      if (U) { if (U.prep) await U.prep(p); await U.click(p); }
      else await p.evaluate(({ src, a }) => { const f = new Function('M', 'a', 'return (' + src + ')(M, a)'); f(window.__M, a); }, { src: direct[name].toString(), a: { ORG, TXT, en: lang === 'en' } });
      await p.waitForSelector('.mz-docv iframe', { timeout: 10000 }); await p.waitForTimeout(1500);
      const info = await p.evaluate(() => { const f = [...document.querySelectorAll('.mz-docv iframe')].pop(); const d = f.contentDocument, de = d.documentElement;
        return { sandbox: f.getAttribute('sandbox'), title: (document.querySelector('.mz-docv div[style*="ellipsis"]') || {}).textContent, sw: de.scrollWidth, sh: de.scrollHeight, zoom: de.style.zoom, text: d.body ? d.body.innerText : '',
          iframeScriptRan: !!(f.contentWindow && f.contentWindow.__ranMark), scripts: d.querySelectorAll('script').length, bodyW: Math.round(d.body.getBoundingClientRect().width) }; });
      Object.assign(r, info); r.ifrPrintedBeforeClick = await p.evaluate(() => window.__ifrPrinted || 0); r.topPrintedBeforeClick = await p.evaluate(() => window.__printed);
      // لقطة العارض كاملًا: نطوّل الإطار بطول المستند
      const barH = await p.evaluate(() => document.querySelector('.mz-docv > div').getBoundingClientRect().height);
      const zoom = Number(info.zoom || 1) || 1;
      await p.setViewportSize({ width: vp.width, height: Math.min(7000, Math.ceil(info.sh * zoom + barH + 4)) }); await p.waitForTimeout(500);
      await p.locator('.mz-docv').screenshot({ path: path.join(OUT, `view_${tag}.png`) });
      await p.setViewportSize(vp); await p.waitForTimeout(300);
      // الطباعة داخل الصفحة
      await p.locator('.mz-docv > div > button').nth(1).click(); await p.waitForTimeout(900);
      r.printed = await p.evaluate(() => window.__printed);
      await p.emulateMedia({ media: 'print' });
      const pi = await p.evaluate(() => { const h = document.getElementById('mz-print'); const rr = h && (h.shadowRoot || h); const inn = rr && rr.querySelector('.mzp-root');
        return { host: !!h, ptext: inn ? inn.innerText : '', pW: inn ? Math.round(inn.getBoundingClientRect().width) : 0, pH: inn ? Math.round(inn.getBoundingClientRect().height) : 0, over: inn ? inn.scrollWidth - inn.clientWidth : -1, fit: h && h.getAttribute('data-fit'), page: h && h.getAttribute('data-page'),
          imgs: rr ? rr.querySelectorAll('img').length : 0, svgs: rr ? rr.querySelectorAll('svg').length : 0 }; });
      Object.assign(r, pi);
      await p.screenshot({ path: path.join(OUT, `print_${tag}.png`), fullPage: true });
      if (vn === 'w1440') { const pdf = path.join(S, process.env.PDF_DIR || 'pdf', tag + '.pdf'); await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true }); r.pdf = pdf; }
    } catch (e) { r.fail = String(e.message).slice(0, 300); }
    r.errs = errs; r.cons = cons; results.push(r); await ctx.close();
    console.log(tag, r.fail ? 'FAIL ' + r.fail : 'ok', 'sw=' + r.sw, 'sh=' + r.sh, 'pH=' + r.pH, 'printed=' + r.printed, errs.length ? 'ERR ' + errs[0] : '');
  }
}
fs.writeFileSync(path.join(S, (process.env.RES_PREFIX || '') + 'results' + (ONLY ? '-' + ONLY.replace(/\W/g, '') : '') + (VPF || '') + '.json'), JSON.stringify(results, null, 1));
await browser.close(); process.exit(0);
