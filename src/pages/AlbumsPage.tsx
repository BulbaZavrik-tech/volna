import { Disc3 } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { PlaylistCard } from '../components/PlaylistCard'
import { tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'

export interface LocalAlbumGroup {
  key: string
  album: string
  artist: string
  tracks: import('../types').Track[]
}

export function albumKeyOf(album: string, artist: string): string {
  return `${album}|||${artist}`
}

export function albumTitleOf(track: { album?: string }): string {
  return track.album?.trim() || 'Без альбома'
}

export function useLocalAlbums(): LocalAlbumGroup[] {
  const localTracks = useLibraryStore((state) => state.localTracks)
  return useMemo(() => {
    const map = new Map<string, LocalAlbumGroup>()
    for (const track of localTracks) {
      const album = albumTitleOf(track)
      const key = albumKeyOf(album, track.artist)
      if (!map.has(key)) map.set(key, { key, album, artist: track.artist, tracks: [] })
      map.get(key)!.tracks.push(track)
    }
    return Array.from(map.values()).sort((a, b) => a.album.localeCompare(b.album, 'ru') || a.artist.localeCompare(b.artist, 'ru'))
  }, [localTracks])
}

export function AlbumsPage() {
  const albums = useLocalAlbums()

  return (
    <div className="page albums-page">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Локальная коллекция</p>
          <h1 className="page-title">Альбомы</h1>
          <p className="page-sub">Ваши локальные файлы, аккуратно разложенные по альбомам из тегов.</p>
        </div>
      </header>

      {albums.length === 0 ? (
        <EmptyState
          icon={<Disc3 size={28} />}
          title="Альбомы появятся из локальных файлов"
          description="Добавьте папку с музыкой на Windows или выберите файлы на Android — Volna сгруппирует их по тегам альбома и исполнителя."
          action={
            <Link to="/local" className="btn btn--primary">
              Добавить музыку
            </Link>
          }
        />
      ) : (
        <div className="cards-grid">
          {albums.map((group) => (
            <PlaylistCard
              key={group.key}
              to={`/album/${encodeURIComponent(group.key)}`}
              title={group.album}
              subtitle={`${group.artist} · ${tracksLabel(group.tracks.length)}`}
              tracks={group.tracks}
              seed={group.album}
            />
          ))}
        </div>
      )}
    </div>
  )
}
