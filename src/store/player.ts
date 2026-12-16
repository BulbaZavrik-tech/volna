import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { clamp } from '../lib/format'
import type { RepeatMode, Track } from '../types'

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i)
}

/** Порядок воспроизведения: при shuffle начинаем с выбранного трека, остальные перемешиваем. */
function makeOrder(length: number, start: number, shuffleOn: boolean): number[] {
  if (length <= 0) return []
  const startIndex = clamp(start, 0, length - 1)
  if (!shuffleOn) return range(length)
  return [startIndex, ...shuffled(range(length).filter((i) => i !== startIndex))]
}

function randomStart(length: number): number {
  return length > 0 ? Math.floor(Math.random() * length) : 0
}

export function currentTrackOf(state: Pick<PlayerState, 'queue' | 'order' | 'orderPos'>): Track | null {
  if (state.order.length === 0) return null
  const index = state.order[state.orderPos]
  return state.queue[index] ?? null
}

export function currentQueueIndexOf(state: Pick<PlayerState, 'queue' | 'order' | 'orderPos'>): number {
  if (state.order.length === 0) return -1
  return state.order[state.orderPos] ?? -1
}

export function upcomingOf(state: Pick<PlayerState, 'queue' | 'order' | 'orderPos'>): Track[] {
  return state.order.slice(state.orderPos + 1).map((index) => state.queue[index]).filter(Boolean)
}

interface PlayerState {
  queue: Track[]
  order: number[]
  orderPos: number
  contextLabel?: string
  isPlaying: boolean
  isLoading: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  expanded: boolean
  queueOpen: boolean
  error: string | null
  seekId: number
  reloadToken: number

  playQueue: (tracks: Track[], startIndex?: number, contextLabel?: string, opts?: { shuffle?: boolean }) => void
  playTrack: (track: Track, contextLabel?: string) => void
  playNext: (track: Track) => void
  addToQueue: (track: Track) => void
  jumpToOrderPos: (pos: number) => void
  toggle: () => void
  setPlaying: (playing: boolean) => void
  next: (auto?: boolean) => void
  prev: () => void
  seek: (time: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  setExpanded: (expanded: boolean) => void
  setQueueOpen: (open: boolean) => void
  setLoading: (loading: boolean) => void
  setDuration: (duration: number) => void
  setTime: (time: number) => void
  handleError: (message: string) => void
  retry: () => void
  clearQueue: () => void
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      queue: [],
      order: [],
      orderPos: 0,
      contextLabel: undefined,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: 'off',
      expanded: false,
      queueOpen: false,
      error: null,
      seekId: 0,
      reloadToken: 0,

      playQueue: (tracks, startIndex = 0, contextLabel, opts) => {
        if (!tracks.length) return
        const shuffleOn = opts?.shuffle ?? get().shuffle
        const start = clamp(startIndex, 0, tracks.length - 1)
        // Без shuffle храним естественный порядок и ставим курсор на выбранный
        // трек; с shuffle — начинаем order с него. Иначе клик по любому треку
        // запускал бы первый трек очереди.
        const order = shuffleOn ? makeOrder(tracks.length, start, true) : range(tracks.length)
        set({
          queue: tracks,
          order,
          orderPos: shuffleOn ? 0 : start,
          shuffle: shuffleOn,
          contextLabel,
          isPlaying: true,
          isLoading: true,
          currentTime: 0,
          duration: tracks[start].duration || 0,
          error: null,
        })
      },

      playTrack: (track, contextLabel) => {
        get().playQueue([track], 0, contextLabel)
      },

      playNext: (track) => {
        const state = get()
        if (state.order.length === 0) {
          state.playQueue([track], 0, 'Очередь')
          return
        }
        const newIndex = state.queue.length
        const newOrder = [
          ...state.order.slice(0, state.orderPos + 1),
          newIndex,
          ...state.order.slice(state.orderPos + 1),
        ]
        set({ queue: [...state.queue, track], order: newOrder })
      },

      addToQueue: (track) => {
        const state = get()
        if (state.order.length === 0) {
          state.playQueue([track], 0, 'Очередь')
          return
        }
        const newIndex = state.queue.length
        set({ queue: [...state.queue, track], order: [...state.order, newIndex] })
      },

      jumpToOrderPos: (pos) => {
        const state = get()
        if (pos < 0 || pos >= state.order.length) return
        const previous = currentTrackOf(state)
        const nextTrack = state.queue[state.order[pos]]
        if (!nextTrack) return
        const changed = previous?.id !== nextTrack.id
        set({
          orderPos: pos,
          isPlaying: true,
          error: null,
          isLoading: changed ? true : state.isLoading,
          ...(changed ? { currentTime: 0, duration: nextTrack.duration || 0 } : {}),
        })
      },

      toggle: () => {
        const state = get()
        if (state.order.length === 0) return
        if (state.error) {
          set({ error: null, reloadToken: state.reloadToken + 1, isPlaying: true, isLoading: true })
          return
        }
        set({ isPlaying: !state.isPlaying })
      },

      setPlaying: (playing) => {
        if (get().order.length === 0) return
        set({ isPlaying: playing })
      },

      next: (auto = false) => {
        const state = get()
        const { queue, order, orderPos, repeat, shuffle } = state
        if (order.length === 0) return
        const n = queue.length
        const go = (pos: number, nextOrder: number[] = order) => {
          const track = queue[nextOrder[pos]]
          if (!track) return
          set({
            order: nextOrder,
            orderPos: pos,
            currentTime: 0,
            duration: track.duration || 0,
            isPlaying: true,
            isLoading: true,
            error: null,
          })
        }
        if (orderPos + 1 < order.length) {
          go(orderPos + 1)
          return
        }
        if (repeat === 'all') {
          const nextOrder = shuffle ? makeOrder(n, randomStart(n), true) : range(n)
          go(0, nextOrder)
          return
        }
        if (auto) {
          set({ isPlaying: false, currentTime: state.duration })
          return
        }
        // Ручное «следующий» на последнем треке запускает очередь заново.
        const nextOrder = shuffle ? makeOrder(n, randomStart(n), true) : range(n)
        go(0, nextOrder)
      },

      prev: () => {
        const state = get()
        const { queue, order, orderPos, repeat } = state
        if (order.length === 0) return
        if (state.currentTime > 3) {
          set({ currentTime: 0, seekId: state.seekId + 1 })
          return
        }
        if (orderPos > 0) {
          const track = queue[order[orderPos - 1]]
          if (!track) return
          set({
            orderPos: orderPos - 1,
            currentTime: 0,
            duration: track.duration || 0,
            isPlaying: true,
            isLoading: true,
            error: null,
          })
          return
        }
        if (repeat === 'all') {
          const track = queue[order[order.length - 1]]
          if (!track) return
          set({
            orderPos: order.length - 1,
            currentTime: 0,
            duration: track.duration || 0,
            isPlaying: true,
            isLoading: true,
            error: null,
          })
          return
        }
        set({ currentTime: 0, seekId: state.seekId + 1 })
      },

      seek: (time) => {
        const state = get()
        const max = state.duration || currentTrackOf(state)?.duration || 0
        set({ currentTime: clamp(time, 0, max), seekId: state.seekId + 1 })
      },

      setVolume: (volume) => {
        const value = clamp(volume, 0, 1)
        set({ volume: value, ...(value > 0 ? { muted: false } : {}) })
      },

      toggleMute: () => set({ muted: !get().muted }),

      toggleShuffle: () => {
        const state = get()
        const nextShuffle = !state.shuffle
        if (state.order.length === 0) {
          set({ shuffle: nextShuffle })
          return
        }
        const currentIndex = state.order[state.orderPos]
        const nextOrder = makeOrder(state.queue.length, currentIndex, nextShuffle)
        set({
          shuffle: nextShuffle,
          order: nextOrder,
          orderPos: nextOrder.indexOf(currentIndex),
        })
      },

      cycleRepeat: () => {
        const current = get().repeat
        set({ repeat: current === 'off' ? 'all' : current === 'all' ? 'one' : 'off' })
      },

      setExpanded: (expanded) => set({ expanded }),
      setQueueOpen: (queueOpen) => set({ queueOpen }),
      setLoading: (isLoading) => set({ isLoading }),
      setDuration: (duration) => set({ duration: Number.isFinite(duration) && duration > 0 ? duration : get().duration }),
      setTime: (currentTime) => set({ currentTime: Number.isFinite(currentTime) ? currentTime : 0 }),
      handleError: (error) => set({ error, isPlaying: false, isLoading: false }),
      retry: () => {
        const state = get()
        set({ error: null, isPlaying: true, isLoading: true, reloadToken: state.reloadToken + 1 })
      },
      clearQueue: () =>
        set({
          queue: [],
          order: [],
          orderPos: 0,
          contextLabel: undefined,
          isPlaying: false,
          isLoading: false,
          currentTime: 0,
          duration: 0,
          expanded: false,
          error: null,
        }),
    }),
    {
      name: 'volna-player',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({
        queue: state.queue,
        order: state.order,
        orderPos: state.orderPos,
        contextLabel: state.contextLabel,
        volume: state.volume,
        muted: state.muted,
        shuffle: state.shuffle,
        repeat: state.repeat,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<PlayerState>
        const queue = Array.isArray(saved.queue) ? saved.queue : []
        let order = Array.isArray(saved.order) ? saved.order.filter((i) => Number.isInteger(i) && i >= 0 && i < queue.length) : []
        if (order.length !== queue.length) order = queue.map((_, i) => i)
        const orderPos = clamp(Number(saved.orderPos) || 0, 0, Math.max(0, order.length - 1))
        const track = order.length ? queue[order[orderPos]] : null
        return {
          ...current,
          ...saved,
          queue,
          order,
          orderPos,
          isPlaying: false,
          isLoading: false,
          currentTime: 0,
          duration: track?.duration || 0,
          error: null,
          expanded: false,
          queueOpen: false,
          seekId: current.seekId,
          reloadToken: current.reloadToken,
        }
      },
    },
  ),
)
