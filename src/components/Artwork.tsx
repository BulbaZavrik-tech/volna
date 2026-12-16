import clsx from 'clsx'
import { AudioLines } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { gradientFor } from '../lib/format'

interface ArtworkProps {
  src?: string
  alt: string
  seed?: string
  className?: string
  rounded?: 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'
  /** Запасные URL изображения (например, зеркала обложек Audius). */
  alts?: string[]
  eager?: boolean
  icon?: boolean
}

export function Artwork({ src, alt, seed, className, rounded = 'md', alts, eager = false, icon = true }: ArtworkProps) {
  const candidates = useMemo(() => {
    if (!src) return []
    return Array.from(new Set([src, ...(alts ?? [])].filter(Boolean)))
  }, [src, alts])
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setAttempt(0)
    setFailed(false)
  }, [src])
  const current = failed ? undefined : candidates[Math.min(attempt, candidates.length - 1)]

  return (
    <div
      className={clsx('artwork', `artwork--${rounded}`, className)}
      style={candidates.length > 0 ? { background: gradientFor(seed || alt) } : undefined}
    >
      {current ? (
        <img
          key={current}
          src={current}
          alt={alt}
          draggable={false}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            if (attempt + 1 < candidates.length) setAttempt(attempt + 1)
            else setFailed(true)
          }}
        />
      ) : (
        <div className="artwork-fallback" style={{ background: gradientFor(seed || alt) }} aria-label={alt} role="img">
          {icon && <AudioLines aria-hidden="true" />}
        </div>
      )}
    </div>
  )
}
