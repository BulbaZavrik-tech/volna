import { UserRound } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArtistCard } from '../components/ArtistCard'
import { EmptyState } from '../components/EmptyState'
import { artistKeyFromTrack, localArtistKey, useLibraryStore } from '../store/library'
import type { Artist } from '../types'

export function useLibraryArtists(): Artist[] {
  const followed = useLibraryStore((state) => state.followedArtists)
  const likes = useLibraryStore((state) => state.likes)
  const localTracks = useLibraryStore((state) => state.localTracks)
  const playlists = useLibraryStore((state) => state.playlists)
  return useMemo(() => {
    const map = new Map<string, { artist: Artist; followed: boolean }>()
    for (const artist of followed) map.set(artist.id, { artist, followed: true })
    const addFromTrack = (track: { artist: string; artistId?: string; artistAvatar?: string; artistHandle?: string }) => {
      const key = artistKeyFromTrack(track)
      if (map.has(key)) return
      const isLocalArtist = !track.artistId
      map.set(key, {
        artist: {
          id: key,
          name: track.artist,
          avatar: track.artistAvatar,
          handle: track.artistHandle,
          isLocal: isLocalArtist,
        },
        followed: false,
      })
    }
    for (const track of likes) addFromTrack(track)
    for (const track of localTracks) addFromTrack(track)
    for (const playlist of playlists) for (const track of playlist.tracks) if (track.artistId) addFromTrack(track)
    return Array.from(map.values())
      .sort((a, b) => Number(b.followed) - Number(a.followed) || a.artist.name.localeCompare(b.artist.name, 'ru'))
      .map((item) => item.artist)
  }, [followed, likes, localTracks, playlists])
}

export function ArtistsPage() {
  const artists = useLibraryArtists()

  return (
    <div className="page artists-page">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Ваша коллекция</p>
          <h1 className="page-title">Артисты</h1>
          <p className="page-sub">Те, кого вы слушаете, сохраняете и отслеживаете. Нажмите, чтобы открыть треки.</p>
        </div>
      </header>

      {artists.length === 0 ? (
        <EmptyState
          icon={<UserRound size={28} />}
          title="Здесь появятся артисты"
          description="Лайкайте треки в каталоге, добавляйте локальные файлы или подписывайтесь на исполнителей — они соберутся в этом разделе."
          action={
            <div className="empty-actions-row">
              <Link to="/" className="btn btn--primary">
                Открыть обзор
              </Link>
              <Link to="/search" className="btn btn--ghost">
                Найти артистов
              </Link>
            </div>
          }
        />
      ) : (
        <div className="artists-grid artists-grid--page">
          {artists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      )}
    </div>
  )
}
