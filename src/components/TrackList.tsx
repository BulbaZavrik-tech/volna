import { usePlayerStore } from '../store/player'
import type { Track } from '../types'
import { TrackRow } from './TrackRow'

interface TrackListProps {
  tracks: Track[]
  contextLabel: string
  playlistId?: string
  showAlbum?: boolean
  onRemoveTrack?: (track: Track) => void
}

export function TrackList({ tracks, contextLabel, playlistId, showAlbum = true, onRemoveTrack }: TrackListProps) {
  const playQueue = usePlayerStore((state) => state.playQueue)
  return (
    <div className="track-list">
      {tracks.map((track, index) => (
        <TrackRow
          key={`${track.id}-${index}`}
          track={track}
          index={index}
          onPlay={() => playQueue(tracks, index, contextLabel)}
          playlistId={playlistId}
          showAlbum={showAlbum}
          onRemove={onRemoveTrack ? () => onRemoveTrack(track) : undefined}
        />
      ))}
    </div>
  )
}
