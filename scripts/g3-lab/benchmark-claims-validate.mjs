#!/usr/bin/env node
/**
 * مدقق سجل ادعاءات المقارنة مع SAP وOdoo والأنظمة العالمية (فجوة C47، توجيه الجاهزية — رابعًا).
 * node scripts/g3-lab/benchmark-claims-validate.mjs [docs/council/benchmark/CLAIMS_REGISTER.json]
 * يفشل (رمز 1) عند أي ادعاء ناقص المصدر أو الإصدار أو تاريخ الاطلاع، أو يخلط خارطة الطريق بالخصائص الفعلية،
 * أو يراجعه كاتبه نفسه. لا يتصل بالشبكة: لا يتحقق من محتوى الصفحات (ذلك عمل المراجع المستقل).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STATUS = ['current_feature', 'roadmap', 'deprecated', 'not_found'];
export const REVIEW = ['pending', 'confirmed', 'disputed'];
export const OFFICIAL = {
  'SAP S/4HANA': ['help.sap.com', 'www.sap.com', 'community.sap.com', 'me.sap.com'],
  'SAP Business One': ['help.sap.com', 'www.sap.com'],
  'Odoo': ['www.odoo.com', 'github.com'],
  'Oracle NetSuite': ['docs.oracle.com', 'www.netsuite.com'],
  'Microsoft Dynamics 365': ['learn.microsoft.com'],
  'Foodics': ['www.foodics.com', 'help.foodics.com'],
  'Qoyod': ['www.qoyod.com'],
  'Daftra': ['www.daftra.com', 'docs.daftra.com'],
  'Zoho Books': ['www.zoho.com'],
};
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const REF = /^([\w./-]+:\d+(-\d+)?|absent)$/;

export function validateClaim(c, today = new Date().toISOString().slice(0, 10)) {
  const e = [];
  const req = ['id', 'system', 'edition', 'version', 'claim_ar', 'source_url', 'access_date', 'status', 'muktasab_ref', 'muktasab_status', 'author', 'reviewer', 'review_status'];
  for (const k of req) if (c[k] === undefined || c[k] === '') e.push('حقل ناقص: ' + k);
  if (e.length) return e;
  if (!OFFICIAL[c.system]) e.push('نظام غير مسجل: ' + c.system);
  let host = '';
  try { const u = new URL(c.source_url); host = u.hostname; if (u.protocol !== 'https:') e.push('المصدر ليس https'); } catch { e.push('رابط مصدر غير صالح'); }
  if (OFFICIAL[c.system] && host && !OFFICIAL[c.system].includes(host)) e.push(`مصدر غير رسمي لـ ${c.system}: ${host}`);
  if (/^(latest|current|any|n\/a|-)$/i.test(String(c.version).trim())) e.push('الإصدار يجب أن يكون محددًا لا «الأحدث»');
  if (!ISO.test(c.access_date) || c.access_date > today) e.push('تاريخ اطلاع غير صالح أو في المستقبل');
  if (!STATUS.includes(c.status)) e.push('حالة غير صالحة: ' + c.status);
  if (c.status === 'roadmap' && !c.roadmap_note) e.push('خارطة طريق بلا roadmap_note (التاريخ أو الإصدار المعلن)');
  if (c.status === 'roadmap' && c.counts_as_present === true) e.push('خارطة الطريق لا تُحسب خاصية فعلية');
  if (!REF.test(c.muktasab_ref)) e.push('مرجع مكتسب يجب أن يكون ملف:سطر أو absent');
  if (!['present', 'partial', 'absent'].includes(c.muktasab_status)) e.push('muktasab_status غير صالح');
  if (c.muktasab_status !== 'absent' && c.muktasab_ref === 'absent') e.push('حالة مكتسب موجودة بلا مرجع ملف:سطر');
  if (!REVIEW.includes(c.review_status)) e.push('حالة مراجعة غير صالحة');
  if (c.author === c.reviewer) e.push('المراجع هو الكاتب نفسه (لا اعتماد ذاتي)');
  if (c.review_status !== 'pending') {
    if (!ISO.test(c.review_date || '') || c.review_date < c.access_date || c.review_date > today) e.push('تاريخ المراجعة مفقود أو قبل الاطلاع');
    if (c.review_status === 'confirmed' && !c.reviewer_access_date) e.push('تأكيد بلا تاريخ اطلاع المراجع على المصدر');
  }
  if (c.claim_ar && c.claim_ar.split(/\s+/).length > 60) e.push('نص الادعاء طويل: يُكتب بإيجاز وبصياغة المراجع لا نقلًا');
  return e;
}

export function validateRegister(list, today) {
  if (!Array.isArray(list)) return [['السجل', ['ليس مصفوفة']]];
  const out = []; const seen = new Set();
  for (const c of list) {
    const e = validateClaim(c, today);
    if (seen.has(c.id)) e.push('معرّف مكرر'); seen.add(c.id);
    if (e.length) out.push([c.id || '?', e]);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const f = process.argv[2] || path.join(ROOT, 'docs/council/benchmark/CLAIMS_REGISTER.json');
  const list = JSON.parse(fs.readFileSync(f, 'utf8'));
  const bad = validateRegister(list);
  const n = list.length, conf = list.filter((c) => c.review_status === 'confirmed').length;
  console.log(`ادعاءات: ${n} — مؤكدة بمراجعة مستقلة: ${conf} — بها أخطاء: ${bad.length}`);
  for (const [id, e] of bad) console.log(`✗ ${id}: ${e.join('؛ ')}`);
  process.exit(bad.length ? 1 : 0);
}
