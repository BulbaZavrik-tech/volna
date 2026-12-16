import { Disc3, FolderOpen, Heart, House, ListMusic, Plus, Search, Settings, UserRound } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import logoWordmark from '../assets/brand/logo-wordmark.svg'
import logoWordmarkLight from '../assets/brand/logo-wordmark-light.svg'
import { useEffectiveTheme } from '../hooks/useEffectiveTheme'
import { APP_VERSION } from '../lib/updates'
import { useLibraryStore } from '../store/library'
import { useUiStore } from '../store/ui'

const primaryNav = [
  { to: '/', label: 'Обзор', icon: House, end: true },
  { to: '/search', label: 'Поиск', icon: Search, end: false },
]

const libraryNav = [
  { to: '/liked', label: 'Понравилось', icon: Heart },
  { to: '/playlists', label: 'Плейлисты', icon: ListMusic },
  { to: '/artists', label: 'Артисты', icon: UserRound },
  { to: '/albums', label: 'Альбомы', icon: Disc3 },
  { to: '/local', label: 'Локальные файлы', icon: FolderOpen },
]

export function Sidebar() {
  const playlists = useLibraryStore((state) => state.playlists)
  const likeCount = useLibraryStore((state) => state.likes.length)
  const openPlaylistDialog = useUiStore((state) => state.openPlaylistDialog)
  const theme = useEffectiveTheme()

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <NavLink to="/" className="sidebar-logo" aria-label="Volna — на главную">
          <img
            src={theme === 'dark' ? logoWordmarkLight : logoWordmark}
            alt="Volna"
            className="sidebar-logo-img"
            draggable={false}
          />
          <span className="logo-beta">beta</span>
        </NavLink>
      </div>

      <nav className="sidebar-nav" aria-label="Основная навигация">
        {primaryNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
            <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-section">
        <div className="sidebar-section-head">
          <span className="sidebar-label">Библиотека</span>
        </div>
        <nav className="sidebar-nav" aria-label="Библиотека">
          {libraryNav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
              <span>{label}</span>
              {to === '/liked' && likeCount > 0 && <span className="nav-count">{likeCount}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="sidebar-playlists">
        <div className="sidebar-section-head">
          <span className="sidebar-label">Ваши плейлисты</span>
          <button
            type="button"
            className="side-add-btn"
            onClick={() => openPlaylistDialog({ mode: 'create' })}
            aria-label="Создать плейлист"
            title="Создать плейлист"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="sidebar-playlist-list">
          {playlists.length === 0 ? (
            <button type="button" className="side-empty-playlist" onClick={() => openPlaylistDialog({ mode: 'create' })}>
              <span className="side-empty-plus">
                <Plus size={14} />
              </span>
              <span>Создать первый плейлист</span>
            </button>
          ) : (
            playlists.map((playlist) => (
              <NavLink
                key={playlist.id}
                to={`/playlist/${playlist.id}`}
                className={({ isActive }) => `side-playlist${isActive ? ' is-active' : ''}`}
                title={playlist.name}
              >
                <span className="side-playlist-icon">
                  {playlist.tracks[0]?.artwork ? (
                    <img src={playlist.tracks[0].artwork} alt="" />
                  ) : (
                    <ListMusic size={15} aria-hidden="true" />
                  )}
                </span>
                <span className="side-playlist-name">{playlist.name}</span>
              </NavLink>
            ))
          )}
        </div>
      </div>

      <div className="sidebar-footer">
        <NavLink to="/settings" className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
          <Settings size={19} strokeWidth={1.9} aria-hidden="true" />
          <span>Настройки</span>
        </NavLink>
        <div className="sidebar-about">
          <span className="sidebar-about-dot" />
          <span>Volna {APP_VERSION} · каталог Audius</span>
        </div>
      </div>
    </aside>
  )
}
