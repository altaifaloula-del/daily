/* ربط شكوى العميل (QR) بمهمة موظف — منطق نقي بلا React ولا تخزين. معطّل افتراضيًا: org.qrTasks.on
   • لا قيود محاسبية ولا مجموعة جديدة: المهمة تُحفظ في taskAssignments القائمة بحقل إضافي complaintId.
   • نص تعليق العميل ورقم فاتورته لا يُنسخان إلى المهمة (تُعرض على جهاز الفرع المشترك) — رقم الشكوى والبنود المتدنية فقط. */
export const qrTaskOn = (org) => !!(org && org.qrTasks && org.qrTasks.on);

/* الصلاحية نفسها في «تكليف فردي» (mods/hr/Tasks.jsx): مدير الفرع وأدوار المركز — لا العرض فقط */
export const qrTaskCan = (me, roles) => {
  const r = (me && roles && roles[me.role]) || null;
  return !!r && !r.readOnly && (me.role === 'branch_manager' || r.scope === 'all');
};

export const qrTaskNo = (c) => String((c && c.id) || '').slice(0, 6).toUpperCase();
export const qrTasksOf = (tasks, complaintId) => (tasks || []).filter(t => t && complaintId && t.complaintId === complaintId);
export const qrTaskEmps = (org, branchId) => ((org && org.employees) || []).filter(e => e && branchId && e.isActive !== false && e.branchId === branchId);

/* البنود التي قيّمها العميل 1 أو 2 — items: [{ key, label }] */
export const qrTaskLow = (c, items) => (items || []).filter(i => { const n = Number(c && c.ratings && c.ratings[i.key]) || 0; return n > 0 && n <= 2; }).map(i => i.label);

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

/* يبني على أحدث نسخة (d) داخل الحفظ. يعيد { next, rec } أو { err } — ولا يغيّر المدخل */
export function qrTaskApply(org, d, c, f, me, roles, x) {
  if (!qrTaskOn(org)) return { err: 'الميزة غير مفعّلة' };
  if (!qrTaskCan(me, roles)) return { err: 'لا تملك صلاحية تكليف الموظفين' };
  if (!c || !c.id || !c.branchId) return { err: 'الشكوى غير صالحة' };
  if (c.status === 'resolved') return { err: 'الشكوى محلولة' };
  if (me.role === 'branch_manager' && me.branchId && me.branchId !== c.branchId) return { err: 'الشكوى تخص فرعًا آخر' };
  const emp = qrTaskEmps(org, c.branchId).find(e => e.id === f.empId);
  if (!emp) return { err: 'اختر موظفًا نشطًا من فرع الشكوى' };
  const title = String(f.title || '').trim().slice(0, 120);
  if (!title) return { err: 'عنوان المهمة مطلوب' };
  if (!isDay(f.dueDate)) return { err: 'تاريخ الاستحقاق غير صالح' };
  if (f.dueDate < x.today) return { err: 'تاريخ الاستحقاق في الماضي' };
  const open = qrTasksOf(d.taskAssignments, c.id).find(t => t.status !== 'done');
  if (open) return { err: 'لهذه الشكوى مهمة مفتوحة لدى ' + open.employeeName };
  const rec = { id: x.id, branchId: c.branchId, employeeId: emp.id, employeeName: emp.name, title, note: String(f.note || '').trim().slice(0, 300),
    dueDate: f.dueDate, priority: f.priority === 'high' ? 'high' : 'normal', status: 'open', complaintId: c.id,
    createdAt: x.at, createdBy: me.id, createdByName: me.name };
  return { rec, next: { ...d, taskAssignments: [rec, ...(d.taskAssignments || [])] } };
}
