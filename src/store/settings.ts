import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AccentName, ThemeMode } from '../types'

interface SettingsState {
  theme: ThemeMode
  accent: AccentName
  /** Автоматически пересканировать локальные папки при запуске и изменениях */
  autoScan: boolean
  /** Проверять обновления при запуске */
  autoUpdateCheck: boolean
  setTheme: (theme: ThemeMode) => void
  setAccent: (accent: AccentName) => void
  setAutoScan: (value: boolean) => void
  setAutoUpdateCheck: (value: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      accent: 'coral',
      autoScan: true,
      autoUpdateCheck: true,
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setAutoScan: (autoScan) => set({ autoScan }),
      setAutoUpdateCheck: (autoUpdateCheck) => set({ autoUpdateCheck }),
    }),
    {
      name: 'volna-settings',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
)

export const ACCENTS: { id: AccentName; label: string; colors: [string, string] }[] = [
  { id: 'coral', label: 'Коралл', colors: ['#FF6B57', '#FF3D81'] },
  { id: 'violet', label: 'Аметист', colors: ['#A78BFA', '#F472B6'] },
  { id: 'ocean', label: 'Океан', colors: ['#38BDF8', '#2DD4BF'] },
  { id: 'lime', label: 'Лайм', colors: ['#C4F250', '#7CE577'] },
]
