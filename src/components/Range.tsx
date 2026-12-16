import clsx from 'clsx'
import { CSSProperties, useRef, useState } from 'react'

interface RangeProps {
  value: number
  max: number
  onCommit: (value: number) => void
  ariaLabel: string
  className?: string
  step?: number
  disabled?: boolean
}

/**
 * Ползунок с «черновым» значением во время перетаскивания, чтобы перемотка
 * не дёргала аудио на каждом пикселе.
 */
export function Range({ value, max, onCommit, ariaLabel, className, step = 0.1, disabled }: RangeProps) {
  const [dragValue, setDragValue] = useState<number | null>(null)
  const draggingRef = useRef(false)
  const safeMax = Math.max(max || 0, 0.001)
  const shown = Math.min(dragValue ?? value, safeMax)
  const pct = Math.max(0, Math.min(100, (shown / safeMax) * 100))

  const finish = () => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (dragValue !== null) {
      onCommit(dragValue)
      setDragValue(null)
    }
  }

  return (
    <input
      type="range"
      className={clsx('range', className)}
      aria-label={ariaLabel}
      min={0}
      max={safeMax}
      step={step}
      value={shown}
      disabled={disabled}
      style={{ '--fill': `${pct}%` } as CSSProperties}
      onChange={(event) => {
        const next = Number(event.target.value)
        if (draggingRef.current) setDragValue(next)
        else onCommit(next)
      }}
      onPointerDown={() => {
        draggingRef.current = true
      }}
      onPointerUp={finish}
      onPointerCancel={() => {
        draggingRef.current = false
        setDragValue(null)
      }}
      onBlur={finish}
      onKeyUp={(event) => {
        if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') {
          const target = event.currentTarget
          onCommit(Number(target.value))
        }
      }}
    />
  )
}
