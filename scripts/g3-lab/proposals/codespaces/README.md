# مقترح Codespaces لمعالجة B2 — للدراسة فقط، غير مفعّل

**لم يُنشأ `.devcontainer/` في جذر المستودع**، فلا يتأثر أي Codespace يُفتح الآن. هذا المجلد وصف للمطلوب، ويُحوَّل إلى إعداد فعلي فقط بقرار المالك بعد تجربة واحدة مثبتة.
الدليل الكامل: `governance/G0/G0_OWNER_EXECUTION_PACK/02_B2_MANAGED_SETTINGS.md`.

## المطلوب من الإعداد (وقت البناء، بصلاحية الجذر)
1. نسخ `.claude/hooks/council-guard.mjs` و`.claude/council-policy.json` إلى `/opt/muktasab-guard/.claude/` بالترتيب نفسه، مالكها root.
2. إنشاء `/opt/muktasab-guard/.council-ledger/` قابلًا لكتابة مستخدم التشغيل وحده.
3. كتابة `/etc/claude-code/managed-settings.json` (السياسة في الدليل §3) مالكها root بصلاحية 0644.
4. **إزالة `sudo` عن مستخدم التشغيل**، والتحقق: `sudo -n true; echo $?` ≠ 0.
5. تثبيت Node ≥ 22.

## غير مثبت (يُثبت في تجربة واحدة)
- إمكانية إزالة `sudo` في Codespaces دون كسر البيئة.
- إصدار Node المتاح.
- تسجيل الدخول إلى Claude Code باشتراك المالك داخل Codespace.
- أن رمز `GITHUB_TOKEN` داخل Codespace يملك صلاحية الدفع إلى المستودع: **خطر** — ضابطه حماية `main` (RK-01) وأن الحارس يمنع وكلاء المجلس من `git push`.

## التكلفة
ضمن الحصة المجانية للحساب الشخصي، بشرط عدم إضافة وسيلة دفع.
