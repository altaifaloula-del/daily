const cents = n => Math.round(Number(n) * 100);
export const lineVariance = (rows, tolerance) => rows.some(r =>
  Math.abs(Number(r.price) - Number(r.poPrice)) * 100 > Math.abs(Number(r.poPrice)) * tolerance + 1e-9);

// Verify the resulting snapshot so that the automatic QC path is checked too.
export function unmatchedPurchase(before, after) {
  if (before.invoices === after.invoices) return false;
  const old = new Set((before.invoices || []).map(i => i.id));
  return (after.invoices || []).some(inv => {
    if (!inv.grnRefs?.length || old.has(inv.id)) return false;
    const ids = new Set(inv.poIds?.length ? inv.poIds : [inv.poId]);
    const refs = new Set(inv.grnRefs);
    const expected = new Map();
    const seen = new Set();
    for (const p of after.purchaseOrders || []) {
      if (!ids.has(p.id)) continue;
      if (p.supplierId !== inv.supplierId) return true;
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
      for (const [li, qty] of totals) if (qty > Number(p.lines?.[li]?.qty) + 1e-8) return true;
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
      expected.delete(key);
    }
    return expected.size !== 0;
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
