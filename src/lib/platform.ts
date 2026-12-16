import { Capacitor } from '@capacitor/core'

export const isElectron = typeof window !== 'undefined' && Boolean(window.volna?.isElectron)

export type RuntimePlatform = 'electron' | 'android' | 'web'

export function runtimePlatform(): RuntimePlatform {
  if (isElectron) return 'electron'
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') return 'android'
  return 'web'
}

export function runtimeLabel(): string {
  const p = runtimePlatform()
  if (p === 'electron') return 'Windows'
  if (p === 'android') return 'Android'
  return 'Веб-версия'
}
