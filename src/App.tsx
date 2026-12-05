import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Bootstrap } from '../shared/types'
import { CompleteTaskModal, NewProjectModal, NewTaskModal } from './components/Modals'
import { Shell } from './components/Shell'
import { TaskDrawer } from './components/TaskDrawer'
import { Spark } from './components/ui'
import { api, setUnauthorizedHandler } from './lib/api'
import BillingPage from './pages/Billing'
import Login from './pages/Login'
import Overview from './pages/Overview'
import { ProjectPage, ProjectsPage } from './pages/Projects'
import Tasks from './pages/Tasks'
import Team from './pages/Team'
import { clearStoreCache, StoreProvider, useStore } from './store'

function Overlays() {
  const s = useStore()
  return (
    <>
      <TaskDrawer />
      {s.newTask && <NewTaskModal />}
      {s.newProject && <NewProjectModal />}
      {s.completingTask && <CompleteTaskModal />}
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
        <Shell overlays={<Overlays />} onSignOut={signOut}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectPage />} />
            <Route path="/team" element={<Team />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Shell>
      </StoreProvider>
    </BrowserRouter>
  )
}
