import { sql } from 'drizzle-orm'
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * Spark Board data model.
 *
 * Dates that are calendar days (deadlines) are stored as 'YYYY-MM-DD' text, so
 * "overdue" is decided against the viewer's own calendar day, not UTC.
 * Timestamps (created, moved, commented) are epoch milliseconds.
 */

const now = sql`(unixepoch() * 1000)`

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'member'] }).notNull().default('member'),
  color: text('color').notNull().default('#ff7a1a'),
  lang: text('lang', { enum: ['ar', 'en'] }).notNull().default('ar'),
  photoKey: text('photo_key'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: integer('locked_until'),
  lastSeenAt: integer('last_seen_at'),
  createdAt: integer('created_at').notNull().default(now),
})

export const sessions = sqliteTable('sessions', {
  /** SHA-256 of the cookie token; a leaked database holds no usable sessions. */
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull().default(now),
})

/** Work areas: Development, Social Media, Marketing, Graphic Design, ... Never deleted, only deactivated. */
export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** One of the design tones: blue, pink, green, orange, violet, teal, yellow, grey. */
  tone: text('tone').notNull().default('grey'),
  position: integer('position').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
})

export const PROJECT_STATUSES = ['active', 'coming', 'on_hold', 'postponed', 'done'] as const
export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  categoryId: text('category_id').references(() => categories.id),
  leadId: text('lead_id').notNull().references(() => users.id),
  /** Required: a project without a deadline is not allowed. */
  due: text('due').notNull(),
  status: text('status', { enum: PROJECT_STATUSES }).notNull().default('active'),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull().default(now),
  doneAt: integer('done_at'),
})

/** Extra people responsible for a project, besides leadId. */
export const projectLeads = sqliteTable(
  'project_leads',
  {
    projectId: text('project_id').notNull().references(() => projects.id),
    userId: text('user_id').notNull().references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] })],
)

export const TASK_STATUSES = ['todo', 'doing', 'review', 'done'] as const
export const PRIORITIES = ['high', 'normal', 'low'] as const
export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id),
    categoryId: text('category_id').notNull().references(() => categories.id),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: text('status', { enum: TASK_STATUSES }).notNull().default('todo'),
    priority: text('priority', { enum: PRIORITIES }).notNull().default('normal'),
    assigneeId: text('assignee_id').notNull().references(() => users.id),
    /** Required. Changed only through a logged deadline move. */
    due: text('due').notNull(),
    createdBy: text('created_by').notNull().references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
    doneAt: integer('done_at'),
    doneNote: text('done_note'),
  },
  (t) => [index('tasks_project').on(t.projectId), index('tasks_due').on(t.due), index('tasks_assignee').on(t.assigneeId)],
)

/** Extra people helping on a task, besides the assignee. */
export const taskMembers = sqliteTable(
  'task_members',
  {
    taskId: text('task_id').notNull().references(() => tasks.id),
    userId: text('user_id').notNull().references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.userId] })],
)

/** Every deadline change, for a task or a project, with the reason. Append-only. */
export const deadlineMoves = sqliteTable(
  'deadline_moves',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').references(() => tasks.id),
    projectId: text('project_id').references(() => projects.id),
    fromDate: text('from_date').notNull(),
    toDate: text('to_date').notNull(),
    reason: text('reason').notNull(),
    userId: text('user_id').notNull().references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('moves_task').on(t.taskId), index('moves_project').on(t.projectId)],
)

export const checklistItems = sqliteTable(
  'checklist_items',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').notNull().references(() => tasks.id),
    text: text('text').notNull(),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('checklist_task').on(t.taskId)],
)

export const comments = sqliteTable(
  'comments',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').notNull().references(() => tasks.id),
    userId: text('user_id').notNull().references(() => users.id),
    body: text('body').notNull(),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('comments_task').on(t.taskId)],
)

export const ATTACHMENT_KINDS = ['description', 'done'] as const
export const taskAttachments = sqliteTable(
  'task_attachments',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').notNull().references(() => tasks.id),
    kind: text('kind', { enum: ATTACHMENT_KINDS }).notNull(),
    name: text('name').notNull(),
    size: integer('size').notNull(),
    contentType: text('content_type').notNull(),
    r2Key: text('r2_key').notNull().unique(),
    uploadedBy: text('uploaded_by').notNull().references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('attachments_task').on(t.taskId)],
)

/** Web Push subscriptions per user/device. */
export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => users.id),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('push_user').on(t.userId)],
)

/**
 * Billing: the startup's recurring costs (Claude, Gemini, hosting, domains, ...)
 * and who on the team pays each one. Amounts are whole cents. Subscriptions are
 * stopped, never deleted, so past payments keep their name.
 */
export const BILLING_CYCLES = ['monthly', 'yearly'] as const
export const subscriptions = sqliteTable('subscriptions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('USD'),
  cycle: text('cycle', { enum: BILLING_CYCLES }).notNull().default('monthly'),
  /** Next day it is charged, 'YYYY-MM-DD'. Moves one cycle forward when a payment is logged. */
  renewsOn: text('renews_on').notNull(),
  payerId: text('payer_id').notNull().references(() => users.id),
  tone: text('tone').notNull().default('grey'),
  note: text('note').notNull().default(''),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull().default(now),
})

/** One row per charge someone paid. */
export const subscriptionPayments = sqliteTable(
  'subscription_payments',
  {
    id: text('id').primaryKey(),
    subscriptionId: text('subscription_id').notNull().references(() => subscriptions.id),
    payerId: text('payer_id').notNull().references(() => users.id),
    amount: integer('amount').notNull(),
    currency: text('currency').notNull().default('USD'),
    /** The renewal day this payment covered. */
    periodFrom: text('period_from').notNull(),
    paidOn: text('paid_on').notNull(),
    createdBy: text('created_by').notNull().references(() => users.id),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('payments_sub').on(t.subscriptionId), index('payments_paid_on').on(t.paidOn)],
)
