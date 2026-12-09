import { distributeMonths } from './period-distribution.mjs';

// Illustrative reclassification of an invoice already posted to revenue.
// No account mapping or posting is performed by this projection.
export function deferredRevenuePreview(invoice, related, isLocked) {
  if (invoice.kind !== 'invoice' || !invoice.serviceAllocation || invoice.inClosing) return { reason: 'invoice' };
  if (related.length || invoice.convFrom || invoice.convTo) return { reason: 'adjusted' };
  const { from, to } = invoice.serviceAllocation;
  const plan = distributeMonths(from, to, invoice.net);
  if (!plan.periods || !distributeMonths(invoice.date, invoice.date, invoice.net).periods) return { reason: 'invalid' };
  if (invoice.date > from) return { reason: 'pastStart' };

  const periods = plan.periods.filter(period => period.cents > 0);
  if (periods.length < 2) return { reason: 'onePeriod' };
  const total = periods.reduce((sum, period) => sum + period.cents, 0);
  let remaining = total;
  return { total, entries: [
    { date: invoice.date, kind: 'defer', amount: total, remaining, locked: isLocked(invoice.date) },
    ...periods.map(({ date, cents }) => {
      remaining -= cents;
      return { date, kind: 'recognize', amount: cents, remaining, locked: isLocked(date) };
    })
  ] };
}

// Bind the proposal to the source invoice's single net revenue line.
export function deferredRevenueAccounts(ledger, invoiceId, total) {
  const byCode = new Map(ledger.accounts.map(account => [String(account.code), account]));
  const entry = ledger.entries.find(item => item.id === 'si:' + invoiceId);
  const revenueLines = (entry?.lines || []).filter(line => byCode.get(String(line.code))?.kind === 'rev');
  const line = revenueLines.length === 1 ? revenueLines[0] : null;
  const revenue = line && !line.debit && Math.round(Number(line.credit) * 100) === total ? byCode.get(String(line.code)) : null;
  const liabilities = ledger.accounts.filter(account => account.kind === 'liab' && account.custom && !account.cash);
  return { revenue, liabilities };
}

export function deferredJournalKey(invoiceId, index) {
  return 'defrev_' + invoiceId + '_' + index;
}

function journalAmounts(record, liability) {
  return (record.lines || []).reduce((amounts, line) => {
    const debit = Math.round(Number(line.debit || 0) * 100);
    const credit = Math.round(Number(line.credit || 0) * 100);
    amounts.debit += debit;
    amounts.credit += credit;
    if (String(line.code) === liability) amounts.liability += credit - debit;
    return amounts;
  }, { debit: 0, credit: 0, liability: 0 });
}

function differsFromPlan(entry, record, liability) {
  const amounts = journalAmounts(record, liability);
  return entry.date !== record.date || entry.amount !== amounts.debit || entry.amount !== amounts.credit ||
    amounts.liability !== (entry.kind === 'defer' ? entry.amount : -entry.amount);
}

export function deferredJournalApprovalError(record, ops, today) {
  const meta = record.deferredRevenue;
  if (!meta) return '';
  const invoices = ops.salesInvoices || [];
  const source = invoices.find(invoice => invoice.id === meta.invoiceId);
  if (!source || source.status === 'void' || source.convTo ||
    invoices.some(invoice => invoice.id !== source.id && (invoice.refId === source.id || invoice.convFrom === source.id)))
    return 'تغيّر مستند الإيراد المؤجل. راجع الفاتورة والإشعارات المرتبطة.';
  const draft = deferredRevenuePreview(source, [], () => false);
  const planned = draft.entries?.[meta.index];
  if (draft.total !== meta.total || !planned || differsFromPlan(planned, record, meta.liability))
    return 'تغيّر جدول الإيراد المؤجل. راجع القيد قبل الترحيل.';
  if (record.date > today) return 'قيد الإيراد المؤجل لم يستحق بعد.';
  if (meta.index > 0) {
    const previous = (ops.journalManual || []).find(item => item.id === deferredJournalKey(meta.invoiceId, meta.index - 1));
    if (previous?.status !== 'posted' || (ops.journalManual || []).some(item => item.reverses === previous.id && item.status !== 'rejected'))
      return 'رحّل قيد الفترة السابقة أولًا.';
  }
  return '';
}

export function nextDeferredJournal({ invoice, draft, accounts, code, ops, today, me, createdAt }) {
  if (!draft?.entries || !accounts?.revenue || !me?.id) return { error: 'تعذّر مطابقة الفاتورة وحساباتها.' };
  const journal = ops.journalManual || [];
  const first = journal.find(item => item.id === deferredJournalKey(invoice.id, 0));
  const selected = String(first?.deferredRevenue?.liability || code || '');
  const liability = accounts.liabilities.find(account => String(account.code) === selected);
  if (!liability || (first && first.deferredRevenue?.liability !== selected))
    return { error: 'اختر حساب التزام مخصّصًا صالحًا.' };
  if (deferredJournalProgress(invoice.id, draft, journal, today).rows.some(row => row.status === 'mismatch'))
    return { error: 'يوجد قيد مختلف عن الجدول. راجع الفروقات أولًا.' };
  const index = draft.entries.findIndex((_, i) => !journal.some(item =>
    item.id === deferredJournalKey(invoice.id, i) && item.status === 'posted'));
  if (index < 0) return { error: 'رُحّلت جميع قيود الفاتورة.' };
  const id = deferredJournalKey(invoice.id, index);
  if (journal.some(item => item.id === id)) return { error: 'يوجد قيد لهذه الفترة. راجع حالته في القيود اليومية.' };
  const entry = draft.entries[index];
  if (entry.locked) return { error: 'فترة القيد المستحق مقفلة.' };
  const amount = entry.amount / 100;
  const revenue = String(accounts.revenue.code);
  const record = {
    id, date: entry.date, title: (index === 0 ? 'تأجيل إيراد · ' : 'اعتراف بإيراد مؤجل · ') + invoice.no,
    status: 'pending', opening: false, byId: me.id, by: me.name || '', createdAt,
    ...(invoice.branchId ? { branchId: invoice.branchId } : {}), ...(invoice.projectId ? { projectId: invoice.projectId } : {}),
    deferredRevenue: { invoiceId: invoice.id, index, liability: selected, total: draft.total },
    lines: [
      { code: index === 0 ? revenue : selected, debit: amount, credit: 0 },
      { code: index === 0 ? selected : revenue, debit: 0, credit: amount }
    ],
  };
  const error = deferredJournalApprovalError(record, ops, today);
  return error ? { error } : { record };
}

export function deferredJournalProgress(invoiceId, draft, journal, today) {
  const records = new Map(journal.filter(item => item.deferredRevenue?.invoiceId === invoiceId)
    .map(item => [item.deferredRevenue.index, item]));
  const reversals = new Map();
  for (const item of journal) {
    if (item.status !== 'posted' || !item.reverses) continue;
    if (!reversals.has(item.reverses)) reversals.set(item.reverses, []);
    reversals.get(item.reverses).push(item);
  }
  const liability = records.get(0)?.deferredRevenue.liability || '';
  const entries = draft.entries || [...records].sort(([a], [b]) => a - b).map(([index, record]) => ({
    index, date: record.date, kind: index ? 'recognize' : 'defer', amount: Math.round(Number(record.lines?.[0]?.debit || 0) * 100)
  }));
  let priorPosted = true;
  const rows = entries.map((entry, i) => {
    const index = entry.index ?? i;
    const record = records.get(index);
    let status;
    const linkedReversals = record ? reversals.get(record.id) || [] : [];
    const posted = record?.status === 'posted';
    const amounts = record ? journalAmounts(record, liability || record.deferredRevenue.liability) : null;
    if (record) status = linkedReversals.length ? 'reversed' :
      draft.entries && ['posted','pending'].includes(record.status) && differsFromPlan(entry, record, liability || record.deferredRevenue.liability) ?
        'mismatch' : record.status;
    else if (!priorPosted) status = 'waiting';
    else if (entry.locked) status = 'locked';
    else status = entry.date > today ? 'future' : 'due';
    priorPosted = priorPosted && status === 'posted';
    const movement = posted ? amounts.liability + linkedReversals.reduce((sum, reversal) =>
      sum + journalAmounts(reversal, liability || record.deferredRevenue.liability).liability, 0) : 0;
    return { ...entry, status, posted, id: record?.id, movement, actualDate: record?.date, actualAmount: amounts?.debit };
  });
  return {
    rows, next: draft.reason ? null : rows.find(row => row.status === 'mismatch') || rows.find(row => row.status !== 'posted') || null,
    liability,
    deferred: rows.reduce((total, row) => total + (row.kind === 'defer' ? row.movement : 0), 0),
    recognized: rows.reduce((total, row) => total - (row.kind === 'recognize' ? row.movement : 0), 0),
  };
}

export function deferredRevenueRegister(invoices, journal, today, isLocked) {
  const relatedById = new Map();
  const journalByInvoice = new Map();
  const reversals = new Map();
  const add = (map, key, value) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  };
  for (const invoice of invoices) {
    for (const id of new Set([invoice.refId, invoice.convFrom, invoice.convTo])) {
      if (id && id !== invoice.id) add(relatedById, id, invoice);
    }
  }
  for (const entry of journal) {
    if (entry.deferredRevenue?.invoiceId) add(journalByInvoice, entry.deferredRevenue.invoiceId, entry);
    if (entry.reverses && entry.status === 'posted') add(reversals, entry.reverses, entry);
  }
  return invoices.filter(invoice => invoice.kind === 'invoice' && (invoice.serviceAllocation || journalByInvoice.has(invoice.id)))
    .map(invoice => {
      const entries = journalByInvoice.get(invoice.id) || [];
      const draft = deferredRevenuePreview(invoice, relatedById.get(invoice.id) || [], isLocked);
      const progress = deferredJournalProgress(invoice.id, draft, [
        ...entries, ...entries.flatMap(entry => reversals.get(entry.id) || [])
      ], today);
      const next = progress.next;
      const status = draft.reason || (next && ['rejected', 'reversed', 'waiting', 'mismatch'].includes(next.status)) ?
        'review' : next?.status || 'complete';
      return { invoice, status, date: next?.date || '', net: progress.deferred - progress.recognized };
    }).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || String(a.invoice.no).localeCompare(String(b.invoice.no)));
}
