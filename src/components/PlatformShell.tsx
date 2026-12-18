import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  CircleHelp,
  Compass,
  FolderKanban,
  Home,
  LogOut,
  Menu,
  Plus,
  Settings2,
  Shapes,
  Users,
  X,
} from 'lucide-react'
import CosmicImage from './CosmicImage'
import AmbientCursorTrail from './AmbientCursorTrail'
import { ScrollProgressBar } from './InteractivePrimitives'
import { useUniverseStore } from '../state/UniverseContext'
import { useAuth } from '../state/AuthContext'

const primaryNav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/my-universes', label: 'My workspaces', icon: FolderKanban },
  { to: '/library', label: 'My Library', icon: BookOpen },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
  { to: '/community', label: 'Community', icon: Users },
]

const supportNav = [
  { to: '/how-to-use', label: 'How to Use', icon: BookOpen },
  { to: '/help', label: 'Help Center', icon: CircleHelp },
  { to: '/settings', label: 'Settings', icon: Settings2 },
]

const currentYear = new Date().getFullYear()

function getAtmosphereForPath(pathname: string) {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/explore')) return 'explore'
  if (pathname.startsWith('/community') || pathname.startsWith('/creator/')) return 'community'
  if (pathname.startsWith('/library')) return 'library'
  if (pathname.startsWith('/my-universes') || pathname.startsWith('/bookmarks')) return 'workspaces'
  if (pathname.startsWith('/create')) return 'create'
  if (pathname.startsWith('/profile')) return 'profile'
  if (pathname.startsWith('/settings')) return 'settings'
  if (pathname.startsWith('/how-to-use') || pathname.startsWith('/help') || pathname.startsWith('/onboarding')) return 'guidance'
  return 'detail'
}

export default function PlatformShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [authActionError, setAuthActionError] = useState('')
  const location = useLocation()
  const reducedMotion = useReducedMotion()
  const shellRef = useRef<HTMLDivElement>(null)
  const pointerFrameRef = useRef<number | null>(null)
  const atmosphere = getAtmosphereForPath(location.pathname)

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const shell = shellRef.current
    if (!shell) return

    const handleMove = (event: PointerEvent) => {
      const nx = (event.clientX / window.innerWidth - 0.5) * 2
      const ny = (event.clientY / window.innerHeight - 0.5) * 2
      if (pointerFrameRef.current !== null) cancelAnimationFrame(pointerFrameRef.current)
      pointerFrameRef.current = requestAnimationFrame(() => {
        shell.style.setProperty('--ptr-x', nx.toFixed(3))
        shell.style.setProperty('--ptr-y', ny.toFixed(3))
      })
    }

    const handleLeave = () => {
      shell.style.setProperty('--ptr-x', '0')
      shell.style.setProperty('--ptr-y', '0')
    }

    window.addEventListener('pointermove', handleMove, { passive: true })
    window.addEventListener('pointerleave', handleLeave)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerleave', handleLeave)
      if (pointerFrameRef.current !== null) cancelAnimationFrame(pointerFrameRef.current)
    }
  }, [reducedMotion])
  const {
    store,
    storageError,
    cloudLoading,
    cloudSyncing,
    cloudLoadError,
    cloudError,
    retryCloudSync,
    localMigrationAvailable,
    localMigrationCounts,
    migrationDismissed,
    migrationError,
    migrationStatus,
    migrateLocalData,
    dismissMigrationNotice,
  } = useUniverseStore()
  const { configured, user, signOut } = useAuth()

  const avatarSrc = store.profile.avatarUrl || store.profile.avatarImageData || ''
  const avatarFallback = store.profile.avatar || store.profile.name.slice(0, 1)

  const handleSignOut = async () => {
    setAuthActionError('')
    try {
      await signOut()
      setMenuOpen(false)
    } catch (error) {
      setAuthActionError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  const handleMigration = () => {
    void migrateLocalData().catch(() => undefined)
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="platform-shell" ref={shellRef} data-atmosphere={atmosphere}>
      <ScrollProgressBar />
      <AmbientCursorTrail />
      <div className="ambient-cursor-aura" aria-hidden="true" />
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-mesh" />
        <span className="ambient-blob ambient-blob-lavender" />
        <span className="ambient-blob ambient-blob-peach" />
        <span className="ambient-blob ambient-blob-mint" />
        <span className="ambient-blob ambient-blob-rose" />
        <span className="ambient-blob ambient-blob-sky" />
        <svg className="ambient-curves" viewBox="0 0 1440 900" fill="none" preserveAspectRatio="xMidYMid slice">
          <path d="M-80 220C220 90 480 340 820 210C1140 88 1280 260 1520 180" stroke="url(#lv-curve-a)" strokeWidth="1.5" />
          <path d="M-120 560C180 420 520 710 880 540C1160 408 1340 590 1560 490" stroke="url(#lv-curve-b)" strokeWidth="1.5" />
          <path d="M120 -60C280 200 180 460 480 720C740 946 1020 780 1380 960" stroke="url(#lv-curve-c)" strokeWidth="1.2" />
          <defs>
            <linearGradient id="lv-curve-a" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop stopColor="#b99ce8" stopOpacity="0" />
              <stop offset="0.4" stopColor="#b99ce8" stopOpacity="0.6" />
              <stop offset="0.75" stopColor="#f0a8be" stopOpacity="0.55" />
              <stop offset="1" stopColor="#f5c09e" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lv-curve-b" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop stopColor="#94c8a8" stopOpacity="0" />
              <stop offset="0.35" stopColor="#94c8a8" stopOpacity="0.55" />
              <stop offset="0.72" stopColor="#a0c4e8" stopOpacity="0.55" />
              <stop offset="1" stopColor="#c4aee8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lv-curve-c" x1="0" y1="0" x2="1440" y2="900" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#d2bdf0" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        <span className="ambient-shape ambient-shape-1" />
        <span className="ambient-shape ambient-shape-2" />
        <span className="ambient-shape ambient-shape-3" />
        <div className="ambient-grain" />
      </div>
      <a className="skip-link" href="#main-content">Skip to content</a>

      {menuOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={closeMenu}
        />
      )}

      <aside className={`app-sidebar${menuOpen ? ' is-open' : ''}`} id="primary-navigation" aria-label="Main navigation">
        <div className="sidebar-head">
          <Link className="brand-lockup" to="/" aria-label="Learniverse home" onClick={closeMenu}>
            <span className="brand-mark"><Shapes size={17} strokeWidth={1.8} /></span>
            <span className="brand-name">Learniverse</span>
          </Link>
          <button
            className="sidebar-close"
            type="button"
            aria-label="Close navigation menu"
            onClick={closeMenu}
          >
            <X size={18} />
          </button>
        </div>

        <Link className="sidebar-create-btn" to="/create" onClick={closeMenu}>
          <Plus size={16} strokeWidth={2.2} />
          <span>New workspace</span>
        </Link>

        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <div className="sidebar-group">
            <span className="sidebar-group-label">Workspace</span>
            {primaryNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMenu}
                  className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          className="sidebar-active-pill"
                          aria-hidden="true"
                          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <Icon size={16} strokeWidth={1.8} />
                      <span>{item.label}</span>
                      {item.to === '/bookmarks' && store.bookmarks.length > 0 && (
                        <span className="sidebar-badge">{store.bookmarks.length}</span>
                      )}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>

          <div className="sidebar-group sidebar-group-support">
            <span className="sidebar-group-label">Resources</span>
            {supportNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMenu}
                  className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          className="sidebar-active-pill"
                          aria-hidden="true"
                          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <Icon size={16} strokeWidth={1.8} />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </nav>

        <div className="sidebar-footer">
          {configured && user ? (
            <div className="sidebar-account-row">
              <Link className="sidebar-account-link" to="/profile" onClick={closeMenu}>
                <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>
                  {avatarSrc ? <CosmicImage src={avatarSrc} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : avatarFallback}
                </span>
                <span className="sidebar-account-meta">
                  <strong>{store.profile.name}</strong>
                  <small>@{store.profile.username}</small>
                </span>
              </Link>
              <button type="button" className="account-signout" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
                <LogOut size={15} />
              </button>
            </div>
          ) : configured ? (
            <div className="sidebar-guest-box">
              <p>Sign in to sync your workspaces across devices.</p>
              <Link className="button button-primary button-wide" to="/login" onClick={closeMenu}>Sign in</Link>
            </div>
          ) : (
            <Link className="sidebar-account-link" to="/profile" onClick={closeMenu}>
              <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>
                {avatarSrc ? <CosmicImage src={avatarSrc} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : avatarFallback}
              </span>
              <span className="sidebar-account-meta">
                <strong>{store.profile.name}</strong>
                <small>Saved on this device</small>
              </span>
            </Link>
          )}
        </div>
      </aside>

      <div className="app-frame">
        <header className="site-header">
          <div className="header-left">
            <button
              className="nav-toggle"
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <Link className="brand-lockup header-mobile-brand" to="/" aria-label="Learniverse home">
              <span className="brand-mark"><Shapes size={16} strokeWidth={1.8} /></span>
              <span className="brand-name">Learniverse</span>
            </Link>
            <span className="header-sync-pill">
              <span className={`sync-dot${cloudError || storageError ? ' is-error' : cloudLoading || cloudSyncing ? ' is-loading' : ''}`} />
              <span>{configured ? (user ? (cloudError || storageError ? 'Sync issue' : cloudLoading || cloudSyncing ? 'Syncing…' : 'Synced to cloud') : 'Guest browsing') : 'Saved on device'}</span>
            </span>
          </div>

          <div className="header-account">
            <Link className="button button-secondary header-create-btn" to="/create">
              <Plus size={15} />
              <span>Create</span>
            </Link>
            <Link className="account-settings" to="/settings" aria-label="Account settings" title="Settings">
              <Settings2 size={16} />
            </Link>
            {configured && user ? (
              <Link className="account-chip" to="/profile">
                <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>
                  {avatarSrc ? <CosmicImage src={avatarSrc} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : avatarFallback}
                </span>
                <span className="account-name">{store.profile.name.split(' ')[0]}</span>
                <ArrowUpRight size={13} />
              </Link>
            ) : configured ? (
              <Link className="account-signin" to="/login">Sign in</Link>
            ) : (
              <Link className="account-chip" to="/profile" aria-label="My profile">
                <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>
                  {avatarSrc ? <CosmicImage src={avatarSrc} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : avatarFallback}
                </span>
                <span className="account-name">{store.profile.name.split(' ')[0]}</span>
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </header>

        <div className="shell-banners">
          {storageError && <div className="storage-warning" role="status">{storageError}</div>}
          {configured && cloudLoading && <div className="cloud-status-strip" role="status">Connecting to your workspace…</div>}
          {configured && cloudError && (
            <div className="storage-warning" role="alert">
              Could not sync your workspace: {cloudError}{' '}
              <button type="button" className="subtle-action" onClick={cloudLoadError ? () => window.location.reload() : retryCloudSync}>
                {cloudLoadError ? 'Try again' : 'Retry sync'}
              </button>
            </div>
          )}
          {authActionError && <div className="storage-warning" role="alert">Could not sign out: {authActionError}</div>}
          {migrationError && <div className="storage-warning" role="alert">Could not move your work to your account: {migrationError}</div>}
          {migrationStatus && <div className="cloud-status-strip" role="status">{migrationStatus}</div>}
          {configured && user && localMigrationAvailable && !migrationDismissed && (
            <section className="local-migration-banner" role="status">
              <div>
                <strong>Work found on this device</strong>
                <p>You have {localMigrationCounts.universes} workspace(s) and {localMigrationCounts.library} library item(s) ready to move to your account. Profile settings, collections, saved items, likes, and recent visits are included. Your original copy stays on this device.</p>
              </div>
              <div className="banner-actions">
                <button className="button button-primary" type="button" onClick={handleMigration}>Migrate to this account</button>
                <button className="migration-dismiss" type="button" onClick={dismissMigrationNotice}>Not now</button>
              </div>
            </section>
          )}
        </div>

        <main className="site-main" id="main-content">
          <motion.div
            key={location.pathname}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>

        <footer className="site-footer">
          <div className="footer-main">
            <div className="footer-brand-block">
              <Link className="brand-lockup" to="/">
                <span className="brand-mark"><Shapes size={15} strokeWidth={1.8} /></span>
                <span className="brand-name">Learniverse</span>
              </Link>
              <p>A calm, creative home for your ideas and collections.</p>
            </div>
            <nav aria-label="Footer navigation">
              <Link to="/explore">Explore</Link>
              <Link to="/create">Create</Link>
              <Link to="/library">My Library</Link>
              <Link to="/how-to-use">How to Use</Link>
              <Link to="/help">Help Center</Link>
              <Link to="/settings">Settings</Link>
            </nav>
          </div>
          <div className="footer-legal">
            <span>© {currentYear} Learniverse</span>
            <span>{configured ? 'Cloud synced' : 'Saved on this device'}</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
