"use client"

import { MediaImage } from '@/components/ui/media-image'
import type { NFTToken } from '@/context/tezos-context'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'

interface BurnTokenCellProps {
  token: NFTToken
  selectedItem?: SelectedBurnItem
  minimumAmount: number
  isHero?: boolean
  severeGlitchMode: boolean
  showMetadata?: boolean
  onToggle: (token: NFTToken) => void
  onUpdateAmount: (tokenId: string, amount: number) => void
  touchFriendly?: boolean
}

export function BurnTokenCell({
  token,
  selectedItem,
  minimumAmount,
  isHero = false,
  severeGlitchMode,
  showMetadata = false,
  onToggle,
  onUpdateAmount,
  touchFriendly = false,
}: BurnTokenCellProps) {
  const isSelected = Boolean(selectedItem)
  const maximumAmount = token.quantity ?? 1
  const currentAmount = selectedItem?.amount ?? minimumAmount
  const step = Math.max(minimumAmount, 1)
  const canAdjustAmount = isSelected && maximumAmount > 1
  const canDecreaseAmount = currentAmount - step >= minimumAmount
  const canIncreaseAmount = currentAmount + step <= maximumAmount

  function updateAmount(direction: -1 | 1) {
    const nextAmount = currentAmount + direction * step
    if (nextAmount < minimumAmount || nextAmount > maximumAmount) return
    onUpdateAmount(token.id, nextAmount)
  }

  return (
    <div
      className={`min-w-0 border font-mono text-[#65ff63] transition-colors ${
        isSelected
          ? 'border-[#65ff63] bg-[#1a5f1a]'
          : 'border-[#1a8f1a]/40 bg-[#0a290a]/80 hover:border-[#65ff63]/60 hover:bg-[#14532d]'
      } ${severeGlitchMode ? 'animate-rgb-split' : ''} ${
        isHero ? `mx-auto w-full ${touchFriendly ? 'max-w-[min(70vw,280px)]' : 'max-w-[min(34vh,260px)]'}` : 'w-full'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(token)}
        aria-pressed={isSelected}
        aria-label={`${isSelected ? 'Deselect' : 'Select'} ${token.name || `token ${token.id}`}`}
        className="block w-full p-1.5 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#65ff63]"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-[#0a290a]">
          <MediaImage
            candidates={token.imageCandidates ?? [token.image]}
            alt={token.name || `NFT #${token.id}`}
            className={`absolute inset-0 h-full w-full rounded object-contain ${
              isSelected ? '' : 'mix-blend-screen'
            } ${
              severeGlitchMode ? 'animate-screen-glitch' : ''
            }`}
          />
          {!isSelected && (
            <div className="pointer-events-none absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
          {isSelected && (
            <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center border border-[#65ff63] bg-[#0a290a] text-[10px]">
              ✓
            </span>
          )}
        </div>
        {showMetadata && (
          <p className="mt-1 truncate text-center text-[9px]">
            {token.name || `#${token.id}`}
          </p>
        )}
      </button>

      {canAdjustAmount && (
        <div
          className="flex items-center justify-center gap-1 border-t border-[#65ff63]/40 px-1 py-1"
          aria-label={`Quantity for ${token.name || `token ${token.id}`}`}
        >
          <button
            type="button"
            onClick={() => updateAmount(-1)}
            disabled={!canDecreaseAmount}
            aria-label={`Decrease ${token.name || `token ${token.id}`} quantity`}
            className={`flex items-center justify-center border border-[#65ff63]/70 text-xs leading-none transition-colors enabled:hover:bg-[#65ff63]/20 disabled:opacity-30 ${
              touchFriendly ? 'h-11 w-11 text-base' : 'h-5 w-5'
            }`}
          >
            −
          </button>
          <span className="min-w-[2ch] text-center text-[10px] tabular-nums" aria-live="polite">
            {currentAmount}
          </span>
          <button
            type="button"
            onClick={() => updateAmount(1)}
            disabled={!canIncreaseAmount}
            aria-label={`Increase ${token.name || `token ${token.id}`} quantity`}
            className={`flex items-center justify-center border border-[#65ff63]/70 text-xs leading-none transition-colors enabled:hover:bg-[#65ff63]/20 disabled:opacity-30 ${
              touchFriendly ? 'h-11 w-11 text-base' : 'h-5 w-5'
            }`}
          >
            +
          </button>
        </div>
      )}
    </div>
  )
}
