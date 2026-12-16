import { House, LibraryBig, Search } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'

const libraryPrefixes = ['/library', '/liked', '/playlists', '/playlist/', '/artists', '/albums', '/album/', '/local']

export function MobileNav() {
  const location = useLocation()
  const libraryActive = libraryPrefixes.some((prefix) => location.pathname.startsWith(prefix))
  return (
    <nav className="mobile-nav" aria-label="Навигация">
      <NavLink to="/" end className={({ isActive }) => `mobile-nav-item${isActive ? ' is-active' : ''}`}>
        <House size={22} strokeWidth={1.9} />
        <span>Обзор</span>
      </NavLink>
      <NavLink to="/search" className={({ isActive }) => `mobile-nav-item${isActive ? ' is-active' : ''}`}>
        <Search size={22} strokeWidth={1.9} />
        <span>Поиск</span>
      </NavLink>
      <NavLink to="/library" className={`mobile-nav-item${libraryActive ? ' is-active' : ''}`}>
        <LibraryBig size={22} strokeWidth={1.9} />
        <span>Библиотека</span>
      </NavLink>
    </nav>
  )
}
