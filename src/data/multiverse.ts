export type Visibility = 'private' | 'unlisted' | 'public'
export type OnboardingStatus = 'new' | 'dismissed' | 'completed'
export type CelestialType = 'star' | 'planet' | 'moon' | 'ring' | 'nebula'
export type LibraryKind = 'idea' | 'note' | 'memory' | 'project' | 'research' | 'story' | 'collection'

export function getObjectTypeLabel(type: CelestialType) {
  const labels: Record<CelestialType, string> = {
    star: 'Centerpiece',
    planet: 'Main item',
    moon: 'Related item',
    ring: 'Accent ring',
    nebula: 'Background',
  }
  return labels[type]
}

export type CelestialObject = {
  id: string
  parentId: string | null
  type: CelestialType
  name: string
  description: string
  notes: string
  color: string
  size: number
  position: { x: number; y: number; z: number }
  hasAtmosphere: boolean
  imageData?: string
  imagePath?: string
  tags: string[]
  links: string[]
  createdAt?: string
  updatedAt?: string
}

export type UniverseDocument = {
  id: string
  ownerId: string
  ownerName: string
  ownerUsername?: string
  name: string
  description: string
  category: string
  themeId: string
  backgroundColor: string
  coverImage: string
  coverImagePath?: string
  visibility: Visibility
  allowRemix: boolean
  collectionIds: string[]
  objects: CelestialObject[]
  createdAt: string
  updatedAt: string
  likeCount?: number
  initiallyLiked?: boolean
  featured?: boolean
  remixFrom?: { id: string; name: string; creator: string } | null
}

export type LibraryEntry = {
  id: string
  title: string
  kind: LibraryKind
  category: string
  description: string
  content: string
  tags: string[]
  objectId: string
  imageData: string
  attachmentPath?: string
  links: string[]
  favorite: boolean
  createdAt: string
  updatedAt: string
}

export type CreatorProfile = {
  id: string
  username: string
  name: string
  email: string
  bio: string
  avatar: string
  avatarPath?: string
  avatarUrl?: string
  avatarImageData?: string
  avatarColor: string
  publicProfile: boolean
}

export type UniverseCollection = {
  id: string
  name: string
  description: string
  color: string
}

export type CosmicStore = {
  profile: CreatorProfile
  universes: UniverseDocument[]
  library: LibraryEntry[]
  bookmarks: string[]
  likes: string[]
  follows: string[]
  collections: UniverseCollection[]
  recentlyViewed: string[]
  preferences: {
    defaultVisibility: Visibility
    reducedMotion: boolean
    onboardingStatus: OnboardingStatus
  }
}

export const universeThemes = [
  { id: 'deepfield', name: 'Sky', color: '#aac6dc', atmosphere: '#d9e8f2', background: '#f1f6f8' },
  { id: 'violet-tide', name: 'Lilac', color: '#c4b1df', atmosphere: '#e8def3', background: '#f5f1f8' },
  { id: 'ember', name: 'Peach', color: '#e4b7a3', atmosphere: '#f5e3d8', background: '#faf4ef' },
  { id: 'verdant', name: 'Mint', color: '#a9c7b1', atmosphere: '#deede1', background: '#f1f7f1' },
  { id: 'rose-nebula', name: 'Rose', color: '#dfb1c2', atmosphere: '#f3e0e7', background: '#faf2f5' },
] as const

const now = '2026-12-18T00:00:00.000Z'

function object(
  id: string,
  parentId: string | null,
  type: CelestialType,
  name: string,
  color: string,
  size: number,
  position: CelestialObject['position'],
  description: string,
  options: Partial<Pick<CelestialObject, 'hasAtmosphere' | 'notes' | 'tags' | 'links'>> = {},
): CelestialObject {
  return {
    id,
    parentId,
    type,
    name,
    color,
    size,
    position,
    description,
    notes: options.notes ?? '',
    hasAtmosphere: options.hasAtmosphere ?? type === 'planet',
    tags: options.tags ?? [],
    links: options.links ?? [],
  }
}

function seedUniverse(
  id: string,
  ownerId: string,
  ownerName: string,
  name: string,
  description: string,
  category: string,
  themeId: string,
  coverImage: string,
  objects: CelestialObject[],
  featured = false,
): UniverseDocument {
  const theme = universeThemes.find((candidate) => candidate.id === themeId) ?? universeThemes[0]
  return {
    id,
    ownerId,
    ownerName,
    name,
    description,
    category,
    themeId,
    backgroundColor: theme.background,
    coverImage,
    visibility: 'public',
    allowRemix: true,
    collectionIds: [],
    objects,
    createdAt: now,
    updatedAt: now,
    likeCount: 9 + id.length * 3,
    featured,
    remixFrom: null,
  }
}

export const sampleCreators: CreatorProfile[] = [
  { id: 'creator-mira', username: 'mirachen', name: 'Mira Chen', email: '', bio: 'Collecting quiet worlds, bright ideas, and the details between them.', avatar: 'MC', avatarColor: '#b69aa3', publicProfile: true },
  { id: 'creator-noah', username: 'noahreyes', name: 'Noah Reyes', email: '', bio: 'Building places for stories to find each other.', avatar: 'NR', avatarColor: '#91a5b4', publicProfile: true },
  { id: 'creator-samira', username: 'samirap', name: 'Samira Patel', email: '', bio: 'A field guide to the wild, the wonderful, and the almost forgotten.', avatar: 'SP', avatarColor: '#a7b49b', publicProfile: true },
  { id: 'creator-leo', username: 'leokim', name: 'Leo Kim', email: '', bio: 'Small experiments in shape, color, and faraway places.', avatar: 'LK', avatarColor: '#c4a47f', publicProfile: true },
]

export const sampleUniverses: UniverseDocument[] = [
  seedUniverse('sample-quiet-atlas', 'creator-mira', 'Mira Chen', 'The Quiet Atlas', 'A thoughtful collection of places to pause, remember, and begin again.', 'Personal collections', 'deepfield', 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1400&q=85', [
    object('atlas-star', null, 'star', 'Northstar', '#e9c58f', 1.1, { x: 0, y: 0, z: 0 }, 'The steady point that brings every memory back into orbit.'),
    object('atlas-planet-1', 'atlas-star', 'planet', 'Places that stayed', '#7695ad', 0.65, { x: -3.4, y: 0.2, z: 0.4 }, 'A quiet world for places that made an impression.', { tags: ['places', 'memories'] }),
    object('atlas-moon-1', 'atlas-planet-1', 'moon', 'The old station', '#b8afa7', 0.22, { x: -1.05, y: 0.22, z: 0.15 }, 'A little stop along the way.'),
    object('atlas-planet-2', 'atlas-star', 'planet', 'Things worth keeping', '#ad8393', 0.83, { x: 1.2, y: 0.1, z: 4.2 }, 'A place for small objects with long stories.', { tags: ['objects', 'stories'] }),
    object('atlas-ring-1', 'atlas-planet-2', 'ring', 'Keepsake ring', '#d2bd9b', 1.1, { x: 0, y: 0, z: 0 }, 'The orbit of everyday keepsakes.'),
    object('atlas-planet-3', 'atlas-star', 'planet', 'Unfinished mornings', '#879887', 0.58, { x: 4.5, y: -0.3, z: -1.3 }, 'An open orbit for ideas that can wait.'),
  ], true),
  seedUniverse('sample-mosslight', 'creator-samira', 'Samira Patel', 'Mosslight Valley', 'A living miniature of fern forests, river systems, and the small things that hold them together.', 'Nature & space', 'verdant', 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=85', [
    object('moss-star', null, 'star', 'Canopy sun', '#f2d89e', 1.05, { x: 0, y: 0, z: 0 }, 'Warmth travels through the canopy from here.'),
    object('moss-planet-1', 'moss-star', 'planet', 'Fernlight', '#698f76', 0.88, { x: -3.4, y: 0.1, z: 1 }, 'A green world where shade has its own seasons.'),
    object('moss-moon-1', 'moss-planet-1', 'moon', 'Spore moon', '#c4b897', 0.2, { x: -1.1, y: 0.2, z: 0.3 }, 'A pale moon with a drifting mantle.'),
    object('moss-planet-2', 'moss-star', 'planet', 'Riverglass', '#6f9fa4', 0.67, { x: 1.2, y: -0.1, z: 4 }, 'A blue planet shaped by its winding rivers.'),
    object('moss-planet-3', 'moss-star', 'planet', 'Root & stone', '#9c8468', 0.57, { x: 4.6, y: 0.2, z: -1.2 }, 'The deep foundations of a changing landscape.'),
  ], true),
  seedUniverse('sample-neon-drift', 'creator-leo', 'Leo Kim', 'Neon Drift', 'A creative collection where bright colors, old arcades, and future plans come together.', 'Gaming worlds', 'violet-tide', 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1400&q=85', [
    object('neon-star', null, 'star', 'Afterhours', '#efa9cd', 1.02, { x: 0, y: 0, z: 0 }, 'A warm signal above a city that never quite sleeps.'),
    object('neon-planet-1', 'neon-star', 'planet', 'Arcade district', '#a16ab4', 0.78, { x: -3.6, y: 0.2, z: 0.4 }, 'Cabinets, high scores, and the last token in your pocket.'),
    object('neon-ring-1', 'neon-planet-1', 'ring', 'Signal halo', '#7eb3e2', 1.2, { x: 0, y: 0, z: 0 }, 'A ring of distant street lights.'),
    object('neon-planet-2', 'neon-star', 'planet', 'The rooftop garden', '#538c86', 0.64, { x: 1.2, y: 0, z: 4.1 }, 'A green pause above the neon noise.'),
    object('neon-planet-3', 'neon-star', 'planet', 'Tomorrow station', '#bf7d69', 0.74, { x: 4.3, y: -0.2, z: -1.3 }, 'A terminal for ideas that have not arrived yet.'),
  ], true),
  seedUniverse('sample-paper-kingdom', 'creator-noah', 'Noah Reyes', 'The Paper Kingdom', 'A story collection of folded coastlines and characters looking for their next chapter.', 'Stories & fiction', 'rose-nebula', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1400&q=85', [
    object('paper-star', null, 'star', 'First sentence', '#ecd8ad', 0.95, { x: 0, y: 0, z: 0 }, 'Every path begins with one small mark.'),
    object('paper-planet-1', 'paper-star', 'planet', 'The folded coast', '#91a3bd', 0.77, { x: -3.5, y: 0.15, z: 0.2 }, 'A coast folded from maps no one has finished.'),
    object('paper-moon-1', 'paper-planet-1', 'moon', 'The lighthouse keeper', '#ddd1b8', 0.22, { x: -1.05, y: 0.2, z: 0.2 }, 'Keeps a lamp lit for stories still at sea.'),
    object('paper-planet-2', 'paper-star', 'planet', 'Cloud library', '#ba879b', 0.72, { x: 1.4, y: -0.1, z: 4 }, 'A wandering library whose shelves change each morning.'),
    object('paper-planet-3', 'paper-star', 'planet', 'The last page', '#d29c72', 0.56, { x: 4.3, y: 0.15, z: -1.1 }, 'A small world that is also a door.'),
  ]),
]

export const defaultProfile: CreatorProfile = {
  id: 'local-explorer',
  username: 'starlight',
  name: 'Curious Explorer',
  email: '',
  bio: 'Making a little room for wonder.',
  avatar: 'CE',
  avatarColor: '#9e91b4',
  publicProfile: true,
}

export const defaultCollections: UniverseCollection[] = [
  { id: 'collection-favorites', name: 'Favorites', description: 'Workspaces you want to find again.', color: '#d8b98e' },
  { id: 'collection-workbench', name: 'In progress', description: 'Workspaces still taking shape.', color: '#8eb8c7' },
]

export const defaultPreferences = {
  defaultVisibility: 'private' as Visibility,
  reducedMotion: false,
  onboardingStatus: 'new' as OnboardingStatus,
}

export function createStarterObjects(): CelestialObject[] {
  return [
    object('new-star', null, 'star', 'Centerpiece', '#f2c98e', 1, { x: 0, y: 0, z: 0 }, 'The center of your workspace.'),
    object('new-planet-1', 'new-star', 'planet', 'First item', '#7192ad', 0.7, { x: -3.3, y: 0, z: 0 }, 'A place for something you want to remember.', { tags: ['begin'] }),
    object('new-planet-2', 'new-star', 'planet', 'Next idea', '#b4828f', 0.55, { x: 1.2, y: 0.1, z: 4 }, 'Another place for your ideas.'),
  ]
}
