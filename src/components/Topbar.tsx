import { ArrowLeft, ArrowRight, Moon, Search, Settings, Sun, X } from 'lucide-react'
import { MouseEvent, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import logoWordmark from '../assets/brand/logo-wordmark.svg'
import logoWordmarkLight from '../assets/brand/logo-wordmark-light.svg'
import { useEffectiveTheme } from '../hooks/useEffectiveTheme'
import { isElectron } from '../lib/platform'
import { useSettingsStore } from '../store/settings'

export function Topbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const isSearch = location.pathname === '/search'
  const urlQuery = isSearch ? new URLSearchParams(location.search).get('q') ?? '' : ''
  const [value, setValue] = useState(urlQuery)
  const inputRef = useRef<HTMLInputElement>(null)
  const effectiveTheme = useEffectiveTheme()
  const setTheme = useSettingsStore((state) => state.setTheme)

  useEffect(() => {
    setValue(isSearch ? urlQuery : '')
  }, [isSearch, urlQuery])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (window.matchMedia('(max-width: 767px)').matches) {
          navigate('/search')
          return
        }
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [navigate])

  const handleChange = (next: string) => {
    setValue(next)
    const query = next.trim()
    if (isSearch) {
      navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search', { replace: true })
    } else if (query) {
      navigate(`/search?q=${encodeURIComponent(query)}`)
    }
  }

  const handleDoubleClick = (event: MouseEvent) => {
    if (!isElectron || !window.volna) return
    if ((event.target as HTMLElement).closest('button, a, input')) return
    void window.volna.toggleMaximize()
  }

  return (
    <header className="topbar" onDoubleClick={handleDoubleClick}>
      <div className="topbar-left">
        <div className="topbar-history">
          <button type="button" className="icon-btn topbar-back" onClick={() => navigate(-1)} aria-label="Назад" title="Назад">
            <ArrowLeft size={18} />
          </button>
          <button type="button" className="icon-btn topbar-forward" onClick={() => navigate(1)} aria-label="Вперёд" title="Вперёд">
            <ArrowRight size={18} />
          </button>
        </div>
        <NavLink to="/" className="topbar-mobile-logo" aria-label="Volna — на главную">
          <img
            src={effectiveTheme === 'dark' ? logoWordmarkLight : logoWordmark}
            alt="Volna"
            className="topbar-mobile-logo-img"
            draggable={false}
          />
        </NavLink>
      </div>

      <div className="topbar-search">
        <Search size={18} className="topbar-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          className="topbar-search-input"
          value={value}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              if (value) {
                handleChange('')
              } else {
                event.currentTarget.blur()
              }
            }
          }}
          placeholder="Треки, артисты, подборки…"
          aria-label="Поиск по каталогу"
          autoComplete="off"
          spellCheck={false}
        />
        {value ? (
          <button type="button" className="topbar-search-clear" onClick={() => handleChange('')} aria-label="Очистить поиск">
            <X size={15} />
          </button>
        ) : (
          <span className="topbar-kbd" aria-hidden="true">
            Ctrl K
          </span>
        )}
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="icon-btn topbar-theme"
          onClick={() => setTheme(effectiveTheme === 'dark' ? 'light' : 'dark')}
          aria-label={effectiveTheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          title={effectiveTheme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
        >
          {effectiveTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <NavLink to="/settings" className={({ isActive }) => `icon-btn topbar-settings${isActive ? ' is-active' : ''}`} aria-label="Настройки" title="Настройки">
          <Settings size={19} />
        </NavLink>
        <NavLink to="/settings" className="topbar-avatar" aria-label="Профиль и настройки">
          V
        </NavLink>
      </div>
    </header>
  )
}
