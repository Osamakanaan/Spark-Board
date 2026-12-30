/**
 * Fills the local D1 (the one `npm run dev:api` uses) with a demo team, projects and tasks.
 * Run through `npm run db:reset`. Never touches the remote database.
 */
import { getPlatformProxy } from 'wrangler'
import { categories, checklistItems, comments, deadlineMoves, projects, subscriptionPayments, subscriptions, taskMembers, tasks, users } from '../db/schema'
import { addDays, toDay } from '../shared/dates'
import { getDb } from '../worker/db'
import type { Bindings } from '../worker/env'
import { hashPassword } from '../worker/password'

export const DEV_PASSWORD = 'spark-dev-2026'

const today = toDay(new Date())
const d = (n: number) => addDays(today, n)
const ago = (days: number) => Date.now() - days * 86_400_000

const proxy = await getPlatformProxy<Bindings>({ persist: true })
const db = getDb(proxy.env.DB)
const hash = await hashPassword(DEV_PASSWORD)

await db.insert(users).values([
  { id: 'u-osama', email: 'osama@sparklight.test', name: 'أسامة', passwordHash: hash, role: 'admin', color: '#ff7a1a', lang: 'ar' },
  { id: 'u-lina', email: 'lina@sparklight.test', name: 'لينا', passwordHash: hash, color: '#e2508f', lang: 'ar' },
  { id: 'u-omar', email: 'omar@sparklight.test', name: 'عمر', passwordHash: hash, color: '#4f7df0', lang: 'ar' },
  { id: 'u-sara', email: 'sara@sparklight.test', name: 'سارة', passwordHash: hash, color: '#22b07a', lang: 'en' },
  { id: 'u-kareem', email: 'kareem@sparklight.test', name: 'كريم', passwordHash: hash, color: '#8a63f0', lang: 'ar' },
])
await db.insert(categories).values([
  { id: 'c-dev', name: 'التطوير', tone: 'blue', position: 0 },
  { id: 'c-social', name: 'السوشال ميديا', tone: 'pink', position: 1 },
  { id: 'c-mkt', name: 'التسويق', tone: 'orange', position: 2 },
  { id: 'c-gfx', name: 'التصميم الجرافيكي', tone: 'violet', position: 3 },
])

await db.insert(projects).values([
  { id: 'p-ems', name: 'نظام إدارة المعاهد v1.4', description: 'إصدار الإيصالات الجديدة وتقارير الحضور.', leadId: 'u-omar', due: d(18), createdBy: 'u-osama', createdAt: ago(20) },
  { id: 'p-ramadan', name: 'حملة رمضان', description: 'بوسترات، ريلز، وإعلانات ممولة لثلاثة عملاء.', leadId: 'u-lina', due: d(9), createdBy: 'u-osama', createdAt: ago(14) },
  { id: 'p-brand', name: 'هوية مطعم الزيتون', description: 'شعار، ألوان، وقائمة طعام مطبوعة.', leadId: 'u-kareem', due: d(-2), createdBy: 'u-osama', createdAt: ago(30) },
  { id: 'p-site', name: 'موقع سبارك لايت', description: 'الموقع الجديد للشركة بالعربي والإنجليزي.', leadId: 'u-osama', due: d(40), createdBy: 'u-osama', createdAt: ago(6) },
])
await db.insert(deadlineMoves).values([
  { id: 'm-p1', projectId: 'p-brand', fromDate: d(-9), toDate: d(-2), reason: 'العميل غيّر اسم المطعم بعد أول مسودة.', userId: 'u-kareem', createdAt: ago(10) },
])

type T = Partial<typeof tasks.$inferInsert> & { id: string; title: string; due: string; categoryId: string; assigneeId: string }
const rows: T[] = [
  { id: 't1', projectId: 'p-ems', categoryId: 'c-dev', title: 'إيصالات بأرقام متسلسلة', description: 'رقم لكل سنة ولكل معهد، بلا فجوات.', status: 'doing', priority: 'high', assigneeId: 'u-omar', due: d(4) },
  { id: 't2', projectId: 'p-ems', categoryId: 'c-dev', title: 'تقرير الحضور الشهري', status: 'todo', assigneeId: 'u-osama', due: d(10) },
  { id: 't3', projectId: 'p-ems', categoryId: 'c-dev', title: 'إصلاح تسجيل الدخول على سفاري', status: 'review', priority: 'high', assigneeId: 'u-omar', due: d(-1) },
  { id: 't4', projectId: 'p-ems', categoryId: 'c-dev', title: 'ترحيل قاعدة البيانات', status: 'done', assigneeId: 'u-omar', due: d(-3), doneAt: ago(4) },
  { id: 't5', projectId: 'p-ramadan', categoryId: 'c-mkt', title: 'خطة المحتوى لشهر رمضان', status: 'done', assigneeId: 'u-lina', due: d(-5), doneAt: ago(6) },
  { id: 't6', projectId: 'p-ramadan', categoryId: 'c-gfx', title: 'بوسترات الحملة (6 مقاسات)', description: 'إنستغرام، ستوري، فيسبوك، ولافتة المحل.', status: 'doing', priority: 'high', assigneeId: 'u-kareem', due: d(2) },
  { id: 't7', projectId: 'p-ramadan', categoryId: 'c-social', title: 'جدولة منشورات الأسبوع الأول', status: 'todo', assigneeId: 'u-sara', due: d(0) },
  { id: 't8', projectId: 'p-ramadan', categoryId: 'c-social', title: 'ريلز وصفات الإفطار', status: 'todo', assigneeId: 'u-sara', due: d(6) },
  { id: 't9', projectId: 'p-ramadan', categoryId: 'c-mkt', title: 'ميزانية الإعلانات الممولة', status: 'review', assigneeId: 'u-lina', due: d(1) },
  { id: 't10', projectId: 'p-brand', categoryId: 'c-gfx', title: 'الشعار: ثلاث اتجاهات', status: 'done', assigneeId: 'u-kareem', due: d(-12), doneAt: ago(12) },
  { id: 't11', projectId: 'p-brand', categoryId: 'c-gfx', title: 'قائمة الطعام المطبوعة', status: 'doing', assigneeId: 'u-kareem', due: d(-3) },
  { id: 't12', projectId: 'p-brand', categoryId: 'c-gfx', title: 'دليل الألوان والخطوط', status: 'todo', priority: 'low', assigneeId: 'u-lina', due: d(-1) },
  { id: 't13', projectId: 'p-site', categoryId: 'c-dev', title: 'صفحة الأعمال', status: 'todo', assigneeId: 'u-omar', due: d(21) },
  { id: 't14', projectId: 'p-site', categoryId: 'c-gfx', title: 'تصميم الصفحة الرئيسية', status: 'doing', assigneeId: 'u-kareem', due: d(12) },
  { id: 't15', projectId: null, categoryId: 'c-social', title: 'الرد على رسائل الصفحة', status: 'done', assigneeId: 'u-sara', due: d(-1), doneAt: ago(1) },
  { id: 't16', projectId: null, categoryId: 'c-mkt', title: 'عرض سعر لعميل جديد', status: 'todo', priority: 'high', assigneeId: 'u-osama', due: d(3) },
  { id: 't17', projectId: null, categoryId: 'c-social', title: 'تقرير التفاعل لشهر نوفمبر', status: 'done', assigneeId: 'u-sara', due: d(-2), doneAt: ago(2) },
  { id: 't18', projectId: null, categoryId: 'c-dev', title: 'تجديد شهادة النطاق', status: 'done', assigneeId: 'u-omar', due: d(0), doneAt: ago(0) },
]
// One row per insert: D1 allows at most 100 bound values per query.
for (const [i, r] of rows.entries()) {
  await db.insert(tasks).values({ description: '', status: 'todo', priority: 'normal', createdBy: 'u-osama', createdAt: ago(15 - (i % 10)), projectId: null, ...r })
}
await db.insert(taskMembers).values([
  { taskId: 't1', userId: 'u-osama' },
  { taskId: 't6', userId: 'u-lina' },
  { taskId: 't6', userId: 'u-sara' },
  { taskId: 't14', userId: 'u-osama' },
])
await db.insert(deadlineMoves).values([
  { id: 'm1', taskId: 't3', fromDate: d(-6), toDate: d(-1), reason: 'بانتظار حساب الاختبار من العميل.', userId: 'u-omar', createdAt: ago(7) },
  { id: 'm2', taskId: 't11', fromDate: d(-8), toDate: d(-5), reason: 'الأسعار لم تصل من المطعم.', userId: 'u-kareem', createdAt: ago(9) },
  { id: 'm3', taskId: 't11', fromDate: d(-5), toDate: d(-3), reason: 'تغيّرت أصناف القائمة.', userId: 'u-kareem', createdAt: ago(5) },
  { id: 'm4', taskId: 't6', fromDate: d(0), toDate: d(2), reason: 'أُضيف مقاس اللافتة.', userId: 'u-kareem', createdAt: ago(1) },
])
const steps = (taskId: string, list: [string, boolean][]) => list.map(([text, done], position) => ({ id: `${taskId}-s${position}`, taskId, text, done, position }))
await db.insert(checklistItems).values([
  ...steps('t1', [['جدول العدادات', true], ['قفل السنة الجديدة', true], ['اختبارات التزامن', false], ['نص الإيصال المطبوع', false]]),
  ...steps('t6', [['المقاس المربع', true], ['الستوري', true], ['فيسبوك', false], ['اللافتة', false], ['مراجعة العميل', false], ['التسليم', false]]),
  ...steps('t11', [['تنسيق الأصناف', true], ['الصور', false], ['البروفة المطبوعة', false]]),
])
await db.insert(comments).values([
  { id: 'cm1', taskId: 't6', userId: 'u-lina', body: 'العميل يريد اللون الأخضر أغمق قليلاً.', createdAt: ago(1) },
  { id: 'cm2', taskId: 't6', userId: 'u-kareem', body: 'تمام، أعدّل اليوم.', createdAt: ago(0.5) },
  { id: 'cm3', taskId: 't3', userId: 'u-osama', body: 'هذه أولوية قبل الإصدار.', createdAt: ago(2) },
])

await db.insert(subscriptions).values([
  { id: 's-claude', name: 'Claude', amount: 10000, renewsOn: d(2), payerId: 'u-osama', tone: 'orange', note: 'خطة الفريق', createdBy: 'u-osama' },
  { id: 's-figma', name: 'Figma', amount: 4500, renewsOn: d(9), payerId: 'u-kareem', tone: 'violet', createdBy: 'u-osama' },
  { id: 's-cloudflare', name: 'Cloudflare', amount: 2500, renewsOn: d(17), payerId: 'u-omar', tone: 'blue', note: 'Workers و R2', createdBy: 'u-osama' },
  { id: 's-meta', name: 'Meta Business', amount: 1499, renewsOn: d(-1), payerId: 'u-lina', tone: 'pink', createdBy: 'u-osama' },
  { id: 's-domain', name: 'thesparklight.com', amount: 1400, cycle: 'yearly', renewsOn: d(26), payerId: 'u-osama', tone: 'green', note: 'النطاق', createdBy: 'u-osama' },
  { id: 's-canva', name: 'Canva Pro', amount: 1200, renewsOn: d(12), payerId: 'u-lina', tone: 'teal', active: false, createdBy: 'u-osama' },
])
await db.insert(subscriptionPayments).values([
  { id: 'pay1', subscriptionId: 's-claude', payerId: 'u-osama', amount: 10000, periodFrom: d(-28), paidOn: d(-28), createdBy: 'u-osama', createdAt: ago(28) },
  { id: 'pay2', subscriptionId: 's-figma', payerId: 'u-kareem', amount: 4500, periodFrom: d(-21), paidOn: d(-20), createdBy: 'u-kareem', createdAt: ago(20) },
  { id: 'pay3', subscriptionId: 's-cloudflare', payerId: 'u-omar', amount: 2500, periodFrom: d(-13), paidOn: d(-13), createdBy: 'u-omar', createdAt: ago(13) },
])

await proxy.dispose()
console.log(`Seeded. Sign in as osama@sparklight.test / ${DEV_PASSWORD}`)
