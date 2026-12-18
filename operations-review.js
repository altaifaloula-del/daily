const cents = n => Math.round(Number(n) * 100);
export const lineVariance = (rows, tolerance) => rows.some(r =>
  Math.abs(Number(r.price) - Number(r.poPrice)) * 100 > Math.abs(Number(r.poPrice)) * tolerance + 1e-9);

// Verify the resulting snapshot so that the automatic QC path is checked too.
export function unmatchedPurchase(before, after) {
  if (before.invoices === after.invoices) return false;
  const old = new Set((before.invoices || []).map(i => i.id));
  return (after.invoices || []).some(inv => {
    if (!inv.grnRefs?.length || old.has(inv.id)) return false;
    const paid = cents(inv.paidAmount ?? 0);
    const payments = inv.payments ?? [];
    if (!Array.isArray(payments) || !Number.isSafeInteger(cents(inv.amount)) || !(paid >= 0 && paid <= cents(inv.amount)) ||
        payments.some(x => !(cents(x?.amount) > 0)) ||
        payments.reduce((s,x) => s + cents(x.amount), 0) !== paid) return true;
    const ids = new Set(inv.poIds?.length ? inv.poIds : [inv.poId]);
    const refs = new Set(inv.grnRefs);
    if (refs.size !== inv.grnRefs.length) return true;
    let net = 0, source = 0;
    const expected = new Map();
    const seen = new Set();
    for (const p of after.purchaseOrders || []) {
      if (!ids.has(p.id)) continue;
      if (['pending','rejected','cancelled','canceled'].includes(p.status) || p.supplierId !== inv.supplierId) return true;
      const totals = new Map();
      let linked = false;
      for (const g of p.grns || []) {
        const selected = refs.has(g.id);
        if (selected) {
          if (seen.has(g.id) || g.status !== 'done' || g.invoiceId !== inv.id ||
              (g.branchId || p.branchId || '') !== (inv.branchId || '')) return true;
          seen.add(g.id);
          linked = true;
        }
        if (g.status !== 'done') continue;
        for (const [k, l] of (g.lines || []).entries()) {
          const acc = Number(g.qc?.lines?.[k]?.acc);
          if (acc > 0) totals.set(l.li, (totals.get(l.li) || 0) + acc);
          if (!selected) continue;
          const order = p.lines?.[l.li];
          if (!order || !(acc >= 0 && acc <= l.qty) || (order.itemId || '') !== (l.itemId || '') ||
              Number(order.factor || 1) !== Number(l.factor || 1) ||
              Number(order.price || 0) !== Number(l.price || 0)) return true;
          if (acc > 0) expected.set(g.id + ':' + k, { l, acc });
        }
      }
      if (!linked) return true;
      for (const [li, qty] of totals) if (!(qty <= Number(p.lines?.[li]?.qty) + 1e-8)) return true;
      ids.delete(p.id);
    }
    if (ids.size || seen.size !== refs.size || !expected.size) return true;
    for (const row of inv.lines || []) {
      // Pending invoices from older versions retain receipt order.
      const key = row.grnLine == null ? [...expected.keys()].find(k => k.startsWith(row.grnRef + ':')) : row.grnRef + ':' + row.grnLine;
      const match = expected.get(key);
      if (!match) return true;
      const { l, acc } = match;
      if ((l.itemId || '') !== (row.itemId || '') || Number(row.poPrice) !== Number(l.price || 0) ||
          Math.round(acc * Number(l.factor || 1) * 1000) / 1000 !== Number(row.qty) ||
          !(Number(row.price) >= 0) || cents(acc * row.price) !== cents(row.net)) return true;
      const unit = Math.round(row.price / Number(l.factor || 1) * 10000) / 10000;
      if (!Number.isFinite(unit) || Number(row.unitCost) !== unit ||
          cents(row.poNet) !== cents(acc * row.poPrice)) return true;
      net += acc * row.price;
      source += acc * row.poPrice;
      expected.delete(key);
    }
    // Invoice totals round once, independently of the displayed rounded lines.
    return expected.size !== 0 || cents(inv.poNet) !== cents(source) ||
      !(Number(inv.vatAmt ?? 0) >= 0) ||
       cents(inv.amount) !== cents(net) + cents(inv.vatAmt ?? 0);
  });
}

export function freightReview(invoices, entries) {
  const ledger = new Map();
  for (const e of entries) {
    if (!String(e.id).startsWith('lnd:')) continue;
    const key = e.id.slice(4);
    const rec = ledger.get(key) || { count: 0, debit: 0, credit: 0 };
    rec.count++;
    for (const l of e.lines || []) {
      rec.debit += cents(l.debit || 0);
      rec.credit += cents(l.credit || 0);
    }
    ledger.set(key, rec);
  }
  return invoices.filter(i => i.landed).map(i => {
    const rows = Array.isArray(i.landed.rows) ? i.landed.rows : [];
    const amount = cents(i.landed.amt);
    const allocated = rows.reduce((s,r) => s + cents(r?.amt), 0);
    const entry = ledger.get(i.id);
    const invalid = !rows.length || !(amount > 0) || rows.some(r => !r?.itemId || !(Number(r.amt) >= 0));
    return { id: i.id, date: i.date, invoiceNo: i.invoiceNo, amount, allocated, invalid, entry,
      review: invalid || amount !== allocated || entry?.count !== 1 || entry.debit !== amount || entry.credit !== amount };
  });
}

// Same-origin browser tabs only. Remote concurrency still uses the cloud CAS.
export function withOpsLock(run, locks = globalThis.navigator?.locks) {
  return locks?.request ? locks.request('daily:operations', run) : run();
}

const localDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const riyadhDay = (date = new Date()) => localDate.format(date);

// The legacy ledger infers FEFO from remaining balances. Skipping a stale lot
// without recording disposal would make that lot disappear from the next count.
export function expiredConsumption(before, after, readLots, day, main = 'wh-main') {
  let stale;
  const consumes = m => ['sale', 'out', 'prod_out'].includes(m.kind) && m.qty < 0;
  for (const key of ['stockMoves','whMoves']) {
    if (before[key] === after[key]) continue;
    const prior = new Map((before[key] || []).filter(consumes).map(m => [m.id, m]));
    for (const m of after[key] || []) {
      if (!consumes(m)) continue;
      const old = prior.get(m.id);
      if (old && old.whId === m.whId && old.itemId === m.itemId && old.date === m.date &&
          old.kind === m.kind && Number(old.qty) <= Number(m.qty)) continue;
      stale ??= readLots().filter(l => l.left > 0.0005);
      if (stale.some(l => l.whId === (m.whId || main) && l.itemId === m.itemId &&
        (l.expiry < day || l.expiry < String(m.date || '').slice(0,10)))) return true;
    }
  }
  return false;
}

// The stock moves and the QC decision must use the same live receipt.
export function currentInspection(d, po, receipt) {
  const p = (d.purchaseOrders || []).find(x => x.id === po.id);
  const g = p?.grns?.find(r => r.id === receipt.id);
  if (!g || g.status !== 'qc' || g.invoiceId || p.supplierId !== po.supplierId ||
      ['pending','rejected','cancelled','canceled'].includes(p.status)) return false;
  const fields = r => [r.whId,r.branchId,r.supInvNo,r.supInvAmt,r.taxable,
    r.lines.map(l => [l.li,l.itemId,l.qty,l.price,l.factor,l.batch,l.expiry])];
  if (JSON.stringify(fields(g)) !== JSON.stringify(fields(receipt))) return false;
  return ![...(d.stockMoves || []), ...(d.whMoves || [])].some(m => m.grnRef === g.id && m.kind === 'purchase');
}

// A receipt may include an unallocated advance. Never allocate beyond the
// amount collected or beyond the open documents of the selected customer.
export function receiptMatches(openDocs, voucher) {
  const available = new Map(openDocs.map(doc => [doc.id, cents(doc.rem)]));
  let left = cents(voucher.amount);
  if (!Number.isSafeInteger(left) || left <= 0) return false;
  for (const row of voucher.alloc || []) {
    const amount = cents(row?.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || Math.abs(amount / 100 - Number(row.amount)) > 1e-8 ||
        amount > left || !(amount <= available.get(row.id))) return false;
    available.delete(row.id);
    left -= amount;
  }
  return true;
}
