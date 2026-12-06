import { StrictMode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'

import { createRoot } from 'react-dom/client'

import { Home } from './Home'
import { HostView } from './host/HostView'
import { configured } from './lib/room'
import { StudentView } from './student/StudentView'
import './i18n'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/space-grotesk'
import '@fontsource/press-start-2p'
import './styles.css'

function App() {
  if (!configured) {
    return (
      <div className="center-screen">
        <p>
          Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code>{' '}
          (see README).
        </p>
      </div>
    )
  }
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/host/:code" element={<HostView />} />
        <Route path="/host/:code/controle" element={<HostView mode="control" />} />
        <Route path="/s/:code" element={<StudentView />} />
      </Routes>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
