import clsx from 'clsx'
import {
  AudioLines,
  FileMusic,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  Trash,
  Upload,
  X,
} from 'lucide-react'
import { ChangeEvent, DragEvent, useRef, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Switch } from '../components/Switch'
import { TrackList } from '../components/TrackList'
import {
  clearLocalLibrary,
  importDroppedPaths,
  importLocalFiles,
  pickElectronFolder,
  removeElectronFolder,
  removeLocalTracksFromLibrary,
  rescanElectronFolders,
} from '../lib/localImport'
import { formatBytes, formatTotalDuration, tracksLabel } from '../lib/format'
import { isElectron, runtimePlatform } from '../lib/platform'
import { useLibraryStore } from '../store/library'
import { usePlayerStore } from '../store/player'
import { useCurrentTrack } from '../store/selectors'
import { useSettingsStore } from '../store/settings'
import { useUiStore } from '../store/ui'
import type { Track } from '../types'

const FORMATS = ['MP3', 'FLAC', 'M4A', 'AAC', 'OGG', 'OPUS', 'WAV']

export function LocalFilesPage() {
  const localTracks = useLibraryStore((state) => state.localTracks)
  const localFolders = useLibraryStore((state) => state.localFolders)
  const autoScan = useSettingsStore((state) => state.autoScan)
  const setAutoScan = useSettingsStore((state) => state.setAutoScan)
  const scan = useUiStore((state) => state.scan)
  const showToast = useUiStore((state) => state.showToast)
  const openConfirm = useUiStore((state) => state.openConfirm)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const toggle = usePlayerStore((state) => state.toggle)
  const current = useCurrentTrack()
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const platform = runtimePlatform()
  const electron = isElectron
  const totalSize = localTracks.reduce((sum, track) => sum + (track.fileSize || 0), 0)
  const totalDuration = localTracks.reduce((sum, track) => sum + (track.duration || 0), 0)
  const playingFromLocal = Boolean(current && isPlaying && localTracks.some((track) => track.id === current.id))

  const importFiles = async (files: File[]) => {
    const audioFiles = files.filter((file) => file.type.startsWith('audio/') || /\.(mp3|flac|m4a|m4b|aac|ogg|opus|wav|webm)$/i.test(file.name))
    if (audioFiles.length === 0) {
      showToast('Среди выбранных файлов нет аудио', 'info')
      return
    }
    const result = await importLocalFiles(audioFiles)
    if (result.tracks.length > 0) {
      showToast(`Добавлено ${tracksLabel(result.tracks.length)}${result.failed ? ` · не удалось: ${result.failed}` : ''}`, 'success')
    } else {
      showToast('Не удалось импортировать файлы — проверьте формат', 'error')
    }
  }

  const onInputChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    await importFiles(files)
  }

  const onPickFolder = async () => {
    await pickElectronFolder()
  }

  const onRescan = async () => {
    await rescanElectronFolders()
  }

  const onRemoveFolder = async (folder: string) => {
    await removeElectronFolder(folder)
  }

  const onRemoveTrack = (track: Track) => {
    openConfirm({
      title: 'Удалить импорт?',
      message: `«${track.title} — ${track.artist}» будет удалён из памяти приложения, из «Понравилось» и из плейлистов. Оригинальный файл на устройстве не пострадает.`,
      confirmLabel: 'Удалить импорт',
      danger: true,
      onConfirm: async () => {
        await removeLocalTracksFromLibrary([track.id])
        showToast('Трек удалён из библиотеки', 'info')
      },
    })
  }

  const onClear = () => {
    openConfirm({
      title: 'Очистить локальную библиотеку?',
      message: electron
        ? 'Все локальные треки исчезнут из Volna, а папки перестанут отслеживаться. Файлы на диске останутся нетронутыми.'
        : 'Импортированные файлы будут удалены из памяти приложения. Оригиналы на устройстве останутся нетронутыми.',
      confirmLabel: 'Очистить',
      danger: true,
      onConfirm: async () => {
        await clearLocalLibrary()
        showToast('Локальная библиотека очищена', 'info')
      },
    })
  }

  const playAll = () => {
    if (localTracks.length === 0) return
    if (playingFromLocal) toggle()
    else playQueue(localTracks, 0, 'Локальные файлы')
  }

  const shuffle = () => {
    if (localTracks.length === 0) return
    playQueue(localTracks, Math.floor(Math.random() * localTracks.length), 'Локальные файлы', { shuffle: true })
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return
    event.preventDefault()
    setDragActive(true)
  }

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null
    if (next && event.currentTarget.contains(next)) return
    setDragActive(false)
  }

  const onDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    if (electron && window.volna) {
      const paths = Array.from(event.dataTransfer.files)
        .map((file) => {
          try {
            return window.volna?.pathForFile(file) || ''
          } catch {
            return ''
          }
        })
        .filter(Boolean)
      if (paths.length > 0) await importDroppedPaths(paths)
      else showToast('Не удалось определить путь к файлам', 'error')
    } else {
      await importFiles(Array.from(event.dataTransfer.files))
    }
  }

  const toggleAutoScan = (value: boolean) => {
    setAutoScan(value)
    if (value && electron && localFolders.length > 0) void rescanElectronFolders({ quiet: true })
  }

  const openPicker = () => {
    if (electron) void onPickFolder()
    else inputRef.current?.click()
  }

  return (
    <div
      className="page local-page"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(event) => void onDrop(event)}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.flac,.m4a,.m4b,.aac,.ogg,.opus,.wav,.webm"
        multiple
        className="visually-hidden"
        onChange={(event) => void onInputChange(event)}
        tabIndex={-1}
        aria-hidden="true"
      />

      <header className="page-head page-head--row">
        <div>
          <p className="page-eyebrow">Локальная библиотека</p>
          <h1 className="page-title">Локальные файлы</h1>
          <p className="page-sub">
            Ваша музыка — как есть: полное качество, оригинальные версии, без сжатия и загрузки в облако.
          </p>
        </div>
        <div className="page-head-actions">
          {electron ? (
            <>
              <button type="button" className="btn btn--primary" onClick={() => void onPickFolder()} disabled={scan.active}>
                <FolderPlus size={17} />
                Добавить папку
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => void onRescan()} disabled={scan.active || localFolders.length === 0}>
                <RefreshCw size={16} className={scan.active ? 'spin' : undefined} />
                Обновить
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--primary" onClick={openPicker} disabled={scan.active}>
              <Plus size={17} />
              Выбрать файлы
            </button>
          )}
          {localTracks.length > 0 && (
            <button type="button" className="btn btn--ghost btn--danger-ghost" onClick={onClear}>
              <Trash size={16} />
              Очистить
            </button>
          )}
        </div>
      </header>

      {scan.active && (
        <div className="scan-banner" role="status" aria-live="polite">
          <span className="scan-spinner">
            <LoaderCircle size={18} className="spin" />
          </span>
          <div className="scan-info">
            <div className="scan-title">
              {scan.label || (electron ? 'Сканирование папок…' : 'Импорт файлов…')}
              {scan.total > 0 && (
                <span className="scan-count">
                  {scan.done} / {scan.total}
                </span>
              )}
            </div>
            <div className={`scan-progress${scan.total === 0 ? ' is-indeterminate' : ''}`}>
              <span style={{ width: scan.total > 0 ? `${Math.min(100, Math.round((scan.done / scan.total) * 100))}%` : '38%' }} />
            </div>
          </div>
        </div>
      )}

      {electron && localFolders.length > 0 && (
        <section className="local-folders-panel">
          <div className="local-folders-head">
            <div className="local-folders-title">
              <FolderOpen size={17} />
              Отслеживаемые папки
              <span className="local-folders-count">{localFolders.length}</span>
            </div>
            <label className="local-autoscan">
              <span>Автообновление</span>
              <Switch checked={autoScan} onChange={toggleAutoScan} label="Автоматически добавлять новые файлы" />
            </label>
          </div>
          <div className="folder-chips">
            {localFolders.map((folder) => (
              <span className="folder-chip" key={folder} title={folder}>
                <FolderOpen size={14} />
                <span className="folder-chip-path">{folder}</span>
                <button
                  type="button"
                  className="folder-chip-remove"
                  onClick={() => void onRemoveFolder(folder)}
                  aria-label={`Убрать папку ${folder} из библиотеки`}
                  title="Убрать папку из библиотеки (файлы на диске останутся)"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
          <p className="local-folders-hint">
            {autoScan
              ? 'Новые файлы в этих папках появятся в библиотеке автоматически — Volna следит за изменениями.'
              : 'Автообновление выключено: нажмите «Обновить», чтобы подхватить новые файлы.'}
          </p>
        </section>
      )}

      {localTracks.length === 0 && !scan.active ? (
        <div className="local-empty">
          <div className="local-dropzone-art" aria-hidden="true">
            <div className="local-dropzone-disc">
              <AudioLines size={44} />
            </div>
            <span className="local-dropzone-note local-dropzone-note--one">
              <FileMusic size={17} />
            </span>
            <span className="local-dropzone-note local-dropzone-note--two">
              <Upload size={17} />
            </span>
          </div>
          <div className="local-empty-body">
            <div className="local-empty-eyebrow">Только ваша музыка</div>
            <h2 className="local-empty-title">Добавьте свою коллекцию</h2>
            <p className="local-empty-desc">
              {electron
                ? 'Выберите папку с музыкой — Volna просканирует вложенные папки, прочитает теги и обложки. Файлы останутся на диске, ничего не копируется и не загружается в интернет.'
                : platform === 'android'
                  ? 'Выберите аудиофайлы — они сохранятся в памяти приложения и будут доступны офлайн. Оригиналы не изменяются.'
                  : 'Выберите аудиофайлы — они сохранятся в локальном хранилище браузера и будут доступны офлайн.'}
            </p>
            <div className="local-empty-actions">
              <button type="button" className="btn btn--primary" onClick={openPicker}>
                {electron ? <FolderPlus size={17} /> : <Plus size={17} />}
                {electron ? 'Выбрать папку' : 'Выбрать файлы'}
              </button>
            </div>
            <div className="format-row">
              {FORMATS.map((format) => (
                <span className="format-chip" key={format}>
                  {format}
                </span>
              ))}
            </div>
            <div className="local-privacy">
              <HardDrive size={15} />
              <span>Файлы не покидают устройство. Volna не сжимает, не перекодирует и не загружает их в сеть.</span>
            </div>
            {(electron || platform === 'web') && (
              <div className="local-drop-hint">
                <Upload size={15} />
                {electron ? 'Можно перетащить папку или файлы прямо в окно' : 'Можно перетащить файлы прямо в окно'}
              </div>
            )}
          </div>
        </div>
      ) : (
        localTracks.length > 0 && (
          <section className="local-tracks">
            <div className="local-tracks-summary">
              <div className="local-tracks-stats">
                <span className="local-stat-strong">{tracksLabel(localTracks.length)}</span>
                {totalSize > 0 && <span>· {formatBytes(totalSize)}</span>}
                {totalDuration > 0 && <span>· {formatTotalDuration(totalDuration)}</span>}
              </div>
              <div className="local-tracks-actions">
                <button type="button" className="btn btn--accent btn--sm" onClick={playAll}>
                  {playingFromLocal ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="play-offset" />}
                  {playingFromLocal ? 'Пауза' : 'Слушать'}
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={shuffle}>
                  <Shuffle size={15} />
                  Перемешать
                </button>
              </div>
            </div>
            <TrackList
              tracks={localTracks}
              contextLabel="Локальные файлы"
              onRemoveTrack={electron ? undefined : onRemoveTrack}
            />
            {electron && (
              <div className="local-tracks-footnote">
                <HardDrive size={14} />
                Треки читаются прямо с диска. Чтобы убрать отдельный трек — уберите папку или удалите файл и нажмите «Обновить».
              </div>
            )}
          </section>
        )
      )}

      {dragActive && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-inner">
            <span className="drop-overlay-icon">
              <Upload size={30} />
            </span>
            <span className="drop-overlay-title">Отпустите, чтобы добавить в библиотеку</span>
            <span className="drop-overlay-sub">Аудиофайлы и папки с музыкой</span>
          </div>
        </div>
      )}
    </div>
  )
}
