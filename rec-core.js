/* v56.73 — المرحلة 3 الخطوة 1: مكتبة السجلات العامة «rec-core» (docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md §3.2)
   دوال نقية بلا React ولا تخزين ولا اعتماد على App.jsx — تأخذ «وصف النوع» (spec) بدل نسخ الكود لكل نوع.
   • هذا الإصدار: المكتبة + اختبارات تكافؤ فقط. الدوال القائمة (clr، posr، fj، fd، mkc، lyt) لا تتغير ولا تستدعي المكتبة بعد؛
     الأوصاف في App.jsx (REC_SPECS) تُثبت الاختبارات أن مخرجاتها مطابقة حرفيًا لكل دالة قائمة (tests/phase3-73.test.mjs).
   • موضعها جذر المستودع (كما settings-registry.js في v56.70) كي لا تسحبها حزم mods/<x> عند التقسيم.

   وصف النوع (spec) — كل الحقول اختيارية عدا ok:
     kind, col            اسم النوع ومجموعة السجلات المستقلة (للعرض)
     live(list)           ما يُنسخ من القائمة (مثل fdLive: سند الصرف المرحَّل فقط)
     ok(x)                صلاحية المصدر للنسخ (المعرّف/التاريخ/الفرع…)
     key(x)               معرّف السجل (الافتراضي x.id)
     data(x)              نص المحتوى الثابت (JSON) — عليه تُحسب البصمة
     digest(x, data)      البصمة المحفوظة في السجل
     hash(text)           دالة البصمة لنص السجل المحفوظ (مع digestStored)
     lift(x, prev)        الحقول المرفوعة إلى السجل (الفرع، التاريخ، الحالة…)
     prog(x)              نص التقدم المتغير (السدادات…) ؛ progCmp:false لا يُقارَن
     state(x)             الحالة (للانتقالات: معلّق ← مرحّل، مدفوع ← ملغى)
     same(a, b)           تكافؤ نصي المحتوى (الافتراضي ===)
     each:'list'          المرور على القائمة كما هي (لا على خريطة المعرّفات)
     delOk(p, id)         ما يُعد «حُذف من المصدر» (بلا الحقل: لا تتبّع للحذف)
     cmpData:false        لا يقارن نص المحتوى (تكفي البصمة)
     digestStored:true    البصمة تُفحص على نص السجل المحفوظ نفسه
     cmpKeys              حقول مرفوعة تُقارن حرفيًا (من cmpLift(x) إن وُجد وإلا lift(x))
     okCmp(x)             صلاحية المصدر للمطابقة إن اختلفت عن ok (مثل fjCompare: المعرّف وحده)
     cmp(r, x)            مقارنة مخصّصة (تحل محل الافتراضية)
     refOnly:true         يُعدّ ما اختلف نصه دون محتواه (أرقام مرجعية)
     extraOk:true         الزائد لا يُفشل المطابقة
     editable(prev)       (v56.76) السجل يقبل تغيير المحتوى/الحالة ما دامت حالته السابقة «قبل الاعتماد» — وإلا تخطٍّ 'frozen'
     uniq:true + recOf(r) تصفية السجلات وإزالة تكرار معرّفاتها قبل المطابقة */

const J = (v) => JSON.stringify(v);
const idOf = (x) => x && x.id;
const keyOf = (spec, x) => (spec.key ? spec.key(x) : idOf(x));
const liveOf = (spec, L) => (spec.live ? spec.live(L) : (L || [])) || [];

/** حقول السجل كما تراها القواعد (بلا by/at/cv التي تضيفها طبقة الكتابة) */
export function recRecord(spec, x, prev) {
  const out = { ...(spec.lift ? spec.lift(x, prev) : {}) };
  if (spec.data) { const d = spec.data(x); out.data = d; if (spec.digest) out.digest = spec.digest(x, d); }
  if (spec.prog) out.prog = spec.prog(x);
  return out;
}

/** الفرق بين قائمتين — حقائق فقط بالترتيب: create · change{content,state,prog} · skip(id) ، و del لما حُذف من المصدر.
    السياسة (ما يُكتب فعلًا) تحددها recPlan أو محوّل النوع القائم. */
export function recDiff(spec, before, after) {
  const B0 = liveOf(spec, before), A0 = liveOf(spec, after);
  const B = new Map(B0.map(x => [idOf(x), x])), A = new Map(A0.map(x => [idOf(x), x]));
  const items = spec.each === 'list' ? A0 : [...A.values()];
  const ops = [], del = [];
  const dataOf = (x) => (spec.data ? spec.data(x) : null);
  const same = spec.same || ((a, b) => a === b);
  items.forEach(x => {
    const p = B.get(idOf(x));
    if (!spec.ok(x)) { if (!p || J(p) !== J(x)) ops.push({ op: 'skip', x, prev: p || null, why: 'id' }); return; }
    if (!p) { ops.push({ op: 'create', x, prev: null }); return; }
    if (J(p) === J(x)) return;
    ops.push({ op: 'change', x, prev: p,
      content: spec.data ? !same(dataOf(p), dataOf(x)) : false,
      state: spec.state ? spec.state(p) !== spec.state(x) : false,
      prog: spec.prog ? spec.prog(p) !== spec.prog(x) : false });
  });
  if (spec.delOk) B.forEach((p, id) => { if (!A.has(id) && spec.delOk(p, id)) del.push(p); });
  return { ops, del };
}

/** السياسة العامة للأنواع الجديدة (ops_rec): المحتوى ثابت بعد الإنشاء (إلا mutable)، والإلغاء انتقال حالة، والتقدم تحديث */
export function recPlan(spec, diff) {
  const create = [], upd = [], voids = [], skip = [];
  (diff.ops || []).forEach(o => {
    if (o.op === 'create') return create.push(o.x);
    if (o.op === 'skip') return skip.push({ x: o.x, why: 'id/date' });
    // v56.76: editable(prev) — المحتوى والحالة يتغيران «قبل الاعتماد» فقط (قرار المالك 4)؛ بلا الحقل: mutable كما كان حرفيًا
    if (spec.editable ? ((o.content || o.state) && !spec.editable(o.prev)) : (o.content && !spec.mutable)) return skip.push({ x: o.x, why: spec.editable ? 'frozen' : 'content' });
    if (o.state && spec.state && spec.state(o.x) === 'void') return voids.push(o.x);
    if (o.content || o.state || o.prog) upd.push(o.x);
  });
  return { create, upd, void: voids, del: [...(diff.del || [])], skip };
}

/** الفرق الافتراضي بين سجل ومصدره (المحتوى/البصمة/الحقول المرفوعة/التقدم) */
export function recDiffers(spec, r, x) {
  const same = spec.same || ((a, b) => a === b);
  const d = spec.data ? spec.data(x) : null;
  if (spec.data && spec.cmpData !== false && !same(r.data, d)) return true;
  if (spec.digestStored) { if (r.digest !== spec.hash(String(r.data == null ? '' : r.data))) return true; }
  else if (spec.digest && r.digest !== spec.digest(x, d)) return true;
  if (spec.cmpKeys && spec.cmpKeys.length) { const L = spec.cmpLift ? spec.cmpLift(x) : (spec.lift ? spec.lift(x) : {}); if (spec.cmpKeys.some(k => r[k] !== L[k])) return true; }
  if (spec.prog && spec.progCmp !== false && r.prog !== spec.prog(x)) return true;
  return false;
}

/** مطابقة المصدر مع السجلات المستقلة: ناقص · مختلف · زائد */
export function recCompare(spec, list, recs) {
  list = liveOf(spec, list);
  const all = recs || [];
  const F = spec.recOf ? all.filter(spec.recOf) : all;
  const R = new Map(F.map(r => [r.id, r])), missing = [], differ = [], seen = new Set(); let refOnly = 0;
  const okC = spec.okCmp || spec.ok;
  list.forEach(x => {
    if (!okC(x)) return;
    const k = keyOf(spec, x), r = R.get(k); seen.add(k);
    if (!r) { missing.push(x); return; }
    if (spec.cmp ? spec.cmp(r, x) : recDiffers(spec, r, x)) differ.push(x);
    else if (spec.refOnly && r.data !== spec.data(x)) refOnly++;
  });
  const extra = spec.uniq ? [...R.values()].filter(r => !seen.has(r.id)) : F.filter(r => !seen.has(r.id));
  return { ok: !missing.length && !differ.length && (spec.extraOk ? true : !extra.length), missing, differ, extra,
    ...(spec.refOnly ? { refOnly } : {}), total: list.length, recs: spec.uniq ? R.size : F.length };
}

