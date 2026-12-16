import { ArrowUpRight, Disc3, FolderOpen, Heart, LibraryBig, ListMusic, UserRound } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CarouselRow } from '../components/CarouselRow'
import { EmptyState } from '../components/EmptyState'
import { PlaylistCard } from '../components/PlaylistCard'
import { TrackCard } from '../components/TrackCard'
import { formatTotalDuration, pluralRu, tracksLabel } from '../lib/format'
import { artistKeyFromTrack, localArtistKey, useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useLocalAlbums } from './AlbumsPage'

export function LibraryPage() {
  const likes = useLibraryStore((state) => state.likes)
  const playlists = useLibraryStore((state) => state.playlists)
  const localTracks = useLibraryStore((state) => state.localTracks)
  const recent = useLibraryStore((state) => state.recent)
  const followedArtists = useLibraryStore((state) => state.followedArtists)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const albums = useLocalAlbums()

  const artistCount = useMemo(() => {
    const set = new Set<string>()
    for (const artist of followedArtists) set.add(artist.id)
    for (const track of likes) set.add(track.artistId ? artistKeyFromTrack(track) : localArtistKey(track.artist))
    for (const track of localTracks) set.add(localArtistKey(track.artist))
    for (const track of recent) if (track.artistId) set.add(artistKeyFromTrack(track))
    return set.size
  }, [followedArtists, likes, localTracks, recent])

  const tiles = [
    { to: '/liked', label: 'Понравилось', count: likes.length, Icon: Heart, tone: 'coral' },
    { to: '/playlists', label: 'Плейлисты', count: playlists.length, Icon: ListMusic, tone: 'violet' },
    { to: '/artists', label: 'Артисты', count: artistCount, Icon: UserRound, tone: 'blue' },
    { to: '/albums', label: 'Альбомы', count: albums.length, Icon: Disc3, tone: 'amber' },
    { to: '/local', label: 'Локальные файлы', count: localTracks.length, Icon: FolderOpen, tone: 'teal' },
  ]

  const empty = likes.length === 0 && playlists.length === 0 && localTracks.length === 0 && recent.length === 0

  return (
    <div className="page library-page">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Ваша коллекция</p>
          <h1 className="page-title">Библиотека</h1>
          <p className="page-sub">Всё, что вы сохранили и добавили — на этом устройстве и под вашим контролем.</p>
        </div>
      </header>

      <div className="library-tiles">
        {tiles.map(({ to, label, count, Icon, tone }) => (
          <Link to={to} className={`library-tile library-tile--${tone}`} key={to}>
            <span className="library-tile-icon">
              <Icon size={22} />
            </span>
            <span className="library-tile-count">{count}</span>
            <span className="library-tile-label">{label}</span>
            <ArrowUpRight size={16} className="library-tile-arrow" />
          </Link>
        ))}
      </div>

      {empty ? (
        <EmptyState
          icon={<LibraryBig size={28} />}
          title="Библиотека пока пуста"
          description="Ставьте лайки трекам в обзоре и поиске, создавайте плейлисты или добавьте свои файлы на устройство."
          action={
            <div className="empty-actions-row">
              <Link to="/" className="btn btn--primary">
                Открыть обзор
              </Link>
              <Link to="/local" className="btn btn--ghost">
                Добавить файлы
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {recent.length > 0 && (
            <CarouselRow title="Недавно вы слушали" subtitle="Быстрый возврат к тому, что звучало">
              {recent.slice(0, 10).map((track, index) => (
                <TrackCard key={track.id} track={track} onPlay={() => playQueue(recent, index, 'Недавно вы слушали')} />
              ))}
            </CarouselRow>
          )}
          {playlists.length > 0 && (
            <CarouselRow
              title="Ваши плейлисты"
              subtitle={`${playlists.length} ${pluralRu(playlists.length, 'плейлист', 'плейлиста', 'плейлистов')} — собранные вами`}
              action={
                <Link to="/playlists" className="link-btn">
                  Все плейлисты <ArrowUpRight size={14} />
                </Link>
              }
            >
              {playlists.map((playlist) => {
                const duration = playlist.tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
                return (
                  <PlaylistCard
                    key={playlist.id}
                    to={`/playlist/${playlist.id}`}
                    title={playlist.name}
                    subtitle={`${tracksLabel(playlist.tracks.length)}${duration > 0 ? ` · ${formatTotalDuration(duration)}` : ''}`}
                    tracks={playlist.tracks}
                    seed={playlist.name}
                  />
                )
              })}
            </CarouselRow>
          )}
        </>
      )}
    </div>
  )
}
