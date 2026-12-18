import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  animate,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'

function useIsCoarsePointer() {
  const [coarse, setCoarse] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const query = window.matchMedia('(pointer: coarse)')
    const sync = () => setCoarse(query.matches)
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])
  return coarse
}

export function ScrollProgressBar() {
  const reducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })
  if (reducedMotion) return null
  return <motion.div className="scroll-progress-bar" style={{ scaleX }} aria-hidden="true" />
}

export function TiltCard({
  children,
  className = '',
  maxTilt = 6,
  style,
}: {
  children: ReactNode
  className?: string
  maxTilt?: number
  style?: CSSProperties
}) {
  const reducedMotion = useReducedMotion()
  const coarsePointer = useIsCoarsePointer()
  const enabled = !reducedMotion && !coarsePointer
  const cardRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
  }, [])

  const reset = () => {
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--mx', '50%')
    el.style.setProperty('--my', '50%')
    el.dataset.tilting = 'false'
  }

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled) return
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const ry = ((px - 0.5) * 2 * maxTilt).toFixed(2)
    const rx = ((0.5 - py) * 2 * maxTilt).toFixed(2)
    const mx = `${(px * 100).toFixed(1)}%`
    const my = `${(py * 100).toFixed(1)}%`

    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${rx}deg`)
      el.style.setProperty('--ry', `${ry}deg`)
      el.style.setProperty('--mx', mx)
      el.style.setProperty('--my', my)
      el.dataset.tilting = 'true'
    })
  }

  return (
    <div
      ref={cardRef}
      className={`tilt-card${enabled ? ' tilt-enabled' : ''} ${className}`}
      style={style}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      {children}
      {enabled && <span className="tilt-sheen" aria-hidden="true" />}
    </div>
  )
}

export function MagneticWrap({
  children,
  className = '',
  strength = 0.22,
}: {
  children: ReactNode
  className?: string
  strength?: number
}) {
  const reducedMotion = useReducedMotion()
  const coarsePointer = useIsCoarsePointer()
  const enabled = !reducedMotion && !coarsePointer
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled) return
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    setOffset({
      x: Math.max(-8, Math.min(8, dx * strength)),
      y: Math.max(-6, Math.min(6, dy * strength)),
    })
  }

  const onLeave = () => setOffset({ x: 0, y: 0 })

  return (
    <motion.div
      className={`magnetic-wrap ${className}`}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 320, damping: 22, mass: 0.5 }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  )
}

export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  y = 18,
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
}) {
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function FloatingParallax({
  children,
  className = '',
  distance = 24,
  style,
}: {
  children?: ReactNode
  className?: string
  distance?: number
  style?: CSSProperties
}) {
  const reducedMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], [-distance, distance])

  if (reducedMotion) {
    return (
      <div ref={ref} className={className} style={style}>
        {children}
      </div>
    )
  }

  return (
    <motion.div ref={ref} className={className} style={{ ...style, y }}>
      {children}
    </motion.div>
  )
}

export function AnimatedCounter({ value }: { value: number }) {
  const reducedMotion = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(0)

  useEffect(() => {
    if (reducedMotion) {
      prevRef.current = value
      const timer = window.setTimeout(() => setDisplay(value), 0)
      return () => window.clearTimeout(timer)
    }
    const controls = animate(prevRef.current, value, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    })
    prevRef.current = value
    return () => controls.stop()
  }, [reducedMotion, value])

  return <>{display}</>
}

export function EditorialWords({
  text,
  accent,
  baseDelay = 0.06,
}: {
  text: string
  accent?: string
  baseDelay?: number
}) {
  const reducedMotion = useReducedMotion()
  const words = text.split(' ').filter(Boolean)

  if (reducedMotion) {
    return (
      <>
        {words.join(' ')}{' '}
        {accent && <em>{accent}</em>}
      </>
    )
  }

  return (
    <>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          className="editorial-word"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.44,
            delay: baseDelay + index * 0.055,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {word}
        </motion.span>
      ))}
      {accent && (
        <>
          {' '}
          <motion.em
            className="editorial-word"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.52,
              delay: baseDelay + words.length * 0.055 + 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {accent}
          </motion.em>
        </>
      )}
    </>
  )
}

type GlyphOffset = { x: number; y: number; r: number; o: number; s: number }

function hashSeed(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

function interpolateAccentHex(t: number) {
  const clamped = Math.max(0, Math.min(1, t))
  const stops = [
    [108, 70, 155], // #6c469b deep plum-violet
    [157, 94, 141], // #9d5e8d dusty mauve-rose
    [203, 137, 120], // #cb8978 warm blush-terracotta
  ]
  const segment = clamped < 0.5 ? 0 : 1
  const localT = segment === 0 ? clamped * 2 : (clamped - 0.5) * 2
  const [r1, g1, b1] = stops[segment]
  const [r2, g2, b2] = stops[segment + 1]
  const r = Math.round(r1 + (r2 - r1) * localT)
  const g = Math.round(g1 + (g2 - g1) * localT)
  const b = Math.round(b1 + (b2 - b1) * localT)
  return `rgb(${r}, ${g}, ${b})`
}

export function DisperseText({
  lead,
  accent,
  showHint = true,
  className = '',
}: {
  lead: string
  accent?: string
  showHint?: boolean
  className?: string
}) {
  const reducedMotion = useReducedMotion()
  const coarsePointer = useIsCoarsePointer()
  const containerRef = useRef<HTMLSpanElement>(null)
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([])
  const [dragging, setDragging] = useState(false)
  const [offsets, setOffsets] = useState<Record<number, GlyphOffset>>({})
  const frameRef = useRef<number | null>(null)
  const scatterTimerRef = useRef<number | null>(null)

  const leadWords = lead.split(' ').filter(Boolean)
  const accentWords = accent ? accent.split(' ').filter(Boolean) : []
  const totalAccentChars = Math.max(1, accentWords.join('').length)

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    if (scatterTimerRef.current !== null) window.clearTimeout(scatterTimerRef.current)
  }, [])

  const applyDisperse = (clientX: number, clientY: number, strength: number, activeDrag = dragging) => {
    if (reducedMotion) return
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const next: Record<number, GlyphOffset> = {}
      const radius = activeDrag ? 210 : 145

      glyphRefs.current.forEach((el, index) => {
        if (!el) return
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const dx = cx - clientX
        const dy = cy - clientY
        const dist = Math.hypot(dx, dy)
        if (dist < radius) {
          const power = Math.pow(1 - dist / radius, 1.35) * strength
          const angle = Math.atan2(dy || (hashSeed(index) - 0.5), dx || (hashSeed(index + 7) - 0.5))
          const jitter = (hashSeed(index + 19) - 0.5) * 0.9
          const push = power * (activeDrag ? 132 : 54)
          next[index] = {
            x: Math.cos(angle + jitter) * push,
            y: Math.sin(angle + jitter) * push - power * (activeDrag ? 24 : 8),
            r: (hashSeed(index + 3) - 0.5) * power * (activeDrag ? 70 : 26),
            o: Math.max(activeDrag ? 0.34 : 0.72, 1 - power * (activeDrag ? 0.62 : 0.24)),
            s: 1 + power * (activeDrag ? 0.14 : 0.05),
          }
        }
      })
      setOffsets(next)
    })
  }

  const settle = () => {
    setDragging(false)
    if (scatterTimerRef.current !== null) window.clearTimeout(scatterTimerRef.current)
    scatterTimerRef.current = window.setTimeout(() => {
      setOffsets({})
      scatterTimerRef.current = null
    }, 80)
  }

  const handlePointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (reducedMotion) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setDragging(true)
    applyDisperse(event.clientX, event.clientY, 1.2, true)
  }

  const handlePointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (reducedMotion) return
    if (dragging || (!coarsePointer && event.buttons === 0)) {
      applyDisperse(event.clientX, event.clientY, dragging ? 1.3 : 0.55, dragging)
    }
  }

  const label = [lead, accent].filter(Boolean).join(' ')
  let glyphCursor = 0
  let accentCharCursor = 0

  return (
    <span className={`disperse-root${dragging ? ' is-dragging' : ''} ${className}`}>
      <span
        ref={containerRef}
        className="disperse-stage"
        aria-label={label}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={settle}
        onPointerCancel={settle}
        onPointerLeave={settle}
      >
        {leadWords.length > 0 && (
          <span className="disperse-line disperse-lead" aria-hidden="true">
            {leadWords.map((word, wordIndex) => (
              <span className="disperse-word" key={`l-${wordIndex}-${word}`}>
                {[...word].map((char, charIndex) => {
                  const idx = glyphCursor++
                  const off = offsets[idx]
                  return (
                    <motion.span
                      key={`lg-${wordIndex}-${charIndex}`}
                      ref={(el) => { glyphRefs.current[idx] = el }}
                      className="disperse-glyph"
                      initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                      animate={off
                        ? { x: off.x, y: off.y, rotate: off.r, opacity: off.o, scale: off.s }
                        : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                      transition={dragging
                        ? { type: 'spring', stiffness: 260, damping: 20, mass: 0.4 }
                        : { type: 'spring', stiffness: 170, damping: 17, mass: 0.7 }}
                    >
                      {char}
                    </motion.span>
                  )
                })}
              </span>
            ))}
          </span>
        )}
        {accentWords.length > 0 && (
          <span className="disperse-line disperse-accent" aria-hidden="true">
            {accentWords.map((word, wordIndex) => (
              <span className="disperse-word" key={`a-${wordIndex}-${word}`}>
                {[...word].map((char, charIndex) => {
                  const idx = glyphCursor++
                  const colorStop = totalAccentChars > 1 ? accentCharCursor / (totalAccentChars - 1) : 0
                  accentCharCursor++
                  const off = offsets[idx]
                  return (
                    <motion.span
                      key={`ag-${wordIndex}-${charIndex}`}
                      ref={(el) => { glyphRefs.current[idx] = el }}
                      className="disperse-glyph disperse-glyph-serif"
                      style={{ color: interpolateAccentHex(colorStop) }}
                      initial={reducedMotion ? false : { opacity: 0, y: 22 }}
                      animate={off
                        ? { x: off.x, y: off.y, rotate: off.r, opacity: off.o, scale: off.s }
                        : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                      transition={dragging
                        ? { type: 'spring', stiffness: 240, damping: 19, mass: 0.42 }
                        : { type: 'spring', stiffness: 160, damping: 16, mass: 0.75 }}
                    >
                      {char}
                    </motion.span>
                  )
                })}
              </span>
            ))}
          </span>
        )}
      </span>
      {showHint && !reducedMotion && (
        <span className="disperse-hint" aria-hidden="true">
          Drag across the title to scatter
        </span>
      )}
    </span>
  )
}
