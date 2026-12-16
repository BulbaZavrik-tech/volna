import { ListMusic, Pencil, Plus, Trash } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PlaylistCard } from '../components/PlaylistCard'
import { formatTotalDuration, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { useUiStore } from '../store/ui'
import type { Playlist } from '../types'

export function PlaylistsPage() {
  const playlists = useLibraryStore((state) => state.playlists)
  const deletePlaylist = useLibraryStore((state) => state.deletePlaylist)
  const openPlaylistDialog = useUiStore((state) => state.openPlaylistDialog)
  const openConfirm = useUiStore((state) => state.openConfirm)
  const showToast = useUiStore((state) => state.showToast)

  const remove = (playlist: Playlist) => {
    openConfirm({
      title: 'Удалить плейлист?',
      message: `Плейлист «${playlist.name}» и его список треков будут удалены. Сами треки останутся в каталоге и библиотеке.`,
      confirmLabel: 'Удалить',
      danger: true,
      onConfirm: () => {
        deletePlaylist(playlist.id)
        showToast('Плейлист удалён', 'info')
      },
    })
  }

  return (
    <div className="page playlists-page">
      <header className="page-head page-head--row">
        <div>
          <p className="page-eyebrow">Ваша коллекция</p>
          <h1 className="page-title">Плейлисты</h1>
          <p className="page-sub">Соберите музыку под настроение — из онлайн-каталога и локальных файлов.</p>
        </div>
        <button type="button" className="btn btn--primary page-head-action" onClick={() => openPlaylistDialog({ mode: 'create' })}>
          <Plus size={17} />
          Новый плейлист
        </button>
      </header>

      {playlists.length === 0 ? (
        <EmptyState
          icon={<ListMusic size={28} />}
          title="Соберите первый плейлист"
          description="Добавляйте треки из поиска, обзора или локальной библиотеки — просто нажмите «⋯» у трека и выберите «Добавить в плейлист»."
          action={
            <button type="button" className="btn btn--primary" onClick={() => openPlaylistDialog({ mode: 'create' })}>
              <Plus size={17} />
              Создать плейлист
            </button>
          }
        />
      ) : (
        <div className="playlists-grid">
          <button type="button" className="create-playlist-card" onClick={() => openPlaylistDialog({ mode: 'create' })}>
            <span className="create-playlist-plus">
              <Plus size={26} />
            </span>
            <span className="create-playlist-title">Новый плейлист</span>
            <span className="create-playlist-sub">Соберите свою подборку</span>
          </button>
          {playlists.map((playlist) => {
            const duration = playlist.tracks.reduce((sum, track) => sum + (track.duration || 0), 0)
            const subtitle = `${tracksLabel(playlist.tracks.length)}${duration > 0 ? ` · ${formatTotalDuration(duration)}` : ''}`
            return (
              <PlaylistCard
                key={playlist.id}
                to={`/playlist/${playlist.id}`}
                title={playlist.name}
                subtitle={subtitle}
                tracks={playlist.tracks}
                seed={playlist.name}
                actions={
                  <>
                    <button
                      type="button"
                      className="pc-action-btn"
                      onClick={() => openPlaylistDialog({ mode: 'rename', playlist })}
                      aria-label={`Переименовать плейлист «${playlist.name}»`}
                      title="Переименовать"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="pc-action-btn pc-action-btn--danger"
                      onClick={() => remove(playlist)}
                      aria-label={`Удалить плейлист «${playlist.name}»`}
                      title="Удалить"
                    >
                      <Trash size={15} />
                    </button>
                  </>
                }
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
