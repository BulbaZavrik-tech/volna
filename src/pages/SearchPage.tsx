import clsx from 'clsx'
import { ArrowRight, LibraryBig, Search, SearchX, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArtistCard } from '../components/ArtistCard'
import { EmptyState } from '../components/EmptyState'
import { ErrorPanel } from '../components/ErrorPanel'
import { PlaylistCard } from '../components/PlaylistCard'
import { SkeletonCards, SkeletonRows } from '../components/Skeletons'
import { TrackList } from '../components/TrackList'
import { useDebounced } from '../hooks/useDebounced'
import { useRemote } from '../hooks/useRemote'
import { searchCatalog, SearchResults } from '../lib/audius'
import { pluralRu, tracksLabel } from '../lib/format'
import { useLibraryStore } from '../store/library'

type SearchTab = 'all' | 'tracks' | 'artists' | 'playlists'

const SUGGESTIONS = ['lo-fi', 'ambient', 'house', 'hip-hop', 'jazz', 'synthwave', 'techno', 'soul']

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()
  const debouncedQuery = useDebounced(query, 350)
  const [tab, setTab] = useState<SearchTab>('all')
  const [mobileValue, setMobileValue] = useState(query)
  const localTracks = useLibraryStore((state) => state.localTracks)
  const playlists = useLibraryStore((state) => state.playlists)
  const likes = useLibraryStore((state) => state.likes)

  useEffect(() => {
    setMobileValue(query)
  }, [query])

  const remote = useRemote<SearchResults>(
    (signal, force) =>
      debouncedQuery
        ? searchCatalog(debouncedQuery, { signal, force })
        : Promise.resolve({ tracks: [], artists: [], playlists: [] }),
    [debouncedQuery],
  )

  const setQuery = (value: string) => {
    setMobileValue(value)
    setTab('all')
    const clean = value.trim()
    setSearchParams(clean ? { q: clean } : {}, { replace: true })
  }

  const needle = debouncedQuery.toLowerCase()
  const localMatches = useMemo(() => {
    if (!needle) return []
    return localTracks
      .filter((track) =>
        `${track.title} ${track.artist} ${track.album || ''} ${track.genre || ''}`.toLowerCase().includes(needle),
      )
      .slice(0, 8)
  }, [localTracks, needle])

  const likedMatches = useMemo(() => {
    if (!needle) return []
    return likes
      .filter(
        (track) =>
          track.source === 'audius' &&
          `${track.title} ${track.artist} ${track.album || ''}`.toLowerCase().includes(needle),
      )
      .slice(0, 8)
  }, [likes, needle])

  const playlistMatches = useMemo(() => {
    if (!needle) return []
    return playlists.filter((playlist) => playlist.name.toLowerCase().includes(needle)).slice(0, 4)
  }, [playlists, needle])

  const results = remote.data ?? { tracks: [], artists: [], playlists: [] }
  const hasResults = results.tracks.length + results.artists.length + results.playlists.length > 0
  const hasLibraryMatches = localMatches.length + likedMatches.length + playlistMatches.length > 0
  const searching = Boolean(debouncedQuery) && (remote.loading || debouncedQuery !== query)
  const showEmpty = Boolean(debouncedQuery) && !searching && !hasResults && !hasLibraryMatches

  const tabs: { id: SearchTab; label: string; count?: number }[] = [
    { id: 'all', label: 'Всё' },
    { id: 'tracks', label: 'Треки', count: results.tracks.length },
    { id: 'artists', label: 'Исполнители', count: results.artists.length },
    { id: 'playlists', label: 'Подборки', count: results.playlists.length },
  ]

  return (
    <div className="page search-page">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Поиск по каталогу и библиотеке</p>
          <h1 className="page-title">{query ? 'Результаты поиска' : 'Что послушаем?'}</h1>
          <p className="page-sub">
            {query ? (
              <>
                по запросу <span className="search-query">«{query}»</span>
              </>
            ) : (
              'Треки, исполнители и подборки из открытого каталога Audius — плюс ваши локальные файлы.'
            )}
          </p>
        </div>
      </header>

      <div className="mobile-search">
        <Search size={18} className="mobile-search-icon" aria-hidden="true" />
        <input
          type="search"
          value={mobileValue}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Треки, артисты, подборки…"
          aria-label="Поиск"
          autoComplete="off"
          spellCheck={false}
        />
        {mobileValue && (
          <button type="button" className="mobile-search-clear" onClick={() => setQuery('')} aria-label="Очистить поиск">
            <X size={16} />
          </button>
        )}
      </div>

      {!query && (
        <div className="search-landing">
          <div className="search-suggest">
            <div className="search-suggest-label">Попробуйте поискать</div>
            <div className="suggest-chips">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" className="suggest-chip" onClick={() => setQuery(suggestion)}>
                  <Search size={14} />
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
          <div className="search-hint-grid">
            <Link to="/local" className="search-hint-card">
              <span className="search-hint-icon">
                <LibraryBig size={22} />
              </span>
              <span className="search-hint-title">Ваши локальные файлы</span>
              <span className="search-hint-text">Поиск по импортированной музыке работает одновременно с каталогом.</span>
              <span className="search-hint-link">
                Открыть библиотеку <ArrowRight size={14} />
              </span>
            </Link>
            <Link to="/liked" className="search-hint-card">
              <span className="search-hint-icon search-hint-icon--alt">
                <Search size={22} />
              </span>
              <span className="search-hint-title">Всё, что уже понравилось</span>
              <span className="search-hint-text">Избранные треки из Audius и локальной коллекции — в одном списке.</span>
              <span className="search-hint-link">
                Открыть «Понравилось» <ArrowRight size={14} />
              </span>
            </Link>
          </div>
        </div>
      )}

      {query && (
        <>
          <div className="search-tabs" role="tablist" aria-label="Фильтр результатов">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={clsx('search-tab', tab === item.id && 'is-active')}
                onClick={() => setTab(item.id)}
              >
                {item.label}
                {item.count != null && <span className="search-tab-count">{item.count}</span>}
              </button>
            ))}
            {searching && <span className="search-tabs-loading" aria-label="Идёт поиск"><span className="spinner-dot" /></span>}
          </div>

          {remote.error && !remote.data && <ErrorPanel message={remote.error} onRetry={remote.reload} />}

          {searching && !remote.data && !hasLibraryMatches && (
            <div className="search-loading">
              <SkeletonRows count={6} />
            </div>
          )}

          {showEmpty && (
            <EmptyState
              icon={<SearchX size={28} />}
              title="Ничего не нашлось"
              description="Попробуйте изменить запрос, поискать на английском или проверить раскладку клавиатуры. В локальной библиотеке тоже пусто."
              action={
                <div className="suggest-chips suggest-chips--center">
                  {SUGGESTIONS.slice(0, 4).map((suggestion) => (
                    <button key={suggestion} type="button" className="suggest-chip" onClick={() => setQuery(suggestion)}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              }
            />
          )}

          {!showEmpty && !(searching && !remote.data) && (
            <>
              {(tab === 'all' || tab === 'tracks') && (localMatches.length > 0 || likedMatches.length > 0) && (
                <section className="search-section">
                  <div className="section-head">
                    <div className="section-head-text">
                      <h2 className="section-title">В вашей библиотеке</h2>
                      <p className="section-subtitle">Совпадения среди локальных файлов и избранного</p>
                    </div>
                  </div>
                  {localMatches.length > 0 && (
                    <div className="search-local-block">
                      <div className="search-local-label">Локальные файлы</div>
                      <TrackList tracks={localMatches} contextLabel="Поиск по библиотеке" showAlbum />
                    </div>
                  )}
                  {likedMatches.length > 0 && (
                    <div className="search-local-block">
                      <div className="search-local-label">В «Понравилось»</div>
                      <TrackList tracks={likedMatches} contextLabel="Понравилось" showAlbum />
                    </div>
                  )}
                  {playlistMatches.length > 0 && (
                    <div className="search-local-block">
                      <div className="search-local-label">Ваши плейлисты</div>
                      <div className="cards-grid cards-grid--compact">
                        {playlistMatches.map((playlist) => (
                          <PlaylistCard
                            key={playlist.id}
                            to={`/playlist/${playlist.id}`}
                            title={playlist.name}
                            subtitle={tracksLabel(playlist.tracks.length)}
                            tracks={playlist.tracks}
                            seed={playlist.name}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {tab === 'all' && hasResults && (
                <>
                  {results.tracks.length > 0 && (
                    <section className="search-section">
                      <div className="section-head">
                        <div className="section-head-text">
                          <h2 className="section-title">Треки</h2>
                          <p className="section-subtitle">
                            {tracksLabel(results.tracks.length)} из каталога Audius
                          </p>
                        </div>
                        {results.tracks.length > 8 && (
                          <button type="button" className="link-btn" onClick={() => setTab('tracks')}>
                            Все треки <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                      <TrackList tracks={results.tracks.slice(0, 8)} contextLabel={`Поиск: ${query}`} />
                    </section>
                  )}

                  {results.artists.length > 0 && (
                    <section className="search-section">
                      <div className="section-head">
                        <div className="section-head-text">
                          <h2 className="section-title">Исполнители</h2>
                        </div>
                        <button type="button" className="link-btn" onClick={() => setTab('artists')}>
                          Все <ArrowRight size={14} />
                        </button>
                      </div>
                      <div className="artists-grid artists-grid--search">
                        {results.artists.slice(0, 6).map((artist) => (
                          <ArtistCard key={artist.id} artist={artist} />
                        ))}
                      </div>
                    </section>
                  )}

                  {results.playlists.length > 0 && (
                    <section className="search-section">
                      <div className="section-head">
                        <div className="section-head-text">
                          <h2 className="section-title">Подборки</h2>
                        </div>
                        <button type="button" className="link-btn" onClick={() => setTab('playlists')}>
                          Все <ArrowRight size={14} />
                        </button>
                      </div>
                      <div className="cards-grid cards-grid--search">
                        {results.playlists.slice(0, 5).map((playlist) => (
                          <PlaylistCard
                            key={playlist.id}
                            to={`/collection/${encodeURIComponent(playlist.id)}`}
                            title={playlist.title}
                            subtitle={`${tracksLabel(playlist.trackCount)}${playlist.artistName ? ` · ${playlist.artistName}` : ''}`}
                            artwork={playlist.artwork}
                            seed={playlist.title}
                          />
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}

              {tab === 'tracks' && (
                <section className="search-section">
                  {results.tracks.length > 0 ? (
                    <TrackList tracks={results.tracks} contextLabel={`Поиск: ${query}`} />
                  ) : (
                    <EmptyState compact icon={<SearchX size={24} />} title="Треки не найдены" description="Загляните в другие вкладки или измените запрос." />
                  )}
                </section>
              )}

              {tab === 'artists' && (
                <section className="search-section">
                  {results.artists.length > 0 ? (
                    <div className="artists-grid">
                      {results.artists.map((artist) => (
                        <ArtistCard key={artist.id} artist={artist} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState compact icon={<SearchX size={24} />} title="Исполнители не найдены" description="Попробуйте другой запрос." />
                  )}
                </section>
              )}

              {tab === 'playlists' && (
                <section className="search-section">
                  {results.playlists.length > 0 ? (
                    <div className="cards-grid">
                      {results.playlists.map((playlist) => (
                        <PlaylistCard
                          key={playlist.id}
                          to={`/collection/${encodeURIComponent(playlist.id)}`}
                          title={playlist.title}
                          subtitle={`${tracksLabel(playlist.trackCount)}${playlist.artistName ? ` · ${playlist.artistName}` : ''}`}
                          artwork={playlist.artwork}
                          seed={playlist.title}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyState compact icon={<SearchX size={24} />} title="Подборки не найдены" description="Попробуйте другой запрос." />
                  )}
                </section>
              )}

              {searching && remote.data && (
                <div className="search-updating">
                  <span className="spinner-dot" /> Обновляем результаты…
                </div>
              )}

              {results.tracks.length > 0 && tab === 'all' && (
                <div className="search-footer-note">
                  Найдено {results.tracks.length} {pluralRu(results.tracks.length, 'трек', 'трека', 'треков')} — показаны первые 8.
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
