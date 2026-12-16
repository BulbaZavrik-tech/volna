import { CircleCheck, CircleX, Info, X } from 'lucide-react'
import { useUiStore } from '../store/ui'

export function Toast() {
  const toast = useUiStore((state) => state.toast)
  const dismiss = useUiStore((state) => state.dismissToast)
  if (!toast) return null
  const Icon = toast.kind === 'success' ? CircleCheck : toast.kind === 'error' ? CircleX : Info
  return (
    <div className={`toast toast--${toast.kind}`} role="status" aria-live="polite">
      <Icon size={18} aria-hidden="true" />
      <span className="toast-text">{toast.message}</span>
      <button type="button" className="toast-close" onClick={dismiss} aria-label="Скрыть уведомление">
        <X size={15} />
      </button>
    </div>
  )
}
