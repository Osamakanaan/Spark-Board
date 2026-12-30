import { ArrowUp, Check, Plus, Trash, WarningCircle } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { TaskDetail, TaskStatus } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtShort } from '../lib/format'
import { useThumb } from '../lib/hooks'
import { useStore } from '../store'
import { AttachmentList, AttachmentUploader } from './Attachments'
import { startDay } from './Fuse'
import { EditText } from './Grow'
import { DueBox, Log, MoveDeadlineForm } from './MoveDeadline'
import { Dropdown, PeoplePicker } from './Pickers'
import { Sheet } from './Sheet'
import { useSetStatus } from './TaskViews'
import { Cat, priorityOptions, Skeleton, STATUSES, StatusGlyph, TONE } from './ui'

/** The four steps of a task; the dark thumb slides to where it stands. */
function Steps({ value, onChange }: { value: TaskStatus; onChange: (v: TaskStatus) => void }) {
  const { t, lang } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  useThumb(ref, '[aria-pressed="true"]', [value, lang])
  return (
    <div className="seg wide steps" ref={ref} role="group" aria-label={t.status}>
      <span className="thumb" />
      {STATUSES.map((v) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          <StatusGlyph status={v} />
          {t[v]}
        </button>
      ))}
    </div>
  )
}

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

  // The list already knows most of it, so the sheet opens at once and the rest fills in.
  const tk = full?.id === id ? full : row
  const more = full?.id === id ? full : null

  const apply = (next: TaskDetail) => {
    setFull(next)
    s.putTask(next)
  }
  const call = async (path: string, init: { method?: string; body?: unknown }) => {
    try {
      const r = await api<{ task: TaskDetail }>(path, init)
      apply(r.task)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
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
  const addStep = () => {
    const v = step.trim()
    if (!v) return
    setStep('')
    call(`/tasks/${id}/checklist`, { body: { text: v } })
  }
  const sendComment = () => {
    const v = comment.trim()
    if (!v) return
    setComment('')
    call(`/tasks/${id}/comments`, { body: { body: v } }).then(() =>
      setTimeout(() => document.querySelector('.log')?.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 40),
    )
  }

  if (!tk)
    return (
      <Sheet side label={t.title} title="" onClose={() => s.openTask(null)}>
        <Skeleton rows={6} />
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
        <div className="crumbs">
          <Cat id={tk.categoryId} />
          {proj && (
            <Link to={`/projects/${proj.id}`} title={proj.name}>
              <bdi>{proj.name}</bdi>
            </Link>
          )}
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
              <button type="button" className="btn line" onClick={() => setStatus(tk, 'doing')}>
                {t.reopen}
              </button>
            ) : (
              <button type="button" className="btn primary" onClick={() => setStatus(tk, 'done')}>
                <Check className="icon" weight="bold" />
                {t.markDone}
              </button>
            ))}
        </>
      }
    >
      <EditText className="title-in" value={tk.title} required oneLine aria-label={t.tTitle} maxLength={200} onSave={(v) => patch({ title: v })} />
      <Steps value={tk.status} onChange={(v) => setStatus(tk, v)} />

      <DueBox start={startDay(tk.createdAt, tk.due)} due={tk.due} done={done} moves={more?.moves ?? []} moving={moving} onMove={() => setMoving(!moving)}>
        {proj && proj.due < tk.due && !done && (
          <p className="warn">
            <WarningCircle className="icon" weight="fill" />
            {t.afterProject(fmtShort(lang, proj.due))}
          </p>
        )}
      </DueBox>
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

      <dl className="props">
        <div>
          <dt>{t.assignee}</dt>
          <dd>
            <PeoplePicker className="bare" value={tk.assigneeIds} includeIds={tk.assigneeIds} onChange={(ids) => patch({ assigneeIds: ids })} label={t.assignee} />
          </dd>
        </div>
        <div>
          <dt>{t.priority}</dt>
          <dd>
            <Dropdown className="bare" value={tk.priority} options={priorityOptions(t)} onChange={(v) => patch({ priority: v })} label={t.priority} />
          </dd>
        </div>
        <div>
          <dt>{t.project}</dt>
          <dd>
            <Dropdown
              className="bare"
              value={tk.projectId ?? '-'}
              options={[{ v: '-', label: t.noProject }, ...s.projects.filter((p) => p.status !== 'done' || p.id === tk.projectId).map((p) => ({ v: p.id, label: p.name }))]}
              onChange={(v) => patch({ projectId: v === '-' ? null : v })}
              label={t.project}
            />
          </dd>
        </div>
        <div>
          <dt>{t.category}</dt>
          <dd>
            <Dropdown
              className="bare"
              value={tk.categoryId}
              options={s.categories.filter((c) => c.active || c.id === tk.categoryId).map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))}
              onChange={(v) => patch({ categoryId: v })}
              label={t.category}
            />
          </dd>
        </div>
      </dl>

      <section className="sec">
        <h3>{t.tDesc}</h3>
        <EditText className="desc-in" value={tk.description} placeholder={t.tDescPh} aria-label={t.tDesc} maxLength={5000} onSave={(v) => patch({ description: v })} />
        <AttachmentList attachments={files} onDelete={deleteFile} busyId={busyFile} />
        {more && (
          <div className="acts">
            <AttachmentUploader taskId={tk.id} kind="description" onUploaded={(att) => apply({ ...more, attachments: [...more.attachments, att] })} />
          </div>
        )}
      </section>

      <section className="sec">
        <h3>
          {t.checklist}
          {steps.length > 0 && (
            <span className="tnum" dir="ltr">
              {stepsDone}/{steps.length}
            </span>
          )}
        </h3>
        {steps.length > 0 && (
          <div className="pips" aria-hidden="true">
            {steps.map((c, i) => (
              <i key={c.id} className={i < stepsDone ? 'on' : ''} />
            ))}
          </div>
        )}
        {more &&
          steps.map((c) => (
            <div className="step" key={c.id}>
              <label>
                <input
                  type="checkbox"
                  checked={c.done}
                  onChange={(e) => {
                    // Tick right away; the server's answer replaces it.
                    setFull({ ...more, checklist: more.checklist.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)) })
                    call(`/checklist/${c.id}`, { method: 'PATCH', body: { done: e.target.checked } })
                  }}
                />
                <span className="cbx">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.4 8.4l3 2.9 6.2-6.4" />
                  </svg>
                </span>
                <span className="txt" dir="auto">
                  {c.text}
                </span>
              </label>
              <button type="button" className="ico sm" aria-label={`${t.del}: ${c.text}`} title={t.del} onClick={() => call(`/checklist/${c.id}`, { method: 'DELETE' })}>
                <Trash className="icon" />
              </button>
            </div>
          ))}
        <div className="step-add">
          <Plus className="icon" weight="bold" />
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
        </div>
      </section>

      <section className="sec">
        <h3>{t.activity}</h3>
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
          <Skeleton rows={2} className="flat" />
        )}
      </section>
    </Sheet>
  )
}
