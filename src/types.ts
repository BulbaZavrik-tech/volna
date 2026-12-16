export type TrackSource = 'audius' | 'local'

export interface Track {
  /** Глобально уникальный id: `audius:<id>` или `local:<hash>` */
  id: string
  source: TrackSource
  /** id внутри источника (Audius track id / локальный хеш) */
  sourceId: string
  title: string
  artist: string
  artistId?: string
  artistHandle?: string
  artistAvatar?: string
  album?: string
  genre?: string
  /** Длительность в секундах */
  duration: number
  artwork?: string
  /** Запасные зеркала обложки (Audius раздаёт контент с нескольких узлов). */
  artworkAlts?: string[]
  releaseDate?: string
  addedAt: number
  playCount?: number
  /** Только для локальных файлов на Windows */
  path?: string
  fileName?: string
  fileSize?: number
  year?: number
}

export interface Artist {
  id: string
  name: string
  handle?: string
  avatar?: string
  cover?: string
  followers?: number
  trackCount?: number
  verified?: boolean
  bio?: string
  /** Локальный артист, собранный из файлов, а не из Audius */
  isLocal?: boolean
}

export interface Collection {
  id: string
  title: string
  description?: string
  artwork?: string
  artistName?: string
  artistId?: string
  artistHandle?: string
  trackCount: number
  isAlbum?: boolean
}

export interface Playlist {
  id: string
  name: string
  description?: string
  tracks: Track[]
  createdAt: number
  updatedAt: number
}

export type RepeatMode = 'off' | 'all' | 'one'

export type ThemeMode = 'system' | 'dark' | 'light'
export type AccentName = 'coral' | 'violet' | 'ocean' | 'lime'

export interface ScanResult {
  tracks: Track[]
  folders: string[]
  errors: string[]
}

export interface ScanProgress {
  done: number
  total: number
  current?: string
}

export interface UpdateProgress {
  received: number
  total: number
  percent: number
}

export interface AppInfo {
  version: string
  platform: string
  isPackaged: boolean
  userData: string
}

export interface VolnaBridge {
  isElectron: true
  platform: string
  minimize: () => Promise<void>
  toggleMaximize: () => Promise<boolean>
  close: () => Promise<void>
  isMaximized: () => Promise<boolean>
  onMaximizedChange: (cb: (maximized: boolean) => void) => () => void
  getAppInfo: () => Promise<AppInfo>
  pickFolder: () => Promise<ScanResult | null>
  scanFolders: (folders: string[]) => Promise<ScanResult>
  scanPaths: (paths: string[]) => Promise<ScanResult>
  watchFolders: (folders: string[]) => Promise<void>
  onScanProgress: (cb: (progress: ScanProgress) => void) => () => void
  onLocalChanged: (cb: () => void) => () => void
  pathForFile: (file: File) => string
  downloadUpdate: (url: string, fileName: string) => Promise<{ ok: boolean; path?: string; error?: string }>
  onUpdateProgress: (cb: (progress: UpdateProgress) => void) => () => void
  openExternal: (url: string) => Promise<void>
}

declare global {
  interface Window {
    volna?: VolnaBridge
  }
}

export {}
