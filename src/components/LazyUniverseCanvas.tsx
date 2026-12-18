import { lazy, Suspense, type ComponentProps } from 'react'

const UniverseCanvas = lazy(() => import('./UniverseCanvas'))

export default function LazyUniverseCanvas(props: ComponentProps<typeof UniverseCanvas>) {
  return (
    <Suspense fallback={
      <div className={`universe-canvas universe-canvas-loading ${props.className ?? ''}`} role="img" aria-label={`Loading 3D view of ${props.universe.name}`}>
        <span className="canvas-loading-orb" />
        <span className="canvas-loading-label">Preparing your workspace…</span>
      </div>
    }>
      <UniverseCanvas {...props} />
    </Suspense>
  )
}
