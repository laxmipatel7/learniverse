import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ArrowUpRight, BookOpen, Bookmark, CircleHelp, Compass, LogOut, Menu, Shapes, Settings2, X } from 'lucide-react'
import CosmicImage from './CosmicImage'
import { useUniverseStore } from '../state/UniverseContext'
import { useAuth } from '../state/AuthContext'

const navigation = [
  { to: '/explore', label: 'Explore' },
  { to: '/my-universes', label: 'My workspaces' },
  { to: '/create', label: 'Create' },
  { to: '/library', label: 'My Library' },
  { to: '/community', label: 'Community' },
  { to: '/how-to-use', label: 'How to Use' },
  { to: '/help', label: 'Help Center' },
]
const currentYear = new Date().getFullYear()

export default function PlatformShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [authActionError, setAuthActionError] = useState('')
  const { store, storageError, cloudLoading, cloudLoadError, cloudError, retryCloudSync, localMigrationAvailable, localMigrationCounts, migrationDismissed, migrationError, migrationStatus, migrateLocalData, dismissMigrationNotice } = useUniverseStore()
  const { configured, user, signOut } = useAuth()

  const handleSignOut = async () => {
    setAuthActionError('')
    try {
      await signOut()
    } catch (error) {
      setAuthActionError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  const handleMigration = () => {
    void migrateLocalData().catch(() => undefined)
  }

  return (
    <div className="platform-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <Link className="brand-lockup" to="/" aria-label="Learniverse home">
          <span className="brand-mark"><Shapes size={19} strokeWidth={1.7} /></span>
          <span className="brand-name">LEARNI<span>VERSE</span></span>
        </Link>
        <button
          className="nav-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        <nav className={`primary-navigation${menuOpen ? ' is-open' : ''}`} id="primary-navigation" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} onClick={() => setMenuOpen(false)}>
              {item.label}
            </NavLink>
          ))}
          <NavLink className="nav-bookmarks" to="/bookmarks" onClick={() => setMenuOpen(false)} aria-label="Bookmarks">
            <Bookmark size={15} /><span>Saved</span>
          </NavLink>
        </nav>
        <div className="header-account">
          <Link className="account-settings" to="/settings" aria-label="Account settings"><Settings2 size={16} /></Link>
          {configured && user ? (
            <>
              <Link className="account-chip" to="/profile">
                <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>{(store.profile.avatarUrl || store.profile.avatarImageData) ? <CosmicImage src={store.profile.avatarUrl || store.profile.avatarImageData || ''} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : store.profile.avatar || store.profile.name.slice(0, 1)}</span>
                <span className="account-name">{store.profile.name.split(' ')[0]}</span>
                <ArrowUpRight size={13} />
              </Link>
              <button type="button" className="account-signout" onClick={handleSignOut} aria-label="Sign out"><LogOut size={14} /></button>
            </>
          ) : configured ? <Link className="account-signin" to="/login">Sign in</Link> : (
            <Link className="account-chip" to="/profile" aria-label="My profile">
              <span className="account-avatar" style={{ backgroundColor: store.profile.avatarColor }}>{(store.profile.avatarUrl || store.profile.avatarImageData) ? <CosmicImage src={store.profile.avatarUrl || store.profile.avatarImageData || ''} alt={`${store.profile.name} profile`} storagePath={store.profile.avatarPath} /> : store.profile.avatar || store.profile.name.slice(0, 1)}</span>
              <span className="account-name">{store.profile.name.split(' ')[0]}</span>
              <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      </header>
      {storageError && <div className="storage-warning" role="status">{storageError}</div>}
      {configured && cloudLoading && <div className="cloud-status-strip" role="status">Connecting to your workspace…</div>}
      {configured && cloudError && <div className="storage-warning" role="alert">Could not sync your workspace: {cloudError} <button type="button" className="subtle-action" onClick={cloudLoadError ? () => window.location.reload() : retryCloudSync}>{cloudLoadError ? 'Try again' : 'Retry sync'}</button></div>}
      {authActionError && <div className="storage-warning" role="alert">Could not sign out: {authActionError}</div>}
      {migrationError && <div className="storage-warning" role="alert">Could not move your work to your account: {migrationError}</div>}
      {migrationStatus && <div className="cloud-status-strip" role="status">{migrationStatus}</div>}
      {configured && user && localMigrationAvailable && !migrationDismissed && (
        <section className="local-migration-banner" role="status">
          <div><strong>Work found on this device</strong><p>You have {localMigrationCounts.universes} workspace(s) and {localMigrationCounts.library} library item(s) ready to move to your account. Profile settings, collections, saved items, likes, and recent visits are included. Your original copy will stay on this device.</p></div>
          <div><button className="button button-primary" type="button" onClick={handleMigration}>Migrate to this account</button><button className="migration-dismiss" type="button" onClick={dismissMigrationNotice}>Not now</button></div>
        </section>
      )}
      <main className="site-main" id="main-content">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="footer-main">
          <Link className="brand-lockup" to="/">
            <span className="brand-mark"><Shapes size={17} strokeWidth={1.7} /></span>
            <span className="brand-name">LEARNI<span>VERSE</span></span>
          </Link>
          <p>Make a place for everything you imagine.</p>
          <nav aria-label="Footer navigation">
            <Link to="/explore"><Compass size={13} /> Explore</Link>
            <Link to="/create"><Shapes size={13} /> Create a workspace</Link>
            <Link to="/how-to-use"><BookOpen size={13} /> How to Use</Link>
            <Link to="/help"><CircleHelp size={13} /> Help Center</Link>
            <Link to="/settings"><Settings2 size={13} /> Settings</Link>
          </nav>
        </div>
        <div className="footer-legal">
          <span>© {currentYear} Learniverse · A place for your ideas.</span>
          <span>{configured ? 'YOUR WORK, SYNCED TO YOUR ACCOUNT' : 'YOUR WORK, SAVED ON THIS DEVICE'}</span>
        </div>
      </footer>
    </div>
  )
}
