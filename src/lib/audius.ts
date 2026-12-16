import type { Artist, Collection, Track } from '../types'

export const AUDIUS_APP_NAME = 'Volna'
export const AUDIUS_SITE = 'https://audius.co'
const API_BASE = 'https://api.audius.co/v1'
const CACHE_PREFIX = 'volna:catalog:'
const TRENDING_TTL = 10 * 60 * 1000
const SEARCH_TTL = 5 * 60 * 1000
const DETAIL_TTL = 10 * 60 * 1000

// Audius возвращает очень подробные объекты; работаем с ними через структурный тип.
type Raw = Record<string, any>

interface ApiOptions {
  signal?: AbortSignal
  force?: boolean
}

function pickArtwork(raw: Raw, preferred = '480x480'): string | undefined {
  const art = raw?.artwork
  if (!art || typeof art !== 'object') return undefined
  return art[preferred] || art['1000x1000'] || art['480x480'] || art['150x150'] || undefined
}

/** Собирает запасные URL обложки на зеркалах Audius: тот же путь, другой хост. */
function buildArtAlternatives(raw: Raw, primary: string | undefined): string[] | undefined {
  if (!primary) return undefined
  const mirrors: unknown = raw?.artwork?.mirrors
  if (!Array.isArray(mirrors) || mirrors.length === 0) return undefined
  let pathname = ''
  try {
    pathname = new URL(primary).pathname
  } catch {
    return undefined
  }
  const seen = new Set<string>([primary])
  const alts: string[] = []
  for (const mirror of mirrors) {
    try {
      const origin = new URL(String(mirror)).origin
      const candidate = origin + pathname
      if (!seen.has(candidate)) {
        seen.add(candidate)
        alts.push(candidate)
      }
    } catch {
      /* некорректное зеркало пропускаем */
    }
  }
  return alts.length ? alts : undefined
}

function pickProfilePicture(raw: Raw): string | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  if (typeof raw.profile_picture === 'string') return raw.profile_picture
  const pic = raw.profile_picture
  if (pic && typeof pic === 'object') return pic['480x480'] || pic['1000x1000'] || pic['150x150'] || undefined
  return undefined
}

function pickCoverPhoto(raw: Raw): string | undefined {
  const cover = raw?.cover_photo
  if (cover && typeof cover === 'object') return cover['640x'] || cover['2000x'] || undefined
  return undefined
}

export function normalizeTrack(raw: Raw): Track | null {
  if (!raw || !raw.id) return null
  if (raw.is_available === false || raw.is_streamable === false) return null
  if (raw.is_stream_gated === true) return null
  const user = raw.user ?? {}
  const artwork = pickArtwork(raw)
  return {
    id: `audius:${raw.id}`,
    source: 'audius',
    sourceId: String(raw.id),
    title: String(raw.title || 'Без названия').trim(),
    artist: String(user.name || user.handle || 'Неизвестный исполнитель').trim(),
    artistId: user.id ? String(user.id) : undefined,
    artistHandle: user.handle ? String(user.handle) : undefined,
    artistAvatar: pickProfilePicture(user),
    album: raw.album_backlink?.playlist_name || undefined,
    genre: raw.genre || undefined,
    duration: Number(raw.duration) || 0,
    artwork,
    artworkAlts: buildArtAlternatives(raw, artwork),
    releaseDate: raw.release_date || raw.created_at || undefined,
    addedAt: Date.now(),
    playCount: raw.play_count != null ? Number(raw.play_count) : undefined,
  }
}

export function normalizeArtist(raw: Raw): Artist {
  return {
    id: String(raw.id ?? raw.user_id ?? ''),
    name: String(raw.name || raw.handle || 'Неизвестный исполнитель').trim(),
    handle: raw.handle ? String(raw.handle) : undefined,
    avatar: pickProfilePicture(raw),
    cover: pickCoverPhoto(raw),
    followers: raw.follower_count != null ? Number(raw.follower_count) : undefined,
    trackCount: raw.track_count != null ? Number(raw.track_count) : undefined,
    verified: Boolean(raw.is_verified || raw.verified),
    bio: raw.bio ? String(raw.bio) : undefined,
  }
}

export function normalizeCollection(raw: Raw): Collection {
  const user = raw.user ?? {}
  return {
    id: String(raw.id ?? raw.playlist_id ?? ''),
    title: String(raw.playlist_name || 'Без названия').trim(),
    description: raw.description ? String(raw.description) : undefined,
    artwork: pickArtwork(raw),
    artistName: user.name || user.handle || undefined,
    artistId: user.id ? String(user.id) : raw.playlist_owner_id ? String(raw.playlist_owner_id) : undefined,
    artistHandle: user.handle ? String(user.handle) : undefined,
    trackCount: Number(raw.track_count) || 0,
    isAlbum: Boolean(raw.is_album),
  }
}

export function audiusStreamUrl(sourceId: string): string {
  return `${API_BASE}/tracks/${encodeURIComponent(sourceId)}/stream?app_name=${encodeURIComponent(AUDIUS_APP_NAME)}`
}

export function audiusTrackPageUrl(handle?: string, titleSlug?: string): string | null {
  if (!handle) return null
  return `${AUDIUS_SITE}/${encodeURIComponent(handle)}`
}

function buildUrl(path: string, params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams({ app_name: AUDIUS_APP_NAME })
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  return `${API_BASE}${path}?${search.toString()}`
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let effectiveSignal = signal
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function') {
    const timeout = AbortSignal.timeout(25000)
    effectiveSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  }
  const response = await fetch(url, { signal: effectiveSignal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Каталог Audius ответил с ошибкой ${response.status}`)
  const json = (await response.json()) as { data?: T; error?: string }
  if (json.error) throw new Error(json.error)
  if (json.data == null) throw new Error('Каталог Audius вернул пустой ответ')
  return json.data
}

function readCache<T>(key: string): { data: T; at: number } | null {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { data: T; at: number }
    if (!parsed || typeof parsed.at !== 'number') return null
    return parsed
  } catch {
    return null
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, at: Date.now() }))
  } catch {
    /* кэш не критичен */
  }
}

/**
 * Кэшируем нормализованные ответы в sessionStorage: мгновенное переключение
 * между страницами и терпимость к кратковременным сбоям сети.
 */
async function cached<T>(key: string, ttl: number, options: ApiOptions | undefined, loader: () => Promise<T>): Promise<T> {
  const hit = readCache<T>(key)
  if (hit && !options?.force && Date.now() - hit.at < ttl) return hit.data
  try {
    const data = await loader()
    writeCache(key, data)
    return data
  } catch (error) {
    if (hit) return hit.data
    throw error
  }
}

function cleanTracks(rawList: Raw[] | undefined): Track[] {
  if (!Array.isArray(rawList)) return []
  return rawList.map(normalizeTrack).filter((track): track is Track => track !== null)
}

export async function fetchTrending(genre: string | undefined, options?: ApiOptions): Promise<Track[]> {
  const cacheKey = `trending:${genre || 'all'}`
  return cached(cacheKey, TRENDING_TTL, options, async () => {
    const url = buildUrl('/tracks/trending', { limit: 24, time: 'week', genre })
    let tracks = cleanTracks(await getJson<Raw[]>(url, options?.signal))
    if (tracks.length === 0 && genre) {
      // Не у всех жанров есть недельный чарт — добираем поиском.
      const searchUrl = buildUrl('/tracks/search', { query: genre, limit: 24 })
      tracks = cleanTracks(await getJson<Raw[]>(searchUrl, options?.signal))
    }
    return tracks
  })
}

export async function fetchTrendingPlaylists(options?: ApiOptions): Promise<Collection[]> {
  return cached('playlists:trending', TRENDING_TTL, options, async () => {
    const url = buildUrl('/playlists/trending', { limit: 10, time: 'week' })
    const raw = await getJson<Raw[]>(url, options?.signal)
    return raw.map(normalizeCollection).filter((item) => item.id && item.trackCount > 0)
  })
}

export async function fetchCollection(id: string, options?: ApiOptions): Promise<{ collection: Collection; tracks: Track[] }> {
  return cached(`collection:${id}`, DETAIL_TTL, options, async () => {
    const url = buildUrl(`/playlists/${encodeURIComponent(id)}`, {})
    const raw = await getJson<Raw[] | Raw>(url, options?.signal)
    const row = Array.isArray(raw) ? raw[0] : raw
    if (!row) throw new Error('Подборка не найдена')
    const collection = normalizeCollection(row)
    let tracks = cleanTracks(row.tracks)
    if (tracks.length < collection.trackCount) {
      const tracksUrl = buildUrl(`/playlists/${encodeURIComponent(id)}/tracks`, { limit: 100 })
      tracks = cleanTracks(await getJson<Raw[]>(tracksUrl, options?.signal))
    }
    return { collection, tracks }
  })
}

export async function fetchArtist(id: string, options?: ApiOptions): Promise<{ artist: Artist; tracks: Track[] }> {
  return cached(`artist:${id}`, DETAIL_TTL, options, async () => {
    const userUrl = buildUrl(`/users/${encodeURIComponent(id)}`, {})
    const raw = await getJson<Raw>(userUrl, options?.signal)
    const artist = normalizeArtist(raw)
    const tracksUrl = buildUrl(`/users/${encodeURIComponent(id)}/tracks`, { limit: 40, sort: 'plays' })
    const rawTracks = await getJson<Raw[]>(tracksUrl, options?.signal)
    return { artist, tracks: cleanTracks(rawTracks) }
  })
}

export interface SearchResults {
  tracks: Track[]
  artists: Artist[]
  playlists: Collection[]
}

export async function searchCatalog(query: string, options?: ApiOptions): Promise<SearchResults> {
  const q = query.trim()
  if (!q) return { tracks: [], artists: [], playlists: [] }
  return cached(`search:${q.toLowerCase()}`, SEARCH_TTL, options, async () => {
    const [tracksRes, artistsRes, playlistsRes] = await Promise.allSettled([
      getJson<Raw[]>(buildUrl('/tracks/search', { query: q, limit: 24 }), options?.signal),
      getJson<Raw[]>(buildUrl('/users/search', { query: q, limit: 10 }), options?.signal),
      getJson<Raw[]>(buildUrl('/playlists/search', { query: q, limit: 12 }), options?.signal),
    ])

    if (tracksRes.status === 'rejected' && artistsRes.status === 'rejected' && playlistsRes.status === 'rejected') {
      throw tracksRes.reason instanceof Error ? tracksRes.reason : new Error('Не удалось выполнить поиск')
    }

    return {
      tracks: tracksRes.status === 'fulfilled' ? cleanTracks(tracksRes.value) : [],
      artists: artistsRes.status === 'fulfilled' ? artistsRes.value.map(normalizeArtist).filter((a) => a.id) : [],
      playlists:
        playlistsRes.status === 'fulfilled'
          ? playlistsRes.value.map(normalizeCollection).filter((p) => p.id && p.trackCount > 0)
          : [],
    }
  })
}

/** Популярные жанры для чипов на главной. */
export const GENRES = [
  'Electronic',
  'Hip-Hop/Rap',
  'House',
  'Techno',
  'Drum & Bass',
  'Ambient',
  'Rock',
  'Pop',
  'Jazz',
  'R&B/Soul',
] as const

export const GENRE_LABELS: Record<string, string> = {
  Electronic: 'Электроника',
  'Hip-Hop/Rap': 'Хип-хоп',
  House: 'Хаус',
  Techno: 'Техно',
  'Drum & Bass': 'Drum & Bass',
  Ambient: 'Эмбиент',
  Rock: 'Рок',
  Pop: 'Поп',
  Jazz: 'Джаз',
  'R&B/Soul': 'R&B / Soul',
}
