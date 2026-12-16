import { useState } from 'react'
import { safeError } from '../lib/format'
import { useUiStore } from '../store/ui'
import { Modal } from './Modal'

export function ConfirmDialog() {
  const confirm = useUiStore((state) => state.confirm)
  const close = useUiStore((state) => state.closeConfirm)
  const showToast = useUiStore((state) => state.showToast)
  const [busy, setBusy] = useState(false)

  if (!confirm) return null

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await confirm.onConfirm()
      close()
    } catch (error) {
      showToast(safeError(error, 'Не удалось выполнить действие'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) close()
      }}
      title={confirm.title}
      size="sm"
    >
      <p className="confirm-message">{confirm.message}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={close} disabled={busy}>
          Отмена
        </button>
        <button type="button" className={`btn ${confirm.danger ? 'btn--danger' : 'btn--primary'}`} onClick={() => void handleConfirm()} disabled={busy}>
          {busy ? 'Подождите…' : confirm.confirmLabel || 'Подтвердить'}
        </button>
      </div>
    </Modal>
  )
}
