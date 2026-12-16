/**
 * v56.94 — حارس ثابت (AST) لقوالب HTML في المطبوعات.
 * كل `${…}` داخل قالب HTML، وكل جزء غير ثابت مجموع (+) مع نص HTML، يجب أن يكون آمنًا بالبرهان:
 *   • مهرَّبًا: _xe(…) / escH(…) أو مهرِّبًا محليًا يستبدل & < > "؛
 *   • رقمًا أو منسّقًا رقميًا/تاريخيًا (money, Number, toFixed, arDate…) أو عملية حسابية أو مقارنة؛
 *   • ثابتًا نصيًا (حرفيًا، أو قيمة من كائن حرفي ثابت قيمه ثوابت)؛
 *   • HTML مبنيًا من قوالب/دوال فُحصت هي نفسها (متغير قيمته قالب آمن، map(…).join على قالب آمن)؛
 *   • نداء دالة HTML مساعدة: كل وسيط يصل إلى مُخرَج خام داخلها يجب أن يكون آمنًا (يُفحص في كل موضع نداء).
 * الاستثناء الوحيد تعليق صريح قبل التعبير: /* html-safe: السبب *\/ — يُعدّ ويُراجع في الاختبار.
 * يعتمد على @babel/parser و@babel/traverse (معلنتان صراحةً في devDependencies بنسخة مثبّتة — audit-b1 D-7؛ كانتا تأتيان عابرتين مع @vitejs/plugin-react).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = (require('@babel/traverse').default || require('@babel/traverse'));

// وسوم HTML/SVG (لا وسوم XML لملفات xlsx: c/row/sheet/v/f/t/is)
export const HTML_TAG = /<\/?(td|th|tr|div|span|b|h[1-6]|p|li|ul|ol|table|tbody|thead|tfoot|title|style|body|html|img|svg|path|br|small|i|strong|em|section|header|footer|a|meta|head|caption|label|hr|pre|u|sup|sub|bdi|g|text|rect|circle|line|polyline|script|iframe)\b/i;
const ESCAPERS = new Set(['_xe', 'escH']);
// منسّقات/مولّدات تعيد رقمًا أو نصًا بلا محارف HTML، أو HTML تبنيه دوال مفحوصة في App.jsx نفسها
const NUMFMT = new Set(['money', 'moneyP', 'Number', 'parseFloat', 'parseInt', 'sum', 'r2', 'r2x', 'posR2', 'mzR2', 'toHal', 'sar', 'tafqeet', 'q3',
  'arDate', 'arDT', 'dtLocal', 'arClock', 'isoD',   // تُسقط < > " & من القيمة غير القياسية (v56.94)
  'qrSvg', 'sigSvg', 'sigBlockHtml', 'tbHeadHtml', 'tbCss', 'posPaperCss', 'buildClosingA4', 'signDocHtml', 'positionJdHtml', 'cashVoucherHtml', 'voucherHtml',
  'rptHtml', 'rptShell', 'salesInvoiceHtml', 'posReceiptHtml', 'posReturnHtml', 'posShiftHtml', 'posZHtml', 'eosbSlipHtml', 'subInvoiceHtml', 'jvHtml', 'sqHtml', 'clsPdfBody', 'dnHtml']);   // v56.277: clsPdfBody (closing-report-core.js) يُفحص ملفه بالحارس نفسه وبمدخلات خبيثة في print-xss-94   // v56.205: jvHtml/sqHtml مفحوصتان بمدخلات خبيثة في print-xss-94   // مولّدات HTML مفحوصة في ملفاتها
const NUM_METHODS = new Set(['toFixed', 'toLocaleString', 'toPrecision']);
// ثوابت CSS/HTML من الكود نفسه (لا بيانات مستخدم)
const SAFE_CONST = new Set(['CSS', 'A4_CSS', 'NUM_FACE', 'AR_FACE', 'MZ_LOGO_HTML', 'PRINT_SCREEN_CSS', 'VAT_RATE']);
// مصارف HTML المستوردة من App.jsx: رقم الوسيط الذي يُكتب HTML خامًا (العنوان والسطر الفرعي يهرَّبان داخل rptShell)
const SINKS = { printA4: [3], rptShell: [3], posPrint: [0], posDocView: [0], printHtmlInPage: [0], preparePrint: [0], printBuild: [0], mzBrandDoc: [0] };
export const PRAGMA = /^\s*html-safe:\s*(.{8,})$/;

const isFn = (p) => p && p.node && (p.isArrowFunctionExpression() || p.isFunctionExpression() || p.isFunctionDeclaration());
const returnsOf = (fn) => { const b = fn.get('body'); if (!b.isBlockStatement()) return [b]; const out = [];
  b.traverse({ Function(p) { p.skip(); }, ReturnStatement(p) { const a = p.get('argument'); if (a.node) out.push(a); } }); return out; };
const isTop = (b) => !!b && (b.kind === 'module' || b.scope.path.isProgram());

export function scanSource(src, file = 'x.jsx') {
  const ast = parse(src, { sourceType: 'module', plugins: ['jsx'], errorRecovery: true, attachComment: true });
  const hits = [], pragmas = [];
  const ctx = [];   // استبدال معاملات دالة غير HTML بوسائط النداء عند فحص ناتجها
  const htmlFnMemo = new Map(), reqMemo = new Map(), inProgress = new Set();
  const isHtmlNode = (n) => !!n && ((n.type === 'TemplateLiteral' && n.quasis.some(q => HTML_TAG.test(q.value.raw))) || (n.type === 'StringLiteral' && HTML_TAG.test(n.value)));
  const concatParts = (p, out = []) => { if (p.isBinaryExpression({ operator: '+' })) { concatParts(p.get('left'), out); concatParts(p.get('right'), out); } else out.push(p); return out; };
  const producesHtml = (a) => isHtmlNode(a.node) || (a.isBinaryExpression({ operator: '+' }) && concatParts(a).some(x => isHtmlNode(x.node)))
    || (a.isConditionalExpression() && (producesHtml(a.get('consequent')) || producesHtml(a.get('alternate')))) || (a.isLogicalExpression() && (producesHtml(a.get('left')) || producesHtml(a.get('right'))));
  const isHtmlFn = (fn) => { if (!isFn(fn)) return false; if (!htmlFnMemo.has(fn.node)) htmlFnMemo.set(fn.node, returnsOf(fn).some(producesHtml)); return htmlFnMemo.get(fn.node); };
  const namedFn = (fn) => fn.isFunctionDeclaration() ? fn.node.id : (fn.parentPath.isVariableDeclarator() && fn.parentPath.node.init === fn.node ? fn.parentPath.node.id : null);
  const fnOfBinding = (b) => { if (!b) return null; const p = b.path; if (p.isFunctionDeclaration()) return p; if (p.isVariableDeclarator()) { const i = p.get('init'); return isFn(i) ? i : null; } return null; };
  const pragmaOf = (n) => { const c = (n.leadingComments || []).map(x => x.value).find(v => /html-safe:/.test(v)); return c && PRAGMA.test(c) ? c.trim() : null; };
  // متغير مُعلَّم عند تعريفه: let buf = '';   /* html-safe: … */ — يُعدّ ويُراجع
  const declPragma = (b) => { if (!b || !b.path.isVariableDeclarator()) return null; const d = b.path.parentPath.node; const cs = [...(b.path.node.leadingComments || []), ...(d.leadingComments || []), ...(d.trailingComments || [])];
    const c = cs.map(x => x.value).find(v => PRAGMA.test(v)); if (c && !declSeen.has(b)) { declSeen.add(b); pragmas.push(file + ':' + b.path.node.loc.start.line + ': ' + b.identifier.name + '  ⟵ ' + c.trim()); } return c || null; };
  const declSeen = new Set();
  const isLocalEscaper = (b) => { if (!b || !b.path.isVariableDeclarator() || !b.path.node.init) return false; const t = src.slice(b.path.node.init.start, b.path.node.init.end);
    return /^(escH|_xe)$/.test(t) || /^\([^)]*\)\s*=>\s*(escH|_xe)\(/.test(t) || (/&lt;/.test(t) && /&amp;/.test(t) && /&quot;/.test(t) && /&gt;/.test(t)); };
  const calleeKind = (p, nm) => { const b = p.scope.getBinding(nm);
    if (ESCAPERS.has(nm) && (!b || isTop(b))) return 'esc'; if (b && isLocalEscaper(b)) return 'esc';
    if (NUMFMT.has(nm) && (!b || isTop(b))) return 'num'; return null; };
  const litObj = (p, seen) => (p.isObjectExpression() && p.get('properties').every(pr => pr.isObjectProperty() && safe(pr.get('value'), seen)))
    || (p.isConditionalExpression() && litObj(p.get('consequent'), seen) && litObj(p.get('alternate'), seen));
  const litObjBinding = (p, name, seen) => { const b = p.scope.getBinding(name); return !!b && b.constant && b.path.isVariableDeclarator() && !!b.path.node.init && litObj(b.path.get('init'), seen); };

  /** هل يصل المرجع خامًا إلى موضع مُخرَج HTML؟ (قالب HTML، جمع مع نص HTML، مصرف، وسيط يصل خامًا في دالة أخرى، أو إرجاع/إسناد — احتياطًا) */
  function rawPos(ref, depth = 0) {
    let cur = ref; if (depth > 6) return true;
    for (;;) { const par = cur.parentPath; if (!par) return false;
      if (par.isTemplateLiteral()) { if (isHtmlNode(par.node)) return true; cur = par; continue; }
      if (par.isBinaryExpression()) { if (par.node.operator !== '+') return false;
        let top = par; while (top.parentPath.isBinaryExpression({ operator: '+' })) top = top.parentPath;
        if (concatParts(top).some(x => isHtmlNode(x.node))) return true; cur = top; continue; }
      if (par.isLogicalExpression()) { if (par.node.operator === '&&' && par.node.left === cur.node) return false; cur = par; continue; }
      if (par.isConditionalExpression()) { if (par.node.test === cur.node) return false; cur = par; continue; }
      if (par.isArrayExpression() || par.isSpreadElement() || par.isParenthesizedExpression() || par.isSequenceExpression() || par.isAwaitExpression()) { cur = par; continue; }
      if (par.isCallExpression() || par.isOptionalCallExpression() || par.isNewExpression()) { const c = par.get('callee'); const i = par.node.arguments.indexOf(cur.node);
        if (i < 0) return false;   // cur هو المنادى
        if (c.isIdentifier()) { const nm = c.node.name; if (calleeKind(par, nm)) return false;
          if (nm === 'String') { cur = par; continue; }
          const b = par.scope.getBinding(nm), fn = fnOfBinding(b);
          if (SINKS[nm] && (!b || isTop(b))) return SINKS[nm].includes(i);
          if (fn) return paramNeedsSafe(fn, i);
          return false; }
        if (c.isMemberExpression() || c.isOptionalMemberExpression()) { const pr = c.node.computed ? null : c.node.property.name;
          if (['write', 'writeln', 'insertAdjacentHTML'].includes(pr)) return true;
          if (['push', 'unshift'].includes(pr)) { const o = c.get('object'); if (!o.isIdentifier()) return false; const b = par.scope.getBinding(o.node.name); return !!b && b.referencePaths.some(r => r.node !== o.node && rawPos(r, depth + 1)); }
          if (['join', 'concat', 'replace', 'padStart', 'padEnd'].includes(pr)) return true;
          return false; }
        return false; }
      if (par.isMemberExpression() || par.isOptionalMemberExpression()) {
        if (par.node.object !== cur.node) return false;
        const pr = par.node.computed ? null : par.node.property.name, call = par.parentPath;
        if (call.isCallExpression() && call.node.callee === par.node && ['slice', 'trim', 'replace', 'padStart', 'toUpperCase', 'toLowerCase', 'concat', 'join', 'filter', 'map'].includes(pr)) {
          if (pr === 'replace' && call.node.arguments[0]?.type === 'RegExpLiteral' && /</.test(call.node.arguments[0].pattern) && />/.test(call.node.arguments[0].pattern)) return false;
          if (pr === 'map') return false;   // map(cb): ناتج الدالة يُفحص بذاته
          cur = call; continue; }
        return false; }   // وصول لخاصية: تُفحص حيث تُطبع
      if (par.isObjectProperty() && par.node.value === cur.node) { const obj = par.parentPath, call = obj.parentPath;
        if (call.isCallExpression() && call.get('callee').isIdentifier()) { const fn = fnOfBinding(call.scope.getBinding(call.node.callee.name)); const i = call.node.arguments.indexOf(obj.node);
          if (fn && i >= 0) return paramNeedsSafe(fn, i); }
        return false; }
      if (par.isReturnStatement() || (par.isArrowFunctionExpression() && par.node.body === cur.node)) {   // ناتج دالة HTML يُعدّ آمنًا عند مناديها، فإرجاع المعامل منها مُخرَج خام
        const fn = par.isReturnStatement() ? par.getFunctionParent() : par; return !!fn && isHtmlFn(fn); }
      if (par.isVariableDeclarator() && par.node.init === cur.node) { if (!par.get('id').isIdentifier()) return false; const b = par.scope.getBinding(par.node.id.name); return !!b && b.referencePaths.some(r => rawPos(r, depth + 1)); }
      if (par.isAssignmentExpression() && par.node.right === cur.node) { const l = par.get('left'); if (!l.isIdentifier()) return false; const b = par.scope.getBinding(l.node.name); return !!b && b.referencePaths.some(r => rawPos(r, depth + 1)); }
      return false; }
  }
  /** هل يصل المعامل رقم i خامًا إلى المُخرَج داخل الدالة؟ (حينها يجب أن يكون الوسيط آمنًا عند كل نداء) */
  function paramNeedsSafe(fn, i) {
    const key = fn.node; let m = reqMemo.get(key); if (!m) { m = new Map(); reqMemo.set(key, m); }
    if (m.has(i)) return m.get(i); m.set(i, false);   // افتراض مؤقت يكسر الدوائر
    const prm = fn.get('params')[i]; let need = true;
    const id = prm && prm.isAssignmentPattern() ? prm.get('left') : prm;
    if (id && id.isIdentifier()) { const b = fn.scope.getBinding(id.node.name); need = !!b && (b.referencePaths.some(r => rawPos(r)) || b.constantViolations.length > 0); }
    else if (prm && (prm.isObjectPattern() || prm.isArrayPattern() || prm.isRestElement())) need = false;   // قيمها غير آمنة أصلًا داخل الدالة (لا تُقبل معاملًا آمنًا)
    else if (!prm) need = false;
    m.set(i, need); return need;
  }
  const argsOk = (call, fn, seen) => call.get('arguments').every((a, i) => !paramNeedsSafe(fn, i) || safe(a, seen));

  function safe(p, seen) {
    const n = p.node; if (!n) return true;
    if (pragmaOf(n)) return true;
    switch (n.type) {
      case 'StringLiteral': case 'NumericLiteral': case 'BooleanLiteral': case 'NullLiteral': case 'RegExpLiteral': return true;
      case 'TemplateLiteral': return p.get('expressions').every(e => safe(e, seen));
      case 'UnaryExpression': case 'UpdateExpression': return true;
      case 'ConditionalExpression': return safe(p.get('consequent'), seen) && safe(p.get('alternate'), seen);
      case 'LogicalExpression': return n.operator === '&&' ? safe(p.get('right'), seen) : safe(p.get('left'), seen) && safe(p.get('right'), seen);
      case 'BinaryExpression': return n.operator === '+' ? safe(p.get('left'), seen) && safe(p.get('right'), seen) : true;
      case 'AssignmentExpression': return safe(p.get('right'), seen);
      case 'ObjectExpression': return p.get('properties').every(pr => pr.isObjectProperty() && safe(pr.get('value'), seen));
      case 'ArrayExpression': return p.get('elements').every(e => safe(e, seen));
      case 'SequenceExpression': return safe(p.get('expressions').at(-1), seen);
      case 'Identifier': {
        if (n.name === 'undefined' || n.name === 'NaN' || n.name === 'Infinity') return true;
        const b = p.scope.getBinding(n.name); if (!b) return false;
        if (SAFE_CONST.has(n.name) && isTop(b)) return true;
        if (declPragma(b)) return true;
        if (b.kind === 'param') { const fnp = b.scope.path, fnm = namedFn(fnp)?.name, ix = fnp.node.params.findIndex(x => x === b.path.node || (x.type === 'AssignmentPattern' && x.left === b.path.node));
          if (fnm && SINKS[fnm] && SINKS[fnm].includes(ix) && isTop(fnp.scope.getBinding(fnm) || b)) return true;   // معامل مصرف: يُفحص وسيطه عند كل نداء
          for (let k = ctx.length - 1; k >= 0; k--) if (ctx[k].has(b)) { const a = ctx[k].get(b); return a ? safe(a, seen) : true; }
          // معامل بسيط لدالة مسمّاة: وسيطه يُفحص عند كل نداء؛ معاملات الدوال المجهولة (map…) ومعاملات التفكيك بيانات غير مثبتة
          const fn = b.scope.path, prm = b.path; const simple = prm.isIdentifier() && fn.node.params.some(x => x === prm.node || (x.type === 'AssignmentPattern' && x.left === prm.node));
          if (simple && fn.parentPath.isCallExpression() && fn.parentPath.node.arguments[0] === fn.node && fn.node.params[1] === prm.node
            && ['map', 'forEach', 'flatMap', 'filter', 'some', 'every'].includes(fn.parentPath.node.callee.property?.name)) return true;   // فهرس العنصر (رقم)
          return simple && !!namedFn(fn) && isHtmlFn(fn); }
        if (seen.has(b)) return true; seen.add(b);
        if (b.path.isVariableDeclarator()) { const init = b.path.get('init'); if (!init.node || isFn(init)) return false;
          if (!b.path.get('id').isIdentifier()) return false;   // تفكيك { a } = … — غير مثبت
          const pushes = b.referencePaths.filter(r => r.parentPath.isMemberExpression({ object: r.node }) && ['push', 'unshift'].includes(r.parentPath.node.property?.name) && r.parentPath.parentPath.isCallExpression());
          return safe(init, seen) && b.constantViolations.every(v => v.isUpdateExpression() || (v.isAssignmentExpression() && safe(v.get('right'), seen)))
            && pushes.every(r => r.parentPath.parentPath.get('arguments').every(x => safe(x, seen))); }
        return false; }
      case 'MemberExpression': case 'OptionalMemberExpression': {
        if (!n.computed && n.property.name === 'length') return true;
        if (!n.computed && n.property.name === 'innerHTML' && p.get('object').isIdentifier()) return true;   // نسخة DOM حي (printScreen) — المتصفح يهرّب عند التسلسل
        const obj = p.get('object');
        if (obj.isIdentifier() && litObjBinding(p, obj.node.name, seen)) return true;
        if (litObj(obj, seen)) return true;
        return false; }
      case 'CallExpression': case 'OptionalCallExpression': {
        const c = p.get('callee');
        if (c.isIdentifier()) { const nm = c.node.name; if (calleeKind(p, nm)) return true;
          if (nm === 'useMemo' && isFn(p.get('arguments.0'))) return returnsOf(p.get('arguments.0')).every(a => safe(a, seen));
          const b = p.scope.getBinding(nm), fn = fnOfBinding(b); if (!fn) return false;
          if (isHtmlFn(fn)) return argsOk(p, fn, seen);
          if (!argsOk(p, fn, seen)) return false;
          if (inProgress.has(fn.node)) return true; inProgress.add(fn.node);
          const mp = new Map(); fn.node.params.forEach((prm, i) => { const id = prm.type === 'AssignmentPattern' ? prm.left : prm; if (id.type === 'Identifier') { const bb = fn.scope.getBinding(id.name); if (bb) mp.set(bb, p.get('arguments')[i] || null); } });
          ctx.push(mp);
          try { return returnsOf(fn).every(a => safe(a, new Set(seen))); } finally { ctx.pop(); inProgress.delete(fn.node); } }
        if (c.isMemberExpression() || c.isOptionalMemberExpression()) {
          const prop = c.node.computed ? null : c.node.property.name, obj = c.get('object');
          if (prop && NUM_METHODS.has(prop)) return true;
          if (obj.isIdentifier({ name: 'Math' })) return true;
          if (prop === 'join' || prop === 'filter' || prop === 'slice' || prop === 'concat') {
            if ((prop === 'concat' || prop === 'join') && !p.get('arguments').every(a => safe(a, seen))) return false;
            if (obj.isCallExpression() && obj.get('callee').isMemberExpression() && !obj.node.callee.computed && ['map', 'flatMap'].includes(obj.node.callee.property.name)) {
              const cb = obj.get('arguments.0'); if (!cb || !cb.node) return false;
              if (cb.isIdentifier()) { const nm = cb.node.name; if (calleeKind(cb, nm)) return true; const fn = fnOfBinding(cb.scope.getBinding(nm)); return !!fn && isHtmlFn(fn) && !paramNeedsSafe(fn, 0) && !paramNeedsSafe(fn, 1); }
              return isFn(cb) && returnsOf(cb).every(a => safe(a, seen)); }
            return safe(obj, seen); }
          if (prop === 'replace') { const a0 = n.arguments[0], a1 = p.get('arguments.1');
            if (a0 && a0.type === 'RegExpLiteral' && /</.test(a0.pattern) && />/.test(a0.pattern)) return true;   // يُسقط < > من النص
            return safe(obj, seen) && !!a1.node && safe(a1, seen); }
          if (['trim', 'padStart', 'toUpperCase', 'toLowerCase', 'repeat'].includes(prop)) return safe(obj, seen);
          return false; }
        if (isFn(c)) return returnsOf(c).every(a => safe(a, seen));   // IIFE
        return false; }
      case 'ParenthesizedExpression': return safe(p.get('expression'), seen);
      default: return false;
    }
  }
  const where = (e) => file + ':' + e.node.loc.start.line + ': ' + src.slice(e.node.start, e.node.end).replace(/\s+/g, ' ').slice(0, 120);
  const report = (e) => hits.push(where(e));
  const checked = new Set();
  const check = (e) => { if (checked.has(e.node)) return; checked.add(e.node); const pg = pragmaOf(e.node); if (pg) { pragmas.push(where(e) + '  ⟵ ' + pg); return; } if (!safe(e, new Set())) report(e); };
  traverse(ast, {
    TemplateLiteral(p) { if (!isHtmlNode(p.node)) return; p.get('expressions').forEach(check); },
    BinaryExpression(p) { if (p.node.operator !== '+' || p.parentPath.isBinaryExpression({ operator: '+' })) return;
      if (pragmaOf(p.node)) { check(p); return; }
      const parts = concatParts(p); if (!parts.some(x => isHtmlNode(x.node))) return;
      parts.forEach(x => { if (!(x.isStringLiteral() || x.isNumericLiteral())) { if (x.isTemplateLiteral()) x.get('expressions').forEach(check); else check(x); } }); },
    CallExpression(p) {   // كل نداء لدالة HTML محلية مسمّاة أو لمصرف HTML: الوسائط التي تصل خامًا للمُخرَج يجب أن تكون آمنة
      const c = p.get('callee');
      if (c.isIdentifier()) { const b = p.scope.getBinding(c.node.name), fn = fnOfBinding(b);
        if (SINKS[c.node.name] && (!b || isTop(b))) { p.get('arguments').forEach((a, i) => { if (SINKS[c.node.name].includes(i)) check(a); }); return; }
        if (fn) { if (isHtmlFn(fn)) p.get('arguments').forEach((a, i) => { if (paramNeedsSafe(fn, i)) check(a); }); return; }   // غير HTML: معاملها غير آمن داخلها فيُبلَّغ حيث يُطبع
        const sk = SINKS[c.node.name]; if (sk && (!b || isTop(b))) p.get('arguments').forEach((a, i) => { if (sk.includes(i)) check(a); }); return; }
      if (c.isMemberExpression() && !c.node.computed && ['write', 'writeln', 'insertAdjacentHTML'].includes(c.node.property.name)) {
        const o = src.slice(c.node.object.start, c.node.object.end); if (/document$/.test(o) || c.node.property.name === 'insertAdjacentHTML') p.get('arguments').slice(-1).forEach(check); } },
    AssignmentExpression(p) { const l = p.get('left'); if (l.isMemberExpression() && !l.node.computed && ['innerHTML', 'outerHTML', 'srcdoc'].includes(l.node.property.name)) check(p.get('right')); },
    JSXAttribute(p) { const nm = p.node.name.name; const v = p.get('value');
      if (nm === 'srcDoc' && v.isJSXExpressionContainer()) check(v.get('expression'));
      if (nm === 'dangerouslySetInnerHTML' && v.isJSXExpressionContainer() && v.get('expression').isObjectExpression()) v.get('expression.properties').forEach(pr => { if (pr.isObjectProperty() && pr.node.key.name === '__html') check(pr.get('value')); }); },
    Identifier(p) {   // دالة مسمّاة تُمرَّر قيمةً (لا تُنادى) ومعاملها يصل خامًا للمُخرَج — لا يمكن فحص وسائطها
      if (!p.isReferencedIdentifier() || p.parentPath.isCallExpression({ callee: p.node }) || p.parentPath.isExportSpecifier()) return;
      const fn = fnOfBinding(p.scope.getBinding(p.node.name)); if (!fn || !isHtmlFn(fn)) return;
      const par = p.parentPath; if (par.isCallExpression() && par.get('callee').isMemberExpression() && ['map', 'flatMap'].includes(par.node.callee.property?.name)) {
        const j = par.parentPath; if (j.isMemberExpression() && j.node.property?.name === 'join') { if (!paramNeedsSafe(fn, 0) && !paramNeedsSafe(fn, 1)) return; } }
      if (fn.node.params.some((_, i) => paramNeedsSafe(fn, i))) report(p); },
  });
  return { hits, pragmas };
}

/** كل ملفات الواجهة التي تبني HTML للطباعة */
export function scanRepo(root) {
  const files = ['App.jsx', ...fs.readdirSync(path.join(root, 'mods')).flatMap(d => fs.readdirSync(path.join(root, 'mods', d)).filter(f => f.endsWith('.jsx')).map(f => 'mods/' + d + '/' + f))];
  const out = { hits: [], pragmas: [] };
  for (const f of files) { const r = scanSource(fs.readFileSync(path.join(root, f), 'utf8'), f); out.hits.push(...r.hits); out.pragmas.push(...r.pragmas); }
  return out;
}
