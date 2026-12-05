/**
 * سجلات المراجعة الموقّعة وسجل المراجعين (معالجة AUD-04، توجيه 2026-12-05).
 *
 * ما يثبته هذا التصميم: أن كل حكم صدر عن حامل مفتاح خاص مسجّل، وأنه يخص إجابة بعينها (بصمة الإجابة)،
 * ومعايير بعينها (بصمة المعايير)، وسؤالًا بنسخة بعينها (بصمة ملف السؤال)، وأن السجل لم يُعدَّل أو يُحذف منه (سلسلة بصمات).
 * ما لا يثبته: **هوية الإنسان**. التوقيع يثبت حيازة المفتاح فقط. مستوى التحقق من الهوية يُسجَّل صراحة في السجل
 * (`identity_verification`) ويُعرض كما هو؛ «none» لا يُعامل أبدًا كتحقق بشري.
 *
 * سجل المراجعين (reviewer registry) — JSON خارج بيئة الوكلاء:
 *   { "reviewers": [ { "reviewer_id": "R-001", "kind": "human" | "ai", "display_name": "...",
 *       "public_key_pem": "-----BEGIN PUBLIC KEY-----...", "identity_verification": "none" | "owner_attested" | "document_verified",
 *       "coi_declaration": { "date": "YYYY-MM-DD", "conflicts": [], "statement": "..." }, "active": true,
 *       "excluded_roles": ["<أدوار لا يراجعها بسبب تضارب>"] } ] }
 * سجل الأحكام: ملف JSONL؛ كل سطر سجل موقّع:
 *   { reviewer_id, scenario_id, role, field, pass, criteria_met[], answer_sha256, rubric_sha256, scenario_sha256,
 *     timestamp, prev_sha256, signature }   — التوقيع Ed25519 على JSON المعياري للسجل دون حقل signature.
 */
import crypto from 'node:crypto';

export const canonical = (v) => Array.isArray(v) ? '[' + v.map(canonical).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}' : JSON.stringify(v);
export const sha256 = (s) => crypto.createHash('sha256').update(typeof s === 'string' ? s : canonical(s)).digest('hex');
export const answerHash = (answerValue) => sha256(canonical(answerValue === undefined ? null : answerValue));
export const rubricHash = (spec) => sha256(canonical(spec.criteria || []));
const FORBIDDEN_IDS = /claude|anthropic/i;
export const LEVELS = ['none', 'owner_attested', 'document_verified'];

export function signRecord(rec, privateKey) {
  const body = { ...rec }; delete body.signature;
  return { ...rec, signature: crypto.sign(null, Buffer.from(canonical(body)), privateKey).toString('base64') };
}
export function recordHash(rec) { return sha256(canonical(rec)); }

/**
 * يتحقق من سجل الأحكام كاملًا. ctx: { registry, scenarios: id→{role, sha256}, answers: id→answerObject, keys: id→key, council: [roles] }
 * يعيد { verified: id→field→[ {reviewer_id, kind, level, pass} ], errors: [...] } — أي خطأ يُسقط السجل المعني فقط ويُبلغ عنه.
 */
export function verifyReviewLog(lines, ctx) {
  const reg = new Map((ctx.registry?.reviewers || []).map((r) => [r.reviewer_id, r]));
  const errors = []; const verified = {}; let prev = 'GENESIS'; const seen = new Set();
  lines.forEach((rec, i) => {
    const at = `السطر ${i + 1}`;
    if (!rec || typeof rec !== 'object') { errors.push(at + ': ليس سجلًا'); prev = null; return; }
    // سلسلة البصمات: كل سجل يشير إلى بصمة السابق؛ أي حذف أو إدراج أو تعديل يكسرها
    if (rec.prev_sha256 !== prev) errors.push(at + ': سلسلة السجل مكسورة (حذف أو تعديل أو إعادة ترتيب)');
    prev = recordHash(rec);
    const r = reg.get(rec.reviewer_id);
    if (!r) return errors.push(at + ': مراجع غير مسجل');
    if (!r.active) return errors.push(at + ': مراجع غير نشط');
    if (FORBIDDEN_IDS.test(r.reviewer_id + ' ' + (r.display_name || '')) || (ctx.council || []).includes(r.reviewer_id) || (ctx.council || []).includes(r.display_name)) return errors.push(at + ': مراجع غير مستقل (Claude أو عضو في المجلس)');
    if (!r.coi_declaration || !Array.isArray(r.coi_declaration.conflicts)) return errors.push(at + ': بلا إقرار تضارب مصالح');
    if (!LEVELS.includes(r.identity_verification)) return errors.push(at + ': مستوى تحقق هوية غير معروف');
    const body = { ...rec }; delete body.signature;
    let ok = false; try { ok = crypto.verify(null, Buffer.from(canonical(body)), crypto.createPublicKey(r.public_key_pem), Buffer.from(String(rec.signature || ''), 'base64')); } catch { ok = false; }
    if (!ok) return errors.push(at + ': توقيع غير صالح');
    const sc = ctx.scenarios?.[rec.scenario_id]; const key = ctx.keys?.[rec.scenario_id];
    if (!sc || !key) return errors.push(at + ': سؤال غير معروف');
    if (rec.role !== sc.role) return errors.push(at + ': دور لا يطابق السؤال');
    if ((r.excluded_roles || []).includes(sc.role)) return errors.push(at + ': المراجع أقر بتضارب مع هذا الدور');
    const spec = key.grade?.[rec.field];
    if (!spec || spec.type !== 'rubric') return errors.push(at + ': الحقل ليس حقلًا مفتوحًا في المفتاح');
    if (rec.scenario_sha256 !== sc.sha256) return errors.push(at + ': نسخة السؤال تغيّرت بعد المراجعة');
    if (rec.rubric_sha256 !== rubricHash(spec)) return errors.push(at + ': نسخة المعايير تغيّرت بعد المراجعة');
    if (rec.answer_sha256 !== answerHash(ctx.answers?.[rec.scenario_id]?.[rec.field])) return errors.push(at + ': الحكم لا يخص هذه الإجابة');
    if (typeof rec.pass !== 'boolean') return errors.push(at + ': حكم غير منطقي');
    const dup = rec.reviewer_id + '|' + rec.scenario_id + '|' + rec.field;
    if (seen.has(dup)) return errors.push(at + ': حكم مكرر من المراجع نفسه'); seen.add(dup);
    ((verified[rec.scenario_id] ??= {})[rec.field] ??= []).push({ reviewer_id: r.reviewer_id, kind: r.kind, level: r.identity_verification, pass: rec.pass });
  });
  return { verified, errors };
}

/**
 * قرار حقل مفتوح من الأحكام الموثقة: يحتاج مراجعَين مستقلين على الأقل، أحدهما بشري؛ اتفاقهما شرط.
 * pending: أقل من ذلك؛ disputed: اختلفا؛ pass/fail: اتفقا. (التحقق من هوية الإنسان مسألة منفصلة تُعرض في بوابة الاعتماد.)
 */
export function decideRubric(list = []) {
  if (list.length < 2 || !list.some((x) => x.kind === 'human')) return { state: 'pending', reason: 'أقل من مراجعَين موثقين أو بلا مراجع بشري' };
  const v = new Set(list.map((x) => x.pass));
  if (v.size > 1) return { state: 'disputed', reason: 'خلاف بين المراجعين' };
  return { state: list[0].pass ? 'pass' : 'fail', humanVerified: list.some((x) => x.kind === 'human' && x.level !== 'none') };
}
