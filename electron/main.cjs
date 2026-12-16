'use strict'

/**
 * Volna — главный процесс Electron (Windows).
 *
 * Здесь живёт всё, что нельзя делать в renderer:
 *  - frameless-окно и управление им;
 *  - локальная библиотека (обход папок, чтение тегов через music-metadata, обложки);
 *  - собственный протокол volna-media:// для проигрывания локальных файлов (с Range);
 *  - загрузка установщика обновления с GitHub;
 *  - слежение за папками и сохранение состояния окна.
 *
 * Preload (electron/preload.cjs) — единственный мост к renderer'у.
 */

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  nativeImage,
  protocol,
  screen,
  shell,
} = require('electron')
const crypto = require('node:crypto')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { Readable, Transform } = require('node:stream')
const { pipeline } = require('node:stream/promises')
const { fileURLToPath } = require('node:url')

// ─────────────────────────────── Константы ───────────────────────────────

const APP_ID = 'app.volna.music'
const APP_TITLE = 'Volna'
const MEDIA_SCHEME = 'volna-media'
const MEDIA_HOST = 'media'

const WINDOW_DEFAULT_WIDTH = 1320
const WINDOW_DEFAULT_HEIGHT = 850
const WINDOW_MIN_WIDTH = 1024
const WINDOW_MIN_HEIGHT = 700
const WINDOW_BACKGROUND = '#0b0b0e'

const AUDIO_EXTENSIONS = ['mp3', 'flac', 'm4a', 'm4b', 'aac', 'ogg', 'opus', 'wav', 'webm']
const AUDIO_EXTENSION_SET = new Set(AUDIO_EXTENSIONS)
const MIME_BY_EXTENSION = {
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
}

const SKIPPED_DIRECTORY_NAMES = new Set(['$recycle.bin', 'system volume information', 'node_modules'])
const SCAN_CONCURRENCY = 5
const MAX_INPUT_PATHS = 1000
const MAX_PATH_LENGTH = 8192
const DEFAULT_ARTIST = 'Неизвестный исполнитель'
const DEFAULT_TITLE = 'Без названия'

const WATCH_DEBOUNCE_MS = 1200

const COVER_MAX_SIDE = 300
const COVER_JPEG_QUALITY = 72
const MAX_COVER_SOURCE_BYTES = 25 * 1024 * 1024
const MAX_COVER_PIXELS = 36_000_000
const MAX_COVER_PICTURES = 4

// Хосты, с которых разрешено скачивать установщик обновления.
const UPDATE_ALLOWED_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
])
const UPDATE_DEFAULT_FILE_NAME = 'Volna-Setup.exe'
const UPDATE_PROGRESS_INTERVAL_MS = 200
const UPDATE_FILE_NAME_MAX = 128

// Коды ошибок файловой системы: только они считаются «настоящими» ошибками чтения.
// Ошибки разбора тегов (ParseError и т.п.) кода не имеют — для них просто откатываемся
// к имени файла и не засоряем список ошибок.
const READ_ERROR_CODES = new Set([
  'EACCES',
  'EPERM',
  'ENOENT',
  'EISDIR',
  'ENOTDIR',
  'EIO',
  'EBUSY',
  'EMFILE',
  'ENFILE',
  'ELOOP',
  'ENAMETOOLONG',
  'EROFS',
  'ENODEV',
  'ENXIO',
  'ESTALE',
  'EAGAIN',
])

// Позволяет тестам импортировать чистые помощники из этого файла, не поднимая приложение.
const SKIP_BOOTSTRAP = process.env.VOLNA_MAIN_TEST === '1'

// ─────────────────────────────── Состояние ───────────────────────────────

/** @type {BrowserWindow | null} */
let mainWindow = null
/** @type {import('node:fs').FSWatcher[]} */
let folderWatchers = []
/** @type {NodeJS.Timeout | null} */
let folderWatchTimer = null
/** Номер последнего запущенного сканирования: прогресс шлём только для него. */
let scanSequence = 0
let updateDownloadInProgress = false
/** @type {Promise<typeof import('music-metadata')> | null} */
let musicMetadataPromise = null

// ─────────────────────────────── Утилиты ───────────────────────────────

function formatErrorMessage(error) {
  if (!error) return 'неизвестная ошибка'
  if (typeof error === 'string') return error
  const message = error.message ? String(error.message) : String(error)
  const code = typeof error.code === 'string' && error.code && !message.includes(error.code) ? `${error.code}: ` : ''
  const cause = error.cause && error.cause.message ? ` (${error.cause.message})` : ''
  return `${code}${message}${cause}`
}

function isFilesystemReadError(error) {
  return Boolean(
    error &&
      typeof error === 'object' &&
      typeof error.code === 'string' &&
      READ_ERROR_CODES.has(error.code),
  )
}

function cleanText(value) {
  return typeof value === 'string' ? value.replace(/\0/g, '').trim() : ''
}

/** Нормализованный абсолютный путь в нижнем регистре — основа для id локального трека. */
function normalizedPathKey(filePath) {
  return path.resolve(filePath).toLowerCase()
}

/** id = 'local:' + первые 16 hex символов SHA-1 от нормализованного пути в нижнем регистре. */
function trackIdForPath(filePath) {
  return crypto.createHash('sha1').update(normalizedPathKey(filePath), 'utf8').digest('hex').slice(0, 16)
}

function audioExtensionOf(filePath) {
  return path.extname(typeof filePath === 'string' ? filePath : '').slice(1).toLowerCase()
}

function isAudioFileName(fileName) {
  return AUDIO_EXTENSION_SET.has(audioExtensionOf(fileName))
}

/** Заголовок из имени файла: без расширения, подчёркивания → пробелы. */
function titleFromFileName(fileName) {
  const ext = path.extname(fileName)
  const stem = ext ? fileName.slice(0, -ext.length) : fileName
  const title = stem.replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
  return title || stem.trim() || DEFAULT_TITLE
}

function resolveArtist(common) {
  const direct = cleanText(common.artist)
  if (direct) return direct
  if (Array.isArray(common.artists)) {
    const joined = common.artists.map(cleanText).filter(Boolean).join(', ')
    if (joined) return joined
  }
  const albumArtist = cleanText(common.albumartist)
  if (albumArtist) return albumArtist
  return DEFAULT_ARTIST
}

function resolveGenre(common) {
  const values = Array.isArray(common.genre)
    ? common.genre
    : typeof common.genre === 'string'
      ? [common.genre]
      : []
  for (const value of values) {
    const genre = cleanText(value)
    if (genre) return genre
  }
  return ''
}

function resolveYear(common) {
  let year = common.year
  if (typeof year === 'string') year = Number.parseInt(year, 10)
  if (typeof year === 'number' && Number.isFinite(year)) {
    const value = Math.trunc(year)
    if (value >= 1000 && value <= 9999) return value
  }
  if (typeof common.date === 'string') {
    const match = /^(\d{4})/.exec(common.date.trim())
    if (match) {
      const value = Number.parseInt(match[1], 10)
      if (value >= 1000 && value <= 9999) return value
    }
  }
  return undefined
}

function resolveDuration(format) {
  const raw = Number(format && format.duration)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  // Секунды с точностью до миллисекунды — достаточно для полосы прогресса и HTMLAudioElement.
  return Math.round(raw * 1000) / 1000
}

/**
 * Принимает массив путей от renderer'а: оставляет только абсолютные строки,
 * убирает дубли и ограничивает количество. Относительные пути игнорируются.
 */
function normalizeInputPaths(value) {
  if (!Array.isArray(value)) return []
  const result = []
  const seen = new Set()
  for (const raw of value) {
    if (result.length >= MAX_INPUT_PATHS) break
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_PATH_LENGTH) continue
    if (raw.includes('\0')) continue
    if (!path.isAbsolute(raw)) continue
    let absolute
    try {
      absolute = path.resolve(raw)
    } catch {
      continue
    }
    const key = absolute.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(absolute)
  }
  return result
}

/** Только http/https. Возвращает нормализованный URL или null. */
function isHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false
  try {
    const url = new URL(rawUrl)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Разбор заголовка Range для одного диапазона.
 * Возвращает:
 *   { kind: 'none' }                  — заголовка нет (отдаём 200 целиком);
 *   { kind: 'range', start, end }     — валидный диапазон (206);
 *   { kind: 'invalid' }               — некорректный диапазон (416).
 */
function resolveByteRange(rangeHeader, size) {
  if (rangeHeader === undefined || rangeHeader === null || rangeHeader === '') return { kind: 'none' }
  if (typeof rangeHeader !== 'string') return { kind: 'invalid' }
  if (!Number.isSafeInteger(size) || size < 0) return { kind: 'invalid' }

  // Поддерживаем только один диапазон: bytes=start-end | bytes=start- | bytes=-suffix.
  // Несколько диапазонов и другие единицы измерения считаем некорректными (416).
  const match = /^bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(rangeHeader.trim())
  if (!match) return { kind: 'invalid' }
  const rawStart = match[1]
  const rawEnd = match[2]
  if (rawStart === '' && rawEnd === '') return { kind: 'invalid' }
  if (size === 0) return { kind: 'invalid' }

  if (rawStart === '') {
    // Суффиксный диапазон: последние N байт.
    const suffix = Number(rawEnd)
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { kind: 'invalid' }
    const start = Math.max(0, size - suffix)
    return { kind: 'range', start, end: size - 1 }
  }

  const start = Number(rawStart)
  if (!Number.isSafeInteger(start) || start < 0 || start >= size) return { kind: 'invalid' }

  let end
  if (rawEnd === '') {
    end = size - 1
  } else {
    end = Number(rawEnd)
    if (!Number.isSafeInteger(end) || end < start) return { kind: 'invalid' }
    // Конец за пределами файла по RFC усекается до последнего байта.
    if (end >= size) end = size - 1
  }
  return { kind: 'range', start, end }
}

/** Проверка URL загрузки обновления: только https и только разрешённые хосты GitHub. */
function getAllowedUpdateUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > MAX_PATH_LENGTH) return null
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password) return null
  const hostname = parsed.hostname.toLowerCase()
  const allowed = UPDATE_ALLOWED_HOSTS.has(hostname) || hostname.endsWith('.githubusercontent.com')
  return allowed ? parsed.toString() : null
}

/** Оставляет только безопасное имя файла установщика (без каталогов и спецсимволов). */
function sanitizeUpdateFileName(input) {
  if (typeof input !== 'string') return UPDATE_DEFAULT_FILE_NAME
  const base = path.basename(input.replace(/\0/g, '').trim())
  if (!base || base === '.' || base === '..' || /^[. ]+$/.test(base)) return UPDATE_DEFAULT_FILE_NAME
  if (!/^[A-Za-z0-9._ -]+$/.test(base)) return UPDATE_DEFAULT_FILE_NAME
  if (!/[A-Za-z0-9]/.test(base)) return UPDATE_DEFAULT_FILE_NAME
  if (base.length > UPDATE_FILE_NAME_MAX) {
    const ext = path.extname(base).slice(0, 16)
    return base.slice(0, UPDATE_FILE_NAME_MAX - ext.length) + ext
  }
  return base
}

/** Меню приложения не нужно — всё управление в кастомном titlebar'е. */
function removeApplicationMenu() {
  Menu.setApplicationMenu(null)
}

// ─────────────────────────────── Обложки ───────────────────────────────

/**
 * Достаёт обложку из common.picture, уменьшает до 300px по большей стороне
 * и возвращает data:image/jpeg;base64,.... Битые/огромные картинки молча пропускаем.
 */
function buildArtwork(pictures) {
  if (!Array.isArray(pictures) || pictures.length === 0) return undefined
  for (const picture of pictures.slice(0, MAX_COVER_PICTURES)) {
    if (!picture || !picture.data) continue
    let buffer
    try {
      if (Buffer.isBuffer(picture.data)) buffer = picture.data
      else if (Array.isArray(picture.data)) buffer = Buffer.from(picture.data)
      else if (ArrayBuffer.isView(picture.data)) {
        buffer = Buffer.from(picture.data.buffer, picture.data.byteOffset, picture.data.byteLength)
      } else continue
    } catch {
      continue
    }
    if (buffer.length === 0 || buffer.length > MAX_COVER_SOURCE_BYTES) continue
    try {
      const image = nativeImage.createFromBuffer(buffer)
      if (!image || image.isEmpty()) continue
      const size = image.getSize()
      const sourceWidth = Number(size && size.width)
      const sourceHeight = Number(size && size.height)
      if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight)) continue
      if (sourceWidth <= 0 || sourceHeight <= 0) continue
      if (sourceWidth * sourceHeight > MAX_COVER_PIXELS) continue

      let output = image
      const maxSide = Math.max(sourceWidth, sourceHeight)
      if (maxSide > COVER_MAX_SIDE) {
        const scale = COVER_MAX_SIDE / maxSide
        const width = Math.max(1, Math.round(sourceWidth * scale))
        const height = Math.max(1, Math.round(sourceHeight * scale))
        output = image.resize({ width, height, quality: 'good' })
        if (!output || output.isEmpty()) continue
      }
      const jpeg = output.toJPEG(COVER_JPEG_QUALITY)
      if (!jpeg || jpeg.length === 0) continue
      return `data:image/jpeg;base64,${jpeg.toString('base64')}`
    } catch {
      // Некорректная картинка — пробуем следующую или возвращаемся без обложки.
      continue
    }
  }
  return undefined
}

// ─────────────────────────────── Локальная библиотека ───────────────────────────────

/** music-metadata — ESM-only, поэтому импортируем динамически (и кешируем промис). */
function loadMusicMetadata() {
  if (!musicMetadataPromise) {
    musicMetadataPromise = import('music-metadata').catch((error) => {
      musicMetadataPromise = null
      throw error
    })
  }
  return musicMetadataPromise
}

/**
 * Рекурсивный обход папки. Скрытые элементы ('.*') и системные каталоги пропускаются.
 * Ошибки чтения папок попадают в errors, но обход продолжается.
 */
async function walkAudioDirectory(directory, onAudioFile, errors) {
  let entries
  try {
    entries = await fsp.readdir(directory, { withFileTypes: true })
  } catch (error) {
    errors.push(`Не удалось прочитать папку ${directory}: ${formatErrorMessage(error)}`)
    return
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const entry of entries) {
    const name = entry.name
    if (!name || name.startsWith('.')) continue
    const fullPath = path.join(directory, name)
    if (entry.isDirectory()) {
      if (SKIPPED_DIRECTORY_NAMES.has(name.toLowerCase())) continue
      await walkAudioDirectory(fullPath, onAudioFile, errors)
    } else if (entry.isFile()) {
      if (isAudioFileName(name)) onAudioFile(fullPath)
    } else if (entry.isSymbolicLink()) {
      // Папки-симлинки не обходим (защита от циклов), файлы-симлинки добавляем.
      if (!isAudioFileName(name)) continue
      try {
        const target = await fsp.stat(fullPath)
        if (target.isFile()) onAudioFile(fullPath)
      } catch {
        // Битая ссылка — просто пропускаем.
      }
    }
  }
}

/**
 * Читает один аудиофайл и превращает его в нормализованный объект трека.
 * При ошибке разбора тегов возвращает трек с данными из имени файла; при ошибке
 * файловой системы — добавляет строку в errors и всё равно пробует отдать fallback.
 */
async function parseTrack(filePath, errors) {
  let stat
  try {
    stat = await fsp.stat(filePath)
  } catch (error) {
    errors.push(`Не удалось открыть файл ${filePath}: ${formatErrorMessage(error)}`)
    return null
  }
  if (!stat.isFile()) return null

  const fileName = path.basename(filePath)
  let common = {}
  let format = {}
  let musicMetadata = null
  try {
    musicMetadata = await loadMusicMetadata()
  } catch (error) {
    // Модуль чтения тегов не загрузился (например, не попал в сборку) — это общая
    // ошибка, а не проблема конкретного файла; треки получат данные из имён файлов.
    errors.push(`Не удалось загрузить модуль чтения метаданных: ${formatErrorMessage(error)}`)
  }
  if (musicMetadata) {
    try {
      const metadata = await musicMetadata.parseFile(filePath, { duration: true, skipCovers: false })
      if (metadata && metadata.common) common = metadata.common
      if (metadata && metadata.format) format = metadata.format
    } catch (error) {
      if (isFilesystemReadError(error)) {
        errors.push(`Не удалось прочитать файл ${filePath}: ${formatErrorMessage(error)}`)
      }
      // Битые/неподдерживаемые файлы не прерывают скан — ниже используем имя файла.
    }
  }

  const title = cleanText(common.title) || titleFromFileName(fileName)
  const artist = resolveArtist(common)
  const album = cleanText(common.album)
  const genre = resolveGenre(common)
  const year = resolveYear(common)
  const duration = resolveDuration(format)
  const artwork = buildArtwork(common.picture)
  const hash = trackIdForPath(filePath)
  const mtimeMs = Number(stat.mtimeMs)

  return {
    id: `local:${hash}`,
    source: 'local',
    sourceId: hash,
    title,
    artist,
    ...(album ? { album } : {}),
    ...(genre ? { genre } : {}),
    ...(year !== undefined ? { year } : {}),
    duration,
    ...(artwork ? { artwork } : {}),
    path: filePath,
    fileName,
    fileSize: Number(stat.size) || 0,
    addedAt: Number.isFinite(mtimeMs) ? Math.round(mtimeMs) : 0,
  }
}

function sendScanProgress(scanId, progress) {
  // Прогресс актуален только для самого свежего сканирования.
  if (scanId !== scanSequence) return
  const win = mainWindow
  if (!win || win.isDestroyed()) return
  const contents = win.webContents
  if (!contents || contents.isDestroyed()) return
  contents.send('local:scan-progress', progress)
}

/**
 * Сканирует набор путей.
 *  - allowFiles=false — только папки (scanFolders / pickFolder); отсутствующие пропускаются;
 *  - allowFiles=true  — можно передавать файлы напрямую (drag&drop).
 * Возвращает { tracks, folders, errors }; folders — только верхнеуровневые папки
 * (для файлов — их родительские каталоги), пригодные для watchFolders.
 */
async function runScan(rootPaths, options = {}) {
  const allowFiles = options.allowFiles === true
  // onProgress — необязательный шов для тестов; в приложении прогресс уходит в окно.
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null
  const scanId = ++scanSequence
  const errors = []
  const folders = []
  const folderKeys = new Set()
  const files = []
  const fileKeys = new Set()

  const addFolder = (folder) => {
    const key = folder.toLowerCase()
    if (folderKeys.has(key)) return
    folderKeys.add(key)
    folders.push(folder)
  }
  const addFile = (filePath) => {
    const key = filePath.toLowerCase()
    if (fileKeys.has(key)) return
    fileKeys.add(key)
    files.push(filePath)
  }
  const reportProgress = (progress) => {
    if (onProgress) onProgress(progress)
    else sendScanProgress(scanId, progress)
  }

  for (const root of rootPaths) {
    let stat
    try {
      stat = await fsp.stat(root)
    } catch {
      // Папка/файл исчезли или недоступны — просто пропускаем корень.
      continue
    }
    if (stat.isDirectory()) {
      addFolder(root)
      await walkAudioDirectory(root, addFile, errors)
    } else if (allowFiles && stat.isFile() && isAudioFileName(root)) {
      addFile(root)
      addFolder(path.dirname(root))
    }
  }

  const total = files.length
  reportProgress({ done: 0, total })
  if (total === 0) {
    return { tracks: [], folders, errors: Array.from(new Set(errors)) }
  }

  const parsedTracks = new Array(total)
  let nextIndex = 0
  let done = 0

  async function worker() {
    while (nextIndex < total) {
      const index = nextIndex
      nextIndex += 1
      const filePath = files[index]
      const current = path.basename(filePath)
      reportProgress({ done, total, current })
      let track = null
      try {
        track = await parseTrack(filePath, errors)
      } catch (error) {
        // Неожиданная ошибка по одному файлу не должна ронять весь скан.
        errors.push(`Не удалось обработать файл ${filePath}: ${formatErrorMessage(error)}`)
      }
      parsedTracks[index] = track
      done += 1
      reportProgress({ done, total, current })
    }
  }

  const workerCount = Math.min(SCAN_CONCURRENCY, total)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  const seenTrackIds = new Set()
  const tracks = []
  for (const track of parsedTracks) {
    if (!track || seenTrackIds.has(track.id)) continue
    seenTrackIds.add(track.id)
    tracks.push(track)
  }
  return { tracks, folders, errors: Array.from(new Set(errors)) }
}

// ─────────────────────────────── Слежение за папками ───────────────────────────────

function closeFolderWatchers() {
  if (folderWatchTimer) {
    clearTimeout(folderWatchTimer)
    folderWatchTimer = null
  }
  for (const watcher of folderWatchers) {
    try {
      watcher.close()
    } catch {
      /* уже закрыт */
    }
  }
  folderWatchers = []
}

function sendLocalChanged() {
  const win = mainWindow
  if (!win || win.isDestroyed()) return
  const contents = win.webContents
  if (!contents || contents.isDestroyed()) return
  contents.send('local:changed')
}

function scheduleLocalChanged(notify) {
  if (folderWatchTimer) clearTimeout(folderWatchTimer)
  folderWatchTimer = setTimeout(() => {
    folderWatchTimer = null
    if (typeof notify === 'function') notify()
    else sendLocalChanged()
  }, WATCH_DEBOUNCE_MS)
}

/**
 * Перезапускает наблюдение за папками. onChanged — необязательный шов для тестов;
 * в приложении уведомление уходит в окно через local:changed.
 */
function startWatchingFolders(folders, onChanged) {
  // Повторный вызов полностью заменяет предыдущий набор наблюдателей.
  closeFolderWatchers()
  const notify = typeof onChanged === 'function' ? onChanged : null
  for (const folder of folders) {
    try {
      if (!fs.statSync(folder).isDirectory()) continue
      const watcher = fs.watch(folder, { recursive: true }, () => scheduleLocalChanged(notify))
      watcher.on('error', () => {
        // Ошибка наблюдения (например, папку удалили) — тихо забываем этот watcher.
        folderWatchers = folderWatchers.filter((item) => item !== watcher)
        try {
          watcher.close()
        } catch {
          /* ignore */
        }
      })
      folderWatchers.push(watcher)
    } catch {
      // Недоступная папка/платформа без recursive-watch — молча пропускаем.
    }
  }
}

// ─────────────────────────────── Состояние окна ───────────────────────────────

function windowStateFile() {
  return path.join(app.getPath('userData'), 'window-state.json')
}

function loadWindowState() {
  try {
    let raw = fs.readFileSync(windowStateFile(), 'utf8')
    // На случай файла, сохранённого с BOM (например, вручную в Блокноте).
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1)
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return null
    const { x, y, width, height } = data
    if (![x, y, width, height].every((value) => typeof value === 'number' && Number.isFinite(value))) return null
    if (width < 200 || height < 200) return null
    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
      isMaximized: data.isMaximized === true,
    }
  } catch {
    return null
  }
}

/**
 * Вписывает сохранённые границы в рабочие области актуальных мониторов:
 * если монитор отключили, окно не окажется за экраном.
 */
function fitWindowBounds(state) {
  const fallback = { width: WINDOW_DEFAULT_WIDTH, height: WINDOW_DEFAULT_HEIGHT }
  if (!state) return fallback
  try {
    const displays = screen.getAllDisplays()
    if (!Array.isArray(displays) || displays.length === 0) return fallback

    let target = null
    let bestArea = 0
    for (const display of displays) {
      const area = display.workArea
      const overlapX = Math.max(
        0,
        Math.min(state.x + state.width, area.x + area.width) - Math.max(state.x, area.x),
      )
      const overlapY = Math.max(
        0,
        Math.min(state.y + state.height, area.y + area.height) - Math.max(state.y, area.y),
      )
      const overlap = overlapX * overlapY
      if (overlap > bestArea) {
        bestArea = overlap
        target = display
      }
    }
    if (!target) target = screen.getPrimaryDisplay()
    const area = target.workArea

    const width = Math.max(WINDOW_MIN_WIDTH, Math.min(state.width, area.width || state.width))
    const height = Math.max(WINDOW_MIN_HEIGHT, Math.min(state.height, area.height || state.height))
    const maxX = area.x + area.width - width
    const maxY = area.y + area.height - height
    const x = Math.min(Math.max(state.x, area.x), Math.max(area.x, maxX))
    const y = Math.min(Math.max(state.y, area.y), Math.max(area.y, maxY))
    return { x, y, width, height }
  } catch {
    return fallback
  }
}

function saveWindowState(win) {
  try {
    if (!win || win.isDestroyed()) return
    const bounds = typeof win.getNormalBounds === 'function' ? win.getNormalBounds() : win.getBounds()
    if (!bounds || !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height)) return
    if (bounds.width < 200 || bounds.height < 200) return
    const state = {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      isMaximized: win.isMaximized(),
    }
    fs.mkdirSync(path.dirname(windowStateFile()), { recursive: true })
    fs.writeFileSync(windowStateFile(), JSON.stringify(state, null, 2), 'utf8')
  } catch {
    // Состояние окна — не критичная функция.
  }
}

// ─────────────────────────────── Протокол volna-media:// ───────────────────────────────

function textResponse(status, message, method, extraHeaders = {}) {
  return new Response(method === 'HEAD' ? null : message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  })
}

/**
 * Обработчик volna-media://media?path=<encodeURIComponent(absolutePath)>.
 * Отдаёт локальный аудиофайл с поддержкой одного Range-диапазона (нужен для seek).
 *
 * ВАЖНО: обычный file:// в Chromium не умеет Range, поэтому и нужен свой протокол.
 */
async function handleMediaRequest(request) {
  const method = String((request && request.method) || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    return textResponse(405, 'Method Not Allowed', method, { Allow: 'GET, HEAD' })
  }
  const notFound = () => textResponse(404, 'Not Found', method)

  try {
    let url
    try {
      url = new URL(request.url)
    } catch {
      return notFound()
    }
    if (url.protocol !== `${MEDIA_SCHEME}:` || url.hostname !== MEDIA_HOST) return notFound()

    const requestedPath = url.searchParams.get('path')
    if (
      typeof requestedPath !== 'string' ||
      requestedPath.length === 0 ||
      requestedPath.length > MAX_PATH_LENGTH ||
      requestedPath.includes('\0')
    ) {
      return notFound()
    }
    if (!path.isAbsolute(requestedPath)) return notFound()
    const filePath = path.resolve(requestedPath)

    const mime = MIME_BY_EXTENSION[audioExtensionOf(filePath)]
    if (!mime) return notFound()

    let stat
    try {
      stat = await fsp.stat(filePath)
    } catch {
      return notFound()
    }
    if (!stat.isFile()) return notFound()
    const size = Number(stat.size)
    if (!Number.isSafeInteger(size) || size < 0) return notFound()

    const range = resolveByteRange(request.headers.get('range'), size)
    const baseHeaders = {
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
    }

    if (range.kind === 'invalid') {
      return new Response(null, {
        status: 416,
        headers: {
          ...baseHeaders,
          'Content-Type': mime,
          'Content-Range': `bytes */${size}`,
          'Content-Length': '0',
        },
      })
    }

    let status = 200
    let start = 0
    let end = size - 1
    if (range.kind === 'range') {
      status = 206
      start = range.start
      end = range.end
    }
    const length = status === 206 ? end - start + 1 : size
    const headers = {
      ...baseHeaders,
      'Content-Type': mime,
      'Content-Length': String(length),
    }
    if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${size}`

    // HEAD и пустой файл — только заголовки, без тела.
    if (method === 'HEAD' || size === 0) return new Response(null, { status, headers })

    const stream = fs.createReadStream(filePath, { start, end })
    return new Response(Readable.toWeb(stream), { status, headers })
  } catch (error) {
    console.error('[volna] Ошибка обработки запроса volna-media:', error)
    return notFound()
  }
}

function registerMediaProtocol() {
  protocol.handle(MEDIA_SCHEME, handleMediaRequest)
}

// ─────────────────────────────── Загрузка обновления ───────────────────────────────

/**
 * Скачивает установщик обновления с GitHub в %TEMP%/volna-updates и запускает его.
 * Возвращает { ok, path?, error? }; приложение само не закрывается.
 */
async function downloadUpdate(event, rawUrl, rawFileName) {
  if (updateDownloadInProgress) return { ok: false, error: 'Загрузка обновления уже выполняется' }

  const url = getAllowedUpdateUrl(rawUrl)
  if (!url) return { ok: false, error: 'Ссылка на обновление не разрешена: ожидается https-адрес GitHub' }

  const fileName = sanitizeUpdateFileName(rawFileName)
  const updatesDir = path.join(app.getPath('temp'), 'volna-updates')
  const dest = path.join(updatesDir, fileName)
  // Имя уже прошло basename + белый список; это последний барьер от выхода из каталога.
  if (path.dirname(dest) !== updatesDir) return { ok: false, error: 'Недопустимое имя файла обновления' }

  updateDownloadInProgress = true
  const sender = event && event.sender
  let received = 0
  let total = 0

  const sendProgress = (bytes, expected) => {
    if (!sender || sender.isDestroyed()) return
    const percent = expected > 0 ? Math.min(100, Math.round((bytes / expected) * 100)) : 0
    sender.send('update:progress', { received: bytes, total: expected, percent })
  }

  try {
    await fsp.mkdir(updatesDir, { recursive: true })
    // Всегда начинаем с чистого файла: старый установщик может быть занят/не тот.
    await fsp.rm(dest, { force: true })

    const response = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': `Volna/${app.getVersion()}`,
        Accept: 'application/octet-stream',
      },
    })
    if (!response.ok) {
      throw new Error(
        `Сервер обновлений ответил с ошибкой ${response.status}${response.statusText ? ` (${response.statusText})` : ''}`,
      )
    }
    if (!response.body) throw new Error('Сервер обновлений вернул пустой ответ')

    // Content-Length — только для несжатого ответа; иначе total=0 и percent=0 (см. ТЗ).
    const contentLength = Number(response.headers.get('content-length'))
    const contentEncoding = (response.headers.get('content-encoding') || '').toLowerCase()
    total =
      Number.isFinite(contentLength) && contentLength > 0 && (contentEncoding === '' || contentEncoding === 'identity')
        ? Math.round(contentLength)
        : 0
    sendProgress(0, total)

    let lastSentAt = Date.now()
    let lastPercent = 0
    const meter = new Transform({
      transform(chunk, _encoding, callback) {
        received += chunk.length
        const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0
        const now = Date.now()
        const timeToReport = now - lastSentAt >= UPDATE_PROGRESS_INTERVAL_MS
        const percentChanged = total > 0 && percent - lastPercent >= 1
        const completed = total > 0 && received >= total
        if (timeToReport || percentChanged || completed) {
          lastSentAt = now
          lastPercent = percent
          sendProgress(received, total)
        }
        callback(null, chunk)
      },
    })

    await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(dest))

    if (total > 0 && received < total) {
      throw new Error(`Загрузка прервана: получено ${received} из ${total} байт`)
    }
    sendProgress(received, total)

    // Установщик запускаем, но приложение не закрываем — пусть пользователь решает сам.
    try {
      const openError = await shell.openPath(dest)
      if (openError) console.warn('[volna] Не удалось запустить установщик:', openError)
    } catch (error) {
      console.warn('[volna] Не удалось запустить установщик:', formatErrorMessage(error))
    }
    return { ok: true, path: dest }
  } catch (error) {
    try {
      await fsp.rm(dest, { force: true })
    } catch {
      /* ignore */
    }
    return { ok: false, error: formatErrorMessage(error) }
  } finally {
    updateDownloadInProgress = false
  }
}

// ─────────────────────────────── Окно ───────────────────────────────

function getDevServerUrl() {
  const raw = typeof process.env.VITE_DEV_SERVER_URL === 'string' ? process.env.VITE_DEV_SERVER_URL.trim() : ''
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

/**
 * Навигация внутри окна разрешена только на dev-сервер (в разработке)
 * или на file:// внутри каталога приложения (в сборке).
 */
function isAllowedNavigation(rawUrl, devServerUrl) {
  let target
  try {
    target = new URL(rawUrl)
  } catch {
    return false
  }
  if (devServerUrl) {
    try {
      return new URL(devServerUrl).origin === target.origin
    } catch {
      return false
    }
  }
  if (target.protocol !== 'file:') return false
  try {
    const resolved = path.resolve(fileURLToPath(target))
    const appRoot = path.resolve(__dirname, '..')
    // На Windows сравниваем без учёта регистра: Chromium может нормализовать букву диска.
    const normalize = (value) => (process.platform === 'win32' ? value.toLowerCase() : value)
    const targetPath = normalize(resolved)
    const rootPath = normalize(appRoot)
    return targetPath === rootPath || targetPath.startsWith(rootPath + path.sep)
  } catch {
    return false
  }
}

/** Открывает http/https-ссылку в системном браузере. Остальные схемы игнорируются. */
async function openExternalSafe(rawUrl) {
  if (typeof rawUrl !== 'string') return
  const candidate = rawUrl.trim()
  if (!candidate || candidate.length > MAX_PATH_LENGTH) return
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    return
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return
  try {
    await shell.openExternal(parsed.toString())
  } catch (error) {
    console.warn('[volna] Не удалось открыть внешнюю ссылку:', formatErrorMessage(error))
  }
}

function notifyMaximizedState(win, maximized) {
  try {
    if (!win || win.isDestroyed()) return
    const contents = win.webContents
    if (!contents || contents.isDestroyed()) return
    contents.send('window:maximized-changed', typeof maximized === 'boolean' ? maximized : win.isMaximized())
  } catch {
    /* окно уже закрывается */
  }
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    return mainWindow
  }

  const devServerUrl = getDevServerUrl()
  const savedState = loadWindowState()
  const bounds = fitWindowBounds(savedState)
  const iconPath = path.join(__dirname, '..', 'resources', 'icon.png')

  /** @type {Electron.BrowserWindowConstructorOptions} */
  const options = {
    width: bounds.width,
    height: bounds.height,
    minWidth: WINDOW_MIN_WIDTH,
    minHeight: WINDOW_MIN_HEIGHT,
    frame: false,
    backgroundColor: WINDOW_BACKGROUND,
    show: false,
    autoHideMenuBar: true,
    title: APP_TITLE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      // Плеер не должен «засыпать» по таймерам, пока окно свёрнуто.
      backgroundThrottling: false,
    },
  }
  if (typeof bounds.x === 'number' && typeof bounds.y === 'number') {
    options.x = bounds.x
    options.y = bounds.y
  }
  if (fs.existsSync(iconPath)) options.icon = iconPath

  const win = new BrowserWindow(options)
  mainWindow = win

  win.removeMenu()

  // Показ окна только после первой отрисовки — без белой вспышки.
  let shown = false
  const reveal = () => {
    if (shown || win.isDestroyed()) return
    shown = true
    if (savedState && savedState.isMaximized) win.maximize()
    win.show()
  }
  win.once('ready-to-show', reveal)
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return // -3 = ERR_ABORTED (нормальная отмена навигации)
    console.error(`[volna] Не удалось загрузить интерфейс (${errorCode} ${errorDescription}): ${validatedURL}`)
    reveal()
  })

  // Сообщаем renderer'у о разворачивании/восстановлении окна (иконка кнопки в titlebar'е).
  win.on('maximize', () => notifyMaximizedState(win, true))
  win.on('unmaximize', () => notifyMaximizedState(win, false))

  // Внешние ссылки — в системный браузер, новые окна внутри приложения запрещены.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) void openExternalSafe(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (isAllowedNavigation(url, devServerUrl)) return
    event.preventDefault()
    if (isHttpUrl(url)) void openExternalSafe(url)
  })
  win.webContents.on('will-redirect', (event, url) => {
    if (isAllowedNavigation(url, devServerUrl)) return
    event.preventDefault()
  })

  // DevTools только в разработке: F12 или Ctrl+Shift+I (меню приложения отключено).
  if (devServerUrl) {
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || input.isAutoRepeat) return
      const key = typeof input.key === 'string' ? input.key : ''
      const isF12 = key === 'F12'
      const isToggleShortcut =
        (input.control === true || input.meta === true) && input.shift === true && key.toLowerCase() === 'i'
      if (!isF12 && !isToggleShortcut) return
      event.preventDefault()
      if (win.webContents.isDevToolsOpened()) win.webContents.closeDevTools()
      else win.webContents.openDevTools({ mode: 'detach' })
    })
  }

  win.on('close', () => saveWindowState(win))
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
    closeFolderWatchers()
  })

  if (devServerUrl) {
    win.loadURL(devServerUrl).catch((error) => {
      console.error('[volna] Не удалось загрузить dev-сервер:', formatErrorMessage(error))
      reveal()
    })
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html')).catch((error) => {
      console.error('[volna] Не удалось загрузить dist/index.html:', formatErrorMessage(error))
      reveal()
    })
  }

  return win
}

// ─────────────────────────────── IPC ───────────────────────────────

/** Безопасно находит окно по событию IPC: отсутствующий/чужой sender не должен ронять обработчик. */
function windowForEvent(event) {
  try {
    const sender = event && event.sender
    if (!sender) return null
    return BrowserWindow.fromWebContents(sender) || null
  } catch {
    return null
  }
}

function registerIpcHandlers() {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    isPackaged: app.isPackaged,
    userData: app.getPath('userData'),
  }))

  // ── Управление окном ──
  ipcMain.handle('window:minimize', (event) => {
    const win = windowForEvent(event)
    if (win && !win.isDestroyed()) win.minimize()
  })

  ipcMain.handle('window:toggleMaximize', (event) => {
    const win = windowForEvent(event)
    if (!win || win.isDestroyed()) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    const maximized = win.isMaximized()
    notifyMaximizedState(win, maximized)
    return maximized
  })

  ipcMain.handle('window:close', (event) => {
    const win = windowForEvent(event)
    if (!win || win.isDestroyed()) return
    // Откладываем закрытие на следующий тик, чтобы ipcRenderer.invoke успел получить
    // ответ до уничтожения renderer'а (иначе промис в renderer'е отклоняется).
    setImmediate(() => {
      if (!win.isDestroyed()) win.close()
    })
  })

  ipcMain.handle('window:isMaximized', (event) => {
    const win = windowForEvent(event)
    return Boolean(win && !win.isDestroyed() && win.isMaximized())
  })

  // ── Внешние ссылки ──
  ipcMain.handle('shell:openExternal', async (_event, url) => {
    await openExternalSafe(url)
  })

  // ── Локальная библиотека ──
  ipcMain.handle('local:pickFolder', async (event) => {
    const win = windowForEvent(event) || mainWindow
    const dialogOptions = {
      title: 'Выберите папку с музыкой',
      properties: ['openDirectory'],
    }
    const result = win ? await dialog.showOpenDialog(win, dialogOptions) : await dialog.showOpenDialog(dialogOptions)
    if (!result || result.canceled || !Array.isArray(result.filePaths) || result.filePaths.length === 0) return null
    const chosen = result.filePaths[0]
    if (typeof chosen !== 'string' || !path.isAbsolute(chosen)) return null
    return runScan([path.resolve(chosen)], { allowFiles: false })
  })

  ipcMain.handle('local:scanFolders', (_event, folders) => {
    return runScan(normalizeInputPaths(folders), { allowFiles: false })
  })

  ipcMain.handle('local:scanPaths', (_event, paths) => {
    return runScan(normalizeInputPaths(paths), { allowFiles: true })
  })

  ipcMain.handle('local:watchFolders', (_event, folders) => {
    startWatchingFolders(normalizeInputPaths(folders))
  })

  // ── Обновление ──
  ipcMain.handle('update:download', (event, url, fileName) => {
    return downloadUpdate(event, url, fileName)
  })
}

// ─────────────────────────────── Запуск приложения ───────────────────────────────

function bootstrap() {
  // Должно вызываться до ready: scheme становится standard/secure/fetchable/streamable.
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true,
      },
    },
  ])

  // Один экземпляр приложения: второй запуск фокусирует уже открытое окно.
  const hasSingleInstanceLock = app.requestSingleInstanceLock()
  if (!hasSingleInstanceLock) {
    app.quit()
    return
  }

  app.on('second-instance', () => {
    const win = mainWindow
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    if (!win.isVisible()) win.show()
    win.focus()
  })

  app.on('window-all-closed', () => {
    closeFolderWatchers()
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    closeFolderWatchers()
  })

  app
    .whenReady()
    .then(() => {
      app.setAppUserModelId(APP_ID)
      removeApplicationMenu()
      registerMediaProtocol()
      registerIpcHandlers()
      createMainWindow()

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
      })
    })
    .catch((error) => {
      console.error('[volna] Ошибка запуска приложения:', error)
      app.quit()
    })
}

if (!SKIP_BOOTSTRAP) bootstrap()

// Экспорт — для тестов (чистые помощники, сканер, протокол, загрузчик, bootstrap).
module.exports = {
  bootstrap,
  runScan,
  buildArtwork,
  handleMediaRequest,
  registerMediaProtocol,
  registerIpcHandlers,
  downloadUpdate,
  startWatchingFolders,
  closeFolderWatchers,
  loadWindowState,
  fitWindowBounds,
  saveWindowState,
  openExternalSafe,
  trackIdForPath,
  titleFromFileName,
  normalizeInputPaths,
  resolveByteRange,
  getAllowedUpdateUrl,
  sanitizeUpdateFileName,
  isHttpUrl,
  isAudioFileName,
  audioExtensionOf,
  isAllowedNavigation,
  AUDIO_EXTENSIONS,
  MIME_BY_EXTENSION,
}
