/* v56.86 — أداة التحويل الآلي لفقرات الشرح إلى <InfoNote> (شرح الأقسام خلف «i»). تُشغَّل مرة لكل دفعة وتُراجَع نتيجتها يدويًا.
   node scripts/infotips-codemod.mjs [--write] [--json out.json] ملفات…
   القاعدة (مصدرها الموثّق infotips.js): يُطوى الشرح الطويل (> 6 كلمات) من الأصناف hint/note والفقرة الباهتة (var(--dim|faint))،
   ويبقى ظاهرًا: التحذيرات (⚠ ✓ ✗ 🔒…)، ألوان rose/amber، ما يمس المال أو البيانات (الإقفال، الرصيد، الترحيل، التجميد، التأمينات،
   الجنسية، الضريبة، التكرار، الحذف…)، الحالات الفارغة ورسائل الصلاحية، ما يحوي عناصر تفاعلية، وما يعرض قيمًا محسوبة —
   إلا ما في قائمة السماح أدناه بعد مراجعته يدويًا. المطبوعات وملفات Excel نصوص HTML/جداول لا تمر بـ JSX أصلًا. */
import fs from 'node:fs'; import path from 'node:path';
import { parse } from '@babel/parser'; import _tr from '@babel/traverse';
import { TIP_WARN_RX, TIP_KEEP_RX } from '../infotips.js';
const traverse = _tr.default || _tr;
const args = process.argv.slice(2); const WRITE = args.includes('--write');
const ji = args.indexOf('--json'); const JSON_OUT = ji >= 0 ? args[ji + 1] : '';
const files = args.filter((a, i) => !a.startsWith('--') && !(ji >= 0 && i === ji + 1));

const WARN = TIP_WARN_RX, KEEP = TIP_KEEP_RX;   // مصدر واحد: infotips.js
const INTER = /<(button|input|select|textarea|label|a |a>|Field|details|Link|MoneyField|ItemPick|Btn)\b|onClick|onChange/;
const STY = /rose|amber|red|danger|warn|#|rgba|background|border|mint|sky|brass/;
// المفتاح: «الملف|أول 40 حرفًا من النص» (لا رقم السطر — يتغير بعد التحويل). بعد المراجعة اليدوية: تبقى ظاهرة (تعليمات خطوة أمنية أو حضور أو تحذير يمس البيانات أو حالة)
export const SKIP = new Set([
  "App.jsx|الحل: يفتح مسؤول النظام «الفروع والمستخد",
  "App.jsx|يتطلب التحقق بخطوتين بريدًا موثّقًا. أرس",
  "App.jsx|أو أدخل هذا المفتاح يدويًا — واحفظه في م",
  "App.jsx|افتح تطبيق المصادقة في هاتفك واكتب الرمز",
  "App.jsx|فقدت هاتفك؟ أضف الحساب لهاتف جديد بالمفت",
  "App.jsx|نسيت بياناتك؟ راجع المدير العام لإعادة ت",
  "App.jsx|ضع وجهك داخل الإطار في إضاءة جيدة، ثم اض",
  "App.jsx|اسحب الإطار لتحديد منطقة القص، والزاوية ",
  "mods/admin/SystemPanel.jsx|أدخل مفتاح النسخ (BACKUP_KEY). يُفك المل",
  "mods/admin/SystemPanel.jsx|احفظها في مكان آمن — الملف المفكوك غير م",
  "mods/admin/UserForm.jsx|للحساب كلمة سر محفوظة — لن تتغير ما لم ت",
  "mods/admin/UserForm.jsx|لهذا الحساب رقم سري محفوظ للدخول السريع.",
  "mods/admin/AppPermsPanel.jsx|دور هذا المستخدم لا يُدخل قيودًا ولا فوا",
  "mods/hr/ESign.jsx|اختر اسمك، أدخل رقم PIN، اقرأ الإقرار ثم",
  "mods/hr/Attendance.jsx|امسح بطاقة QR الخاصة بك (بالكاميرا أو بم",
  "mods/hr/Attendance.jsx|وجّه الكاميرا نحو بطاقة الموظف — يُسجَّل",
  "mods/hr/ShiftEngine.jsx|اعتماد النقل يُغيِّر فرع الموظف فعليًا ف",
  "mods/hr/Payroll.jsx|حصة الموظف مُستقطعة من صافي راتبه، وحصة ",
  "mods/hr/Payroll.jsx|يُطبَّق على مسير هذا الشهر والأشهر القاد",
  "mods/inv/Inventory.jsx|السالب يعني أن المبيعات خصمت أكثر من الر",
  "mods/inv/Inventory.jsx|عند التفعيل: تُرسمَل قيمة المخزون الحالي",
  "mods/inv/Inventory.jsx|تعرّفت المنصة على الأعمدة تلقائيًا — صحّ",
  "mods/inv/Inventory.jsx|تغيير الوحدة لا يحوّل الأرصدة المسجّلة —",
  "mods/acct/Accounting.jsx|القائمة للمنشأة كلها — فلتر الفرع لا ينط",
  "mods/acct/Accounting.jsx|اختر فترة (أو «هذا الشهر») لتظهر المقارن",
  "mods/acct/Accounting.jsx|فعّل الموازنة أعلاه وأدخل بنودها الشهرية",
  "mods/acct/Accounting.jsx|بعد التصحيح أعد القفل — وكل فتحٍ يبقى في",
  "mods/acct/Dashboard.jsx|هذه منصة حية جديدة بلا بيانات تجريبية. أ",
  "mods/acct/Archive.jsx|هذا المستند ملف PDF — يُفتح بعارض المتصف",
  "mods/acct/CfoDash.jsx|مستوى «القسم» غير متاح: الدفاتر لا تحمل ",
  "mods/acct/EInvoiceOnboard.jsx|تسجيل الأجهزة للمفوَّضين: مسؤول النظام أ",
  "mods/acct/TaxAdjCard.jsx|تغيير المدة أو بدايتها يلغي وسم «أكّده ا",
  "mods/mkt/MktGrowth.jsx|تسجيل الموافقات وبيانات العملاء والإحالا",
  // v56.86 (مراجعة التصميم): عناوين فرعية تحمل مصدر الأرقام أو فترتها أو رسالة صلاحية — تبقى ظاهرة (قاعدة المالك: ما يمس معنى الأرقام)
  "mods/acct/CardRecon.jsx|مبيعات الشبكة في الإغلاقات مقابل ما أودع",
  "mods/acct/CfoDash.jsx|كل درجة ترجع لأرقامها — اضغط «المنهجية»",
  "mods/acct/CtlCases.jsx|فحص حتمي للدفاتر — لا يعدّل أي سجل مالي",
  "mods/acct/FinIntel.jsx|من القيود المحاسبية — كل رقم بمعادلته وم",
  "mods/acct/FinRecs.jsx|من الدفاتر ونتائج الرقابة — الأثر المتوق",
  "mods/acct/GrowthAnalytics.jsx|نموّ مبيعاتك عبر الزمن — سنة بسنة وشهر ب",
  "mods/acct/IncomeStatement.jsx|الرواتب تظهر بالمستحق الشهري بعد استبعاد",
  "mods/acct/ProfitBoard.jsx|صافي المبيعات − الطعام − العمالة − العمو",
  "mods/acct/SavingsPlan.jsx|فرص مقاسة من بياناتك ← هدف تحدده أنت ← إ",
  "mods/acct/Scorecard.jsx|حدّد أهدافك الشهرية وتابع تحقّقها بإشارا",
  "mods/hr/Workforce.jsx|خطّط ساعات فريقك، والفعلي من الحضور المو",
  "mods/inv/PrepList.jsx|كم يُحضَّر من كل صلصة وتتبيلة وعجين — من",
  "mods/mkt/MktGrowth.jsx|المقارنة مع الفترة السابقة بالطول نفسه ·",
  "mods/pos/SalesInvoices.jsx|فواتير المبيعات يصدرها ويديرها المركز (ا"]);
// بعد المراجعة اليدوية: شرح فيه قيمة إعداد أو تاريخ مرجعي (لا رقم مالي) — يُطوى
export const ALLOW = new Set([]);   // v56.86 (مراجعة التصميم): لا استثناء — ما فيه قيمة من البيانات يبقى ظاهرًا

const attrStr = (el, name) => { for (const a of el.openingElement.attributes) if (a.type === 'JSXAttribute' && a.name.name === name && a.value) {
  if (a.value.type === 'StringLiteral') return a.value.value;
  if (a.value.type === 'JSXExpressionContainer' && a.value.expression.type === 'StringLiteral') return a.value.expression.value; } return ''; };
const elName = (el) => el.openingElement.name.type === 'JSXIdentifier' ? el.openingElement.name.name : '';
const textOf = (node) => { let t = ''; const walk = (n) => { if (!n) return; if (n.type === 'JSXText') t += n.value; else if (n.type === 'JSXExpressionContainer' && n.expression.type === 'StringLiteral') t += n.expression.value;
  else if (n.type === 'JSXElement' || n.type === 'JSXFragment') (n.children || []).forEach(walk); }; walk(node); return t.replace(/\s+/g, ' ').trim(); };
const cleanTitle = (s) => s.replace(/[\u{1F300}-\u{1FAFF}☀-➿️]/gu, '').replace(/["{}<>]/g, '').replace(/\(\s*(مقابل)?\s*\)/g, '').replace(/\s+/g, ' ').replace(/[\s:：—–·(\-]+$/, '').replace(/^[\s—–·:\-]+/, '').trim();
const isHead = (n) => n && n.type === 'JSXElement' && (/^h[1-4]$|^legend$|^summary$/.test(elName(n)) || /\bcard-t\b|\bsec-t\b|\bmodal-h-t\b|\baps-tx\b/.test(attrStr(n, 'className')));
function findHead(n, depth = 0) { if (!n || depth > 4) return null; if (isHead(n)) return n;
  if (n.type === 'JSXElement' || n.type === 'JSXFragment') for (const c of n.children || []) { const h = findHead(c, depth + 1); if (h) return h; }
  if (n.type === 'JSXExpressionContainer' && n.expression && n.expression.type === 'LogicalExpression') return findHead(n.expression.right, depth + 1);
  return null; }
/** العنوان: أقرب عنوان سابق (h1-h4 / card-t / legend) صعودًا، أو تسمية Field، أو عنوان Modal، وإلا «هذا القسم» */
function titleFor(p) {
  let cur = p, depth = 0;
  while (cur && depth < 8) {
    const par = cur.parentPath; if (!par) break;
    if (par.isJSXElement()) {
      const nm = elName(par.node);
      if (nm === 'Field') { const l = attrStr(par.node, 'label'); if (l) return cleanTitle(l); }
      if (nm === 'Modal') { const l = attrStr(par.node, 'title'); if (l) return cleanTitle(l); }
      const kids = par.node.children; const ix = kids.indexOf(cur.node);
      for (let i = (ix < 0 ? kids.length : ix) - 1; i >= 0; i--) { const h = findHead(kids[i]); if (h) { const t = cleanTitle(textOf(h)); if (t && t.length >= 2 && t.length <= 70) return t; } }
    }
    cur = par; depth++;
  }
  return 'هذا القسم';
}

const out = []; const per = {};
for (const f of files) {
  const rel = path.relative(process.cwd(), f).split(path.sep).join('/');
  let src = fs.readFileSync(f, 'utf8');
  const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
  const edits = []; let n = 0;
  traverse(ast, { JSXElement(p) {
    const o = p.node.openingElement; if (o.name.type !== 'JSXIdentifier' || !p.node.closingElement) return;
    const tag = o.name.name; if (!/^(div|p|span|small)$/.test(tag)) return;
    let cls = '', style = '';
    for (const a of o.attributes) { if (a.type !== 'JSXAttribute') continue;
      if (a.name.name === 'className') cls = src.slice(a.value.start, a.value.end);
      if (a.name.name === 'style') style = src.slice(a.value.start, a.value.end); }
    const kind = /^"note( |")/.test(cls) || /^\{'note'\}$/.test(cls) ? 'note' : /^"hint( |")/.test(cls) ? 'hint' : (!cls && /var\(--(dim|faint)\)/.test(style) ? 'dim' : '');
    if (!kind) return;
    const txt = textOf(p.node); const words = txt.split(' ').filter(Boolean).length;
    const inner = src.slice(p.node.start, p.node.end); const body = inner.replace(/^<[^>]*>/, '');
    let dyn = 0; p.traverse({ JSXExpressionContainer(q) { if (q.parentPath.isJSXAttribute()) return; const e = q.node.expression;
      if (e.type === 'StringLiteral' || e.type === 'JSXEmptyExpression') return;
      if (e.type === 'CallExpression' && e.callee.type === 'Identifier' && /^(TX|T)$/.test(e.callee.name) && e.arguments.every(a => a.type === 'StringLiteral')) return;
      dyn++; } });
    let anc = '', ap = p.parentPath, d = 0; while (ap && d < 40) { if (ap.isJSXElement() && /^(button|label|a|option|summary|th|td|Badge|InfoNote)$/.test(elName(ap.node))) { anc = elName(ap.node); break; } ap = ap.parentPath; d++; }
    let fname = '', fn = p.getFunctionParent(); while (fn) { const nm = fn.node.id ? fn.node.id.name : (fn.parentPath.isVariableDeclarator() ? fn.parentPath.node.id.name : ''); if (nm) fname = nm; fn = fn.parentPath.getFunctionParent(); }
    const key = rel + ':' + o.loc.start.line, tkey = rel + '|' + txt.slice(0, 40);
    let why = '';
    if (SKIP.has(tkey)) why = 'reviewed-keep';
    else if (words <= 6) why = 'short';
    else if (WARN.test(inner)) why = 'warn-mark';
    else if (/warn|err|bad|b-rose|b-amber|ok\b/.test(cls)) why = 'warn-class';
    else if (STY.test(style)) why = 'colored';
    else if (INTER.test(body)) why = 'interactive';
    else if (anc) why = 'inside-' + anc;
    else if (/print|Html|A4|Receipt|Slip|rpt/i.test(fname)) why = 'print';
    else if (KEEP.test(txt)) why = 'money-data';
    else if (/^(لا|لم|ليس|لن|حُفظ|تم|أضف) /.test(txt)) why = 'state';
    else if (dyn >= 1 && !ALLOW.has(tkey)) why = 'data';
    out.push({ key, kind, words, why, txt: txt.slice(0, 100) });
    if (why) return;
    const t = titleFor(p); n++;
    edits.push({ s: o.name.start, e: o.name.end, to: 'InfoNote t="' + t + '"' + (tag === 'div' ? '' : ' as="' + tag + '"') });
    const c = p.node.closingElement.name; edits.push({ s: c.start, e: c.end, to: 'InfoNote' });
    out[out.length - 1].title = t;
  } });
  per[rel] = n;
  if (WRITE && edits.length) {
    edits.sort((a, b) => b.s - a.s); for (const x of edits) src = src.slice(0, x.s) + x.to + src.slice(x.e);
    if (!/import \{ InfoNote \}/.test(src)) {
      const imp = path.relative(path.dirname(f), path.join(process.cwd(), 'mods/ui/InfoTip.jsx')).split(path.sep).join('/');
      const spec = imp.startsWith('.') ? imp : './' + imp;
      const lines = src.split('\n'); let last = -1; for (let i = 0; i < Math.min(lines.length, 200); i++) if (/^import .* from ['"].+['"];?/.test(lines[i]) || /^\} from ['"].+['"];/.test(lines[i])) last = i;
      lines.splice(last + 1, 0, "import { InfoNote } from '" + spec + "';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)");
      src = lines.join('\n');
    }
    fs.writeFileSync(f, src);
  }
}
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
const byWhy = {}; for (const r of out) byWhy[r.why || 'converted'] = (byWhy[r.why || 'converted'] || 0) + 1;
console.log(JSON.stringify({ converted: Object.values(per).reduce((a, b) => a + b, 0), byWhy, per: Object.fromEntries(Object.entries(per).filter(([, v]) => v)) }, null, 1));
