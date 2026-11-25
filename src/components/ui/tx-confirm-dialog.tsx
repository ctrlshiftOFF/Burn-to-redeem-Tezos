"use client"

import { MediaImage } from '@/components/ui/media-image'
import { formatTezAmount, formatTezLabelFromMutez } from '@/lib/format-tez'
import {
  LCD_BUTTON_PRIMARY,
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_HEADER_TEXT,
  LCD_HINT_TEXT,
  LCD_SURFACE_BORDER,
  LCD_SURFACE_GLASS,
  LCD_SUMMARY_PANEL,
} from '@/lib/lcd-chrome'

export interface TxConfirmReceiveItem {
  /** e.g. "1 × Crash" */
  label: string
  /** Ordered image candidates for the received asset thumbnail. */
  imageCandidates?: string[]
  /** Small secondary line, e.g. token id / collection. */
  sub?: string
}

export interface TxConfirmPayout {
  creatorMutez: number
  communityMutez: number
  platformMutez: number
}

interface TxConfirmDialogProps {
  open: boolean
  title: string
  /** Asset received by the user (optional, e.g. redeem reward). */
  receive?: TxConfirmReceiveItem
  /** Tez amount sent with the call (the value wallets hide in the summary). */
  payTez: number
  /** Label for the paid amount, e.g. "Redeem fee" or "Platform fee". */
  payLabel: string
  /** When the amount is zero, show Free instead of 0 ꜩ. Used for the deploy fee. */
  zeroAsFree?: boolean
  /** How `payTez` is split. Shown under the total when present. */
  payout?: TxConfirmPayout | null
  confirmLabel?: string
  cancelLabel?: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

function PayoutLine({ label, mutez }: { label: string; mutez: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[11px] text-zinc-500">
      <span>{label}</span>
      <span className="tabular-nums text-zinc-300">{formatTezLabelFromMutez(mutez)}</span>
    </div>
  )
}

/**
 * Pre-signature confirmation preview, shown before the wallet opens.
 * Wallets (e.g. Temple) often display only the network fee in their summary and
 * bury the tez `amount` under Advanced; this surfaces the full cost up front.
 */
export function TxConfirmDialog({
  open,
  title,
  receive,
  payTez,
  payLabel,
  zeroAsFree = false,
  payout,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onCancel,
}: TxConfirmDialogProps) {
  if (!open) return null

  const payValue = zeroAsFree && payTez <= 0 ? 'Free' : formatTezAmount(payTez)

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={busy ? undefined : onCancel}
        aria-hidden
      />

      <div
        className={`relative w-full max-w-sm shadow-2xl text-[#65ff63] ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS}`}
      >
        <div className={`px-5 pt-4 pb-3 border-b ${LCD_SURFACE_BORDER}`}>
          <h2 className={`${LCD_CHROME_HEADER_TEXT} font-semibold uppercase`}>{title}</h2>
        </div>

        <div className="flex flex-col gap-4 px-5 py-4">
          {receive && (
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden bg-black/40 ${LCD_SURFACE_BORDER}`}
              >
                {receive.imageCandidates && receive.imageCandidates.length > 0 ? (
                  <MediaImage
                    candidates={receive.imageCandidates}
                    alt={receive.label}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className={`${LCD_CHROME_HEADER_TEXT} text-zinc-600`}>NFT</span>
                )}
              </div>
              <div className="min-w-0">
                <p className={`${LCD_CHROME_HEADER_TEXT} text-zinc-500`}>You receive</p>
                <p className="truncate text-sm font-semibold text-[#65ff63]">+ {receive.label}</p>
                {receive.sub ? (
                  <p className={`truncate ${LCD_HINT_TEXT} text-zinc-500`}>{receive.sub}</p>
                ) : null}
              </div>
            </div>
          )}

          <div className={LCD_SUMMARY_PANEL}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={`${LCD_CHROME_HEADER_TEXT} text-zinc-500`}>{payLabel}</span>
              <span className="text-lg font-bold tabular-nums text-[#65ff63]">
                {payValue}
              </span>
            </div>
            {payout ? (
              <div className="mt-2 flex flex-col gap-1 border-t border-[#65ff63]/15 pt-2">
                <PayoutLine label="Creator" mutez={payout.creatorMutez} />
                <PayoutLine label="Community" mutez={payout.communityMutez} />
                <PayoutLine label="Platform" mutez={payout.platformMutez} />
              </div>
            ) : null}
            <p className="text-[10px] leading-snug text-zinc-600">
              + network fee (small, set by the network and shown separately in your wallet).
            </p>
          </div>

          <p className="text-[10px] leading-snug text-zinc-600">
            {payValue === 'Free'
              ? 'No deploy fee is sent with this transaction. Your wallet still shows the network fee.'
              : `Your wallet may show only the network fee in its summary. The ${payValue} above is sent with this transaction (visible under Advanced → amount).`}
          </p>
        </div>

        <div className="flex items-center gap-2 px-5 pb-4 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={`flex-1 py-2.5 ${LCD_BUTTON_SECONDARY}`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`flex-1 py-2.5 ${LCD_BUTTON_PRIMARY}`}
          >
            {busy ? 'Opening wallet…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
