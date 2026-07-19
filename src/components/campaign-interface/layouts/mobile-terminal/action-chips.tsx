"use client"

import { getNextStepHint } from '../lcd-terminal/terminal-guide'
import { buildStatusLines } from '../lcd-terminal/terminal-status'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface ActionChipsProps {
  state: BurnRedeemState
  campaign: CampaignProps | null
  onOpenBatch: () => void
}

/**
 * Mobile action chips — tap surface only.
 * Does NOT go through `runTerminalCommand` (no `> cmd` echo, no typed HELP).
 */
export function ActionChips({ state, campaign, onOpenBatch }: ActionChipsProps) {
  if (!state.systemPowered) return null

  const print = state.addToDisplay

  function runGuide() {
    const hint = getNextStepHint(
      {
        systemPowered: state.systemPowered,
        isConnected: state.isConnected,
        isConnecting: state.isConnecting,
        isCampaignMode: state.isCampaignMode,
        selectedBurnCount: state.selectedBurnTokens.length,
        burnSelectionPhase: state.burnSelectionPhase,
        burnedDisplayPhase: state.burnedDisplayPhase,
        redeemCount: state.redeemCount,
        maxRedeemable: state.maxRedeemable,
        effectiveBurnTokensCount: state.effectiveBurnTokens.length,
        hasRewardAvailable: state.hasRewardAvailable,
      },
      'tap',
    )
    print(hint)
  }

  function runStatus() {
    if (!campaign?.campaignData) {
      print('No campaign loaded')
      return
    }
    const lines = buildStatusLines({
      campaign,
      isCampaignMode: state.isCampaignMode,
      userAddress: state.userAddress,
      isConnected: state.isConnected,
      redeemCredits: campaign.redeemCredits ?? 0,
      maxRedeemable: state.maxRedeemable,
      redeemCount: state.redeemCount,
      redeemsRemaining: state.redeemsRemaining,
      effectiveBurnTokensCount: state.effectiveBurnTokens.length,
      hasRewardAvailable: state.hasRewardAvailable,
    })
    // Compact mobile dump — skip factory/creator noise; keep session facts.
    const skip = /^(Factory contract:|Campaign creator:|Network:|Start:|End:|Closed:)/
    const compact = lines.filter((line) => !skip.test(line))
    print(compact.join('\n'))
  }

  async function runConnect() {
    if (state.isConnecting) {
      print('Connection already in progress — check your wallet.')
      return
    }
    if (state.isConnected) {
      print('Wallet already connected.')
      return
    }
    print('Opening wallet…')
    try {
      await state.connectWallet()
    } catch {
      // Wallet errors map through the shared error effect.
    }
  }

  const chips: { label: string; onClick: () => void; disabled?: boolean }[] = [
    { label: 'STATUS', onClick: runStatus },
    { label: 'GUIDE', onClick: runGuide },
    {
      label: 'BATCH',
      onClick: onOpenBatch,
      disabled: state.maxRedeemable < 2,
    },
  ]

  if (!state.isConnected) {
    chips.unshift({
      label: state.isConnecting ? 'CONNECTING…' : 'CONNECT',
      onClick: () => void runConnect(),
      disabled: state.isConnecting,
    })
  }

  return (
    <div className="flex flex-wrap gap-2 py-2">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={chip.onClick}
          disabled={chip.disabled}
          className="min-h-9 rounded-full border border-[#65ff63]/50 px-3 font-mono text-[10px] uppercase tracking-wider text-[#65ff63] transition-colors enabled:hover:bg-[#1a5f1a]/60 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {chip.label}
        </button>
      ))}
    </div>
  )
}
