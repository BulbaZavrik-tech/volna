import clsx from 'clsx'
import { ArrowUpRight, Ellipsis, Heart, Pause, Play, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { MouseEvent, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArtistCard } from '../components/ArtistCard'
import { Artwork } from '../components/Artwork'
import { CarouselRow } from '../components/CarouselRow'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { PlaylistCard } from '../components/PlaylistCard'
import { SkeletonCards, SkeletonHero } from '../components/Skeletons'
import { TrackCard } from '../components/TrackCard'
import { useRemote } from '../hooks/useRemote'
import { AUDIUS_SITE, fetchTrending, fetchTrendingPlaylists, GENRES, GENRE_LABELS } from '../lib/audius'
import { formatCount, formatTime, gradientFor, greeting, todayLabel, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack, useIsLiked } from '../store/selectors'
import { useUiStore } from '../store/ui'
import type { Artist } from '../types'

export function HomePage() {
  const [genre, setGenre] = useState<string | undefined>(undefined)
  const feed = useRemote((signal, force) => fetchTrending(genre, { signal, force }), [genre])
  const playlistFeed = useRemote((signal, force) => fetchTrendingPlaylists({ signal, force }), [])
  const recent = useLibraryStore((state) => state.recent)
  const toggleLike = useLibraryStore((state) => state.toggleLike)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const likedHero = useIsLiked(feed.data?.[0]?.id ?? '')
  const openContextMenu = useUiStore((state) => state.openContextMenu)
  const showToast = useUiStore((state) => state.showToast)
  const navigate = useNavigate()

  const tracks = feed.data ?? []
  const hero = tracks[0] ?? null
  const heroCurrent = Boolean(hero && current?.id === hero.id)
  const contextLabel = genre ? `Обзор · ${GENRE_LABELS[genre] ?? genre}` : 'Обзор'
  const genreSubtitle = genre
    ? `${GENRE_LABELS[genre] ?? genre} · недельный чарт Audius`
    : 'Недельный чарт открытого каталога Audius'

  const artists = useMemo<Artist[]>(() => {
    const map = new Map<string, Artist>()
    for (const track of tracks) {
      if (!track.artistId || map.has(track.artistId)) continue
      map.set(track.artistId, {
        id: track.artistId,
        name: track.artist,
        handle: track.artistHandle,
        avatar: track.artistAvatar,
      })
    }
    return Array.from(map.values()).slice(0, 10)
  }, [tracks])

  const playHero = () => {
    if (!hero) return
    if (heroCurrent) toggle()
    else playQueue(tracks, 0, contextLabel)
  }

  const openHeroMenu = (event: MouseEvent<HTMLButtonElement>) => {
    if (!hero) return
    const rect = event.currentTarget.getBoundingClientRect()
    openContextMenu(rect.right - 4, rect.bottom + 8, hero)
  }

  const playHeroNext = () => {
    if (!hero) return
    usePlayerStore.getState().playNext(hero)
    showToast('Трек зазвучит следующим', 'success')
  }

  const heroBg = hero?.artwork ? `url(${JSON.stringify(hero.artwork)})` : gradientFor(hero?.title || 'volna')
  const playlists = playlistFeed.data ?? []
  const showPlaylists = playlistFeed.loading || playlists.length > 0 || Boolean(playlistFeed.error)

  return (
    <div className="page home-page">
      <header className="home-head">
        <div>
          <p className="page-eyebrow">{todayLabel()}</p>
          <h1 className="page-title">{greeting()}</h1>
          <p className="page-sub">Музыка без лишнего — открывайте новое и собирайте своё.</p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--sm home-refresh"
          onClick={() => feed.reload()}
          disabled={feed.loading && !feed.data}
          title="Обновить ленту"
        >
          <RefreshCw size={15} className={feed.loading ? 'spin' : undefined} />
          Обновить ленту
        </button>
      </header>

      {!hero && feed.loading && <SkeletonHero />}

      {!hero && !feed.loading && feed.error && (
        <div className="home-error">
          <ErrorPanel message={feed.error} onRetry={feed.reload} />
        </div>
      )}

      {!hero && !feed.loading && !feed.error && (
        <EmptyState
          icon={<Sparkles size={28} />}
          title="Каталог пока пуст"
          description="Попробуйте обновить ленту через минуту — или добавьте свою музыку в локальную библиотеку."
          action={
            <button type="button" className="btn btn--primary" onClick={() => navigate('/local')}>
              Открыть локальные файлы
            </button>
          }
        />
      )}

      {hero && (
        <section className="hero" aria-label="Трек недели">
          <div className="hero-bg" style={{ backgroundImage: heroBg }} aria-hidden="true" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="hero-eq" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              Волна недели
            </div>
            <h2 className="hero-title" title={hero.title}>
              {hero.title}
            </h2>
            <p className="hero-artist">{hero.artist}</p>
            <div className="hero-meta">
              {hero.genre && <span className="hero-chip">{hero.genre}</span>}
              {hero.duration > 0 && (
                <span className="hero-stat">
                  <b>{formatTime(hero.duration)}</b>
                </span>
              )}
              {hero.playCount != null && <span className="hero-stat">{formatCount(hero.playCount)} прослушиваний</span>}
              <span className="hero-stat hero-stat--dot">
                <span className="hero-dot" />
                полный трек
              </span>
            </div>
            <div className="hero-actions">
              <button type="button" className="btn btn--accent hero-play-btn" onClick={playHero}>
                {heroCurrent && isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="play-offset" />}
                {heroCurrent && isPlaying ? 'Пауза' : 'Слушать'}
              </button>
              <button
                type="button"
                className={clsx('hero-round', likedHero && 'is-liked')}
                onClick={() => toggleLike(hero)}
                aria-label={likedHero ? 'Убрать из «Понравилось»' : 'Добавить в «Понравилось»'}
                aria-pressed={likedHero}
                title={likedHero ? 'Убрать из «Понравилось»' : 'В «Понравилось»'}
              >
                <Heart size={19} fill={likedHero ? 'currentColor' : 'none'} />
              </button>
              <button type="button" className="hero-round" onClick={playHeroNext} aria-label="Играть следующим" title="Играть следующим">
                <Plus size={20} />
              </button>
              <button type="button" className="hero-round" onClick={openHeroMenu} aria-label="Действия с треком недели" title="Ещё">
                <Ellipsis size={20} />
              </button>
            </div>
          </div>
          <button type="button" className="hero-art" onClick={playHero} aria-label={`${heroCurrent && isPlaying ? 'Пауза' : 'Слушать'}: ${hero.title}`}>
            <span className="hero-art-glow" style={{ backgroundImage: heroBg }} aria-hidden="true" />
            <Artwork src={hero.artwork} alts={hero.artworkAlts} alt={hero.title} seed={hero.title} rounded="xl" className="hero-cover" eager />
            <span className="hero-badge">
              <Sparkles size={13} />
              Выбор Volna
            </span>
          </button>
        </section>
      )}

      <div className="genre-row" role="group" aria-label="Жанры">
        <button
          type="button"
          className={clsx('genre-chip', genre === undefined && 'is-active')}
          onClick={() => setGenre(undefined)}
          aria-pressed={genre === undefined}
        >
          Все
        </button>
        {GENRES.map((item) => (
          <button
            key={item}
            type="button"
            className={clsx('genre-chip', genre === item && 'is-active')}
            onClick={() => setGenre(item)}
            aria-pressed={genre === item}
          >
            {GENRE_LABELS[item] ?? item}
          </button>
        ))}
        {feed.loading && tracks.length > 0 && (
          <span className="genre-loading" aria-label="Обновляем чарт">
            <RefreshCw size={14} className="spin" />
          </span>
        )}
      </div>

      {!hero && feed.error ? null : feed.error && tracks.length === 0 ? (
        <ErrorPanel message={feed.error} onRetry={feed.reload} compact />
      ) : (
        <CarouselRow title="Сейчас в тренде" subtitle={genreSubtitle}>
          {tracks.length === 0 && feed.loading ? (
            <SkeletonCards count={6} />
          ) : (
            tracks.slice(0, 12).map((track, index) => (
              <TrackCard key={track.id} track={track} onPlay={() => playQueue(tracks, index, contextLabel)} />
            ))
          )}
        </CarouselRow>
      )}

      {showPlaylists && (
        <CarouselRow title="Подборки недели" subtitle="Готовые сеты и настроения — слушайте целиком">
          {playlistFeed.loading && playlists.length === 0 ? (
            <SkeletonCards count={5} />
          ) : playlistFeed.error && playlists.length === 0 ? (
            <ErrorPanel message={playlistFeed.error} onRetry={playlistFeed.reload} compact />
          ) : (
            playlists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                to={`/collection/${encodeURIComponent(playlist.id)}`}
                title={playlist.title}
                subtitle={`${tracksLabel(playlist.trackCount)}${playlist.artistName ? ` · ${playlist.artistName}` : ''}`}
                artwork={playlist.artwork}
                seed={playlist.title}
              />
            ))
          )}
        </CarouselRow>
      )}

      {artists.length > 0 && (
        <CarouselRow title="Артисты в фокусе" subtitle="Свежие имена из недельного чарта">
          {artists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </CarouselRow>
      )}

      {recent.length > 0 && (
        <CarouselRow title="Недавно вы слушали" subtitle="Продолжите с того места, где остановились">
          {recent.slice(0, 10).map((track, index) => (
            <TrackCard key={track.id} track={track} onPlay={() => playQueue(recent, index, 'Недавно вы слушали')} />
          ))}
        </CarouselRow>
      )}

      <footer className="home-footer">
        <span>Онлайн-каталог — Audius, открытая платформа для независимых артистов. Музыка принадлежит авторам.</span>
        <a href={AUDIUS_SITE} target="_blank" rel="noreferrer">
          audius.co <ArrowUpRight size={14} />
        </a>
      </footer>
    </div>
  )
}
