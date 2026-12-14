#!/usr/bin/env node
/**
 * حارس المجلس — خطاف PreToolUse على مستوى المشروع (G2.1).
 * التصميم: docs/council/design-g1/03_PERMISSION_ENFORCEMENT.md
 *
 * القرار: exit 0 بلا مخرجات = لا اعتراض (تكمل قواعد الأذونات العادية؛ ليس موافقة)،
 *          exit 2 + سبب في stderr = منع.
 * فشل مغلق: أي خطأ داخلي أو سياسة تالفة أو مدخل غير صالح ⇒ منع.
 * بلا اعتماديات خارجية. لا يعدّل أي ملف عدا سجل الكتابة المحلي المستبعد من git.
 *
 * تعديل هذا الملف أو السياسة: يدويًا من المالك فقط (أو بنافذة فتح ممنوحة في docs/approvals/granted/).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GUARD_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const POLICY_REL = '.claude/council-policy.json';

export class Deny extends Error {}
const deny = (msg) => { throw new Deny(msg); };

/* ---------- أدوات المسارات ---------- */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') { i++; if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*'; }
      else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$', 'i'); // غير حساس لحالة الأحرف: يمنع تجاوز المحمي بتغيير الحالة
}
export const matchAny = (rel, globs = []) => globs.some((g) => globToRegExp(g).test(rel));

/** مسار حقيقي مطلق: يحل .. والروابط الرمزية لأقرب جزء موجود. */
export function realResolve(p, cwd) {
  let abs = path.resolve(cwd, p);
  const rest = [];
  for (;;) {
    try { const r = fs.realpathSync(abs); return path.join(r, ...rest.reverse()); }
    catch { const parent = path.dirname(abs); if (parent === abs) return path.join(abs, ...rest.reverse()); rest.push(path.basename(abs)); abs = parent; }
  }
}
/** مسار نسبي لجذر المستودع بشرطات أمامية، أو null إن كان خارجه. */
export function relInside(root, real) {
  const rel = path.relative(root, real);
  if (rel === '' ) return '';
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

function gitOut(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).trim();
}
function repoRootFor(cwd) {
  try { return fs.realpathSync(gitOut(cwd, ['rev-parse', '--show-toplevel'])); } catch { return fs.realpathSync(GUARD_ROOT); }
}

/* ---------- نوافذ الفتح الممنوحة من المالك ---------- */
export function unlockGlobs(root, today = new Date().toISOString().slice(0, 10)) {
  const dir = path.join(root, 'docs/approvals/granted');
  const out = [];
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')); } catch { return out; }
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/^council-guard-unlock:\s*(\S+)\s+until\s+(\d{4}-\d{2}-\d{2})\s*$/gm)) if (m[2] >= today) out.push(m[1]);
  }
  return out;
}

/* ---------- Bash ---------- */
const META = /[;&|<>`$\\\n\r]/;
const GIT_DANGER = /(^|\s)(--output|--ext-diff|--textconv|--exec|-c\s|--config|--upload-pack|--receive-pack)/;
export function bashAllowed(cmd, patterns) {
  const c = String(cmd || '').trim();
  if (!c) return false;
  if (META.test(c)) return false;
  if (/\.\.\//.test(c) || /(^|\s)\.\.(\s|$)/.test(c)) return false;
  if (/^git\b/.test(c) && GIT_DANGER.test(c)) return false;
  return patterns.some((p) => new RegExp(p).test(c));
}
const mentions = (cmd, tokens) => tokens.some((t) => String(cmd).toLowerCase().includes(t.toLowerCase()));

/* ---------- القرار ---------- */
export function decide(input, opts = {}) {
  if (!input || typeof input !== 'object' || typeof input.tool_name !== 'string') deny('مدخل خطاف غير صالح');
  const cwd = input.cwd && fs.existsSync(input.cwd) ? input.cwd : GUARD_ROOT;
  const root = opts.root || repoRootFor(cwd);
  const policyPath = opts.policyPath || path.join(GUARD_ROOT, POLICY_REL);
  const policy = opts.policy || JSON.parse(fs.readFileSync(policyPath, 'utf8'));
  if (policy.version !== 1 || !policy.agents || !policy.tiers || !policy.baseline) deny('سياسة المجلس غير صالحة');

  const tool = input.tool_name;
  const ti = input.tool_input || {};
  const agentType = input.agent_type;
  const hasAgentId = typeof input.agent_id === 'string' && input.agent_id.length > 0;
  const B = policy.baseline;

  // من هو المتصل؟ غياب agent_type لا يثبت أنها جلسة المالك: السياسة الأساسية تنطبق دائمًا.
  let who = 'session';
  let agent = null, tier = null;
  if (agentType) {
    if (policy.agents[agentType]) { who = 'council'; agent = policy.agents[agentType]; tier = policy.tiers[agent.tier]; if (!tier) deny('فئة غير معروفة للوكيل ' + agentType); }
    else if ((policy.builtinAgents || []).includes(agentType)) who = 'builtin';
    else who = 'unknown';
  } else if (hasAgentId) who = 'unknown';

  const isCouncil = who === 'council';
  const isT5 = isCouncil && agent.tier === 'T5';
  const unlocks = who === 'session' ? unlockGlobs(root) : [];

  const pathOf = (p) => {
    if (typeof p !== 'string' || !p) deny('مسار مفقود');
    const real = realResolve(p, cwd);
    const rel = relInside(root, real);
    const literalRel = relInside(root, path.resolve(cwd, p));
    return { real, rel, literalRel };
  };
  const inGlobs = (rel, globs) => rel !== null && (matchAny(rel, globs) || matchAny(rel + '/', globs.map((g) => g.replace(/\*\*$/, '')).filter((g) => g.endsWith('/'))));
  const isNoRead = (rel) => inGlobs(rel, B.noRead) && !(isT5 && inGlobs(rel, agent.own || []));
  const isNoWrite = (rel) => inGlobs(rel, B.noWrite);

  // وكيل مجهول: قراءة فقط (فشل مغلق)
  if (who === 'unknown' && !['Read', 'Grep', 'Glob', 'TodoWrite'].includes(tool)) deny(`وكيل غير مسجل في سياسة المجلس (${agentType || 'agent_id بلا agent_type'}): مسموح بالقراءة فقط`);

  // أدوات MCP وأي أداة غير معروفة لوكلاء المجلس
  if (isCouncil) {
    if (tool.startsWith('mcp__')) deny('أدوات MCP ممنوعة على وكلاء المجلس');
    if (!(policy.knownTools || []).includes(tool)) deny('أداة غير معروفة لوكلاء المجلس: ' + tool);
    if (tier.tools && !tier.tools.includes(tool) && !['TodoWrite', 'Skill'].includes(tool)) deny(`الأداة ${tool} خارج فئة ${agent.tier}`);
  }

  switch (tool) {
    case 'Read': case 'Grep': case 'Glob': case 'NotebookRead': case 'LS': {
      const p = ti.file_path || ti.notebook_path || ti.path;
      if (p) { const { rel, literalRel } = pathOf(p); if (isNoRead(rel) || isNoRead(literalRel)) deny('مسار محمي من القراءة: ' + (rel ?? p)); }
      if (ti.glob && mentions(ti.glob, B.noReadTokens)) deny('نمط بحث يستهدف مسارًا محميًا');
      if (ti.pattern && tool === 'Glob' && mentions(ti.pattern, B.noReadTokens)) deny('نمط بحث يستهدف مسارًا محميًا');
      return 'allow';
    }
    case 'Write': case 'Edit': case 'MultiEdit': case 'NotebookEdit': {
      const { real, rel, literalRel } = pathOf(ti.file_path || ti.notebook_path);
      for (const r of [rel, literalRel]) if (isNoRead(r) && !isT5) deny('مسار محمي: ' + r);
      if (isNoWrite(rel) || isNoWrite(literalRel)) {
        if (!(who === 'session' && matchAny(rel, unlocks))) deny('ملف محمي من التعديل (الحارس، السياسة، الإعدادات، الموافقات، الهوية، مفاتيح الاختبار): ' + rel);
      }
      if (!isCouncil) return 'allow';
      if (rel === null) deny('الكتابة خارج المستودع ممنوعة على وكلاء المجلس');
      const writes = agent.writes || [], own = agent.own || [];
      if (matchAny(rel, policy.councilNoWrite || [])) deny('مسار ممنوع على كل وكلاء المجلس: ' + rel);
      if (agent.tier === 'T1' || agent.tier === 'T2') deny(`${agentType} وكيل قراءة (${agent.tier}): لا كتابة`);
      if (agent.tier === 'T5') { if (!matchAny(rel, own)) deny('المختبر يكتب في المجلد الخاص فقط'); return 'allow'; }
      if (matchAny(rel, own)) return 'allow';
      if (!matchAny(rel, writes)) deny(`${rel} خارج مسارات الكتابة المسموحة لـ ${agentType}`);
      if (agent.tier === 'T3') { if (tool !== 'Write' || fs.existsSync(real)) deny('فئة التصميم T3: إنشاء ملفات جديدة فقط'); return 'allow'; }
      if (agent.tier === 'T4' || agent.tier === 'T0') {
        if (agent.tier === 'T4') {
          let br = '';
          try { br = gitOut(root, ['rev-parse', '--abbrev-ref', 'HEAD']); } catch { deny('تعذر تحديد الفرع: منع احتياطي'); }
          if (!br || br === 'HEAD' || (policy.protectedBranches || []).includes(br)) deny('الكتابة على الفرع ' + (br || '؟') + ' ممنوعة على المنفذين');
        }
        return 'allow';
      }
      deny('فئة غير مدعومة للكتابة');
    }
    case 'Bash': {
      const cmd = String(ti.command || '');
      const nr = isT5 ? B.noReadTokens.filter((t) => t !== '.council-private') : B.noReadTokens;
      if (mentions(cmd, nr)) deny('أمر يمس مسارًا محميًا من القراءة');
      if (mentions(cmd, B.noWriteTokens) && !bashAllowed(cmd, B.readOnlyBash) && !(who === 'session' && unlocks.length)) deny('أمر يمس ملفًا محميًا من التعديل');
      if (!isCouncil) return 'allow';
      if (!bashAllowed(cmd, tier.bash || [])) deny(`أمر غير مسموح لفئة ${agent.tier}. المسموح أوامر القراءة والاختبار المحددة فقط، بلا توجيه أو تسلسل أو محارف خاصة`);
      return 'allow';
    }
    case 'WebSearch': case 'WebFetch': {
      if (!isCouncil) return 'allow';
      if (!tier.web) deny(`الويب ممنوع على فئة ${agent.tier}`);
      if (tool === 'WebFetch') {
        let u; try { u = new URL(String(ti.url)); } catch { deny('رابط غير صالح'); }
        if (u.protocol !== 'https:') deny('https فقط');
        const host = u.hostname.toLowerCase();
        if (!(policy.webDomains || []).some((d) => host === d || host.endsWith('.' + d))) deny('النطاق خارج المصادر الرسمية المعتمدة: ' + host);
      }
      return 'allow';
    }
    case 'Agent': case 'Task': {
      if (!isCouncil) return 'allow';
      if (agent.tier !== 'T0') deny('استدعاء الوكلاء للمنسق وحده');
      if (!policy.agents[ti.subagent_type]) deny('المنسق يستدعي وكلاء المجلس المسجلين فقط، لا وكلاء عامين: ' + ti.subagent_type);
      return 'allow';
    }
    default:
      return 'allow';
  }
}

function ledger(input) {
  try {
    if (!['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(input.tool_name) || !input.agent_type) return;
    const dir = path.join(GUARD_ROOT, '.council-ledger');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'writes.jsonl'), JSON.stringify({ t: new Date().toISOString(), agent: input.agent_type, agent_id: input.agent_id || null, session: input.session_id || null, file: input.tool_input?.file_path || input.tool_input?.notebook_path }) + '\n');
  } catch { /* سجل الأدلة لا يمنع العمل */ }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
    const input = JSON.parse(raw);
    decide(input);
    ledger(input);
    process.exit(0);
  } catch (e) {
    process.stderr.write('council-guard: ' + (e instanceof Deny ? e.message : 'خطأ داخلي — منع احتياطي (' + (e && e.message) + ')') + '\n');
    process.exit(2);
  }
}
