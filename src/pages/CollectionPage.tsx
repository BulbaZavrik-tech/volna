import { Pause, Play, RefreshCw, Shuffle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { PlaylistCover } from '../components/PlaylistCover'
import { SkeletonPageHead, SkeletonRows } from '../components/Skeletons'
import { TrackList } from '../components/TrackList'
import { useRemote } from '../hooks/useRemote'
import { fetchCollection } from '../lib/audius'
import { formatTotalDuration, tracksLabel } from '../lib/format'
import { usePlayerStore } from '../store/player'

export function CollectionPage() {
  const { id = '' } = useParams()
  const remote = useRemote((signal, force) => fetchCollection(id, { signal, force }), [id])
  const currentTrack = usePlayerStore((state) => {
    const { queue, order, orderPos } = state
    return order.length ? queue[order[orderPos]] : undefined
  })
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const toggle = usePlayerStore((state) => state.toggle)
  const playQueue = usePlayerStore((state) => state.playQueue)

  if (remote.loading && !remote.data) {
    return (
      <div className="page collection-page">
        <SkeletonPageHead />
        <SkeletonRows count={8} />
      </div>
    )
  }

  if (remote.error && !remote.data) {
    return (
      <div className="page collection-page">
        <ErrorPanel message={remote.error} onRetry={remote.reload} />
      </div>
    )
  }

  if (!remote.data) {
    return (
      <div className="page collection-page">
        <EmptyState title="Подборка не найдена" description="Возможно, она была удалена или ссылка устарела." />
      </div>
    )
  }

  const { collection, tracks } = remote.data
  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const playingFromHere = Boolean(currentTrack && isPlaying && tracks.some((track) => track.id === currentTrack.id))

  const playAll = () => {
    if (tracks.length === 0) return
    if (playingFromHere) toggle()
    else playQueue(tracks, 0, collection.title)
  }

  const shuffle = () => {
    if (tracks.length === 0) return
    playQueue(tracks, Math.floor(Math.random() * tracks.length), collection.title, { shuffle: true })
  }

  return (
    <div className="page collection-page">
      <section className="collection-hero">
        <div className="collection-art">
          <PlaylistCover artwork={collection.artwork} seed={collection.title} className="collection-cover" />
        </div>
        <div className="collection-info">
          <div className="page-eyebrow collection-eyebrow">Подборка · Audius</div>
          <h1 className="collection-title">{collection.title}</h1>
          {collection.description && (
            <p className="collection-desc" title={collection.description}>
              {collection.description}
            </p>
          )}
          <div className="collection-meta">
            {collection.artistId && collection.artistName ? (
              <Link to={`/artist/${encodeURIComponent(collection.artistId)}`} className="collection-author">
                {collection.artistName}
              </Link>
            ) : (
              collection.artistName && <span className="collection-author">{collection.artistName}</span>
            )}
            <span className="collection-meta-dot">·</span>
            <span>{tracksLabel(tracks.length || collection.trackCount)}</span>
            {totalDuration > 0 && (
              <>
                <span className="collection-meta-dot">·</span>
                <span>{formatTotalDuration(totalDuration)}</span>
              </>
            )}
          </div>
          <div className="collection-actions">
            <button type="button" className="btn btn--accent" onClick={playAll} disabled={tracks.length === 0}>
              {playingFromHere ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="play-offset" />}
              {playingFromHere ? 'Пауза' : 'Слушать'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={shuffle} disabled={tracks.length === 0}>
              <Shuffle size={16} />
              Перемешать
            </button>
          </div>
        </div>
      </section>

      {remote.error && remote.data && (
        <div className="collection-inline-error">
          <ErrorPanel message={`Не удалось обновить подборку: ${remote.error}. Показаны сохранённые данные.`} onRetry={remote.reload} compact />
        </div>
      )}

      <section className="collection-tracks">
        <div className="section-head">
          <div className="section-head-text">
            <h2 className="section-title">Треки</h2>
            <p className="section-subtitle">Полные версии из открытого каталога Audius</p>
          </div>
          <span className="section-meta">{tracksLabel(tracks.length)}</span>
        </div>
        {tracks.length > 0 ? (
          <TrackList tracks={tracks} contextLabel={collection.title} />
        ) : (
          <EmptyState
            compact
            title="В подборке пока нет доступных треков"
            description="Некоторые треки могли быть скрыты авторами. Попробуйте обновить подборку."
            action={
              <button type="button" className="btn btn--ghost btn--sm" onClick={remote.reload}>
                <RefreshCw size={15} />
                Обновить
              </button>
            }
          />
        )}
      </section>
    </div>
  )
}
