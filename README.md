<p align="center">
  <img src="docs/brand/banner.png" alt="Volna — музыка без лишнего" width="100%">
</p>

<p align="center">
  <b>Лаконичный музыкальный плеер для Windows и Android.</b><br>
  Открытый каталог Audius без 30-секундных обрезков + ваша локальная библиотека.
</p>

<p align="center">
  <img alt="Windows 10/11" src="https://img.shields.io/badge/Windows-10%2F11%20x64-111827?style=flat-square&logo=windows11&logoColor=white">
  <img alt="Android 8+" src="https://img.shields.io/badge/Android-8.0%2B-34A853?style=flat-square&logo=android&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white">
  <img alt="Capacitor 9" src="https://img.shields.io/badge/Capacitor-9-119EFF?style=flat-square&logo=capacitor&logoColor=white">
  <img alt="MIT" src="https://img.shields.io/badge/лицензия-MIT-FF6B57?style=flat-square">
</p>

---

**Volna** — независимый open-source плеер, который сочетает спокойную тёмную эстетику Spotify, тёплый акцент на обложках и типографике и полированную простоту Apple Music. Внутри — полноценный плеер, поиск по открытому каталогу [Audius](https://audius.co), плейлисты, «Понравилось», локальные файлы и аккуратное обновление по воздуху через GitHub Releases.

> **Музыка принадлежит авторам.** Volna не качает треки из пиратских источников, не обходит DRM и не взламывает платные сервисы. Он играет то, что артисты сами выложили в Audius, и то, что лежит у вас на устройстве. Подробности — в [docs/SOURCES.md](docs/SOURCES.md).

> **Страница приложения:** [`docs/index.html`](docs/index.html) — отдельный лендинг с галереей скриншотов, FAQ и кнопками скачивания. После включения GitHub Pages он доступен по адресу `https://<логин>.github.io/volna/` (инструкция — ниже).

## Возможности

- **Онлайн-каталог Audius.** Недельный чарт, фильтр по жанрам, поиск треков/исполнителей/подборок, страницы артистов, плейлисты Audius. Полные треки, а не preview'ы: поток идёт с CDN Audius (`/v1/tracks/{id}/stream`).
- **Свой плеер.** Очередь, перемешивание, повтор (очередь / один трек), перемотка, громкость, «Сейчас играет» с размытой обложкой, панель очереди, медиа-клавиши и Media Session, горячие клавиши (`Space`, `←/→`, `Ctrl/Cmd+K`).
- **Библиотека.** «Понравилось», свои плейлисты (создать, переименовать, удалить, добавить треки из поиска или библиотеки), артисты, альбомы из локальных тегов, недавняя история.
- **Локальные файлы.** Windows: выбор папки, рекурсивный скан, чтение тегов/обложек/длительности, перетаскивание, слежение за папками и **автоматическое добавление** новых файлов. Android: импорт файлов в память приложения (офлайн). Файлы не перекодируются и не загружаются в облако.
- **Темы.** Тёмная, светлая, системная; четыре акцента — коралл, аметист, океан, лайм. Кастомный titlebar и кнопки окна на Windows; на Android — edge-to-edge, safe-area, аппаратная кнопка «Назад».
- **Автообновление.** Проверка GitHub Releases при запуске, заметки релиза, загрузка установщика Windows с прогрессом и запуском, ссылка на APK для Android. Windows-установщик собирается через NSIS, APK — через Gradle.
- **0 телеметрии и аккаунтов.** Всё хранится локально: IndexedDB для библиотеки и импортированных файлов, localStorage для настроек и очереди.

## Скриншоты

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-home.png" alt="Обзор — тёмная тема"></td>
    <td width="50%"><img src="docs/screenshots/desktop-nowplaying.png" alt="Сейчас играет"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-search.png" alt="Поиск по каталогу"></td>
    <td width="50%"><img src="docs/screenshots/desktop-collection.png" alt="Подборка Audius"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/windows-local-library.png" alt="Локальная библиотека в Windows-приложении"></td>
    <td width="50%"><img src="docs/screenshots/desktop-settings.png" alt="Настройки"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-home.png" alt="Volna на Android — главная" width="24%">
  <img src="docs/screenshots/mobile-nowplaying.png" alt="Volna на Android — сейчас играет" width="24%">
  <img src="docs/screenshots/mobile-search.png" alt="Volna на Android — поиск" width="24%">
  <img src="docs/screenshots/mobile-library.png" alt="Volna на Android — библиотека" width="24%">
</p>

Больше экранов (очередь, «Понравилось», локальные файлы, настройки на Android и Windows) — в [`docs/screenshots/`](docs/screenshots/).

## Скачать

Готовые сборки прикрепляются к [GitHub Releases](../../releases/latest). Автоматическая сборка запускается по тегу `v*` (см. [release.yml](.github/workflows/release.yml)).

### Windows 10/11 (x64)

1. Скачайте `Volna-Setup-<версия>.exe` из последнего релиза.
2. Запустите установщик. Он ставится для текущего пользователя, без прав администратора; можно выбрать ярлыки.
3. Установщик **не подписан сертификатом**, поэтому SmartScreen может показать «Неизвестный издатель»: *Подробнее → Выполнить в любом случае*.

Либо распакуйте `win-unpacked` и запустите `Volna.exe` без установки.

### Android 8.0+ (API 26+)

1. Скачайте `Volna-<версия>.apk` из релиза.
2. Разрешите установку из неизвестных источников для браузера/файлового менеджера.
3. APK собран в `assembleDebug` и подписан **debug-ключом**. Для установки поверх предыдущей сборки нужна та же подпись; если Android откажет — удалите старую версию. Release-подпись и фоновый Media3-сервис — в планах (см. ниже).

> Android-сборка проверяется компилятором Gradle и статическим анализом APK; в среде, где готовился релиз 0.1.0, не было доступного телефона/эмулятора. Если что-то пойдёт не так — пришлите лог, поправим.

## Источники и «цензура»

| Источник | Что даёт | Ограничения |
|---|---|---|
| **Audius** (онлайн) | Полные треки независимых артистов, чарты, поиск, артисты, подборки; без ключей и аккаунта | Это не Spotify/Apple/Яндекс: мейджор-каталога там нет; артист может удалить трек |
| **Локальные файлы** | Ровно ваши файлы: без сжатия, обрезки и цензуры; офлайн | Нужно добавить папку/файлы самому; на Android импорт копируется в память приложения |
| **F_ckCensor / Яндекс Музыка** | *Не интегрированы* | Это патч для клиента Яндекс Музыки с базой замен, а не источник треков и не API. Требует Яндекс Плюс и установленный клиент; правовой статус замен неясен. Подробный разбор — в [docs/SOURCES.md](docs/SOURCES.md) |

Volna не «снимает цензуру» с clean-версии: если лейбл выпустил только отредактированный мастер, в каталоге лежит именно он. Оригинальная версия доступна, только если артист выложил её в Audius или она есть в вашей локальной библиотеке.

## Быстрый старт

Нужны **Node.js 22+** и **pnpm 11** (или npm; lockfile — pnpm). Для Android-сборки дополнительно — **JDK 21** и **Android SDK с `compileSdk 37`** (Capacitor 9.2).

```bash
pnpm install
pnpm dev          # Vite + Electron: окно приложения с живой перезагрузкой
pnpm dev:web      # только веб-превью в браузере (локальные папки — только в Electron)
pnpm typecheck    # tsc --noEmit
pnpm build        # dist/ — веб-сборка
```

Переменные окружения при сборке:

```bash
# Локальная сборка с включённой проверкой обновлений (в GitHub Actions подставляется само):
VITE_GITHUB_REPO=владелец/volna pnpm build:win
```

### Windows-установщик

```powershell
pnpm build:win    # → release/Volna-Setup-<версия>.exe и release/win-unpacked/
```

### Android APK

```powershell
$env:JAVA_HOME = 'C:\...\jdk-21'
$env:ANDROID_HOME = 'C:\...\android-sdk'   # должны быть platforms;android-37.0 и build-tools;37.0.0
pnpm build:android
# → android/app/build/outputs/apk/debug/app-debug.apk
```

`pnpm build:android` = `vite build` → `cap sync android` → `node scripts/gradle.mjs assembleDebug`. Если Gradle-обёртка не нужна, из `android/` можно запустить `./gradlew assembleDebug` обычным способом. `scripts/gradle.mjs` просто прокидывает окружение и добавляет `--no-watch-fs`.

## Страница приложения (GitHub Pages)

<p align="center">
  <img src="docs/brand/site-preview.png" alt="Страница приложения Volna: тёмный лендинг «Музыка без лишнего» с кнопками скачивания и скриншотом приложения" width="100%">
</p>

[`docs/index.html`](docs/index.html) — самостоятельный лендинг без сборки и внешних CDN: тёмный hero, шесть карточек возможностей, галерея из 11 скриншотов с лайтбоксом, раздел об источниках, кнопки скачивания, FAQ из 12 вопросов и адаптив под телефон. Шрифт Onest лежит рядом в `docs/fonts/` (OFL), стили — `docs/site.css`, логика — `docs/site.js`.

- На GitHub Pages ссылки на GitHub, Releases, Issues, README и скачивание файлов подставляются скриптом автоматически — по адресу `https://<логин>.github.io/volna/`.
- На своём домене укажите репозиторий в `<html data-repo="логин/volna">` или в адресе `?repo=логин/volna`.
- Локальный предпросмотр: из папки `volna` запустите `python -m http.server 8000` и откройте `http://localhost:8000/docs/` — кнопки скачивания будут вести в локальную `release/`.

## Выложить на GitHub и выпустить релиз

Репозиторий уже инициализирован: ветка `main`, коммит с проектом и тег `v0.1.0`; remote не добавлен. Всё, что нужно, — создать пустой репозиторий на GitHub и отправить туда код с тегом.

### 1. Создайте репозиторий

Откройте [github.com/new](https://github.com/new), имя — `volna`, тип — **Public** (для бесплатного GitHub Pages нужен публичный репозиторий). **Не** добавляйте README, `.gitignore` и лицензию — они уже в проекте. Нажмите **Create repository**.

### 2. Отправьте код и тег

В терминале из папки `volna`. Вместо `ваш-логин` подставьте свой логин GitHub (например, `ivan-petrov`) — **без кавычек, угловых скобок и слова «ваш»**. Надёжнее спросить логин у скрипта:

```powershell
$githubLogin = Read-Host 'Ваш GitHub-логин (без @)'
git remote add origin "https://github.com/$githubLogin/volna.git"
git remote -v
git push -u origin main
git push origin v0.1.0
```

Если `origin` уже существует (например, после ошибочной попытки), замените строку с `add` на `git remote set-url origin "https://github.com/$githubLogin/volna.git"`.

> Ошибка `The requested URL returned error: 400` означает, что в адресе остался шаблон `<ваш-логин>`: проверьте `git remote -v` и исправьте адрес через `git remote set-url origin https://github.com/ВАШ-ЛОГИН/volna.git` (уже с настоящим логином). Репозиторий на GitHub должен существовать до первого push.

Если Git попросит пароль, это GitHub-логин и **Personal Access Token** (Settings → Developer settings → Personal access tokens → Tokens (classic), право `repo`) или вход через Git Credential Manager / GitHub Desktop (Add local repository → Publish). Обычный пароль от аккаунта GitHub для Git не подходит. `git push origin v0.1.0` важен: именно по тегу запускается сборка релиза. Тег `v0.1.0` уже указывает на последний коммит; пересоздавать его не нужно.

### 3. Дождитесь релиза

На вкладке **Actions** запустится workflow **Release**: `windows` соберёт `Volna-Setup-0.1.0.exe`, `android` — `Volna-0.1.0.apk`, `publish` создаст GitHub Release и прикрепит файлы. Первая сборка занимает несколько минут. Проверить результат: **Releases** → последний релиз. Встроенный в приложение репозиторий обновлений (`GITHUB_REPOSITORY`) подставляется автоматически при сборке в Actions.

### 4. Включите страницу приложения

**Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder: `/docs` → Save.** Через 1–2 минуты страница откроется по адресу `https://<ваш-логин>.github.io/volna/`. Если переименуете репозиторий, изменится и адрес — ссылки на странице всё равно определятся автоматически.

- Сборка из GitHub Actions автоматически получает `GITHUB_REPOSITORY` — именно он встраивается в приложение как репозиторий обновлений. Проверка обновлений и ссылки в «Настройки → Обновления» заработают сразу.
- **CI** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) проверяет типы и сборку рендерера на push/PR.
- Тегу должна соответствовать версия в `package.json` (`0.1.0` ↔ `v0.1.0`) — по ней выбираются имена файлов.
- Для локальной сборки без GitHub переменная не задана: приложение честно показывает в настройках, что репозиторий обновлений не привязан. Уже собранные локальные `release/`-файлы остаются в `.gitignore` — GitHub Actions соберёт свои.
- Иконки Android/сплэш пересобираются из `assets/` командой `pnpm dlx @capacitor/assets generate --android --iconBackgroundColor '#0b0b0e' --splashBackgroundColor '#0b0b0e'`.

## Статус 0.1.0 и честные ограничения

- **Windows** проверен вживую: неподписанный запуск из `win-unpacked` и упакованная сборка (чтение тегов/обложек из `app.asar`, воспроизведение Audius, локальный `volna-media://` с Range/перемоткой, watcher, maximize/restore). NSIS-установщик собран, но не устанавливался в систему в среде сборки.
- **Сборка из чистого клона** (`pnpm install --frozen-lockfile` → typecheck → Vite → NSIS → `cap sync` → Gradle) проверена локально; workflow повторяет её на GitHub-раннерах.
- **Android**: Gradle-сборка проходит, APK подписан debug-ключом (v2), `minSdk 26`, `targetSdk 37`, иконки и сплэш на месте. Запуск на живом устройстве не проверялся.
- **Фоновое воспроизведение на Android** пока не оформлено как Media3 foreground service с уведомлением: WebView-аудио может продолжить играть при сворачивании, но ОС вправе его остановить. Это следующий приоритет.
- **Нет release-подписи APK** и секретов keystore в CI. SHA-256 debug-сертификата текущей сборки — в артефакте, но для стабильных обновлений нужна постоянная подпись.
- **Нет macOS** — по договорённости делаем только Windows и Android.
- **Нет входа в аккаунты сервисов**, облачной синхронизации, текстов песен, эквалайзера и скачивания онлайн-треков для офлайна.
- **Каталог Audius** — независимая музыка; если нужного мейджор-релиза нет, это не баг плеера. Свои треки добавляйте в локальную библиотеку.

## Планы

1. **Android:** Media3/ExoPlayer + foreground service, медиа-уведомление и стабильный фон; release-подпись через keystore-секреты.
2. **Синхронизация:** собственный сервер/Subsonic-совместимая библиотека, чтобы локальная музыка была доступна и на телефоне.
3. **Источники:** провайдеры легальных каталогов и импорт DRM-free покупок (Bandcamp, Qobuz), уведомления о новых релизах.
4. **Плеер:** очередь с перетаскиванием, тексты песен, кроссфейд, эквалайзер, кэш обложек.
5. **Качество жизни:** горячие клавиши для навигации, трей Windows, авто-обновление установщика без участия пользователя.

## FAQ

<details>
<summary><b>Что такое Volna?</b></summary>

Бесплатный open-source плеер для Windows и Android: открытый каталог Audius и локальная музыка в одном минималистичном интерфейсе. Аккаунт, реклама и подписка не нужны.

</details>

<details>
<summary><b>Откуда берутся треки и это легально?</b></summary>

Онлайн-треки приходят из Audius — открытой платформы, куда музыку загружают сами артисты; используется публичный API. Локальные файлы читаются только с вашего устройства. DRM не обходится, пиратские источники не используются; ответственность за скачанные локальные файлы лежит на пользователе.

</details>

<details>
<summary><b>Треки полные? Что с цензурой и explicit-версиями?</b></summary>

Volna не обрезает треки и не подменяет звук: играет полную версию, которую отдаёт Audius, или ровно ваш локальный файл. Если артист или лейбл загрузил только clean-версию, «расцензурить» её на стороне плеера нельзя — оригинал можно добавить в локальную библиотеку.

</details>

<details>
<summary><b>Почему нет Spotify, Apple Music или Яндекс Музыки? При чём тут F_ckCensor?</b></summary>

Официальные API этих сервисов не отдают стороннему плееру полный аудиопоток, а обход DRM нарушает их правила. F_ckCensor — это патч для клиента Яндекс Музыки с базой замен, а не каталог и не API; он требует Яндекс Плюс, поэтому в Volna не встроен. Подробный разбор — в [docs/SOURCES.md](docs/SOURCES.md).

</details>

<details>
<summary><b>Как добавить свою музыку на Windows?</b></summary>

«Локальные файлы» → «Добавить папку». Volna рекурсивно просканирует её, прочитает теги и обложки и начнёт следить за изменениями — новые файлы появятся автоматически. Файлы остаются на диске: они не копируются и не загружаются в сеть.

</details>

<details>
<summary><b>Как импортировать музыку на Android?</b></summary>

В разделе «Локальные файлы» нажмите «Выбрать файлы» и выберите аудио. Треки сохранятся в памяти приложения и будут доступны офлайн, оригиналы не изменятся. Повторный импорт того же файла обновляет запись, а не создаёт дубль.

</details>

<details>
<summary><b>Что значит «автоматическое обновление и добавление»?</b></summary>

На Windows Volna следит за выбранными папками и сама подхватывает новые файлы. Лента и поиск обновляются из Audius. Приложение проверяет GitHub Releases при запуске и умеет скачать установщик или открыть APK. Автоматически скачивать музыкальные треки из интернета Volna не умеет — и не должна.

</details>

<details>
<summary><b>Работает ли воспроизведение в фоне на Android?</b></summary>

В 0.1.0 используется WebView-аудио без отдельного foreground-сервиса: при сворачивании система может приостановить плеер, а медиа-уведомления пока нет. Это первый пункт плана — Media3/ExoPlayer и foreground service с управлением из шторки.

</details>

<details>
<summary><b>Почему Windows пишет «Неизвестный издатель»?</b></summary>

Установщик собран без платного сертификата подписи кода, поэтому SmartScreen показывает предупреждение. Код открыт, сборка воспроизводится в GitHub Actions. Нажмите «Подробнее» → «Выполнить в любом случае».

</details>

<details>
<summary><b>Как устанавливаются обновления? И почему APK — debug?</b></summary>

В «Настройки → Обновления» Volna проверяет последний релиз GitHub. Windows скачивает установщик и запускает его, Android открывает ссылку на APK во внешнем браузере. APK сейчас подписан debug-ключом: установка поверх возможна только с той же подписью; release-подпись — в планах. Репозиторий обновлений подставляется автоматически, если приложение собрано в GitHub Actions.

</details>

<details>
<summary><b>Нужен ли аккаунт и что с моими данными?</b></summary>

Аккаунта нет; библиотека, плейлисты и настройки хранятся локально (IndexedDB и localStorage). Наружу уходят только запросы к API Audius и его CDN, а также к GitHub для проверки обновлений. Телеметрии и рекламы нет.

</details>

<details>
<summary><b>Будет ли macOS или iOS? Как собрать самому?</b></summary>

Сейчас проект целится только в Windows и Android. Он написан на React + Electron + Capacitor, поэтому macOS-сборка технически возможна, но в 0.1.0 её нет; iOS тоже не заявлен. Инструкция по локальной сборке — в разделе [«Быстрый старт»](#быстрый-старт): нужны Node 22+, pnpm 11, а для Android — JDK 21 и Android SDK 37.

</details>

Больше вопросов и ответов (с раскрывающимся списком) — на [странице приложения](docs/index.html).

## Архитектура и разработка

Подробная карта кода, IPC-контракт, схема хранения, протокол `volna-media://`, обновления и результаты проверок — в [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Бренд, палитра и исходники ассетов — в [src/assets/brand/BRAND.md](src/assets/brand/BRAND.md) и [assets/README.md](assets/README.md).

```
electron/main.cjs      окно, IPC, сканер, Range-протокол, watcher, загрузка обновлений
electron/preload.cjs   window.volna (contextBridge)
src/lib/audius.ts      API Audius, нормализация, зеркала обложек, кэш
src/lib/localImport.ts импорт, сканы, blob'ы, синхронизация локальной библиотеки
src/hooks/useAudioEngine.ts   единственный HTMLAudioElement, Media Session, перемотка
src/store/             player, library, settings, ui, updates
src/pages/             Home, Search, Artist, Collection, Liked, Playlists, LocalFiles, Settings…
android/               проект Capacitor 9 (SDK 37), иконки/сплэш из assets/
resources/             icon.ico / icon.png для Windows
docs/index.html        лендинг для GitHub Pages (site.css, site.js, fonts/, brand/)
```

Стек: **React 19 + TypeScript + Vite 8 + Zustand 5**, **Electron 45**, **Capacitor 9.2**, **music-metadata**, **jsmediatags**, **lucide-react**, шрифт **Onest Variable** (OFL). Иконки и айдентика нарисованы для проекта.

## Приватность

Volna не отправляет телеметрию и не требует аккаунта. Наружу уходят только запросы к `api.audius.co` (каталог и стриминг), CDN Audius (обложки/аудио) и `api.github.com` (проверка обновлений, если включена). Локальные файлы, библиотека и настройки остаются на устройстве; на Windows папки читаются на месте, на Android импорт лежит в приватном IndexedDB приложения.

## Лицензия

Код — [MIT](LICENSE). Названия и логотипы Spotify, Apple Music, Яндекс Музыки, Audius принадлежат их владельцам; Volna не связан с этими сервисами. Обложки и аудио в каталоге принадлежат артистам и правообладателям.

---

<sub>Сделано с любовью к музыке — без лишнего.</sub>
