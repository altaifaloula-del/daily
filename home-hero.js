/* v56.332 — رأس الرئيسية الجديد (طلب المالك 2026-12-16): «لوحة البيانات» ترتفع إلى أعلى الرئيسية مندمجةً مع التحية والتاريخ
   (ميلادي وهجري)، والبحث يصغر إلى زر بجوار «مهامي»، و«/» يبحث في الصفحة نفسها دون خانة ظاهرة.
   عرض فقط: لا كتابة ولا قيد ولا صلاحية. يعمل في واجهة مُتوازن (v3) للجميع، ويُطفأ للمنشأة بـ org.uiCfg.homeHero=false فيعود الرأس السابق. */

/** مفعّل ما لم تُطفئه المنشأة صراحة */
export const homeHeroOn = (org) => !(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.homeHero === false);

/** التاريخ الميلادي (مع اليوم) والهجري (تقويم أم القرى الرسمي في المملكة) بأرقام لاتينية — '' عند تعذّر التقويم في المتصفح */
export function homeDates(d, en) {
  const at = d instanceof Date ? d : new Date(d);
  const fmt = (loc, o) => { try { return at.toLocaleDateString(loc, o); } catch { return ''; } };
  const greg = fmt(en ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  let hijri = fmt(en ? 'en-GB-u-ca-islamic-umalqura-nu-latn' : 'ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  // متصفح بلا تقويم أم القرى يعيد التاريخ الميلادي نفسه — لا نعرضه مرتين باسم «هجري»
  if (!/(هـ|AH)/.test(hijri)) hijri = '';
  return { greg, hijri };
}

/** هل يفتح هذا المفتاح البحث داخل الصفحة؟ «/» وحده، خارج حقول الكتابة، وبلا نافذة مفتوحة فوق الرئيسية */
export function homeSlashKey(e, typing, blocked) {
  if (!e || e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return false;
  return !typing && !blocked;
}
