import clsx from 'clsx'

export function NowBars({ active = true, className }: { active?: boolean; className?: string }) {
  return (
    <span className={clsx('now-bars', active && 'is-active', className)} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}
