import { Check, File, HourglassMedium, Paperclip, Plus, Trash, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Attachment, Priority, Project, ProjectStatus, TaskDetail } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { fmtSize } from '../lib/format'
import { useStore } from '../store'
import { DatePicker, Dropdown, PeoplePicker } from './Pickers'
import { priorityOptions, PROJECT_STATUS, TONE } from './ui'

const MAX_FILE_BYTES = 25 * 1024 * 1024

export function NewTaskModal() {
  const s = useStore()
  const { t, today } = s
  const d = s.newTask!
  const activeCats = s.categories.filter((c) => c.active)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [projectId, setProjectId] = useState<string>(d.projectId ?? '-')
  const [categoryId, setCategoryId] = useState(d.categoryId ?? activeCats[0]?.id ?? '')
  const [assigneeIds, setAssigneeIds] = useState<string[]>([s.me.id])
  const [priority, setPriority] = useState<Priority>('normal')
  const [due, setDue] = useState<string | null>(d.due ?? null)
  const [errs, setErrs] = useState<{ t?: boolean; d?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 40)
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const bad = { t: !title.trim(), d: !due }
    setErrs(bad)
    if (bad.t || bad.d) return
    setBusy(true)
    try {
      const r = await api<{ task: TaskDetail }>('/tasks', {
        body: {
          title: title.trim(),
          description: desc.trim(),
          projectId: projectId === '-' ? null : projectId,
          categoryId,
          assigneeIds,
          priority,
          due,
          status: d.status,
        },
      })
      s.putTask(r.task)
      s.setFlash(r.task.id)
      s.closeNewTask()
      s.toast(t.tCreated)
    } catch (err) {
      const c = errCode(err)
      if (c === 'due_required' || c === 'due_in_past') setErrs({ d: true })
      else s.toast(t.errors[c])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal">
      <form className="box" onSubmit={submit} noValidate role="dialog" aria-label={t.newTask}>
        <div className="dh">
          <h2 style={{ fontSize: 21 }}>{t.newTask}</h2>
          <div className="grow" />
          <button type="button" className="ibtn" onClick={s.closeNewTask} aria-label={t.close}>
            <X className="icon" weight="bold" />
          </button>
        </div>
        <div className="bd">
          <div className={`field ${errs.t ? 'bad' : ''}`}>
            <label htmlFor="n-title">{t.tTitle}</label>
            <input id="n-title" ref={ref} placeholder={t.tTitlePh} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            {errs.t && <span className="err">{t.errTitle}</span>}
          </div>
          <div className="field">
            <label htmlFor="n-desc">{t.tDesc}</label>
            <textarea id="n-desc" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={5000} />
          </div>
          <div className="g2">
            <div className="field">
              <span className="label">{t.project}</span>
              <Dropdown
                className="full"
                value={projectId}
                options={[
                  { v: '-', label: t.noProject },
                  ...s.projects.filter((p) => p.status !== 'done').map((p) => ({ v: p.id, label: p.name })),
                ]}
                onChange={setProjectId}
                label={t.project}
              />
            </div>
            <div className="field">
              <span className="label">{t.category}</span>
              <Dropdown
                className="full"
                value={categoryId}
                options={activeCats.map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))}
                onChange={setCategoryId}
                label={t.category}
              />
            </div>
          </div>
          <div className="g2">
            <div className={`field ${errs.d ? 'bad' : ''}`}>
              <span className="label">
                {t.tDue} <span style={{ color: 'var(--late)' }}>*</span>
              </span>
              <DatePicker value={due} min={today} onChange={setDue} className="full" label={t.tDue} />
              {errs.d && <span className="err">{t.tDueReq}</span>}
            </div>
            <div className="field">
              <span className="label">{t.assignee}</span>
              <PeoplePicker className="full" value={assigneeIds} onChange={setAssigneeIds} label={t.assignee} />
            </div>
          </div>
          <div className="field">
            <span className="label">{t.priority}</span>
            <Dropdown className="full" value={priority} options={priorityOptions(t)} onChange={setPriority} label={t.priority} />
          </div>
          <div className="note">
            <HourglassMedium className="icon" />
            <span>{t.tNote}</span>
          </div>
        </div>
        <div className="df">
          <button className="pillbtn accent" type="submit" disabled={busy}>
            <Plus className="icon" weight="bold" />
            {t.create}
          </button>
          <button className="pillbtn line" type="button" onClick={s.closeNewTask}>
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  )
}

export function NewProjectModal() {
  const s = useStore()
  const { t, today } = s
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [leadIds, setLeadIds] = useState<string[]>([s.me.id])
  const [status, setStatus] = useState<ProjectStatus>('active')
  const [due, setDue] = useState<string | null>(null)
  const [errs, setErrs] = useState<{ n?: boolean; d?: boolean }>({})
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    setTimeout(() => ref.current?.focus(), 40)
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const bad = { n: !name.trim(), d: !due }
    setErrs(bad)
    if (bad.n || bad.d) return
    setBusy(true)
    try {
      const r = await api<{ project: Project }>(`/projects?today=${today}`, { body: { name: name.trim(), description: desc.trim(), leadIds, status, due } })
      s.putProject(r.project)
      s.setNewProject(false)
      s.toast(t.tPCreated)
      nav(`/projects/${r.project.id}`)
    } catch (err) {
      const c = errCode(err)
      if (c === 'due_required' || c === 'due_in_past') setErrs({ d: true })
      else s.toast(t.errors[c])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal">
      <form className="box" onSubmit={submit} noValidate role="dialog" aria-label={t.newProject}>
        <div className="dh">
          <h2 style={{ fontSize: 21 }}>{t.newProject}</h2>
          <div className="grow" />
          <button type="button" className="ibtn" onClick={() => s.setNewProject(false)} aria-label={t.close}>
            <X className="icon" weight="bold" />
          </button>
        </div>
        <div className="bd">
          <div className={`field ${errs.n ? 'bad' : ''}`}>
            <label htmlFor="p-name">{t.pName}</label>
            <input id="p-name" ref={ref} placeholder={t.pNamePh} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            {errs.n && <span className="err">{t.errTitle}</span>}
          </div>
          <div className="field">
            <label htmlFor="p-desc">{t.tDesc}</label>
            <textarea id="p-desc" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={5000} />
          </div>
          <div className="g2">
            <div className={`field ${errs.d ? 'bad' : ''}`}>
              <span className="label">
                {t.tDue} <span style={{ color: 'var(--late)' }}>*</span>
              </span>
              <DatePicker value={due} min={today} onChange={setDue} className="full" label={t.tDue} />
              {errs.d && <span className="err">{t.pDueReq}</span>}
            </div>
            <div className="field">
              <span className="label">{t.lead}</span>
              <PeoplePicker className="full" value={leadIds} onChange={setLeadIds} label={t.lead} />
            </div>
          </div>
          <div className="field">
            <span className="label">{t.status}</span>
            <Dropdown
              className="full"
              value={status}
              options={PROJECT_STATUS.map((x) => ({ v: x.id, label: t[x.key], sw: x.color }))}
              onChange={setStatus}
              label={t.status}
            />
          </div>
          <div className="note">
            <HourglassMedium className="icon" />
            <span>{t.pNote}</span>
          </div>
        </div>
        <div className="df">
          <button className="pillbtn accent" type="submit" disabled={busy}>
            <Plus className="icon" weight="bold" />
            {t.create}
          </button>
          <button className="pillbtn line" type="button" onClick={() => s.setNewProject(false)}>
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  )
}

export function CompleteTaskModal() {
  const s = useStore()
  const { t } = s
  const task = s.completingTask!
  const [note, setNote] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTimeout(() => noteRef.current?.focus(), 40)
  }, [])

  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!picked.length) return
    setErr('')
    const valid: File[] = []
    for (const f of picked) {
      if (f.size > MAX_FILE_BYTES) {
        setErr(t.errors.file_too_large)
        continue
      }
      valid.push(f)
    }
    if (valid.length) setFiles((prev) => [...prev, ...valid])
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const remaining = [...files]
      while (remaining.length) {
        const file = remaining[0]
        const fd = new FormData()
        fd.append('file', file)
        fd.append('kind', 'done')
        await api<{ attachment: Attachment }>(`/tasks/${task.id}/attachments`, { body: fd })
        remaining.shift()
        setFiles([...remaining])
      }
      const trimmed = note.trim()
      const r = await api<{ task: TaskDetail }>(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: { status: 'done', ...(trimmed ? { doneNote: trimmed } : {}) },
      })
      s.putTask(r.task)
      s.setFlash(task.id)
      s.toast(t.tDone)
      s.closeCompleteTask()
    } catch (x) {
      setErr(t.errors[errCode(x)])
    } finally {
      setBusy(false)
    }
  }

  const skipNote = async () => {
    setErr('')
    setBusy(true)
    try {
      const r = await api<{ task: TaskDetail }>(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: { status: 'done' },
      })
      s.putTask(r.task)
      s.setFlash(task.id)
      s.toast(t.tDone)
      s.closeCompleteTask()
    } catch (x) {
      setErr(t.errors[errCode(x)])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal top"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) s.closeCompleteTask()
      }}
    >
      <form className="box" onSubmit={submit} noValidate role="dialog" aria-label={t.completeTask}>
        <div className="dh">
          <div>
            <h2 style={{ fontSize: 21 }}>{t.completeTask}</h2>
            <small style={{ color: 'var(--muted)', display: 'block', marginTop: 2 }}>{task.title}</small>
          </div>
          <div className="grow" />
          <button type="button" className="ibtn" disabled={busy} onClick={s.closeCompleteTask} aria-label={t.close}>
            <X className="icon" weight="bold" />
          </button>
        </div>
        <div className="bd">
          {err && <div className="att-err">{err}</div>}
          <div className="field">
            <label htmlFor="c-note">{t.doneNote}</label>
            <textarea
              id="c-note"
              ref={noteRef}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.doneNotePh}
              maxLength={4000}
              rows={3}
            />
          </div>
          <div className="field">
            <span className="label">{t.attachments}</span>
            <input ref={fileRef} type="file" multiple hidden onChange={onFiles} />
            <div>
              <button type="button" className="pillbtn sm line" disabled={busy} onClick={() => fileRef.current?.click()}>
                <Paperclip className="icon" />
                {t.attachFiles}
              </button>
            </div>
            {files.length > 0 && (
              <div className="att-chips">
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="att-chip">
                    <span className="att-chip-static">
                      <File className="icon" />
                      <span className="att-name">{f.name}</span>
                      <span className="att-size tnum">{fmtSize(f.size)}</span>
                    </span>
                    <button
                      type="button"
                      className="att-del"
                      disabled={busy}
                      onClick={() => setFiles((prev) => prev.filter((_, j) => j !== idx))}
                      aria-label={t.removeAttachment}
                      title={t.removeAttachment}
                    >
                      <Trash className="icon" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="df">
          <button className="pillbtn accent" type="submit" disabled={busy}>
            <Check className="icon" weight="bold" />
            {busy ? t.uploading : t.markDone}
          </button>
          <button className="pillbtn line" type="button" disabled={busy} onClick={skipNote}>
            {t.skipNote}
          </button>
          <button className="pillbtn line" type="button" disabled={busy} onClick={s.closeCompleteTask}>
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  )
}
