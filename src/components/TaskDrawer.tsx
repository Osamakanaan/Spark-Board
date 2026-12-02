import { ArrowClockwise, Check, Trash, WarningCircle, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import type { TaskDetail } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtFull, fmtMid, fmtShort } from '../lib/format'
import { useStore } from '../store'
import { AttachmentList, AttachmentUploader } from './Attachments'
import { History, MoveDeadlineForm } from './MoveDeadline'
import { Dropdown } from './Pickers'
import { useSetStatus } from './TaskViews'
import { Avatar, bigDue, Moved, priorityOptions, PrioTag, STATUSES, Tag, TONE } from './ui'

const TICK = (
  <svg viewBox="0 0 16 16">
    <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function TaskDrawer() {
  const s = useStore()
  const { t, lang, today } = s
  const id = s.openTaskId
  const [task, setTask] = useState<TaskDetail | null>(null)
  const [fresh, setFresh] = useState(false)
  const [pp, setPp] = useState(false)
  const [step, setStep] = useState('')
  const [comment, setComment] = useState('')
  const [busyAttId, setBusyAttId] = useState<string | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const setStatus = useSetStatus()

  useEffect(() => {
    setPp(false)
    setStep('')
    setComment('')
    if (!id) return
    let live = true
    api<{ task: TaskDetail }>(`/tasks/${id}`)
      .then((r) => {
        if (!live) return
        setTask(r.task)
        setFresh(true)
        body.current?.scrollTo(0, 0)
      })
      .catch((e) => {
        s.toast(t.errors[errCode(e)])
        s.openTask(null)
      })
    return () => {
      live = false
    }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.lastTaskDetail && s.lastTaskDetail.task.id === id) {
      setTask(s.lastTaskDetail.task)
    }
  }, [s.lastTaskDetail, id])

  useEffect(() => {
    if (fresh) {
      const h = setTimeout(() => setFresh(false), 700)
      return () => clearTimeout(h)
    }
  }, [fresh])

  const apply = (next: TaskDetail) => {
    setTask(next)
    s.putTask(next)
  }
  const call = async (path: string, init: { method?: string; body?: unknown }) => {
    try {
      const r = await api<{ task: TaskDetail }>(path, init)
      apply(r.task)
      return r.task
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    }
  }
  const patch = (body: Record<string, unknown>) => call(`/tasks/${task!.id}`, { method: 'PATCH', body })
  const deleteAttachment = async (attId: string) => {
    setBusyAttId(attId)
    try {
      await api(`/attachments/${attId}`, { method: 'DELETE' })
      if (!task) return
      apply({ ...task, attachments: task.attachments.filter((a) => a.id !== attId) })
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusyAttId(null)
    }
  }

  const on = !!id && !!task && task.id === id
  const tk = task
  const done = tk?.status === 'done'
  const big = tk ? bigDue(t, tk.due, done, today) : null
  const proj = tk ? s.project(tk.projectId) : undefined
  const checkDone = tk?.checklist.filter((c) => c.done).length ?? 0

  return (
    <aside className={`drawer ${on ? 'on' : ''} ${fresh ? '' : 'still'}`} aria-hidden={!on} aria-label={tk?.title}>
      {tk && (
        <>
          <div className="dh">
            <span className="tags">
              <Tag categoryId={tk.categoryId} />
              <PrioTag priority={tk.priority} />
              <Moved n={tk.moveCount} />
            </span>
            <div className="grow" />
            <button className="ibtn" onClick={() => s.openTask(null)} aria-label={t.close}>
              <X className="icon" weight="bold" />
            </button>
          </div>
          <div className="db" ref={body}>
            <div>
              <input
                className="title-in"
                key={`t${tk.id}${tk.title}`}
                defaultValue={tk.title}
                aria-label={t.tTitle}
                maxLength={200}
                onBlur={(e) => {
                  const v = e.target.value.trim()
                  if (v && v !== tk.title) patch({ title: v })
                  else e.target.value = tk.title
                }}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <textarea
                className="desc-in"
                key={`d${tk.id}${tk.description}`}
                defaultValue={tk.description}
                placeholder={t.tDesc}
                aria-label={t.tDesc}
                rows={Math.min(8, Math.max(1, tk.description.split('\n').length))}
                onBlur={(e) => {
                  if (e.target.value.trim() !== tk.description) patch({ description: e.target.value.trim() })
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                <AttachmentUploader
                  taskId={tk.id}
                  kind="description"
                  onUploaded={(att) => apply({ ...tk, attachments: [...tk.attachments, att] })}
                />
                <AttachmentList
                  attachments={tk.attachments.filter((a) => a.kind === 'description')}
                  onDelete={deleteAttachment}
                  busyId={busyAttId}
                />
              </div>
            </div>

            <div className={`dl ${big!.kind}`}>
              <span className="l">{t.deadline}</span>
              <span className="b tnum">{big!.text}</span>
              <span className="d tnum">{fmtFull(lang, tk.due)}</span>
              {!done && (
                <button className="pillbtn" onClick={() => setPp(!pp)} aria-expanded={pp}>
                  <ArrowClockwise className="icon" weight="bold" />
                  {t.move}
                </button>
              )}
            </div>
            {pp && (
              <MoveDeadlineForm<{ task: TaskDetail }>
                url={`/tasks/${tk.id}/move-deadline`}
                due={tk.due}
                onCancel={() => setPp(false)}
                onDone={(r) => {
                  apply(r.task)
                  setPp(false)
                  s.setFlash(tk.id)
                }}
              />
            )}

            <dl className="fields">
              <dt>{t.status}</dt>
              <dd>
                <Dropdown
                  value={tk.status}
                  options={STATUSES.map((x) => ({ v: x.id, label: t[x.key], sw: x.color }))}
                  onChange={async (v) => {
                    const r = await setStatus(tk, v)
                    if (r) setTask(r)
                  }}
                  label={t.status}
                />
              </dd>
              <dt>{t.assignee}</dt>
              <dd>
                <Dropdown
                  value={tk.assigneeId}
                  options={s.people.filter((p) => p.active || p.id === tk.assigneeId).map((p) => ({ v: p.id, label: p.name, who: p.id }))}
                  onChange={(v) => patch({ assigneeId: v })}
                  label={t.assignee}
                />
              </dd>
              <dt>{t.helpers}</dt>
              <dd>
                <Dropdown
                  value={null}
                  display={tk.memberIds.length ? tk.memberIds.map((m) => s.person(m)?.name).join('، ') : t.choose}
                  options={s.people
                    .filter((p) => p.active && p.id !== tk.assigneeId)
                    .map((p) => ({ v: p.id, label: (tk.memberIds.includes(p.id) ? '✓ ' : '') + p.name, who: p.id }))}
                  onChange={(v) => patch({ memberIds: tk.memberIds.includes(v) ? tk.memberIds.filter((m) => m !== v) : [...tk.memberIds, v] })}
                  label={t.helpers}
                />
              </dd>
              <dt>{t.priority}</dt>
              <dd>
                <Dropdown value={tk.priority} options={priorityOptions(t)} onChange={(v) => patch({ priority: v })} label={t.priority} />
              </dd>
              <dt>{t.project}</dt>
              <dd>
                <Dropdown
                  value={tk.projectId ?? '-'}
                  options={[
                    { v: '-', label: t.noProject },
                    ...s.projects
                      .filter((p) => p.status !== 'done' || p.id === tk.projectId)
                      .map((p) => ({ v: p.id, label: p.name })),
                  ]}
                  onChange={(v) => patch({ projectId: v === '-' ? null : v })}
                  label={t.project}
                />
              </dd>
              <dt>{t.category}</dt>
              <dd>
                <Dropdown
                  value={tk.categoryId}
                  options={s.categories.filter((c) => c.active || c.id === tk.categoryId).map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))}
                  onChange={(v) => patch({ categoryId: v })}
                  label={t.category}
                />
              </dd>
              <dt>{t.created}</dt>
              <dd className="tnum">
                {fmtMid(lang, tk.createdAt)} · {s.person(tk.createdBy)?.name}
              </dd>
            </dl>
            {proj && proj.due < tk.due && (
              <div className="note" style={{ color: 'var(--late-ink)' }}>
                <WarningCircle className="icon" />
                <span>{t.afterProject(fmtShort(lang, proj.due))}</span>
              </div>
            )}

            <div>
              <div className="sh">
                {t.checklist}{' '}
                {tk.checklist.length > 0 && (
                  <span className="n tnum">
                    {checkDone}/{tk.checklist.length}
                  </span>
                )}
              </div>
              {tk.checklist.length > 0 && (
                <div className="pbar">
                  <span style={{ width: `${(checkDone / tk.checklist.length) * 100}%` }} />
                </div>
              )}
              {tk.checklist.map((c) => (
                <label className="check" key={c.id}>
                  <input
                    type="checkbox"
                    checked={c.done}
                    onChange={(e) => {
                      // Tick right away; the server answer replaces it.
                      setTask({ ...tk, checklist: tk.checklist.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)) })
                      call(`/checklist/${c.id}`, { method: 'PATCH', body: { done: e.target.checked } })
                    }}
                  />
                  <span className="cbx">{TICK}</span>
                  <span className="txt">{c.text}</span>
                  <button
                    type="button"
                    className="del"
                    aria-label="×"
                    onClick={(e) => {
                      e.preventDefault()
                      call(`/checklist/${c.id}`, { method: 'DELETE' })
                    }}
                  >
                    <Trash className="icon" />
                  </button>
                </label>
              ))}
              <form
                className="add-step"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const v = step.trim()
                  if (!v) return
                  setStep('')
                  await call(`/tasks/${tk.id}/checklist`, { body: { text: v } })
                }}
              >
                <input value={step} onChange={(e) => setStep(e.target.value)} placeholder={t.addStep} aria-label={t.addStep} maxLength={300} />
              </form>
            </div>

            <div>
              <div className="sh">{t.history}</div>
              <History
                createdAt={tk.createdAt}
                createdBy={tk.createdBy}
                moves={tk.moves}
                doneAt={tk.doneAt}
                doneBy={tk.assigneeId}
                doneNote={tk.doneNote}
                doneAttachments={tk.attachments.filter((a) => a.kind === 'done')}
                onDeleteAttachment={deleteAttachment}
                busyAttId={busyAttId}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="sh" style={{ margin: 0 }}>
                {t.comments}
              </div>
              {tk.comments.map((c) => (
                <div className="cmt" key={c.id}>
                  <Avatar id={c.userId} />
                  <div className="bub">
                    <small className="tnum">
                      {s.person(c.userId)?.name} · {fmtShort(lang, c.createdAt)}
                    </small>
                    <span style={{ whiteSpace: 'pre-wrap' }}>{c.body}</span>
                  </div>
                </div>
              ))}
              <form
                className="cmt"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const v = comment.trim()
                  if (!v) return
                  setComment('')
                  await call(`/tasks/${tk.id}/comments`, { body: { body: v } })
                  setTimeout(() => body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }), 30)
                }}
              >
                <Avatar id={s.me.id} />
                <input className="bub" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.comment} aria-label={t.comment} autoComplete="off" maxLength={2000} />
              </form>
            </div>
          </div>
          <div className="df">
            {!done ? (
              <button className="pillbtn dark" onClick={() => setStatus(tk, 'done')}>
                <Check className="icon" weight="bold" />
                {t.markDone}
              </button>
            ) : (
              <button
                className="pillbtn line"
                onClick={async () => {
                  const r = await setStatus(tk, 'doing')
                  if (r) setTask(r)
                }}
              >
                {t.reopen}
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  )
}
