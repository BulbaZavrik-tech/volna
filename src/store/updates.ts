import { create } from 'zustand'
import { checkForUpdates, downloadWindowsUpdate, UpdateInfo } from '../lib/updates'

interface UpdateStoreState {
  checking: boolean
  checked: boolean
  update: UpdateInfo | null
  error: string | null
  downloading: boolean
  downloaded: boolean
  progress: number
  check: () => Promise<void>
  download: () => Promise<{ ok: boolean; error?: string }>
  resetDownload: () => void
}

export const useUpdateStore = create<UpdateStoreState>()((set, get) => ({
  checking: false,
  checked: false,
  update: null,
  error: null,
  downloading: false,
  downloaded: false,
  progress: 0,
  check: async () => {
    if (get().checking) return
    set({ checking: true, error: null })
    try {
      const result = await checkForUpdates()
      set({ checking: false, checked: true, update: result.update, error: null })
    } catch (error) {
      set({
        checking: false,
        checked: true,
        update: null,
        error: error instanceof Error ? error.message : 'Не удалось проверить обновления',
      })
    }
  },
  download: async () => {
    const update = get().update
    if (!update) return { ok: false, error: 'Нет данных об обновлении' }
    set({ downloading: true, error: null, progress: 0, downloaded: false })
    const result = await downloadWindowsUpdate(update)
    if (result.ok) {
      set({ downloading: false, downloaded: true, progress: 100 })
    } else {
      set({ downloading: false, error: result.error || 'Не удалось скачать обновление' })
    }
    return result
  },
  resetDownload: () => set({ downloading: false, downloaded: false, progress: 0 }),
}))
