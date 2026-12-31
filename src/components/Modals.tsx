import { Check, Paperclip, Plus, Trash } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { TONES, type Attachment, type Category, type Priority, type Project, type ProjectStatus, type Task, type TaskDetail, type Tone } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { burstFrom } from '../lib/burst'
import { useStore, type NewTaskDefaults } from '../store'
import { FileLine, MAX_FILE_BYTES } from './Attachments'
import { Grow } from './Grow'
import { DayChips, Dropdown, PeoplePicker } from './Pickers'
import { Sheet } from './Sheet'
import { priorityOptions, PROJECT_STATUS, TONE } from './ui'

export function NewTaskModal({ d }: { d: NewTaskDefaults }) {
  const s = useStore()
  const { t } = s
  const cats = s.categories.filter((c) => c.active)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [projectId, setProjectId] = useState<string>(d.projectId ?? '-')
  const [categoryId, setCategoryId] = useState(d.categoryId ?? cats[0]?.id ?? '')
  const [assigneeIds, setAssigneeIds] = useState<string[]>(d.assigneeIds ?? [s.me.id])
  const [priority, setPriority] = useState<Priority>('normal')
  const [due, setDue] = useState<string | null>(d.due ?? null)
  const [errs, setErrs] = useState<{ t?: boolean; d?: boolean }>({})
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const bad = { t: !title.trim(), d: !due }
    setErrs(bad)
    if (bad.t || bad.d) return
    setBusy(true)
    try {
      const r = await api<{ task: TaskDetail }>('/tasks', {
        body: { title: title.trim(), description: desc.trim(), projectId: projectId === '-' ? null : projectId, categoryId, assigneeIds, priority, due, status: d.status },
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
    <Sheet
      title={t.newTask}
      label={t.newTask}
      onClose={s.closeNewTask}
      onSubmit={submit}
      footer={
        <button className="pillbtn accent" type="submit" disabled={busy}>
          <Plus className="icon" weight="bold" />
          {t.create}
        </button>
      }
    >
      <div className={`big-in ${errs.t ? 'bad' : ''}`}>
        <Grow
          data-first
          oneLine
          className="title-in"
          placeholder={t.tTitlePh}
          aria-label={t.tTitle}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        {errs.t && <span className="err">{t.errTitle}</span>}
        <Grow className="desc-in" placeholder={t.tDescPh} aria-label={t.tDesc} value={desc} maxLength={5000} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <div className={`field ${errs.d ? 'bad' : ''}`}>
        <span className="label">{t.tDue}</span>
        <DayChips
          label={t.tDue}
          value={due}
          onChange={(v) => {
            setDue(v)
            setErrs((x) => ({ ...x, d: false }))
          }}
        />
        {errs.d && <span className="err">{t.tDueReq}</span>}
      </div>
      <div className="g2">
        <div className="field">
          <span className="label">{t.assignee}</span>
          <PeoplePicker className="full" value={assigneeIds} onChange={setAssigneeIds} label={t.assignee} />
        </div>
        <div className="field">
          <span className="label">{t.project}</span>
          <Dropdown
            className="full"
            value={projectId}
            options={[{ v: '-', label: t.noProject }, ...s.projects.filter((p) => p.status !== 'done').map((p) => ({ v: p.id, label: p.name }))]}
            onChange={setProjectId}
            label={t.project}
          />
        </div>
        <div className="field">
          <span className="label">{t.category}</span>
          <Dropdown className="full" value={categoryId} options={cats.map((c) => ({ v: c.id, label: c.name, sw: TONE[c.tone][2] }))} onChange={setCategoryId} label={t.category} />
        </div>
        <div className="field">
          <span className="label">{t.priority}</span>
          <Dropdown className="full" value={priority} options={priorityOptions(t)} onChange={setPriority} label={t.priority} />
        </div>
      </div>
    </Sheet>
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

  const submit = async () => {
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
    <Sheet
      title={t.newProject}
      label={t.newProject}
      onClose={() => s.setNewProject(false)}
      onSubmit={submit}
      footer={
        <button className="pillbtn accent" type="submit" disabled={busy}>
          <Plus className="icon" weight="bold" />
          {t.create}
        </button>
      }
    >
      <div className={`big-in ${errs.n ? 'bad' : ''}`}>
        <Grow
          data-first
          oneLine
          className="title-in"
          placeholder={t.pNamePh}
          aria-label={t.pName}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        {errs.n && <span className="err">{t.errTitle}</span>}
        <Grow className="desc-in" placeholder={t.tDescPh} aria-label={t.tDesc} value={desc} maxLength={5000} onChange={(e) => setDesc(e.target.value)} />
      </div>
      <div className={`field ${errs.d ? 'bad' : ''}`}>
        <span className="label">{t.tDue}</span>
        <DayChips
          label={t.tDue}
          value={due}
          onChange={(v) => {
            setDue(v)
            setErrs((x) => ({ ...x, d: false }))
          }}
        />
        {errs.d && <span className="err">{t.pDueReq}</span>}
      </div>
      <div className="g2">
        <div className="field">
          <span className="label">{t.lead}</span>
          <PeoplePicker className="full" value={leadIds} onChange={setLeadIds} label={t.lead} />
        </div>
        <div className="field">
          <span className="label">{t.status}</span>
          <Dropdown className="full" value={status} options={PROJECT_STATUS.map((x) => ({ v: x.id, label: t[x.key], sw: x.color }))} onChange={setStatus} label={t.status} />
        </div>
      </div>
    </Sheet>
  )
}

/** Finishing a task: a note and files if there is something to hand over, one tap if there is not. */
export function CompleteTaskModal({ task }: { task: Task }) {
  const s = useStore()
  const { t } = s
  const [note, setNote] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)

  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    const ok = picked.filter((f) => f.size <= MAX_FILE_BYTES)
    setErr(ok.length < picked.length ? t.errors.file_too_large : '')
    if (ok.length) setFiles((prev) => [...prev, ...ok])
  }

  const submit = async () => {
    setErr('')
    setBusy(true)
    try {
      const left = [...files]
      while (left.length) {
        const fd = new FormData()
        fd.append('file', left[0])
        fd.append('kind', 'done')
        await api<{ attachment: Attachment }>(`/tasks/${task.id}/attachments`, { body: fd })
        left.shift()
        setFiles([...left])
      }
      const text = note.trim()
      const r = await api<{ task: TaskDetail }>(`/tasks/${task.id}`, { method: 'PATCH', body: { status: 'done', ...(text ? { doneNote: text } : {}) } })
      burstFrom(doneRef.current)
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
    <Sheet
      title={t.completeTask}
      label={t.completeTask}
      onClose={s.closeCompleteTask}
      onSubmit={submit}
      busy={busy}
      footer={
        <button ref={doneRef} className="pillbtn accent" type="submit" disabled={busy}>
          <Check className="icon" weight="bold" />
          {busy && files.length ? t.uploading : t.markDone}
        </button>
      }
    >
      <p className="lead" dir="auto">
        {task.title}
      </p>
      <div className="field">
        <label htmlFor="c-note">{t.doneNote}</label>
        <textarea id="c-note" dir="auto" data-first value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.doneNotePh} maxLength={4000} rows={3} />
      </div>
      {files.length > 0 && (
        <div className="atts">
          {files.map((f, i) => (
            <FileLine key={`${f.name}-${i}`} name={f.name} size={f.size} busy={busy} onDelete={() => setFiles((prev) => prev.filter((_, j) => j !== i))} />
          ))}
        </div>
      )}
      <div className="acts">
        <input ref={fileRef} type="file" multiple hidden onChange={onFiles} />
        <button type="button" className="pillbtn soft sm" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Paperclip className="icon" />
          {t.attachFiles}
        </button>
        {err && <span className="err">{err}</span>}
      </div>
    </Sheet>
  )
}

export function Swatches({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  const { t } = useStore()
  return (
    <div className="swatches" role="group" aria-label={t.color}>
      {TONES.map((k) => (
        <button key={k} type="button" style={{ background: TONE[k][2] }} aria-pressed={value === k} aria-label={k} onClick={() => onChange(k)} />
      ))}
    </div>
  )
}

/** Add, rename, recolour or delete a category. */
export function CategoryModal({ value }: { value: Category | 'new' }) {
  const s = useStore()
  const { t } = s
  const nav = useNavigate()
  const { search } = useLocation()
  const cat = value === 'new' ? null : value
  const [name, setName] = useState(cat?.name ?? '')
  const [tone, setTone] = useState<Tone>(cat?.tone ?? 'violet')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const active = s.categories.filter((c) => c.active)
  const target = active.find((c) => c.id !== cat?.id)
  const used = cat ? s.tasks.filter((x) => x.categoryId === cat.id).length : 0

  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      s.setCatEdit(null)
    } catch (e) {
      s.toast(t.errors[errCode(e)])
    } finally {
      setBusy(false)
    }
  }
  const save = () =>
    name.trim() &&
    run(async () => {
      const body = { name: name.trim(), tone }
      if (cat) {
        const r = await api<{ category: Category }>(`/categories/${cat.id}`, { method: 'PATCH', body })
        s.setBoot((b) => ({ ...b, categories: b.categories.map((x) => (x.id === r.category.id ? r.category : x)) }))
        s.toast(t.tSaved)
      } else {
        const r = await api<{ category: Category }>('/categories', { body })
        s.setBoot((b) => ({ ...b, categories: [...b.categories, r.category] }))
        s.toast(t.tCat)
        nav(`/tasks?cat=${r.category.id}`)
      }
    })
  const del = () =>
    run(async () => {
      const r = await api<{ deleted: string; reassignedTo: string | null }>(`/categories/${cat!.id}`, { method: 'DELETE' })
      s.removeCategory(cat!.id, r.reassignedTo)
      s.toast(t.tCatDeleted)
      if (new URLSearchParams(search).get('cat') === cat!.id) nav('/tasks')
    })

  return (
    <Sheet
      title={cat ? t.editCat : t.addCat}
      label={cat ? t.editCat : t.addCat}
      onClose={() => s.setCatEdit(null)}
      onSubmit={save}
      footer={
        sure ? (
          <>
            <button className="pillbtn red" type="button" disabled={busy} onClick={del}>
              <Trash className="icon" />
              {t.confirmDel}
            </button>
            <button className="pillbtn soft" type="button" onClick={() => setSure(false)}>
              {t.cancel}
            </button>
          </>
        ) : (
          <>
            <button className="pillbtn accent" type="submit" disabled={busy || !name.trim()}>
              {!cat && <Plus className="icon" weight="bold" />}
              {cat ? t.save : t.add}
            </button>
            {cat && target && (
              <button className="pillbtn soft end" type="button" onClick={() => setSure(true)}>
                <Trash className="icon" />
                {t.del}
              </button>
            )}
          </>
        )
      }
    >
      <div className="field">
        <label htmlFor="cat-name">{t.catName}</label>
        <input id="cat-name" dir="auto" data-first value={name} onChange={(e) => setName(e.target.value)} placeholder={t.catNamePh} autoComplete="off" maxLength={60} />
      </div>
      <div className="field">
        <span className="label">{t.color}</span>
        <Swatches value={tone} onChange={setTone} />
      </div>
      {sure && target && <p className="warn soft">{t.deleteCatWarn(used, target.name)}</p>}
    </Sheet>
  )
}
