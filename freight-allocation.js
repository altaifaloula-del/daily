// Use the decimal representation of each factor, including scientific notation.
// Integer arithmetic keeps the remainder ranking independent of floating-point ties.
function decimal(value) {
  const [mantissa, exp = '0'] = String(value).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  return { units: BigInt(whole + fraction), scale: fraction.length - Number(exp) };
}

export function freightShares(cents, rows, method, weights) {
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  const parts = [];
  for (const row of rows) {
    const factors = method === 'weight' ? [weights?.[row.key]] :
      method === 'qty' ? [row.qty] : [row.qty, row.unitCost];
    let units = 1n, scale = 0;
    for (const raw of factors) {
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) return null;
      const factor = decimal(value);
      units *= factor.units;
      scale += factor.scale;
    }
    parts.push({ units, scale, key: String(row.key), index: parts.length });
  }
  const scale = parts.reduce((max, p) => Math.max(max, p.scale), 0);
  const bases = parts.map(p => p.units * 10n ** BigInt(scale - p.scale));
  const total = bases.reduce((sum, n) => sum + n, 0n);
  if (!total) return null;
  const shares = parts.map(p => {
    const product = BigInt(cents) * bases[p.index];
    p.remainder = product % total;
    return Number(product / total);
  });
  const remaining = cents - shares.reduce((sum, n) => sum + n, 0);
  parts.sort((a, b) => a.remainder === b.remainder ?
    (a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index) :
    a.remainder > b.remainder ? -1 : 1);
  for (let i = 0; i < remaining; i++) shares[parts[i].index]++;
  return shares;
}

export function freightMatches(rows, amount) {
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && cents > 0 && Array.isArray(rows) &&
    rows.every(r => r?.itemId && Number.isFinite(r.amt) && r.amt >= 0 &&
      Math.round(r.amt * 100) / 100 === r.amt) &&
    rows.reduce((sum, r) => sum + Math.round(r.amt * 100), 0) === cents;
}
