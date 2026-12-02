import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { call, createTestEnv, day, login, PASSWORD, seed } from './test/harness'

let proxy: Awaited<ReturnType<typeof createTestEnv>>
let env: any
let admin: string
let member: string

beforeAll(async () => {
  proxy = await createTestEnv()
  env = proxy.env
  await seed(env)
  admin = await login(env, 'admin@spark.test')
  member = await login(env, 'member@spark.test')
})
afterAll(() => proxy?.dispose())

describe('sign-in', () => {
  it('rejects a wrong password and an inactive account the same way', async () => {
    expect((await call(env, '/api/auth/login', { body: { email: 'member@spark.test', password: 'nope' } })).json.error).toBe('invalid_login')
    expect((await call(env, '/api/auth/login', { body: { email: 'off@spark.test', password: PASSWORD } })).json.error).toBe('invalid_login')
  })
  it('locks after five wrong passwords', async () => {
    for (let i = 0; i < 5; i++) await call(env, '/api/auth/login', { body: { email: 'off@spark.test', password: 'x' } })
    // inactive accounts also lock: the response no longer reveals anything else
    const res = await call(env, '/api/auth/login', { body: { email: 'off@spark.test', password: PASSWORD } })
    expect(res.status).toBe(423)
  })
  it('guards every other route, known or not', async () => {
    expect((await call(env, '/api/bootstrap')).status).toBe(401)
    expect((await call(env, '/api/whatever')).status).toBe(401)
    expect((await call(env, '/api/bootstrap', { cookie: member })).status).toBe(200)
  })
  it('blocks cross-site writes', async () => {
    const res = await call(env, '/api/categories', { cookie: member, origin: 'https://evil.test', body: { name: 'x' } })
    expect(res.status).toBe(403)
  })
  it('signs out', async () => {
    const c = await login(env, 'member@spark.test')
    await call(env, '/api/auth/logout', { cookie: c, method: 'POST' })
    expect((await call(env, '/api/bootstrap', { cookie: c })).status).toBe(401)
  })
})

describe('projects and tasks', () => {
  let projectId: string
  let taskId: string

  it('needs a deadline for a project', async () => {
    expect((await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4', categoryId: 'c-dev' } })).json.error).toBe('due_required')
    expect((await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4', categoryId: 'c-dev', due: day(-10) } })).json.error).toBe('due_in_past')
    const res = await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4', categoryId: 'c-dev', due: day(20) } })
    expect(res.status).toBe(201)
    projectId = res.json.project.id
    expect(res.json.project.leadId).toBe('u-member')
  })

  it('needs a title and a deadline for a task; category comes from the project', async () => {
    expect((await call(env, '/api/tasks', { cookie: member, body: { title: 'x', projectId } })).json.error).toBe('due_required')
    expect((await call(env, '/api/tasks', { cookie: member, body: { due: day(3), projectId } })).json.error).toBe('title_required')
    const res = await call(env, '/api/tasks', {
      cookie: member,
      body: { title: 'Fix login', projectId, due: day(3), assigneeId: 'u-admin', memberIds: ['u-member', 'u-admin', 'nobody'], checklist: ['a', 'b', ''] },
    })
    expect(res.status).toBe(201)
    const t = res.json.task
    taskId = t.id
    expect(t.categoryId).toBe('c-dev')
    expect(t.memberIds).toEqual(['u-member'])
    expect(t.checkTotal).toBe(2)
  })

  it('never changes a deadline through a plain edit', async () => {
    expect((await call(env, `/api/tasks/${taskId}`, { cookie: member, method: 'PATCH', body: { due: day(9) } })).json.error).toBe('reason_required')
    expect((await call(env, `/api/projects/${projectId}`, { cookie: member, method: 'PATCH', body: { due: day(40) } })).json.error).toBe('reason_required')
  })

  it('moves a deadline only later, with a reason, and logs it', async () => {
    const url = `/api/tasks/${taskId}/move-deadline`
    expect((await call(env, url, { cookie: member, body: { to: day(5) } })).json.error).toBe('reason_required')
    expect((await call(env, url, { cookie: member, body: { to: day(2), reason: 'r' } })).json.error).toBe('date_not_later')
    const res = await call(env, url, { cookie: member, body: { to: day(5), reason: 'Waiting for the client' } })
    expect(res.status).toBe(200)
    expect(res.json.task.due).toBe(day(5))
    expect(res.json.task.moveCount).toBe(1)
    expect(res.json.task.moves[0]).toMatchObject({ fromDate: day(3), toDate: day(5), reason: 'Waiting for the client', userId: 'u-member' })

    const p = await call(env, `/api/projects/${projectId}/move-deadline`, { cookie: member, body: { to: day(30), reason: 'Scope grew' } })
    expect(p.json.project.due).toBe(day(30))
    expect(p.json.project.moves).toHaveLength(1)
  })

  it('tracks status, checklist and comments', async () => {
    let t = (await call(env, `/api/tasks/${taskId}`, { cookie: member, method: 'PATCH', body: { status: 'done' } })).json.task
    expect(t.doneAt).toBeTypeOf('number')
    expect((await call(env, `/api/tasks/${taskId}/move-deadline`, { cookie: member, body: { to: day(9), reason: 'r' } })).status).toBe(400)
    t = (await call(env, `/api/tasks/${taskId}`, { cookie: member, method: 'PATCH', body: { status: 'doing' } })).json.task
    expect(t.doneAt).toBeNull()

    const item = t.checklist[0].id
    t = (await call(env, `/api/checklist/${item}`, { cookie: member, method: 'PATCH', body: { done: true } })).json.task
    expect(t.checkDone).toBe(1)
    t = (await call(env, `/api/tasks/${taskId}/comments`, { cookie: admin, body: { body: 'On it' } })).json.task
    expect(t.comments).toEqual([expect.objectContaining({ userId: 'u-admin', body: 'On it' })])
  })

  it('counts late tasks per project against the viewer’s day', async () => {
    const res = await call(env, `/api/projects?today=${day(10)}`, { cookie: member })
    const p = res.json.projects.find((x: any) => x.id === projectId)
    expect(p).toMatchObject({ taskCount: 1, doneCount: 0, lateCount: 1, moveCount: 1 })
    expect(p.memberIds.sort()).toEqual(['u-admin', 'u-member'])
  })
})

describe('team and categories', () => {
  it('only an admin adds people', async () => {
    const body = { name: 'Lina', email: 'lina@spark.test', password: 'long enough pw' }
    expect((await call(env, '/api/people', { cookie: member, body })).status).toBe(403)
    expect((await call(env, '/api/people', { cookie: admin, body: { ...body, password: 'short' } })).json.error).toBe('password_too_short')
    expect((await call(env, '/api/people', { cookie: admin, body })).status).toBe(201)
    expect((await call(env, '/api/people', { cookie: admin, body })).json.error).toBe('email_taken')
    await login(env, 'lina@spark.test', 'long enough pw')
  })
  it('anyone adds a category; only an admin turns one off', async () => {
    const res = await call(env, '/api/categories', { cookie: member, body: { name: 'Video', tone: 'violet' } })
    expect(res.json.category).toMatchObject({ name: 'Video', tone: 'violet', active: true })
    const id = res.json.category.id
    expect((await call(env, `/api/categories/${id}`, { cookie: member, method: 'PATCH', body: { active: false } })).status).toBe(403)
    expect((await call(env, `/api/categories/${id}`, { cookie: admin, method: 'PATCH', body: { active: false } })).json.category.active).toBe(false)
  })
  it('turning someone off signs them out', async () => {
    const lina = await login(env, 'lina@spark.test', 'long enough pw')
    const boot = await call(env, '/api/bootstrap', { cookie: admin })
    const id = boot.json.people.find((p: any) => p.email === 'lina@spark.test').id
    await call(env, `/api/people/${id}`, { cookie: admin, method: 'PATCH', body: { active: false } })
    expect((await call(env, '/api/bootstrap', { cookie: lina })).status).toBe(401)
  })
})
