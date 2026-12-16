import { Check, Copy, Heart, ListMusic, ListPlus, Play, Plus, UserRound } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { artistKeyFromTrack, useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useIsLiked } from '../store/selectors'
import { useUiStore } from '../store/ui'

export function ContextMenu() {
  const menu = useUiStore((state) => state.contextMenu)
  const close = useUiStore((state) => state.closeContextMenu)
  const openPlaylistDialog = useUiStore((state) => state.openPlaylistDialog)
  const showToast = useUiStore((state) => state.showToast)
  const liked = useIsLiked(menu?.track.id ?? '')
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) {
      setPosition(null)
      return
    }
    const rect = menuRef.current.getBoundingClientRect()
    const padding = 8
    setPosition({
      left: Math.max(padding, Math.min(menu.x, window.innerWidth - rect.width - padding)),
      top: Math.max(padding, Math.min(menu.y, window.innerHeight - rect.height - padding)),
    })
  }, [menu])

  useEffect(() => {
    if (!menu) return
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return
      close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onScroll = () => close()
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onScroll)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [menu, close])

  if (!menu) return null
  const { track, playlistId } = menu
  const player = usePlayerStore.getState()
  const library = useLibraryStore.getState()

  const run = (action: () => void) => {
    action()
    close()
  }

  const like = () => {
    const nowLiked = library.toggleLike(track)
    showToast(nowLiked ? 'Добавлено в «Понравилось»' : 'Убрано из «Понравилось»', 'success')
  }

  const copyTitle = async () => {
    try {
      await navigator.clipboard.writeText(`${track.title} — ${track.artist}`)
      showToast('Название скопировано', 'success')
    } catch {
      showToast('Не удалось скопировать название', 'error')
    }
  }

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      aria-label="Действия с треком"
      style={{
        left: position?.left ?? menu.x,
        top: position?.top ?? menu.y,
        visibility: position ? 'visible' : 'hidden',
      }}
    >
      <div className="context-track">
        <div className="context-track-title">{track.title}</div>
        <div className="context-track-artist">{track.artist}</div>
      </div>
      <div className="context-divider" />
      <button type="button" className="context-item" role="menuitem" onClick={() => run(() => player.playTrack(track, 'Из меню'))}>
        <Play size={16} />
        <span>Слушать</span>
      </button>
      <button type="button" className="context-item" role="menuitem" onClick={() => run(() => { player.playNext(track); showToast('Трек зазвучит следующим', 'success') })}>
        <ListPlus size={16} />
        <span>Играть следующим</span>
      </button>
      <button type="button" className="context-item" role="menuitem" onClick={() => run(() => { player.addToQueue(track); showToast('Добавлено в очередь', 'success') })}>
        <ListMusic size={16} />
        <span>В очередь</span>
      </button>
      <div className="context-divider" />
      <button type="button" className="context-item" role="menuitem" onClick={() => run(() => openPlaylistDialog({ mode: 'add', track }))}>
        <Plus size={16} />
        <span>Добавить в плейлист…</span>
      </button>
      {playlistId && (
        <button
          type="button"
          className="context-item"
          role="menuitem"
          onClick={() =>
            run(() => {
              library.removeFromPlaylist(playlistId, track.id)
              showToast('Трек убран из плейлиста', 'info')
            })
          }
        >
          <XIcon />
          <span>Убрать из плейлиста</span>
        </button>
      )}
      <button type="button" className="context-item" role="menuitem" onClick={() => run(like)}>
        {liked ? <Check size={16} /> : <Heart size={16} />}
        <span>{liked ? 'Убрать из «Понравилось»' : 'В «Понравилось»'}</span>
      </button>
      <button
        type="button"
        className="context-item"
        role="menuitem"
        onClick={() =>
          run(() => {
            navigate(`/artist/${encodeURIComponent(artistKeyFromTrack(track))}`)
          })
        }
      >
        <UserRound size={16} />
        <span>К исполнителю</span>
      </button>
      <div className="context-divider" />
      <button type="button" className="context-item" role="menuitem" onClick={() => run(() => void copyTitle())}>
        <Copy size={16} />
        <span>Скопировать название</span>
      </button>
    </div>,
    document.body,
  )
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
