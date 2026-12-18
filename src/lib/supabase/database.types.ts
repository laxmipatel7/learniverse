export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type Table<Row, Insert = Partial<Row>, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type ProfileRow = {
  id: string
  username: string
  display_name: string
  bio: string
  avatar_mark: string
  avatar_path: string | null
  avatar_color: string
  public_profile: boolean
  preferences: Json
  created_at: string
  updated_at: string
}

type UniverseRow = {
  id: string
  owner_id: string
  name: string
  description: string
  category: string
  theme_id: string
  background_color: string
  cover_image_path: string | null
  visibility: 'private' | 'unlisted' | 'public'
  allow_remix: boolean
  remix_from: Json | null
  created_at: string
  updated_at: string
}

type CelestialObjectRow = {
  id: string
  universe_id: string
  parent_id: string | null
  type: 'star' | 'planet' | 'moon' | 'ring' | 'nebula'
  name: string
  description: string
  notes: string
  color: string
  size: number
  position: Json
  has_atmosphere: boolean
  image_path: string | null
  tags: string[]
  links: string[]
  created_at: string
  updated_at: string
}

type LibraryItemRow = {
  id: string
  owner_id: string
  title: string
  kind: 'idea' | 'note' | 'memory' | 'project' | 'research' | 'story' | 'collection'
  category: string
  description: string
  content: string
  tags: string[]
  object_id: string | null
  attachment_path: string | null
  links: string[]
  favorite: boolean
  created_at: string
  updated_at: string
}

type CollectionRow = {
  id: string
  owner_id: string
  name: string
  description: string
  color: string
  created_at: string
  updated_at: string
}

type UniverseShareLinkRow = {
  universe_id: string
  owner_id: string
  share_token: string
  created_at: string
  updated_at: string
}

type UserUniverseRow = { user_id: string; universe_id: string; created_at: string }
type UserFollowRow = { follower_id: string; following_id: string; created_at: string }
type UniverseCollectionRow = { owner_id: string; universe_id: string; collection_id: string; created_at: string }
type MigrationRow = { user_id: string; source_key: string; fingerprint: string; migrated_at: string }
type UniverseVisitRow = { user_id: string; universe_id: string; visited_at: string }

export interface Database {
  public: {
    Tables: {
      profiles: Table<ProfileRow, Pick<ProfileRow, 'id' | 'username' | 'display_name' | 'bio' | 'avatar_mark' | 'avatar_color' | 'public_profile'> & Partial<Pick<ProfileRow, 'avatar_path' | 'preferences'>>>
      universes: Table<UniverseRow, Omit<UniverseRow, 'created_at' | 'updated_at'> & Partial<Pick<UniverseRow, 'created_at' | 'updated_at'>>>
      celestial_objects: Table<CelestialObjectRow, Omit<CelestialObjectRow, 'created_at' | 'updated_at'> & Partial<Pick<CelestialObjectRow, 'created_at' | 'updated_at'>>>
      library_items: Table<LibraryItemRow, Omit<LibraryItemRow, 'created_at' | 'updated_at'> & Partial<Pick<LibraryItemRow, 'created_at' | 'updated_at'>>>
      bookmarks: Table<UserUniverseRow, Pick<UserUniverseRow, 'user_id' | 'universe_id'>>
      likes: Table<UserUniverseRow, Pick<UserUniverseRow, 'user_id' | 'universe_id'>>
      follows: Table<UserFollowRow, Pick<UserFollowRow, 'follower_id' | 'following_id'>>
      collections: Table<CollectionRow, Omit<CollectionRow, 'created_at' | 'updated_at'> & Partial<Pick<CollectionRow, 'created_at' | 'updated_at'>>>
      universe_share_links: Table<UniverseShareLinkRow, never, never>
      universe_collections: Table<UniverseCollectionRow, Pick<UniverseCollectionRow, 'owner_id' | 'universe_id' | 'collection_id'>>
      migration_runs: Table<MigrationRow, Pick<MigrationRow, 'user_id' | 'source_key' | 'fingerprint'>>
      universe_visits: Table<UniverseVisitRow, Pick<UniverseVisitRow, 'user_id' | 'universe_id'> & Partial<Pick<UniverseVisitRow, 'visited_at'>>>
    }
    Views: Record<string, never>
    Functions: {
      migrate_local_store: {
        Args: { payload: Json; fingerprint: string }
        Returns: Json
      }
      get_shared_universe: {
        Args: { share_token_input: string }
        Returns: Json
      }
      get_or_create_universe_share_token: {
        Args: { universe_id_input: string }
        Returns: string
      }
      regenerate_universe_share_token: {
        Args: { universe_id_input: string }
        Returns: string
      }
      get_public_universe_like_counts: {
        Args: { universe_ids_input: string[] }
        Returns: { universe_id: string; like_count: number }[]
      }
      get_own_profile_preferences: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
