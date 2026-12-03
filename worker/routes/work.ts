import { and, asc, desc, eq } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import {
  categories,
  checklistItems,
  comments,
  deadlineMoves,
  PRIORITIES,
  PROJECT_STATUSES,
  projectLeads,
  projects,
  TASK_STATUSES,
  taskAttachments,
  taskMembers,
  tasks,
  users,
} from '../../db/schema'
import { earliestAllowedDay, isDay, toDay } from '../../shared/dates'
import type { Attachment, Move, Project, ProjectDetail, Task, TaskDetail } from '../../shared/types'
import type { AppEnv } from '../auth'
import { getDb, newId, type Db } from '../db'
import { fail, oneOf, readBody, str } from '../http'
import { fireAndForget, notifyUsers } from '../push'

export const workRoutes = new Hono<AppEnv>()

/** The viewer's calendar day (sent by the app); falls back to the server's UTC day. */
const viewerToday = (c: Context) => {
  const q = c.req.query('today')
  return isDay(q) ? q : toDay(new Date())
}

/** A new deadline must be a real day, not clearly in the past. */
function dueProblem(due: unknown): 'due_required' | 'due_in_past' | null {
  if (!isDay(due)) return 'due_required'
  if (due < earliestAllowedDay(Date.now())) return 'due_in_past'
  return null
}

const toMove = (m: typeof deadlineMoves.$inferSelect): Move => ({
  id: m.id,
  fromDate: m.fromDate,
  toDate: m.toDate,
  reason: m.reason,
  userId: m.userId,
  createdAt: m.createdAt,
})

export const toAttachment = (a: typeof taskAttachments.$inferSelect): Attachment => ({
  id: a.id,
  taskId: a.taskId,
  kind: a.kind,
  name: a.name,
  size: a.size,
  contentType: a.contentType,
  url: `/api/files/${a.r2Key}`,
  uploadedBy: a.uploadedBy,
  createdAt: a.createdAt,
})

async function exists(db: Db, table: typeof users | typeof categories | typeof projects, id: unknown) {
  if (typeof id !== 'string' || !id) return false
  return !!(await db.select({ id: table.id }).from(table).where(eq(table.id, id)).get())
}

// ---------------------------------------------------------------- tasks

/** Every task with its counts. The team is small, so whole tables are read and grouped here. */
async function listTasks(db: Db, only?: { projectId?: string; id?: string }): Promise<Task[]> {
  let rows = await db.select().from(tasks).orderBy(asc(tasks.due), asc(tasks.createdAt)).all()
  if (only?.projectId) rows = rows.filter((t) => t.projectId === only.projectId)
  if (only?.id) rows = rows.filter((t) => t.id === only.id)
  if (!rows.length) return []
  const [members, moves, notes, checks] = await Promise.all([
    db.select().from(taskMembers).all(),
    db.select({ taskId: deadlineMoves.taskId }).from(deadlineMoves).all(),
    db.select({ taskId: comments.taskId }).from(comments).all(),
    db.select({ taskId: checklistItems.taskId, done: checklistItems.done }).from(checklistItems).all(),
  ])
  const count = <T extends { taskId: string | null }>(list: T[], pred: (x: T) => boolean = () => true) => {
    const m = new Map<string, number>()
    for (const x of list) if (x.taskId && pred(x)) m.set(x.taskId, (m.get(x.taskId) ?? 0) + 1)
    return m
  }
  const moveN = count(moves), noteN = count(notes), checkN = count(checks), checkDone = count(checks, (x) => x.done)
  const memberMap = new Map<string, string[]>()
  for (const m of members) memberMap.set(m.taskId, [...(memberMap.get(m.taskId) ?? []), m.userId])
  return rows.map((t) => {
    const memberIds = (memberMap.get(t.id) ?? []).filter((u) => u !== t.assigneeId)
    return {
      id: t.id,
      projectId: t.projectId,
      categoryId: t.categoryId,
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      assigneeId: t.assigneeId,
      assigneeIds: [t.assigneeId, ...memberIds],
      memberIds,
      due: t.due,
      createdAt: t.createdAt,
      doneAt: t.doneAt,
      moveCount: moveN.get(t.id) ?? 0,
      commentCount: noteN.get(t.id) ?? 0,
      checkDone: checkDone.get(t.id) ?? 0,
      checkTotal: checkN.get(t.id) ?? 0,
    }
  })
}

async function taskDetail(db: Db, id: string): Promise<TaskDetail | null> {
  const [task] = await listTasks(db, { id })
  if (!task) return null
  const [row, checklist, notes, moves, atts] = await Promise.all([
    db.select({ createdBy: tasks.createdBy, doneNote: tasks.doneNote }).from(tasks).where(eq(tasks.id, id)).get(),
    db.select().from(checklistItems).where(eq(checklistItems.taskId, id)).orderBy(asc(checklistItems.position)).all(),
    db.select().from(comments).where(eq(comments.taskId, id)).orderBy(asc(comments.createdAt)).all(),
    db.select().from(deadlineMoves).where(eq(deadlineMoves.taskId, id)).orderBy(asc(deadlineMoves.createdAt)).all(),
    db.select().from(taskAttachments).where(eq(taskAttachments.taskId, id)).orderBy(asc(taskAttachments.createdAt)).all(),
  ])
  return {
    ...task,
    createdBy: row!.createdBy,
    doneNote: row!.doneNote ?? null,
    checklist: checklist.map((x) => ({ id: x.id, text: x.text, done: x.done, position: x.position })),
    comments: notes.map((x) => ({ id: x.id, userId: x.userId, body: x.body, createdAt: x.createdAt })),
    moves: moves.map(toMove),
    attachments: atts.map(toAttachment),
  }
}

async function validUserIds(db: Db, ids: unknown): Promise<string[]> {
  if (!Array.isArray(ids)) return []
  const valid = new Set((await db.select({ id: users.id }).from(users).all()).map((u) => u.id))
  return [...new Set(ids.filter((x): x is string => typeof x === 'string' && valid.has(x)))].slice(0, 20)
}

async function setMembers(db: Db, taskId: string, ids: unknown, assigneeId: string) {
  if (!Array.isArray(ids)) return
  const want = (await validUserIds(db, ids)).filter((x) => x !== assigneeId)
  await db.delete(taskMembers).where(eq(taskMembers.taskId, taskId))
  if (want.length) await db.insert(taskMembers).values(want.map((userId) => ({ taskId, userId })))
}

async function setProjectLeads(db: Db, projectId: string, ids: unknown, leadId: string) {
  if (!Array.isArray(ids)) return
  const want = (await validUserIds(db, ids)).filter((x) => x !== leadId)
  await db.delete(projectLeads).where(eq(projectLeads.projectId, projectId))
  if (want.length) await db.insert(projectLeads).values(want.map((userId) => ({ projectId, userId })))
}

workRoutes.get('/tasks', async (c) => {
  const projectId = c.req.query('projectId') || undefined
  return c.json({ tasks: await listTasks(getDb(c.env.DB), { projectId }) })
})

workRoutes.post('/tasks', async (c) => {
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const me = c.get('me')
  const title = str(input.title, 200)
  if (!title) return fail(c, 'title_required')
  const dueErr = dueProblem(input.due)
  if (dueErr) return fail(c, dueErr)

  let categoryId = typeof input.categoryId === 'string' ? input.categoryId : ''
  if (categoryId) {
    if (!(await exists(db, categories, categoryId))) return fail(c, 'bad_request')
  } else {
    const first = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.active, true))
      .orderBy(asc(categories.position), asc(categories.name))
      .get()
    if (!first) return fail(c, 'bad_request')
    categoryId = first.id
  }
  let projectId: string | null = null
  if (input.projectId) {
    if (!(await exists(db, projects, input.projectId))) return fail(c, 'bad_request')
    projectId = input.projectId as string
  }
  let assigneeId = typeof input.assigneeId === 'string' && input.assigneeId ? input.assigneeId : me.id
  let extraMembers: unknown = input.memberIds
  if (input.assigneeIds !== undefined) {
    const want = await validUserIds(db, input.assigneeIds)
    if (!want.length) return fail(c, 'bad_request')
    assigneeId = want[0]
    extraMembers = want.slice(1)
  } else if (!(await exists(db, users, assigneeId))) {
    return fail(c, 'bad_request')
  }

  const id = newId()
  await db.insert(tasks).values({
    id,
    projectId,
    categoryId,
    title,
    description: str(input.description, 5000),
    priority: oneOf(input.priority, PRIORITIES) ?? 'normal',
    status: oneOf(input.status, TASK_STATUSES) ?? 'todo',
    assigneeId,
    due: input.due as string,
    createdBy: me.id,
  })
  await setMembers(db, id, extraMembers, assigneeId)
  if (Array.isArray(input.checklist)) {
    const items = input.checklist.map((x) => str(x, 300)).filter(Boolean).slice(0, 50)
    if (items.length) await db.insert(checklistItems).values(items.map((text, position) => ({ id: newId(), taskId: id, text, position })))
  }
  const detail = (await taskDetail(db, id))!
  fireAndForget(
    c,
    notifyUsers(
      db,
      c.env,
      detail.assigneeIds,
      (lang) =>
        lang === 'ar'
          ? { title: 'مهمة جديدة لك', body: `${me.name}: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-${detail.id}` }
          : { title: 'New task assigned', body: `${me.name}: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-${detail.id}` },
      me.id,
    ),
  )
  return c.json({ task: detail }, 201)
})

workRoutes.get('/tasks/:id', async (c) => {
  const task = await taskDetail(getDb(c.env.DB), c.req.param('id'))
  return task ? c.json({ task }) : fail(c, 'not_found', 404)
})

/** Edit anything except the deadline, which only moves through /move-deadline. */
workRoutes.patch('/tasks/:id', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const task = await db.select().from(tasks).where(eq(tasks.id, id)).get()
  if (!task) return fail(c, 'not_found', 404)
  if ('due' in input) return fail(c, 'reason_required')

  const set: Partial<typeof tasks.$inferInsert> = {}
  if (input.title !== undefined) {
    const title = str(input.title, 200)
    if (!title) return fail(c, 'title_required')
    set.title = title
  }
  if (input.description !== undefined) set.description = str(input.description, 5000)
  if (typeof input.doneNote === 'string') set.doneNote = str(input.doneNote, 4000) || null
  const status = oneOf(input.status, TASK_STATUSES)
  if (status && status !== task.status) {
    set.status = status
    set.doneAt = status === 'done' ? Date.now() : null
  }
  const priority = oneOf(input.priority, PRIORITIES)
  if (priority) set.priority = priority
  let nextMembers: unknown = input.memberIds
  if (input.assigneeIds !== undefined) {
    const want = await validUserIds(db, input.assigneeIds)
    if (!want.length) return fail(c, 'bad_request')
    set.assigneeId = want[0]
    nextMembers = want.slice(1)
  } else if (input.assigneeId !== undefined) {
    if (!(await exists(db, users, input.assigneeId))) return fail(c, 'bad_request')
    set.assigneeId = input.assigneeId as string
  }
  if (input.categoryId !== undefined) {
    if (!(await exists(db, categories, input.categoryId))) return fail(c, 'bad_request')
    set.categoryId = input.categoryId as string
  }
  if (input.projectId !== undefined) {
    if (input.projectId !== null && !(await exists(db, projects, input.projectId))) return fail(c, 'bad_request')
    set.projectId = input.projectId as string | null
  }
  const prevMembers = await db.select({ userId: taskMembers.userId }).from(taskMembers).where(eq(taskMembers.taskId, id)).all()
  const prevAssignees = new Set([task.assigneeId, ...prevMembers.map((m) => m.userId)])

  if (Object.keys(set).length) await db.update(tasks).set(set).where(eq(tasks.id, id))
  const assignee = set.assigneeId ?? task.assigneeId
  if (nextMembers !== undefined) await setMembers(db, id, nextMembers, assignee)
  else if (set.assigneeId) {
    // The new assignee is no longer a helper on their own task.
    await db.delete(taskMembers).where(and(eq(taskMembers.taskId, id), eq(taskMembers.userId, set.assigneeId)))
  }
  const detail = (await taskDetail(db, id))!
  const me = c.get('me')
  const added = detail.assigneeIds.filter((u) => !prevAssignees.has(u))
  if (added.length) {
    fireAndForget(
      c,
      notifyUsers(
        db,
        c.env,
        added,
        (lang) =>
          lang === 'ar'
            ? { title: 'أُسنِدت إليك مهمة', body: `${me.name}: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-${detail.id}` }
            : { title: 'Assigned to a task', body: `${me.name}: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-${detail.id}` },
        me.id,
      ),
    )
  }
  if (set.status === 'done') {
    const projectLeadIds: string[] = []
    if (detail.projectId) {
      const proj = await db.select({ leadId: projects.leadId }).from(projects).where(eq(projects.id, detail.projectId)).get()
      if (proj) projectLeadIds.push(proj.leadId)
      const extra = await db.select({ userId: projectLeads.userId }).from(projectLeads).where(eq(projectLeads.projectId, detail.projectId)).all()
      for (const e of extra) projectLeadIds.push(e.userId)
    }
    fireAndForget(
      c,
      notifyUsers(
        db,
        c.env,
        [...detail.assigneeIds, detail.createdBy, ...projectLeadIds],
        (lang) =>
          lang === 'ar'
            ? { title: 'تم إنجاز مهمة', body: `${me.name} أنجز: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-done-${detail.id}` }
            : { title: 'Task completed', body: `${me.name} completed: ${detail.title}`, url: `/tasks?task=${detail.id}`, tag: `task-done-${detail.id}` },
        me.id,
      ),
    )
  }
  return c.json({ task: detail })
})

workRoutes.post('/tasks/:id/move-deadline', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const task = await db.select().from(tasks).where(eq(tasks.id, id)).get()
  if (!task) return fail(c, 'not_found', 404)
  if (task.status === 'done') return fail(c, 'bad_request')
  const reason = str(input.reason, 500)
  if (!reason) return fail(c, 'reason_required')
  const err = dueProblem(input.to)
  if (err) return fail(c, err)
  const to = input.to as string
  if (to <= task.due) return fail(c, 'date_not_later')
  await db.batch([
    db.insert(deadlineMoves).values({ id: newId(), taskId: id, fromDate: task.due, toDate: to, reason, userId: c.get('me').id }),
    db.update(tasks).set({ due: to }).where(eq(tasks.id, id)),
  ])
  const detail = (await taskDetail(db, id))!
  const me = c.get('me')
  fireAndForget(
    c,
    notifyUsers(
      db,
      c.env,
      [...detail.assigneeIds, detail.createdBy],
      (lang) =>
        lang === 'ar'
          ? { title: 'تم تأجيل موعد مهمة', body: `${detail.title} → ${to}`, url: `/tasks?task=${detail.id}`, tag: `task-due-${detail.id}` }
          : { title: 'Task deadline moved', body: `${detail.title} → ${to}`, url: `/tasks?task=${detail.id}`, tag: `task-due-${detail.id}` },
      me.id,
    ),
  )
  return c.json({ task: detail })
})

workRoutes.post('/tasks/:id/checklist', async (c) => {
  const id = c.req.param('id')
  const text = str((await readBody(c)).text, 300)
  if (!text) return fail(c, 'title_required')
  const db = getDb(c.env.DB)
  if (!(await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id)).get())) return fail(c, 'not_found', 404)
  const position = (await db.select({ id: checklistItems.id }).from(checklistItems).where(eq(checklistItems.taskId, id)).all()).length
  await db.insert(checklistItems).values({ id: newId(), taskId: id, text, position })
  return c.json({ task: await taskDetail(db, id) }, 201)
})

workRoutes.patch('/checklist/:id', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const item = await db.select().from(checklistItems).where(eq(checklistItems.id, id)).get()
  if (!item) return fail(c, 'not_found', 404)
  const set: Partial<typeof checklistItems.$inferInsert> = {}
  if (typeof input.done === 'boolean') set.done = input.done
  if (input.text !== undefined) {
    const text = str(input.text, 300)
    if (!text) return fail(c, 'title_required')
    set.text = text
  }
  if (Object.keys(set).length) await db.update(checklistItems).set(set).where(eq(checklistItems.id, id))
  return c.json({ task: await taskDetail(db, item.taskId) })
})

workRoutes.delete('/checklist/:id', async (c) => {
  const db = getDb(c.env.DB)
  const item = await db.select().from(checklistItems).where(eq(checklistItems.id, c.req.param('id'))).get()
  if (!item) return fail(c, 'not_found', 404)
  await db.delete(checklistItems).where(eq(checklistItems.id, item.id))
  return c.json({ task: await taskDetail(db, item.taskId) })
})

workRoutes.post('/tasks/:id/comments', async (c) => {
  const id = c.req.param('id')
  const text = str((await readBody(c)).body, 4000)
  if (!text) return fail(c, 'bad_request')
  const db = getDb(c.env.DB)
  if (!(await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id)).get())) return fail(c, 'not_found', 404)
  await db.insert(comments).values({ id: newId(), taskId: id, userId: c.get('me').id, body: text })
  const detail = (await taskDetail(db, id))!
  const me = c.get('me')
  fireAndForget(
    c,
    notifyUsers(
      db,
      c.env,
      [...detail.assigneeIds, detail.createdBy],
      (lang) =>
        lang === 'ar'
          ? { title: `تعليق جديد على ${detail.title}`, body: `${me.name}: ${text.slice(0, 120)}`, url: `/tasks?task=${detail.id}`, tag: `task-cmt-${detail.id}` }
          : { title: `New comment on ${detail.title}`, body: `${me.name}: ${text.slice(0, 120)}`, url: `/tasks?task=${detail.id}`, tag: `task-cmt-${detail.id}` },
      me.id,
    ),
  )
  return c.json({ task: detail }, 201)
})

// ---------------------------------------------------------------- projects

async function listProjects(db: Db, today: string, onlyId?: string): Promise<Project[]> {
  let rows = await db.select().from(projects).orderBy(asc(projects.due)).all()
  if (onlyId) rows = rows.filter((p) => p.id === onlyId)
  if (!rows.length) return []
  const [all, moves, leads, members] = await Promise.all([
    db
      .select({ id: tasks.id, projectId: tasks.projectId, categoryId: tasks.categoryId, status: tasks.status, due: tasks.due, assigneeId: tasks.assigneeId })
      .from(tasks)
      .all(),
    db.select({ projectId: deadlineMoves.projectId }).from(deadlineMoves).all(),
    db.select().from(projectLeads).all(),
    db.select().from(taskMembers).all(),
  ])
  const leadMap = new Map<string, string[]>()
  for (const l of leads) leadMap.set(l.projectId, [...(leadMap.get(l.projectId) ?? []), l.userId])
  const taskMemberMap = new Map<string, string[]>()
  for (const m of members) taskMemberMap.set(m.taskId, [...(taskMemberMap.get(m.taskId) ?? []), m.userId])
  return rows.map((p) => {
    const mine = all.filter((t) => t.projectId === p.id)
    const extraLeads = (leadMap.get(p.id) ?? []).filter((u) => u !== p.leadId)
    const leadIds = [p.leadId, ...extraLeads]
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      categoryIds: [...new Set(mine.map((t) => t.categoryId))],
      leadId: p.leadId,
      leadIds,
      due: p.due,
      status: p.status,
      createdAt: p.createdAt,
      doneAt: p.doneAt,
      taskCount: mine.length,
      doneCount: mine.filter((t) => t.status === 'done').length,
      lateCount: mine.filter((t) => t.status !== 'done' && t.due < today).length,
      moveCount: moves.filter((m) => m.projectId === p.id).length,
      memberIds: [...new Set([...leadIds, ...mine.flatMap((t) => [t.assigneeId, ...(taskMemberMap.get(t.id) ?? [])])])],
    }
  })
}

async function projectDetail(db: Db, id: string, today: string): Promise<ProjectDetail | null> {
  const [project] = await listProjects(db, today, id)
  if (!project) return null
  const moves = await db.select().from(deadlineMoves).where(eq(deadlineMoves.projectId, id)).orderBy(desc(deadlineMoves.createdAt)).all()
  return { ...project, moves: moves.map(toMove) }
}

workRoutes.get('/projects', async (c) => c.json({ projects: await listProjects(getDb(c.env.DB), viewerToday(c)) }))

workRoutes.post('/projects', async (c) => {
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const name = str(input.name, 120)
  if (!name) return fail(c, 'name_required')
  const dueErr = dueProblem(input.due)
  if (dueErr) return fail(c, dueErr)
  let leadId = typeof input.leadId === 'string' && input.leadId ? input.leadId : c.get('me').id
  let extraLeads: string[] = []
  if (input.leadIds !== undefined) {
    const want = await validUserIds(db, input.leadIds)
    if (!want.length) return fail(c, 'bad_request')
    leadId = want[0]
    extraLeads = want.slice(1)
  } else if (!(await exists(db, users, leadId))) {
    return fail(c, 'bad_request')
  }
  const id = newId()
  await db.insert(projects).values({
    id,
    name,
    description: str(input.description, 5000),
    leadId,
    due: input.due as string,
    createdBy: c.get('me').id,
  })
  await setProjectLeads(db, id, extraLeads, leadId)
  const detail = (await projectDetail(db, id, viewerToday(c)))!
  const me = c.get('me')
  fireAndForget(
    c,
    notifyUsers(
      db,
      c.env,
      detail.leadIds,
      (lang) =>
        lang === 'ar'
          ? { title: 'مشروع جديد لك', body: `${me.name}: ${detail.name}`, url: `/projects/${detail.id}`, tag: `proj-${detail.id}` }
          : { title: 'New project assigned', body: `${me.name}: ${detail.name}`, url: `/projects/${detail.id}`, tag: `proj-${detail.id}` },
      me.id,
    ),
  )
  return c.json({ project: detail }, 201)
})

workRoutes.get('/projects/:id', async (c) => {
  const project = await projectDetail(getDb(c.env.DB), c.req.param('id'), viewerToday(c))
  return project ? c.json({ project }) : fail(c, 'not_found', 404)
})

workRoutes.patch('/projects/:id', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const project = await db.select().from(projects).where(eq(projects.id, id)).get()
  if (!project) return fail(c, 'not_found', 404)
  if ('due' in input) return fail(c, 'reason_required')
  const set: Partial<typeof projects.$inferInsert> = {}
  if (input.name !== undefined) {
    const name = str(input.name, 120)
    if (!name) return fail(c, 'name_required')
    set.name = name
  }
  if (input.description !== undefined) set.description = str(input.description, 5000)
  let nextLeads: string[] | undefined
  if (input.leadIds !== undefined) {
    const want = await validUserIds(db, input.leadIds)
    if (!want.length) return fail(c, 'bad_request')
    set.leadId = want[0]
    nextLeads = want.slice(1)
  } else if (input.leadId !== undefined) {
    if (!(await exists(db, users, input.leadId))) return fail(c, 'bad_request')
    set.leadId = input.leadId as string
  }
  const status = oneOf(input.status, PROJECT_STATUSES)
  if (status && status !== project.status) {
    set.status = status
    set.doneAt = status === 'done' ? Date.now() : null
  }
  const prevLeadRows = await db.select({ userId: projectLeads.userId }).from(projectLeads).where(eq(projectLeads.projectId, id)).all()
  const prevLeads = new Set([project.leadId, ...prevLeadRows.map((l) => l.userId)])

  if (Object.keys(set).length) await db.update(projects).set(set).where(eq(projects.id, id))
  const primaryLead = set.leadId ?? project.leadId
  if (nextLeads !== undefined) await setProjectLeads(db, id, nextLeads, primaryLead)
  else if (set.leadId) {
    await db.delete(projectLeads).where(and(eq(projectLeads.projectId, id), eq(projectLeads.userId, set.leadId)))
  }
  const detail = (await projectDetail(db, id, viewerToday(c)))!
  const me = c.get('me')
  const added = detail.leadIds.filter((u) => !prevLeads.has(u))
  if (added.length) {
    fireAndForget(
      c,
      notifyUsers(
        db,
        c.env,
        added,
        (lang) =>
          lang === 'ar'
            ? { title: 'أصبحت مسؤولاً عن مشروع', body: `${me.name}: ${detail.name}`, url: `/projects/${detail.id}`, tag: `proj-${detail.id}` }
            : { title: 'Added as project responsible', body: `${me.name}: ${detail.name}`, url: `/projects/${detail.id}`, tag: `proj-${detail.id}` },
        me.id,
      ),
    )
  }
  return c.json({ project: detail })
})

workRoutes.post('/projects/:id/move-deadline', async (c) => {
  const id = c.req.param('id')
  const input = await readBody(c)
  const db = getDb(c.env.DB)
  const project = await db.select().from(projects).where(eq(projects.id, id)).get()
  if (!project) return fail(c, 'not_found', 404)
  if (project.status === 'done') return fail(c, 'bad_request')
  const reason = str(input.reason, 500)
  if (!reason) return fail(c, 'reason_required')
  const err = dueProblem(input.to)
  if (err) return fail(c, err)
  const to = input.to as string
  if (to <= project.due) return fail(c, 'date_not_later')
  await db.batch([
    db.insert(deadlineMoves).values({ id: newId(), projectId: id, fromDate: project.due, toDate: to, reason, userId: c.get('me').id }),
    db.update(projects).set({ due: to }).where(eq(projects.id, id)),
  ])
  const detail = (await projectDetail(db, id, viewerToday(c)))!
  const me = c.get('me')
  fireAndForget(
    c,
    notifyUsers(
      db,
      c.env,
      detail.leadIds,
      (lang) =>
        lang === 'ar'
          ? { title: 'تم تأجيل موعد مشروع', body: `${detail.name} → ${to}`, url: `/projects/${detail.id}`, tag: `proj-due-${detail.id}` }
          : { title: 'Project deadline moved', body: `${detail.name} → ${to}`, url: `/projects/${detail.id}`, tag: `proj-due-${detail.id}` },
      me.id,
    ),
  )
  return c.json({ project: detail })
})
