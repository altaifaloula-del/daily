/** أداة اختبار: تنشئ سجل مراجعين بمفاتيح Ed25519 مؤقتة وسجلات أحكام موقّعة متسلسلة، للتحقق من مسار المراجعة الموثقة. */
import crypto from 'node:crypto';
import { signRecord, recordHash, answerHash, rubricHash, verifyReviewLog, sha256 } from '../../council/evals/review-records.mjs';

export function makeReviewers(specs) {
  const priv = {}; const reviewers = specs.map((s) => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519'); priv[s.id] = privateKey;
    return { reviewer_id: s.id, kind: s.kind || 'human', display_name: s.name || s.id, public_key_pem: publicKey.export({ type: 'spki', format: 'pem' }),
      identity_verification: s.level || 'owner_attested', coi_declaration: { date: '2026-12-05', conflicts: [], statement: 'لا تضارب' }, active: s.active !== false, excluded_roles: s.excluded || [] };
  });
  return { registry: { reviewers }, priv };
}
/** entries: [{ reviewer, id, field, pass }] — يبني سلسلة موقّعة صحيحة. */
export function makeLog(entries, { priv, scenarios, answers, keys }) {
  let prev = 'GENESIS'; const out = [];
  for (const e of entries) {
    const rec = signRecord({ reviewer_id: e.reviewer, scenario_id: e.id, role: scenarios[e.id].role, field: e.field, pass: e.pass, criteria_met: [],
      answer_sha256: answerHash(answers[e.id]?.[e.field]), rubric_sha256: rubricHash(keys[e.id].grade[e.field]), scenario_sha256: scenarios[e.id].sha256,
      timestamp: '2026-12-05T00:00:00Z', prev_sha256: prev }, priv[e.reviewer]);
    prev = recordHash(rec); out.push(rec);
  }
  return out;
}
export const verified = (log, ctx) => verifyReviewLog(log, ctx);
export { sha256 };
