"use client";

import { MediaImage } from '@/components/ui/media-image';

export interface TxConfirmReceiveItem {
  /** e.g. "1 × Crash" */
  label: string;
  /** Ordered image candidates for the received asset thumbnail. */
  imageCandidates?: string[];
  /** Small secondary line, e.g. token id / collection. */
  sub?: string;
}

interface TxConfirmDialogProps {
  open: boolean;
  title: string;
  theme?: 'lcd' | 'modern';
  /** Asset received by the user (optional, e.g. redeem reward). */
  receive?: TxConfirmReceiveItem;
  /** Tez amount sent with the call (the value wallets hide in the summary). */
  payTez: number;
  /** Label for the paid amount, e.g. "Redeem fee" or "Platform fee". */
  payLabel: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function formatTez(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  return n.toFixed(6).replace(/\.?0+$/, '');
}

/**
 * Pre-signature confirmation preview, shown before the wallet opens.
 * Wallets (e.g. Temple) often display only the network fee in their summary and
 * bury the tez `amount` under Advanced; this surfaces the full cost up front,
 * the way marketplaces present a purchase.
 */
export function TxConfirmDialog({
  open,
  title,
  theme = 'modern',
  receive,
  payTez,
  payLabel,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onCancel,
}: TxConfirmDialogProps) {
  if (!open) return null;

  const isLcd = theme === 'lcd';
  const mono = isLcd ? 'font-mono' : '';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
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
        className={`relative w-full max-w-sm rounded-xl border shadow-2xl ${mono} ${
          isLcd
            ? 'border-[#1f7a1f] bg-[#061806] text-[#65ff63]'
            : 'border-[#14532d] bg-[#071507] text-[#d6ffd6]'
        }`}
      >
        <div className={`px-5 pt-4 pb-3 border-b ${isLcd ? 'border-[#14532d]' : 'border-[#14532d]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide ${isLcd ? 'text-[#65ff63]' : 'text-[#65ff63]'}`}>
            {title}
          </h2>
        </div>

        <div className="px-5 py-4 flex flex-col gap-4">
          {receive && (
            <div className="flex items-center gap-3">
              <div className="shrink-0 w-12 h-12 rounded overflow-hidden bg-[#0a290a] flex items-center justify-center">
                {receive.imageCandidates && receive.imageCandidates.length > 0 ? (
                  <MediaImage
                    candidates={receive.imageCandidates}
                    alt={receive.label}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="text-[10px] text-[#2d7a2d]">NFT</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wide text-[#3d9b3d]">You receive</p>
                <p className="text-sm font-semibold text-[#7dffb0] truncate">+ {receive.label}</p>
                {receive.sub && <p className="text-[11px] text-[#3d9b3d] truncate">{receive.sub}</p>}
              </div>
            </div>
          )}

          <div className={`rounded-lg border px-3 py-3 ${isLcd ? 'border-[#14532d] bg-[#0a290a]/60' : 'border-[#14532d] bg-[#0a290a]/60'}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[11px] uppercase tracking-wide text-[#3d9b3d]">{payLabel}</span>
              <span className="text-lg font-bold tabular-nums text-[#65ff63]">
                {formatTez(payTez)} TEZ
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[#3d9b3d]">
              + network fee (small, set by the network and shown separately in your wallet).
            </p>
          </div>

          <p className="text-[11px] leading-snug text-[#2d7a2d]">
            Your wallet may show only the network fee in its summary. The{' '}
            <span className="text-[#65ff63]">{formatTez(payTez)} TEZ</span> above is sent with this transaction
            (visible under <span className="text-[#65ff63]">Advanced → amount</span>).
          </p>
        </div>

        <div className="px-5 pb-4 pt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 px-4 py-2.5 rounded-lg border border-[#14532d] text-sm font-medium text-[#9be79b] transition-colors hover:border-[#3d9b3d] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 px-4 py-2.5 rounded-lg bg-green-700 hover:bg-green-600 border border-[#65ff63] text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Opening wallet…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
