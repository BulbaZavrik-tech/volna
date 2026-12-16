import { LoaderCircle, Pause, Play, SkipForward } from 'lucide-react'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack } from '../store/selectors'
import { Artwork } from './Artwork'

/** Компактный плеер для мобильной раскладки. */
export function MiniPlayer() {
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const isLoading = usePlayerStore((state) => state.isLoading)
  const currentTime = usePlayerStore((state) => state.currentTime)
  const duration = usePlayerStore((state) => state.duration)
  const toggle = usePlayerStore((state) => state.toggle)
  const next = usePlayerStore((state) => state.next)
  const setExpanded = usePlayerStore((state) => state.setExpanded)

  if (!current) return null
  const total = Math.max(duration || 0, current.duration || 0)
  const pct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0

  return (
    <div
      className="mini-player"
      role="button"
      tabIndex={0}
      onClick={() => setExpanded(true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setExpanded(true)
        }
      }}
      aria-label={`Сейчас играет: ${current.title} — ${current.artist}. Открыть плеер`}
    >
      <div className="mp-progress" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <Artwork src={current.artwork} alts={current.artworkAlts} alt={current.title} seed={current.title} rounded="sm" className="mp-art" />
      <div className="mp-meta">
        <span className="mp-title" title={current.title}>
          {current.title}
        </span>
        <span className="mp-artist" title={current.artist}>
          {current.artist}
        </span>
      </div>
      <button
        type="button"
        className="mp-btn mp-btn--play"
        onClick={(event) => {
          event.stopPropagation()
          toggle()
        }}
        aria-label={isPlaying ? 'Пауза' : 'Играть'}
      >
        {isLoading ? <LoaderCircle size={21} className="spin" /> : isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
      </button>
      <button
        type="button"
        className="mp-btn"
        onClick={(event) => {
          event.stopPropagation()
          next(false)
        }}
        aria-label="Следующий трек"
      >
        <SkipForward size={21} fill="currentColor" />
      </button>
    </div>
  )
}
