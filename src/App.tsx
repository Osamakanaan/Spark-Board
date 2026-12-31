import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Bootstrap } from '../shared/types'
import { CategoryModal, CompleteTaskModal, NewProjectModal, NewTaskModal } from './components/Modals'
import { Search } from './components/Search'
import { Keep } from './components/Sheet'
import { MoreSheet, Shell } from './components/Shell'
import { TaskDrawer } from './components/TaskDrawer'
import { Spark } from './components/ui'
import { api, setUnauthorizedHandler } from './lib/api'
import Account from './pages/Account'
import BillingPage from './pages/Billing'
import Login from './pages/Login'
import Overview from './pages/Overview'
import { ProjectPage, ProjectsPage } from './pages/Projects'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import { clearStoreCache, StoreProvider, useStore } from './store'

function Overlays({ onSignOut }: { onSignOut: () => void }) {
  const s = useStore()
  return (
    <>
      <Keep value={s.openTaskId}>{(id) => <TaskDrawer id={id} />}</Keep>
      <Keep value={s.newTask}>{(d) => <NewTaskModal d={d} />}</Keep>
      <Keep value={s.newProject}>{() => <NewProjectModal />}</Keep>
      <Keep value={s.completingTask}>{(task) => <CompleteTaskModal task={task} />}</Keep>
      <Keep value={s.catEdit}>{(value) => <CategoryModal value={value} />}</Keep>
      <Keep value={s.panel === 'search'}>{() => <Search />}</Keep>
      <Keep value={s.panel === 'more'}>{() => <MoreSheet onSignOut={onSignOut} />}</Keep>
    </>
  )
}

export default function App() {
  const [boot, setBoot] = useState<Bootstrap | null | 'out'>(null)
  const load = useCallback(() => {
    api<Bootstrap>('/bootstrap')
      .then(setBoot)
      .catch(() => setBoot('out'))
  }, [])
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearStoreCache()
      setBoot('out')
    })
    load()
  }, [load])

  if (boot === null)
    return (
      <div className="boot">
        <Spark />
      </div>
    )
  if (boot === 'out') return <Login onIn={load} />

  const signOut = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    clearStoreCache()
    setBoot('out')
  }

  return (
    <BrowserRouter>
      <StoreProvider boot={boot} key={boot.me.id}>
        <Shell overlays={<Overlays onSignOut={signOut} />} onSignOut={signOut}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectPage />} />
            <Route path="/team" element={<Team />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/account" element={<Account onSignOut={signOut} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
      </StoreProvider>
    </BrowserRouter>
  )
}
