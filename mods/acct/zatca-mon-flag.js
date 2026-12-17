// v56.343 — مفتاح شاشة متابعة فواتير «فاتورة»: مطفأ ما لم يكن org.zatcaMon.on === true حرفيًا
export const zatcaMonEnabled = (org) => !!(org && org.zatcaMon && org.zatcaMon.on === true);
