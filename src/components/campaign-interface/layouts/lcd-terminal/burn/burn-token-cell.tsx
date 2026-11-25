"use client"

import { MediaImage } from '@/components/ui/media-image'
import { withOriginalIpfsFirst } from '@/lib/objkt'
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
  const stepperButtonSize = touchFriendly ? 'h-7 w-7 text-xs' : 'h-5 w-5'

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
          : touchFriendly
            ? 'border-[#65ff63]/55 bg-[#0a290a]/80'
            : 'border-[#1a8f1a]/40 bg-[#0a290a]/80 hover:border-[#65ff63]/60 hover:bg-[#14532d]'
      } ${severeGlitchMode ? 'animate-rgb-split' : ''} ${
        isHero && !touchFriendly ? 'mx-auto w-full max-w-[min(34vh,260px)]' : 'w-full'
      }`}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#0a290a]">
        <button
          type="button"
          onClick={() => onToggle(token)}
          aria-pressed={isSelected}
          aria-label={`${isSelected ? 'Deselect' : 'Select'} ${token.name || `token ${token.id}`}`}
          className="absolute inset-0 block p-1 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#65ff63]"
        >
          <MediaImage
            candidates={
              touchFriendly
                ? withOriginalIpfsFirst(token.imageCandidates ?? [token.image])
                : (token.imageCandidates ?? [token.image])
            }
            alt={token.name || `NFT #${token.id}`}
            className="absolute inset-0 h-full w-full object-contain"
          />
          {isSelected && (
            <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center border border-[#65ff63] bg-[#0a290a] text-[10px]">
              ✓
            </span>
          )}
        </button>
        {canAdjustAmount && (
          <div
            className="absolute inset-x-0 bottom-0 z-10 border-t border-[#65ff63]/60 bg-[#0a290a]/85 px-1 py-1 rounded-none"
            aria-label={`Quantity for ${token.name || `token ${token.id}`}`}
          >
            <div className="grid w-full grid-cols-[auto_1fr_auto] items-center">
              <button
                type="button"
                onClick={() => updateAmount(-1)}
                disabled={!canDecreaseAmount}
                aria-label={`Decrease ${token.name || `token ${token.id}`} quantity`}
                className={`justify-self-start rounded-none border border-[#65ff63]/70 text-xs leading-none transition-colors enabled:hover:bg-[#65ff63]/20 disabled:opacity-30 ${stepperButtonSize}`}
              >
                −
              </button>
              <span className="text-center text-[10px] tabular-nums" aria-live="polite">
                {currentAmount}/{maximumAmount}
              </span>
              <button
                type="button"
                onClick={() => updateAmount(1)}
                disabled={!canIncreaseAmount}
                aria-label={`Increase ${token.name || `token ${token.id}`} quantity`}
                className={`justify-self-end rounded-none border border-[#65ff63]/70 text-xs leading-none transition-colors enabled:hover:bg-[#65ff63]/20 disabled:opacity-30 ${stepperButtonSize}`}
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>
      {showMetadata && (
        <p className="mt-1 truncate px-1 text-center text-[9px]">
          {token.name || `#${token.id}`}
        </p>
      )}
    </div>
  )
}
