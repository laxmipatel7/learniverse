import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Orbit } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import UniverseCanvas from './LazyUniverseCanvas'
import { sampleUniverses } from '../data/multiverse'
import { useUniverseStore } from '../state/UniverseContext'

const demoUniverse = sampleUniverses[0]

export default function UniverseGuideDemo() {
  const { store } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const [selectedId, setSelectedId] = useState(demoUniverse.objects.find((object) => object.type === 'planet')?.id ?? '')
  const selected = demoUniverse.objects.find((object) => object.id === selectedId) ?? demoUniverse.objects[0]

  return (
    <section className="guide-demo" aria-label="Interactive universe anatomy demonstration">
      <div className="guide-demo-scene">
        <UniverseCanvas
          universe={demoUniverse}
          selectedObjectId={selected.id}
          onSelect={setSelectedId}
          reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)}
          className="guide-demo-canvas"
        />
        <span className="guide-demo-scene-label"><Orbit size={12} /> OBJECTS IN ORBIT · INTERACTIVE DEMO</span>
      </div>
      <div className="guide-demo-inspector">
        <div className="guide-demo-eyebrow">SELECT AN OBJECT TO EXPLORE</div>
        <div className="guide-demo-object-list">
          {demoUniverse.objects.map((object) => (
            <button
              type="button"
              key={object.id}
              className={selected.id === object.id ? 'is-selected' : ''}
              aria-pressed={selected.id === object.id}
              onClick={() => setSelectedId(object.id)}
            >
              <span className={`object-type-glyph glyph-${object.type}`} style={{ '--object-color': object.color } as CSSProperties} />
              <span>{object.name}</span>
              <small>{object.type}</small>
            </button>
          ))}
        </div>
        <div className="guide-demo-selected">
          <span>{selected.type.toUpperCase()} / {selected.tags.length ? selected.tags.map((tag) => `#${tag}`).join(' ') : 'CELESTIAL OBJECT'}</span>
          <h3>{selected.name}</h3>
          <p>{selected.description}</p>
        </div>
        <p className="guide-demo-hint">Drag the scene to orbit, scroll to zoom, or select an object here.</p>
      </div>
      <Link className="guide-demo-link" to="/explore">Explore public universes <ArrowUpRight size={13} /></Link>
    </section>
  )
}
