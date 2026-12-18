import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  life: number
  maxLife: number
  rotation: number
  vRot: number
  color: string
  shape: 'petal' | 'dot' | 'spark'
}

const PALETTE = [
  'rgba(182, 150, 232, ', // soft lavender
  'rgba(232, 162, 190, ', // dusty blush rose
  'rgba(244, 192, 160, ', // warm peach
  'rgba(164, 212, 186, ', // pastel sage
  'rgba(164, 200, 234, ', // airy sky
]

function spawnParticle(x: number, y: number, burst = false): Particle {
  const angle = Math.random() * Math.PI * 2
  const speed = burst ? 1.2 + Math.random() * 2.8 : 0.25 + Math.random() * 0.7
  const shapes: Particle['shape'][] = ['petal', 'dot', 'spark']
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - (burst ? 0.8 : 0.55),
    size: burst ? 4.5 + Math.random() * 4.5 : 3 + Math.random() * 3.8,
    alpha: burst ? 0.78 : 0.52,
    life: 0,
    maxLife: burst ? 46 + Math.random() * 26 : 36 + Math.random() * 22,
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.08,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    shape: shapes[Math.floor(Math.random() * shapes.length)],
  }
}

export default function AmbientCursorTrail() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const particles: Particle[] = []
    let rafId: number | null = null
    let lastX = 0
    let lastY = 0
    let lastSpawn = 0

    const tick = () => {
      ctx.clearRect(0, 0, width, height)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life += 1
        if (p.life >= p.maxLife) {
          particles.splice(i, 1)
          continue
        }
        p.x += p.vx
        p.y += p.vy
        p.vx *= 0.96
        p.vy *= 0.96
        p.vy -= 0.015
        p.rotation += p.vRot

        const progress = p.life / p.maxLife
        const fade = Math.sin(progress * Math.PI) * p.alpha
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.fillStyle = `${p.color}${fade.toFixed(3)})`

        if (p.shape === 'dot') {
          ctx.beginPath()
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2)
          ctx.fill()
        } else if (p.shape === 'petal') {
          ctx.beginPath()
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2)
          ctx.fill()
        } else {
          const r = p.size * 0.9
          ctx.beginPath()
          ctx.moveTo(0, -r)
          ctx.quadraticCurveTo(0, 0, r, 0)
          ctx.quadraticCurveTo(0, 0, 0, r)
          ctx.quadraticCurveTo(0, 0, -r, 0)
          ctx.quadraticCurveTo(0, 0, 0, -r)
          ctx.fill()
        }
        ctx.restore()
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(tick)
      } else {
        rafId = null
      }
    }

    const ensureLoop = () => {
      if (rafId === null) rafId = requestAnimationFrame(tick)
    }

    const onPointerMove = (event: PointerEvent) => {
      const now = performance.now()
      const moved = Math.hypot(event.clientX - lastX, event.clientY - lastY)
      if (moved < 18 || now - lastSpawn < 36) return
      lastX = event.clientX
      lastY = event.clientY
      lastSpawn = now
      if (particles.length < 70) {
        particles.push(spawnParticle(event.clientX, event.clientY, false))
        ensureLoop()
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      const count = 8
      for (let i = 0; i < count; i++) {
        if (particles.length < 95) {
          particles.push(spawnParticle(event.clientX, event.clientY, true))
        }
      }
      ensureLoop()
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  if (reducedMotion) return null

  return <canvas ref={canvasRef} className="ambient-cursor-canvas" aria-hidden="true" />
}
