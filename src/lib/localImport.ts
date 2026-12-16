import jsmediatags from 'jsmediatags'
import { localBlobs } from './db'
import { hashString, safeError, titleFromFilename, uid } from './format'
import { isElectron } from './platform'
import { useLibraryStore } from '../store/library'
import { useUiStore } from '../store/ui'
import type { ScanResult, Track } from '../types'

const AUDIO_EXTENSIONS = ['mp3', 'flac', 'm4a', 'm4b', 'aac', 'ogg', 'opus', 'wav', 'webm']
const blobUrls = new Map<string, string>()
let tempProbeUrls: string[] = []

export function isAudioFileName(name: string, mime?: string): boolean {
  if (mime && mime.startsWith('audio/')) return true
  const ext = name.toLowerCase().split('.').pop() || ''
  return AUDIO_EXTENSIONS.includes(ext)
}

function extensionOf(name: string): string {
  return (name.toLowerCase().split('.').pop() || '').replace(/[^a-z0-9]/g, '')
}

export async function resolveLocalTrackUrl(track: Track): Promise<string> {
  if (isElectron) {
    if (!track.path) throw new Error('У трека нет пути к файлу')
    return `volna-media://media?path=${encodeURIComponent(track.path)}`
  }
  const cached = blobUrls.get(track.id)
  if (cached) return cached
  const blob = await localBlobs.get(track.id)
  if (!blob) throw new Error('Файл не найден в памяти приложения — импортируйте его заново')
  const url = URL.createObjectURL(blob)
  blobUrls.set(track.id, url)
  return url
}

export async function deleteLocalBlobs(ids: string[]): Promise<void> {
  for (const id of ids) {
    const url = blobUrls.get(id)
    if (url) {
      URL.revokeObjectURL(url)
      blobUrls.delete(id)
    }
    try {
      await localBlobs.delete(id)
    } catch {
      /* ignore */
    }
  }
}

export async function clearAllLocalBlobs(): Promise<void> {
  for (const url of blobUrls.values()) URL.revokeObjectURL(url)
  blobUrls.clear()
  try {
    await localBlobs.clear()
  } catch {
    /* ignore */
  }
}

/** Удаляет локальные треки из библиотеки (и из памяти приложения на Android/в вебе). */
export async function removeLocalTracksFromLibrary(ids: string[]): Promise<void> {
  if (!isElectron) await deleteLocalBlobs(ids)
  useLibraryStore.getState().removeLocalTracks(ids)
}

async function clearAllLocal(): Promise<void> {
  await clearAllLocalBlobs()
  useLibraryStore.getState().clearLocalLibrary()
}

export async function clearLocalLibrary(): Promise<void> {
  await clearAllLocal()
  if (isElectron && window.volna) {
    try {
      await window.volna.watchFolders([])
    } catch {
      /* ignore */
    }
  }
}

interface ParsedTags {
  title?: string
  artist?: string
  album?: string
  genre?: string
  year?: string
  picture?: { format?: string; data?: number[] | Uint8Array }
}

function readTags(file: File): Promise<ParsedTags> {
  return new Promise((resolve) => {
    try {
      jsmediatags.read(file, {
        onSuccess: (result) => resolve((result.tags ?? {}) as ParsedTags),
        onError: () => resolve({}),
      })
    } catch {
      resolve({})
    }
  })
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Не удалось прочитать обложку'))
    image.src = src
  })
}

async function pictureToCover(picture: ParsedTags['picture']): Promise<string | undefined> {
  if (!picture?.data) return undefined
  try {
    const bytes = picture.data instanceof Uint8Array ? picture.data : Uint8Array.from(picture.data)
    if (bytes.length === 0) return undefined
    const mime = picture.format || 'image/jpeg'
    const source = `data:${mime};base64,${bytesToBase64(bytes)}`
    const image = await loadImage(source)
    const max = 320
    const scale = Math.min(1, max / Math.max(image.naturalWidth || max, image.naturalHeight || max))
    const width = Math.max(1, Math.round((image.naturalWidth || max) * scale))
    const height = Math.max(1, Math.round((image.naturalHeight || max) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.drawImage(image, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.78)
  } catch {
    return undefined
  }
}

function probeDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio()
    let settled = false
    const finish = (value: number) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      audio.removeAttribute('src')
      audio.load()
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(0), 6000)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      const d = audio.duration
      finish(Number.isFinite(d) && d > 0 && d < 24 * 3600 ? d : 0)
    }
    audio.onerror = () => finish(0)
    audio.src = url
  })
}

/**
 * Импорт файлов в память приложения (Android, веб-превью).
 * Метаданные читаются jsmediatags, аудио сохраняется как Blob в IndexedDB.
 */
export async function importLocalFiles(files: File[]): Promise<{ tracks: Track[]; failed: number }> {
  const audioFiles = files.filter((file) => isAudioFileName(file.name, file.type))
  const text = audioFiles.length === 1 ? audioFiles[0].name : `${audioFiles.length} файлов`
  useUiStore.getState().setScan({ active: true, done: 0, total: audioFiles.length, label: 'Импорт: ' + text })
  const imported: Track[] = []
  let failed = 0
  try {
    for (let i = 0; i < audioFiles.length; i += 1) {
      const file = audioFiles[i]
      useUiStore.getState().setScan({ active: true, done: i, total: audioFiles.length, label: 'Импорт: ' + file.name })
      try {
        const tags = await readTags(file)
        const fingerprint = `${file.name}|${file.size}|${file.lastModified}`
        const hash = (hashString(fingerprint).toString(16).padStart(8, '0') + hashString(fingerprint + '|v').toString(16).padStart(8, '0')).slice(0, 16)
        const id = `local:${hash}`
        try {
          await localBlobs.put(id, file)
        } catch {
          throw new Error('Не удалось сохранить файл в память приложения')
        }
        let duration = 0
        const probeUrl = URL.createObjectURL(file)
        tempProbeUrls.push(probeUrl)
        try {
          duration = await probeDuration(probeUrl)
        } finally {
          URL.revokeObjectURL(probeUrl)
          tempProbeUrls = tempProbeUrls.filter((url) => url !== probeUrl)
        }
        const cover = tags.picture ? await pictureToCover(tags.picture) : undefined
        const yearNumber = tags.year ? Number.parseInt(tags.year, 10) : NaN
        const title = (tags.title || '').trim() || titleFromFilename(file.name)
        imported.push({
          id,
          source: 'local',
          sourceId: hash,
          title,
          artist: (tags.artist || '').trim() || 'Неизвестный исполнитель',
          album: (tags.album || '').trim() || undefined,
          genre: (tags.genre || '').trim() || undefined,
          year: Number.isFinite(yearNumber) && yearNumber > 1000 ? yearNumber : undefined,
          duration,
          artwork: cover,
          addedAt: Date.now(),
          fileName: file.name,
          fileSize: file.size,
        })
        useUiStore.getState().setScan({ active: true, done: i + 1, total: audioFiles.length, label: 'Импорт: ' + file.name })
      } catch {
        failed += 1
      }
    }
    if (imported.length > 0) useLibraryStore.getState().addLocalTracks(imported)
  } finally {
    useUiStore.getState().setScan({ active: false, done: 0, total: 0, label: '' })
  }
  return { tracks: imported, failed }
}

/** Выбор папки на Windows: диалог → сканирование → объединение с уже известными треками. */
export async function pickElectronFolder(): Promise<{ added: number; total: number } | null> {
  const bridge = window.volna
  if (!bridge?.isElectron) return null
  const ui = useUiStore.getState()
  ui.setScan({ active: true, done: 0, total: 0, label: 'Сканирование папки' })
  try {
    const result = await bridge.pickFolder()
    if (!result) return null
    return applyElectronScanResult(result, { merge: true, picked: true })
  } catch (error) {
    useUiStore.getState().showToast('Не удалось просканировать папку: ' + safeError(error), 'error')
    return null
  } finally {
    useUiStore.getState().setScan({ active: false, done: 0, total: 0, label: '' })
  }
}

function applyElectronScanResult(
  result: ScanResult,
  opts: { merge?: boolean; picked?: boolean; dropped?: string[]; quiet?: boolean },
): { added: number; total: number } {
  const state = useLibraryStore.getState()
  const beforeIds = new Set(state.localTracks.map((track) => track.id))
  if (opts.merge) {
    const incomingIds = new Set(result.tracks.map((track) => track.id))
    const merged = [...result.tracks, ...state.localTracks.filter((track) => !incomingIds.has(track.id))]
    const folders = Array.from(new Set([...state.localFolders, ...result.folders]))
    state.setLocalTracks(merged, folders)
    void window.volna?.watchFolders(folders)
  } else {
    state.setLocalTracks(result.tracks, state.localFolders)
  }
  const after = useLibraryStore.getState().localTracks
  const added = after.filter((track) => !beforeIds.has(track.id)).length
  const removed = [...beforeIds].filter((id) => !after.some((track) => track.id === id)).length
  if (!opts.quiet) {
    const ui = useUiStore.getState()
    if (opts.picked) ui.showToast(`Папка добавлена: ${added > 0 ? `+${added} ${added === 1 ? 'трек' : 'треков'}` : 'новых треков нет'}`, 'success')
    else if (added > 0) ui.showToast(`Новые треки: +${added}`, 'success')
    else if (removed > 0) ui.showToast(`Удалено из библиотеки: ${removed}`, 'info')
    else ui.showToast('Библиотека обновлена', 'info')
  }
  return { added, total: after.length }
}

/** Пересканировать все сохранённые папки (Windows). */
export async function rescanElectronFolders(opts?: { quiet?: boolean }): Promise<void> {
  const bridge = window.volna
  if (!bridge?.isElectron) return
  const folders = useLibraryStore.getState().localFolders
  if (folders.length === 0) {
    if (!opts?.quiet) useUiStore.getState().showToast('Сначала добавьте папку с музыкой', 'info')
    return
  }
  useUiStore.getState().setScan({ active: true, done: 0, total: 0, label: 'Сканирование папок' })
  try {
    const result = await bridge.scanFolders(folders)
    applyElectronScanResult(result, { merge: false, quiet: opts?.quiet })
  } catch (error) {
    if (!opts?.quiet) useUiStore.getState().showToast('Ошибка сканирования: ' + safeError(error), 'error')
  } finally {
    useUiStore.getState().setScan({ active: false, done: 0, total: 0, label: '' })
  }
}

/** Добавить перетащенные на окно файлы/папки (Windows). */
export async function importDroppedPaths(paths: string[]): Promise<void> {
  const bridge = window.volna
  if (!bridge?.isElectron) return
  if (paths.length === 0) return
  useUiStore.getState().setScan({ active: true, done: 0, total: 0, label: 'Сканирование' })
  try {
    const result = await bridge.scanPaths(paths)
    if (result.tracks.length === 0 && result.folders.length === 0) {
      useUiStore.getState().showToast('В этих файлах не найдено аудио', 'info')
      return
    }
    applyElectronScanResult(result, { merge: true, quiet: false })
  } catch (error) {
    useUiStore.getState().showToast('Не удалось добавить файлы: ' + safeError(error), 'error')
  } finally {
    useUiStore.getState().setScan({ active: false, done: 0, total: 0, label: '' })
  }
}

/** Убрать папку из библиотеки (файлы на диске не трогаем). */
export async function removeElectronFolder(folder: string): Promise<void> {
  const bridge = window.volna
  if (!bridge?.isElectron) return
  useLibraryStore.getState().removeLocalFolder(folder)
  const remaining = useLibraryStore.getState().localFolders
  try {
    await bridge.watchFolders(remaining)
  } catch {
    /* ignore */
  }
  useUiStore.getState().showToast('Папка убрана из библиотеки', 'info')
}

export { clearAllLocal }
