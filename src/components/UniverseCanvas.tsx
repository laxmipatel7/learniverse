import { memo, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CelestialObject, UniverseDocument } from '../data/multiverse'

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
  const gradient = context.createRadialGradient(128, 128, 2, 128, 128, 126)
  gradient.addColorStop(0, `${color}66`)
  gradient.addColorStop(0.34, `${color}25`)
  gradient.addColorStop(1, `${color}00`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(canvas)
}

function setMaterialEmissive(object: THREE.Object3D, active: boolean) {
  const mesh = object as THREE.Mesh
  const material = mesh.material as THREE.MeshStandardMaterial
  if (material?.emissive) material.emissiveIntensity = active ? 0.36 : 0
}

function createObjectGroup(item: CelestialObject, seed: number, scene: THREE.Scene) {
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
    roughness: item.type === 'star' ? 0.28 : 0.86,
    metalness: item.type === 'star' ? 0.05 : 0.01,
    emissive: item.type === 'star' ? item.color : '#000000',
    emissiveIntensity: item.type === 'star' ? 2.6 : 0,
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
        opacity: 0.1,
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
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.82,
    }))
    glow.scale.set(item.size * 8, item.size * 8, 1)
    group.add(glow)
    scene.add(new THREE.PointLight(item.color, 38, 42, 2))
  }
  return { group, clickable: sphere }
}

function addOrbit(parent: THREE.Object3D, radius: number) {
  if (radius < 0.7) return
  const points = Array.from({ length: 121 }, (_, index) => {
    const angle = (index / 120) * Math.PI * 2
    return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
  })
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  const line = new THREE.LineLoop(
    geometry,
    new THREE.LineBasicMaterial({ color: '#b5c5d5', transparent: true, opacity: 0.12 }),
  )
  parent.add(line)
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
  const sceneObjectsRef = useRef(universe.objects)
  const sceneSignature = JSON.stringify(universe.objects.map((object) => [
    object.id,
    object.parentId,
    object.type,
    object.color,
    object.size,
    object.hasAtmosphere,
    object.position.x,
    object.position.y,
    object.position.z,
  ]))
  const [canvasFailure, setCanvasFailure] = useState<{
    universeId: string
    name: string
    backgroundColor: string
    sceneSignature: string
    reducedMotion: boolean
    message: string
  } | null>(null)
  const canvasError = canvasFailure
    && canvasFailure.universeId === universe.id
    && canvasFailure.name === universe.name
    && canvasFailure.backgroundColor === universe.backgroundColor
    && canvasFailure.sceneSignature === sceneSignature
    && canvasFailure.reducedMotion === reducedMotion
    ? canvasFailure.message
    : ''

  useEffect(() => {
    selectRef.current = onSelect
    selectedRef.current = selectedObjectId
  }, [onSelect, selectedObjectId])

  useEffect(() => {
    sceneObjectsRef.current = universe.objects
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
        backgroundColor: universe.backgroundColor,
        sceneSignature,
        reducedMotion,
        message: '3D rendering is unavailable in this browser. You can still edit every object from the hierarchy.',
      }
      const failureTimer = window.setTimeout(() => setCanvasFailure(failure), 0)
      return () => window.clearTimeout(failureTimer)
    }

    const scene = new THREE.Scene()
    const background = new THREE.Color(universe.backgroundColor || '#06080d')
    scene.background = background
    scene.fog = new THREE.FogExp2(background, 0.012)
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
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.minDistance = 4.5
    controls.maxDistance = 35
    controls.maxPolarAngle = Math.PI * 0.88
    scene.add(new THREE.AmbientLight('#a9b7ce', 1.7))
    scene.add(new THREE.HemisphereLight('#a2bad6', '#1d1b25', 1.05))

    const starCount = 1300
    const positions = new Float32Array(starCount * 3)
    for (let index = 0; index < starCount; index += 1) {
      const radius = 18 + Math.random() * 68
      const theta = Math.random() * Math.PI * 2
      const vertical = (Math.random() - 0.5) * 56
      positions[index * 3] = Math.cos(theta) * radius
      positions[index * 3 + 1] = vertical
      positions[index * 3 + 2] = Math.sin(theta) * radius
    }
    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const starField = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: '#dce4f2', size: 0.055, transparent: true, opacity: 0.76, sizeAttenuation: true }),
    )
    scene.add(starField)

    const groups = new Map<string, THREE.Group>()
    const clickableObjects: THREE.Object3D[] = []
    const motionObjects: { group: THREE.Group; item: CelestialObject; angle: number; radius: number; speed: number }[] = []
    const sortedObjects = [...sceneObjects].sort((a, b) => {
      if (a.type === 'star') return -1
      if (b.type === 'star') return 1
      return a.parentId === b.id ? 1 : b.parentId === a.id ? -1 : 0
    })
    const starGroup = new THREE.Group()
    starGroup.name = 'Distant nebulae'
    scene.add(starGroup)
    for (let index = 0; index < 5; index += 1) {
      const color = ['#7d75aa', '#537b9b', '#a16e90', '#668a8a', '#b08b73'][index]
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeNebulaTexture(color),
        color,
        transparent: true,
        depthWrite: false,
        opacity: 0.23,
      }))
      const angle = index * 1.17
      sprite.position.set(Math.cos(angle) * (8 + index * 2), (index % 2 ? 1 : -1) * (2 + index), Math.sin(angle) * (8 + index * 2))
      sprite.scale.set(15 + index * 2, 8 + index, 1)
      starGroup.add(sprite)
    }

    sortedObjects.forEach((item, index) => {
      const { group, clickable } = createObjectGroup(item, index + item.id.length, scene)
      const parent = item.parentId ? groups.get(item.parentId) : undefined
      if (parent) parent.add(group)
      else scene.add(group)
      groups.set(item.id, group)
      clickableObjects.push(clickable)

      if (item.type === 'planet' || item.type === 'moon') {
        const orbitParent = item.parentId ? groups.get(item.parentId) : undefined
        if (orbitParent) {
          const radius = Math.hypot(item.position.x, item.position.z)
          addOrbit(orbitParent, radius)
          motionObjects.push({
            group,
            item,
            angle: Math.atan2(item.position.z, item.position.x),
            radius,
            speed: item.type === 'planet' ? 0.018 + index * 0.002 : 0.11,
          })
        }
      }
    })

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
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    const timer = new THREE.Timer()
    timer.connect(document)
    renderer.setAnimationLoop((timestamp) => {
      timer.update(timestamp)
      const elapsed = timer.getElapsed()
      if (!reducedMotion) {
        for (const motionItem of motionObjects) {
          const angle = motionItem.angle + elapsed * motionItem.speed
          motionItem.group.position.x = Math.cos(angle) * motionItem.radius
          motionItem.group.position.z = Math.sin(angle) * motionItem.radius
          motionItem.group.rotation.y += 0.0007
        }
        starField.rotation.y = elapsed * 0.0015
      }
      for (const item of sceneObjects) {
        const group = groups.get(item.id)
        if (group) {
          const mesh = group.children.find((child) => child instanceof THREE.Mesh)
          if (mesh) setMaterialEmissive(mesh, item.id === selectedRef.current)
        }
      }
      controls.update()
      renderer.render(scene, camera)
    })

    return () => {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      timer.dispose()
      controls.dispose()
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
  }, [universe.id, universe.name, universe.backgroundColor, sceneSignature, reducedMotion])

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
  && previous.universe.backgroundColor === next.universe.backgroundColor
  && samePlanetaryScene(previous.universe, next.universe)
  && previous.selectedObjectId === next.selectedObjectId
  && previous.onSelect === next.onSelect
  && previous.reducedMotion === next.reducedMotion
  && previous.className === next.className,
)
