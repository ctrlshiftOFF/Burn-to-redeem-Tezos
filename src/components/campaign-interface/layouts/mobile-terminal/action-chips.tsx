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
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import type { GuidedStep } from './guided-step-header'
import { MobileConfirmDialog } from './mobile-confirm-dialog'

const NAV_CONFIRM: Record<
  'deploy' | 'index',
  { title: string; message: string }
> = {
  deploy: {
    title: 'Confirm campaign creation',
    message: 'Open the create wizard to deploy a new burn-to-redeem campaign?',
  },
  index: {
    title: 'Browse campaigns',
    message: 'Leave this terminal and open your campaigns index?',
  },
}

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
 * Pill action chips. HUD bezel (menu / ON-OFF) stays rectangular.
 * Equal mt/mb vs displays. No CONNECT — primary CTA + panel.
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
    const skip = /^(Factory contract:|Campaign creator:|Network:|Start:|End:|Closed:)/i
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
        className="-mx-1 mt-2 mb-2 overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:thin] [scrollbar-color:rgba(101,255,99,0.35)_transparent]"
        aria-hidden={!lit}
      >
        <div className="mx-auto flex w-max min-w-full flex-nowrap justify-center gap-2.5">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                // #region agent log
                fetch('http://127.0.0.1:7477/ingest/de49f23b-592b-4b96-b520-f80f087f445a',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'236fe6'},body:JSON.stringify({sessionId:'236fe6',runId:'post-fix',hypothesisId:'P2',location:'action-chips.tsx:click',message:'action chip tap',data:{label:chip.label,h:undefined},timestamp:Date.now()})}).catch(()=>{});
                // #endregion
                chip.onClick()
              }}
              disabled={!lit || chip.disabled}
              tabIndex={lit ? undefined : -1}
              ref={(el) => {
                // #region agent log
                if (el && chip.label === 'DEPLOY') {
                  const r = el.getBoundingClientRect()
                  fetch('http://127.0.0.1:7477/ingest/de49f23b-592b-4b96-b520-f80f087f445a',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'236fe6'},body:JSON.stringify({sessionId:'236fe6',runId:'post-fix',hypothesisId:'P2',location:'action-chips.tsx:mount',message:'chip size',data:{label:chip.label,w:Math.round(r.width),h:Math.round(r.height)},timestamp:Date.now()})}).catch(()=>{})
                }
                // #endregion
              }}
              className={`min-h-11 shrink-0 rounded-full border px-3.5 font-mono text-[11px] uppercase tracking-wider transition-colors disabled:cursor-not-allowed ${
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

      <MobileConfirmDialog
        open={navConfirm != null}
        title={navConfirm ? NAV_CONFIRM[navConfirm].title : ''}
        message={navConfirm ? NAV_CONFIRM[navConfirm].message : ''}
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={() => navConfirm && confirmNav(navConfirm)}
        onCancel={() => setNavConfirm(null)}
      />
    </>
  )
}
