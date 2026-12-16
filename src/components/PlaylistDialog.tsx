import { Check, ListMusic, Plus } from 'lucide-react'
import { FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'
import { useUiStore } from '../store/ui'
import { Artwork } from './Artwork'
import { Modal } from './Modal'
import { PlaylistCover } from './PlaylistCover'

export function PlaylistDialog() {
  const dialog = useUiStore((state) => state.playlistDialog)
  const close = useUiStore((state) => state.closePlaylistDialog)
  const showToast = useUiStore((state) => state.showToast)
  const playlists = useLibraryStore((state) => state.playlists)
  const createPlaylist = useLibraryStore((state) => state.createPlaylist)
  const renamePlaylist = useLibraryStore((state) => state.renamePlaylist)
  const addToPlaylist = useLibraryStore((state) => state.addToPlaylist)
  const navigate = useNavigate()
  const [name, setName] = useState('')

  useEffect(() => {
    if (!dialog) return
    setName(dialog.mode === 'rename' ? dialog.playlist.name : '')
  }, [dialog])

  if (!dialog) return null

  if (dialog.mode === 'rename') {
    const submit = (event: FormEvent) => {
      event.preventDefault()
      const clean = name.trim()
      if (!clean) return
      renamePlaylist(dialog.playlist.id, clean)
      showToast('Плейлист переименован', 'success')
      close()
    }
    return (
      <Modal open onClose={close} title="Переименовать плейлист" size="sm">
        <form onSubmit={submit} className="modal-form">
          <label className="field-label" htmlFor="rename-playlist-input">
            Название
          </label>
          <input
            id="rename-playlist-input"
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoFocus
            placeholder="Например, «Вечерний драйв»"
          />
          <div className="modal-actions">
            <button type="button" className="btn btn--ghost" onClick={close}>
              Отмена
            </button>
            <button type="submit" className="btn btn--primary" disabled={!name.trim()}>
              Сохранить
            </button>
          </div>
        </form>
      </Modal>
    )
  }

  if (dialog.mode === 'create') {
    const submit = (event: FormEvent) => {
      event.preventDefault()
      const id = createPlaylist(name)
      showToast('Плейлист создан', 'success')
      close()
      navigate(`/playlist/${id}`)
    }
    return (
      <Modal
        open
        onClose={close}
        title="Новый плейлист"
        subtitle="Соберите треки под настроение — из каталога и локальных файлов."
        size="sm"
      >
        <form onSubmit={submit} className="modal-form">
          <label className="field-label" htmlFor="create-playlist-input">
            Название
          </label>
          <input
            id="create-playlist-input"
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoFocus
            placeholder="Например, «Ночная поездка»"
          />
          <div className="modal-actions">
            <button type="button" className="btn btn--ghost" onClick={close}>
              Отмена
            </button>
            <button type="submit" className="btn btn--primary" disabled={!name.trim()}>
              Создать плейлист
            </button>
          </div>
        </form>
      </Modal>
    )
  }

  // dialog.mode === 'add'
  const { track } = dialog
  const addExisting = (playlistId: string, playlistName: string) => {
    const added = addToPlaylist(playlistId, track)
    if (added) {
      showToast(`Добавлено в «${playlistName}»`, 'success')
      close()
    } else {
      showToast('Трек уже есть в этом плейлисте', 'info')
    }
  }
  const createAndAdd = (event: FormEvent) => {
    event.preventDefault()
    const clean = name.trim()
    if (!clean) return
    createPlaylist(clean, [track])
    showToast(`Создан плейлист «${clean}»`, 'success')
    close()
  }

  return (
    <Modal open onClose={close} title="Добавить в плейлист" subtitle="Выберите существующий или создайте новый." size="md">
      <div className="add-to-playlist-track">
        <Artwork src={track.artwork} alts={track.artworkAlts} alt={track.title} seed={track.title} rounded="sm" className="add-track-art" />
        <div className="add-track-meta">
          <div className="add-track-title">{track.title}</div>
          <div className="add-track-artist">{track.artist}</div>
        </div>
      </div>

      {playlists.length > 0 && (
        <div className="playlist-picker">
          {playlists.map((playlist) => {
            const contains = playlist.tracks.some((item) => item.id === track.id)
            return (
              <button
                key={playlist.id}
                type="button"
                className={`playlist-picker-row${contains ? ' is-added' : ''}`}
                onClick={() => addExisting(playlist.id, playlist.name)}
                disabled={contains}
              >
                <PlaylistCover tracks={playlist.tracks} seed={playlist.name} className="picker-cover" />
                <span className="picker-meta">
                  <span className="picker-name">{playlist.name}</span>
                  <span className="picker-count">{tracksLabel(playlist.tracks.length)}</span>
                </span>
                {contains ? <Check size={18} className="picker-check" /> : <Plus size={18} className="picker-plus" />}
              </button>
            )
          })}
        </div>
      )}

      <form className="new-playlist-inline" onSubmit={createAndAdd}>
        <div className="new-playlist-label">
          <ListMusic size={16} />
          <span>Новый плейлист</span>
        </div>
        <div className="new-playlist-row">
          <input
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="Название плейлиста"
            aria-label="Название нового плейлиста"
          />
          <button type="submit" className="btn btn--primary" disabled={!name.trim()}>
            Создать и добавить
          </button>
        </div>
      </form>
    </Modal>
  )
}
