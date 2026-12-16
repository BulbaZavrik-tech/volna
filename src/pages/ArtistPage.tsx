import clsx from 'clsx'
import { BadgeCheck, Check, Pause, Play, Plus, RefreshCw, Shuffle, UserRound } from 'lucide-react'
import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { Artwork } from '../components/Artwork'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { SkeletonPageHead, SkeletonRows } from '../components/Skeletons'
import { TrackList } from '../components/TrackList'
import { useRemote } from '../hooks/useRemote'
import { fetchArtist } from '../lib/audius'
import { formatCount, gradientFor, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useUiStore } from '../store/ui'
import type { Artist, Track } from '../types'

export function ArtistPage() {
  const { id = '' } = useParams()
  const isLocal = id.startsWith('local:')
  const localName = isLocal ? id.slice('local:'.length) : ''
  const localTracksAll = useLibraryStore((state) => state.localTracks)
  const likes = useLibraryStore((state) => state.likes)
  const followedArtists = useLibraryStore((state) => state.followedArtists)
  const toggleFollowArtist = useLibraryStore((state) => state.toggleFollowArtist)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const currentTrack = usePlayerStore((state) => {
    const { queue, order, orderPos } = state
    return order.length ? queue[order[orderPos]] : undefined
  })
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const showToast = useUiStore((state) => state.showToast)

  const remote = useRemote<{ artist: Artist | null; tracks: Track[] }>(
    (signal, force) => (isLocal ? Promise.resolve({ artist: null, tracks: [] }) : fetchArtist(id, { signal, force })),
    [id],
  )

  const localTracks = useMemo(
    () => (isLocal ? localTracksAll.filter((track) => track.artist === localName) : []),
    [isLocal, localName, localTracksAll],
  )

  const fallbackArtist = useMemo<Artist | null>(() => {
    if (isLocal) return { id, name: localName, isLocal: true }
    const followed = followedArtists.find((artist) => artist.id === id)
    if (followed) return followed
    const liked = likes.find((track) => track.artistId === id)
    if (liked) {
      return {
        id,
        name: liked.artist,
        handle: liked.artistHandle,
        avatar: liked.artistAvatar,
      }
    }
    return null
  }, [isLocal, id, localName, followedArtists, likes])

  const artist: Artist | null = isLocal ? fallbackArtist : remote.data?.artist ?? fallbackArtist
  const tracks: Track[] = isLocal
    ? localTracks
    : remote.data?.tracks ?? (fallbackArtist ? likes.filter((track) => track.artistId === id) : [])

  const followed = Boolean(artist && followedArtists.some((item) => item.id === artist.id))
  const artistPlaying = Boolean(currentTrack && isPlaying && tracks.some((track) => track.id === currentTrack.id))
  const background = artist?.cover || artist?.avatar
    ? `url(${JSON.stringify(artist?.cover || artist?.avatar)})`
    : gradientFor(artist?.name || 'artist')

  const playAll = () => {
    if (!artist || tracks.length === 0) return
    if (artistPlaying && currentTrack) {
      toggle()
      return
    }
    playQueue(tracks, 0, artist.name)
  }

  const shuffle = () => {
    if (!artist || tracks.length === 0) return
    playQueue(tracks, Math.floor(Math.random() * tracks.length), artist.name, { shuffle: true })
  }

  const follow = () => {
    if (!artist) return
    const nowFollowed = toggleFollowArtist(artist)
    showToast(nowFollowed ? `«${artist.name}» в библиотеке` : `«${artist.name}» убран из библиотеки`, nowFollowed ? 'success' : 'info')
  }

  if (!artist && remote.loading) {
    return (
      <div className="page artist-page">
        <SkeletonPageHead />
        <SkeletonRows count={8} />
      </div>
    )
  }

  if (!artist && remote.error) {
    return (
      <div className="page artist-page">
        <div className="artist-error">
          <ErrorPanel message={remote.error} onRetry={remote.reload} />
        </div>
      </div>
    )
  }

  if (!artist) {
    return (
      <div className="page artist-page">
        <EmptyState
          icon={<UserRound size={28} />}
          title="Исполнитель не найден"
          description="Возможно, ссылка устарела или профиль был удалён из каталога."
        />
      </div>
    )
  }

  const stats: string[] = []
  if (artist.followers != null) stats.push(`${formatCount(artist.followers)} слушателей`)
  if (artist.trackCount != null) stats.push(tracksLabel(artist.trackCount))
  if (stats.length === 0) stats.push(isLocal ? 'Локальная библиотека' : 'Открытый каталог')

  return (
    <div className="page artist-page">
      <section className="artist-hero">
        <div className="artist-hero-bg" style={{ backgroundImage: background }} aria-hidden="true" />
        <div className="artist-hero-shade" aria-hidden="true" />
        <div className="artist-hero-content">
          <div className="artist-hero-avatar-wrap">
            <Artwork src={artist.avatar} alt={artist.name} seed={artist.name} rounded="full" className="artist-hero-avatar" eager />
          </div>
          <div className="artist-hero-info">
            <div className="artist-eyebrow">
              {artist.verified && <BadgeCheck size={16} />}
              {isLocal ? 'Локальный исполнитель' : 'Исполнитель'}
            </div>
            <h1 className="artist-name-big">{artist.name}</h1>
            <div className="artist-stats">
              {stats.map((stat, index) => (
                <span key={stat}>
                  {index > 0 && <span className="artist-stats-dot">·</span>}
                  {stat}
                </span>
              ))}
              {artist.handle && <span className="artist-handle">@{artist.handle}</span>}
            </div>
            {artist.bio && <p className="artist-bio">{artist.bio}</p>}
            <div className="artist-actions">
              <button type="button" className="btn btn--accent" onClick={playAll} disabled={tracks.length === 0}>
                {artistPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="play-offset" />}
                {artistPlaying ? 'Пауза' : 'Слушать'}
              </button>
              <button type="button" className="btn btn--ghost-dark" onClick={shuffle} disabled={tracks.length === 0}>
                <Shuffle size={16} />
                Перемешать
              </button>
              {!isLocal && (
                <button
                  type="button"
                  className={clsx('btn', followed ? 'btn--ghost-dark' : 'btn--outline-dark')}
                  onClick={follow}
                  aria-pressed={followed}
                >
                  {followed ? <Check size={16} /> : <Plus size={16} />}
                  {followed ? 'В библиотеке' : 'Отслеживать'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {remote.error && !remote.data && (
        <div className="artist-inline-error">
          <ErrorPanel message={`${remote.error}. Показаны треки из вашей библиотеки.`} onRetry={remote.reload} compact />
        </div>
      )}

      <section className="artist-tracks">
        <div className="section-head">
          <div className="section-head-text">
            <h2 className="section-title">{isLocal ? 'Треки на устройстве' : 'Популярные треки'}</h2>
            <p className="section-subtitle">
              {isLocal ? 'Файлы из вашей локальной библиотеки' : remote.loading && !remote.data ? 'Загружаем треки…' : 'Отсортированы по прослушиваниям в Audius'}
            </p>
          </div>
          <span className="section-meta">{tracksLabel(tracks.length)}</span>
        </div>
        {tracks.length > 0 ? (
          <TrackList tracks={tracks} contextLabel={artist.name} />
        ) : remote.loading ? (
          <SkeletonRows count={6} />
        ) : (
          <EmptyState
            compact
            icon={<UserRound size={24} />}
            title="Здесь пока нет треков"
            description={isLocal ? 'Добавьте аудиофайлы этого исполнителя в локальную библиотеку.' : 'У исполнителя нет доступных для прослушивания треков в открытом каталоге.'}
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
