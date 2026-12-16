import clsx from 'clsx'
import { ListMusic } from 'lucide-react'
import { gradientFor } from '../lib/format'
import type { Track } from '../types'
import { Artwork } from './Artwork'

interface PlaylistCoverProps {
  artwork?: string
  tracks?: Track[]
  seed?: string
  className?: string
}

/** Обложка плейлиста: готовое изображение, мозаика из обложек треков или градиент. */
export function PlaylistCover({ artwork, tracks = [], seed = 'playlist', className }: PlaylistCoverProps) {
  if (artwork) {
    return <Artwork src={artwork} alt={seed} seed={seed} rounded="lg" className={clsx('pl-cover', className)} />
  }
  const withArt = tracks.filter((track) => track.artwork).slice(0, 4)
  if (withArt.length >= 4) {
    return (
      <div className={clsx('mosaic pl-cover', className)} aria-label={seed} role="img">
        {withArt.map((track, index) => (
          <Artwork key={`${track.id}-${index}`} src={track.artwork} alts={track.artworkAlts} alt="" seed={track.title} rounded="none" />
        ))}
      </div>
    )
  }
  if (withArt.length > 0) {
    return (
      <div className={clsx('mosaic mosaic--partial', 'pl-cover', className)} aria-label={seed} role="img">
        {[0, 1, 2, 3].map((index) => {
          const track = withArt[index]
          return track ? (
            <Artwork key={index} src={track.artwork} alts={track.artworkAlts} alt="" seed={track.title} rounded="none" />
          ) : (
            <span key={index} className="mosaic-tile" style={{ background: gradientFor(seed + index) }} />
          )
        })}
      </div>
    )
  }
  return (
    <div className={clsx('pl-cover-empty', className)} style={{ background: gradientFor(seed) }} role="img" aria-label={seed}>
      <span className="pl-cover-empty-icon">
        <ListMusic aria-hidden="true" />
      </span>
    </div>
  )
}
