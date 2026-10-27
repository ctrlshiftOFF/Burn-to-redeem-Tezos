"use client"

import React, { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { TerminalAudioMute } from '@/components/campaign-interface/terminal-audio-mute'
import { playPowerClick, unlockTerminalAudio } from '@/lib/terminal-audio/engine'
import { LcdDisplayPanel } from './lcd-display-panel'
import {
  runTerminalCommand,
  tryOpenBatchPrompt,
  requestActionConfirm,
  type TerminalSession,
  type TerminalActions,
} from './terminal-commands'
import type {
  AddToDisplay,
  DisplayLogItem,
  BurnedDisplayPhase,
  BurnSelectionPhase,
} from '@/hooks/use-burn-redeem-state'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import {
  campaignLifecycleLabel,
  getCampaignLifecycleStatus,
} from '@/lib/campaign-lifecycle'
import { getExplorerBaseUrl } from '@/lib/explorer-url'
import { PANEL_TITLE_OPERATOR } from './terminal-messages'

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
  isAdmin: boolean
  isPendingAdmin: boolean
  applyTextGlitch: (text: string) => string
  toggleSystemPower: () => void
  startProcess: () => void
  doRedeem: () => void
  burnedDisplayPhase: BurnedDisplayPhase
  burnSelectionPhase: BurnSelectionPhase
  selectedBurnCount: number
  effectiveBurnTokensCount: number
  canRedeem: boolean
  addToDisplay: AddToDisplay
  clearDisplay: () => void
  isCollapsed?: boolean
  setRedeemCount?: (n: number) => void
  redeemCount?: number
  maxRedeemable?: number
  redeemsRemaining?: number
  redeemStatus?: string
  creditsPerRedeem?: number
  effectiveRedeemTokensCount?: number
  connectWallet: () => Promise<unknown>
  isConnecting: boolean
  batchPromptSignal: number
}

const TEZOS_ADDRESS_RE = /^(tz1|tz2|tz3|tz4|KT1)[A-Za-z0-9]{33}$/
const EXPLORER_LINKABLE_PREFIX_RE = /^(Factory contract|Campaign creator|Wallet):\s+(.+)$/i
const EXPLORER_BASE_URL = getExplorerBaseUrl()

function parseExplorerAddressLine(line: string): { label: string; address: string } | null {
  const match = EXPLORER_LINKABLE_PREFIX_RE.exec(line)
  if (!match) return null
  const [, label, rawAddress] = match
  const address = rawAddress.trim()
  if (!TEZOS_ADDRESS_RE.test(address)) return null
  return { label: `${label}:`, address }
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
  isAdmin,
  isPendingAdmin,
  applyTextGlitch,
  toggleSystemPower,
  startProcess,
  doRedeem,
  burnedDisplayPhase,
  burnSelectionPhase,
  selectedBurnCount,
  effectiveBurnTokensCount = 0,
  canRedeem,
  addToDisplay,
  clearDisplay,
  setRedeemCount,
  redeemCount = 1,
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
  const terminalInputValueRef = useRef('')

  const terminalReady =
    systemPowered &&
    controlDisplayBooted &&
    (isCampaignMode || isConnected)

  useEffect(() => {
    terminalInputValueRef.current = terminalInput
  }, [terminalInput])

  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''

  /** True when focus should stay on a field other than the terminal prompt. */
  function isExternalTextInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false
    if (target.closest('[role="dialog"]')) return true
    if (target === terminalInputRef.current) return false
    const tag = target.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (target.isContentEditable) return true
    return false
  }

  function isModalOpen(): boolean {
    return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))
  }

  /** After React commits `terminalInput`, move focus here (e.g. after BATCH button on redeem panel). */
  const scheduleFocusTerminalInput = useCallback(() => {
    if (!terminalReady) return
    if (isModalOpen()) return
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = terminalInputRef.current
        if (!el) return
        if (isExternalTextInput(document.activeElement)) return
        el.focus({ preventScroll: true })
        const len = el.value.length
        try {
          el.setSelectionRange(len, len)
        } catch {
          /* selection unsupported on exotic inputs */
        }
      })
    })
  }, [terminalReady])

  /**
   * Effects bridge React state/props to the dependency-free command interpreter.
   * The shell owns only transient UI state (input string, pending confirm,
   * batch mode); all command logic lives in `terminal-commands.ts`.
   */
  const buildActions = useCallback(
    (): TerminalActions => ({
      print: addToDisplay,
      clearDisplay,
      setPendingConfirm,
      setAwaitingBatch: setIsAwaitingBatchValue,
      setTerminalInput,
      focusInput: scheduleFocusTerminalInput,
      setRedeemCount: n => setRedeemCount?.(n),
      navigate: path => router.push(path),
      startProcess,
      doRedeem,
      toggleSystemPower,
      connectWallet,
      refreshOnChain: campaign?.onRefresh,
    }),
    [
      addToDisplay,
      clearDisplay,
      scheduleFocusTerminalInput,
      setRedeemCount,
      router,
      startProcess,
      doRedeem,
      toggleSystemPower,
      connectWallet,
      campaign,
    ],
  )

  // Plain builder (not memoized): captures fresh props/state on every call, so
  // the interpreter never sees stale values from a captured closure.
  const buildSession = (): TerminalSession => ({
    isCampaignMode,
    campaign,
    isConnected,
    isConnecting,
    userAddress,
    redeemCredits,
    creditsPerRedeem,
    maxRedeemable,
    redeemsRemaining,
    redeemStatus,
    redeemCount,
    effectiveRedeemTokensCount,
    effectiveBurnTokensCount,
    hasRewardAvailable,
    canRedeem,
    burnedDisplayPhase,
    selectedBurnCount,
    burnSelectionPhase,
  })

  // The BATCH button (redeem panel) increments `batchPromptSignal`. React only
  // to a genuine increment — depending on `buildActions`/`buildSession` would
  // re-fire on unrelated re-renders and loop the "Enter how many credits" line.
  const lastBatchSignalRef = useRef(0)
  useEffect(() => {
    if (batchPromptSignal <= lastBatchSignalRef.current) return
    lastBatchSignalRef.current = batchPromptSignal
    tryOpenBatchPrompt(buildSession(), buildActions())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchPromptSignal])

  // Plain function (not memoized): reads fresh props/state on every submit, so
  // there are no stale-closure or dependency-array hazards in the interpreter.
  const submitTerminalInput = (raw: string) => {
    runTerminalCommand(
      raw,
      buildSession(),
      { pendingConfirm, isAwaitingBatchValue },
      buildActions(),
    )
  }

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = terminalInput
    setTerminalInput('')
    submitTerminalInput(raw)
    scheduleFocusTerminalInput()
  }

  // Keep the command prompt focused so typing works without clicking the LCD first.
  useEffect(() => {
    if (!terminalReady) return
    scheduleFocusTerminalInput()
  }, [terminalReady, controlDisplayBooted, scheduleFocusTerminalInput])

  useEffect(() => {
    if (!terminalReady) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (isModalOpen()) return

      const active = document.activeElement
      if (active === terminalInputRef.current) return
      if (isExternalTextInput(active)) return

      const isEnter = e.key === 'Enter'
      const isBackspace = e.key === 'Backspace'
      const isPrintable = e.key.length === 1

      if (!isEnter && !isBackspace && !isPrintable) return

      e.preventDefault()
      e.stopPropagation()
      terminalInputRef.current?.focus({ preventScroll: true })

      if (isEnter) {
        const raw = terminalInputValueRef.current
        setTerminalInput('')
        submitTerminalInput(raw)
        scheduleFocusTerminalInput()
        return
      }

      if (isBackspace) {
        setTerminalInput(prev => prev.slice(0, -1))
        return
      }

      setTerminalInput(prev => prev + e.key)
    }

    // Capture phase so keys reach the terminal before focused buttons handle them.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
    // buildSession / buildActions / submitTerminalInput intentionally omitted — read fresh each keypress
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminalReady, scheduleFocusTerminalInput])

  // Return focus to the prompt after panel clicks (burn/redeem buttons, etc.).
  useEffect(() => {
    if (!terminalReady) return

    const onPointerUp = (event: PointerEvent) => {
      const selected = window.getSelection()?.toString().trim()
      if (selected) return

      const target = event.target
      if (target instanceof HTMLElement && target.closest('a')) return

      scheduleFocusTerminalInput()
    }

    window.addEventListener('pointerup', onPointerUp)
    return () => window.removeEventListener('pointerup', onPointerUp)
  }, [terminalReady, scheduleFocusTerminalInput])

  const handleTerminalBlur = () => {
    setTimeout(() => {
      if (!terminalReady) return
      if (isModalOpen()) return
      if (isExternalTextInput(document.activeElement)) return
      terminalInputRef.current?.focus({ preventScroll: true })
    }, 0)
  }

  const campaignStatusLabel =
    campaign?.campaignData != null
      ? campaignLifecycleLabel(getCampaignLifecycleStatus(campaign.campaignData))
      : null

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center gap-2">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered ? PANEL_TITLE_OPERATOR : null}
      </span>
      <div className="flex items-center gap-2 ml-auto shrink-0">
        {systemPowered && controlDisplayBooted && campaign && (
          <span
            className={`flex items-center gap-1.5 text-xs font-mono leading-tight uppercase border border-amber-700 px-1.5 py-0.5 ${
              hasRewardAvailable ? 'text-amber-400' : 'text-amber-500/90'
            }`}
          >
            <span>CAMPAIGN #{campaign.campaignId}</span>
            <span>{campaignStatusLabel ?? (hasRewardAvailable ? 'ACTIVE' : 'ENDED')}</span>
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
                <button
                  type="button"
                  onClick={() => requestActionConfirm('deploy', buildActions())}
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  DEPLOY
                </button>
                <button
                  type="button"
                  onClick={() => requestActionConfirm('index', buildActions())}
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  INDEX
                </button>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                  >
                    ADMIN
                  </Link>
                )}
                {isPendingAdmin && !isAdmin && (
                  <Link
                    href="/admin"
                    className="font-mono text-xs uppercase border border-amber-400 text-amber-300 px-2 py-1 hover:bg-amber-900/40 transition-colors shadow-[0_0_8px_rgba(251,191,36,0.25)]"
                  >
                    ACCEPT ADMIN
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
              {displayLog.map((logItem) => {
                if (logItem.kind === 'section') {
                  return (
                    <div key={logItem.id} className="mt-2.5 mb-1 flex items-start first:mt-1">
                      <span className="inline-block border border-[#65ff63] px-2 py-0.5 font-bold tracking-widest uppercase text-[#65ff63]">
                        {logItem.text}
                      </span>
                    </div>
                  )
                }

                const explorerAddressLine = parseExplorerAddressLine(logItem.text)
                const isCopySafeAddressLine = Boolean(explorerAddressLine)
                const renderedText = isCopySafeAddressLine ? logItem.text : applyTextGlitch(logItem.text)

                return (
                  <div key={logItem.id} className="mb-0.5 flex items-start leading-[1.2]">
                    <span className={`text-[#8eff8c] mr-2 inline-block animate-pulse ${severeGlitchMode ? 'animate-glitch-severe' : ''}`}>
                      {'>'}
                    </span>
                    <div
                      className={`relative inline-block select-text ${
                        !isCopySafeAddressLine && (textGlitchEffect || severeGlitchMode) ? 'animate-glitch' : ''
                      } ${!isCopySafeAddressLine && severeGlitchMode ? 'animate-rgb-split' : ''}`}
                    >
                      <span className={`whitespace-pre-line ${isCopySafeAddressLine ? 'select-all' : ''}`}>
                        {explorerAddressLine ? (
                          <>
                            {explorerAddressLine.label}{' '}
                            <a
                              href={`${EXPLORER_BASE_URL}/${explorerAddressLine.address}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline decoration-[#65ff63]/70 underline-offset-2 hover:text-[#a4ffa2]"
                            >
                              {explorerAddressLine.address}
                            </a>
                          </>
                        ) : (
                          renderedText
                        )}
                      </span>
                    </div>
                  </div>
                )
              })}
              {systemPowered && controlDisplayBooted && (isCampaignMode || isConnected) && (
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
                      onBlur={handleTerminalBlur}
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
              onClick={() => {
                unlockTerminalAudio()
                playPowerClick()
                toggleSystemPower()
              }}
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
          <div className="flex items-center gap-3">
            <span className="mt-1">ON/OFF</span>
            <TerminalAudioMute className="mt-1 border border-[#65ff63]/30 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/80 hover:bg-[#1a5f1a]/40" />
          </div>
        </div>
      </div>
    </motion.div>
  )
}
