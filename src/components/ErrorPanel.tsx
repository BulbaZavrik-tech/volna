import { CloudOff, RefreshCw } from 'lucide-react'

export function ErrorPanel({ message, onRetry, compact }: { message: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={`error-panel${compact ? ' error-panel--compact' : ''}`} role="alert">
      <span className="error-icon">
        <CloudOff size={20} />
      </span>
      <div className="error-body">
        <div className="error-title">Не удалось загрузить данные</div>
        <div className="error-message">{message}</div>
      </div>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          <RefreshCw size={15} />
          Повторить
        </button>
      )}
    </div>
  )
}
