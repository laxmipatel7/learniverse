import { useEffect, useRef, useState, type CSSProperties } from 'react'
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
import { getObjectTypeLabel, universeThemes, type CelestialType, type Visibility } from '../data/multiverse'
import { ALLOWED_IMAGE_ACCEPT, validateImageFile } from '../lib/validation.mjs'
import { useUniverseStore } from '../state/UniverseContext'

const objectKinds: { type: CelestialType; label: string }[] = [
  { type: 'planet', label: 'Main item' },
  { type: 'moon', label: 'Related item' },
  { type: 'ring', label: 'Accent ring' },
  { type: 'nebula', label: 'Background' },
]

export default function UniverseEditorPage() {
  const { universeId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { store, storageError, cloudError, cloudSyncing, updateUniverse, deleteUniverse, addObject, updateObject, deleteObject, updatePreferences, uploadImage, flushCloudSync } = useUniverseStore()
  const universe = store.universes.find((item) => item.id === universeId)
  const reducedMotion = useReducedMotion()
  const guided = searchParams.get('guided') === '1'
  const requestedTourStep = Number.parseInt(searchParams.get('step') ?? '0', 10)
  const tourStep = Number.isInteger(requestedTourStep) && requestedTourStep >= 0 && requestedTourStep < 5 ? requestedTourStep : 0
  const [tourActionDone, setTourActionDone] = useState(false)
  const [selectedId, setSelectedId] = useState(searchParams.get('objectId') ?? '')
  const [savedLabel, setSavedLabel] = useState('')
  const [coverImageError, setCoverImageError] = useState('')
  const [coverUploading, setCoverUploading] = useState(false)
  const [objectImageError, setObjectImageError] = useState('')
  const [objectUploading, setObjectUploading] = useState(false)
  const saveTimerRef = useRef<number | null>(null)
  const activeSaveError = storageError || cloudError

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
  }, [])
  const selected = universe?.objects.find((item) => item.id === selectedId) ?? universe?.objects.find((item) => item.type === 'star')
  const theme = universeThemes.find((item) => item.id === universe?.themeId) ?? universeThemes[0]
  const availableParents = universe?.objects.filter((item) => item.type === 'planet') ?? []
  const tourSteps = [
    { title: 'Set up your workspace', description: 'Edit its name, description, category, and colors here. Changes save automatically.', target: 'identity' },
    { title: 'Explore the 3D view', description: 'Drag to rotate and scroll to zoom. Select an item in the scene or list to see its details.', target: 'scene' },
    { title: 'Add an item', description: 'Add a main item, a related item, an accent ring, or a background to organize your workspace.', target: 'objects' },
    { title: 'Customize an item', description: 'Select an item to change its name, description, color, size, tags, and notes.', target: 'inspector' },
    { title: 'Choose who can see it', description: 'Private is for you, Unlisted opens with a link, and Public workspaces can appear in Explore. Local work stays in this browser.', target: 'visibility' },
  ]
  const currentTourStep = tourSteps[tourStep]

  if (!universe) {
    return (
      <div className="page-container not-found-page">
        <span className="not-found-orb"><Settings2 size={24} /></span>
        <div className="eyebrow"><span /> WORKSPACE NOT FOUND</div>
        <h1>This workspace<br /><em>is not available.</em></h1>
        <p>Only workspaces saved to your account can be edited here.</p>
        <Link className="button button-primary" to="/my-universes">Return to my workspaces</Link>
      </div>
    )
  }

  const saved = () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
    setSavedLabel('Saved')
    saveTimerRef.current = window.setTimeout(() => {
      setSavedLabel('')
      saveTimerRef.current = null
    }, 1800)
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

  const chooseCoverImage = (file?: File) => {
    if (!file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      setCoverImageError(validationError)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setCoverImageError('This image could not be read. Try a different file.')
        return
      }
      const dataUrl = reader.result
      setCoverImageError('')
      setCoverUploading(true)
      void uploadImage(universe.id, 'cover', dataUrl)
        .then(async (uploaded) => {
          updateUniverse(universe.id, { coverImage: uploaded.url, coverImagePath: uploaded.path })
          await flushCloudSync()
          saved()
        })
        .catch((error: unknown) => {
          setCoverImageError(error instanceof Error ? error.message : 'Cover image upload failed. Please try again.')
        })
        .finally(() => setCoverUploading(false))
    }
    reader.onerror = () => setCoverImageError('This image could not be read. Try a different file.')
    reader.readAsDataURL(file)
  }

  const chooseObjectImage = (file?: File) => {
    if (!file || !selected) return
    const validationError = validateImageFile(file)
    if (validationError) {
      setObjectImageError(validationError)
      return
    }
    const targetObjectId = selected.id
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setObjectImageError('This image could not be read. Try a different file.')
        return
      }
      const dataUrl = reader.result
      setObjectImageError('')
      setObjectUploading(true)
      void uploadImage(`${universe.id}/${targetObjectId}`, 'object', dataUrl)
        .then(async (uploaded) => {
          updateObject(universe.id, targetObjectId, { imageData: uploaded.url, imagePath: uploaded.path })
          await flushCloudSync()
          if (guided && tourStep === 3) setTourActionDone(true)
          saved()
        })
        .catch((error: unknown) => {
          setObjectImageError(error instanceof Error ? error.message : 'Image upload failed. Please try again.')
        })
        .finally(() => setObjectUploading(false))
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
        <Link to="/my-universes" className="back-link"><ArrowLeft size={14} /> My workspaces</Link>
        <div className="editor-save-status"><span className="save-status-dot" /><span>{activeSaveError ? 'Could not save your changes' : cloudSyncing ? 'Syncing changes…' : savedLabel || 'All changes save automatically'}</span></div>
        <div className="editor-top-actions">
          <Link className="button button-glass editor-preview-button" to={`/universe/${universe.id}`}><Eye size={14} /> Preview workspace <ArrowUpRight size={13} /></Link>
          <button type="button" className="button button-primary editor-done-button" onClick={() => navigate(`/universe/${universe.id}`)}><Check size={14} /> Done</button>
        </div>
      </header>
      {activeSaveError && <p className="editor-storage-error" role="alert"><Shield size={14} /> {activeSaveError} Your changes may not survive a refresh.</p>}
      {guided && <section className="creator-guided-tour" aria-live="polite">
        <div className="guided-tour-progress"><span>EDITOR WALKTHROUGH</span><strong>{String(tourStep + 1).padStart(2, '0')} / 05</strong><i style={{ width: `${((tourStep + 1) / tourSteps.length) * 100}%` }} /></div>
        <div className="guided-tour-copy"><div><span className="guide-step-number">{String(tourStep + 1).padStart(2, '0')}</span><span><h2>{currentTourStep.title}</h2><p>{currentTourStep.description}</p></span></div>
          {tourStep === 2 && <button className="button button-glass" type="button" onClick={() => createObject('planet')}><Plus size={13} /> Add main item</button>}
          {tourActionDone && <span className="guided-tour-confirmation"><Check size={13} /> Nice work — your change is saved.</span>}
        </div>
        <div className="guided-tour-actions"><button type="button" className="text-arrow" onClick={skipTour}>Skip walkthrough <ArrowUpRight size={12} /></button><button type="button" className="button button-primary" onClick={advanceTour}>{tourStep === tourSteps.length - 1 ? 'Continue to library & privacy' : 'Next step'} <ArrowUpRight size={13} /></button></div>
      </section>}
      <div className="editor-main">
        <aside className="editor-sidebar">
          <div className="editor-sidebar-heading"><div><div className="eyebrow"><span /> WORKSPACE EDITOR</div><h1>Edit workspace.</h1></div><Link to={`/universe/${universe.id}`} aria-label="Preview workspace"><ArrowUpRight size={15} /></Link></div>
          <section className={`editor-section world-settings${guided && currentTourStep.target === 'identity' ? ' guided-tour-target' : ''}`}>
            <div className="editor-section-title"><span>01</span><h2>Workspace details</h2></div>
            <label className="editor-label">Name<input aria-label="Workspace name" maxLength={54} value={universe.name} onChange={(event) => setUniverseField('name', event.target.value)} /></label>
            <label className="editor-label">Description<textarea aria-label="Workspace description" rows={3} maxLength={280} value={universe.description} onChange={(event) => setUniverseField('description', event.target.value)} placeholder="What is this workspace for?" /></label>
            <label className="editor-label">Category<input aria-label="Workspace category" maxLength={40} value={universe.category} onChange={(event) => setUniverseField('category', event.target.value)} /></label>
            <label className="editor-label">Color palette<select aria-label="Color palette" value={universe.themeId} onChange={(event) => setUniverseField('themeId', event.target.value)}>{universeThemes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><ChevronDown size={12} /></label>
            <div className="editor-theme-preview" style={{ '--theme-color': theme.color, '--theme-bg': theme.background } as CSSProperties}><span /><small>{theme.name} palette</small></div>
            <label className="editor-label">Cover image<input type="file" disabled={coverUploading} accept={ALLOWED_IMAGE_ACCEPT} onChange={(event) => { chooseCoverImage(event.target.files?.[0]); event.target.value = '' }} /><small>{coverUploading ? 'Uploading cover image…' : 'Optional · JPG, PNG, WebP, GIF, or AVIF · max 1.5 MB'}</small></label>
            {coverImageError && <p className="inline-error" role="alert">{coverImageError}</p>}
            {universe.coverImage && <div className="editor-object-image-preview"><CosmicImage src={universe.coverImage} alt={`${universe.name} cover preview`} storagePath={universe.coverImagePath} /><button type="button" className="icon-action" onClick={() => { updateUniverse(universe.id, { coverImage: '', coverImagePath: undefined }); saved() }} aria-label={`Remove cover image from ${universe.name}`}><Trash2 size={13} /></button></div>}
          </section>
          <section className={`editor-section visibility-settings${guided && currentTourStep.target === 'visibility' ? ' guided-tour-target' : ''}`}>
            <div className="editor-section-title"><span>02</span><h2>Sharing</h2></div>
            <label className="editor-label">Who can see this workspace?<select aria-label="Workspace visibility" value={universe.visibility} onChange={(event) => setUniverseField('visibility', event.target.value)}><option value="private">Private · only this profile</option><option value="unlisted">Unlisted · people with the link</option><option value="public">Public · shown in Explore</option></select><ChevronDown size={12} /></label>
            <div className="visibility-help">{universe.visibility === 'public' ? <><Eye size={13} /> Public workspaces can appear in Explore and creator profiles.</> : universe.visibility === 'unlisted' ? <><EyeOff size={13} /> Unlisted workspaces stay out of Explore.</> : <><LockKeyhole size={13} /> Private workspaces are only visible to this profile.</>}</div>
            <label className={`editor-toggle-row${universe.visibility !== 'public' ? ' is-disabled' : ''}`}><span><strong>Allow remixing</strong><small>Visitors can create their own private copy.</small></span><input type="checkbox" checked={universe.allowRemix} disabled={universe.visibility !== 'public'} onChange={(event) => setUniverseField('allowRemix', event.target.checked)} /></label>
          </section>
          <section className="editor-section editor-danger-section">
            <div className="editor-section-title"><span>03</span><h2>Remove workspace</h2></div>
            <p>Deleting a workspace also removes all of its items.</p>
            <button type="button" className="editor-delete-button" onClick={() => { if (window.confirm(`Permanently delete “${universe.name}”? This cannot be undone.`)) { deleteUniverse(universe.id); navigate('/my-universes') } }}><Trash2 size={14} /> Delete workspace</button>
          </section>
        </aside>
        <main className="editor-workspace">
          <div className={`editor-canvas-wrap${guided && currentTourStep.target === 'scene' ? ' guided-tour-target' : ''}`} style={{ '--scene-background': theme.background } as CSSProperties}>
            <UniverseCanvas universe={universe} selectedObjectId={selected?.id} onSelect={selectEditorObject} reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)} className="editor-canvas" />
            <div className="editor-canvas-heading"><span className="editor-live-dot" /> LIVE PREVIEW <span>Drag to rotate · scroll to zoom</span></div>
            <div className="editor-canvas-title"><span>{universe.name}</span><small>{universe.objects.length} ITEMS</small></div>
            <div className="editor-canvas-legend"><span><i className="legend-star" /> Centerpiece</span><span><i className="legend-planet" /> Main item</span><span><i className="legend-moon" /> Related item</span><span><i className="legend-ring" /> Accent ring</span></div>
          </div>
          <section className="editor-object-workbench">
            <div className={`editor-object-list-panel${guided && currentTourStep.target === 'objects' ? ' guided-tour-target' : ''}`}>
              <div className="editor-object-list-heading"><div><div className="eyebrow"><span className="eyebrow-index">04</span> WORKSPACE ITEMS</div><h2>Items</h2></div><span>{universe.objects.length} total</span></div>
              <div className="editor-object-list">
                {universe.objects.map((item) => (
                  <button type="button" key={item.id} className={`editor-object-row${selected?.id === item.id ? ' is-selected' : ''}`} style={{ '--object-depth': item.parentId ? 1 : 0, '--object-color': item.color } as CSSProperties} onClick={() => selectEditorObject(item.id)}>
                    <span className={`object-type-glyph glyph-${item.type}`} /><span className="editor-object-row-name">{item.name}</span><span className="object-type-name">{getObjectTypeLabel(item.type)}</span><ArrowUpRight size={12} />
                  </button>
                ))}
              </div>
              <div className="add-object-controls"><span>ADD AN ITEM</span><div>{objectKinds.map((item) => <button key={item.type} type="button" onClick={() => createObject(item.type)}><Plus size={12} /> {item.label}</button>)}</div></div>
            </div>
            <div className={`editor-object-inspector${guided && currentTourStep.target === 'inspector' ? ' guided-tour-target' : ''}`}>
              {selected ? (
                <>
                  <div className="editor-object-inspector-heading"><div><span className={`object-type-glyph glyph-${selected.type}`} style={{ '--object-color': selected.color } as CSSProperties} /><span><small>SELECTED {getObjectTypeLabel(selected.type).toUpperCase()}</small><strong>{selected.name}</strong></span></div>{selected.type !== 'star' && <button type="button" className="editor-icon-danger" aria-label={`Delete ${selected.name}`} onClick={() => { if (window.confirm(`Delete ${selected.name} and its related items?`)) { deleteObject(universe.id, selected.id); setSelectedId('') } }}><Trash2 size={14} /></button>}</div>
                  <label className="editor-label">Object name<input maxLength={42} value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} /></label>
                  <label className="editor-label">Description<textarea rows={2} maxLength={220} value={selected.description} onChange={(event) => updateSelected({ description: event.target.value })} placeholder="What makes this object special?" /></label>
                  <label className="editor-label">Notes<textarea rows={3} maxLength={900} value={selected.notes} onChange={(event) => updateSelected({ notes: event.target.value })} placeholder="Add a memory, context, or idea..." /></label>
                  <label className="editor-label">Item image<input type="file" disabled={objectUploading} accept={ALLOWED_IMAGE_ACCEPT} onChange={(event) => { chooseObjectImage(event.target.files?.[0]); event.target.value = '' }} /><small>{objectUploading ? 'Uploading image…' : 'Optional · JPG, PNG, WebP, GIF, or AVIF · max 1.5 MB'}</small></label>
                  {objectImageError && <p className="inline-error" role="alert">{objectImageError}</p>}
                  {selected.imageData && <div className="editor-object-image-preview"><CosmicImage src={selected.imageData} alt={`${selected.name} media preview`} storagePath={selected.imagePath} /><button type="button" className="icon-action" onClick={() => updateSelected({ imageData: '', imagePath: undefined })} aria-label={`Remove image from ${selected.name}`}><Trash2 size={13} /></button></div>}
                  <div className="editor-inline-fields"><label className="editor-label">Color<input type="color" value={selected.color} onChange={(event) => updateSelected({ color: event.target.value })} /></label><label className="editor-label">Size<input type="number" min="0.1" max="4" step="0.05" value={selected.size} onChange={(event) => updateSelected({ size: Math.max(0.1, Math.min(4, Number(event.target.value) || 0.1)) })} /></label></div>
                  <div className="editor-position-block"><span>POSITION</span><div>{(['x', 'y', 'z'] as const).map((axis) => <label key={axis}>{axis.toUpperCase()}<input type="number" step="0.1" value={selected.position[axis]} onChange={(event) => updateSelected({ position: { ...selected.position, [axis]: Number(event.target.value) || 0 } })} /></label>)}</div></div>
                  <label className="editor-label">Tags <small>Separate with commas</small><input value={selected.tags.join(', ')} onChange={(event) => updateSelected({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 12) })} placeholder="memory, ocean, idea" /></label>
                  <label className="editor-label">Links <small>One URL per line</small><textarea rows={2} value={selected.links.join('\n')} onChange={(event) => updateSelected({ links: event.target.value.split('\n').map((link) => link.trim()).filter(Boolean).slice(0, 8) })} placeholder="https://..." /></label>
                  {selected.type === 'planet' && <label className="editor-toggle-row"><span><strong>Soft outline</strong><small>Add a subtle edge of light in the 3D view.</small></span><input type="checkbox" checked={selected.hasAtmosphere} onChange={(event) => updateSelected({ hasAtmosphere: event.target.checked })} /></label>}
                  {(selected.type === 'moon' || selected.type === 'ring') && availableParents.length > 0 && <label className="editor-label">Related to<select value={selected.parentId ?? ''} onChange={(event) => updateSelected({ parentId: event.target.value || null })}>{availableParents.map((planet) => <option value={planet.id} key={planet.id}>{planet.name}</option>)}</select><ChevronDown size={12} /></label>}
                  <Link className="editor-open-object" to={`/planet/${selected.id}`}>Open object details <ArrowUpRight size={13} /></Link>
                </>
              ) : (
                <div className="editor-empty-inspector"><Layers3 size={22} /><h3>Choose an item.</h3><p>Select an item from the 3D view or list to update its details.</p></div>
              )}
            </div>
          </section>
          <footer className="editor-workspace-footer"><span><Save size={13} /> Changes save automatically.</span><Link to={`/universe/${universe.id}`}>Open preview <ArrowUpRight size={13} /></Link></footer>
        </main>
      </div>
    </div>
  )
}
