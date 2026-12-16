import clsx from 'clsx'
import {
  Heart,
  ListMusic,
  LoaderCircle,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { artistKeyFromTrack, useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack, useIsLiked } from '../store/selectors'
import { Artwork } from './Artwork'
import { Range } from './Range'

export function PlayerBar() {
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const isLoading = usePlayerStore((state) => state.isLoading)
  const currentTime = usePlayerStore((state) => state.currentTime)
  const duration = usePlayerStore((state) => state.duration)
  const volume = usePlayerStore((state) => state.volume)
  const muted = usePlayerStore((state) => state.muted)
  const shuffle = usePlayerStore((state) => state.shuffle)
  const repeat = usePlayerStore((state) => state.repeat)
  const queueOpen = usePlayerStore((state) => state.queueOpen)
  const toggle = usePlayerStore((state) => state.toggle)
  const next = usePlayerStore((state) => state.next)
  const prev = usePlayerStore((state) => state.prev)
  const seek = usePlayerStore((state) => state.seek)
  const setVolume = usePlayerStore((state) => state.setVolume)
  const toggleMute = usePlayerStore((state) => state.toggleMute)
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle)
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat)
  const setExpanded = usePlayerStore((state) => state.setExpanded)
  const setQueueOpen = usePlayerStore((state) => state.setQueueOpen)
  const liked = useIsLiked(current?.id ?? '')
  const toggleLike = useLibraryStore((state) => state.toggleLike)
  const navigate = useNavigate()

  if (!current) return null

  const total = Math.max(duration || 0, current.duration || 0)
  const goArtist = () => navigate(`/artist/${encodeURIComponent(artistKeyFromTrack(current))}`)

  return (
    <footer className="player-bar" aria-label="Плеер">
      <div className="pb-track">
        <button type="button" className="pb-cover-btn" onClick={() => setExpanded(true)} aria-label="Открыть экран «Сейчас играет»" title="Сейчас играет">
          <Artwork src={current.artwork} alts={current.artworkAlts} alt={current.title} seed={current.title} rounded="sm" className="pb-cover" />
        </button>
        <div className="pb-meta">
          <button type="button" className="pb-title" onClick={() => setExpanded(true)} title={current.title}>
            {current.title}
          </button>
          <button type="button" className="pb-artist" onClick={goArtist} title={current.artist}>
            {current.artist}
          </button>
        </div>
        <button
          type="button"
          className={clsx('icon-btn pb-like', liked && 'is-liked')}
          onClick={() => toggleLike(current)}
          aria-label={liked ? 'Убрать из «Понравилось»' : 'Добавить в «Понравилось»'}
          aria-pressed={liked}
          title={liked ? 'Убрать из «Понравилось»' : 'В «Понравилось»'}
        >
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="pb-center">
        <div className="pb-controls">
          <button
            type="button"
            className={clsx('pb-ctl', 'pb-ctl--small', shuffle && 'is-active')}
            onClick={toggleShuffle}
            aria-label={shuffle ? 'Выключить перемешивание' : 'Перемешать'}
            aria-pressed={shuffle}
            title="Перемешать"
          >
            <Shuffle size={17} />
          </button>
          <button type="button" className="pb-ctl" onClick={prev} aria-label="Предыдущий трек" title="Предыдущий">
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button
            type="button"
            className="pb-play"
            onClick={toggle}
            aria-label={isPlaying ? 'Пауза' : 'Играть'}
            title={isPlaying ? 'Пауза' : 'Играть'}
          >
            {isLoading ? <LoaderCircle size={20} className="spin" /> : isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="play-offset" />}
          </button>
          <button type="button" className="pb-ctl" onClick={() => next(false)} aria-label="Следующий трек" title="Следующий">
            <SkipForward size={20} fill="currentColor" />
          </button>
          <button
            type="button"
            className={clsx('pb-ctl', 'pb-ctl--small', repeat !== 'off' && 'is-active')}
            onClick={cycleRepeat}
            aria-label={repeat === 'off' ? 'Повтор выключен' : repeat === 'all' ? 'Повтор очереди' : 'Повтор трека'}
            title={repeat === 'off' ? 'Повтор: выкл.' : repeat === 'all' ? 'Повтор очереди' : 'Повтор трека'}
          >
            {repeat === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
          </button>
        </div>
        <div className="pb-progress">
          <span className="pb-time">{formatClock(currentTime)}</span>
          <Range value={currentTime} max={total || 1} onCommit={seek} ariaLabel="Позиция трека" className="pb-range" />
          <span className="pb-time pb-time--total">{formatClock(total)}</span>
        </div>
      </div>

      <div className="pb-right">
        <button
          type="button"
          className={clsx('icon-btn pb-queue-btn', queueOpen && 'is-active')}
          onClick={() => setQueueOpen(!queueOpen)}
          aria-label="Очередь воспроизведения"
          aria-pressed={queueOpen}
          title="Очередь"
        >
          <ListMusic size={19} />
        </button>
        <button type="button" className="icon-btn pb-volume-btn" onClick={toggleMute} aria-label={muted ? 'Включить звук' : 'Выключить звук'} title={muted ? 'Включить звук' : 'Выключить звук'}>
          {muted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
        </button>
        <div className="pb-volume">
          <Range value={muted ? 0 : volume} max={1} step={0.01} onCommit={setVolume} ariaLabel="Громкость" className="pb-volume-range" />
        </div>
        <button
          type="button"
          className="icon-btn pb-expand-btn"
          onClick={() => setExpanded(true)}
          aria-label="Развернуть плеер"
          title="Развернуть"
        >
          <Maximize2 size={17} />
        </button>
      </div>
    </footer>
  )
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
