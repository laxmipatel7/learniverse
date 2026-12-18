import { Navigate, Route, Routes, Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import PlatformShell from './components/PlatformShell'
import {
  AuthPage,
  BookmarksPage,
  CommunityPage,
  CosmicLibraryPage,
  CreatorProfilePage,
  CreateUniversePage,
  MyUniversesPage,
  NotFoundPage,
  PlanetDetailPage,
  ProfilePage,
  SettingsPage,
  SharedUniverseRoute,
  UniverseDetailPage,
  UniverseEditorPage,
} from './pages/UniversePages'
import { HomePage } from './pages/HomePage'
import { HelpCenterPage, HowToUsePage, OnboardingPage } from './pages/GuidancePages'
import { useAuth } from './state/AuthContext'
import { useUniverseStore } from './state/UniverseContext'

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { configured, loading, user } = useAuth()
  const { cloudLoading, cloudLoadError } = useUniverseStore()

  if (!configured) return children
  if (loading || cloudLoading) return <div className="page-container auth-loading-state" role="status">Connecting to your secure workspace…</div>
  if (!user) return <Navigate to="/login" replace />
  if (cloudLoadError) {
    return (
      <div className="page-container auth-loading-state" role="alert">
        <h1>Your cloud workspace could not be loaded.</h1>
        <p>{cloudLoadError}</p>
        <button type="button" className="button button-glass" onClick={() => window.location.reload()}>Retry connection</button>
        <Link className="text-arrow" to="/">Return home</Link>
      </div>
    )
  }
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
      <Route path="/reset-password" element={<AuthPage mode="reset" />} />
      <Route element={<PlatformShell />}>
        <Route index element={<HomePage />} />
        <Route path="/explore" element={<CommunityPage view="explore" />} />
        <Route path="/my-universes" element={<ProtectedRoute><MyUniversesPage /></ProtectedRoute>} />
        <Route path="/create" element={<ProtectedRoute><CreateUniversePage /></ProtectedRoute>} />
        <Route path="/universe/:universeId" element={<UniverseDetailPage />} />
        <Route path="/share/:shareToken" element={<SharedUniverseRoute />} />
        <Route path="/universe/:universeId/edit" element={<ProtectedRoute><UniverseEditorPage /></ProtectedRoute>} />
        <Route path="/planet/:planetId" element={<PlanetDetailPage />} />
        <Route path="/library" element={<ProtectedRoute><CosmicLibraryPage /></ProtectedRoute>} />
        <Route path="/bookmarks" element={<ProtectedRoute><BookmarksPage /></ProtectedRoute>} />
        <Route path="/community" element={<CommunityPage view="community" />} />
        <Route path="/creator/:username" element={<CreatorProfilePage />} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/how-to-use" element={<HowToUsePage />} />
        <Route path="/help" element={<HelpCenterPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="not-found" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/not-found" replace />} />
      </Route>
    </Routes>
  )
}
