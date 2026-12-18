import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Filter,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Layers3,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import CosmicImage from '../components/CosmicImage'
import { ScrollReveal, TiltCard } from '../components/InteractivePrimitives'
import { getObjectTypeLabel, sampleUniverses, type LibraryEntry, type LibraryKind } from '../data/multiverse'
import { ALLOWED_IMAGE_ACCEPT, safeExternalUrl, validateImageFile } from '../lib/validation.mjs'
import { isDataImageUrl } from '../lib/media.mjs'
import { useUniverseStore } from '../state/UniverseContext'

const kinds: LibraryKind[] = ['idea', 'note', 'memory', 'project', 'research', 'story', 'collection']
const kindIcons: Record<LibraryKind, typeof Lightbulb> = {
  idea: Lightbulb,
  note: FileText,
  memory: Bookmark,
  project: Layers3,
  research: Search,
  story: Sparkles,
  collection: ImageIcon,
}

type EntryDraft = Omit<LibraryEntry, 'id' | 'favorite' | 'createdAt' | 'updatedAt'>

function LibraryEntryForm({
  entry,
  initialObjectId,
  onCancel,
  onSave,
}: {
  entry?: LibraryEntry
  initialObjectId: string
  onCancel: () => void
  onSave: (draft: EntryDraft) => Promise<void>
}) {
  const { store, cloudConfigured } = useUniverseStore()
  const [title, setTitle] = useState(entry?.title ?? '')
  const [kind, setKind] = useState<LibraryKind>(entry?.kind ?? 'idea')
  const [category, setCategory] = useState(entry?.category ?? 'Unsorted')
  const [description, setDescription] = useState(entry?.description ?? '')
  const [content, setContent] = useState(entry?.content ?? '')
  const [tags, setTags] = useState(entry?.tags.join(', ') ?? '')
  const [objectId, setObjectId] = useState(entry?.objectId ?? initialObjectId)
  const [links, setLinks] = useState(entry?.links.join('\n') ?? '')
  const [imageData, setImageData] = useState(entry?.imageData ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const readImage = (file?: File) => {
    if (!file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageData(reader.result)
        setError('')
      } else {
        setError('This image could not be read. Try a different file.')
      }
    }
    reader.onerror = () => setError('This image could not be read. Try a different file.')
    reader.readAsDataURL(file)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    const isNewDataUrl = isDataImageUrl(imageData)
    try {
      await onSave({
        title: title.trim(),
        kind,
        category: category.trim() || 'Unsorted',
        description: description.trim(),
        content: content.trim(),
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 16),
        objectId,
        imageData,
        attachmentPath: imageData ? (isNewDataUrl ? undefined : entry?.attachmentPath) : undefined,
        links: links.split('\n').map((link) => link.trim()).filter(Boolean).slice(0, 12),
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this library item. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="library-entry-form" onSubmit={submit}>
      <div className="library-form-heading"><div><div className="eyebrow"><span /> {entry ? 'EDIT AN ITEM' : 'ADD TO MY LIBRARY'}</div><h2>{entry ? 'Update this item.' : 'Save something worth keeping.'}</h2></div><button type="button" className="icon-action" aria-label="Close form" onClick={onCancel}><X size={15} /></button></div>
      <label>Title<input required minLength={2} maxLength={70} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Give this entry a name" /></label>
      <div className="library-form-columns"><label>Type<select value={kind} onChange={(event) => setKind(event.target.value as LibraryKind)}>{kinds.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select><ChevronDown size={12} /></label><label>Category<input maxLength={36} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Field notes" /></label></div>
      <label>Short description<textarea rows={2} maxLength={190} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A line to help future-you remember..." /></label>
      <label>Details / note<textarea rows={5} maxLength={3500} value={content} onChange={(event) => setContent(event.target.value)} placeholder="Write it down while it is fresh." /></label>
      <label>Attach to a workspace item<select value={objectId} onChange={(event) => setObjectId(event.target.value)}><option value="">Keep this item unassigned</option>{(cloudConfigured ? store.universes : [...store.universes, ...sampleUniverses]).map((universe) => <optgroup key={universe.id} label={universe.name}>{universe.objects.map((object) => <option key={object.id} value={object.id}>{object.name} · {getObjectTypeLabel(object.type)}</option>)}</optgroup>)}</select><ChevronDown size={12} /></label>
      <label>Tags <span>Separate with commas</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="idea, inspiration, revisit" /></label>
      <label>Related links <span>One URL per line</span><textarea rows={2} value={links} onChange={(event) => setLinks(event.target.value)} placeholder="https://..." /></label>
      <label className="library-file-picker">Image attachment <span>Optional · JPG, PNG, WebP, GIF, or AVIF · max 1.5 MB · {cloudConfigured ? 'saved to your account' : 'saved on this device'}</span><input type="file" disabled={saving} accept={ALLOWED_IMAGE_ACCEPT} onChange={(event) => { readImage(event.target.files?.[0]); event.target.value = '' }} /></label>
      {imageData && <div className="library-image-preview"><CosmicImage src={imageData} alt="Attached library image preview" storagePath={isDataImageUrl(imageData) ? undefined : entry?.attachmentPath} /><button type="button" className="icon-action" onClick={() => setImageData('')} aria-label="Remove image"><X size={13} /></button></div>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="library-form-actions"><button type="button" className="button button-glass" disabled={saving} onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}><Check size={14} /> {saving ? 'Uploading & saving…' : entry ? 'Save changes' : 'Add to library'}</button></div>
    </form>
  )
}

export function CosmicLibraryPage() {
  const { store, addLibraryEntry, updateLibraryEntry, deleteLibraryEntry, toggleLibraryFavorite, uploadImage, flushCloudSync, cloudConfigured } = useUniverseStore()
  const [searchParams] = useSearchParams()
  const initialObjectId = searchParams.get('objectId') ?? ''
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [editing, setEditing] = useState<LibraryEntry | null>(null)
  const [creating, setCreating] = useState(Boolean(initialObjectId))
  const reducedMotion = useReducedMotion()

  const categories = [...new Set(store.library.map((entry) => entry.category).filter(Boolean))]
  const entries = useMemo(() => {
    const term = query.trim().toLowerCase()
    return store.library.filter((entry) => {
      const byText = !term || `${entry.title} ${entry.description} ${entry.content} ${entry.category} ${entry.tags.join(' ')}`.toLowerCase().includes(term)
      const byKind = kindFilter === 'all' || entry.kind === kindFilter
      const byCategory = categoryFilter === 'all' || entry.category === categoryFilter
      return byText && byKind && byCategory && (!favoritesOnly || entry.favorite)
    })
  }, [categoryFilter, favoritesOnly, kindFilter, query, store.library])

  const objectName = (objectId: string) => {
    for (const universe of [...store.universes, ...sampleUniverses]) {
      const item = universe.objects.find((object) => object.id === objectId)
      if (item) return { name: item.name, universeId: universe.id }
    }
    return null
  }

  const saveEntry = async (draft: EntryDraft) => {
    let nextDraft = draft
    if (editing) {
      if (isDataImageUrl(draft.imageData)) {
        const uploaded = await uploadImage(editing.id, 'attachment', draft.imageData)
        nextDraft = { ...draft, imageData: uploaded.url, attachmentPath: uploaded.path }
      }
      updateLibraryEntry(editing.id, nextDraft)
    } else {
      const id = addLibraryEntry({ ...draft, imageData: isDataImageUrl(draft.imageData) ? '' : draft.imageData, attachmentPath: undefined })
      if (isDataImageUrl(draft.imageData)) {
        try {
          const uploaded = await uploadImage(id, 'attachment', draft.imageData)
          updateLibraryEntry(id, { imageData: uploaded.url, attachmentPath: uploaded.path })
        } catch (uploadError) {
          deleteLibraryEntry(id)
          throw uploadError
        }
      }
    }
    await flushCloudSync()
    setEditing(null)
    setCreating(false)
  }

  return (
    <div className="page-container library-page">
      <div className="page-heading"><div><div className="eyebrow"><span /> YOUR SAVED IDEAS</div><h1>My Library.</h1><p>Keep notes, projects, links, and images together. Attach an item to a workspace to find it there too.</p></div><button className="button button-primary" type="button" onClick={() => { setEditing(null); setCreating(true) }}><Plus size={14} /> Add to library</button></div>
      <div className="library-intro-strip"><Bookmark size={18} aria-hidden="true" /><div><span>A PLACE FOR THE THINGS YOU WANT TO KEEP</span><p>Save an idea, add a note to a workspace item, or keep a useful reference close.</p></div><span className="library-local-chip"><Bookmark size={12} /> {cloudConfigured ? 'SYNCED TO ACCOUNT' : 'SAVED ON THIS DEVICE'}</span></div>
      <AnimatePresence initial={false}>
        {(creating || editing) && (
          <motion.div
            key={editing?.id ?? 'new-entry'}
            initial={reducedMotion ? false : { opacity: 0, y: -12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <LibraryEntryForm key={editing?.id ?? 'new-entry'} entry={editing ?? undefined} initialObjectId={initialObjectId} onCancel={() => { setEditing(null); setCreating(false) }} onSave={saveEntry} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="library-toolbar">
        <label className="search-field"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your library..." aria-label="Search My Library" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={14} /></button>}</label>
        <label className="select-field"><span>ENTRY TYPE</span><select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}><option value="all">All types</option>{kinds.map((item) => <option value={item} key={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select><ChevronDown size={13} /></label>
        <label className="select-field"><span>CATEGORY</span><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{categories.map((item) => <option value={item} key={item}>{item}</option>)}</select><ChevronDown size={13} /></label>
        <button type="button" className={`library-favorites-filter${favoritesOnly ? ' is-selected' : ''}`} aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly((value) => !value)}><Heart size={14} fill={favoritesOnly ? 'currentColor' : 'none'} /> Favorites</button>
      </div>
      <div className="library-results-count"><span>{entries.length} saved {entries.length === 1 ? 'entry' : 'entries'}</span><span>{store.library.length} total items</span></div>
      {entries.length ? (
        <div className="library-entry-grid">
          {entries.map((entry, index) => {
            const Icon = kindIcons[entry.kind]
            const attachedObject = entry.objectId ? objectName(entry.objectId) : null
            return (
              <ScrollReveal key={entry.id} delay={Math.min(index * 0.04, 0.24)}>
                <TiltCard maxTilt={4}>
                  <article className={`library-entry-card${entry.imageData ? ' has-image' : ''}`}>
                    {entry.imageData ? <CosmicImage src={entry.imageData} alt={entry.title} className="library-entry-image" storagePath={entry.attachmentPath} /> : <div className={`library-entry-art kind-${entry.kind}`}><span className="library-entry-icon"><Icon size={20} /></span></div>}
                    <div className="library-entry-content"><div className="library-entry-kicker"><span>{entry.kind.toUpperCase()}</span><span>{entry.category}</span></div><h2>{entry.title}</h2>{entry.description && <p>{entry.description}</p>}{entry.content && <blockquote>{entry.content}</blockquote>}
                      {entry.tags.length > 0 && <div className="object-tag-row">{entry.tags.map((tag, tagIndex) => <span key={`${entry.id}-tag-${tagIndex}-${tag}`}>#{tag}</span>)}</div>}
                      {entry.links.length > 0 && <div className="library-entry-links">{entry.links.map((link, linkIndex) => {
                        const href = safeExternalUrl(link)
                        return href
                          ? <a href={href} target="_blank" rel="noreferrer" key={`${entry.id}-link-${linkIndex}-${link}`}><ExternalLink size={12} />{link}<ArrowUpRight size={11} /></a>
                          : <span className="invalid-link" key={`${entry.id}-link-${linkIndex}-${link}`}><Link2 size={12} />{link}</span>
                      })}</div>}
                      {entry.objectId && <div className="library-attachment">{attachedObject ? <Link to={`/planet/${entry.objectId}`}><Layers3 size={12} /> {attachedObject.name} <span>· ITEM</span><ArrowUpRight size={11} /></Link> : <span className="orphaned-attachment"><Link2 size={12} /> Attached item is no longer available</span>}</div>}
                      <footer><span>ADDED {new Date(entry.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}</span><div><button type="button" className={`icon-action${entry.favorite ? ' is-active' : ''}`} aria-label={entry.favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={entry.favorite} onClick={() => toggleLibraryFavorite(entry.id)}><Heart size={14} fill={entry.favorite ? 'currentColor' : 'none'} /></button><button type="button" className="icon-action" onClick={() => { setCreating(false); setEditing(entry) }} aria-label={`Edit ${entry.title}`}><SettingsIcon /></button><button type="button" className="icon-action danger-action" onClick={() => { if (window.confirm(`Delete “${entry.title}” from My Library?`)) deleteLibraryEntry(entry.id) }} aria-label={`Delete ${entry.title}`}><Trash2 size={14} /></button></div></footer>
                    </div>
                  </article>
                </TiltCard>
              </ScrollReveal>
            )
          })}
        </div>
      ) : (
        <div className="empty-world-state"><span><Filter size={21} /></span><h2>{store.library.length ? 'Nothing here yet.' : 'Your library is ready when you are.'}</h2><p>{store.library.length ? 'Try another search or clear a filter.' : 'Save a note, idea, project, or memory to keep it close.'}</p>{store.library.length ? <button className="button button-glass" type="button" onClick={() => { setQuery(''); setKindFilter('all'); setCategoryFilter('all'); setFavoritesOnly(false) }}>Clear filters</button> : <button className="button button-primary" type="button" onClick={() => setCreating(true)}><Plus size={14} /> Add the first item</button>}</div>
      )}
      <p className="library-storage-disclaimer"><Bookmark size={13} /> {cloudConfigured ? 'Your library syncs with your account.' : 'Your library is saved in this browser.'} Download a backup from Workspace Settings.</p>
    </div>
  )
}

function SettingsIcon() {
  return <span className="edit-entry-symbol"><span /><span /><span /></span>
}
