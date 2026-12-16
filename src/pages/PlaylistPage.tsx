import { ListMusic, Pause, Pencil, Play, Plus, Shuffle, Trash } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Artwork } from '../components/Artwork'
import { EmptyState } from '../components/EmptyState'
import { Modal } from '../components/Modal'
import { PlaylistCover } from '../components/PlaylistCover'
import { TrackList } from '../components/TrackList'
import { formatTime, formatTotalDuration, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack } from '../store/selectors'
import { useUiStore } from '../store/ui'
import type { Playlist, Track } from '../types'

export function PlaylistPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const playlist = useLibraryStore((state) => state.playlists.find((item) => item.id === id))
  const deletePlaylist = useLibraryStore((state) => state.deletePlaylist)
  const openPlaylistDialog = useUiStore((state) => state.openPlaylistDialog)
  const openConfirm = useUiStore((state) => state.openConfirm)
  const showToast = useUiStore((state) => state.showToast)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const [addOpen, setAddOpen] = useState(false)

  if (!playlist) {
    return (
      <div className="page playlist-page">
        <EmptyState
          icon={<ListMusic size={28} />}
          title="Плейлист не найден"
          description="Возможно, он был удалён или ссылка устарела."
          action={
            <button type="button" className="btn btn--primary" onClick={() => navigate('/playlists')}>
              К списку плейлистов
            </button>
          }
        />
      </div>
    )
  }

  const totalDuration = playlist.tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const playingFromHere = Boolean(current && isPlaying && playlist.tracks.some((track) => track.id === current.id))

  const playAll = () => {
    if (playlist.tracks.length === 0) return
    if (playingFromHere) toggle()
    else playQueue(playlist.tracks, 0, playlist.name)
  }

  const shuffle = () => {
    if (playlist.tracks.length === 0) return
    playQueue(playlist.tracks, Math.floor(Math.random() * playlist.tracks.length), playlist.name, { shuffle: true })
  }

  const remove = () => {
    openConfirm({
      title: 'Удалить плейлист?',
      message: `Плейлист «${playlist.name}» и его список треков будут удалены. Сами треки останутся в каталоге и библиотеке.`,
      confirmLabel: 'Удалить',
      danger: true,
      onConfirm: () => {
        deletePlaylist(playlist.id)
        showToast('Плейлист удалён', 'info')
        navigate('/playlists')
      },
    })
  }

  return (
    <div className="page playlist-page collection-page">
      <section className="collection-hero">
        <div className="collection-art">
          <PlaylistCover tracks={playlist.tracks} seed={playlist.name} className="collection-cover" />
        </div>
        <div className="collection-info">
          <div className="page-eyebrow collection-eyebrow">Плейлист · ваша коллекция</div>
          <h1 className="collection-title">{playlist.name}</h1>
          <div className="collection-meta">
            <span>{tracksLabel(playlist.tracks.length)}</span>
            {totalDuration > 0 && (
              <>
                <span className="collection-meta-dot">·</span>
                <span>{formatTotalDuration(totalDuration)}</span>
              </>
            )}
          </div>
          <div className="collection-actions">
            <button type="button" className="btn btn--accent" onClick={playAll} disabled={playlist.tracks.length === 0}>
              {playingFromHere ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="play-offset" />}
              {playingFromHere ? 'Пауза' : 'Слушать'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={shuffle} disabled={playlist.tracks.length === 0}>
              <Shuffle size={16} />
              Перемешать
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setAddOpen(true)}>
              <Plus size={16} />
              Добавить треки
            </button>
            <div className="collection-icon-actions">
              <button
                type="button"
                className="icon-btn icon-btn--bordered"
                onClick={() => openPlaylistDialog({ mode: 'rename', playlist })}
                aria-label="Переименовать плейлист"
                title="Переименовать"
              >
                <Pencil size={16} />
              </button>
              <button type="button" className="icon-btn icon-btn--bordered icon-btn--danger" onClick={remove} aria-label="Удалить плейлист" title="Удалить">
                <Trash size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {playlist.tracks.length === 0 ? (
        <div className="playlist-empty-card">
          <div className="playlist-empty-icon">
            <ListMusic size={26} />
          </div>
          <h2 className="playlist-empty-title">В плейлисте пока пусто</h2>
          <p className="playlist-empty-desc">
            Найдите треки в каталоге и нажмите «⋯» → «Добавить в плейлист». Или добавьте то, что уже есть в «Понравилось» и локальных файлах.
          </p>
          <div className="playlist-empty-actions">
            <button type="button" className="btn btn--primary" onClick={() => navigate('/search')}>
              Найти треки
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setAddOpen(true)}>
              Добавить из библиотеки
            </button>
          </div>
        </div>
      ) : (
        <section className="collection-tracks">
          <TrackList tracks={playlist.tracks} contextLabel={playlist.name} playlistId={playlist.id} />
        </section>
      )}

      {addOpen && <AddFromLibraryModal playlist={playlist} onClose={() => setAddOpen(false)} />}
    </div>
  )
}

function AddFromLibraryModal({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const likes = useLibraryStore((state) => state.likes)
  const localTracks = useLibraryStore((state) => state.localTracks)
  const recent = useLibraryStore((state) => state.recent)
  const addTracksToPlaylist = useLibraryStore((state) => state.addTracksToPlaylist)
  const showToast = useUiStore((state) => state.showToast)

  const candidates = useMemo(() => {
    const map = new Map<string, Track>()
    for (const track of [...likes, ...localTracks, ...recent]) {
      if (!map.has(track.id)) map.set(track.id, track)
    }
    const existing = new Set(playlist.tracks.map((track) => track.id))
    const needle = query.trim().toLowerCase()
    return Array.from(map.values()).filter((track) => {
      if (existing.has(track.id)) return false
      if (!needle) return true
      return `${track.title} ${track.artist} ${track.album || ''}`.toLowerCase().includes(needle)
    })
  }, [likes, localTracks, recent, playlist.tracks, query])

  const add = (track: Track) => {
    const count = addTracksToPlaylist(playlist.id, [track])
    if (count > 0) showToast(`«${track.title}» добавлен в плейлист`, 'success')
  }

  const addVisible = () => {
    const count = addTracksToPlaylist(playlist.id, candidates)
    if (count > 0) showToast(`Добавлено треков: ${count}`, 'success')
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Добавить из библиотеки"
      subtitle="«Понравилось», локальные файлы и недавняя история"
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Готово
          </button>
          <button type="button" className="btn btn--primary" onClick={addVisible} disabled={candidates.length === 0}>
            <Plus size={16} />
            Добавить все ({candidates.length})
          </button>
        </>
      }
    >
      <div className="modal-search">
        <ListMusic size={17} />
        <input
          className="modal-search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Найти в библиотеке…"
          aria-label="Поиск по библиотеке"
          autoFocus
        />
      </div>
      {candidates.length === 0 ? (
        <div className="picker-empty">
          <ListMusic size={22} />
          <div>{query ? 'Ничего не найдено в библиотеке' : 'В библиотеке пока нет треков, которых ещё нет в этом плейлисте'}</div>
        </div>
      ) : (
        <div className="library-picker">
          {candidates.map((track) => (
            <div className="library-picker-row" key={track.id}>
              <Artwork src={track.artwork} alts={track.artworkAlts} alt={track.title} seed={track.title} rounded="sm" className="picker-track-art" />
              <div className="picker-track-main">
                <div className="picker-track-title">{track.title}</div>
                <div className="picker-track-artist">
                  {track.artist}
                  {track.source === 'local' ? ' · локальный файл' : ''}
                </div>
              </div>
              <span className="picker-track-time">{formatTime(track.duration)}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => add(track)}>
                <Plus size={15} />
                Добавить
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
