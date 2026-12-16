import clsx from 'clsx'
import {
  ChevronDown,
  Ellipsis,
  Heart,
  ListMusic,
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { MouseEvent, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { formatDateShort, formatTime, gradientFor } from '../lib/format'
import { artistKeyFromTrack, useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack, useIsLiked } from '../store/selectors'
import { useUiStore } from '../store/ui'
import { Artwork } from './Artwork'
import { Range } from './Range'

export function NowPlaying() {
  const expanded = usePlayerStore((state) => state.expanded)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const isLoading = usePlayerStore((state) => state.isLoading)
  const currentTime = usePlayerStore((state) => state.currentTime)
  const duration = usePlayerStore((state) => state.duration)
  const shuffle = usePlayerStore((state) => state.shuffle)
  const repeat = usePlayerStore((state) => state.repeat)
  const contextLabel = usePlayerStore((state) => state.contextLabel)
  const toggle = usePlayerStore((state) => state.toggle)
  const next = usePlayerStore((state) => state.next)
  const prev = usePlayerStore((state) => state.prev)
  const seek = usePlayerStore((state) => state.seek)
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle)
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat)
  const setExpanded = usePlayerStore((state) => state.setExpanded)
  const setQueueOpen = usePlayerStore((state) => state.setQueueOpen)
  const queueOpen = usePlayerStore((state) => state.queueOpen)
  const liked = useIsLiked(current?.id ?? '')
  const toggleLike = useLibraryStore((state) => state.toggleLike)
  const openContextMenu = useUiStore((state) => state.openContextMenu)
  const navigate = useNavigate()

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !usePlayerStore.getState().queueOpen) {
        setExpanded(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, setExpanded])

  useEffect(() => {
    if (!current && expanded) setExpanded(false)
  }, [current, expanded, setExpanded])

  useEffect(() => {
    if (!expanded) return
    document.documentElement.classList.add('now-playing-open')
    return () => document.documentElement.classList.remove('now-playing-open')
  }, [expanded])

  if (!expanded || !current) return null

  const total = Math.max(duration || 0, current.duration || 0)
  const backdrop = current.artwork ? `url(${JSON.stringify(current.artwork)})` : gradientFor(current.title)
  const goArtist = () => {
    setExpanded(false)
    navigate(`/artist/${encodeURIComponent(artistKeyFromTrack(current))}`)
  }
  const openMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    openContextMenu(rect.right - 4, rect.bottom + 6, current)
  }
  const yearLabel = current.year ? String(current.year) : formatDateShort(current.releaseDate)

  return createPortal(
    <div className="now-playing" role="dialog" aria-modal="true" aria-label={`Сейчас играет: ${current.title}`}>
      <div className="np-bg" style={{ backgroundImage: backdrop, backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div className="np-scrim" />

      <div className="np-top">
        <button type="button" className="np-collapse" onClick={() => setExpanded(false)} aria-label="Свернуть плеер" title="Свернуть">
          <ChevronDown size={24} />
        </button>
        <div className="np-top-label">
          <span className="np-top-line" />
          Сейчас играет
        </div>
        <div className="np-top-actions">
          <button
            type="button"
            className={clsx('np-top-btn', queueOpen && 'is-active')}
            onClick={() => setQueueOpen(!queueOpen)}
            aria-label="Очередь воспроизведения"
            title="Очередь"
          >
            <ListMusic size={20} />
          </button>
          <button type="button" className="np-top-btn" onClick={openMenu} aria-label="Действия с текущим треком" title="Ещё">
            <Ellipsis size={20} />
          </button>
        </div>
      </div>

      <div className="np-body">
        <div className="np-art-col">
          <div className="np-art-glow" style={{ backgroundImage: backdrop }} aria-hidden="true" />
          <div className="np-art">
            <Artwork src={current.artwork} alts={current.artworkAlts} alt={current.title} seed={current.title} rounded="xl" eager />
          </div>
        </div>

        <div className="np-info">
          <div className="np-eyebrow">
            <span className="np-eyebrow-dot" />
            {contextLabel ? `Из «${contextLabel}»` : current.source === 'audius' ? 'Audius · онлайн' : 'Локальная библиотека'}
          </div>
          <h1 className="np-title">{current.title}</h1>
          <button type="button" className="np-artist" onClick={goArtist}>
            {current.artist}
          </button>
          <div className="np-tags">
            {current.genre && <span className="np-tag">{current.genre}</span>}
            {yearLabel && <span className="np-tag">{yearLabel}</span>}
            {current.source === 'audius' && <span className="np-tag np-tag--source">полный трек</span>}
            {current.source === 'local' && <span className="np-tag np-tag--source">без сжатия</span>}
          </div>

          <div className="np-progress">
            <Range value={currentTime} max={total || 1} onCommit={seek} ariaLabel="Позиция трека" className="np-range" />
            <div className="np-times">
              <span>{formatTime(currentTime)}</span>
              <span>−{formatTime(Math.max(0, total - currentTime))}</span>
            </div>
          </div>

          <div className="np-controls">
            <button
              type="button"
              className={clsx('np-ctl', 'np-ctl--side', shuffle && 'is-active')}
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Выключить перемешивание' : 'Перемешать'}
              aria-pressed={shuffle}
              title="Перемешать"
            >
              <Shuffle size={21} />
            </button>
            <button type="button" className="np-ctl np-ctl--skip" onClick={prev} aria-label="Предыдущий трек" title="Предыдущий">
              <SkipBack size={30} fill="currentColor" />
            </button>
            <button
              type="button"
              className="np-play"
              onClick={toggle}
              aria-label={isPlaying ? 'Пауза' : 'Играть'}
              title={isPlaying ? 'Пауза' : 'Играть'}
            >
              {isLoading ? <LoaderCircle size={30} className="spin" /> : isPlaying ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="play-offset" />}
            </button>
            <button type="button" className="np-ctl np-ctl--skip" onClick={() => next(false)} aria-label="Следующий трек" title="Следующий">
              <SkipForward size={30} fill="currentColor" />
            </button>
            <button
              type="button"
              className={clsx('np-ctl', 'np-ctl--side', repeat !== 'off' && 'is-active')}
              onClick={cycleRepeat}
              aria-label={repeat === 'off' ? 'Повтор выключен' : repeat === 'all' ? 'Повтор очереди' : 'Повтор трека'}
              title={repeat === 'off' ? 'Повтор: выкл.' : repeat === 'all' ? 'Повтор очереди' : 'Повтор трека'}
            >
              {repeat === 'one' ? <Repeat1 size={21} /> : <Repeat size={21} />}
            </button>
          </div>

          <div className="np-bottom">
            <button
              type="button"
              className={clsx('np-pill', liked && 'is-liked')}
              onClick={() => toggleLike(current)}
              aria-pressed={liked}
            >
              <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
              <span>{liked ? 'В избранном' : 'Нравится'}</span>
            </button>
            <button type="button" className="np-pill" onClick={() => setQueueOpen(true)}>
              <ListMusic size={18} />
              <span>Очередь</span>
            </button>
            <span className="np-source">
              <span className="np-source-dot" />
              {current.source === 'audius' ? 'Audius · открытый каталог' : 'Файл на устройстве'}
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
