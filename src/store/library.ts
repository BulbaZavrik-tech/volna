import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { idbStorage } from '../lib/db'
import { uid } from '../lib/format'
import type { Artist, Playlist, Track } from '../types'

interface LibraryState {
  likes: Track[]
  playlists: Playlist[]
  localTracks: Track[]
  localFolders: string[]
  recent: Track[]
  followedArtists: Artist[]
  toggleLike: (track: Track) => boolean
  createPlaylist: (name: string, initialTracks?: Track[]) => string
  renamePlaylist: (id: string, name: string) => void
  deletePlaylist: (id: string) => void
  addToPlaylist: (playlistId: string, track: Track) => boolean
  addTracksToPlaylist: (playlistId: string, tracks: Track[]) => number
  removeFromPlaylist: (playlistId: string, trackId: string) => void
  addRecent: (track: Track) => void
  toggleFollowArtist: (artist: Artist) => boolean
  setLocalTracks: (tracks: Track[], folders?: string[]) => void
  addLocalTracks: (tracks: Track[]) => void
  removeLocalTracks: (ids: string[]) => void
  removeLocalFolder: (folder: string) => void
  clearLocalLibrary: () => void
}

/** Обновляет снимки локальных треков в избранном, плейлистах и истории. */
function reconcileLocalTracks(state: LibraryState, nextLocal: Track[]) {
  const nextById = new Map(nextLocal.map((track) => [track.id, track]))
  const refresh = (track: Track): Track | null => {
    if (track.source !== 'local') return track
    return nextById.get(track.id) ?? null
  }
  const nextLikes = state.likes.map(refresh).filter((track): track is Track => track !== null)
  const nextRecent = state.recent.map(refresh).filter((track): track is Track => track !== null)
  const nextPlaylists = state.playlists.map((playlist) => ({
    ...playlist,
    tracks: playlist.tracks.map(refresh).filter((track): track is Track => track !== null),
  }))
  return { likes: nextLikes, recent: nextRecent, playlists: nextPlaylists }
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      likes: [],
      playlists: [],
      localTracks: [],
      localFolders: [],
      recent: [],
      followedArtists: [],

      toggleLike: (track) => {
        const { likes } = get()
        const exists = likes.some((item) => item.id === track.id)
        if (exists) {
          set({ likes: likes.filter((item) => item.id !== track.id) })
          return false
        }
        set({ likes: [track, ...likes] })
        return true
      },

      createPlaylist: (name, initialTracks = []) => {
        const id = uid('pl_')
        const now = Date.now()
        const playlist: Playlist = {
          id,
          name: name.trim() || 'Новый плейлист',
          tracks: initialTracks,
          createdAt: now,
          updatedAt: now,
        }
        set({ playlists: [playlist, ...get().playlists] })
        return id
      },

      renamePlaylist: (id, name) => {
        const clean = name.trim()
        if (!clean) return
        set({
          playlists: get().playlists.map((playlist) =>
            playlist.id === id ? { ...playlist, name: clean, updatedAt: Date.now() } : playlist,
          ),
        })
      },

      deletePlaylist: (id) => {
        set({ playlists: get().playlists.filter((playlist) => playlist.id !== id) })
      },

      addToPlaylist: (playlistId, track) => {
        let added = false
        set({
          playlists: get().playlists.map((playlist) => {
            if (playlist.id !== playlistId) return playlist
            if (playlist.tracks.some((item) => item.id === track.id)) return playlist
            added = true
            return { ...playlist, tracks: [...playlist.tracks, track], updatedAt: Date.now() }
          }),
        })
        return added
      },

      addTracksToPlaylist: (playlistId, tracks) => {
        const existing = get().playlists.find((playlist) => playlist.id === playlistId)
        if (!existing) return 0
        const have = new Set(existing.tracks.map((track) => track.id))
        const fresh = tracks.filter((track) => !have.has(track.id))
        if (fresh.length === 0) return 0
        set({
          playlists: get().playlists.map((playlist) =>
            playlist.id === playlistId
              ? { ...playlist, tracks: [...playlist.tracks, ...fresh], updatedAt: Date.now() }
              : playlist,
          ),
        })
        return fresh.length
      },

      removeFromPlaylist: (playlistId, trackId) => {
        set({
          playlists: get().playlists.map((playlist) =>
            playlist.id === playlistId
              ? { ...playlist, tracks: playlist.tracks.filter((track) => track.id !== trackId), updatedAt: Date.now() }
              : playlist,
          ),
        })
      },

      addRecent: (track) => {
        const { recent } = get()
        if (recent[0]?.id === track.id) return
        set({ recent: [track, ...recent.filter((item) => item.id !== track.id)].slice(0, 24) })
      },

      toggleFollowArtist: (artist) => {
        const { followedArtists } = get()
        const exists = followedArtists.some((item) => item.id === artist.id)
        if (exists) {
          set({ followedArtists: followedArtists.filter((item) => item.id !== artist.id) })
          return false
        }
        set({ followedArtists: [artist, ...followedArtists] })
        return true
      },

      setLocalTracks: (tracks, folders) => {
        const next = [...tracks].sort(
          (a, b) =>
            a.artist.localeCompare(b.artist, 'ru') ||
            (a.album || '').localeCompare(b.album || '', 'ru') ||
            a.title.localeCompare(b.title, 'ru'),
        )
        const state = get()
        set({
          localTracks: next,
          ...(folders !== undefined ? { localFolders: folders } : {}),
          ...reconcileLocalTracks(state, next),
        })
      },

      addLocalTracks: (tracks) => {
        if (tracks.length === 0) return
        const incomingIds = new Set(tracks.map((track) => track.id))
        const state = get()
        const merged = [...tracks, ...state.localTracks.filter((track) => !incomingIds.has(track.id))]
        set({ localTracks: merged, ...reconcileLocalTracks(state, merged) })
      },

      removeLocalTracks: (ids) => {
        const drop = new Set(ids)
        const state = get()
        const nextLocal = state.localTracks.filter((track) => !drop.has(track.id))
        set({
          localTracks: nextLocal,
          likes: state.likes.filter((track) => !(track.source === 'local' && drop.has(track.id))),
          recent: state.recent.filter((track) => !(track.source === 'local' && drop.has(track.id))),
          playlists: state.playlists.map((playlist) => ({
            ...playlist,
            tracks: playlist.tracks.filter((track) => !(track.source === 'local' && drop.has(track.id))),
          })),
        })
      },

      removeLocalFolder: (folder) => {
        const prefix = folder.toLowerCase().replace(/[\\/]+$/, '')
        if (!prefix) return
        const state = get()
        const isInFolder = (track: Track) => {
          if (track.source !== 'local' || !track.path) return false
          const lower = track.path.toLowerCase()
          return lower === prefix || lower.startsWith(prefix + '\\') || lower.startsWith(prefix + '/')
        }
        const removedIds = new Set(state.localTracks.filter(isInFolder).map((track) => track.id))
        const remaining = state.localTracks.filter((track) => !removedIds.has(track.id))
        set({
          localTracks: remaining,
          localFolders: state.localFolders.filter((item) => item.toLowerCase().replace(/[\\/]+$/, '') !== prefix),
          likes: state.likes.filter((track) => !removedIds.has(track.id)),
          recent: state.recent.filter((track) => !removedIds.has(track.id)),
          playlists: state.playlists.map((playlist) => ({
            ...playlist,
            tracks: playlist.tracks.filter((track) => !removedIds.has(track.id)),
          })),
        })
      },

      clearLocalLibrary: () => {
        const state = get()
        set({
          localTracks: [],
          localFolders: [],
          likes: state.likes.filter((track) => track.source !== 'local'),
          recent: state.recent.filter((track) => track.source !== 'local'),
          playlists: state.playlists.map((playlist) => ({
            ...playlist,
            tracks: playlist.tracks.filter((track) => track.source !== 'local'),
          })),
        })
      },
    }),
    {
      name: 'volna-library',
      storage: createJSONStorage(() => idbStorage),
      version: 1,
      partialize: (state) => ({
        likes: state.likes,
        playlists: state.playlists,
        localTracks: state.localTracks,
        localFolders: state.localFolders,
        recent: state.recent,
        followedArtists: state.followedArtists,
      }),
    },
  ),
)

export function localArtistKey(name: string): string {
  return `local:${name}`
}

export function artistKeyFromTrack(track: Pick<Track, 'artist' | 'artistId'>): string {
  return track.artistId ? track.artistId : localArtistKey(track.artist)
}
