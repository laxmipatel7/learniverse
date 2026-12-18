import type { CelestialObject, UniverseDocument } from '../data/multiverse'

export const ALLOWED_IMAGE_MIME_TYPES: readonly string[]
export const ALLOWED_IMAGE_ACCEPT: string
export const MAX_IMAGE_BYTES: number

export function validateImageFile(file: Pick<File, 'type' | 'size'> | undefined): string | null
export function safeExternalUrl(link: string): string | null
export function displayLikeCount(
  universe: Pick<UniverseDocument, 'likeCount' | 'initiallyLiked'>,
  currentlyLiked: boolean,
): number
export function sortObjectsTopologically(objects: CelestialObject[]): CelestialObject[]
export function isValidHexColor(value: unknown): value is string
export function normalizeUsername(value: string): string
