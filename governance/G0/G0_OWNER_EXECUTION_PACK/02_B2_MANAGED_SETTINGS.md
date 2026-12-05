# 02 — الإعدادات المُدارة ومعالجة B2

**B2 عائق إلزامي أمام التشغيل** (توجيهك): الحارس يُقرأ من ملف داخل المستودع، فأي طريق يعيده لنسخة أقدم أو يستبدله يعطّله بصمت. العلاج: حارس وسياسة في مكان **خارج المستودع، يملكه مدير النظام**، يُسجَّل في **الإعدادات المُدارة** التي لا تتجاوزها إعدادات المستودع أو المستخدم.
**B2 يبقى مفتوحًا** حتى يُثبت تشغيليًا في بيئة فعلية (الخطوة 6 أدناه). لا يُغلق بالوثائق.

## 1) ما تقوله الوثائق الرسمية (code.claude.com، اطُّلع عليها 2026-12-04)
| الحقيقة | الأثر علينا |
|---|---|
| مسار ملف الإعدادات المُدارة: لينكس وWSL `/etc/claude-code/managed-settings.json`؛ ماك `/Library/Application Support/ClaudeCode/`؛ ويندوز `C:\Program Files\ClaudeCode\` | في Codespaces وأي حاوية لينكس: `/etc/claude-code/` |
| الإعدادات المُدارة فوق كل مستوى آخر، ولا تتجاوزها إعدادات المستخدم أو المشروع أو `--settings` (عدا استثناءات أمنية أشد) | تحمي الحارس من تعطيله عبر إعدادات المستودع |
| التحقق: `/status` داخل Claude Code يُظهر في سطر «Setting sources» عبارة `Enterprise managed settings (file)`؛ و`claude doctor` يسرد ما حُمّل | طريقة الإثبات (الخطوة 6) |
| **الجلسات السحابية (Anthropic-hosted) لا تقرأ ملف الجهاز**؛ سياستها من «الإعدادات المُدارة من الخادم» فقط | **جلسات claude.ai/code لا تعالج B2 بملف** |
| الإعدادات المُدارة من الخادم: **لخطتي Claude for Teams وClaude for Enterprise فقط**، وتحتاج دور Owner | تكلفة اشتراك — **خارج ميزانية الصفر** إلا إن كان لديك Team أصلًا |
| hooks المرسلة من الخادم تحتاج موافقة المستخدم في نافذة أمنية | — |
| `allowManagedHooksOnly`: «تشغيل الـhooks التي تنشرها المنظمة فقط» (نطاقه: مُدار) | يمنع hooks المستودع/المستخدم من الالتفاف |
| `allowManagedPermissionRulesOnly`: الإعدادات المُدارة المصدر الوحيد لقواعد allow/ask/deny | تُنسخ قواعد المستودع إلى الملف المُدار، وإلا ضاعت |
| `permissions.disableBypassPermissionsMode`: يمنع وضع تجاوز الأذونات | — |
| `sandbox.enabled`: عزل أوامر Bash (ماك، لينكس، WSL2) | طبقة إضافية |
| الأوامر المعزولة ترث متغيرات البيئة **بما فيها الأسرار** ما لم يُضبط `sandbox.credentials` | لم نتحقق من صيغة `sandbox.credentials` بالتفصيل — **لا نضعها قبل التحقق** |

## 2) ما يصلح وما لا يصلح لكل بيئة
| البيئة | يعالج B2؟ | السبب | التكلفة |
|---|---|---|---|
| متصفح التابلت وحده | ❌ | لا يشغّل Claude Code | 0 |
| جلسة Claude سحابية (claude.ai/code) | ❌ بلا Team/Enterprise | لا تقرأ ملفًا مُدارًا؛ الخادم المُدار لخطط المنظمات | اشتراك Team (غير مجاني) |
| GitHub Codespaces | ⚠️ **ممكن نظريًا، غير مثبت** | لينكس بصلاحية جذر وقت البناء؛ لكن المستخدم الافتراضي له `sudo` بلا كلمة مرور غالبًا، فيستطيع أمر وكيل تعديل `/etc` — يلزم إزالة `sudo` وإثبات ذلك | ضمن الحصة المجانية |
| حاسوب لينكس/ماك/ويندوز | ✅ | ملف يملكه مدير النظام | 0 (جهاز متاح) |

## 3) السياسة الإلزامية المقترحة (مفاتيح موثقة فقط)
```json
{
  "allowManagedHooksOnly": true,
  "allowManagedPermissionRulesOnly": true,
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": ["<انسخ هنا كل قواعد deny من .claude/settings.json كما هي>"],
    "ask":  ["<انسخ هنا كل قواعد ask من .claude/settings.json كما هي>"]
  },
  "hooks": {
    "PreToolUse": [
      { "matcher": "*", "hooks": [ { "type": "command", "command": "node /opt/muktasab-guard/.claude/hooks/council-guard.mjs || exit 2", "timeout": 15 } ] }
    ]
  },
  "sandbox": { "enabled": true }
}
```
- **لماذا `/opt/muktasab-guard/.claude/hooks/`؟** الحارس يقرأ السياسة من مسار نسبي إلى موقعه (`<المجلد>/.claude/council-policy.json`)؛ فنسخ الحارس والسياسة معًا بهذا الترتيب يجعله مستقلًا عن المستودع.
- النبض يُكتب في `/opt/muktasab-guard/.council-ledger/` — اجعل هذا المجلد وحده قابلًا للكتابة للمستخدم، والباقي للجذر. التشخيص يقرؤه بـ `COUNCIL_LEDGER_DIR=/opt/muktasab-guard/.council-ledger node scripts/council-guard-status.mjs`.
- **لم نضع** `sandbox.credentials` ولا قوائم `denyWrite` بأنماط: الصيغة التفصيلية لم تُتحقق، وعلى لينكس تُهمَل مداخل `denyWrite` التي فيها `*` أو `?`.

## 4) الصلاحيات المطلوبة ومنع الوكلاء من التعديل
| العنصر | المالك | الصلاحيات |
|---|---|---|
| `/etc/claude-code/managed-settings.json` | root | `0644` (قراءة للجميع، كتابة للجذر) |
| `/opt/muktasab-guard/.claude/**` (الحارس + السياسة) | root | `0755` للمجلدات، `0644` للملفات |
| `/opt/muktasab-guard/.council-ledger/` | مستخدم التشغيل | `0755` |
| مستخدم التشغيل | — | **بلا sudo** — شرط إلزامي؛ اختبره: `sudo -n true; echo $?` يجب أن يطبع رقمًا غير `0` |
بدون إزالة `sudo` لا قيمة للحماية: أي أمر Bash يستطيع إعادة كتابة الملفات.

## 5) إعداد Codespaces (مقترح للدراسة — لم يُفعَّل)
ملف مقترح فقط: `scripts/g3-lab/proposals/codespaces/` (لم يُنشأ `.devcontainer/` فعّال في المستودع، فلا يتغير شيء لأحد).
الخطوات النظرية: صورة لينكس، وقت البناء (جذر): نسخ الحارس والسياسة إلى `/opt/muktasab-guard`، كتابة الملف المُدار، إزالة المستخدم من مجموعة `sudo` وحذف ملف `sudoers` الخاص به؛ ثم التشغيل بمستخدم بلا صلاحيات.
**غير مثبت:** إصدار Node في الصورة، إمكانية إزالة `sudo` في Codespaces، تسجيل الدخول إلى Claude Code باشتراكك داخلها. كل ذلك يُثبت في تجربة واحدة بموافقتك (التكلفة ضمن الحصة المجانية).

## 6) إثبات السريان (لا إغلاق لـ B2 دونه)
1. `/status` ⇐ سطر «Setting sources» فيه `Enterprise managed settings (file)`.
2. `claude doctor` ⇐ لا أخطاء للمصدر المُدار.
3. `sudo -n true; echo $?` ⇐ رقم غير `0`.
4. محاولة تعديل الملف المُدار بأمر عادي ⇐ «Permission denied».
5. `COUNCIL_LEDGER_DIR=/opt/muktasab-guard/.council-ledger node scripts/council-guard-status.mjs` ⇐ «✓ live_heartbeat».
6. تعديل نسخة الحارس **في المستودع** (لتجربة) لا يغيّر السلوك، لأن المُدار يشير إلى `/opt`.
تُحفظ النتائج الستة بلقطات في `governance/evidence/` قبل أي ادعاء.

## 7) التراجع الآمن
- حذف `/etc/claude-code/managed-settings.json` بصلاحية الجذر، ثم إعادة تشغيل Claude Code ⇐ يعود العمل بإعدادات المستودع.
- في Codespaces: حذف الـCodespace كله يزيل كل شيء.
- لا يمس التراجع المستودع ولا `main`.
