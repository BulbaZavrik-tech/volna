import { Disc3, Pause, Play, Shuffle } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { PlaylistCover } from '../components/PlaylistCover'
import { TrackList } from '../components/TrackList'
import { formatTotalDuration, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack } from '../store/selectors'

export function AlbumPage() {
  const { key = '' } = useParams()
  const localTracks = useLibraryStore((state) => state.localTracks)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)

  const parts = key.split('|||')
  const album = parts[0] || ''
  const artist = parts.slice(1).join('|||') || ''

  const tracks = useMemo(
    () =>
      localTracks.filter(
        (track) => (track.album?.trim() || 'Без альбома') === album && track.artist === artist,
      ),
    [localTracks, album, artist],
  )

  if (tracks.length === 0) {
    return (
      <div className="page album-page collection-page">
        <EmptyState
          icon={<Disc3 size={28} />}
          title="Альбом не найден"
          description="Возможно, файлы были удалены из библиотеки или теги изменились."
          action={
            <Link to="/albums" className="btn btn--primary">
              К альбомам
            </Link>
          }
        />
      </div>
    )
  }

  const totalDuration = tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const playingFromHere = Boolean(current && isPlaying && tracks.some((track) => track.id === current.id))

  const playAll = () => {
    if (playingFromHere) toggle()
    else playQueue(tracks, 0, `${album} — ${artist}`)
  }

  const shuffle = () => {
    playQueue(tracks, Math.floor(Math.random() * tracks.length), `${album} — ${artist}`, { shuffle: true })
  }

  return (
    <div className="page album-page collection-page">
      <section className="collection-hero">
        <div className="collection-art">
          <PlaylistCover tracks={tracks} seed={album} className="collection-cover" />
        </div>
        <div className="collection-info">
          <div className="page-eyebrow collection-eyebrow">Альбом · локальная библиотека</div>
          <h1 className="collection-title">{album}</h1>
          <div className="collection-meta">
            <Link to={`/artist/${encodeURIComponent(`local:${artist}`)}`} className="collection-author">
              {artist}
            </Link>
            <span className="collection-meta-dot">·</span>
            <span>{tracksLabel(tracks.length)}</span>
            {totalDuration > 0 && (
              <>
                <span className="collection-meta-dot">·</span>
                <span>{formatTotalDuration(totalDuration)}</span>
              </>
            )}
          </div>
          <div className="collection-actions">
            <button type="button" className="btn btn--accent" onClick={playAll}>
              {playingFromHere ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="play-offset" />}
              {playingFromHere ? 'Пауза' : 'Слушать'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={shuffle}>
              <Shuffle size={16} />
              Перемешать
            </button>
          </div>
        </div>
      </section>
      <section className="collection-tracks">
        <TrackList tracks={tracks} contextLabel={`${album} — ${artist}`} />
      </section>
    </div>
  )
}
