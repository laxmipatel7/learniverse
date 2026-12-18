import { useRef, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase/client'
import { extractStoragePathFromSignedUrl, isTemporarySignedUrl } from '../lib/media.mjs'
import { refreshSignedMediaUrl } from '../lib/supabase/workspace'

export default function CosmicImage({
  src,
  alt,
  className = '',
  storagePath,
}: {
  src: string
  alt: string
  className?: string
  storagePath?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [refreshed, setRefreshed] = useState<{ forSrc: string; url: string } | null>(null)
  const attemptedRefresh = useRef<Set<string>>(new Set())

  const activeSrc = refreshed && refreshed.forSrc === src ? refreshed.url : src
  const failed = Boolean(activeSrc && failedSrc === activeSrc)

  const handleError = () => {
    const pathToRefresh = storagePath || (isTemporarySignedUrl(activeSrc) ? extractStoragePathFromSignedUrl(activeSrc) : null)
    if (isSupabaseConfigured && pathToRefresh && !attemptedRefresh.current.has(src)) {
      attemptedRefresh.current.add(src)
      void refreshSignedMediaUrl(pathToRefresh)
        .then((nextUrl) => {
          if (nextUrl && nextUrl !== activeSrc) {
            setRefreshed({ forSrc: src, url: nextUrl })
            setFailedSrc(null)
            return
          }
          setFailedSrc(activeSrc)
        })
        .catch(() => {
          setFailedSrc(activeSrc)
        })
      return
    }
    setFailedSrc(activeSrc)
  }

  return (
    <span className={`cosmic-image ${className}${failed ? ' is-failed' : ''}`}>
      {failed || !activeSrc ? (
        <span className="cosmic-image-fallback" role="img" aria-label={`${alt} preview unavailable`}>
          <ImageIcon size={21} aria-hidden="true" />
        </span>
      ) : (
        <img src={activeSrc} alt={alt} loading="lazy" onError={handleError} />
      )}
    </span>
  )
}
