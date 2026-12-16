import clsx from 'clsx'
import { Ellipsis, Pause, Play } from 'lucide-react'
import { MouseEvent } from 'react'
import { usePlayerStore } from '../store/player'
import { useIsCurrentTrack } from '../store/selectors'
import { useUiStore } from '../store/ui'
import type { Track } from '../types'
import { Artwork } from './Artwork'
import { NowBars } from './NowBars'

interface TrackCardProps {
  track: Track
  onPlay: () => void
}

export function TrackCard({ track, onPlay }: TrackCardProps) {
  const isCurrent = useIsCurrentTrack(track.id)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const togglePlay = usePlayerStore((state) => state.toggle)
  const openContextMenu = useUiStore((state) => state.openContextMenu)

  const handlePlay = () => {
    if (isCurrent) togglePlay()
    else onPlay()
  }

  const openMenu = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    openContextMenu(rect.right - 4, rect.bottom + 6, track)
  }

  return (
    <article className={clsx('track-card', isCurrent && 'is-current')}>
      <div className="tc-cover-wrap">
        <button type="button" className="tc-cover-btn" onClick={handlePlay} aria-label={`${isCurrent && isPlaying ? 'Пауза' : 'Слушать'}: ${track.title}`}>
          <Artwork src={track.artwork} alts={track.artworkAlts} alt={track.title} seed={track.title} rounded="lg" className="tc-cover" />
          <span className="tc-play">{isCurrent && isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</span>
          {isCurrent && (
            <span className="tc-now">
              <NowBars active={isPlaying} />
              Играет
            </span>
          )}
        </button>
        <button type="button" className="tc-menu" onClick={openMenu} aria-label={`Действия с треком «${track.title}»`} title="Ещё">
          <Ellipsis size={18} />
        </button>
      </div>
      <button type="button" className="tc-info" onClick={handlePlay}>
        <span className="tc-title" title={track.title}>
          {track.title}
        </span>
        <span className="tc-artist" title={track.artist}>
          {track.artist}
        </span>
      </button>
    </article>
  )
}
