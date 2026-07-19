'use client'

import {
  LCD_BUTTON_PRIMARY,
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_HEADER_TEXT,
  LCD_HINT_TEXT,
  LCD_SURFACE_BORDER,
  LCD_SURFACE_GLASS,
} from '@/lib/lcd-chrome'

interface MobileConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Mobile confirm — same chrome as `TxConfirmDialog` (sharp LCD glass, mono, YES/NO).
 */
export function MobileConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Yes',
  cancelLabel = 'No',
  onConfirm,
  onCancel,
}: MobileConfirmDialogProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-confirm-title"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden
      />

      <div
        className={`relative w-full max-w-sm text-[#65ff63] shadow-2xl ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS}`}
      >
        <div className={`border-b px-5 pb-3 pt-4 ${LCD_SURFACE_BORDER}`}>
          <h2
            id="mobile-confirm-title"
            className={`${LCD_CHROME_HEADER_TEXT} font-semibold uppercase`}
          >
            {title}
          </h2>
        </div>

        <div className="px-5 py-4">
          <p className={`${LCD_HINT_TEXT} leading-relaxed text-zinc-400`}>{message}</p>
        </div>

        <div className="flex items-center gap-2 px-5 pb-4 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className={`min-h-10 flex-1 py-2.5 ${LCD_BUTTON_SECONDARY}`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-10 flex-1 py-2.5 ${LCD_BUTTON_PRIMARY}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
