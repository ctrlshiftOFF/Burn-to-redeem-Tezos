"use client"

import React from 'react'
import { useRouter } from 'next/navigation'
import { getNextStepHint } from '../lcd-terminal/terminal-guide'
import { buildStatusLines } from '../lcd-terminal/terminal-status'
import {
  batchUnavailableLines,
  canUseBatch,
  type TerminalSession,
} from '../lcd-terminal/terminal-commands'
import { PROMPT_CONFIRM } from '../lcd-terminal/terminal-messages'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import type { GuidedStep } from './guided-step-header'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface ActionChipsProps {
  state: BurnRedeemState
  campaign: CampaignProps | null
  guidedStep: GuidedStep
  onOpenBatch: () => void
  onGoToRedeem: () => void
}

type NavConfirm = 'deploy' | 'index' | null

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

/**
 * Mobile action chips — tap surface only.
 * Order: DEPLOY · INDEX · BATCH · STATUS · GUIDE (horizontal scroll).
 * No CONNECT — wallet uses the primary CTA + panel status.
 * Powered off: faint ghost pills (same footprint, inert).
 */
export function ActionChips({
  state,
  campaign,
  guidedStep,
  onOpenBatch,
  onGoToRedeem,
}: ActionChipsProps) {
  const router = useRouter()
  const lit = state.systemPowered
  const print = state.addToDisplay
  const [navConfirm, setNavConfirm] = React.useState<NavConfirm>(null)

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
    const skip = /^(Factory contract:|Campaign creator:|Network:|Start:|End:|Closed:)/
    const compact = lines.filter((line) => !skip.test(line))
    print(compact.join('\n'))
  }

  function runBatch() {
    const session = buildSession(state, campaign)
    if (!canUseBatch(session)) {
      batchUnavailableLines(session).forEach((line) => print(line))
      return
    }
    if (guidedStep !== 'redeem') onGoToRedeem()
    onOpenBatch()
  }

  function confirmNav(cmd: 'deploy' | 'index') {
    setNavConfirm(null)
    print(cmd === 'deploy' ? 'Opening create…' : 'Opening campaigns…')
    router.push(cmd === 'deploy' ? '/create' : '/campaigns')
  }

  const session = buildSession(state, campaign)
  const batchReady = canUseBatch(session)

  const chips: { label: string; onClick: () => void; disabled?: boolean }[] = [
    { label: 'DEPLOY', onClick: () => setNavConfirm('deploy') },
    { label: 'INDEX', onClick: () => setNavConfirm('index') },
    {
      label: 'BATCH',
      onClick: runBatch,
      disabled: !batchReady,
    },
    { label: 'STATUS', onClick: runStatus },
    { label: 'GUIDE', onClick: runGuide },
  ]

  return (
    <>
      <div
        className="-mx-1 overflow-x-auto overscroll-x-contain px-1 py-2 [scrollbar-width:thin] [scrollbar-color:rgba(101,255,99,0.35)_transparent]"
        aria-hidden={!lit}
      >
        <div className="mx-auto flex w-max min-w-full flex-nowrap justify-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onClick}
              disabled={!lit || chip.disabled}
              tabIndex={lit ? undefined : -1}
              className={`min-h-9 shrink-0 rounded-full border px-3 font-mono text-[10px] uppercase tracking-wider transition-colors disabled:cursor-not-allowed ${
                lit
                  ? 'border-[#65ff63]/50 text-[#65ff63] enabled:hover:bg-[#1a5f1a]/60 disabled:opacity-40'
                  : 'border-[#65ff63]/15 text-[#65ff63]/20'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {navConfirm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="w-full max-w-sm rounded-xl border border-zinc-600 bg-zinc-900 p-4"
            role="dialog"
            aria-labelledby="nav-confirm-title"
          >
            <p
              id="nav-confirm-title"
              className="font-mono text-xs leading-relaxed text-[#65ff63]"
            >
              {PROMPT_CONFIRM[navConfirm]}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setNavConfirm(null)}
                className="min-h-10 flex-1 rounded border border-zinc-600 font-mono text-xs uppercase text-zinc-300"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => confirmNav(navConfirm)}
                className="min-h-10 flex-1 rounded bg-[#1a5f1a] font-mono text-xs uppercase text-[#65ff63]"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
