import { currentTrackOf, usePlayerStore } from './player'
import { useLibraryStore } from './library'
import type { Track } from '../types'

export function useCurrentTrack(): Track | null {
  return usePlayerStore((state) => currentTrackOf(state))
}

export function useIsCurrentTrack(trackId: string): boolean {
  return usePlayerStore((state) => currentTrackOf(state)?.id === trackId)
}

export function useIsLiked(trackId: string): boolean {
  return useLibraryStore((state) => state.likes.some((track) => track.id === trackId))
}
