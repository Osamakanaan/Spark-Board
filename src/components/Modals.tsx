import { HourglassMedium, Plus, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Priority, Project, TaskDetail } from '../../shared/types'
import { api, errCode } from '../lib/api'
import { useStore } from '../store'
import { DatePicker, Dropdown } from './Pickers'
import { priorityOptions, TONE } from './ui'

export function NewTaskModal() {
  const s = useStore()
  const { t, today } = s
  const d = s.newTask!
  const activeCats = s.categories.filter((c) => c.active)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [projectId, setProjectId] = useState<string>(d.projectId ?? '-')
  const [categoryId, setCategoryId] = useState(d.categoryId ?? s.project(d.projectId ?? null)?.categoryId ?? activeCats[0]?.id ?? '')
  const [assigneeId, setAssigneeId] = useState(s.me.id)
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
          assigneeId,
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
                  ...s.projects.filter((p) => p.status !== 'done').map((p) => ({ v: p.id, label: p.name, sw: TONE[s.category(p.categoryId)?.tone ?? 'grey'][2] })),
                ]}
                onChange={(v) => {
                  setProjectId(v)
                  const p = s.project(v)
                  if (p) setCategoryId(p.categoryId)
                }}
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
              <Dropdown
                className="full"
                value={assigneeId}
                options={s.people.filter((p) => p.active).map((p) => ({ v: p.id, label: p.name, who: p.id }))}
                onChange={setAssigneeId}
                label={t.assignee}
              />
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
  const activeCats = s.categories.filter((c) => c.active)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [categoryId, setCategoryId] = useState(activeCats[0]?.id ?? '')
  const [leadId, setLeadId] = useState(s.me.id)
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
      const r = await api<{ project: Project }>(`/projects?today=${today}`, { body: { name: name.trim(), description: desc.trim(), categoryId, leadId, due } })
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
          <div className="field">
            <span className="label">{t.lead}</span>
            <Dropdown
              className="full"
              value={leadId}
              options={s.people.filter((p) => p.active).map((p) => ({ v: p.id, label: p.name, who: p.id }))}
              onChange={setLeadId}
              label={t.lead}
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
