import { buttonDanger, buttonSecondary } from '../lib/styles'

interface ConfirmPanelProps {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmPanel({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmPanelProps) {
  return (
    <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="font-semibold text-amber-900">{title}</p>
      <p className="mt-1 text-sm text-amber-800">{body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onConfirm} className={buttonDanger}>
          {confirmLabel}
        </button>
        <button type="button" onClick={onCancel} className={buttonSecondary} autoFocus>
          {cancelLabel}
        </button>
      </div>
    </div>
  )
}
