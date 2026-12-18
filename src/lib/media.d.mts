export function parseImageDataUrl(dataUrl: string): {
  contentType: string
  extension: string
  base64: string
} | null

export function dataUrlToBytes(dataUrl: string): {
  bytes: Uint8Array
  contentType: string
  extension: string
}

export function buildMediaStoragePath(
  userId: string,
  recordId: string,
  category: 'cover' | 'attachment' | 'object' | 'avatar',
  extension: string,
): string

export function isDurableOwnedMediaPath(path: string, ownerId?: string): boolean
export function isTemporarySignedUrl(value: string): boolean
export function isDataImageUrl(value: string): boolean
export function extractStoragePathFromSignedUrl(url: string, bucket?: string): string | null
export function resolveUploadedMediaState(
  previousPath: string | undefined,
  uploadedPath: string | undefined,
  signedUrl: string | undefined,
  dataUrl: string | undefined,
): { path: string | undefined; url: string }
