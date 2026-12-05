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

  it('needs a deadline for a project and ignores categoryId', async () => {
    expect((await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4' } })).json.error).toBe('due_required')
    expect((await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4', due: day(-10) } })).json.error).toBe('due_in_past')
    const res = await call(env, '/api/projects', { cookie: member, body: { name: 'EMS v1.4', categoryId: 'non-existent', due: day(20) } })
    expect(res.status).toBe(201)
    projectId = res.json.project.id
    expect(res.json.project.leadId).toBe('u-member')
    expect(res.json.project.categoryIds).toEqual([])
    expect(res.json.project.categoryId).toBeUndefined()

    const patchRes = await call(env, `/api/projects/${projectId}`, { cookie: member, method: 'PATCH', body: { categoryId: 'non-existent', name: 'EMS v1.5' } })
    expect(patchRes.status).toBe(200)
    expect(patchRes.json.project.name).toBe('EMS v1.5')
    expect(patchRes.json.project.categoryIds).toEqual([])
  })

  it('needs a title and a deadline for a task; defaults to first active category and derives project categoryIds', async () => {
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
    expect(t.doneNote).toBeNull()
    expect(t.attachments).toEqual([])

    const res2 = await call(env, '/api/tasks', {
      cookie: member,
      body: { title: 'Launch post', projectId, categoryId: 'c-social', due: day(4) },
    })
    expect(res2.status).toBe(201)
    expect(res2.json.task.categoryId).toBe('c-social')

    const proj = await call(env, `/api/projects/${projectId}`, { cookie: member })
    expect(proj.status).toBe(200)
    expect(proj.json.project.categoryIds.sort()).toEqual(['c-dev', 'c-social'])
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

  it('tracks status, doneNote, checklist and comments', async () => {
    let t = (await call(env, `/api/tasks/${taskId}`, { cookie: member, method: 'PATCH', body: { status: 'done', doneNote: 'Shipped PR #42' } })).json.task
    expect(t.doneAt).toBeTypeOf('number')
    expect(t.doneNote).toBe('Shipped PR #42')
    expect((await call(env, `/api/tasks/${taskId}`, { cookie: member })).json.task.doneNote).toBe('Shipped PR #42')
    expect((await call(env, `/api/tasks/${taskId}/move-deadline`, { cookie: member, body: { to: day(9), reason: 'r' } })).status).toBe(400)
    t = (await call(env, `/api/tasks/${taskId}`, { cookie: member, method: 'PATCH', body: { status: 'doing' } })).json.task
    expect(t.doneAt).toBeNull()
    expect(t.doneNote).toBe('Shipped PR #42')

    const item = t.checklist[0].id
    t = (await call(env, `/api/checklist/${item}`, { cookie: member, method: 'PATCH', body: { done: true } })).json.task
    expect(t.checkDone).toBe(1)
    t = (await call(env, `/api/tasks/${taskId}/comments`, { cookie: admin, body: { body: 'On it' } })).json.task
    expect(t.comments).toEqual([expect.objectContaining({ userId: 'u-admin', body: 'On it' })])
  })

  it('counts late tasks per project against the viewer’s day', async () => {
    const res = await call(env, `/api/projects?today=${day(10)}`, { cookie: member })
    const p = res.json.projects.find((x: any) => x.id === projectId)
    expect(p).toMatchObject({ taskCount: 2, doneCount: 0, lateCount: 2, moveCount: 1 })
    expect(p.memberIds.sort()).toEqual(['u-admin', 'u-member'])
  })

  it('supports multiple assignees on a task and multiple responsibles on a project', async () => {
    const pRes = await call(env, '/api/projects', {
      cookie: admin,
      body: { name: 'Multi lead project', due: day(10), leadIds: ['u-admin', 'u-member'] },
    })
    expect(pRes.status).toBe(201)
    expect(pRes.json.project.leadId).toBe('u-admin')
    expect(pRes.json.project.leadIds).toEqual(['u-admin', 'u-member'])
    expect(pRes.json.project.memberIds).toEqual(expect.arrayContaining(['u-admin', 'u-member']))

    // Update project responsibles and reject empty leadIds
    expect((await call(env, `/api/projects/${pRes.json.project.id}`, { cookie: admin, method: 'PATCH', body: { leadIds: [] } })).status).toBe(400)
    const pPatch = await call(env, `/api/projects/${pRes.json.project.id}`, {
      cookie: admin,
      method: 'PATCH',
      body: { leadIds: ['u-member', 'u-admin'] },
    })
    expect(pPatch.status).toBe(200)
    expect(pPatch.json.project.leadId).toBe('u-member')
    expect(pPatch.json.project.leadIds).toEqual(['u-member', 'u-admin'])

    // Create task with multiple assignees
    const tRes = await call(env, '/api/tasks', {
      cookie: admin,
      body: { title: 'Multi assignee task', projectId: pRes.json.project.id, due: day(5), assigneeIds: ['u-member', 'u-admin'] },
    })
    expect(tRes.status).toBe(201)
    expect(tRes.json.task.assigneeId).toBe('u-member')
    expect(tRes.json.task.assigneeIds).toEqual(['u-member', 'u-admin'])
    expect(tRes.json.task.memberIds).toEqual(['u-admin'])

    // Update task assignees and reject empty assigneeIds
    expect((await call(env, `/api/tasks/${tRes.json.task.id}`, { cookie: admin, method: 'PATCH', body: { assigneeIds: [] } })).status).toBe(400)
    const tPatch = await call(env, `/api/tasks/${tRes.json.task.id}`, {
      cookie: admin,
      method: 'PATCH',
      body: { assigneeIds: ['u-admin'] },
    })
    expect(tPatch.status).toBe(200)
    expect(tPatch.json.task.assigneeIds).toEqual(['u-admin'])
    expect(tPatch.json.task.memberIds).toEqual([])
  })

  it('supports coming and postponed project statuses', async () => {
    const created = await call(env, '/api/projects', {
      cookie: admin,
      body: { name: 'Upcoming launch', due: day(20), status: 'coming' },
    })
    expect(created.status).toBe(201)
    expect(created.json.project.status).toBe('coming')

    const id = created.json.project.id
    const postponed = await call(env, `/api/projects/${id}`, {
      cookie: member,
      method: 'PATCH',
      body: { status: 'postponed' },
    })
    expect(postponed.status).toBe(200)
    expect(postponed.json.project.status).toBe('postponed')
    expect(postponed.json.project.doneAt).toBeNull()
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
  it('anyone adds a category; only an admin edits, turns off or deletes one', async () => {
    const res = await call(env, '/api/categories', { cookie: member, body: { name: 'Video', tone: 'violet' } })
    expect(res.json.category).toMatchObject({ name: 'Video', tone: 'violet', active: true })
    const id = res.json.category.id

    // Non-admin cannot edit or delete
    expect((await call(env, `/api/categories/${id}`, { cookie: member, method: 'PATCH', body: { name: 'Nope' } })).status).toBe(403)
    expect((await call(env, `/api/categories/${id}`, { cookie: member, method: 'PATCH', body: { active: false } })).status).toBe(403)
    expect((await call(env, `/api/categories/${id}`, { cookie: member, method: 'DELETE' })).status).toBe(403)

    // Admin renames and recolours
    const edited = await call(env, `/api/categories/${id}`, { cookie: admin, method: 'PATCH', body: { name: 'Motion', tone: 'teal' } })
    expect(edited.status).toBe(200)
    expect(edited.json.category).toMatchObject({ name: 'Motion', tone: 'teal', active: true })

    // Create a task using this category, then delete the category -> task moves to another active category
    const taskRes = await call(env, '/api/tasks', { cookie: admin, body: { title: 'Edit reel', categoryId: id, due: day(3) } })
    expect(taskRes.status).toBe(201)
    const delRes = await call(env, `/api/categories/${id}`, { cookie: admin, method: 'DELETE' })
    expect(delRes.status).toBe(200)
    expect(delRes.json.deleted).toBe(id)
    expect(delRes.json.movedCount).toBe(1)
    expect(delRes.json.reassignedTo).toBeTruthy()
    expect(delRes.json.reassignedTo).not.toBe(id)
    const afterTask = await call(env, `/api/tasks/${taskRes.json.task.id}`, { cookie: admin })
    expect(afterTask.json.task.categoryId).toBe(delRes.json.reassignedTo)

    // Cannot delete the last remaining active category
    const boot = await call(env, '/api/bootstrap', { cookie: admin })
    const activeIds: string[] = boot.json.categories.filter((c: any) => c.active).map((c: any) => c.id)
    for (const cid of activeIds.slice(1)) {
      expect((await call(env, `/api/categories/${cid}`, { cookie: admin, method: 'DELETE' })).status).toBe(200)
    }
    const lastDel = await call(env, `/api/categories/${activeIds[0]}`, { cookie: admin, method: 'DELETE' })
    expect(lastDel.status).toBe(400)
    expect(lastDel.json.error).toBe('last_category')
  })
  it('turning someone off signs them out', async () => {
    const lina = await login(env, 'lina@spark.test', 'long enough pw')
    const boot = await call(env, '/api/bootstrap', { cookie: admin })
    const id = boot.json.people.find((p: any) => p.email === 'lina@spark.test').id
    await call(env, `/api/people/${id}`, { cookie: admin, method: 'PATCH', body: { active: false } })
    expect((await call(env, '/api/bootstrap', { cookie: lina })).status).toBe(401)
  })
  it('tracks lastSeenAt and exposes it only to admins', async () => {
    const memberBoot = await call(env, '/api/bootstrap', { cookie: member })
    expect(memberBoot.status).toBe(200)
    for (const p of memberBoot.json.people) {
      expect('lastSeenAt' in p).toBe(false)
    }

    const adminBoot = await call(env, '/api/bootstrap', { cookie: admin })
    expect(adminBoot.status).toBe(200)
    const adminPerson = adminBoot.json.people.find((p: any) => p.id === 'u-admin')
    const memberPerson = adminBoot.json.people.find((p: any) => p.id === 'u-member')
    const offPerson = adminBoot.json.people.find((p: any) => p.id === 'u-off')
    expect(adminPerson.lastSeenAt).toBeTypeOf('number')
    expect(memberPerson.lastSeenAt).toBeTypeOf('number')
    expect(offPerson.lastSeenAt).toBeNull()

    // Backdate member's last_seen_at beyond the throttle window, then make an authenticated request
    const oldTs = Date.now() - 120_000
    await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(oldTs, 'u-member').run()
    expect((await call(env, '/api/bootstrap', { cookie: member })).status).toBe(200)

    const afterBoot = await call(env, '/api/bootstrap', { cookie: admin })
    const updatedMember = afterBoot.json.people.find((p: any) => p.id === 'u-member')
    expect(updatedMember.lastSeenAt).toBeGreaterThan(oldTs)
  })
})

describe('photos, attachments and file serving', () => {
  it('uploads, serves, replaces and deletes user photos with permission checks', async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    const form1 = new FormData()
    form1.append('file', new File([pngBytes], 'avatar.png', { type: 'image/png' }))

    // Self upload succeeds
    const up = await call(env, '/api/users/u-member/photo', { cookie: member, method: 'PUT', formData: form1 })
    expect(up.status).toBe(200)
    const firstUrl: string = up.json.photoUrl
    expect(firstUrl).toMatch(/^\/api\/files\/photos\/u-member\//)
    expect(up.json.person.photoUrl).toBe(firstUrl)

    // Reflected in bootstrap (me and people)
    const boot = await call(env, '/api/bootstrap', { cookie: member })
    expect(boot.json.me.photoUrl).toBe(firstUrl)
    expect(boot.json.people.find((p: any) => p.id === 'u-member').photoUrl).toBe(firstUrl)

    // Unauthenticated file fetch is 401
    expect((await call(env, firstUrl)).status).toBe(401)

    // Authenticated file fetch serves image inline with private immutable cache-control and ETag
    const imgRes = await call(env, firstUrl, { cookie: member })
    expect(imgRes.status).toBe(200)
    expect(imgRes.headers.get('content-type')).toBe('image/png')
    expect(imgRes.headers.get('content-disposition')).toBe('inline')
    expect(imgRes.headers.get('cache-control')).toBe('private, max-age=31536000, immutable')
    expect(imgRes.headers.get('x-content-type-options')).toBe('nosniff')
    expect(imgRes.headers.get('etag')).toBeTruthy()
    expect(imgRes.bytes).toEqual(pngBytes)

    // Conditional request with matching ETag returns 304
    const notMod = await call(env, firstUrl, { cookie: member, headers: { 'if-none-match': imgRes.headers.get('etag')! } })
    expect(notMod.status).toBe(304)

    // Another non-admin member cannot upload or delete someone else's photo
    const formOther = new FormData()
    formOther.append('file', new File([pngBytes], 'a.png', { type: 'image/png' }))
    expect((await call(env, '/api/users/u-admin/photo', { cookie: member, method: 'PUT', formData: formOther })).status).toBe(403)
    expect((await call(env, '/api/users/u-admin/photo', { cookie: member, method: 'DELETE' })).status).toBe(403)

    // Admin upload for another user replaces and deletes old R2 object
    const webpBytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4])
    const form2 = new FormData()
    form2.append('file', new File([webpBytes], 'new.webp', { type: 'image/webp' }))
    const upAdmin = await call(env, '/api/users/u-member/photo', { cookie: admin, method: 'POST', formData: form2 })
    expect(upAdmin.status).toBe(200)
    const secondUrl: string = upAdmin.json.photoUrl
    expect(secondUrl).not.toBe(firstUrl)
    expect((await call(env, firstUrl, { cookie: admin })).status).toBe(404)
    expect((await call(env, secondUrl, { cookie: admin })).status).toBe(200)

    // Reject invalid photo type
    const badType = new FormData()
    badType.append('file', new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }))
    const badRes = await call(env, '/api/users/u-member/photo', { cookie: member, method: 'PUT', formData: badType })
    expect(badRes.status).toBe(400)
    expect(badRes.json.error).toBe('invalid_file_type')

    // Admin deletes user photo
    const del = await call(env, '/api/users/u-member/photo', { cookie: admin, method: 'DELETE' })
    expect(del.status).toBe(200)
    expect(del.json.photoUrl).toBeNull()
    expect(del.json.person.photoUrl).toBeNull()
    expect((await call(env, secondUrl, { cookie: admin })).status).toBe(404)
  })

  it('guards /api/files against traversal and missing keys', async () => {
    expect((await call(env, '/api/files/photos/%2e%2e%2fsecret', { cookie: member })).status).toBe(400)
    expect((await call(env, '/api/files/photos/..%2fsecret', { cookie: member })).status).toBe(400)
    expect((await call(env, '/api/files/photos/%5csecret', { cookie: member })).status).toBe(400)
    expect((await call(env, '/api/files/photos/u-member/does-not-exist', { cookie: member })).status).toBe(404)
  })

  it('uploads, lists, serves, rejects oversized and deletes task attachments', async () => {
    const taskRes = await call(env, '/api/tasks', {
      cookie: member,
      body: { title: 'Attachment task', due: day(5) },
    })
    expect(taskRes.status).toBe(201)
    const tId: string = taskRes.json.task.id

    // Upload description attachment (non-image with non-ASCII filename)
    const pdfForm = new FormData()
    pdfForm.append('kind', 'description')
    pdfForm.append('file', new File([new TextEncoder().encode('%PDF-1.4 spec')], 'تقرير (final).pdf', { type: 'application/pdf' }))
    const upDesc = await call(env, `/api/tasks/${tId}/attachments`, { cookie: member, formData: pdfForm })
    expect(upDesc.status).toBe(201)
    const descAtt = upDesc.json.attachment
    expect(descAtt).toMatchObject({
      taskId: tId,
      kind: 'description',
      name: 'تقرير (final).pdf',
      contentType: 'application/pdf',
      uploadedBy: 'u-member',
    })
    expect(descAtt.url).toMatch(new RegExp(`^/api/files/attachments/${tId}/`))

    // Upload done attachment
    const doneForm = new FormData()
    doneForm.append('kind', 'done')
    doneForm.append('file', new File(['done proof'], 'proof.txt', { type: 'text/plain' }))
    const upDone = await call(env, `/api/tasks/${tId}/attachments`, { cookie: admin, formData: doneForm })
    expect(upDone.status).toBe(201)
    const doneAtt = upDone.json.attachment
    expect(doneAtt.kind).toBe('done')

    // Appears in GET /api/tasks/:id
    const detail = await call(env, `/api/tasks/${tId}`, { cookie: member })
    expect(detail.status).toBe(200)
    expect(detail.json.task.attachments).toHaveLength(2)

    // Non-image served with attachment disposition + RFC 5987 filename
    const fileRes = await call(env, descAtt.url, { cookie: admin })
    expect(fileRes.status).toBe(200)
    expect(fileRes.headers.get('content-type')).toBe('application/pdf')
    expect(fileRes.headers.get('content-disposition')).toMatch(/^attachment; filename="[^"]+"; filename\*=UTF-8''/)
    expect(fileRes.headers.get('content-disposition')).toContain(encodeURIComponent('تقرير (final).pdf').replace(/[!'()*]/g, (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase()))
    expect(fileRes.headers.get('cache-control')).toBe('private, max-age=31536000, immutable')

    // Over 25 MB rejected with 413 file_too_large (fast content-length check + real >25MB File check)
    const smallForm = new FormData()
    smallForm.append('kind', 'description')
    smallForm.append('file', new File(['x'], 'small.txt', { type: 'text/plain' }))
    const clReject = await call(env, `/api/tasks/${tId}/attachments`, {
      cookie: member,
      formData: smallForm,
      headers: { 'content-length': String(27 * 1024 * 1024) },
    })
    expect(clReject.status).toBe(413)
    expect(clReject.json.error).toBe('file_too_large')

    const bigForm = new FormData()
    bigForm.append('kind', 'description')
    bigForm.append('file', new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'huge.bin', { type: 'application/octet-stream' }))
    const bigReject = await call(env, `/api/tasks/${tId}/attachments`, { cookie: member, formData: bigForm })
    expect(bigReject.status).toBe(413)
    expect(bigReject.json.error).toBe('file_too_large')

    // Delete: non-uploader non-admin gets 403
    expect((await call(env, `/api/attachments/${doneAtt.id}`, { cookie: member, method: 'DELETE' })).status).toBe(403)

    // Uploader deletes own attachment -> R2 object gone
    expect((await call(env, `/api/attachments/${descAtt.id}`, { cookie: member, method: 'DELETE' })).status).toBe(200)
    expect((await call(env, descAtt.url, { cookie: member })).status).toBe(404)

    // Admin deletes remaining attachment
    expect((await call(env, `/api/attachments/${doneAtt.id}`, { cookie: admin, method: 'DELETE' })).status).toBe(200)
    expect((await call(env, doneAtt.url, { cookie: admin })).status).toBe(404)
  })
})

describe('web push subscriptions', () => {
  it('stores and removes push subscriptions for the signed-in user', async () => {
    expect((await call(env, '/api/push/key')).status).toBe(401)
    const keyRes = await call(env, '/api/push/key', { cookie: member })
    expect(keyRes.status).toBe(200)
    expect('publicKey' in keyRes.json).toBe(true)

    const bad = await call(env, '/api/push/subscribe', { cookie: member, body: { endpoint: 'http://insecure.test', keys: { p256dh: 'a', auth: 'b' } } })
    expect(bad.status).toBe(400)

    const subBody = {
      endpoint: 'https://push.example.test/sub-1',
      keys: { p256dh: 'BOr7fakePublicKeyForTest', auth: 'fakeAuthSecret' },
    }
    expect((await call(env, '/api/push/subscribe', { cookie: member, body: subBody })).status).toBe(200)
    // Re-subscribing same endpoint updates cleanly
    expect((await call(env, '/api/push/subscribe', { cookie: member, body: subBody })).status).toBe(200)
    // Unsubscribe removes it
    expect((await call(env, '/api/push/subscribe', { cookie: member, method: 'DELETE', body: { endpoint: subBody.endpoint } })).status).toBe(200)
  })
})

describe('billing', () => {
  let subId: string
  it('needs a name, an amount and a renewal day', async () => {
    expect((await call(env, '/api/billing/subscriptions', { cookie: member, body: { amount: 20, renewsOn: day(5) } })).json.error).toBe('name_required')
    expect((await call(env, '/api/billing/subscriptions', { cookie: member, body: { name: 'Claude', amount: 0, renewsOn: day(5) } })).json.error).toBe('amount_required')
    expect((await call(env, '/api/billing/subscriptions', { cookie: member, body: { name: 'Claude', amount: 20 } })).json.error).toBe('due_required')
  })
  it('adds a subscription in cents, paid by the chosen person', async () => {
    const res = await call(env, '/api/billing/subscriptions', {
      cookie: member,
      body: { name: 'Claude', amount: '20.50', cycle: 'monthly', renewsOn: '2027-01-31', payerId: 'u-admin', tone: 'orange' },
    })
    expect(res.status).toBe(201)
    subId = res.json.subscription.id
    expect(res.json.subscription).toMatchObject({ amount: 2050, payerId: 'u-admin', cycle: 'monthly', tone: 'orange', active: true })
    // an inactive person can't be the payer
    const bad = await call(env, `/api/billing/subscriptions/${subId}`, { cookie: member, method: 'PATCH', body: { payerId: 'u-off' } })
    expect(bad.json.error).toBe('bad_request')
  })
  it('logs a payment and moves the renewal one cycle on, then undoes it', async () => {
    const res = await call(env, `/api/billing/subscriptions/${subId}/pay`, { cookie: member, body: { paidOn: '2027-01-30' } })
    expect(res.status).toBe(201)
    expect(res.json.payment).toMatchObject({ amount: 2050, payerId: 'u-admin', periodFrom: '2027-01-31', paidOn: '2027-01-30' })
    expect(res.json.subscription.renewsOn).toBe('2027-02-28')
    const list = await call(env, '/api/billing', { cookie: admin })
    expect(list.json.payments).toHaveLength(1)
    // only the person who logged it, or an admin, can undo
    const other = await call(env, '/api/billing/subscriptions', { cookie: admin, body: { name: 'X', amount: 1, renewsOn: day(3) } })
    const p2 = await call(env, `/api/billing/subscriptions/${other.json.subscription.id}/pay`, { cookie: admin, body: {} })
    expect((await call(env, `/api/billing/payments/${p2.json.payment.id}`, { cookie: member, method: 'DELETE' })).status).toBe(403)
    const undo = await call(env, `/api/billing/payments/${res.json.payment.id}`, { cookie: member, method: 'DELETE' })
    expect(undo.json.subscription.renewsOn).toBe('2027-01-31')
  })
  it('stops a subscription instead of deleting it', async () => {
    const res = await call(env, `/api/billing/subscriptions/${subId}`, { cookie: member, method: 'PATCH', body: { active: false } })
    expect(res.json.subscription.active).toBe(false)
    expect((await call(env, `/api/billing/subscriptions/${subId}/pay`, { cookie: member, body: {} })).json.error).toBe('bad_request')
  })
  it('is behind sign-in', async () => {
    expect((await call(env, '/api/billing')).status).toBe(401)
  })
})
