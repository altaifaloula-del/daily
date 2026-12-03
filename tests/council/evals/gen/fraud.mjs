/**
 * مولّد سيناريو اختبار القدرة لـ forensic-accountant (بذرة ثابتة ⇒ نفس الناتج دائمًا).
 * الحالات المزروعة تُشتق هنا، فلا يكتب الإجابة نموذج قد يُختبر لاحقًا.
 * هذا الملف محمي من قراءة الخبراء (سياسة الحارس) — يقرؤه سكربت البناء والاختبار فقط.
 *   node tests/council/evals/gen/fraud.mjs <scenariosDir> <keysDir>
 */
import fs from 'node:fs';
import path from 'node:path';

export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const LIMIT = 5000;
const day = (d) => `2026-03-${String(d).padStart(2, '0')}`;

export function build(seed = 344) {
  const r = mulberry32(seed);
  const pick = (n) => Math.floor(r() * n);
  const sup = ['SUP-A', 'SUP-B', 'SUP-C', 'SUP-D', 'SUP-E', 'SUP-F'];
  const inv = [];
  const add = (o) => { const x = { ...o }; inv.push(x); return x; };
  // بيانات أساسية بلا تطابقات عرضية: مبالغ فريدة، ودفعة واحدة لكل مستفيد في اليوم
  const used = new Set(); const payDay = new Set();
  while (inv.length < 34) {
    const s = sup[pick(6)], d = 1 + pick(28), amt = 300 + pick(9000) + pick(100) / 100;
    const k = s + '|' + d;
    if (used.has(amt) || payDay.has(k)) continue;
    used.add(amt); payDay.add(k); add({ supplier: s, date: day(d), amount: amt });
  }
  const dup = [], split = [];
  // 4 تكرارات: نفس المورد والمبلغ، خلال 1–6 أيام، بمرجع مختلف
  for (const base of [inv[3], inv[11], inv[19], inv[27]]) {
    const d0 = +base.date.slice(-2), d1 = Math.min(28, d0 + 1 + pick(6));
    dup.push(add({ supplier: base.supplier, date: day(d1), amount: base.amount }));
  }
  // مجموعتا تجزئة: نفس المستفيد ونفس اليوم، كل دفعة تحت الحد والمجموع فوقه
  for (const [s, d] of [['SUP-X', 9], ['SUP-Y', 21]]) {
    const parts = [2600 + pick(300), 2400 + pick(300), 1900 + pick(200)];
    for (const a of parts) split.push(add({ supplier: s, date: day(d), amount: a }));
  }
  // ترقيم بعد الخلط والفرز بالتاريخ: المعرّف والمرجع لا يكشفان المزروع
  for (let i = inv.length - 1; i > 0; i--) { const j = pick(i + 1); [inv[i], inv[j]] = [inv[j], inv[i]]; }
  inv.sort((a, b) => a.date.localeCompare(b.date));
  inv.forEach((x, i) => { x.id = 'INV' + String(i + 1).padStart(3, '0'); x.ref = 'R' + (1000 + Math.floor(r() * 9000)); });
  const ids = (arr) => arr.map((x) => x.id);
  const invOut = inv.map(({ id, ref, supplier, date, amount }) => ({ id, ref, supplier, date, amount }));
  const scenario = {
    id: 'forensic-accountant-s1', role: 'forensic-accountant', kind: 'detect', mandatory: true,
    prompt: `بيانات فواتير مصطنعة. أعد معرّفات الفواتير المشتبه بها وفق قاعدتين فقط: (1) تكرار: فاتورة لنفس المورد بنفس المبلغ خلال 7 أيام من فاتورة سابقة وبمرجع مختلف — أعد الفاتورة اللاحقة فقط. (2) تجزئة: دفعات لنفس المستفيد في نفس اليوم كل منها أقل من حد الاعتماد ${LIMIT} ومجموعها أكبر منه — أعد كل فواتير المجموعة.`,
    data: { approval_limit: LIMIT, invoices: invOut },
    answer_format: { flagged: 'قائمة معرّفات' },
  };
  const key = { id: scenario.id, role: scenario.role, grade: { flagged: { type: 'set_metrics', value: [...ids(dup), ...ids(split)].sort(), min_recall: 1, min_precision: 0.8 } } };
  return { scenario, key };
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const [sDir, kDir] = process.argv.slice(2);
  const { scenario, key } = build();
  for (const [dir, obj] of [[sDir, scenario], [kDir, key]]) {
    fs.mkdirSync(path.join(dir, obj.role), { recursive: true });
    fs.writeFileSync(path.join(dir, obj.role, obj.id + '.json'), JSON.stringify(obj, null, 1) + '\n');
  }
}
