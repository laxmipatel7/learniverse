import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { UniverseProvider } from './state/UniverseContext'
import { AuthProvider } from './state/AuthContext'
import './index.css'
import './workspace.css'
import './motion.css'
import './atmosphere.css'
import './profile.css'
import './typography.css'
import './delight.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <UniverseProvider>
            <App />
          </UniverseProvider>
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>,
)
