import { Copy, Minus, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isElectron } from '../lib/platform'

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    if (!isElectron || !window.volna) return
    let alive = true
    void window.volna.isMaximized().then((value) => {
      if (alive) setMaximized(value)
    })
    const off = window.volna.onMaximizedChange((value) => setMaximized(value))
    return () => {
      alive = false
      off()
    }
  }, [])

  if (!isElectron || !window.volna) return null

  return (
    <div className="window-controls" aria-label="Управление окном">
      <button type="button" className="wc-btn" onClick={() => void window.volna?.minimize()} aria-label="Свернуть" title="Свернуть">
        <Minus size={16} />
      </button>
      <button
        type="button"
        className="wc-btn"
        onClick={() => void window.volna?.toggleMaximize().then((value) => setMaximized(value))}
        aria-label={maximized ? 'Восстановить окно' : 'Развернуть'}
        title={maximized ? 'Восстановить' : 'Развернуть'}
      >
        {maximized ? <Copy size={13} /> : <Square size={13} />}
      </button>
      <button type="button" className="wc-btn wc-btn--close" onClick={() => void window.volna?.close()} aria-label="Закрыть" title="Закрыть">
        <X size={17} />
      </button>
    </div>
  )
}
