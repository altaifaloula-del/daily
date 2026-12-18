import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const js=(await build({entryPoints:['tools/ifrs2027/demo.mjs'],bundle:true,minify:true,write:false})).outputFiles[0].text;
const hash=createHash('sha256').update(js).digest('base64');
await writeFile(process.argv[2]||'ifrs-preview.html',`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>مراقبة المعايير ٢٠٢٧</title>
<style>body{font:16px/1.7 system-ui;background:#f1f5f6;color:#15374a;max-width:920px;margin:auto;padding:4vw}header{background:#103548;color:white;padding:24px;border-radius:16px}h1{margin:0;font-size:1.7rem}section{display:flex;gap:12px;flex-wrap:wrap;margin-top:20px}label{flex:1;min-width:140px}select{display:block;padding:10px;width:100%;font:inherit;color:inherit;border:1px solid #71949c;border-radius:8px;background:white}h2{font-size:1.2rem;color:#02675c;margin-top:26px}div{overflow:auto;border-radius:10px}table{width:100%;border-collapse:collapse;background:white;text-align:right;font-variant-numeric:tabular-nums}td,th{padding:10px;border-bottom:1px solid #deebed}th{background:#d6e9e7}p{margin:6px 0}</style>
<header>مختبر السياسات المالية · 2027<h1>مركز مراقبة المعايير المحاسبية</h1>بيانات افتراضية بالريال · لا حفظ ولا ترحيل ولا اعتماد رسمي</header>
<section><label>المنصة<select id="p"><option value="mutawazin">متوازن</option><option value="muktasab">مكتسب</option></select></label>
<label>الإطار<select id="f"><option value="full">الكاملة</option><option value="sme">الصغيرة والمتوسطة</option></select></label>
<label>عينة النشاط<select id="a"><option value="trade">تجارة</option><option value="restaurant">مطعم</option><option value="branch">فرع تجاري</option><option value="hall">قاعة مناسبات</option></select></label>
<label>فترة يناير–ديسمبر<select id="y"><option>2026</option><option>2027</option></select></label></section>
<main id="out" aria-live="polite"></main><script>${js}</script></html>`);
