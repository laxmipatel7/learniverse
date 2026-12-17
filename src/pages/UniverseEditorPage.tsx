import { useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Layers3,
  LockKeyhole,
  Plus,
  Save,
  Settings2,
  Shield,
  Trash2,
} from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import CosmicImage from '../components/CosmicImage'
import UniverseCanvas from '../components/LazyUniverseCanvas'
import { universeThemes, type CelestialType, type Visibility } from '../data/multiverse'
import { useUniverseStore } from '../state/UniverseContext'

const objectKinds: { type: CelestialType; label: string }[] = [
  { type: 'planet', label: 'Planet' },
  { type: 'moon', label: 'Moon' },
  { type: 'ring', label: 'Ring' },
  { type: 'nebula', label: 'Nebula' },
]

export default function UniverseEditorPage() {
  const { universeId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { store, storageError, updateUniverse, deleteUniverse, addObject, updateObject, deleteObject, updatePreferences } = useUniverseStore()
  const universe = store.universes.find((item) => item.id === universeId)
  const reducedMotion = useReducedMotion()
  const guided = searchParams.get('guided') === '1'
  const requestedTourStep = Number.parseInt(searchParams.get('step') ?? '0', 10)
  const tourStep = Number.isInteger(requestedTourStep) && requestedTourStep >= 0 && requestedTourStep < 5 ? requestedTourStep : 0
  const [tourActionDone, setTourActionDone] = useState(false)
  const [selectedId, setSelectedId] = useState(searchParams.get('objectId') ?? '')
  const [savedLabel, setSavedLabel] = useState('')
  const [objectImageError, setObjectImageError] = useState('')
  const selected = universe?.objects.find((item) => item.id === selectedId) ?? universe?.objects.find((item) => item.type === 'star')
  const theme = universeThemes.find((item) => item.id === universe?.themeId) ?? universeThemes[0]
  const availableParents = universe?.objects.filter((item) => item.type === 'planet') ?? []
  const tourSteps = [
    { title: 'Shape your universe identity', description: 'Edit the name, description, category, and atmosphere in the left panel. Changes save to this browser automatically.', target: 'identity' },
    { title: 'Explore the live star map', description: 'Drag to orbit and scroll to zoom. Select a celestial object in the scene or object list to inspect it.', target: 'scene' },
    { title: 'Add a planet to your world', description: 'Planets are the main celestial objects in your universe. Add one now, or continue if your map already has one.', target: 'objects' },
    { title: 'Customize a celestial object', description: 'Select an object, then change its name, description, color, size, tags, and field notes in the inspector.', target: 'inspector' },
    { title: 'Choose who can discover it', description: 'Private is local to this browser profile. Unlisted stays out of Explore; public worlds may appear in local discovery. Nothing syncs to other devices.', target: 'visibility' },
  ]
  const currentTourStep = tourSteps[tourStep]

  if (!universe) {
    return (
      <div className="page-container not-found-page">
        <span className="not-found-orb"><Settings2 size={24} /></span>
        <div className="eyebrow"><span /> CREATOR ACCESS ONLY</div>
        <h1>This universe<br /><em>is not editable here.</em></h1>
        <p>Only worlds saved to your local creator profile can be changed in this editor.</p>
        <Link className="button button-primary" to="/my-universes">Return to My Universes</Link>
      </div>
    )
  }

  const saved = () => {
    setSavedLabel('Saved in this browser')
    window.setTimeout(() => setSavedLabel(''), 1800)
  }

  const setUniverseField = (field: 'name' | 'description' | 'category' | 'themeId' | 'visibility' | 'allowRemix', value: string | boolean) => {
    if (field === 'themeId') {
      const selectedTheme = universeThemes.find((item) => item.id === value)
      if (selectedTheme) updateUniverse(universe.id, { themeId: selectedTheme.id, backgroundColor: selectedTheme.background })
    } else if (field === 'visibility') {
      const visibility = value as Visibility
      updateUniverse(universe.id, { visibility, ...(visibility === 'public' ? {} : { allowRemix: false }) })
    } else if (field === 'allowRemix') {
      updateUniverse(universe.id, { allowRemix: Boolean(value) })
    } else if (typeof value === 'string') {
      updateUniverse(universe.id, { [field]: value })
    }
    saved()
  }

  const createObject = (type: CelestialType) => {
    const parentId = type === 'moon' || type === 'ring'
      ? selected?.type === 'planet' ? selected.id : availableParents[0]?.id
      : undefined
    const id = addObject(universe.id, type, parentId)
    setSelectedId(id)
    if (guided && tourStep === 2) setTourActionDone(true)
  }

  const selectEditorObject = (id: string) => {
    setSelectedId(id)
    if (guided && tourStep === 3) setTourActionDone(true)
  }

  const updateSelected = (patch: Parameters<typeof updateObject>[2]) => {
    if (!selected) return
    updateObject(universe.id, selected.id, patch)
    if (guided && tourStep === 3) setTourActionDone(true)
    saved()
  }

  const chooseObjectImage = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 1_500_000) {
      setObjectImageError('Choose an image under 1.5 MB. It will be stored in this account’s private media bucket.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setObjectImageError('This image could not be read. Try a different file.')
        return
      }
      updateSelected({ imageData: reader.result, imagePath: undefined })
      setObjectImageError('')
    }
    reader.onerror = () => setObjectImageError('This image could not be read. Try a different file.')
    reader.readAsDataURL(file)
  }

  const advanceTour = () => {
    if (tourStep < tourSteps.length - 1) {
      setTourActionDone(false)
      setSearchParams({ guided: '1', step: String(tourStep + 1) }, { replace: true })
      return
    }
    navigate('/onboarding?step=3')
  }
  const skipTour = () => {
    updatePreferences({ onboardingStatus: 'dismissed' })
    navigate('/onboarding?step=3')
  }

  return (
    <div className="universe-editor-page">
      <header className="editor-topbar">
        <Link to="/my-universes" className="back-link"><ArrowLeft size={14} /> My Universes</Link>
        <div className="editor-save-status"><span className="save-status-dot" /><span>{storageError ? 'Browser storage issue' : savedLabel || 'All changes save automatically'}</span></div>
        <div className="editor-top-actions">
          <Link className="button button-glass editor-preview-button" to={`/universe/${universe.id}`}><Eye size={14} /> Preview world <ArrowUpRight size={13} /></Link>
          <button type="button" className="button button-primary editor-done-button" onClick={() => navigate(`/universe/${universe.id}`)}><Check size={14} /> Done</button>
        </div>
      </header>
      {storageError && <p className="editor-storage-error" role="alert"><Shield size={14} /> {storageError} Your changes may not survive a refresh.</p>}
      {guided && <section className="creator-guided-tour" aria-live="polite">
        <div className="guided-tour-progress"><span>CREATOR WALKTHROUGH</span><strong>{String(tourStep + 1).padStart(2, '0')} / 05</strong><i style={{ width: `${((tourStep + 1) / tourSteps.length) * 100}%` }} /></div>
        <div className="guided-tour-copy"><div><span className="guide-step-number">{String(tourStep + 1).padStart(2, '0')}</span><span><h2>{currentTourStep.title}</h2><p>{currentTourStep.description}</p></span></div>
          {tourStep === 2 && <button className="button button-glass" type="button" onClick={() => createObject('planet')}><Plus size={13} /> Add a planet</button>}
          {tourActionDone && <span className="guided-tour-confirmation"><Check size={13} /> Nice work — your change is saved locally.</span>}
        </div>
        <div className="guided-tour-actions"><button type="button" className="text-arrow" onClick={skipTour}>Skip walkthrough <ArrowUpRight size={12} /></button><button type="button" className="button button-primary" onClick={advanceTour}>{tourStep === tourSteps.length - 1 ? 'Continue to library & privacy' : 'Next step'} <ArrowUpRight size={13} /></button></div>
      </section>}
      <div className="editor-main">
        <aside className="editor-sidebar">
          <div className="editor-sidebar-heading"><div><div className="eyebrow"><span /> WORLD DESIGNER</div><h1>Shape a universe.</h1></div><Link to={`/universe/${universe.id}`} aria-label="Preview universe"><ArrowUpRight size={15} /></Link></div>
          <section className={`editor-section world-settings${guided && currentTourStep.target === 'identity' ? ' guided-tour-target' : ''}`}>
            <div className="editor-section-title"><span>01</span><h2>Universe identity</h2></div>
            <label className="editor-label">Name<input aria-label="Universe name" maxLength={54} value={universe.name} onChange={(event) => setUniverseField('name', event.target.value)} /></label>
            <label className="editor-label">Description<textarea aria-label="Universe description" rows={3} maxLength={280} value={universe.description} onChange={(event) => setUniverseField('description', event.target.value)} placeholder="What kind of place is this?" /></label>
            <label className="editor-label">Category<input aria-label="Universe category" maxLength={40} value={universe.category} onChange={(event) => setUniverseField('category', event.target.value)} /></label>
            <label className="editor-label">Visual atmosphere<select aria-label="Visual atmosphere" value={universe.themeId} onChange={(event) => setUniverseField('themeId', event.target.value)}>{universeThemes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><ChevronDown size={12} /></label>
            <div className="editor-theme-preview" style={{ '--theme-color': theme.color, '--theme-bg': theme.background } as CSSProperties}><span /><small>{theme.name} palette</small></div>
          </section>
          <section className={`editor-section visibility-settings${guided && currentTourStep.target === 'visibility' ? ' guided-tour-target' : ''}`}>
            <div className="editor-section-title"><span>02</span><h2>Visibility & sharing</h2></div>
            <label className="editor-label">Who can find this universe?<select aria-label="Universe visibility" value={universe.visibility} onChange={(event) => setUniverseField('visibility', event.target.value)}><option value="private">Private · only this browser profile</option><option value="unlisted">Unlisted · direct link only</option><option value="public">Public · included in Explore</option></select><ChevronDown size={12} /></label>
            <div className="visibility-help">{universe.visibility === 'public' ? <><Eye size={13} /> Public worlds appear in Explore and creator profiles.</> : universe.visibility === 'unlisted' ? <><EyeOff size={13} /> Unlisted worlds stay out of public discovery.</> : <><LockKeyhole size={13} /> Private worlds are only visible to this local profile.</>}</div>
            <label className={`editor-toggle-row${universe.visibility !== 'public' ? ' is-disabled' : ''}`}><span><strong>Allow remixing</strong><small>Visitors can create their own private copy.</small></span><input type="checkbox" checked={universe.allowRemix} disabled={universe.visibility !== 'public'} onChange={(event) => setUniverseField('allowRemix', event.target.checked)} /></label>
          </section>
          <section className="editor-section editor-danger-section">
            <div className="editor-section-title"><span>03</span><h2>Destructive actions</h2></div>
            <p>Deleting a universe also removes every planet, moon, and ring it contains.</p>
            <button type="button" className="editor-delete-button" onClick={() => { if (window.confirm(`Permanently delete “${universe.name}”? This cannot be undone.`)) { deleteUniverse(universe.id); navigate('/my-universes') } }}><Trash2 size={14} /> Delete universe</button>
          </section>
        </aside>
        <main className="editor-workspace">
          <div className={`editor-canvas-wrap${guided && currentTourStep.target === 'scene' ? ' guided-tour-target' : ''}`} style={{ '--scene-background': universe.backgroundColor } as CSSProperties}>
            <UniverseCanvas universe={universe} selectedObjectId={selected?.id} onSelect={selectEditorObject} reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)} className="editor-canvas" />
            <div className="editor-canvas-heading"><span className="editor-live-dot" /> LIVE PREVIEW <span>Drag to orbit · scroll to zoom</span></div>
            <div className="editor-canvas-title"><span>{universe.name}</span><small>{universe.objects.length} CELESTIAL OBJECTS</small></div>
            <div className="editor-canvas-legend"><span><i className="legend-star" /> Star</span><span><i className="legend-planet" /> Planet</span><span><i className="legend-moon" /> Moon</span><span><i className="legend-ring" /> Ring</span></div>
          </div>
          <section className="editor-object-workbench">
            <div className={`editor-object-list-panel${guided && currentTourStep.target === 'objects' ? ' guided-tour-target' : ''}`}>
              <div className="editor-object-list-heading"><div><div className="eyebrow"><span className="eyebrow-index">04</span> CELESTIAL MAP</div><h2>Objects in orbit</h2></div><span>{universe.objects.length} total</span></div>
              <div className="editor-object-list">
                {universe.objects.map((item) => (
                  <button type="button" key={item.id} className={`editor-object-row${selected?.id === item.id ? ' is-selected' : ''}`} style={{ '--object-depth': item.parentId ? 1 : 0, '--object-color': item.color } as CSSProperties} onClick={() => selectEditorObject(item.id)}>
                    <span className={`object-type-glyph glyph-${item.type}`} /><span className="editor-object-row-name">{item.name}</span><span className="object-type-name">{item.type}</span><ArrowUpRight size={12} />
                  </button>
                ))}
              </div>
              <div className="add-object-controls"><span>ADD TO THIS UNIVERSE</span><div>{objectKinds.map((item) => <button key={item.type} type="button" onClick={() => createObject(item.type)}><Plus size={12} /> {item.label}</button>)}</div></div>
            </div>
            <div className={`editor-object-inspector${guided && currentTourStep.target === 'inspector' ? ' guided-tour-target' : ''}`}>
              {selected ? (
                <>
                  <div className="editor-object-inspector-heading"><div><span className={`object-type-glyph glyph-${selected.type}`} style={{ '--object-color': selected.color } as CSSProperties} /><span><small>SELECTED {selected.type.toUpperCase()}</small><strong>{selected.name}</strong></span></div>{selected.type !== 'star' && <button type="button" className="editor-icon-danger" aria-label={`Delete ${selected.name}`} onClick={() => { if (window.confirm(`Delete ${selected.name} and its orbiting objects?`)) { deleteObject(universe.id, selected.id); setSelectedId('') } }}><Trash2 size={14} /></button>}</div>
                  <label className="editor-label">Object name<input maxLength={42} value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} /></label>
                  <label className="editor-label">Description<textarea rows={2} maxLength={220} value={selected.description} onChange={(event) => updateSelected({ description: event.target.value })} placeholder="What makes this object special?" /></label>
                  <label className="editor-label">Field notes<textarea rows={3} maxLength={900} value={selected.notes} onChange={(event) => updateSelected({ notes: event.target.value })} placeholder="Add a memory, context, or idea..." /></label>
                  <label className="editor-label">Planet / object image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(event) => chooseObjectImage(event.target.files?.[0])} /><small>Optional · maximum 1.5 MB</small></label>
                  {objectImageError && <p className="inline-error" role="alert">{objectImageError}</p>}
                  {selected.imageData && <div className="editor-object-image-preview"><CosmicImage src={selected.imageData} alt={`${selected.name} media preview`} /><button type="button" className="icon-action" onClick={() => updateSelected({ imageData: '', imagePath: undefined })} aria-label={`Remove image from ${selected.name}`}><Trash2 size={13} /></button></div>}
                  <div className="editor-inline-fields"><label className="editor-label">Surface color<input type="color" value={selected.color} onChange={(event) => updateSelected({ color: event.target.value })} /></label><label className="editor-label">Relative size<input type="number" min="0.1" max="4" step="0.05" value={selected.size} onChange={(event) => updateSelected({ size: Math.max(0.1, Math.min(4, Number(event.target.value) || 0.1)) })} /></label></div>
                  <div className="editor-position-block"><span>ORBIT POSITION</span><div>{(['x', 'y', 'z'] as const).map((axis) => <label key={axis}>{axis.toUpperCase()}<input type="number" step="0.1" value={selected.position[axis]} onChange={(event) => updateSelected({ position: { ...selected.position, [axis]: Number(event.target.value) || 0 } })} /></label>)}</div></div>
                  <label className="editor-label">Tags <small>Separate with commas</small><input value={selected.tags.join(', ')} onChange={(event) => updateSelected({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 12) })} placeholder="memory, ocean, idea" /></label>
                  <label className="editor-label">Links <small>One URL per line</small><textarea rows={2} value={selected.links.join('\n')} onChange={(event) => updateSelected({ links: event.target.value.split('\n').map((link) => link.trim()).filter(Boolean).slice(0, 8) })} placeholder="https://..." /></label>
                  {selected.type === 'planet' && <label className="editor-toggle-row"><span><strong>Atmospheric glow</strong><small>Add a soft edge of light in the 3D scene.</small></span><input type="checkbox" checked={selected.hasAtmosphere} onChange={(event) => updateSelected({ hasAtmosphere: event.target.checked })} /></label>}
                  {(selected.type === 'moon' || selected.type === 'ring') && availableParents.length > 0 && <label className="editor-label">Orbiting planet<select value={selected.parentId ?? ''} onChange={(event) => updateSelected({ parentId: event.target.value || null })}>{availableParents.map((planet) => <option value={planet.id} key={planet.id}>{planet.name}</option>)}</select><ChevronDown size={12} /></label>}
                  <Link className="editor-open-object" to={`/planet/${selected.id}`}>Open object details <ArrowUpRight size={13} /></Link>
                </>
              ) : (
                <div className="editor-empty-inspector"><Layers3 size={22} /><h3>Choose a celestial object.</h3><p>Select a star, planet, moon, ring, or nebula from the map to shape its details.</p></div>
              )}
            </div>
          </section>
          <footer className="editor-workspace-footer"><span><Save size={13} /> Changes are automatically saved to browser storage.</span><Link to={`/universe/${universe.id}`}>Open published preview <ArrowUpRight size={13} /></Link></footer>
        </main>
      </div>
    </div>
  )
}
