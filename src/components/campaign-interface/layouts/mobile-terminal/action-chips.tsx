"use client"

import { useRouter } from 'next/navigation'
import {
  runTerminalCommand,
  type TerminalSession,
  type TerminalActions,
} from '../lcd-terminal/terminal-commands'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface ActionChipsProps {
  state: BurnRedeemState
  campaign: CampaignProps | null
  onOpenBatch: () => void
}

function buildSession(state: BurnRedeemState, campaign: CampaignProps | null): TerminalSession {
  return {
    isCampaignMode: state.isCampaignMode,
    campaign,
    isConnected: state.isConnected,
    isConnecting: state.isConnecting,
    userAddress: state.userAddress,
    redeemCredits: campaign?.redeemCredits ?? 0,
    creditsPerRedeem: state.creditsPerRedeem,
    maxRedeemable: state.maxRedeemable,
    redeemsRemaining: state.redeemsRemaining,
    redeemStatus: state.redeemStatus,
    redeemCount: state.redeemCount,
    effectiveRedeemTokensCount: state.effectiveRedeemTokens.length,
    effectiveBurnTokensCount: state.effectiveBurnTokens.length,
    hasRewardAvailable: state.hasRewardAvailable,
    canRedeem: state.canRedeem,
    burnedDisplayPhase: state.burnedDisplayPhase,
    selectedBurnCount: state.selectedBurnTokens.length,
    burnSelectionPhase: state.burnSelectionPhase,
  }
}

export function ActionChips({ state, campaign, onOpenBatch }: ActionChipsProps) {
  const router = useRouter()

  if (!state.systemPowered) return null

  const session = buildSession(state, campaign)

  const actions: TerminalActions = {
    print: state.addToDisplay,
    setPendingConfirm: () => {},
    setAwaitingBatch: () => {},
    setTerminalInput: () => {},
    focusInput: () => {},
    setRedeemCount: state.setRedeemCount,
    navigate: (path) => router.push(path),
    startProcess: state.startProcess,
    doRedeem: state.doRedeem,
    toggleSystemPower: state.toggleSystemPower,
    connectWallet: state.connectWallet,
  }

  function run(command: string) {
    runTerminalCommand(command, session, { pendingConfirm: null, isAwaitingBatchValue: false }, actions)
  }

  const chips: { label: string; onClick: () => void; disabled?: boolean }[] = [
    { label: 'STATUS', onClick: () => run('status') },
    { label: 'GUIDE', onClick: () => run('guide') },
    {
      label: 'BATCH',
      onClick: onOpenBatch,
      disabled: state.maxRedeemable < 2,
    },
  ]

  if (!state.isConnected) {
    chips.unshift({
      label: state.isConnecting ? 'CONNECTING…' : 'CONNECT',
      onClick: () => run('connect'),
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
