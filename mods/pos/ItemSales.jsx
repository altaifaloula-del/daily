/* v56.371 — «مبيعات الأصناف» (طلب المالك 2026-12-19: «تقرير عن كل صنف مباع من نقطة البيع» + «في المبيعات عند استعراض تقارير مبيعات المنتجات»).
   لا محرك جديد: يعرض تقرير «ربحية الأصناف والفروع» القائم (profitMatrix من فواتير نقطة البيع الفعلية) بالأرقام نفسها،
   واسم الصنف يفتح «استعراض المنتجات» على المنتج. قراءة فقط، ويظهر مع المفتاح org.uiCfg.prodBrowse وحده. */
import React, { useState, Suspense, lazy } from 'react';
// lazy: mod-acct must stay out of the offline POS shell (tests/chunk-order-159)
const ProfitMatrix = lazy(() => import('../acct/ProfitMatrix.jsx').then(m => ({ default: m.ProfitMatrix })));
import { ProductBrowser } from '../ui/ProductBrowser.jsx';

export function ItemSales({ org, ops, myBranches, branchId = '', showCost = false, ctx = 'sales' }) {
  const [pid, setPid] = useState('');
  return (<div className="grid" style={{ gap: 10 }} data-itemsales>
    <div className="note" style={{ fontSize: 12.5 }}>كل صنف بيع من فواتير نقطة البيع: الكمية والإيراد الصافي بعد الخصومات وقبل الضريبة، ومرتجعات نقطة البيع مطروحة. اضغط اسم الصنف لاستعراضه.</div>
    {showCost && <div className="pbx-dim" style={{ fontSize: 12 }}>التكلفة والهامش تظهر حين تُعرف تكلفة الصنف (وصفته ومتوسط تكلفة مكوّناته).</div>}
    <Suspense fallback={<div className="pbx-dim">…</div>}><ProfitMatrix org={org} ops={ops} myBranches={myBranches} onPick={setPid} withRet showCost={showCost} /></Suspense>
    {pid && <ProductBrowser org={org} ops={ops} ctx={ctx} branchId={branchId} showCost={showCost} focusId={pid} onClose={() => setPid('')} />}
  </div>);
}
