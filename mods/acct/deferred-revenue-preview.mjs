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
