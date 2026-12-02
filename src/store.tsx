import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toDay } from '../shared/dates'
import type { Bootstrap, Category, Lang, Person, Project, Task, TaskDetail } from '../shared/types'
import { DICTS, type Dict } from './i18n'
import { api } from './lib/api'

export type NewTaskDefaults = { projectId?: string | null; categoryId?: string; status?: Task['status']; due?: string }

type Store = {
  me: Bootstrap['me']
  people: Person[]
  person: (id: string) => Person | undefined
  categories: Category[]
  category: (id: string) => Category | undefined
  tasks: Task[]
  projects: Project[]
  project: (id: string | null) => Project | undefined
  loaded: boolean
  lang: Lang
  t: Dict
  today: string
  toast: (msg: string) => void
  toastMsg: { text: string; n: number } | null
  setLang: (l: Lang) => void
  /** Put a task the API returned into the list (new or changed). */
  putTask: (task: TaskDetail | Task) => void
  /** Reload project counts after task changes. */
  reloadProjects: () => Promise<void>
  putProject: (p: Project) => void
  setBoot: (fn: (b: Bootstrap) => Bootstrap) => void
  removeCategory: (id: string, reassignedTo: string | null) => void
  openTaskId: string | null
  openTask: (id: string | null) => void
  completingTask: Task | null
  startCompleteTask: (task: Task) => void
  closeCompleteTask: () => void
  lastTaskDetail: { task: TaskDetail; n: number } | null
  setPersonPhoto: (userId: string, photoUrl: string | null) => void
  newTask: NewTaskDefaults | null
  openNewTask: (d?: NewTaskDefaults) => void
  closeNewTask: () => void
  newProject: boolean
  setNewProject: (v: boolean) => void
  flash: string | null
  setFlash: (id: string | null) => void
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('no store')
  return s
}

const toTask = (t: TaskDetail | Task): Task => {
  const { checklist: _c, comments: _m, moves: _v, attachments: _a, doneNote: _dn, createdBy: _b, ...rest } = t as TaskDetail
  return rest as Task
}

const cacheKey = (userId: string) => `sb-cache-v1:${userId}`

function readCache(userId: string): { tasks: Task[]; projects: Project[] } | null {
  try {
    const raw = sessionStorage.getItem(cacheKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed?.tasks) && Array.isArray(parsed?.projects)) return parsed
  } catch {}
  return null
}

export function clearStoreCache() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i)
      if (k?.startsWith('sb-cache-v1:')) sessionStorage.removeItem(k)
    }
  } catch {}
}

export function StoreProvider({ boot: initial, children }: { boot: Bootstrap; children: ReactNode }) {
  const cached = useMemo(() => readCache(initial.me.id), [initial.me.id])
  const [boot, setBootState] = useState(initial)
  const [tasks, setTasks] = useState<Task[]>(() => cached?.tasks ?? [])
  const [projects, setProjects] = useState<Project[]>(() => cached?.projects ?? [])
  const [loaded, setLoaded] = useState(() => !!cached)
  const [today, setToday] = useState(() => toDay(new Date()))
  const [toastMsg, setToastMsg] = useState<{ text: string; n: number } | null>(null)
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [completingTask, setCompletingTask] = useState<Task | null>(null)
  const [lastTaskDetail, setLastTaskDetail] = useState<{ task: TaskDetail; n: number } | null>(null)
  const [newTask, setNewTask] = useState<NewTaskDefaults | null>(null)
  const [newProject, setNewProject] = useState(false)
  const [flash, setFlashState] = useState<string | null>(null)
  const todayRef = useRef(today)
  todayRef.current = today

  const reloadProjects = useCallback(async () => {
    const r = await api<{ projects: Project[] }>(`/projects?today=${todayRef.current}`)
    setProjects(r.projects)
  }, [])

  useEffect(() => {
    Promise.all([api<{ tasks: Task[] }>('/tasks'), api<{ projects: Project[] }>(`/projects?today=${todayRef.current}`)])
      .then(([a, b]) => {
        setTasks(a.tasks)
        setProjects(b.projects)
      })
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      sessionStorage.setItem(cacheKey(boot.me.id), JSON.stringify({ tasks, projects }))
    } catch {}
  }, [boot.me.id, tasks, projects, loaded])

  // The day rolls over while the tab stays open.
  useEffect(() => {
    const tick = () => setToday(toDay(new Date()))
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  const lang = boot.me.lang
  const t = DICTS[lang]
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = t.dir
    try {
      localStorage.setItem('sb-lang', lang)
    } catch {}
  }, [lang, t.dir])

  const toastN = useRef(0)
  const toast = useCallback((text: string) => setToastMsg({ text, n: ++toastN.current }), [])

  const flashTimer = useRef<ReturnType<typeof setTimeout>>()
  const setFlash = useCallback((id: string | null) => {
    setFlashState(id)
    clearTimeout(flashTimer.current)
    if (id) flashTimer.current = setTimeout(() => setFlashState(null), 800)
  }, [])

  const detailN = useRef(0)
  const putTask = useCallback(
    (task: TaskDetail | Task) => {
      if ('attachments' in task) setLastTaskDetail({ task, n: ++detailN.current })
      const row = toTask(task)
      setTasks((list) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row]))
      reloadProjects().catch(() => {})
    },
    [reloadProjects],
  )

  const setPersonPhoto = useCallback((userId: string, photoUrl: string | null) => {
    setBootState((b) => ({
      ...b,
      me: b.me.id === userId ? { ...b.me, photoUrl } : b.me,
      people: b.people.map((p) => (p.id === userId ? { ...p, photoUrl } : p)),
    }))
  }, [])

  const removeCategory = useCallback(
    (id: string, reassignedTo: string | null) => {
      setBootState((b) => ({ ...b, categories: b.categories.filter((c) => c.id !== id) }))
      if (reassignedTo) {
        setTasks((list) => list.map((x) => (x.categoryId === id ? { ...x, categoryId: reassignedTo } : x)))
        reloadProjects().catch(() => {})
      }
    },
    [reloadProjects],
  )

  const value = useMemo<Store>(() => {
    const peopleMap = new Map(boot.people.map((p) => [p.id, p]))
    const catMap = new Map(boot.categories.map((c) => [c.id, c]))
    const projMap = new Map(projects.map((p) => [p.id, p]))
    return {
      me: boot.me,
      people: boot.people,
      person: (id) => peopleMap.get(id),
      categories: boot.categories,
      category: (id) => catMap.get(id),
      tasks,
      projects,
      project: (id) => (id ? projMap.get(id) : undefined),
      loaded,
      lang,
      t,
      today,
      toast,
      toastMsg,
      setLang: (l) => {
        setBootState((b) => ({ ...b, me: { ...b.me, lang: l } }))
        api('/me', { method: 'PATCH', body: { lang: l } }).catch(() => {})
      },
      putTask,
      reloadProjects,
      putProject: (p) => setProjects((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p])),
      setBoot: (fn) => setBootState(fn),
      removeCategory,
      openTaskId,
      openTask: setOpenTaskId,
      completingTask,
      startCompleteTask: setCompletingTask,
      closeCompleteTask: () => setCompletingTask(null),
      lastTaskDetail,
      setPersonPhoto,
      newTask,
      openNewTask: (d = {}) => setNewTask(d),
      closeNewTask: () => setNewTask(null),
      newProject,
      setNewProject,
      flash,
      setFlash,
    }
  }, [boot, tasks, projects, loaded, lang, t, today, toast, toastMsg, putTask, reloadProjects, removeCategory, openTaskId, completingTask, lastTaskDetail, setPersonPhoto, newTask, newProject, flash, setFlash])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
