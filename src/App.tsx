import { useEffect, useRef } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ContextMenu } from './components/ContextMenu'
import { MiniPlayer } from './components/MiniPlayer'
import { MobileNav } from './components/MobileNav'
import { NowPlaying } from './components/NowPlaying'
import { PlayerBar } from './components/PlayerBar'
import { PlaylistDialog } from './components/PlaylistDialog'
import { QueuePanel } from './components/QueuePanel'
import { Sidebar } from './components/Sidebar'
import { Toast } from './components/Toast'
import { Topbar } from './components/Topbar'
import { WindowControls } from './components/WindowControls'
import { useAndroidBackButton, useGlobalShortcuts, useUpdateLifecycle } from './hooks/useAppLifecycle'
import { useAudioEngine } from './hooks/useAudioEngine'
import { useEffectiveTheme } from './hooks/useEffectiveTheme'
import { useLocalLibrarySync } from './hooks/useLocalLibrarySync'
import { runtimePlatform } from './lib/platform'
import { AlbumPage } from './pages/AlbumPage'
import { AlbumsPage } from './pages/AlbumsPage'
import { ArtistPage } from './pages/ArtistPage'
import { ArtistsPage } from './pages/ArtistsPage'
import { CollectionPage } from './pages/CollectionPage'
import { HomePage } from './pages/HomePage'
import { LibraryPage } from './pages/LibraryPage'
import { LikedPage } from './pages/LikedPage'
import { LocalFilesPage } from './pages/LocalFilesPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlaylistPage } from './pages/PlaylistPage'
import { PlaylistsPage } from './pages/PlaylistsPage'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { usePlayerStore } from './store/player'
import { useSettingsStore } from './store/settings'

export default function App() {
  const effectiveTheme = useEffectiveTheme()
  const accent = useSettingsStore((state) => state.accent)
  const hasPlayer = usePlayerStore((state) => state.queue.length > 0)
  const location = useLocation()
  const scrollerRef = useRef<HTMLElement>(null)
  const platform = runtimePlatform()

  useAudioEngine()
  useLocalLibrarySync()
  useGlobalShortcuts()
  useAndroidBackButton()
  useUpdateLifecycle()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = effectiveTheme
    root.dataset.accent = accent
    root.style.colorScheme = effectiveTheme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', effectiveTheme === 'dark' ? '#0b0b0e' : '#f4f2ee')
    if (platform === 'android') {
      void (async () => {
        try {
          const { StatusBar, Style } = await import('@capacitor/status-bar')
          await StatusBar.setStyle({ style: effectiveTheme === 'dark' ? Style.Dark : Style.Light })
        } catch {
          /* не критично */
        }
      })()
    }
  }, [effectiveTheme, accent, platform])

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <div className="app" data-has-player={hasPlayer ? 'true' : 'false'} data-platform={platform}>
      <Sidebar />
      <div className="main">
        <Topbar />
        <main className="page-scroll" id="page-scroll" ref={scrollerRef}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/liked" element={<LikedPage />} />
            <Route path="/playlists" element={<PlaylistsPage />} />
            <Route path="/playlist/:id" element={<PlaylistPage />} />
            <Route path="/artists" element={<ArtistsPage />} />
            <Route path="/artist/:id" element={<ArtistPage />} />
            <Route path="/albums" element={<AlbumsPage />} />
            <Route path="/album/:key" element={<AlbumPage />} />
            <Route path="/local" element={<LocalFilesPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/collection/:id" element={<CollectionPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>

      <PlayerBar />
      <MiniPlayer />
      <MobileNav />
      <NowPlaying />
      <QueuePanel />
      <WindowControls />
      <ContextMenu />
      <PlaylistDialog />
      <ConfirmDialog />
      <Toast />
    </div>
  )
}
