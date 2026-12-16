import clsx from 'clsx'
import {
  ArrowUpRight,
  AudioLines,
  BadgeCheck,
  Check,
  CircleCheck,
  CloudDownload,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Info,
  LoaderCircle,
  Monitor,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  Trash,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Switch } from '../components/Switch'
import { useEffectiveTheme } from '../hooks/useEffectiveTheme'
import { clearLocalLibrary } from '../lib/localImport'
import { isElectron, runtimePlatform } from '../lib/platform'
import {
  APP_VERSION,
  GITHUB_REPO,
  releasesUrl,
  repoUrl,
  updateAssetForPlatform,
} from '../lib/updates'
import { formatBytes, formatDateShort } from '../lib/format'
import { ACCENTS, useSettingsStore } from '../store/settings'
import { useLibraryStore } from '../store/library'
import { useUiStore } from '../store/ui'
import { useUpdateStore } from '../store/updates'
import type { ThemeMode } from '../types'

const THEME_OPTIONS: { id: ThemeMode; label: string; hint: string; Icon: typeof Sun }[] = [
  { id: 'system', label: 'Как в системе', hint: 'Автоматически', Icon: Monitor },
  { id: 'dark', label: 'Тёмная', hint: 'Для вечера и сцены', Icon: Moon },
  { id: 'light', label: 'Светлая', hint: 'Для дня и бумаги', Icon: Sun },
]

export function SettingsPage() {
  const theme = useSettingsStore((state) => state.theme)
  const accent = useSettingsStore((state) => state.accent)
  const autoScan = useSettingsStore((state) => state.autoScan)
  const autoUpdateCheck = useSettingsStore((state) => state.autoUpdateCheck)
  const setTheme = useSettingsStore((state) => state.setTheme)
  const setAccent = useSettingsStore((state) => state.setAccent)
  const setAutoScan = useSettingsStore((state) => state.setAutoScan)
  const setAutoUpdateCheck = useSettingsStore((state) => state.setAutoUpdateCheck)
  const effectiveTheme = useEffectiveTheme()
  const localTracks = useLibraryStore((state) => state.localTracks)
  const localFolders = useLibraryStore((state) => state.localFolders)
  const openConfirm = useUiStore((state) => state.openConfirm)
  const showToast = useUiStore((state) => state.showToast)
  const checking = useUpdateStore((state) => state.checking)
  const checked = useUpdateStore((state) => state.checked)
  const update = useUpdateStore((state) => state.update)
  const updateError = useUpdateStore((state) => state.error)
  const downloading = useUpdateStore((state) => state.downloading)
  const downloaded = useUpdateStore((state) => state.downloaded)
  const progress = useUpdateStore((state) => state.progress)
  const platform = runtimePlatform()
  const repo = repoUrl()
  const releases = releasesUrl()
  const androidAsset = update ? updateAssetForPlatform(update.assets, 'android') : undefined

  const checkUpdates = async () => {
    await useUpdateStore.getState().check()
  }

  const downloadUpdate = async () => {
    const result = await useUpdateStore.getState().download()
    if (result.ok) showToast('Установщик загружен и запущен', 'success')
    else if (result.error) showToast(result.error, 'error')
  }

  const clearLocal = () => {
    openConfirm({
      title: 'Очистить локальную библиотеку?',
      message: isElectron
        ? 'Локальные треки исчезнут из Volna, а папки перестанут отслеживаться. Файлы на диске останутся нетронутыми.'
        : 'Импортированные файлы будут удалены из памяти приложения.',
      confirmLabel: 'Очистить',
      danger: true,
      onConfirm: async () => {
        await clearLocalLibrary()
        showToast('Локальная библиотека очищена', 'info')
      },
    })
  }

  return (
    <div className="page settings-page">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Volna</p>
          <h1 className="page-title">Настройки</h1>
          <p className="page-sub">Внешний вид, локальная библиотека, обновления и информация о приложении.</p>
        </div>
      </header>

      <div className="settings-layout">
        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="settings-section-title">Внешний вид</h2>
            <p className="settings-section-sub">Тема и акцентный цвет применяются сразу и запоминаются.</p>
          </div>
          <div className="settings-card">
            <div className="settings-row settings-row--column">
              <div className="settings-row-title">Тема оформления</div>
              <div className="theme-options" role="radiogroup" aria-label="Тема оформления">
                {THEME_OPTIONS.map(({ id, label, hint, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={theme === id}
                    className={clsx('theme-option', theme === id && 'is-active')}
                    onClick={() => setTheme(id)}
                  >
                    <span className="theme-option-preview" aria-hidden="true">
                      <span className={clsx('theme-preview-swatch', id === 'system' ? (effectiveTheme === 'dark' ? 'is-dark' : 'is-light') : `is-${id}`)}>
                        <span className="theme-preview-bar" />
                        <span className="theme-preview-bar theme-preview-bar--short" />
                        <span className="theme-preview-dot" />
                      </span>
                    </span>
                    <span className="theme-option-text">
                      <span className="theme-option-name">
                        <Icon size={15} />
                        {label}
                      </span>
                      <span className="theme-option-hint">{hint}</span>
                    </span>
                    {theme === id && (
                      <span className="theme-option-check">
                        <Check size={13} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-divider" />

            <div className="settings-row settings-row--column">
              <div className="settings-row-title">Акцентный цвет</div>
              <div className="accent-options" role="radiogroup" aria-label="Акцентный цвет">
                {ACCENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={accent === item.id}
                    aria-label={item.label}
                    className={clsx('accent-option', accent === item.id && 'is-active')}
                    onClick={() => setAccent(item.id)}
                    title={item.label}
                  >
                    <span
                      className="accent-swatch"
                      style={{ background: `linear-gradient(135deg, ${item.colors[0]}, ${item.colors[1]})` }}
                    >
                      {accent === item.id && <Check size={15} />}
                    </span>
                    <span className="accent-name">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="settings-section-title">Локальная библиотека</h2>
            <p className="settings-section-sub">Музыка с вашего устройства. Файлы никуда не загружаются.</p>
          </div>
          <div className="settings-card">
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">Автообновление библиотеки</div>
                <div className="settings-row-text">
                  {isElectron
                    ? 'Пересканировать папки при запуске и следить за новыми файлами.'
                    : 'На Android и в веб-версии новые треки добавляются вручную через импорт.'}
                </div>
              </div>
              {isElectron ? (
                <Switch checked={autoScan} onChange={setAutoScan} label="Автообновление локальной библиотеки" />
              ) : (
                <span className="settings-badge">Вручную</span>
              )}
            </div>
            <div className="settings-divider" />
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">Локальные треки</div>
                <div className="settings-row-text">
                  {localTracks.length > 0
                    ? `${localTracks.length} ${localTracks.length === 1 ? 'трек' : localTracks.length < 5 ? 'трека' : 'треков'}${isElectron && localFolders.length > 0 ? ` · ${localFolders.length} ${localFolders.length === 1 ? 'папка' : localFolders.length < 5 ? 'папки' : 'папок'}` : ''}`
                    : 'Вы ещё не добавили ни одного трека.'}
                </div>
              </div>
              <div className="settings-row-actions">
                <Link to="/local" className="btn btn--ghost btn--sm">
                  <FolderOpen size={15} />
                  Открыть
                </Link>
                {localTracks.length > 0 && (
                  <button type="button" className="btn btn--ghost btn--sm btn--danger-ghost" onClick={clearLocal}>
                    <Trash size={15} />
                    Очистить
                  </button>
                )}
              </div>
            </div>
            <div className="settings-divider" />
            <div className="settings-note">
              <HardDrive size={16} />
              <span>
                Volna читает теги и обложки, но не изменяет и не перекодирует файлы. На Android импорт копируется в память приложения.
              </span>
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="settings-section-title">Обновления</h2>
            <p className="settings-section-sub">
              {isElectron ? 'Windows-версия проверяет релизы на GitHub и может скачать установщик.' : 'Android-версия проверяет релизы на GitHub и открывает APK в браузере.'}
            </p>
          </div>
          <div className="settings-card">
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">Текущая версия</div>
                <div className="settings-row-text">
                  Volna {APP_VERSION} · {platform === 'electron' ? 'Windows' : platform === 'android' ? 'Android' : 'веб-версия'}
                  {GITHUB_REPO ? (
                    <>
                      {' · '}
                      <a href={repo ?? undefined} target="_blank" rel="noreferrer" className="settings-inline-link">
                        {GITHUB_REPO} <ExternalLink size={12} />
                      </a>
                    </>
                  ) : null}
                </div>
              </div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => void checkUpdates()} disabled={checking || !GITHUB_REPO}>
                {checking ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}
                {checking ? 'Проверяем…' : 'Проверить обновления'}
              </button>
            </div>

            <div className="settings-divider" />

            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">Проверять при запуске</div>
                <div className="settings-row-text">Тихо проверять наличие новой версии через несколько секунд после старта.</div>
              </div>
              <Switch checked={autoUpdateCheck} onChange={setAutoUpdateCheck} label="Проверять обновления при запуске" />
            </div>

            {!GITHUB_REPO && (
              <>
                <div className="settings-divider" />
                <div className="settings-note settings-note--info">
                  <Info size={16} />
                  <span>
                    Эта сборка не привязана к GitHub-репозиторию. Опубликуйте проект и соберите его через GitHub Actions — или задайте{' '}
                    <code>VITE_GITHUB_REPO=владелец/репозиторий</code> при сборке, чтобы включить проверку обновлений.
                  </span>
                </div>
              </>
            )}

            {checked && update && (
              <>
                <div className="settings-divider" />
                <div className="update-card">
                  <div className="update-head">
                    <span className="update-icon">
                      <CloudDownload size={20} />
                    </span>
                    <div className="update-head-text">
                      <div className="update-title">
                        Доступно обновление <span className="update-version">v{update.version}</span>
                      </div>
                      <div className="update-sub">
                        {update.name && update.name !== update.tag ? `${update.name} · ` : ''}
                        {update.publishedAt ? formatDateShort(update.publishedAt) : 'новый релиз'}
                      </div>
                    </div>
                  </div>
                  {update.notes && <div className="update-notes">{update.notes}</div>}

                  {platform === 'electron' && (
                    <>
                      <div className="update-actions">
                        <button type="button" className="btn btn--primary" onClick={() => void downloadUpdate()} disabled={downloading || downloaded}>
                          {downloading ? (
                            <LoaderCircle size={16} className="spin" />
                          ) : downloaded ? (
                            <CircleCheck size={16} />
                          ) : (
                            <CloudDownload size={16} />
                          )}
                          {downloading ? `Загрузка… ${progress}%` : downloaded ? 'Установщик запущен' : 'Скачать и установить'}
                        </button>
                        <a href={update.pageUrl} target="_blank" rel="noreferrer" className="btn btn--ghost">
                          Открыть релиз <ArrowUpRight size={15} />
                        </a>
                      </div>
                      {(downloading || downloaded) && (
                        <div className="update-progress">
                          <span style={{ width: `${downloaded ? 100 : progress}%` }} />
                        </div>
                      )}
                      {downloaded && (
                        <div className="update-hint">Установщик загружен и открыт. Следуйте его подсказкам — Volna обновится поверх текущей версии.</div>
                      )}
                      {!updateAssetForPlatform(update.assets, 'windows') && (
                        <div className="update-hint update-hint--warn">В релизе не найден установщик для Windows — скачайте его со страницы релиза.</div>
                      )}
                    </>
                  )}

                  {platform === 'android' && (
                    <>
                      <div className="update-actions">
                        <a
                          href={androidAsset?.url || update.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn--primary"
                        >
                          <Download size={16} />
                          {androidAsset ? `Скачать APK${androidAsset.size ? ` · ${formatBytes(androidAsset.size)}` : ''}` : 'Открыть релиз'}
                        </a>
                      </div>
                      <div className="update-hint">
                        После загрузки откройте APK и разрешите установку из этого источника. Для установки поверх текущей версии APK должен быть подписан тем же ключом.
                      </div>
                    </>
                  )}

                  {platform === 'web' && (
                    <div className="update-actions">
                      <a href={update.pageUrl} target="_blank" rel="noreferrer" className="btn btn--primary">
                        Открыть релиз <ArrowUpRight size={15} />
                      </a>
                    </div>
                  )}
                </div>
              </>
            )}

            {checked && !update && !updateError && (
              <>
                <div className="settings-divider" />
                <div className="update-success">
                  <CircleCheck size={17} />
                  <span>У вас последняя версия — Volna {APP_VERSION}.</span>
                  {releases && (
                    <a href={releases} target="_blank" rel="noreferrer" className="settings-inline-link">
                      Все релизы <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </>
            )}

            {updateError && (
              <>
                <div className="settings-divider" />
                <div className="update-error" role="alert">
                  <Info size={17} />
                  <span>{updateError}</span>
                </div>
              </>
            )}
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="settings-section-title">О приложении</h2>
          </div>
          <div className="settings-card about-card">
            <div className="about-head">
              <Logo />
              <span className="about-version">v{APP_VERSION}</span>
            </div>
            <p className="about-text">
              Volna — лаконичный музыкальный плеер для Windows и Android. Онлайн-каталог Audius, ваши локальные файлы, плейлисты и
              «Понравилось» — в одном спокойном интерфейсе.
            </p>
            <div className="about-chips">
              <span className="about-chip">React</span>
              <span className="about-chip">Electron</span>
              <span className="about-chip">Capacitor</span>
              <span className="about-chip">Audius API</span>
              <span className="about-chip">TypeScript</span>
            </div>
            <div className="about-links">
              <a href="https://audius.co" target="_blank" rel="noreferrer" className="about-link">
                <AudioLines size={16} />
                Каталог Audius
                <ExternalLink size={12} />
              </a>
              {repo && (
                <a href={repo} target="_blank" rel="noreferrer" className="about-link">
                  <BadgeCheck size={16} />
                  Исходный код
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
            <div className="settings-note about-legal">
              <Shield size={16} />
              <span>
                Volna — независимый open-source проект под лицензией MIT. Он не связан со Spotify, Apple Music и Яндекс Музыкой.
                Онлайн-треки предоставляет открытая платформа Audius: их загружают сами артисты, права принадлежат авторам. Локальные
                файлы воспроизводятся только с вашего устройства.
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
