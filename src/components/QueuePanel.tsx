import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { formatTime } from '../lib/format'
import { usePlayerStore } from '../store/player'
import { Artwork } from './Artwork'
import { NowBars } from './NowBars'

export function QueuePanel() {
  const open = usePlayerStore((state) => state.queueOpen)
  const queue = usePlayerStore((state) => state.queue)
  const order = usePlayerStore((state) => state.order)
  const orderPos = usePlayerStore((state) => state.orderPos)
  const contextLabel = usePlayerStore((state) => state.contextLabel)
  const jumpToOrderPos = usePlayerStore((state) => state.jumpToOrderPos)
  const setQueueOpen = usePlayerStore((state) => state.setQueueOpen)
  const isPlaying = usePlayerStore((state) => state.isPlaying)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQueueOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setQueueOpen])

  if (!open) return null

  const currentTrack = order.length > 0 ? queue[order[orderPos]] : null
  const upcoming = order
    .map((queueIndex, position) => ({ track: queue[queueIndex], position }))
    .filter((item) => item.track && item.position > orderPos)

  return createPortal(
    <>
      <div className="drawer-scrim" onClick={() => setQueueOpen(false)} aria-hidden="true" />
      <aside className="queue-panel" role="dialog" aria-modal="true" aria-label="Очередь воспроизведения">
        <header className="queue-head">
          <div>
            <div className="queue-eyebrow">Очередь воспроизведения</div>
            <h2 className="queue-title">Далее</h2>
            {contextLabel && <div className="queue-context">{contextLabel}</div>}
          </div>
          <button type="button" className="icon-btn" onClick={() => setQueueOpen(false)} aria-label="Закрыть очередь" title="Закрыть">
            <X size={19} />
          </button>
        </header>
        <div className="queue-body">
          {currentTrack && (
            <>
              <div className="queue-section">Сейчас играет</div>
              <div className="queue-item is-current">
                <div className="queue-art-wrap">
                  <Artwork src={currentTrack.artwork} alts={currentTrack.artworkAlts} alt={currentTrack.title} seed={currentTrack.title} rounded="sm" className="queue-art" />
                  <span className="queue-art-overlay">
                    <NowBars active={isPlaying} />
                  </span>
                </div>
                <div className="queue-item-main">
                  <div className="queue-item-title">{currentTrack.title}</div>
                  <div className="queue-item-artist">{currentTrack.artist}</div>
                </div>
                <span className="queue-item-time">{formatTime(currentTrack.duration)}</span>
              </div>
            </>
          )}
          <div className="queue-section">
            Далее {upcoming.length > 0 ? <span className="queue-count">{upcoming.length}</span> : null}
          </div>
          {upcoming.length === 0 ? (
            <div className="queue-empty">Очередь закончилась. Включите что-нибудь из обзора, поиска или библиотеки.</div>
          ) : (
            upcoming.map(({ track, position }) => (
              <button
                key={`${track.id}-${position}`}
                type="button"
                className="queue-item queue-item--button"
                onClick={() => jumpToOrderPos(position)}
              >
                <Artwork src={track.artwork} alts={track.artworkAlts} alt={track.title} seed={track.title} rounded="sm" className="queue-art" />
                <span className="queue-item-main">
                  <span className="queue-item-title">{track.title}</span>
                  <span className="queue-item-artist">{track.artist}</span>
                </span>
                <span className="queue-item-time">{formatTime(track.duration)}</span>
              </button>
            ))
          )}
        </div>
      </aside>
    </>,
    document.body,
  )
}
