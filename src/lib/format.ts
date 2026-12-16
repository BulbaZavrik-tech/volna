export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function uid(prefix = ''): string {
  let core: string
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    core = crypto.randomUUID().replace(/-/g, '')
  } else {
    core = Math.random().toString(36).slice(2) + Date.now().toString(36)
  }
  return `${prefix}${core.slice(0, 16)}`
}

export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00'
  const seconds = Math.floor(totalSeconds)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function tracksLabel(n: number): string {
  return `${n} ${pluralRu(n, 'трек', 'трека', 'треков')}`
}

export function artistsLabel(n: number): string {
  return `${n} ${pluralRu(n, 'исполнитель', 'исполнителя', 'исполнителей')}`
}

export function formatTotalDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 мин'
  const totalMinutes = Math.round(totalSeconds / 60)
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} мин`
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return m ? `${h} ч ${m} мин` : `${h} ч`
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace('.', ',')} млн`
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace('.', ',').replace(',0', '')} тыс.`
  return value.toLocaleString('ru-RU')
}

export function initials(name: string): string {
  const clean = name.trim()
  if (!clean) return 'V'
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return clean.slice(0, 1).toUpperCase()
}

/** Детерминированный хеш строки для градиентов-заглушек обложек. */
export function hashString(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

const FALLBACK_GRADIENTS = [
  ['#FF7A59', '#FF3D81', '#7C3AED'],
  ['#8B5CF6', '#4F46E5', '#0EA5E9'],
  ['#14B8A6', '#0EA5E9', '#3B82F6'],
  ['#F59E0B', '#EF4444', '#BE185D'],
  ['#EC4899', '#8B5CF6', '#4338CA'],
  ['#84CC16', '#14B8A6', '#0E7490'],
  ['#F97316', '#EC4899', '#7C3AED'],
  ['#0EA5E9', '#6366F1', '#A855F7'],
  ['#FB7185', '#F97316', '#FACC15'],
  ['#2DD4BF', '#6366F1', '#EC4899'],
]

export function gradientFor(seed: string): string {
  const [a, b, c] = FALLBACK_GRADIENTS[hashString(seed || 'volna') % FALLBACK_GRADIENTS.length]
  return `linear-gradient(145deg, ${a} 0%, ${b} 52%, ${c} 100%)`
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'Доброе утро'
  if (hour >= 12 && hour < 18) return 'Добрый день'
  if (hour >= 18 && hour < 23) return 'Добрый вечер'
  return 'Доброй ночи'
}

export function todayLabel(date = new Date()): string {
  const raw = date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function formatDateShort(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).replace(' г.', '')
}

export function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '0 МБ'
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} ГБ`
  return `${Math.max(0.1, bytes / 1024 ** 2).toFixed(bytes >= 100 * 1024 ** 2 ? 0 : 1).replace('.', ',')} МБ`
}

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]{2,5}$/i, '')
}

export function titleFromFilename(fileName: string): string {
  return stripExtension(fileName).replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Без названия'
}

export function safeError(error: unknown, fallback = 'Что-то пошло не так'): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return fallback
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
