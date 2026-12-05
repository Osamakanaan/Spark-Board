/** Shapes the API returns. Shared by the Worker and the React app. */

export type Lang = 'ar' | 'en'
export type Role = 'admin' | 'member'
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done'
export type Priority = 'high' | 'normal' | 'low'
export type ProjectStatus = 'active' | 'coming' | 'on_hold' | 'postponed' | 'done'
export type Tone = 'blue' | 'pink' | 'green' | 'orange' | 'violet' | 'teal' | 'yellow' | 'grey'
export const TONES: Tone[] = ['blue', 'pink', 'green', 'orange', 'violet', 'teal', 'yellow', 'grey']

export type Me = { id: string; email: string; name: string; role: Role; color: string; lang: Lang; photoUrl: string | null }
export type Person = {
  id: string
  name: string
  email: string
  role: Role
  color: string
  active: boolean
  photoUrl: string | null
  /** Epoch ms; only included in responses for admins. */
  lastSeenAt?: number | null
}
export type Category = { id: string; name: string; tone: Tone; position: number; active: boolean }

export type Move = { id: string; fromDate: string; toDate: string; reason: string; userId: string; createdAt: number }

export type Project = {
  id: string
  name: string
  description: string
  categoryIds: string[]
  leadId: string
  leadIds: string[]
  due: string
  status: ProjectStatus
  createdAt: number
  doneAt: number | null
  /** Counts over the project's tasks. */
  taskCount: number
  doneCount: number
  lateCount: number
  moveCount: number
  memberIds: string[]
}
export type ProjectDetail = Project & { moves: Move[] }

export type Task = {
  id: string
  projectId: string | null
  categoryId: string
  title: string
  description: string
  status: TaskStatus
  priority: Priority
  assigneeId: string
  assigneeIds: string[]
  memberIds: string[]
  due: string
  createdAt: number
  doneAt: number | null
  moveCount: number
  commentCount: number
  checkDone: number
  checkTotal: number
}
export type AttachmentKind = 'description' | 'done'
export type Attachment = {
  id: string
  taskId: string
  kind: AttachmentKind
  name: string
  size: number
  contentType: string
  url: string
  uploadedBy: string
  createdAt: number
}
export type ChecklistItem = { id: string; text: string; done: boolean; position: number }
export type Comment = { id: string; userId: string; body: string; createdAt: number }
export type TaskDetail = Task & {
  checklist: ChecklistItem[]
  comments: Comment[]
  moves: Move[]
  attachments: Attachment[]
  doneNote: string | null
  createdBy: string
}

export type BillingCycle = 'monthly' | 'yearly'
export type Subscription = {
  id: string
  name: string
  /** Whole cents. */
  amount: number
  currency: string
  cycle: BillingCycle
  renewsOn: string
  payerId: string
  tone: Tone
  note: string
  active: boolean
  createdAt: number
}
export type Payment = {
  id: string
  subscriptionId: string
  payerId: string
  amount: number
  currency: string
  periodFrom: string
  paidOn: string
  createdBy: string
  createdAt: number
}
export type Billing = { subscriptions: Subscription[]; payments: Payment[] }

export type Bootstrap = { me: Me; people: Person[]; categories: Category[] }

/** Error codes the API can answer with; the app shows them in the person's language. */
export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'invalid_login'
  | 'locked'
  | 'due_required'
  | 'due_in_past'
  | 'reason_required'
  | 'date_not_later'
  | 'title_required'
  | 'name_required'
  | 'email_taken'
  | 'password_too_short'
  | 'cross_site'
  | 'file_too_large'
  | 'invalid_file_type'
  | 'last_category'
  | 'amount_required'
