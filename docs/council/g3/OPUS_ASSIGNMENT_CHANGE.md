# تغيير مقترح: توزيع النموذج الأقوى (opus) — ينتظر موافقة المالك

**الحالة: غير مطبق.** القائمة المقترحة في المراجعة المستقلة (2026-12-03) تُطبَّق «بعد موافقة المالك»، ولم تصل موافقة صريحة على هذا التغيير بعد.

## المقارنة
| الدور | الحالي في G2 | المقترح |
|---|---|---|
| C01 Chief Council Orchestrator | opus | opus |
| C07 Chief Accounting Officer | opus | opus |
| **C12 IFRS and SOCPA Expert** | inherit | **opus** |
| C48 Independent Accounting Validation | opus | opus |
| C17 Chief Security Auditor | opus | opus |
| C18 Red Team Expert | opus | opus |
| C24 Chief ERP Architect | opus | opus |
| C42 Chief AI Architect | opus | opus |
| C47 Chief QA Director | opus | opus |
| C50 Release Approval | opus | opus |
| **C44 Governance and Enterprise Risk** | opus | **inherit** |

الفرق الوحيد: C12 يرتفع، وC44 ينخفض. العدد يبقى 10، فلا أثر على التكلفة الكلية.

## الملفات التي ستتغير عند الموافقة
| الملف | التغيير | من ينفذ |
|---|---|---|
| `.claude/agents/ifrs-socpa-expert.md` | `model: opus` | Claude |
| `.claude/agents/governance-risk.md` | `model: inherit` | Claude |
| `docs/council/COUNCIL_REGISTRY.md` | عمود النموذج للدورين | Claude |
| `.claude/council-policy.json` | حقل `model` للدورين (للعلم؛ لا يؤثر على الفرض) | **المالك يدويًا** (ملف محمي) |

بعد التغيير يجب أن ينجح `framework.test.mjs` (يتحقق من تطابق النموذج بين الملف والسجل).
