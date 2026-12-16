import clsx from 'clsx'
import logoWordmark from '../assets/brand/logo-wordmark.svg'
import logoWordmarkLight from '../assets/brand/logo-wordmark-light.svg'
import { useEffectiveTheme } from '../hooks/useEffectiveTheme'

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  const theme = useEffectiveTheme()
  return (
    <span className={clsx('logo', compact && 'logo--compact', className)} aria-label="Volna">
      <img
        src={theme === 'dark' ? logoWordmarkLight : logoWordmark}
        alt="Volna"
        className="logo-wordmark-img"
        draggable={false}
      />
    </span>
  )
}
