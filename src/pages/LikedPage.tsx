import { Heart, Pause, Play, Shuffle, Trash } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { TrackList } from '../components/TrackList'
import { formatTotalDuration, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack } from '../store/selectors'
import { useUiStore } from '../store/ui'

export function LikedPage() {
  const likes = useLibraryStore((state) => state.likes)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const openConfirm = useUiStore((state) => state.openConfirm)
  const showToast = useUiStore((state) => state.showToast)

  const totalDuration = likes.reduce((sum, track) => sum + (track.duration || 0), 0)
  const playingFromLikes = Boolean(current && isPlaying && likes.some((track) => track.id === current.id))

  const playAll = () => {
    if (likes.length === 0) return
    if (playingFromLikes) toggle()
    else playQueue(likes, 0, 'Понравилось')
  }

  const shuffle = () => {
    if (likes.length === 0) return
    playQueue(likes, Math.floor(Math.random() * likes.length), 'Понравилось', { shuffle: true })
  }

  const clearAll = () => {
    openConfirm({
      title: 'Очистить «Понравилось»?',
      message: 'Все треки исчезнут из избранного. Сами треки останутся в каталоге и локальной библиотеке.',
      confirmLabel: 'Очистить',
      danger: true,
      onConfirm: () => {
        useLibraryStore.setState({ likes: [] })
        showToast('Избранное очищено', 'info')
      },
    })
  }

  return (
    <div className="page liked-page">
      <section className="liked-hero">
        <div className="liked-hero-glow" aria-hidden="true" />
        <div className="liked-hero-content">
          <div className="liked-hero-icon">
            <Heart size={44} fill="currentColor" />
          </div>
          <div className="liked-hero-info">
            <div className="liked-hero-eyebrow">Коллекция</div>
            <h1 className="liked-hero-title">Понравилось</h1>
            <div className="liked-hero-meta">
              <span>{tracksLabel(likes.length)}</span>
              {totalDuration > 0 && (
                <>
                  <span className="hero-meta-dot">·</span>
                  <span>{formatTotalDuration(totalDuration)}</span>
                </>
              )}
            </div>
            <div className="liked-hero-actions">
              <button type="button" className="btn btn--accent" onClick={playAll} disabled={likes.length === 0}>
                {playingFromLikes ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="play-offset" />}
                {playingFromLikes ? 'Пауза' : 'Слушать'}
              </button>
              <button type="button" className="btn btn--ghost-dark" onClick={shuffle} disabled={likes.length === 0}>
                <Shuffle size={16} />
                Перемешать
              </button>
              {likes.length > 0 && (
                <button type="button" className="btn btn--ghost-dark btn--icon" onClick={clearAll} aria-label="Очистить избранное" title="Очистить избранное">
                  <Trash size={16} />
                </button>
              )}
            </div>
          </div>
          <div className="liked-hero-art" aria-hidden="true">
            <div className="liked-hero-ring liked-hero-ring--one" />
            <div className="liked-hero-ring liked-hero-ring--two" />
            <Heart size={160} />
          </div>
        </div>
      </section>

      {likes.length === 0 ? (
        <EmptyState
          icon={<Heart size={28} />}
          title="Здесь появятся треки, которые вам нравятся"
          description="Нажимайте на сердечко у трека — он сохранится здесь и будет доступен даже без сети, если это локальный файл."
          action={
            <div className="empty-actions-row">
              <Link to="/" className="btn btn--primary">
                Перейти в обзор
              </Link>
              <Link to="/search" className="btn btn--ghost">
                Найти музыку
              </Link>
            </div>
          }
        />
      ) : (
        <section className="liked-tracks">
          <TrackList tracks={likes} contextLabel="Понравилось" />
        </section>
      )}
    </div>
  )
}
