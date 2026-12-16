import { useEffect, useRef } from 'react'
import { audiusStreamUrl } from '../lib/audius'
import { safeError } from '../lib/format'
import { resolveLocalTrackUrl } from '../lib/localImport'
import { useLibraryStore } from '../store/library'
import { useCurrentTrack } from '../store/selectors'
import { usePlayerStore } from '../store/player'
import { useUiStore } from '../store/ui'
import type { Track } from '../types'

let audioEl: HTMLAudioElement | null = null
let lastRecordedId: string | null = null

function getAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio()
    audioEl.preload = 'auto'
  }
  return audioEl
}

async function resolveUrl(track: Track): Promise<string> {
  if (track.source === 'audius') return audiusStreamUrl(track.sourceId)
  return resolveLocalTrackUrl(track)
}

function fail(message: string): void {
  usePlayerStore.getState().handleError(message)
  useUiStore.getState().showToast(message, 'error')
}

function safePlay(audio: HTMLAudioElement): void {
  try {
    const promise = audio.play()
    if (promise) {
      promise.catch((error: unknown) => {
        if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'NotAllowedError')) {
          if (error.name === 'NotAllowedError') usePlayerStore.getState().setPlaying(false)
          return
        }
        fail('Не удалось начать воспроизведение. Нажмите «Играть» ещё раз.')
      })
    }
  } catch {
    fail('Не удалось начать воспроизведение')
  }
}

/**
 * Единственный владелец HTMLAudioElement. Связывает стор плеера с аудио,
 * обрабатывает переходы, ошибки, медиа-сессию ОС и запись истории прослушиваний.
 */
export function useAudioEngine(): void {
  const current = useCurrentTrack()
  const currentId = current?.id ?? null
  const isPlaying = usePlayerStore((state) => state.isPlaying)
  const seekId = usePlayerStore((state) => state.seekId)
  const reloadToken = usePlayerStore((state) => state.reloadToken)
  const volume = usePlayerStore((state) => state.volume)
  const muted = usePlayerStore((state) => state.muted)

  const currentRef = useRef<Track | null>(current)
  currentRef.current = current
  const loadedIdRef = useRef<string | null>(null)
  const loadSeqRef = useRef(0)
  const lastSeekIdRef = useRef(seekId)

  // 1. Слушатели событий аудио и Media Session — один раз за жизнь приложения.
  useEffect(() => {
    const audio = getAudio()
    const store = usePlayerStore

    const onTime = () => store.getState().setTime(audio.currentTime)
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) store.getState().setDuration(audio.duration)
      store.getState().setLoading(false)
    }
    const onWaiting = () => {
      if (store.getState().isPlaying) store.getState().setLoading(true)
    }
    const onCanPlay = () => store.getState().setLoading(false)
    const onPlaying = () => {
      store.getState().setLoading(false)
      const track = currentRef.current
      if (track && lastRecordedId !== track.id) {
        lastRecordedId = track.id
        useLibraryStore.getState().addRecent(track)
      }
    }
    const onEnded = () => {
      const state = store.getState()
      if (state.repeat === 'one') {
        try {
          audio.currentTime = 0
          safePlay(audio)
        } catch {
          /* ignore */
        }
        return
      }
      state.next(true)
    }
    const onError = () => {
      const track = currentRef.current
      if (!track || loadedIdRef.current !== track.id || audio.dataset.trackId !== track.id) return
      const code = audio.error?.code
      if (code === 1) return // загрузка прервана — обычно из-за смены трека
      const message =
        track.source === 'audius'
          ? 'Не удалось воспроизвести трек. Проверьте подключение к интернету.'
          : code === 4
            ? 'Формат файла не поддерживается или файл недоступен.'
            : 'Не удалось воспроизвести локальный файл.'
      fail(message)
    }
    const onVolumeChange = () => {
      if (audio.volume !== store.getState().volume && !audio.muted) {
        /* внешние изменения громкости не перезаписываем */
      }
    }

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('durationchange', onMeta)
    audio.addEventListener('waiting', onWaiting)
    audio.addEventListener('stalled', onWaiting)
    audio.addEventListener('canplay', onCanPlay)
    audio.addEventListener('playing', onPlaying)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    audio.addEventListener('volumechange', onVolumeChange)

    const initial = store.getState()
    audio.volume = initial.volume
    audio.muted = initial.muted

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => store.getState().setPlaying(true))
        navigator.mediaSession.setActionHandler('pause', () => store.getState().setPlaying(false))
        navigator.mediaSession.setActionHandler('previoustrack', () => store.getState().prev())
        navigator.mediaSession.setActionHandler('nexttrack', () => store.getState().next(false))
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (typeof details.seekTime === 'number') store.getState().seek(details.seekTime)
        })
        navigator.mediaSession.setActionHandler('seekbackward', (details) => {
          store.getState().seek(store.getState().currentTime - (details.seekOffset || 10))
        })
        navigator.mediaSession.setActionHandler('seekforward', (details) => {
          store.getState().seek(store.getState().currentTime + (details.seekOffset || 10))
        })
      } catch {
        /* некоторые действия недоступны в конкретной среде */
      }
    }

    return () => {
      audio.pause()
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('durationchange', onMeta)
      audio.removeEventListener('waiting', onWaiting)
      audio.removeEventListener('stalled', onWaiting)
      audio.removeEventListener('canplay', onCanPlay)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.removeEventListener('volumechange', onVolumeChange)
    }
  }, [])

  // 2. Загрузка текущего трека (и повтор после ошибки / «Повторить»).
  useEffect(() => {
    const audio = getAudio()
    const seq = ++loadSeqRef.current
    loadedIdRef.current = null
    if (!current) {
      audio.pause()
      audio.removeAttribute('src')
      audio.removeAttribute('data-track-id')
      audio.load()
      return
    }
    let cancelled = false
    const track = current
    resolveUrl(track)
      .then((url) => {
        if (cancelled || seq !== loadSeqRef.current) return
        audio.src = url
        audio.dataset.trackId = track.id
        loadedIdRef.current = track.id
        audio.load()
        if (usePlayerStore.getState().isPlaying) safePlay(audio)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        fail('Не удалось открыть трек: ' + safeError(error, 'файл недоступен'))
      })
    return () => {
      cancelled = true
    }
  }, [currentId, reloadToken])

  // 3. Play / pause.
  useEffect(() => {
    const audio = getAudio()
    if (!current) return
    if (isPlaying) {
      if (loadedIdRef.current === current.id) safePlay(audio)
    } else {
      audio.pause()
    }
  }, [isPlaying, currentId, reloadToken])

  // 4. Перемотка: применяем только при изменении seekId (не на каждом timeupdate).
  useEffect(() => {
    if (lastSeekIdRef.current === seekId) return
    lastSeekIdRef.current = seekId
    const audio = getAudio()
    if (!current || loadedIdRef.current !== current.id) return
    try {
      audio.currentTime = usePlayerStore.getState().currentTime
    } catch {
      /* метаданные ещё не готовы */
    }
  }, [seekId, currentId])

  // 5. Громкость.
  useEffect(() => {
    const audio = getAudio()
    audio.volume = volume
    audio.muted = muted
  }, [volume, muted])

  // 6. Медиа-сессия: обложка, название, состояние.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    try {
      if (current) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: current.title,
          artist: current.artist,
          album: current.album || 'Volna',
          artwork: current.artwork
            ? [
                { src: current.artwork, sizes: '480x480' },
                { src: current.artwork, sizes: '512x512' },
              ]
            : [],
        })
      }
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
    } catch {
      /* ignore */
    }
  }, [currentId, isPlaying])
}
