import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { UniverseProvider } from './state/UniverseContext'
import { AuthProvider } from './state/AuthContext'
import './index.css'
import './workspace.css'
import './polish.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <UniverseProvider>
          <App />
        </UniverseProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
