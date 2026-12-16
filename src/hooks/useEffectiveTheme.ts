import { useEffect, useState } from 'react'
import { useSettingsStore } from '../store/settings'

export function useEffectiveTheme(): 'dark' | 'light' {
  const theme = useSettingsStore((state) => state.theme)
  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    if (!window.matchMedia) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [])

  if (theme === 'system') return systemDark ? 'dark' : 'light'
  return theme
}
