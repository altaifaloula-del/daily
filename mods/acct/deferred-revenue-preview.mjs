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
