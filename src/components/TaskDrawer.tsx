import { ArrowUp, Check, FolderSimple, Plus, Trash, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { TaskDetail, TaskStatus } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtShort } from '../lib/format'
import { useStore } from '../store'
import { AttachmentList, AttachmentUploader } from './Attachments'
import { EditText } from './Grow'
import { DueBlock, Log, MoveDeadlineForm } from './MoveDeadline'
import { Dropdown, PeoplePicker } from './Pickers'
import { Seg } from './Seg'
import { Sheet } from './Sheet'
import { useSetStatus } from './TaskViews'
import { Moved, priorityOptions, Skeleton, STATUSES, Tag, TONE } from './ui'

export function TaskDrawer({ id }: { id: string }) {
  const s = useStore()
  const { t, lang } = s
  const row = s.tasks.find((x) => x.id === id)
  const [full, setFull] = useState<TaskDetail | null>(null)
  const [moving, setMoving] = useState(false)
  const [step, setStep] = useState('')
  const [comment, setComment] = useState('')
  const [busyFile, setBusyFile] = useState<string | null>(null)
  const setStatus = useSetStatus()

  useEffect(() => {
    setFull(null)
    setMoving(false)
    setStep('')
    setComment('')
    let live = true
    api<{ task: TaskDetail }>(`/tasks/${id}`)
      .then((r) => live && setFull(r.task))
      .catch((e) => {
        if (!live) return
        s.toast(t.errors[errCode(e)])
        s.openTask(null)
      })
    return () => {
      live = false
    }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.lastTaskDetail?.task.id === id) setFull(s.lastTaskDetail.task)
  }, [s.lastTaskDetail, id])

  // The list already knows most of it, so the panel opens at once and the rest fills in.
  const tk = full?.id === id ? full : row
  const more = full?.id === id ? full : null

  const apply = (next: TaskDetail) => {
    setFull(next)
    s.putTask(next)
  }
  /** Says whether it was saved. */
  const call = async (path: string, init: { method?: string; body?: unknown }) => {
    try {
      const r = await api<{ task: TaskDetail }>(path, init)
      apply(r.task)
      return true
    } catch (e) {
      s.toast(t.errors[errCode(e)])
      return false
    }
  }
  const patch = (body: Record<string, unknown>) => call(`/tasks/${id}`, { method: 'PATCH', body })
  const deleteFile = async (attId: string) => {
    if (!more) return
    setBusyFile(attId)
    try {
      await api(`/attachments/${attId}`, { method: 'DELETE' })
      apply({ ...more, attachments: more.attachments.filter((a) => a.id !== attId) })
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusyFile(null)
    }
  }
  // What was typed comes back when it could not be saved, if the same task is still open.
  const shownId = useRef(id)
  shownId.current = id
  const addStep = async () => {
    const v = step.trim()
    if (!v) return
    setStep('')
    if (!(await call(`/tasks/${id}/checklist`, { body: { text: v } })) && shownId.current === id) setStep((now) => now || v)
  }
  /** Ticked right away; the server's answer replaces it, and a step that was not saved goes back. */
  const tick = async (stepId: string, done: boolean) => {
    const mark = (on: boolean) => setFull((f) => f && { ...f, checklist: f.checklist.map((x) => (x.id === stepId ? { ...x, done: on } : x)) })
    mark(done)
    if (!(await call(`/checklist/${stepId}`, { method: 'PATCH', body: { done } }))) mark(!done)
  }
  const sendComment = async () => {
    const v = comment.trim()
    if (!v) return
    setComment('')
    if (await call(`/tasks/${id}/comments`, { body: { body: v } })) setTimeout(() => document.querySelector('.log')?.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 40)
    else if (shownId.current === id) setComment((now) => now || v)
  }

  if (!tk)
    return (
      <Sheet side label={t.title} title="" onClose={() => s.openTask(null)}>
        <Skeleton rows={5} />
      </Sheet>
    )

  const done = tk.status === 'done'
  const proj = s.project(tk.projectId)
  const steps = more?.checklist ?? []
  const stepsDone = steps.filter((c) => c.done).length
  const files = more?.attachments.filter((a) => a.kind === 'description') ?? []

  return (
    <Sheet
      side
      label={tk.title}
      onClose={() => s.openTask(null)}
      head={
        <div className="dh-tags">
          <Tag categoryId={tk.categoryId} />
          {proj && (
            <Link to={`/projects/${proj.id}`} className="card-p" title={proj.name}>
              <FolderSimple className="icon" />
              <span dir="auto">{proj.name}</span>
            </Link>
          )}
          <Moved n={tk.moveCount} />
        </div>
      }
      footer={
        <>
          <div className="composer">
            <input
              dir="auto"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                sendComment()
              }}
              placeholder={t.comment}
              aria-label={t.comment}
              autoComplete="off"
              maxLength={2000}
              enterKeyHint="send"
            />
            {comment.trim() && (
              <button type="button" className="send" onClick={sendComment} aria-label={t.send} title={t.send}>
                <ArrowUp className="icon" weight="bold" />
              </button>
            )}
          </div>
          {!comment.trim() &&
            (done ? (
              <button type="button" className="pillbtn line" onClick={() => setStatus(tk, 'doing')}>
                {t.reopen}
              </button>
            ) : (
              <button type="button" className="pillbtn dark" onClick={() => setStatus(tk, 'done')}>
                <Check className="icon" weight="bold" />
                {t.markDone}
              </button>
            ))}
        </>
      }
    >
      <div className="d-text">
        <EditText className="title-in" value={tk.title} required oneLine aria-label={t.tTitle} maxLength={200} onSave={(v) => patch({ title: v })} />
        <EditText className="desc-in" value={tk.description} placeholder={t.tDescPh} aria-label={t.tDesc} maxLength={5000} onSave={(v) => patch({ description: v })} />
        <AttachmentList attachments={files} onDelete={deleteFile} busyId={busyFile} />
        {more && (
          <div className="acts">
            <AttachmentUploader taskId={tk.id} kind="description" onUploaded={(att) => apply({ ...more, attachments: [...more.attachments, att] })} />
          </div>
        )}
      </div>

      <DueBlock due={tk.due} done={done} moving={moving} onMove={() => setMoving(!moving)}>
        {proj && proj.due < tk.due && !done && (
          <p>
            <WarningCircle className="icon" weight="fill" />
            {t.afterProject(fmtShort(lang, proj.due))}
          </p>
        )}
      </DueBlock>
      {moving && (
        <MoveDeadlineForm<{ task: TaskDetail }>
          url={`/tasks/${tk.id}/move-deadline`}
          due={tk.due}
          onCancel={() => setMoving(false)}
          onDone={(r) => {
            apply(r.task)
            setMoving(false)
            s.setFlash(tk.id)
          }}
        />
      )}

      <Seg<TaskStatus> className="track" label={t.status} value={tk.status} onChange={(v) => setStatus(tk, v)} options={STATUSES.map((x) => ({ v: x.id, label: t[x.id] }))} />

      <dl className="fields">
        <dt>{t.assignee}</dt>
        <dd>
          <PeoplePicker className="full" value={tk.assigneeIds} includeIds={tk.assigneeIds} onChange={(ids) => patch({ assigneeIds: ids })} label={t.assignee} />
        </dd>
        <dt>{t.priority}</dt>
        <dd>
          <Dropdown className="full" value={tk.priority} options={priorityOptions(t)} onChange={(v) => patch({ priority: v })} label={t.priority} />
        </dd>
        <dt>{t.project}</dt>
        <dd>
          <Dropdown
            className="full"
            value={tk.projectId ?? '-'}
            options={[{ v: '-', label: t.noProject }, ...s.projects.filter((p) => p.status !== 'done' || p.id === tk.projectId).map((p) => ({ v: p.id, label: p.name }))]}
            onChange={(v) => patch({ projectId: v === '-' ? null : v })}
            label={t.project}
          />
        </dd>
        <dt>{t.category}</dt>
        <dd>
          <Dropdown
            className="full"
            value={tk.categoryId}
            options={s.categories.filter((c) => c.active || c.id === tk.categoryId).map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))}
            onChange={(v) => patch({ categoryId: v })}
            label={t.category}
          />
        </dd>
      </dl>

      <section className="sec">
        <h3 className="sh">
          {t.checklist}
          {steps.length > 0 && (
            <span className="n tnum" dir="ltr">
              {stepsDone}/{steps.length}
            </span>
          )}
        </h3>
        {steps.length > 0 && (
          <div className="pbar">
            <span style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
          </div>
        )}
        {more &&
          steps.map((c) => (
            <div className="step" key={c.id}>
              <label className="check">
                <input type="checkbox" checked={c.done} onChange={(e) => tick(c.id, e.target.checked)} />
                <span className="cbx">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="txt" dir="auto">
                  {c.text}
                </span>
              </label>
              <button type="button" className="ibtn sm" aria-label={`${t.del}: ${c.text}`} title={t.del} onClick={() => call(`/checklist/${c.id}`, { method: 'DELETE' })}>
                <Trash className="icon" />
              </button>
            </div>
          ))}
        <label className="step-add">
          <span className="cbx">
            <Plus className="icon" weight="bold" />
          </span>
          <input
            dir="auto"
            value={step}
            onChange={(e) => setStep(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              addStep()
            }}
            onBlur={addStep}
            placeholder={t.addStep}
            aria-label={t.addStep}
            maxLength={300}
            enterKeyHint="done"
          />
        </label>
      </section>

      <section className="sec">
        <h3 className="sh">{t.activity}</h3>
        {more ? (
          <Log
            createdAt={more.createdAt}
            createdBy={more.createdBy}
            moves={more.moves}
            comments={more.comments}
            doneAt={more.doneAt}
            doneNote={more.doneNote}
            doneFiles={more.attachments.filter((a) => a.kind === 'done')}
            onDeleteFile={deleteFile}
            busyFile={busyFile}
          />
        ) : (
          <Skeleton rows={2} />
        )}
      </section>
    </Sheet>
  )
}
