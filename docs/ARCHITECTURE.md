# Архитектура Volna

Краткая карта проекта для тех, кто хочет читать и менять код.

## Стек

| Слой | Технологии |
|---|---|
| UI | React 19, TypeScript, Vite 8, Zustand 5, React Router (HashRouter), lucide-react, Onest Variable |
| Windows | Electron 45 (frameless, preload + contextBridge, CJS main), `music-metadata`, `electron-builder` 26 (NSIS x64) |
| Android | Capacitor 9.2 (Android SDK 37, JDK 21, Gradle 9.8.2), `@capacitor/app`, `@capacitor/status-bar`, `@capacitor/assets` |
| Аудио | один `HTMLAudioElement` (Web Audio не требуется), Media Session API, кастомный протокол с Range на Windows |
| Хранение | IndexedDB (`volna`: `kv` + `blobs`) для библиотеки и локальных файлов; `localStorage` для настроек и очереди |
| Онлайн | публичный API Audius (`https://api.audius.co/v1`), без ключей |

## Структура

```
src/
  App.tsx                  маршруты, темы, оверлеи, запуск движка/синхронизации
  main.tsx                 React root + ErrorBoundary + HashRouter
  types.ts                 Track, Artist, Collection, Playlist, мост window.volna
  lib/
    audius.ts              API Audius, нормализация, зеркала обложек, кэш
    hooks/useAudioEngine.ts   единственный владелец Audio, очередь/перемотка/MediaSession
    localImport.ts         импорт файлов, blob'ы, Electron-скан, watcher, сканы
    db.ts                  IndexedDB + storage для Zustand
    updates.ts             GitHub Releases, сравнение версий, выбор ассета
    format.ts / platform.ts
  store/
    player.ts              очередь, order/orderPos (shuffle), repeat, громкость, persist
    library.ts             likes, playlists, localTracks, recent, followedArtists
    settings.ts            тема, акцент, автообновление
    ui.ts / updates.ts     тосты, контекстное меню, диалоги, прогресс обновления
  components/              Sidebar, Topbar, PlayerBar, MiniPlayer, NowPlaying, QueuePanel,
                           TrackCard/TrackRow, ArtistCard, PlaylistCard, ContextMenu, …
  pages/                   Home, Search, Artist, Collection, Liked, Playlists, Playlist,
                           Artists, Albums, Album, LocalFiles, Library, Settings
  styles/                  tokens / base / shell / home / pages / player / responsive
electron/
  main.cjs                 окно, IPC, сканер, протокол volna-media://, watcher, загрузка обновлений
  preload.cjs              contextBridge → window.volna (18 методов/событий)
android/                   проект Capacitor 9 (генерируется `cap add android`, кастомизирован)
assets/                    исходники иконок/сплэшей для @capacitor/assets
resources/                 icon.png / icon.ico для Windows
docs/                      брендинг, скриншоты, эта документация
scripts/gradle.mjs         запуск Gradle из корня репозитория
```

## Поток данных

```
Audius API ──fetch──> normalizeTrack() ──> cache (sessionStorage)
                                              │
                                         Home / Search / Artist / Collection
                                              │ playQueue(tracks, i, context)
                                              ▼
                                     usePlayerStore (queue, order, orderPos)
                                              │
                                     useAudioEngine (AudioElement)
                                              │
                      Audius /v1/tracks/{id}/stream   или   volna-media://… / blob:

Локальные файлы:
  Windows: dialog → main.cjs scan (music-metadata + nativeImage) → Track[] → library store
           fs.watch → local:changed → rescan → reconcile likes/playlists/recent
  Android: <input file> → jsmediatags + Audio duration → IndexedDB blobs + library store
```

## Плеер

- В сторе хранятся `queue: Track[]`, `order: number[]` и `orderPos`. `order` — это порядок воспроизведения; при shuffle он начинается с выбранного трека, далее — случайные. Это даёт корректные «назад/вперёд», повтор и отображение очереди.
- `next(auto)` различает конец трека и ручное нажатие: на последнем треке при `repeat=off` автопереход останавливает воспроизведение, а ручное «следующий» запускает очередь заново. `repeat=one` зацикливает трек в движке. `repeat=all` пересобирает порядок.
- `prev()` сначала перематывает в начало, если прошло > 3 секунд; затем идёт по `order`.
- `playQueue`/`playNext`/`addToQueue` меняют только стор; движок реагирует на смену текущего трека. При ошибке загрузки ставится `error`, показывается тост; повторный `play` увеличивает `reloadToken` и перезагружает источник.
- Media Session API отдаёт ОС название, исполнителя, обложку, play/pause/next/prev/seek; на Windows это медиа-оверлей и медиа-клавиши.
- Громкость/`muted`, `shuffle`, `repeat`, очередь и позиция сохраняются в `localStorage` (`volna-player`); после перезапуска трек восстанавливается на паузе. Позиция внутри трека не сохраняется.
- Текущий трек добавляется в «Недавно вы слушали» при фактическом старте воспроизведения.

Горячие клавиши: `Space` — плей/пауза; `←/→` — ±5 с на экране «Сейчас играет»; `Ctrl/Cmd+K` — поиск (на десктопе; на мобильном открывает вкладку поиска). `Esc` закрывает оверлеи.

## Хранение

- **`volna-library`** (IndexedDB `kv`): `likes`, `playlists`, `localTracks`, `localFolders`, `recent`, `followedArtists`. `partialize` исключает методы. При изменении локальной библиотеки снимки локальных треков обновляются в лайках, плейлистах и истории, а исчезнувшие — удаляются.
- **`blobs`** (IndexedDB): аудиофайлы, импортированные на Android/в веб-версии. Локальные обложки лежат data-URL'ами в метаданных трека (≤ 320 px JPEG).
- **`volna-settings`**, **`volna-player`** — `localStorage`.
- `sessionStorage` — кэш каталога (лента, поиск, подборки, артисты) на 5–10 минут; при сетевой ошибке используется устаревший кэш.
- Никаких аккаунтов, аналитики и облачной синхронизации. Всё хранится на устройстве.

## Windows (Electron)

`electron/main.cjs`:

- Окно 1320×850 (min 1024×700), `frame: false`, `backgroundColor #0b0b0e`, `show: false` до `ready-to-show`; состояние окна (размер/позиция/maximized) пишется в `userData/window-state.json`.
- Безопасность: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`, `webSecurity: true`; навигация ограничена dev-сервером или `dist/index.html`; внешние ссылки — только `http/https` через `shell.openExternal`. Меню приложения отключено; F12/Ctrl+Shift+I — только в dev.
- IPC (`invoke`): `app:info`, `window:minimize|toggleMaximize|close|isMaximized`, `shell:openExternal`, `local:pickFolder|scanFolders|scanPaths|watchFolders`, `update:download`.
  События: `window:maximized-changed`, `local:scan-progress`, `local:changed`, `update:progress`.
- `local:*` валидируют аргументы, читают теги через динамический `import('music-metadata')` (ESM внутри asar), обложки уменьшаются `nativeImage` до 300 px JPEG. Скан — пул из 5 воркеров, прогресс `done/total`, id = `local:` + SHA-1 от нормализованного пути (16 hex). Расширения: mp3, flac, m4a, m4b, aac, ogg, opus, wav, webm.
- `fs.watch(folder, { recursive: true })`, debounce 1.2 с → `local:changed`. `watchFolders` заменяет старые watcher'ы; при закрытии окна они освобождаются.
- `volna-media://media?path=…` (зарегистрирован как privileged): только абсолютные пути к аудиофайлам, один Range-диапазон, 200/206/416/404/405, HEAD, MIME-карта, `Readable.toWeb`, CORS `*`.
- Загрузка обновлений: allowlist хостов GitHub/`*.githubusercontent.com`, имя файла санитизируется, поток в `%TEMP%/volna-updates`, прогресс, затем `shell.openPath`; приложение не завершается само.
- `preload.cjs` отдаёт `window.volna` из 18 полей; `pathForFile` вызывает `webUtils.getPathForFile` для drag & drop.

## Android (Capacitor 9)

- `capacitor.config.ts`: `appId app.volna.music`, `webDir dist`, `webDir` копируется `cap sync`; `StatusBar` — тёмный/светлый стиль по теме; `MainActivity` включает `EdgeToEdge.enable(this)`, `index.html` содержит `viewport-fit=cover`, CSS использует `env(safe-area-inset-*)`.
- WebView: доступ к `https://api.audius.co`, `https://api.github.com`, CDN Audius; локальные файлы хранятся в IndexedDB, поэтому перезапуск приложения их не теряет.
- Аппаратная «Назад»: закрывает диалог/меню/очередь/«Сейчас играет», затем `history.back()`, иначе `App.exitApp()`.
- Иконки и сплэши сгенерированы `@capacitor/assets` из `assets/` (бренд-плитка + волна).
- **Ограничение 0.1.0:** фоновое воспроизведение не оформлено как Media3 foreground service с медиа-уведомлением. В WebView звук может продолжиться при сворачивании, но ОС вправе его приостановить; надёжный фон и уведомление — следующий шаг. APK собирается в `assembleDebug` (подпись debug-ключом).

## Обновления

`src/lib/updates.ts` и `src/store/updates.ts`:

1. `__GITHUB_REPO__` подставляется Vite при сборке из `VITE_GITHUB_REPO` или `GITHUB_REPOSITORY` (GitHub Actions задаёт последнее автоматически). В локальной сборке без этих переменных репозиторий пуст → проверка показывает понятное объяснение.
2. `GET https://api.github.com/repos/{repo}/releases/latest`; сравнение semver; выбор ассета: Windows — `*Setup*.exe`/`.exe`, Android — `.apk`.
3. При старте (если включено) — тихая проверка и тост «Доступно обновление …». В «Настройки → Обновления» — ручная проверка, заметки релиза, версия.
4. Windows: `update:download` качает и запускает установщик NSIS (oneClick, per-user), затем пользователь проходит мастер/перезапуск. Android: открывается ссылка на APK во внешнем браузере; установка поверх возможна при той же подписи (сейчас debug).
5. Это не electron-updater: автоустановка без участия пользователя не выполняется. Проверка и скачивание автоматизированы; подпись установщика отсутствует, SmartScreen покажет предупреждение.

## Сборка

- `pnpm build` → `dist/` (Vite; base `./` для `file://`).
- `pnpm build:win` → `release/Volna-Setup-<version>.exe` (+ `release/win-unpacked/`).
- `pnpm build:android` → `jsmediatags`-фикс через алиас Vite; `cap sync android`; `scripts/gradle.mjs assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.
- `pnpm typecheck` → `tsc --noEmit`.
- CI (`ci.yml`): typecheck + сборка рендерера на каждый push/PR. Release (`release.yml`) по тегу `v*` собирает Windows и Android на разных раннерах, затем публикует GitHub Release с двумя файлами.

## Проверки 0.1.0

- `tsc --noEmit`, `vite build` — без ошибок.
- Playwright (Edge) по собранному `dist`: главная, поиск, артист, подборка, лайки, плейлисты, «Сейчас играет», очередь, темы, настройки, локальные файлы, мобильная раскладка 390×844 (без горизонтального оверфлоу).
- Electron 45 (запуск через Explorer + CDP): preload-мост (18 ключей), кастомный titlebar, воспроизведение Audius, локальный скан через диалог (4 файла: ID3-теги, обложки 300 px, длительность), `volna-media://` Range/seek (переход на 2:08), watcher (+1 трек), maximize/restore.
- Упакованная сборка (`release/win-unpacked/Volna.exe`): `isPackaged=true`, скан `music-metadata` из `app.asar` (теги/обложки/длительности), стриминг Audius.
- Android: `assembleDebug` успешен, APK ≈9 МБ, подпись v2, `minSdk 26`, `targetSdk 37`, `versionName 0.1.0`, иконки/сплэши на месте. **Не проверялось на устройстве/эмуляторе** — в среде сборки не было доступного Android-устройства.
- NSIS-установщик собран (122 МБ), но не устанавливался в систему; проверялся `win-unpacked`.
- Чистый клон проверен отдельно: `pnpm install --frozen-lockfile` (pnpm 11, `allowBuilds`, hoisted-слой, postinstall скачивает Electron), `tsc`, `vite build`, `electron-builder --win nsis` с pnpm в `PATH`, затем `cap sync android` + `assembleDebug` из одних только отслеживаемых git-файлов. Сценарий CI с `ELECTRON_SKIP_BINARY_DOWNLOAD=1` (electron-builder скачивает свой Electron) тоже проходит.

## Страница приложения (GitHub Pages)

- `docs/index.html` + `docs/site.css` + `docs/site.js` — статический лендинг без сборки и внешних CDN; шрифты Onest (`@fontsource-variable/onest`, OFL) скопированы в `docs/fonts/`; `.nojekyll` отключает Jekyll.
- Секции: hero с реальным скриншотом, цифры, 6 карточек возможностей, 6 desktop- и 5 mobile-скриншотов (лайтбокс на нативном `<dialog>`: стрелки, Esc, кнопка закрытия, счётчик), источники, две карточки загрузки, 12 вопросов FAQ (одновременно открыт один `<details>`), CTA, футер.
- `site.js` определяет репозиторий: владелец из `*.github.io`, имя — первый сегмент path (или `<owner>.github.io` для корня); override — `?repo=owner/repo` или `<html data-repo="...">`. Подставляет ссылки GitHub/Issues/README/SOURCES/лицензии/скриншотов и `releases/latest/download/Volna-Setup-0.1.0.exe` / `Volna-0.1.0.apk`. Без GitHub ссылки на скачивание локально ведут в `../release/`.
- GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `docs` (инструкция в README). Страница проверена в Edge: 1440×900, 390×844 (DPR 2), 1024×768, 768×900, 360×780 — без горизонтального скролла; 14/14 изображений, 36/36 reveal-блоков; FAQ переключается, лайтбокс открывается/листается/закрывается по Esc, ошибок консоли и 404 нет.
