import { isElectron } from './platform'

export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'
export const GITHUB_REPO = (typeof __GITHUB_REPO__ !== 'undefined' ? __GITHUB_REPO__ : '').trim()

export interface ReleaseAsset {
  name: string
  url: string
  size: number
}

export interface UpdateInfo {
  version: string
  tag: string
  name: string
  notes: string
  publishedAt: string
  pageUrl: string
  assets: ReleaseAsset[]
}

export function compareVersions(a: string, b: string): number {
  const clean = (v: string) => v.replace(/^v/i, '').split(/[-+]/)[0].split('.').map((part) => Number.parseInt(part, 10) || 0)
  const left = clean(a)
  const right = clean(b)
  const length = Math.max(left.length, right.length, 3)
  for (let i = 0; i < length; i += 1) {
    const x = left[i] ?? 0
    const y = right[i] ?? 0
    if (x > y) return 1
    if (x < y) return -1
  }
  return 0
}

export function repoUrl(): string | null {
  return GITHUB_REPO ? `https://github.com/${GITHUB_REPO}` : null
}

export function releasesUrl(): string | null {
  return GITHUB_REPO ? `https://github.com/${GITHUB_REPO}/releases` : null
}

export function updateAssetForPlatform(assets: ReleaseAsset[], platform: 'windows' | 'android'): ReleaseAsset | undefined {
  if (platform === 'android') {
    return assets.find((asset) => /\.apk$/i.test(asset.name))
  }
  return (
    assets.find((asset) => /setup.*\.exe$/i.test(asset.name)) ||
    assets.find((asset) => /\.exe$/i.test(asset.name) && !/portable/i.test(asset.name)) ||
    assets.find((asset) => /\.exe$/i.test(asset.name)) ||
    assets.find((asset) => /\.msi$/i.test(asset.name))
  )
}

export interface UpdateCheckResult {
  update: UpdateInfo | null
  currentVersion: string
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  if (!GITHUB_REPO) {
    throw new Error('Репозиторий обновлений не настроен. Соберите приложение из GitHub Actions или задайте VITE_GITHUB_REPO при сборке.')
  }
  const response = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (response.status === 404) throw new Error('На GitHub пока нет опубликованных релизов')
  if (!response.ok) throw new Error(`GitHub ответил с ошибкой ${response.status}`)
  const data = (await response.json()) as {
    tag_name?: string
    name?: string
    body?: string
    html_url?: string
    published_at?: string
    assets?: { name?: string; browser_download_url?: string; size?: number }[]
  }
  const tag = (data.tag_name || '').trim()
  const version = tag.replace(/^v/i, '')
  if (!version) throw new Error('Не удалось определить версию релиза')
  const assets: ReleaseAsset[] = (data.assets || [])
    .filter((asset) => asset.name && asset.browser_download_url)
    .map((asset) => ({ name: asset.name as string, url: asset.browser_download_url as string, size: Number(asset.size) || 0 }))
  const info: UpdateInfo = {
    version,
    tag,
    name: data.name || tag,
    notes: data.body || '',
    publishedAt: data.published_at || '',
    pageUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/tag/${tag}`,
    assets,
  }
  return {
    update: compareVersions(version, APP_VERSION) > 0 ? info : null,
    currentVersion: APP_VERSION,
  }
}

export function guessUpdateAssetName(platform: 'windows' | 'android', version: string): string {
  return platform === 'android' ? `Volna-${version}.apk` : `Volna-Setup-${version}.exe`
}

export async function downloadWindowsUpdate(update: UpdateInfo): Promise<{ ok: boolean; error?: string }> {
  if (!isElectron || !window.volna) return { ok: false, error: 'Загрузка установщика доступна только в Windows-приложении' }
  const asset = updateAssetForPlatform(update.assets, 'windows')
  if (!asset) return { ok: false, error: 'В релизе нет установщика для Windows (.exe)' }
  return window.volna.downloadUpdate(asset.url, asset.name)
}
