import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout, { applyTheme } from './components/Layout'
import { AuthProvider, useAuth } from './lib/auth'
import { I18nProvider } from './lib/i18n'
import Calendar from './pages/Calendar'
import Deen from './pages/Deen'
import Goals from './pages/Goals'
import Habits from './pages/Habits'
import Login from './pages/Login'
import Settings from './pages/Settings'
import Tasks from './pages/Tasks'
import Today from './pages/Today'
import Trackers from './pages/Trackers'
import './index.css'
import { startPwa } from './pwa'

applyTheme(localStorage.getItem('lifeos.theme') ?? 'light')

function Gate() {
  const { phase } = useAuth()
  if (phase === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <img src="/icon.svg" alt="" className="h-12 w-12 animate-pulse rounded-2xl" />
      </div>
    )
  }
  if (phase !== 'ready') return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Today />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="deen" element={<Deen />} />
        <Route path="habits" element={<Habits />} />
        <Route path="trackers" element={<Trackers />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="goals" element={<Goals />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </BrowserRouter>
    </I18nProvider>
  </StrictMode>,
)

startPwa()
