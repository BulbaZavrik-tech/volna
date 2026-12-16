import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { GITHUB_REPO } from '../lib/updates'
import { isElectron } from '../lib/platform'
import { usePlayerStore } from '../store/player'
import { useSettingsStore } from '../store/settings'
import { useUiStore } from '../store/ui'
import { useUpdateStore } from '../store/updates'

/** Горячие клавиши: Space — плей/пауза, стрелки — перемотка на 5 секунд. */
export function useGlobalShortcuts(): void {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.closest('input, textarea, select, [contenteditable="true"]') || target.closest('button, a'))) return
      const ui = useUiStore.getState()
      if (ui.playlistDialog || ui.confirm || ui.contextMenu) return
      const player = usePlayerStore.getState()
      if (player.order.length === 0) return
      if (event.code === 'Space') {
        event.preventDefault()
        player.toggle()
      } else if (event.key === 'ArrowRight') {
        if (!player.expanded) return
        event.preventDefault()
        player.seek(player.currentTime + 5)
      } else if (event.key === 'ArrowLeft') {
        if (!player.expanded) return
        event.preventDefault()
        player.seek(player.currentTime - 5)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
}

/** Android: аппаратная кнопка «Назад» закрывает оверлеи, затем листает историю. */
export function useAndroidBackButton(): void {
  const navigate = useNavigate()
  useEffect(() => {
    let disposed = false
    let remove: (() => void) | undefined
    void (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core')
        if (!Capacitor.isNativePlatform()) return
        const { App } = await import('@capacitor/app')
        const handle = await App.addListener('backButton', ({ canGoBack }) => {
          const player = usePlayerStore.getState()
          const ui = useUiStore.getState()
          if (ui.playlistDialog) return ui.closePlaylistDialog()
          if (ui.confirm) return ui.closeConfirm()
          if (ui.contextMenu) return ui.closeContextMenu()
          if (player.queueOpen) return player.setQueueOpen(false)
          if (player.expanded) return player.setExpanded(false)
          if (canGoBack && window.history.length > 1) navigate(-1)
          else void App.exitApp()
        })
        if (disposed) void handle.remove()
        else remove = () => void handle.remove()
      } catch {
        /* веб-среда */
      }
    })()
    return () => {
      disposed = true
      remove?.()
    }
  }, [navigate])
}

/** Проверка обновлений при запуске (если репозиторий известен) и прогресс загрузки. */
export function useUpdateLifecycle(): void {
  useEffect(() => {
    if (isElectron && window.volna) {
      const off = window.volna.onUpdateProgress((progress) => {
        useUpdateStore.setState({ progress: Math.round(progress.percent || 0) })
      })
      return off
    }
  }, [])

  useEffect(() => {
    if (!GITHUB_REPO) return
    if (!useSettingsStore.getState().autoUpdateCheck) return
    let cancelled = false
    const timer = setTimeout(() => {
      void useUpdateStore
        .getState()
        .check()
        .then(() => {
          if (cancelled) return
          const { update } = useUpdateStore.getState()
          if (update) {
            useUiStore.getState().showToast(`Доступно обновление ${update.version} — Настройки → Обновления`, 'info')
          }
        })
    }, 3000)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])
}
