import { memo, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { universeThemes, type CelestialObject, type UniverseDocument } from '../data/multiverse'
import { sortObjectsTopologically } from '../lib/validation.mjs'

type UniverseCanvasProps = {
  universe: UniverseDocument
  selectedObjectId?: string
  onSelect?: (objectId: string) => void
  reducedMotion: boolean
  className?: string
}

function surfaceTexture(hex: string, seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser could not create a planetary surface texture.')

  const base = new THREE.Color(hex)
  const image = context.createImageData(canvas.width, canvas.height)
  let state = seed + 1
  const random = () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const waves = Math.sin(y * 0.09 + Math.sin(x * 0.034) * 2.4)
        + Math.sin(y * 0.031 + x * 0.018) * 0.65
        + Math.sin(x * 0.12 + y * 0.02) * 0.2
      const grain = (random() - 0.5) * 0.34
      const shade = Math.max(0.35, Math.min(1.38, 0.8 + waves * 0.11 + grain))
      const index = (y * canvas.width + x) * 4
      image.data[index] = Math.min(255, base.r * 255 * shade)
      image.data[index + 1] = Math.min(255, base.g * 255 * shade)
      image.data[index + 2] = Math.min(255, base.b * 255 * shade)
      image.data[index + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  context.globalAlpha = 0.12
  for (let index = 0; index < 38; index += 1) {
    const x = random() * canvas.width
    const y = random() * canvas.height
    const width = 8 + random() * 65
    context.fillStyle = index % 2 ? '#f5e8d0' : '#121923'
    context.beginPath()
    context.ellipse(x, y, width, 2 + random() * 11, random() * Math.PI, 0, Math.PI * 2)
    context.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function makeNebulaTexture(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser could not create a nebula texture.')
  const parsed = new THREE.Color('#9eb6cc')
  try {
    parsed.set(color)
  } catch {
    parsed.set('#9eb6cc')
  }
  const hex = `#${parsed.getHexString()}`
  const gradient = context.createRadialGradient(128, 128, 2, 128, 128, 126)
  gradient.addColorStop(0, `${hex}66`)
  gradient.addColorStop(0.34, `${hex}25`)
  gradient.addColorStop(1, `${hex}00`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(canvas)
}

function setMaterialEmissive(object: THREE.Object3D, active: boolean) {
  const mesh = object as THREE.Mesh
  const material = mesh.material as THREE.MeshStandardMaterial
  if (material?.emissive) material.emissiveIntensity = active ? 0.36 : 0
}

function createObjectGroup(item: CelestialObject, seed: number) {
  const group = new THREE.Group()
  group.name = item.name
  group.userData.objectId = item.id
  group.position.set(item.position.x, item.position.y, item.position.z)

  if (item.type === 'nebula') {
    const material = new THREE.SpriteMaterial({
      map: makeNebulaTexture(item.color),
      color: item.color,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    })
    const nebula = new THREE.Sprite(material)
    nebula.scale.set(item.size * 3.2, item.size * 2.4, 1)
    group.add(nebula)
    return { group, clickable: nebula }
  }

  if (item.type === 'ring') {
    const geometry = new THREE.RingGeometry(item.size * 0.72, item.size, 96)
    const material = new THREE.MeshStandardMaterial({
      color: item.color,
      roughness: 0.9,
      metalness: 0.18,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    })
    const ring = new THREE.Mesh(geometry, material)
    ring.rotation.x = -Math.PI / 2
    ring.userData.objectId = item.id
    group.add(ring)
    return { group, clickable: ring }
  }

  const geometry = new THREE.SphereGeometry(item.size, 48, 36)
  const texture = item.type === 'star' ? undefined : surfaceTexture(item.color, seed)
  const material = new THREE.MeshStandardMaterial({
    color: item.type === 'star' ? '#fff1cf' : '#ffffff',
    ...(texture ? { map: texture } : {}),
    roughness: item.type === 'star' ? 0.52 : 0.86,
    metalness: item.type === 'star' ? 0.05 : 0.01,
    emissive: item.type === 'star' ? item.color : '#000000',
    emissiveIntensity: item.type === 'star' ? 0.65 : 0,
  })
  const sphere = new THREE.Mesh(geometry, material)
  sphere.userData.objectId = item.id
  group.add(sphere)

  if (item.hasAtmosphere && item.type === 'planet') {
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(item.size * 1.075, 40, 30),
      new THREE.MeshBasicMaterial({
        color: item.color,
        transparent: true,
        opacity: 0.06,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    )
    group.add(atmosphere)
  }
  if (item.type === 'star') {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeNebulaTexture(item.color),
      color: item.color,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      opacity: 0.42,
    }))
    glow.scale.set(item.size * 7.2, item.size * 7.2, 1)
    group.add(glow)
    group.add(new THREE.PointLight(item.color, 5, 28, 2))
  }
  return { group, clickable: sphere }
}

function UniverseCanvas({
  universe,
  selectedObjectId,
  onSelect,
  reducedMotion,
  className = '',
}: UniverseCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const selectRef = useRef(onSelect)
  const selectedRef = useRef(selectedObjectId)
  const reducedMotionRef = useRef(reducedMotion)
  const sceneObjectsRef = useRef(universe.objects)
  const groupsRef = useRef(new Map<string, THREE.Group>())
  const controlsRef = useRef<OrbitControls | null>(null)
  const renderOnceRef = useRef<(() => void) | null>(null)
  const sceneSignature = JSON.stringify(universe.objects.map((object) => [
    object.id,
    object.parentId,
    object.type,
    object.color,
    object.size,
    object.hasAtmosphere,
  ]))
  const sceneBackground = universeThemes.find((theme) => theme.id === universe.themeId)?.background ?? '#f1f3f1'
  const [canvasFailure, setCanvasFailure] = useState<{
    universeId: string
    name: string
    backgroundColor: string
    sceneSignature: string
    message: string
  } | null>(null)
  const canvasError = canvasFailure
    && canvasFailure.universeId === universe.id
    && canvasFailure.name === universe.name
    && canvasFailure.backgroundColor === sceneBackground
    && canvasFailure.sceneSignature === sceneSignature
    ? canvasFailure.message
    : ''

  useEffect(() => {
    selectRef.current = onSelect
    selectedRef.current = selectedObjectId
    renderOnceRef.current?.()
  }, [onSelect, selectedObjectId])

  useEffect(() => {
    reducedMotionRef.current = reducedMotion
    if (controlsRef.current) {
      controlsRef.current.enableDamping = !reducedMotion
      controlsRef.current.update()
    }
    renderOnceRef.current?.()
  }, [reducedMotion])

  useEffect(() => {
    sceneObjectsRef.current = universe.objects
    for (const item of universe.objects) {
      const group = groupsRef.current.get(item.id)
      if (group) {
        group.name = item.name
        group.position.set(item.position.x, item.position.y, item.position.z)
      }
    }
    renderOnceRef.current?.()
  }, [universe.objects])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const sceneObjects = sceneObjectsRef.current

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch (error) {
      console.error('Learniverse could not initialize its 3D universe renderer.', error)
      const failure = {
        universeId: universe.id,
        name: universe.name,
        backgroundColor: sceneBackground,
        sceneSignature,
        message: '3D rendering is unavailable in this browser. You can still edit every object from the hierarchy.',
      }
      const failureTimer = window.setTimeout(() => setCanvasFailure(failure), 0)
      return () => window.clearTimeout(failureTimer)
    }

    const scene = new THREE.Scene()
    const background = new THREE.Color(sceneBackground)
    scene.background = background
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150)
    camera.position.set(0, 7.5, 12.5)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.16
    host.replaceChildren(renderer.domElement)
    renderer.domElement.setAttribute('aria-label', `Interactive 3D view of ${universe.name}`)
    renderer.domElement.setAttribute('role', 'img')

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = !reducedMotionRef.current
    controls.dampingFactor = 0.075
    controls.minDistance = 4.5
    controls.maxDistance = 35
    controls.maxPolarAngle = Math.PI * 0.88
    controlsRef.current = controls
    scene.add(new THREE.AmbientLight('#fffaf5', 1.2))
    scene.add(new THREE.HemisphereLight('#f5f3ed', '#a8a9a0', 0.75))

    const groups = new Map<string, THREE.Group>()
    const clickableObjects: THREE.Object3D[] = []
    const sortedObjects = sortObjectsTopologically(sceneObjects)
    sortedObjects.forEach((item, index) => {
      const { group, clickable } = createObjectGroup(item, index + item.id.length)
      const parent = item.parentId ? groups.get(item.parentId) : undefined
      if (parent) parent.add(group)
      else scene.add(group)
      groups.set(item.id, group)
      clickableObjects.push(clickable)
    })
    groupsRef.current = groups

    const renderFrame = () => {
      for (const item of sceneObjectsRef.current) {
        const group = groups.get(item.id)
        if (group) {
          const mesh = group.children.find((child) => child instanceof THREE.Mesh)
          if (mesh) setMaterialEmissive(mesh, item.id === selectedRef.current)
        }
      }
      if (!reducedMotionRef.current) controls.update()
      renderer.render(scene, camera)
    }
    renderOnceRef.current = renderFrame

    const onControlsChange = () => {
      if (reducedMotionRef.current) renderer.render(scene, camera)
    }
    controls.addEventListener('change', onControlsChange)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let pointerStart: { x: number; y: number } | null = null
    const pointerDown = (event: PointerEvent) => { pointerStart = { x: event.clientX, y: event.clientY } }
    const pointerUp = (event: PointerEvent) => {
      if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) {
        pointerStart = null
        return
      }
      const bounds = renderer.domElement.getBoundingClientRect()
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(clickableObjects, true)[0]?.object
      let candidate: THREE.Object3D | null = hit ?? null
      while (candidate && typeof candidate.userData.objectId !== 'string') candidate = candidate.parent
      if (candidate) selectRef.current?.(candidate.userData.objectId as string)
      pointerStart = null
    }
    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointerup', pointerUp)

    const resize = () => {
      const width = Math.max(1, host.clientWidth)
      const height = Math.max(1, host.clientHeight)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      renderFrame()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    renderer.setAnimationLoop(() => {
      if (!reducedMotionRef.current) renderFrame()
    })

    return () => {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.removeEventListener('change', onControlsChange)
      controls.dispose()
      controlsRef.current = null
      renderOnceRef.current = null
      groupsRef.current = new Map()
      renderer.domElement.removeEventListener('pointerdown', pointerDown)
      renderer.domElement.removeEventListener('pointerup', pointerUp)
      scene.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Sprite || child instanceof THREE.Line) {
          child.geometry?.dispose?.()
          const materials = Array.isArray(child.material) ? child.material : [child.material]
          materials.forEach((material) => {
            const map = (material as THREE.Material & { map?: THREE.Texture }).map
            map?.dispose()
            material.dispose()
          })
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [universe.id, universe.name, sceneBackground, sceneSignature])

  if (canvasError) {
    return (
      <div className={`universe-canvas universe-canvas-fallback ${className}`} role="img" aria-label={`${universe.name} 3D view unavailable`}>
        <div className="canvas-fallback-stars" /><div className="canvas-fallback-planet" />
        <p>{canvasError}</p>
      </div>
    )
  }
  return <div className={`universe-canvas ${className}`} ref={hostRef} />
}

function samePlanetaryScene(previous: UniverseDocument, next: UniverseDocument) {
  return previous.objects.length === next.objects.length
    && previous.objects.every((object, index) => {
      const candidate = next.objects[index]
      return object.id === candidate.id
        && object.parentId === candidate.parentId
        && object.type === candidate.type
        && object.color === candidate.color
        && object.size === candidate.size
        && object.hasAtmosphere === candidate.hasAtmosphere
        && object.position.x === candidate.position.x
        && object.position.y === candidate.position.y
        && object.position.z === candidate.position.z
    })
}

export default memo(UniverseCanvas, (previous, next) =>
  previous.universe.id === next.universe.id
  && previous.universe.name === next.universe.name
  && previous.universe.themeId === next.universe.themeId
  && samePlanetaryScene(previous.universe, next.universe)
  && previous.selectedObjectId === next.selectedObjectId
  && previous.onSelect === next.onSelect
  && previous.reducedMotion === next.reducedMotion
  && previous.className === next.className,
)
