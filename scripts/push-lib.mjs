// v45.9 — منطق إرسال ملخصات الإغلاق (نقي وقابل للاختبار دون شبكة)
//  • recipients: من يستحق من رموز الأجهزة — الدور والفروع من بيانات المنشأة (org.users + members)، لا من الجهاز
//  • plan: لكل رمز ⇒ الأحداث الجديدة (غير المُرسلة سابقًا)، والتشغيل الأول يعتبر القائم «مُرسلًا» بلا إرسال (لا سيل)
//  • runPushAlerts (v56.78.1): تشغيل واحد بأقل قراءات — خروج مبكر قبل قراءة البيانات (انظر أسفل الملف)
import { createHash } from 'node:crypto';
import { assemble, composeLogical } from './backup-lib.mjs';
export function myBranchesOf(org, ROLES, u) {
  const s = ((ROLES[u.role] || ROLES.cashier || {}).scope) || 'own';
  const brs = (org.branches || []);
  if (s === 'all') return brs;
  if (s === 'own') return brs.filter(b => b.id === u.branchId);
  return brs.filter(b => (u.allowedBranchIds || []).includes(b.id));
}
export function recipients(org, members, tokens, E) {
  const out = [];
  for (const t of tokens) {
    const email = String(t.email || '').toLowerCase(); if (!email || !t.token) continue;
    const m = members[email]; if (!m || m.active === false) continue;   // عضو موقوف ⇒ لا شيء
    const u = (org.users || []).find(x => String(x.email || '').toLowerCase() === email); if (!u) continue;
    const me = { ...u, role: m.role || u.role, branchId: m.branchId != null ? m.branchId : u.branchId, allowedBranchIds: Array.isArray(m.branchIds) && m.branchIds.length ? m.branchIds : (u.allowedBranchIds || []) };
    if (!E.closeAlertFor(org, me)) continue;
    out.push({ id: t.id, token: t.token, email, me, branches: myBranchesOf(org, E.ROLES, me) });
  }
  return out;
}
// v56.78.1 (مراجعة أمنية): ملف الحالة (ذاكرة Actions في مستودع عام) يحفظ بصمة قصيرة للمستلم لا بريده؛
//   الإدخالات القديمة «بريد|حدث» تُحوَّل عند القراءة فيبقى منع التكرار كما هو
export const recipFp = (email) => 'r' + createHash('sha256').update(String(email || '').toLowerCase()).digest('hex').slice(0, 16);
export const sentKey = (k) => { const s = String(k || ''); const i = s.indexOf('|'); if (i < 0) return s; const who = s.slice(0, i); return who.includes('@') ? recipFp(who) + s.slice(i) : s; };
export function plan(org, ops, recips, sent, E, first) {
  const msgs = [], mark = new Set((sent || []).map(sentKey));
  for (const r of recips) {
    const evs = E.closeAlertEvents(org, ops, r.me, r.branches);
    for (const e of evs) {
      const key = recipFp(r.email) + '|' + e.id;
      if (mark.has(key)) continue; mark.add(key);
      if (first) continue;
      msgs.push({ tokenId: r.id, token: r.token, key, title: e.title, body: e.body, tag: e.id });
    }
  }
  return { msgs, sent: [...mark].slice(-5000) };
}

/* v56.78.1 — خفض القراءات: كان كل تشغيل (كل 10 دقائق) يقرأ مجموعة platform كاملة (~100 مستند بأرشيف الصور والسجل التاريخي)
   والأعضاء قبل أن يعرف هل الملخصات مفعّلة أصلًا. الآن:
   1) الأجهزة المسجّلة — لا جهاز ⇒ خروج.  2) رأس مستند المنشأة وحده — لم يتغير منذ آخر تشغيل والإعداد مغلق ⇒ خروج (قراءة واحدة).
   3) رؤوس المركز والفروع فقط — لم يتغير شيء (ولا الأجهزة، ولا عبور ساعة التقرير اليومي أو اليوم، ولا مضت 6 ساعات) ⇒ خروج بلا أجزاء.
   4) وإلا القراءة اللازمة فقط بأسمائها (batchGet): المنشأة والمركز والفروع وأشهر نقطة البيع الحديثة، ثم الحساب والإرسال كما كان. */
export const PUSH_FULL_MAX_MS = 6 * 3600e3;
const sid = (x) => String(x == null ? '' : x).replace(/[^\w-]/g, '_');
/** بصمة رأس مستند (updatedAt|parts|ver) — '-' للغائب */
export const headStamp = (d) => d ? [d.updatedAt == null ? '' : d.updatedAt, Number(d.parts) || 1, d.ver || ''].join('|') : '-';
/** بصمة الأجهزة المسجّلة (لا تُحفظ الرموز نفسها) */
export const tokSig = (tokens) => createHash('sha256').update(JSON.stringify((tokens || []).map(t => [t.id, String(t.email || '').toLowerCase(), t.token || '']).sort())).digest('hex').slice(0, 24);
const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dayOf = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
/** هل يلزم الحساب الكامل؟ يعيد السبب، أو '' = لا */
export function pushNeedFull({ prev, stamps, tok, now, dailyAt }) {
  if (!prev || !Array.isArray(prev.sent) || !prev.fullAt || !prev.stamps) return 'first';
  if (prev.tok !== tok) return 'tokens';
  const a = JSON.stringify(Object.entries(stamps || {}).sort()), b = JSON.stringify(Object.entries(prev.stamps || {}).sort());
  if (a !== b) return 'changed';
  if (now - prev.fullAt >= PUSH_FULL_MAX_MS) return 'age';
  if (dayOf(prev.fullAt) !== dayOf(now)) return 'day';
  if (dailyAt && hm(prev.fullAt) < dailyAt && hm(now) >= dailyAt) return 'daily';
  return '';
}
const ymOf = (ms) => { const d = new Date(ms); return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0'); };
/** رؤوس + أجزاء المستندات متعددة الأجزاء ⇒ { id: data } بصيغة assemble */
async function readDocs(batchGet, ids, heads0) {
  const heads = { ...(heads0 || {}) }; const miss = ids.filter(id => !(id in heads));
  if (miss.length) Object.assign(heads, await batchGet(miss));
  const out = {}, chunkIds = [];
  ids.forEach(id => { const h = heads[id]; if (!h) return; out[id] = h; const p = Number(h.parts) || 1;
    if (p > 1 && p <= 500) for (let i = 0; i < p; i++) chunkIds.push(id + '__' + (h.ver ? h.ver + '_' : '') + i); });
  if (chunkIds.length) Object.assign(out, await batchGet(chunkIds));
  return out;
}
const corrupt = () => Object.assign(new Error('corrupt'), { code: 'corrupt' });
/** تشغيل واحد — io: listCol(c) ⇒ {id: data}، batchGet(ids) ⇒ {id: data} للموجود فقط، send(msg) ⇒ 'ok'|'gone'|'bad'.
 *  يعيد { exit, why?, state (null = لا كتابة), stats? } — المستندات التالفة ترمي خطأ code='corrupt' */
export async function runPushAlerts({ listCol, batchGet, send, E, state, now = Date.now() }) {
  const st = state && typeof state === 'object' ? state : null;
  const at = new Date(now).toISOString();
  const tokens = Object.entries((await listCol('pushTokens')) || {}).map(([id, t]) => ({ id, ...t }));
  if (!tokens.length) return { exit: 'no-tokens', state: null };
  const h1 = await batchGet(['rms8_org']); const orgSt = headStamp(h1.rms8_org);
  const carry = (x) => ({ ...(st || {}), ...x, at });
  if (st && st.org === orgSt && st.on === false) return { exit: 'off', state: carry({}) };
  let docs = {}, org = null;
  const loadOrg = async () => { docs = await readDocs(batchGet, ['rms8_org'], h1); const A = assemble(docs); if (A.errors.length) throw corrupt(); org = A.values.rms8_org || null; };
  let brIds, dailyAt;
  if (st && st.org === orgSt && st.on === true && Array.isArray(st.brIds)) { brIds = st.brIds; dailyAt = st.dailyAt || ''; }
  else {
    await loadOrg();
    const cfg = org ? E.closeAlertsCfg(org) : { on: false };
    if (!org || !cfg.on) return { exit: 'off', state: carry({ v: 2, org: orgSt, on: false }) };
    brIds = (org.branches || []).map(b => 'rms8_br_' + sid(b && b.id)).filter(x => x !== 'rms8_br_'); dailyAt = cfg.dailyAt;
  }
  const ids = ['rms8_core', ...brIds];
  const h2 = await batchGet(ids);
  const stamps = { rms8_org: orgSt }; ids.forEach(id => { stamps[id] = headStamp(h2[id]); });
  const tk = tokSig(tokens);
  const why = pushNeedFull({ prev: st, stamps, tok: tk, now, dailyAt });
  if (!why) return { exit: 'same', state: carry({}) };
  // الحساب الكامل — بأسماء المستندات اللازمة فقط
  if (!org) await loadOrg();
  if (!org || !E.closeAlertsCfg(org).on) return { exit: 'off', state: carry({ v: 2, org: orgSt, on: false }) };
  Object.assign(docs, await readDocs(batchGet, ids, h2));
  const pre = assemble(docs); if (pre.errors.length) throw corrupt();
  const yms = [...new Set([ymOf(now), ymOf(now - 3 * 86400000)])];
  const posIds = brIds.flatMap(id => { const ms = ((pre.values[id] || {}).posMonths) || []; const b = id.slice('rms8_br_'.length);
    return ms.filter(ym => yms.includes(String(ym))).map(ym => 'rms8_pos_' + b + '_' + ym); });
  if (posIds.length) Object.assign(docs, await readDocs(batchGet, posIds));
  const A = assemble(docs); if (A.errors.length) throw corrupt();
  const { ops } = composeLogical(A.values);
  const members = await listCol('members');
  const first = !st || !Array.isArray(st.sent);
  const R = recipients(org, members, tokens, E);
  const P = plan(org, ops, R, first ? [] : st.sent, E, first);
  let ok = 0, bad = 0, gone = 0;
  for (const m of P.msgs) { const r = await send(m); if (r === 'ok') ok++; else if (r === 'gone') gone++; else bad++; }
  return { exit: 'sent', why, state: { v: 2, at, sent: P.sent, org: orgSt, on: true, brIds, dailyAt: E.closeAlertsCfg(org).dailyAt, stamps, tok: tk, fullAt: now },
    stats: { first, recips: R.length, ok, bad, gone } };
}
