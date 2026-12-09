const dayMs = 86400000;

function dateMs(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : NaN;
}

export function durationEnd(from, quantity, unit) {
  const first = dateMs(from);
  const count = Number(quantity);
  if (!Number.isFinite(first) || !/^\d+$/.test(String(quantity)) || !Number.isSafeInteger(count) || count < 1) return '';
  let last;
  if (unit === 'days') {
    last = new Date(first + (count - 1) * dayMs);
  } else if (unit === 'months' || unit === 'years') {
    const start = new Date(first);
    const day = start.getUTCDate();
    const target = new Date(first);
    target.setUTCDate(1);
    target.setUTCMonth(target.getUTCMonth() + count * (unit === 'years' ? 12 : 1) + 1, 0);
    // If the anniversary day is absent, the target month's last day is inclusive.
    if (day <= target.getUTCDate()) target.setUTCDate(day - 1);
    last = target;
  }
  if (!last || !Number.isFinite(last.getTime()) || last.getUTCFullYear() > 9999) return '';
  return last.toISOString().slice(0, 10);
}

function cents(value) {
  const number = Number(value || 0);
  const rounded = Math.round(number * 100);
  return Number.isSafeInteger(rounded) && rounded >= 0 && Math.abs(number - rounded / 100) < 0.0000001 ? rounded : NaN;
}

export function distributeMonths(from, to, amount) {
  const first = dateMs(from), last = dateMs(to);
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return { error: 'dates' };
  const total = cents(amount);
  if (!(total > 0)) return { error: 'amount' };
  const days = (last - first) / dayMs + 1;
  const periods = [];
  let previous = 0;
  for (let current = first; current <= last;) {
    if (periods.length === 120) return { error: 'range' };
    const next = new Date(current);
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const end = Math.min(last, next.getTime() - dayMs);
    const elapsed = (end - first) / dayMs + 1;
    const rounded = Number((BigInt(total) * BigInt(elapsed) * 2n + BigInt(days)) / (2n * BigInt(days)));
    periods.push({ date: new Date(end).toISOString().slice(0, 10), days: (end - current) / dayMs + 1,
      cents: rounded - previous });
    previous = rounded;
    current = end + dayMs;
  }
  return { periods };
}

// Give both sides the same period total while conserving every original line.
export function distributeJournal(from, to, lines) {
  const sides = ['debit', 'credit'];
  const remaining = Object.fromEntries(sides.map(side => [side, lines.map(line => cents(line[side]))]));
  const total = remaining.debit.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(total) || total !== remaining.credit.reduce((a, b) => a + b, 0) ||
    lines.some((line, i) => (remaining.debit[i] || remaining.credit[i]) && (!line.code || remaining.debit[i] && remaining.credit[i]))) {
    return { error: 'amount' };
  }
  const plan = distributeMonths(from, to, total / 100);
  if (plan.error) return plan;
  let left = total;
  const periods = [];
  for (const period of plan.periods) {
    if (!period.cents) continue;
    const amounts = {};
    for (const side of sides) {
      let prefix = 0, previous = 0;
      amounts[side] = remaining[side].map(value => {
        prefix += value;
        const cumulative = Number(BigInt(prefix) * BigInt(period.cents) / BigInt(left));
        const share = cumulative - previous;
        previous = cumulative;
        return share;
      });
      remaining[side] = remaining[side].map((value, i) => value - amounts[side][i]);
    }
    periods.push({ ...period, lines: lines.map((line, i) => ({ ...line, debit: amounts.debit[i] / 100,
      credit: amounts.credit[i] / 100 })).filter(line => line.debit || line.credit) });
    left -= period.cents;
  }
  return { periods };
}
