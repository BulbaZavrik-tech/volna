import clsx from 'clsx'
import { Ellipsis, Heart, Pause, Play, Trash } from 'lucide-react'
import { MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatTime } from '../lib/format'
import { artistKeyFromTrack, useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useIsCurrentTrack, useIsLiked } from '../store/selectors'
import { useUiStore } from '../store/ui'
import type { Track } from '../types'
import { Artwork } from './Artwork'
import { NowBars } from './NowBars'

interface TrackRowProps {
  track: Track
  index: number
  onPlay: () => void
  playlistId?: string
  showAlbum?: boolean
  onRemove?: () => void
}

export function TrackRow({ track, index, onPlay, playlistId, showAlbum = true, onRemove }: TrackRowProps) {
  const isCurrent = useIsCurrentTrack(track.id)
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const liked = useIsLiked(track.id)
  const toggleLike = useLibraryStore((state) => state.toggleLike)
  const togglePlay = usePlayerStore((state) => state.toggle)
  const openContextMenu = useUiStore((state) => state.openContextMenu)
  const navigate = useNavigate()

  const handlePlay = () => {
    if (isCurrent) togglePlay()
    else onPlay()
  }

  const handleRowClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('button, a')) return
    handlePlay()
  }

  const openMenu = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    openContextMenu(rect.right - 4, rect.bottom + 6, track, { playlistId })
  }

  const goArtist = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    navigate(`/artist/${encodeURIComponent(artistKeyFromTrack(track))}`)
  }

  return (
    <div className={clsx('track-row', isCurrent && 'is-current')} onClick={handleRowClick}>
      <button
        type="button"
        className="tr-index"
        onClick={(event) => {
          event.stopPropagation()
          handlePlay()
        }}
        aria-label={isCurrent && isPlaying ? `Пауза: ${track.title}` : `Слушать: ${track.title}`}
      >
        <span className="tr-num">{isCurrent ? <NowBars active={isPlaying} /> : index + 1}</span>
        <span className="tr-hover-play">{isCurrent && isPlaying ? <Pause size={15} /> : <Play size={15} />}</span>
      </button>

      <button
        type="button"
        className="tr-art-btn"
        onClick={(event) => {
          event.stopPropagation()
          handlePlay()
        }}
        aria-label={`Слушать: ${track.title}`}
        tabIndex={-1}
      >
        <Artwork src={track.artwork} alts={track.artworkAlts} alt={track.title} seed={track.title} rounded="sm" className="tr-art" />
      </button>

      <div className="tr-main">
        <div className="tr-title" title={track.title}>
          {track.title}
        </div>
        <button type="button" className="tr-artist" onClick={goArtist} title={track.artist}>
          {track.artist}
        </button>
      </div>

      {showAlbum && <div className="tr-album">{track.album || track.genre || ''}</div>}

      <div className="tr-actions">
        <button
          type="button"
          className={clsx('row-icon tr-like', liked && 'is-liked')}
          onClick={(event) => {
            event.stopPropagation()
            toggleLike(track)
          }}
          aria-label={liked ? 'Убрать из «Понравилось»' : 'Добавить в «Понравилось»'}
          aria-pressed={liked}
          title={liked ? 'Убрать из «Понравилось»' : 'В «Понравилось»'}
        >
          <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="row-icon tr-more"
          onClick={openMenu}
          aria-label={`Действия с треком «${track.title}»`}
          title="Ещё"
        >
          <Ellipsis size={18} />
        </button>
        {onRemove && (
          <button
            type="button"
            className="row-icon tr-remove"
            onClick={(event) => {
              event.stopPropagation()
              onRemove()
            }}
            aria-label="Удалить импорт"
            title="Удалить импорт"
          >
            <Trash size={16} />
          </button>
        )}
      </div>

      <span className="tr-duration">{track.duration > 0 ? formatTime(track.duration) : '—'}</span>
    </div>
  )
}
