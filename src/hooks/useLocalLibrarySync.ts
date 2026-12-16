import { useEffect } from 'react'
import { useLibraryStore } from '../store/library'
import { useSettingsStore } from '../store/settings'
import { useUiStore } from '../store/ui'
import { isElectron } from '../lib/platform'
import { rescanElectronFolders } from '../lib/localImport'

/**
 * Windows: следит за папками локальной библиотеки, обновляет прогресс сканирования,
 * автоматически пересканирует папки при запуске и изменениях.
 */
export function useLocalLibrarySync(): void {
  const folders = useLibraryStore((state) => state.localFolders)

  useEffect(() => {
    if (!isElectron || !window.volna) return
    const bridge = window.volna
    const offProgress = bridge.onScanProgress((progress) => {
      useUiStore.getState().setScan({ active: true, done: progress.done, total: progress.total })
    })
    let timer: ReturnType<typeof setTimeout> | null = null
    const offChanged = bridge.onLocalChanged(() => {
      if (!useSettingsStore.getState().autoScan) return
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        const currentFolders = useLibraryStore.getState().localFolders
        if (currentFolders.length > 0) void rescanElectronFolders({ quiet: true })
      }, 1200)
    })
    return () => {
      offProgress()
      offChanged()
      if (timer) clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!isElectron || !window.volna) return
    void window.volna.watchFolders(folders).catch(() => undefined)
  }, [folders])

  useEffect(() => {
    if (!isElectron || !window.volna) return
    const initialFolders = useLibraryStore.getState().localFolders
    if (useSettingsStore.getState().autoScan && initialFolders.length > 0) {
      void rescanElectronFolders({ quiet: true })
    }
    // Автосканирование запускаем один раз при старте приложения.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
