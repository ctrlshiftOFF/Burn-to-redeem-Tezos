"use client"

import type { NFTToken } from '@/context/tezos-context'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'
import { getBurnGridLayout } from './burn-grid-layout'
import { BurnTokenCell } from './burn-token-cell'

interface BurnSelectionGridProps {
  tokens: NFTToken[]
  selectedItems: SelectedBurnItem[]
  burnAmount: number
  burnAmountByTokenId: Record<string, number>
  severeGlitchMode: boolean
  displayShake: boolean
  displayOffset: boolean
  isTextGlitching: boolean
  onToggle: (token: NFTToken) => void
  onUpdateAmount: (tokenId: string, amount: number) => void
  touchFriendly?: boolean
}

export function BurnSelectionGrid({
  tokens,
  selectedItems,
  burnAmount,
  burnAmountByTokenId,
  severeGlitchMode,
  displayShake,
  displayOffset,
  isTextGlitching,
  onToggle,
  onUpdateAmount,
  touchFriendly = false,
}: BurnSelectionGridProps) {
  const layout = getBurnGridLayout(tokens.length)

  if (layout.variant === 'empty') {
    return (
      <p className="py-4 text-center font-mono text-xs text-[#65ff63]">
        NO TOKENS AVAILABLE
      </p>
    )
  }

  const isHero = layout.variant === 'hero'

  return (
    <div
      className={`min-h-0 flex-1 p-2 scrollbar-hidden ${
        layout.variant === 'scroll' ? 'overflow-y-auto' : 'overflow-hidden'
      } ${displayShake ? 'animate-shake' : ''} ${
        displayOffset ? 'animate-offset' : ''
      } ${severeGlitchMode ? 'animate-distortion-wave' : ''} ${
        isTextGlitching ? 'animate-glitch' : ''
      }`}
    >
      <div
        className={`grid w-full gap-1.5 ${
          isHero ? 'h-full content-center' : 'content-center'
        }`}
        style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))` }}
      >
        {tokens.map(token => {
          const selectedItem = selectedItems.find(item => item.token.id === token.id)
          const minimumAmount = burnAmountByTokenId[token.id] ?? burnAmount ?? 1

          return (
            <BurnTokenCell
              key={token.id}
              token={token}
              selectedItem={selectedItem}
              minimumAmount={minimumAmount}
              isHero={isHero}
              severeGlitchMode={severeGlitchMode}
              onToggle={onToggle}
              onUpdateAmount={onUpdateAmount}
              touchFriendly={touchFriendly}
            />
          )
        })}
      </div>
    </div>
  )
}
