"use client"

import React, { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import { FACTORY_ADDRESS } from '@/lib/factory'
import type { DisplayLogItem } from '@/hooks/use-burn-redeem-state'
import type { BurnedDisplayPhase } from '@/hooks/use-burn-redeem-state'
import type { CampaignProps } from '@/lib/burn-redeem-types'

/** Multi-line help (split into lines by addToDisplay). Same label style as status. */
function buildTerminalHelpText(): string {
  const line = (cmd: string, desc: string) => `${cmd}: ${desc}`
  return [
    'HELP',
    line('CONNECT', 'Wallet pairing'),
    line('CREATE', 'Create a new campaign (Y/N)'),
    line('CAMPAIGNS', 'Your campaigns list (Y/N)'),
    line('BURN', 'Burn flow (Y/N)'),
    line('REDEEM', 'Redeem flow (Y/N)'),
    line('STATUS', 'Campaign snapshot'),
    line('BATCH', 'Set redeem batch size'),
    line('TUTORIAL', 'How it works'),
    line('EXIT', 'Power off (Y/N)'),
  ].join('\n')
}

function buildTerminalTutorialText(): string {
  const line = (step: string, desc: string) => `${step}: ${desc}`
  return [
    'TUTORIAL',
    line('1', 'Power on (switch below).'),
    line('2', 'CONNECT links your wallet.'),
    line('3', 'CREATE or CAMPAIGNS opens pages (Y/N).'),
    line('4', 'Burn: pick tokens, CONTINUE, sign in wallet.'),
    line('5', 'Credits show on redeem bar.'),
    line('6', 'Optional BATCH for batch redeem.'),
    line('7', 'Redeem: tap REDEEM, sign in wallet.'),
  ].join('\n')
}

function formatWalletRedeemsLeft(redeemsRemaining: number): string {
  return Number.isFinite(redeemsRemaining)
    ? `WALLET REDEEMS LEFT: ${redeemsRemaining}`
    : 'WALLET REDEEMS LEFT: NO CAP'
}

function displayInsufficientCreditsBatch(
  addToDisplay: (message: string) => void,
  redeemCredits: number,
  redeemsRemaining: number,
  maxRedeemable: number,
) {
  addToDisplay(
    [
      'ERROR: INSUFFICIENT CREDITS',
      'ACTION REQUIRED: BURN TOKENS TO EARN CREDITS',
      `YOUR CREDITS: ${redeemCredits}`,
      formatWalletRedeemsLeft(redeemsRemaining),
      `MAX REDEEMS NOW: ${maxRedeemable}`,
    ].join('\n'),
  )
}

function displayRedeemLimitExceeded(
  addToDisplay: (message: string) => void,
  requested: number,
  redeemCredits: number,
  redeemsRemaining: number,
  maxRedeemable: number,
) {
  addToDisplay(
    [
      'ERROR: REDEEM LIMIT EXCEEDED',
      `REQUESTED: ${requested}`,
      `YOUR CREDITS: ${redeemCredits}`,
      formatWalletRedeemsLeft(redeemsRemaining),
      `MAX REDEEMS NOW: ${maxRedeemable}`,
    ].join('\n'),
  )
}

interface ControlPanelProps {
  systemPowered: boolean
  isButtonPressed: boolean
  controlDisplayBooted: boolean
  displayLog: DisplayLogItem[]
  displayRef: React.RefObject<HTMLDivElement | null>
  displayGlitch: boolean
  severeGlitchMode: boolean
  displayFlicker: boolean
  displayShake: boolean
  displayOffset: boolean
  textGlitchEffect: boolean
  isConnected: boolean
  userAddress: string | null
  isCampaignMode: boolean
  campaign: CampaignProps | null
  redeemCredits?: number
  hasRewardAvailable?: boolean
  simulationScheme: { burnTokens?: unknown[] } | null
  applyTextGlitch: (text: string) => string
  toggleSystemPower: () => void
  clearSimulation: () => void
  startProcess: () => void
  doRedeem: () => void
  burnedDisplayPhase: BurnedDisplayPhase
  addToDisplay: (message: string) => void
  isCollapsed?: boolean
  setRedeemCount?: (n: number) => void
  maxRedeemable?: number
  redeemsRemaining?: number
  redeemStatus?: string
  creditsPerRedeem?: number
  effectiveRedeemTokensCount?: number
  connectWallet: () => Promise<unknown>
  isConnecting: boolean
  batchPromptSignal: number
}

export function ControlPanel({
  systemPowered,
  isButtonPressed,
  controlDisplayBooted,
  displayLog,
  displayRef,
  displayGlitch,
  severeGlitchMode,
  isCollapsed,
  displayFlicker,
  displayShake,
  displayOffset,
  textGlitchEffect,
  isConnected,
  userAddress,
  isCampaignMode,
  campaign,
  redeemCredits = 0,
  hasRewardAvailable = true,
  simulationScheme,
  applyTextGlitch,
  toggleSystemPower,
  clearSimulation,
  startProcess,
  doRedeem,
  burnedDisplayPhase,
  addToDisplay,
  setRedeemCount,
  maxRedeemable = 1,
  redeemsRemaining = Infinity,
  redeemStatus = '',
  creditsPerRedeem = 1,
  effectiveRedeemTokensCount = 0,
  connectWallet,
  isConnecting,
  batchPromptSignal,
}: ControlPanelProps) {
  const router = useRouter()
  const [terminalInput, setTerminalInput] = useState('')
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null)
  const [isAwaitingBatchValue, setIsAwaitingBatchValue] = useState(false)
  const terminalInputRef = useRef<HTMLInputElement | null>(null)

  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''

  /** After React commits `terminalInput`, move focus here (e.g. after BATCH button on redeem panel). */
  const scheduleFocusTerminalInput = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = terminalInputRef.current
        if (!el) return
        el.focus()
        const len = el.value.length
        try {
          el.setSelectionRange(len, len)
        } catch {
          /* selection unsupported on exotic inputs */
        }
      })
    })
  }, [])

  const openBatchPrompt = useCallback(() => {
    addToDisplay('Enter how many credits to use below.')
    setTerminalInput('batch ')
    setIsAwaitingBatchValue(true)
    scheduleFocusTerminalInput()
  }, [addToDisplay, scheduleFocusTerminalInput])

  useEffect(() => {
    if (batchPromptSignal < 1) return
    openBatchPrompt()
  }, [batchPromptSignal, openBatchPrompt])

  const executeCommand = useCallback(
    (cmd: string) => {
      if (cmd === 'create') {
        router.push('/create')
      } else if (cmd === 'campaigns') {
        router.push('/minhas-campanhas')
      } else if (cmd === 'burn') {
        startProcess()
      } else if (cmd === 'redeem') {
        doRedeem()
      } else if (cmd === 'exit') {
        toggleSystemPower()
      }
    },
    [router, startProcess, doRedeem, toggleSystemPower]
  )

  const handleTerminalSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      const raw = terminalInput.trim().toLowerCase()
      setTerminalInput('')

      if (pendingConfirm) {
        const isYes = raw === 'y' || raw === 'yes'
        const isNo = raw === 'n' || raw === 'no'
        if (isYes || isNo) {
          if (isYes) executeCommand(pendingConfirm)
          else addToDisplay('Cancelled')
          setPendingConfirm(null)
        }
        return
      }

      if (!raw) return

      addToDisplay(`> ${raw}`)

      if (isAwaitingBatchValue) {
        const batchMatch = /^batch\s+(\d+)$/.exec(raw)
        if (raw === 'batch') {
          addToDisplay(
            'Add a number of credits to use after batch. Example: batch 3.',
          )
          setTerminalInput('batch ')
          scheduleFocusTerminalInput()
          return
        }
        if (batchMatch) {
          const n = parseInt(batchMatch[1], 10)
          if (!isCampaignMode || !campaign) {
            addToDisplay('ERROR: BATCH only works on a campaign')
            return
          }
          if (effectiveRedeemTokensCount === 0) {
            addToDisplay('ERROR: NO REWARD TOKEN FOR THIS CAMPAIGN')
            return
          }
          if (!isConnected) {
            addToDisplay('ERROR: CONNECT WALLET FIRST')
            return
          }
          if (redeemStatus === 'redeeming') {
            addToDisplay('ERROR: REDEEM ALREADY IN PROGRESS')
            return
          }
          if (maxRedeemable < 1) {
            const hasInsufficientCredits = redeemCredits < creditsPerRedeem
            if (hasInsufficientCredits) {
              displayInsufficientCreditsBatch(
                addToDisplay,
                redeemCredits,
                redeemsRemaining,
                maxRedeemable,
              )
              return
            }
            addToDisplay('ERROR: NO REDEEMS AVAILABLE (LIMIT OR STOCK)')
            return
          }
          if (n > maxRedeemable) {
            displayRedeemLimitExceeded(
              addToDisplay,
              n,
              redeemCredits,
              redeemsRemaining,
              maxRedeemable,
            )
            return
          }
          setRedeemCount?.(n)
          setIsAwaitingBatchValue(false)
          addToDisplay(`OK · REDEEM BATCH = ${n} · CREDITS COST = ${n * creditsPerRedeem}`)
          return
        }
        setIsAwaitingBatchValue(false)
        addToDisplay('EXITING BATCH ENTRY MODE')
      }

      if (raw === 'connect') {
        if (isConnecting) {
          addToDisplay('CONNECT ALREADY IN PROGRESS')
          return
        }
        if (isConnected) {
          addToDisplay('WALLET ALREADY CONNECTED')
          return
        }
        addToDisplay('OPENING WALLET...')
        void connectWallet().catch(() => addToDisplay('WALLET CONNECTION FAILED'))
        return
      }

      if (raw === 'help') {
        addToDisplay(buildTerminalHelpText())
        return
      }

      if (raw === 'tutorial') {
        addToDisplay(buildTerminalTutorialText())
        return
      }

      if (raw === 'batch') {
        openBatchPrompt()
        return
      }

      if (raw.startsWith('batch')) {
        addToDisplay("Use 'batch' to open guided input.")
        return
      }

      if (raw === 'status') {
        if (!campaign?.campaignData) {
          addToDisplay('No campaign loaded')
          return
        }
        const d = campaign.campaignData
        const burnTokenNameById = new Map(
          (campaign.burnTokens ?? []).map(token => [String(token.id), (token.name || '').trim()]),
        )
        const getBurnTokenLabel = (tokenId: string) => {
          const tokenName = burnTokenNameById.get(String(tokenId))
          return tokenName || 'Unknown token'
        }
        addToDisplay(`CAMPAIGN #${campaign.campaignId}`)
        addToDisplay(`Status: ${hasRewardAvailable ? 'ACTIVE' : 'ENDED'}`)
        addToDisplay(`Factory contract: ${FACTORY_ADDRESS || 'not configured'}`)
        addToDisplay(`Campaign creator: ${d.creator}`)
        addToDisplay(
          `Burn tokens: ${d.burn_token_ids.length ? d.burn_token_ids.map(id => getBurnTokenLabel(String(id))).join(', ') : 'all'}`,
        )
        const burnMap = Object.entries(d.burn_amount_by_token_id ?? {})
        if (burnMap.length) {
          addToDisplay(`Burn amounts: ${burnMap.map(([k, v]) => `${getBurnTokenLabel(k)}: ${v}`).join(', ')}`)
        }
        addToDisplay(`Credits per redeem: ${d.credits_per_redeem}`)
        const rewardDisplayName =
          (campaign.rewardToken.name || '').trim() || `Token #${d.reward_token_id}`
        addToDisplay(`Reward: ${rewardDisplayName} x${d.reward_amount}`)
        addToDisplay(`Balance: ${d.reward_balance} | Redeems: ${d.total_redeems}/${d.total_max || '∞'}`)
        addToDisplay(`Per address max: ${d.per_address_max || '∞'}`)
        if (isCampaignMode) {
          addToDisplay(`Your credits: ${redeemCredits}`)
        }
        if (d.start_time) addToDisplay(`Start: ${d.start_time}`)
        if (d.end_time) addToDisplay(`End: ${d.end_time}`)
        if (d.ended_at) addToDisplay(`Closed: ${d.ended_at}`)
        return
      }

      if (['create', 'campaigns', 'burn', 'redeem', 'exit'].includes(raw)) {
        if (raw === 'redeem' && burnedDisplayPhase !== 'gone') {
          addToDisplay('ERROR: BURN MUST OCCUR FIRST')
          return
        }
        if (raw === 'burn' && !hasRewardAvailable) {
          addToDisplay('ERROR: NO REWARD AVAILABLE')
          return
        }
        const prompts: Record<string, string> = {
          create: 'Navigate to /create? (Y/N)',
          campaigns: 'Navigate to /minhas-campanhas? (Y/N)',
          burn: 'Execute burn? (Y/N)',
          redeem: 'Execute redeem? (Y/N)',
          exit: 'Shutdown system? (Y/N)',
        }
        addToDisplay(prompts[raw])
        setPendingConfirm(raw)
      } else {
        addToDisplay(`Unknown command: ${raw}. Type 'help' for commands.`)
      }
    },
    [
      terminalInput,
      pendingConfirm,
      addToDisplay,
      executeCommand,
      burnedDisplayPhase,
      hasRewardAvailable,
      campaign,
      redeemCredits,
      isCampaignMode,
      effectiveRedeemTokensCount,
      maxRedeemable,
      redeemsRemaining,
      creditsPerRedeem,
      redeemStatus,
      setRedeemCount,
      connectWallet,
      isConnecting,
      openBatchPrompt,
      isAwaitingBatchValue,
      scheduleFocusTerminalInput,
    ]
  )
  const hasPlatformWallet =
    typeof process.env.NEXT_PUBLIC_PLATFORM_WALLET === 'string' &&
    process.env.NEXT_PUBLIC_PLATFORM_WALLET.length > 0
  const isAdmin = hasPlatformWallet && isConnected && userAddress === process.env.NEXT_PUBLIC_PLATFORM_WALLET

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center gap-2">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered ? (
          <TypewriterText text="LCD_TERMINAL" severeGlitch={severeGlitchMode} speed="fast" />
        ) : null}
      </span>
      <div className="flex items-center gap-2 ml-auto shrink-0">
        {systemPowered && controlDisplayBooted && campaign && (
          <span
            className={`flex items-center gap-1.5 text-xs font-mono leading-tight uppercase border border-amber-700 px-1.5 py-0.5 ${
              hasRewardAvailable ? 'text-amber-400' : 'text-amber-500/90'
            }`}
          >
            <span>CAMPAIGN #{campaign.campaignId}</span>
            <span>{hasRewardAvailable ? 'ACTIVE' : 'ENDED'}</span>
          </span>
        )}
        <span
          className={`h-2 w-2 rounded-full flex-shrink-0 ${
            systemPowered
              ? 'bg-[#39ff14] shadow-[0_0_6px_rgba(57,255,20,0.9)]'
              : 'bg-red-500'
          }`}
        />
      </div>
    </div>
  )

  return (
    <motion.div
      animate={{
        rotate: 0,
      }}
      className="h-[75vh] w-[52vh] flex-shrink-0 relative z-10"
    >
      <div className={`absolute inset-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 shadow-xl flex flex-col ${severeGlitchMode ? 'animate-intense-shake' : ''}`}>
        <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />

        <LcdDisplayPanel
          title={title}
          booted={controlDisplayBooted}
          systemPowered={systemPowered}
          severeGlitchMode={severeGlitchMode}
          displayFlicker={displayFlicker}
          displayShake={displayShake}
          displayOffset={displayOffset}
          className="mb-2 sm:mb-4 flex-shrink-0"
        >
          {systemPowered && controlDisplayBooted && (
            <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/create"
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  CREATE
                </Link>
                <Link
                  href="/minhas-campanhas"
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  CAMPAIGNS
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                  >
                    ADMIN
                  </Link>
                )}
                {!isCampaignMode && simulationScheme && (
                  <Link
                    href="/create"
                    onClick={clearSimulation}
                    className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                  >
                    EXIT
                  </Link>
                )}
              </div>
            </div>
          )}
          <div
            className={`flex-1 min-h-0 p-2 px-3 text-[10px] sm:text-xs overflow-y-auto scrollbar-hidden relative z-10 ${systemPowered && controlDisplayBooted ? 'text-[#65ff63] bg-[#126d12]' : 'text-[#0a290a] bg-[#0a290a]'
              } ${displayGlitch ? 'animate-textDistortion' : ''} ${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}
            style={{
              textShadow: systemPowered && controlDisplayBooted ? '0 0 6px rgba(101, 255, 99, 0.8)' : 'none',
              fontFamily: 'monospace',
              letterSpacing: '0.06em',
              lineHeight: '1.2',
              fontWeight: '500',
              maxHeight: '100%',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {displayGlitch && (
              <>
                <div className="absolute inset-0 bg-[#65ff63] bg-opacity-5 z-20" />
                <div className="absolute left-0 top-[33%] h-[2px] w-full bg-[#65ff63] bg-opacity-10 z-20 animate-glitchLine" />
                <div className="absolute left-[25%] top-0 h-full w-[2px] bg-[#65ff63] bg-opacity-10 z-20 animate-glitchVertical" />
              </>
            )}
            <div
              ref={displayRef}
              className={`w-full flex-1 min-h-0 overflow-y-auto scrollbar-hidden select-text ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
            >
              {displayLog.map((logItem, index) => (
                <div key={`line-${index}-${logItem.text}`} className="mb-0.5 flex items-start leading-[1.2]">
                  <span className={`text-[#8eff8c] mr-2 inline-block animate-pulse ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>
                    {'>'}
                  </span>
                  <div
                    className={`relative inline-block select-text ${textGlitchEffect || severeGlitchMode ? 'animate-glitch' : ''} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
                  >
                    {logItem.isTyping ? (
                      <TypewriterText
                        text={logItem.text}
                        severeGlitch={severeGlitchMode}
                        speed="normal"
                      />
                    ) : (
                      <span>{applyTextGlitch(logItem.text)}</span>
                    )}
                    {logItem.isTyping && (
                      <span
                        className={`inline-block h-[10px] w-[6px] bg-[#65ff63] ml-1 animate-pulse opacity-80 ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}
                      />
                    )}
                  </div>
                </div>
              ))}
              {systemPowered && controlDisplayBooted && (isCampaignMode || !!simulationScheme || isConnected) && (
                <form onSubmit={handleTerminalSubmit} className="mb-0.5 mt-0.5 flex items-center flex-shrink-0">
                  <span className={`text-[#8eff8c] mr-2 inline-block flex-shrink-0 ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>
                    {'>'}
                  </span>
                  <div className="flex-1 min-w-0 flex items-center relative">
                    <span
                      className="font-mono text-[10px] sm:text-xs text-[#65ff63] whitespace-pre"
                      style={{ fontFamily: 'monospace', letterSpacing: '0.06em', fontWeight: '500' }}
                    >
                      {terminalInput}
                    </span>
                    <span className="terminal-input-cursor ml-0.5 flex-shrink-0" aria-hidden />
                    <input
                      ref={terminalInputRef}
                      type="text"
                      value={terminalInput}
                      onChange={e => setTerminalInput(e.target.value)}
                      className="absolute inset-0 w-full bg-transparent border-none outline-none text-transparent caret-transparent font-mono text-[10px] sm:text-xs cursor-text"
                      style={{
                        fontFamily: 'monospace',
                        letterSpacing: '0.06em',
                        fontWeight: '500',
                      }}
                      placeholder=""
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="Terminal command"
                    />
                  </div>
                </form>
              )}
            </div>
          </div>
        </LcdDisplayPanel>

        <div className="flex justify-center w-full mt-auto">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center flex-shrink-0">
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10" />
            <motion.button
              className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
              ${systemPowered ? 'bg-green-500' : 'bg-green-800'} 
              ${isButtonPressed ? 'scale-95' : 'scale-100'}`}
              onClick={toggleSystemPower}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 500, damping: 15 }}
              animate={{
                boxShadow: systemPowered
                  ? ['0 0 15px 5px rgba(0,255,0,0.7)', '0 0 20px 10px rgba(0,255,0,0.5)', '0 0 15px 5px rgba(0,255,0,0.7)']
                  : '0 0 5px 2px rgba(0,255,0,0.3)',
                transition: { duration: 2, repeat: systemPowered ? Infinity : 0, repeatType: 'reverse' },
              }}
            >
              <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full" />
              <svg
                className={`w-8 h-8 ${systemPowered ? 'text-white' : 'text-zinc-300'} opacity-70`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v10M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
              </svg>
              <div
                className={`absolute inset-[-5px] rounded-full ${systemPowered ? 'bg-green-500 opacity-30 animate-pulse' : 'bg-transparent'}`}
              />
            </motion.button>
          </div>
        </div>
        <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
          <div className="flex flex-col items-center w-20">
            <span className="mt-1">ON/OFF</span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
