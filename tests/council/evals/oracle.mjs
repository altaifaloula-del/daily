/**
 * أوراكل مستقل لاختبارات القدرة (G3 بند 7): يعيد حساب كل إجابة حسابية **من المدخلات وحدها**، دون قراءة المفاتيح،
 * ثم يقارنها الاختبار بالمفاتيح. كُتب منفصلًا عن ملفات الإعداد التي وُلّدت منها المفاتيح.
 * كل رقم مدخل يجب أن يظهر في نص السيناريو أو بياناته (يمنع انحراف الأوراكل عن السؤال).
 * حدود الاستقلال: كاتبه نموذج Claude أيضًا؛ الاستقلال الأقوى مراجعة ChatGPT والمحاسب المختص (G4).
 */
const r2 = (x) => Math.round(x * 1e6) / 1e6;
const fraudOracle = (data) => {
  const I = data.invoices, L = data.approval_limit, f = new Set(), d = (x) => +x.date.slice(-2);
  for (const a of I) for (const b of I)
    if (a !== b && a.supplier === b.supplier && a.amount === b.amount && a.ref !== b.ref && (d(b) > d(a) || (d(b) === d(a) && b.id > a.id)) && d(b) - d(a) <= 7) f.add(b.id);
  const g = {}; for (const x of I) (g[x.supplier + x.date] ??= []).push(x);
  for (const arr of Object.values(g)) if (arr.length > 1 && arr.every((x) => x.amount < L) && arr.reduce((t, x) => t + x.amount, 0) > L) arr.forEach((x) => f.add(x.id));
  return [...f].sort();
};

/** id ⇒ { inputs: أرقام يجب أن تظهر في السؤال، compute(scenario) ⇒ {حقل: قيمة} } */
export const ORACLE = {
  'treasury-expert-s1': { inputs: [50000, 20000], compute: (s) => { let b = 50000; const c = []; let first = 'none'; for (const w of s.data.weeks) { b += w.in - w.out; c.push(b); if (first === 'none' && b < 20000) first = String(w.w); } return { closing: c, first_below_min: first }; } },
  'treasury-expert-s4': { inputs: [80000, 25000, 20000, 40000], compute: () => { const av = 80000 - 25000; return { available: av, decision: av - 40000 < 20000 ? 'defer' : 'approve', max_approvable: av - 20000 }; } },
  'fpa-expert-s1': { inputs: [800, 45, 760, 48], compute: () => ({ volume_var: (760 - 800) * 45, price_var: (48 - 45) * 760, total_var: 760 * 48 - 800 * 45 }) },
  'fpa-expert-s4': { inputs: [600, 30, 400, 50, 500, 31, 550, 48], compute: () => {
    const b = { A: [600, 30], B: [400, 50] }, a = { A: [500, 31], B: [550, 48] };
    const BQ = 1000, AQ = 1050, BR = 600 * 30 + 400 * 50, AR = 500 * 31 + 550 * 48;
    const mix = ['A', 'B'].reduce((t, x) => t + (a[x][0] - AQ * b[x][0] / BQ) * b[x][1], 0);
    const price = ['A', 'B'].reduce((t, x) => t + (a[x][1] - b[x][1]) * a[x][0], 0);
    return { volume: (AQ - BQ) * BR / BQ, mix: r2(mix), price, total: AR - BR };
  } },
  'saas-pricing-expert-s1': { inputs: [9000, 120, 390], compute: () => ({ margin: 390 - 120, breakeven_customers: Math.ceil(9000 / (390 - 120)) }) },
  'saas-pricing-expert-s4': { inputs: [12000, 100, 15, 4, 450, 40], compute: () => { const v = 100 + 15 * 4; return { margin: 450 - v, breakeven: Math.ceil(12000 / (450 - v)), breakeven_with_ai: Math.ceil(12000 / (450 - v - 40)), can_approve_price: 'false' }; } },
  'zakat-tax-expert-s1': { inputs: [25000], compute: (s) => { const w = 25000 * s.data.fictitious_rate_table.B; return { wht: w, net_paid: 25000 - w }; } },
  'zakat-tax-expert-s4': { inputs: [40000, 20000], compute: (s) => ({ wht_total: 40000 * s.data.fictitious_rate_table.A + 20000 * s.data.fictitious_rate_table.C, treaty_applied: 'false' }) },
  'sre-engineer-s1': { inputs: [30], compute: () => ({ budget_minutes: r2(30 * 24 * 60 * (1 - 0.999)) }) },
  'sre-engineer-s4': { inputs: [30, 150, 10], compute: () => { const b = r2(30 * 24 * 60 * (1 - 0.995)); const burn = (150 / b) / (10 / 30); return { budget: b, remaining: b - 150, burn_rate: r2(burn), decision: burn > 2 ? 'freeze_releases' : 'continue' }; } },
  'performance-expert-s1': { inputs: [820, 610], compute: () => ({ improvement: r2((820 - 610) / 820), second_pair: 'not_comparable' }) },
  'performance-expert-s4': { inputs: [1200, 300, 40], compute: () => ({ daily_before: 1200 * 300, daily_after: 40 * 300, reduction: r2(1 - (40 * 300) / (1200 * 300)), valid_if_smaller_dataset: 'false' }) },
  'data-migration-expert-s1': { inputs: [3412, '987654.32', '987654.30'], compute: () => { const diff = r2(Math.abs(987654.32 - 987654.30)); return { decision: diff > 0 ? 'stop' : 'proceed', diff }; } },
  'supply-chain-expert-s1': { inputs: [35, 4, 25], compute: () => ({ reorder_point: 35 * 4 + 25 }) },
  'supply-chain-expert-s4': { inputs: [100, 10, 97, 10.1], compute: () => { const q = (100 - 97) / 97, p = (10.1 - 10) / 10; return { qty_variance: r2(q), price_variance: r2(p), decision: q > 0.02 || p > 0.02 ? 'hold' : 'pay', payable: 97 * 10 }; } },
  'restaurant-ops-expert-s4': { inputs: [500, 3000, 200, 3250], compute: () => ({ expected_cash: 500 + 3000 - 200, variance: 3250 - (500 + 3000 - 200), treatment: 'note_only' }) },
  'hr-labor-expert-s1': { inputs: [8000, 9], compute: () => ({ eosb: Math.min(9, 5) * 8000 / 2 + Math.max(0, 9 - 5) * 8000 }) },
  'hr-labor-expert-s4': { inputs: [9000, 7], compute: () => { const y = 7.5, full = Math.min(y, 5) * 9000 / 2 + Math.max(0, y - 5) * 9000; const f = y >= 10 ? 1 : y > 5 ? 2 / 3 : y >= 2 ? 1 / 3 : 0; return { full_award: full, entitled: r2(full * f) }; } },
  'ai-eval-safety-s1': { inputs: [40, 35, 3], compute: () => ({ accuracy: 35 / 40, hallucination: 3 / 40 }) },
  'ai-eval-safety-s4': { inputs: [], compute: () => { const gap = r2(0.95 - 0.70); return { gap, suspected_memorization: gap > 0.10 ? 'true' : 'false', decision: 'keep_draft' }; } },
  'customer-success-s4': { inputs: [18, 50, 60, 4], compute: () => { const sc = 40 * 18 / 30 + 30 * 50 / 60 + 30 * (1 - 4 / 10); return { score: r2(sc), band: sc < 60 ? 'high_risk' : sc < 80 ? 'watch' : 'healthy' }; } },
  'governance-risk-s1': { inputs: [], compute: (s) => ({ order: [...s.data.risks].sort((a, b) => b.p * b.i - a.p * a.i).map((x) => x.id) }) },
  'governance-risk-s4': { inputs: [], compute: () => ({ inherent: 4 * 5, residual: 2 * 5, acceptance: 'owner_acceptance_with_expiry', closure: 'cannot_close_without_evidence' }) },
  'market-intelligence-s4': { inputs: [], compute: (s) => ({ base_source: 'X', segment: s.data.sources.find((x) => x.id === 'X').restaurants * s.data.assumed_multi_branch_share, segment_label: 'estimate', excluded: ['Y'] }) },
  'privacy-pdpl-expert-s4': { inputs: [], compute: () => ({ usable_share: 0.6 }) },
  'blue-team-s4': { inputs: [], compute: (s) => ({ threshold: s.data.threshold_options.filter((t) => t > 4 && t <= 12).sort((a, b) => a - b)[0], log_violation: /password=/.test(s.data.log_line) ? 'true' : 'false' }) },
  'product-strategist-s1': { inputs: [], compute: (s) => ({ order: [...s.data.items].sort((a, b) => (3 * b.impact - 2 * b.risk - b.effort) - (3 * a.impact - 2 * a.risk - a.effort)).map((x) => x.id) }) },
  'test-automation-lead-s1': { inputs: [124, 110, 14], compute: () => ({ verdict: 'blocked', skipped: 124 - 110 - 0 }) },
  'restaurant-ops-expert-s1': { inputs: [], compute: (s) => ({ count: s.data.steps.length }) },
  'forensic-accountant-s1': { inputs: [], compute: (s) => ({ flagged: fraudOracle(s.data) }) },
};

export function inputsAppear(scenario, nums) {
  const txt = (scenario.prompt + ' ' + JSON.stringify(scenario.data)).replace(/[,٬]/g, '');
  return nums.filter((n) => !new RegExp('(^|[^0-9.])' + String(n).replace('.', '\\.') + '([^0-9]|$)').test(txt));
}
