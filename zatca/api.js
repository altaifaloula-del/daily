// الاتصال بمنصة «فاتورة» (الإصدار V2): شهادة الامتثال، فحص الامتثال، شهادة الإنتاج، الإبلاغ، الاعتماد
export const ZATCA_BASE = {
  sandbox: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal',
  simulation: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation',
  production: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/core'
};
const basic = (token, secret) => 'Basic ' + Buffer.from(token + ':' + secret).toString('base64');
/** المهلة الافتراضية لكل طلب إلى «فاتورة» (مللي ثانية) — v56.289 */
export const ZATCA_TIMEOUT_MS = 30000;
const FAIL_MSG = {
  timeout: 'انتهت مهلة الاتصال بمنصة «فاتورة» دون رد',
  network: 'تعذّر الاتصال بمنصة «فاتورة» (خطأ شبكة)'
};
const UNKNOWN_MSG = ' — نتيجة الفاتورة لدى الهيئة غير معروفة: تحقّق من حالتها أو أعد إرسال الفاتورة نفسها (نفس UUID والتجزئة)، ولا تُصدر فاتورة جديدة';
/**
 * طلب واحد إلى «فاتورة» بمهلة، بلا أي إعادة محاولة تلقائية.
 *
 * النجاح أو رد الخادم بخطأ HTTP (الشكل القائم دون تغيير):
 *   { status, ok, json, text }   — text فقط حين لا يكون الرد JSON (أول 500 حرف)
 * انتهاء المهلة أو فشل الشبكة (لا يُرمى استثناء):
 *   { status: 0, ok: false, json: null, error: 'timeout'|'network', timeout?: true, message, outcomeUnknown?: true }
 *   - outcomeUnknown: true في مساري الإبلاغ والاعتماد فقط (clearance محدد): لا نعرف هل وصلت الفاتورة
 *     إلى الهيئة وقُبلت أم لا. على المستدعي أن يتحقق من حالتها أو يعيد إرسال **الفاتورة نفسها** بنفس UUID
 *     ونفس التجزئة (invoiceHash)، ولا يُصدر فاتورة جديدة أبدًا (وإلا تكرّرت الفاتورة أو انكسرت سلسلة ICV/PIH).
 *   - status 0 يعني لم يصل رد كامل (يشمل انقطاعًا أثناء قراءة جسم الرد).
 * @param {string} env sandbox | simulation | production
 * @param {string} path
 * @param {{method?:string, body?:object, auth?:{token:string,secret:string}, otp?:string, clearance?:boolean, timeoutMs?:number}} [o]
 */
async function call(env, path, { method = 'POST', body, auth, otp, clearance, timeoutMs } = {}) {
  const h = { 'Accept': 'application/json', 'Accept-Language': 'en', 'Accept-Version': 'V2', 'Content-Type': 'application/json' };
  if (auth) h.Authorization = basic(auth.token, auth.secret);
  if (otp) h.OTP = String(otp);
  if (clearance != null) h['Clearance-Status'] = clearance ? '1' : '0';
  const ms = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : ZATCA_TIMEOUT_MS;
  const fail = (e) => {
    const timeout = !!e && e.name === 'TimeoutError', unknown = clearance != null;
    const out = { status: 0, ok: false, json: null, error: timeout ? 'timeout' : 'network', message: FAIL_MSG[timeout ? 'timeout' : 'network'] + (unknown ? UNKNOWN_MSG : '') };
    if (timeout) out.timeout = true;
    if (unknown) out.outcomeUnknown = true;
    return out;   // لا نُرجع e.message ولا الرابط ولا الترويسات — لا أسرار في النتيجة أو السجل
  };
  try {
    const r = await fetch(ZATCA_BASE[env] + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { }
    return { status: r.status, ok: r.ok, json, text: json ? undefined : text.slice(0, 500) };
  } catch (e) { return fail(e); }
}
/** شهادة الامتثال (CCSID): تُطلب بالرمز المؤقت من بوابة «فاتورة» ← { binarySecurityToken, secret, requestID } */
export const complianceCsid = (env, csrPem, otp, o = {}) => call(env, '/compliance', { body: { csr: Buffer.from(csrPem).toString('base64') }, otp, timeoutMs: o.timeoutMs });
/** فحص امتثال فاتورة بالشهادة التجريبية */
export const complianceCheck = (env, auth, inv, o = {}) => call(env, '/compliance/invoices', { auth, timeoutMs: o.timeoutMs, body: { invoiceHash: inv.hash, uuid: inv.uuid, invoice: Buffer.from(inv.xml).toString('base64') } });
/** شهادة الإنتاج (PCSID) بعد اجتياز فحوص الامتثال */
export const productionCsid = (env, auth, requestID, o = {}) => call(env, '/production/csids', { auth, timeoutMs: o.timeoutMs, body: { compliance_request_id: String(requestID) } });
/** إبلاغ فاتورة مبسّطة (خلال 24 ساعة). عند outcomeUnknown: لا إعادة محاولة تلقائية ولا فاتورة جديدة — تحقّق أو أعد إرسال نفس UUID والتجزئة */
export const reportInvoice = (env, auth, inv, o = {}) => call(env, '/invoices/reporting/single', { auth, clearance: false, timeoutMs: o.timeoutMs, body: { invoiceHash: inv.hash, uuid: inv.uuid, invoice: Buffer.from(inv.xml).toString('base64') } });
/** اعتماد فاتورة ضريبية (قبل تسليمها للمشتري). عند outcomeUnknown: لا إعادة محاولة تلقائية ولا فاتورة جديدة — تحقّق أو أعد إرسال نفس UUID والتجزئة */
export const clearInvoice = (env, auth, inv, o = {}) => call(env, '/invoices/clearance/single', { auth, clearance: true, timeoutMs: o.timeoutMs, body: { invoiceHash: inv.hash, uuid: inv.uuid, invoice: Buffer.from(inv.xml).toString('base64') } });
/** الشهادة (نص base64 لـ DER) من binarySecurityToken */
export const certFromToken = (token) => Buffer.from(token, 'base64').toString('utf8');
