import { useState } from 'react'

export default function CosmicImage({
  src,
  alt,
  className = '',
}: {
  src: string
  alt: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={`cosmic-image ${className}${failed ? ' is-failed' : ''}`}>
      {failed || !src ? (
        <span className="cosmic-image-fallback" role="img" aria-label={`${alt} preview unavailable`}>
          <i /><b />
        </span>
      ) : (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
      )}
    </span>
  )
}
