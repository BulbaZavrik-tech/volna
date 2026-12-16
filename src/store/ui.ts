import { create } from 'zustand'
import type { Playlist, Track } from '../types'

export type ToastKind = 'info' | 'success' | 'error'

export interface ToastState {
  id: number
  message: string
  kind: ToastKind
}

export interface ContextMenuState {
  x: number
  y: number
  track: Track
  playlistId?: string
  fromQueue?: boolean
}

export type PlaylistDialogState =
  | { mode: 'create' }
  | { mode: 'add'; track: Track }
  | { mode: 'rename'; playlist: Playlist }
  | null

export interface ConfirmState {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
}

interface UiState {
  toast: ToastState | null
  showToast: (message: string, kind?: ToastKind) => void
  dismissToast: () => void
  contextMenu: ContextMenuState | null
  openContextMenu: (x: number, y: number, track: Track, opts?: { playlistId?: string }) => void
  closeContextMenu: () => void
  playlistDialog: PlaylistDialogState
  openPlaylistDialog: (dialog: PlaylistDialogState) => void
  closePlaylistDialog: () => void
  confirm: ConfirmState | null
  openConfirm: (confirm: ConfirmState) => void
  closeConfirm: () => void
  scan: { active: boolean; done: number; total: number; label: string }
  setScan: (patch: Partial<UiState['scan']>) => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null
let toastSeq = 0

export const useUiStore = create<UiState>()((set) => ({
  toast: null,
  showToast: (message, kind = 'info') => {
    if (toastTimer) clearTimeout(toastTimer)
    const id = ++toastSeq
    set({ toast: { id, message, kind } })
    toastTimer = setTimeout(() => {
      const current = useUiStore.getState().toast
      if (current?.id === id) set({ toast: null })
    }, kind === 'error' ? 4200 : 2600)
  },
  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: null })
  },
  contextMenu: null,
  openContextMenu: (x, y, track, opts) => set({ contextMenu: { x, y, track, playlistId: opts?.playlistId } }),
  closeContextMenu: () => set({ contextMenu: null }),
  playlistDialog: null,
  openPlaylistDialog: (playlistDialog) => set({ playlistDialog }),
  closePlaylistDialog: () => set({ playlistDialog: null }),
  confirm: null,
  openConfirm: (confirm) => set({ confirm }),
  closeConfirm: () => set({ confirm: null }),
  scan: { active: false, done: 0, total: 0, label: '' },
  setScan: (patch) => set((state) => ({ scan: { ...state.scan, ...patch } })),
}))
