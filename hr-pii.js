// v56.236 — حجب بيانات الموظفين الحساسة (قرار المالك 2026-12-13) — المرحلة H1: النموذج والدوال النقية فقط.
//   كل عنصر حساس صلاحية مستقلة تُمنح لأي دور مركزي، ويُحفظ في مستند مستقل platform/rms8_hrp_<عنصر>
//   (قواعد الحماية تحجب المستند كاملًا ولا تحجب جزءًا منه). صلاحيات الأدوار في platform/hrperm يكتبها مسؤول النظام وحده.
//   البطاقة المختصرة الباقية في مستند المنشأة: الاسم والرمز والفرع والمسمى والقسم والحالة وتاريخ انتهاء الخدمة
//   وتواريخ انتهاء المستندات (بلا أرقام ولا صور). الميزة مطفأة افتراضيًا (org.hrPii.on) — بلا تفعيل لا يتغير شيء.

export const HRP_ELS = ['id', 'iban', 'sal', 'mob', 'nat'];

// حقول بطاقة الموظف لكل عنصر. «id» يضم كذلك رقم المستند وصورته من كل مستند مرفق (docs[].number / docs[].file).
export const HRP_FIELDS = {
  id: ['idNumber', 'iqamaNo', 'nationalId', 'needsHealth'],
  iban: ['iban', 'bankName'],
  sal: ['baseSalary', 'housingAllowance', 'transportAllowance', 'otherAllowance', 'gosiSubject', 'gosiSystem', 'gosiWage', 'ticketValue', 'ticketMonths'],
  mob: ['phone'],
  nat: ['nationality']
};
const DOC_FIELDS = ['number', 'file'];

export const HRP_LABEL = {
  id: { ar: 'الهوية والمستندات (الأرقام والصور)', en: 'ID & documents (numbers, images)' },
  iban: { ar: 'الآيبان والبنك', en: 'IBAN & bank' },
  sal: { ar: 'الرواتب والبدلات والتأمينات', en: 'Salaries, allowances & GOSI' },
  mob: { ar: 'الجوال', en: 'Mobile' },
  nat: { ar: 'الجنسية', en: 'Nationality' }
};

// الأدوار التي يجوز منحها الصلاحية: الأدوار المركزية وحدها (الدور الفرعي لا يقرأ مستند المنشأة أصلًا اليوم) — مسؤول النظام يملكها كلها.
export const HRP_ROLES = ['general_management', 'finance_department', 'head_office', 'accountant', 'accountant_view', 'cost_controller'];

export const hrpDocId = el => 'rms8_hrp_' + el;
export const hrpOn = org => !!(org && org.hrPii && org.hrPii.on === true);

// العناصر الممنوحة لدور: مسؤول النظام كلها؛ غيره من platform/hrperm {roles:{role:[el]}}
export function hrpElsFor(perm, role, isAdmin) {
  if (isAdmin) return HRP_ELS.slice();
  const l = perm && perm.roles && Array.isArray(perm.roles[role]) ? perm.roles[role] : [];
  return HRP_ELS.filter(e => l.includes(e) && HRP_ROLES.includes(role));
}

// تنظيف مستند الصلاحيات قبل الحفظ: أدوار مسموحة وعناصر معروفة فقط، بلا تكرار
export function hrpPermClean(roles) {
  const out = {};
  for (const r of HRP_ROLES) {
    const l = roles && Array.isArray(roles[r]) ? HRP_ELS.filter(e => roles[r].includes(e)) : [];
    if (l.length) out[r] = l;
  }
  return out;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// فصل: يعيد البطاقات المختصرة + أجزاء كل عنصر {el: {empId: {...حقول}}}. لا يغيّر المدخلات.
export function hrpSplit(employees) {
  const parts = Object.fromEntries(HRP_ELS.map(e => [e, {}]));
  const short = (employees || []).map(emp => {
    if (!emp || !emp.id) return emp;
    const s = { ...emp };
    for (const el of HRP_ELS) {
      const p = {};
      for (const f of HRP_FIELDS[el]) if (has(s, f)) { p[f] = s[f]; delete s[f]; }
      if (el === 'id' && Array.isArray(emp.docs)) {
        const dd = {};
        s.docs = emp.docs.map(d => {
          if (!d || !d.id) return d;
          const x = { ...d }; const dp = {};
          for (const f of DOC_FIELDS) if (has(x, f)) { dp[f] = x[f]; delete x[f]; }
          if (Object.keys(dp).length) dd[d.id] = dp;
          return x;
        });
        if (Object.keys(dd).length) p.docs = dd;
      }
      if (Object.keys(p).length) parts[el][emp.id] = p;
    }
    return s;
  });
  return { short, parts };
}

// دمج: يعيد البطاقات كاملة بما توفر من أجزاء (العنصر غير الممنوح يبقى غائبًا). لا يغيّر المدخلات.
export function hrpMerge(short, parts) {
  const P = parts || {};
  return (short || []).map(emp => {
    if (!emp || !emp.id) return emp;
    let e = emp;
    for (const el of HRP_ELS) {
      const p = P[el] && P[el][emp.id];
      if (!p) continue;
      const { docs, ...flat } = p;
      e = { ...e, ...flat };
      if (el === 'id' && docs && Array.isArray(e.docs)) e = { ...e, docs: e.docs.map(d => (d && docs[d.id]) ? { ...d, ...docs[d.id] } : d) };
    }
    return e;
  });
}

// هل حمّل هذا الجهاز ما يلزم لحساب الرواتب وترحيلها؟ (الرواتب + الجنسية، لأن نسب التأمينات تعتمد على الجنسية)
//   الميزة مطفأة ⇒ دائمًا نعم (كما كان).
export function hrpPayrollReady(org, loaded) {
  if (!hrpOn(org)) return true;
  const l = loaded || [];
  return l.includes('sal') && l.includes('nat');
}

// الآيبان مقنّعًا: أول 4 وآخر 4
export function maskIban(v) {
  const s = String(v || '').replace(/\s+/g, '');
  if (s.length <= 8) return s ? s.slice(0, 2) + '••' : '';
  return s.slice(0, 4) + '•'.repeat(Math.min(12, s.length - 8)) + s.slice(-4);
}
