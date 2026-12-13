"use client"

import { useState, useEffect, useRef, useCallback } from 'react'
import { useTezos, type NFTToken } from '@/context/tezos-context'
import { applyTextGlitch as applyTextGlitchUtil } from '@/lib/glitch-utils'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import {
  computeMaxRedeemable,
  computePerAddressRemaining,
  computeGlobalRemaining,
  computeRewardsRemaining,
} from '@/lib/redeem-math'
import {
  burnClosedMessage,
  canBurnInCampaign,
  canRedeemInCampaign,
  GRACE_PERIOD_SECONDS,
} from '@/lib/campaign-lifecycle'
import {
  DEFAULT_MAX_BURN_BATCH_ITEMS,
  DEFAULT_MAX_REDEEM_QUANTITY,
  getGracePeriod,
  getMaxBurnBatchItems,
  getMaxRedeemQuantity,
} from '@/lib/factory'
import { mapTxError } from '@/components/campaign-interface/layouts/lcd-terminal/terminal-errors'
import {
  BURN_BLOCKED_BY_REDEEM_LIMIT_LINES,
  WELCOME_COMMAND_HINT,
} from '@/components/campaign-interface/layouts/lcd-terminal/terminal-messages'
import { usePlatformAdmin } from '@/hooks/use-platform-admin'

/** `section` is a command-session header (boxed on desktop, divider on mobile). */
export type DisplayLogKind = 'line' | 'section'

/** A single terminal line. `id` is monotonic so typing completion never matches the wrong line. */
export type DisplayLogItem = { id: number; text: string; kind?: DisplayLogKind }

export type AddToDisplay = (message: string, kind?: DisplayLogKind) => void
export type BurnedDisplayPhase = 'idle' | 'fragmenting' | 'gone'
export type BurnSelectionPhase = 'select' | 'confirm'

export interface SelectedBurnItem {
  token: NFTToken
  amount: number
}

/** One step of a scripted sequence: wait `delay` ms, then `run`. */
type TimelineStep = { delay: number; run: () => void }

/**
 * Run timeline steps sequentially, each after its own delay. Every scheduled
 * timeout is registered for cancellation and re-checked against `shouldContinue`
 * so a power-off aborts the whole sequence. Replaces deep setTimeout pyramids
 * while preserving the exact cumulative delays.
 */
function runTimeline(
  steps: TimelineStep[],
  opts: {
    register: (id: ReturnType<typeof setTimeout>) => void
    shouldContinue: () => boolean
  },
): void {
  let index = 0
  const next = () => {
    if (index >= steps.length) return
    const step = steps[index]
    index += 1
    const id = setTimeout(() => {
      if (!opts.shouldContinue()) return
      step.run()
      next()
    }, step.delay)
    opts.register(id)
  }
  next()
}

export function useBurnRedeemState(campaign?: CampaignProps | null) {
  const [systemPowered, setSystemPowered] = useState(false)
  /** True only while the boot timeline is running (UI: disable power CTA). */
  const [isBooting, setIsBooting] = useState(false)
  const [isButtonPressed, setIsButtonPressed] = useState(false)
  const [displayLog, setDisplayLog] = useState<DisplayLogItem[]>([])
  const displayRef = useRef<HTMLDivElement>(null)
  const logIdCounterRef = useRef(0)
  const controlDisplayBootedRef = useRef(false)
  const bootTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const burnTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const isBootingRef = useRef(false)
  /** Serializes terminal lines so concurrent addToDisplay calls do not overlap typing. */
  const displayAppendChainRef = useRef(Promise.resolve())
  /** Progressive hints for burn flow (reset on power-cycle / burn flow reset). */
  const progressiveBurnGuideRef = useRef({ selectionShown: false, previewShown: false })
  /** Previous selected count to detect transitions like >0 -> 0. */
  const previousSelectedBurnCountRef = useRef(0)
  /** Initial HELP prompt at the command line — once per power-on session. */
  const initialHelpShownRef = useRef(false)
  /** Pending admin welcome — once per power-on session. */
  const pendingAdminWelcomeShownRef = useRef(false)
  /** Post-connect welcome — once per power-on session (landing vs campaign copy). */
  const connectionWelcomeShownRef = useRef(false)

  const [controlDisplayBooted, setControlDisplayBooted] = useState(false)
  const [burnDisplayBooted, setBurnDisplayBooted] = useState(false)
  const [redeemDisplayBooted, setRedeemDisplayBooted] = useState(false)
  const [displayGlitch, setDisplayGlitch] = useState(false)
  const [selectedBurnTokens, setSelectedBurnTokens] = useState<SelectedBurnItem[]>([])
  const [maxBurnBatchItems, setMaxBurnBatchItems] = useState(DEFAULT_MAX_BURN_BATCH_ITEMS)
  const [maxRedeemQuantity, setMaxRedeemQuantity] = useState(DEFAULT_MAX_REDEEM_QUANTITY)
  const [gracePeriodSeconds, setGracePeriodSeconds] = useState(GRACE_PERIOD_SECONDS)
  const [burnSelectionPhase, setBurnSelectionPhase] = useState<BurnSelectionPhase>('select')
  const [burnedDisplayPhase, setBurnedDisplayPhase] = useState<BurnedDisplayPhase>('idle')
  const [severeGlitchMode, setSevereGlitchMode] = useState(false)
  const [displayFlicker, setDisplayFlicker] = useState(false)
  const [displayShake, setDisplayShake] = useState(false)
  const [displayOffset, setDisplayOffset] = useState(false)
  const [overlayCrescendo, setOverlayCrescendo] = useState(false)
  const [textGlitchEffect, setTextGlitchEffect] = useState(false)
  const [redeemStatus, setRedeemStatus] = useState('')
  const [burnSignatureAccepted, setBurnSignatureAccepted] = useState(false)
  const [redeemCount, setRedeemCount] = useState(1)
  // Pre-signature confirmation preview for redeem (objkt-style). When set, the
  // UI shows the cost breakdown; the wallet only opens after the user confirms.
  const [redeemConfirm, setRedeemConfirm] = useState<{ qty: number } | null>(null)
  const [batchPromptSignal, setBatchPromptSignal] = useState(0)

  const {
    tezos,
    userAddress,
    isConnected,
    isConnecting,
    connectWallet,
    disconnectWallet,
    error,
  } = useTezos()

  const { isAdmin, isPendingAdmin, loading: adminLoading } = usePlatformAdmin()

  /**
   * Keep state and ref in lockstep. The ref is read inside timeouts/promises
   * where the latest state would otherwise be stale; always update both here so
   * there is no render-time mutation of the ref.
   */
  const setControlDisplayBootedSynced = useCallback((value: boolean) => {
    controlDisplayBootedRef.current = value
    setControlDisplayBooted(value)
  }, [])

  useEffect(() => {
    const el = displayRef.current
    if (!el) return
    const scrollToBottom = () => {
      el.scrollTop = el.scrollHeight
    }
    requestAnimationFrame(() => {
      scrollToBottom()
      requestAnimationFrame(scrollToBottom)
    })
  }, [displayLog])

  const requestBatchPrompt = useCallback(() => {
    setBatchPromptSignal(prev => prev + 1)
  }, [])

  const isCampaignMode = !!campaign
  const burnAmountByTokenId: Record<string, number> = campaign?.campaignData?.burn_amount_by_token_id ?? {}
  const burnAmount = 1
  const creditsPerRedeem =
    isCampaignMode ? (campaign?.campaignData?.credits_per_redeem ?? 1) : 1

  const totalCreditsFromSelection = selectedBurnTokens.reduce((sum, item) => {
    const amt = item.amount
    const burnAmt = burnAmountByTokenId[item.token.id] ?? burnAmount ?? 1
    return sum + Math.floor(amt / burnAmt)
  }, 0)
  const effectiveBurnTokens: NFTToken[] = campaign?.burnTokens?.length ? campaign.burnTokens : []
  const effectiveRedeemTokens: NFTToken[] = campaign?.rewardToken ? [campaign.rewardToken] : []

  const applyTextGlitch = useCallback(
    (text: string) =>
      applyTextGlitchUtil(text, {
        severe: severeGlitchMode,
        textGlitch: textGlitchEffect,
      }),
    [severeGlitchMode, textGlitchEffect]
  )

  const clearAllBootTimeouts = useCallback(() => {
    bootTimeoutsRef.current.forEach(clearTimeout)
    bootTimeoutsRef.current = []
    isBootingRef.current = false
    setIsBooting(false)
  }, [])

  const clearAllBurnTimeouts = useCallback(() => {
    burnTimeoutsRef.current.forEach(clearTimeout)
    burnTimeoutsRef.current = []
  }, [])

  const performShutdown = useCallback(() => {
    setControlDisplayBootedSynced(false)
    setSystemPowered(false)
    setSevereGlitchMode(false)
    setOverlayCrescendo(false)
    setDisplayFlicker(false)
    setDisplayShake(false)
    setDisplayOffset(false)
    setDisplayGlitch(false)
    setBurnDisplayBooted(false)
    setRedeemDisplayBooted(false)
    setSelectedBurnTokens([])
    setBurnSelectionPhase('select')
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    initialHelpShownRef.current = false
    pendingAdminWelcomeShownRef.current = false
    connectionWelcomeShownRef.current = false
    displayAppendChainRef.current = Promise.resolve()
    setBurnedDisplayPhase('idle')
    setBurnSignatureAccepted(false)
    setDisplayLog([])
    if (isConnected) disconnectWallet()
  }, [isConnected, disconnectWallet, setControlDisplayBootedSynced])

  const toggleBurnToken = useCallback((token: NFTToken) => {
    setSelectedBurnTokens(prev => {
      const has = prev.some(item => item.token.id === token.id)
      if (has) return prev.filter(item => item.token.id !== token.id)
      if (prev.length >= maxBurnBatchItems) return prev
      const minForToken = burnAmountByTokenId[token.id] ?? burnAmount ?? 1
      const maxAmount = token.quantity ?? 1
      return [...prev, { token, amount: Math.min(Math.max(minForToken, 1), maxAmount) }]
    })
  }, [burnAmount, burnAmountByTokenId, maxBurnBatchItems])

  useEffect(() => {
    if (!tezos) {
      setMaxBurnBatchItems(DEFAULT_MAX_BURN_BATCH_ITEMS)
      setMaxRedeemQuantity(DEFAULT_MAX_REDEEM_QUANTITY)
      setGracePeriodSeconds(GRACE_PERIOD_SECONDS)
      return
    }
    let cancelled = false
    getGracePeriod(tezos)
      .then(seconds => {
        if (!cancelled) setGracePeriodSeconds(seconds)
      })
      .catch(() => {
        if (!cancelled) setGracePeriodSeconds(GRACE_PERIOD_SECONDS)
      })
    getMaxBurnBatchItems(tezos)
      .then(cap => {
        if (!cancelled) setMaxBurnBatchItems(cap)
      })
      .catch(() => {
        if (!cancelled) setMaxBurnBatchItems(DEFAULT_MAX_BURN_BATCH_ITEMS)
      })
    getMaxRedeemQuantity(tezos)
      .then(cap => {
        if (!cancelled) setMaxRedeemQuantity(cap)
      })
      .catch(() => {
        if (!cancelled) setMaxRedeemQuantity(DEFAULT_MAX_REDEEM_QUANTITY)
      })
    return () => {
      cancelled = true
    }
  }, [tezos])

  const updateBurnTokenAmount = useCallback((tokenId: string, amount: number) => {
    const minForToken = burnAmountByTokenId[tokenId] ?? burnAmount ?? 1
    setSelectedBurnTokens(prev =>
      prev.map(item => {
        if (item.token.id !== tokenId) return item
        const maxAmount = item.token.quantity ?? 1
        const clamped = Math.max(minForToken, Math.min(amount, maxAmount))
        return { ...item, amount: clamped }
      })
    )
  }, [burnAmount, burnAmountByTokenId])

  const clearSelectedBurnTokens = useCallback(() => {
    setSelectedBurnTokens([])
    setBurnSelectionPhase('select')
  }, [])

  const clearDisplay = useCallback(() => {
    // Drop queued terminal writes and clear the current buffer.
    displayAppendChainRef.current = Promise.resolve()
    setDisplayGlitch(false)
    setDisplayLog([])
  }, [])

  /** Reset burn state after a completed burn so the user can select more tokens. */
  const resetToSelectMore = useCallback(() => {
    setBurnedDisplayPhase('idle')
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    setSelectedBurnTokens([])
    setBurnSelectionPhase('select')
  }, [])

  const addToDisplay = useCallback<AddToDisplay>((message, kind = 'line') => {
    if (!message || !controlDisplayBootedRef.current) return
    const lines = message.split('\n').filter(Boolean)
    if (lines.length === 0) return

    displayAppendChainRef.current = displayAppendChainRef.current.then(
      () =>
        new Promise<void>(resolve => {
          if (!controlDisplayBootedRef.current) {
            resolve()
            return
          }
          setDisplayGlitch(false)
          if (typeof window !== 'undefined' && systemPowered) {
            try {
              const beep = new Audio(
                'data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU',
              )
              beep.volume = 0.05
              beep.play().catch(() => {})
            } catch {
              // ignore
            }
          }
          setDisplayLog(prev => {
            const newLogs = [...prev]
            for (const line of lines) {
              const lastLine = newLogs[newLogs.length - 1]
              if (lastLine?.text === line) continue
              const lineId = logIdCounterRef.current++
              newLogs.push({ id: lineId, text: line, kind })
            }
            return newLogs.length > 36 ? newLogs.slice(-36) : newLogs
          })
          if (Math.random() < 0.2) {
            setTimeout(() => {
              setDisplayGlitch(true)
              setTimeout(() => setDisplayGlitch(false), 100)
            }, 50)
          }
          setTimeout(() => {
            if (displayRef.current) displayRef.current.scrollTop = displayRef.current.scrollHeight
          }, 50)
          resolve()
        }),
    )
  }, [systemPowered])

  useEffect(() => {
    if (!systemPowered || !controlDisplayBootedRef.current || !isConnected) return
    if (burnedDisplayPhase !== 'idle') return
    if (selectedBurnTokens.length === 0 || burnSelectionPhase !== 'select') return
    if (progressiveBurnGuideRef.current.selectionShown) return
    progressiveBurnGuideRef.current.selectionShown = true
    addToDisplay('Tokens selected — tap CONTINUE, then confirm with red BURN')
  }, [
    selectedBurnTokens.length,
    burnSelectionPhase,
    burnedDisplayPhase,
    systemPowered,
    isConnected,
    addToDisplay,
  ])

  useEffect(() => {
    const previousSelectedCount = previousSelectedBurnCountRef.current
    previousSelectedBurnCountRef.current = selectedBurnTokens.length

    if (!systemPowered || !controlDisplayBootedRef.current || !isConnected) return
    if (burnedDisplayPhase !== 'idle' || burnSelectionPhase !== 'select') return
    if (selectedBurnTokens.length !== 0 || previousSelectedCount === 0) return

    // Re-arm the progressive hint once selection returns to zero.
    progressiveBurnGuideRef.current.selectionShown = false
    addToDisplay('Select tokens on the burn panel.')
  }, [
    selectedBurnTokens.length,
    burnSelectionPhase,
    burnedDisplayPhase,
    systemPowered,
    isConnected,
    addToDisplay,
  ])

  useEffect(() => {
    if (!systemPowered || !controlDisplayBootedRef.current || !isConnected) return
    if (burnSelectionPhase !== 'confirm' || selectedBurnTokens.length === 0) return
    if (progressiveBurnGuideRef.current.previewShown) return
    progressiveBurnGuideRef.current.previewShown = true
    addToDisplay('Preview locked — red BURN or BACK')
  }, [burnSelectionPhase, selectedBurnTokens.length, systemPowered, isConnected, addToDisplay])

  const toggleSystemPower = useCallback(() => {
    if (systemPowered || isBootingRef.current) {
      clearAllBootTimeouts()
      clearAllBurnTimeouts()
      setIsButtonPressed(true)
      setTimeout(() => {
        setIsButtonPressed(false)
        performShutdown()
      }, 50)
      return
    }
    isBootingRef.current = true
    setIsBooting(true)
    setDisplayLog([])
    displayAppendChainRef.current = Promise.resolve()
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    initialHelpShownRef.current = false
    pendingAdminWelcomeShownRef.current = false
    connectionWelcomeShownRef.current = false
    setIsButtonPressed(true)

    // Boot is the ONE place with pure theatre (e.g. "VERIFYING HARDWARE"): a
    // scripted, fictional power-on. Each step's delay is the wait BEFORE it runs.
    const bootScript: TimelineStep[] = [
      { delay: 1000, run: () => { setIsButtonPressed(false); setSystemPowered(true) } },
      { delay: 1000, run: () => addToDisplay('STARTING SYSTEM...') },
      { delay: 1000, run: () => addToDisplay('VERIFYING HARDWARE...') },
      { delay: 500, run: () => addToDisplay('OK') },
      { delay: 800, run: () => addToDisplay('LOADING MODULES...') },
      { delay: 800, run: () => addToDisplay('CONTROL MODULE: OK') },
      {
        delay: 800,
        run: () => {
          setControlDisplayBootedSynced(true)
          addToDisplay('BURN TO REDEEM SYSTEM READY')
        },
      },
      { delay: 800, run: () => setBurnDisplayBooted(true) },
      {
        delay: 800,
        run: () => {
          setRedeemDisplayBooted(true)
          if (!isConnected) addToDisplay('INITIALIZING CONNECTION...')
        },
      },
    ]

    // The wallet hand-off only runs when no wallet is connected yet.
    if (!isConnected) {
      bootScript.push(
        { delay: 1000, run: () => addToDisplay('DETECTING WALLETS...') },
        { delay: 1000, run: () => addToDisplay('REQUESTING AUTHORIZATION...') },
        { delay: 1000, run: () => addToDisplay('WARNING: IRREVERSIBLE BURN PROCESS') },
        {
          delay: 1500,
          run: () => {
            connectWallet().catch(() => {
              if (isBootingRef.current) addToDisplay('WALLET CONNECTION FAILED')
            })
          },
        },
      )
    }

    bootScript.push({ delay: 100, run: () => setIsBooting(false) })

    runTimeline(bootScript, {
      register: id => bootTimeoutsRef.current.push(id),
      shouldContinue: () => isBootingRef.current,
    })
  }, [
    systemPowered,
    isConnected,
    addToDisplay,
    clearAllBootTimeouts,
    clearAllBurnTimeouts,
    performShutdown,
    connectWallet,
    setControlDisplayBootedSynced,
  ])

  const startProcess = useCallback(() => {
    if (!isCampaignMode || !campaign?.onBurn) {
      addToDisplay('ERROR: OPEN A CAMPAIGN FIRST')
      return
    }
    if (campaign.isPreview) {
      addToDisplay('PREVIEW ONLY — CREATE CAMPAIGN ON-CHAIN TO BURN')
      return
    }
    if (!systemPowered || selectedBurnTokens.length === 0) {
      addToDisplay('ERROR: SYSTEM NOT READY')
      return
    }
    if (burnSelectionPhase !== 'confirm') {
      addToDisplay('CONFIRM YOUR SELECTION FIRST')
      return
    }
    if (burnedDisplayPhase !== 'idle') {
      addToDisplay('ERROR: SELECT NEW TOKEN TO BURN')
      return
    }
    if (!isConnected) {
      addToDisplay('ERROR: CONNECT WALLET')
      return
    }
    if (isCampaignMode && campaign?.campaignData) {
      const burnClosed = burnClosedMessage(
        campaign.campaignData,
        new Date(),
        gracePeriodSeconds,
      )
      if (burnClosed) {
        addToDisplay(burnClosed)
        return
      }
      const { reward_balance, reward_amount } = campaign.campaignData
      if (reward_balance < reward_amount) {
        addToDisplay('ERROR: NO REWARD AVAILABLE')
        return
      }
      const remaining = computePerAddressRemaining(
        campaign.campaignData.per_address_max,
        campaign.userRedeems ?? 0,
      )
      if (Number.isFinite(remaining) && remaining <= 0) {
        BURN_BLOCKED_BY_REDEEM_LIMIT_LINES.forEach(line => addToDisplay(line))
        return
      }
    }
    if (selectedBurnTokens.length > maxBurnBatchItems) {
      addToDisplay(`ERROR: MAX ${maxBurnBatchItems} TOKENS PER BURN`)
      return
    }
    const invalidAmount = selectedBurnTokens.find(item => {
      const required = burnAmountByTokenId[item.token.id] ?? burnAmount ?? 1
      return item.amount < required
    })
    if (invalidAmount) {
      const required = burnAmountByTokenId[invalidAmount.token.id] ?? burnAmount ?? 1
      addToDisplay(`ERROR: TOKEN #${invalidAmount.token.id} NEEDS ${required} EDITIONS`)
      return
    }
    if (totalCreditsFromSelection < 1) {
      addToDisplay('ERROR: SELECTION YIELDS 0 CREDITS')
      return
    }
    const creditsEarned = totalCreditsFromSelection
    setSevereGlitchMode(true)
    setDisplayFlicker(true)
    setDisplayShake(true)
    setDisplayOffset(true)
    addToDisplay('STARTING BURN PROCESS...')

    // Burn timeline. Offsets are cumulative ms from now; the async wallet call
    // fires at +5000, and the post-confirmation reveal is scheduled relative to
    // when the signature actually resolves (i.e. real wallet time).
    const burnAt = (offset: number, fn: () => void) => {
      burnTimeoutsRef.current.push(setTimeout(fn, offset))
    }

    const burns = selectedBurnTokens.map(s => ({ tokenId: s.token.id, amount: s.amount }))

    const revealAfterConfirmation = () => {
      addToDisplay('SIGNATURE CONFIRMED!')
      setBurnSignatureAccepted(true)
      burnAt(1000, () => addToDisplay('TRANSMITTING TRANSACTION...'))
      burnAt(2000, () => {
        addToDisplay('AWAITING CONFIRMATION...')
        setDisplayGlitch(true)
      })
      burnAt(4000, () => {
        addToDisplay('TRANSACTION CONFIRMED!')
        setDisplayGlitch(false)
      })
      burnAt(5000, () => {
        addToDisplay('BURN COMPLETE!')
        setBurnedDisplayPhase('fragmenting')
        setOverlayCrescendo(true)
        setDisplayShake(false)
      })
      burnAt(6000, () => {
        addToDisplay('RECEIVING REWARD...')
        setDisplayOffset(false)
      })
      burnAt(6900, () => addToDisplay(`BURN SUCCESS — +${creditsEarned} CREDIT(S)`))
      burnAt(7500, () => {
        setOverlayCrescendo(false)
        setSevereGlitchMode(false)
        setDisplayFlicker(false)
        setBurnedDisplayPhase('gone')
      })
      burnAt(7750, () =>
        addToDisplay('For batch redeem: tap BATCH on redeem panel or type batch here.'),
      )
      burnAt(8600, () => {
        addToDisplay('AWAITING COMMAND')
        setSevereGlitchMode(false)
        setDisplayFlicker(false)
        setBurnedDisplayPhase('idle')
        setSelectedBurnTokens([])
        setBurnSelectionPhase('select')
        setBurnSignatureAccepted(false)
      })
    }

    // A failed burn is REAL, not theatre: show a specific, actionable error and
    // fully recover the UI so buttons and commands work again.
    const recoverFromFailure = (err: unknown) => {
      console.error('Transaction error:', err)
      mapTxError(err, 'burn').forEach((line) => addToDisplay(line))
      burnAt(1000, () => addToDisplay('TRANSACTION CANCELLED'))
      burnAt(2000, () => {
        addToDisplay('AWAITING COMMAND')
        setOverlayCrescendo(false)
        setSevereGlitchMode(false)
        setDisplayFlicker(false)
        setDisplayShake(false)
        setDisplayOffset(false)
        setBurnSignatureAccepted(false)
        setBurnedDisplayPhase('idle')
      })
    }

    burnAt(1000, () =>
      addToDisplay(
        burns.length === 1
          ? `TOKEN: #${burns[0].tokenId} x${burns[0].amount}`
          : `${burns.length} TOKENS (${totalCreditsFromSelection} CREDITS)`,
      ),
    )
    burnAt(2000, () => addToDisplay('PREPARING TRANSACTION...'))
    burnAt(3000, () => addToDisplay('REQUESTING WALLET SIGNATURE...'))
    burnAt(4000, () => addToDisplay('AWAITING WALLET CONFIRMATION'))
    burnAt(5600, () => addToDisplay('CONFIRM IN WALLET TO BURN'))
    burnAt(5000, async () => {
      try {
        await campaign.onBurn(burns)
        revealAfterConfirmation()
      } catch (err) {
        recoverFromFailure(err)
      }
    })
  }, [
    systemPowered,
    selectedBurnTokens,
    burnSelectionPhase,
    burnedDisplayPhase,
    isCampaignMode,
    campaign,
    isConnected,
    addToDisplay,
    burnAmountByTokenId,
    burnAmount,
    totalCreditsFromSelection,
    maxBurnBatchItems,
    gracePeriodSeconds,
  ])

  const creditsCostForSelection = redeemCount * creditsPerRedeem
  const hasRedeemCredits = isCampaignMode
    ? (campaign?.redeemCredits ?? 0) >= creditsCostForSelection
    : true
  // Redeem limits (pure helpers, unit-tested in redeem-math). Infinity = no cap.
  const redeemsRemaining = isCampaignMode && campaign
    ? computePerAddressRemaining(campaign.campaignData.per_address_max, campaign.userRedeems ?? 0)
    : Infinity
  const globalRedeemsRemaining = isCampaignMode && campaign
    ? computeGlobalRemaining(campaign.campaignData.total_max, campaign.campaignData.total_redeems)
    : Infinity
  const rewardsRemaining = isCampaignMode && campaign
    ? computeRewardsRemaining(campaign.campaignData.reward_balance, campaign.campaignData.reward_amount)
    : Infinity
  const maxRedeemable = isCampaignMode
    ? computeMaxRedeemable({
      redeemCredits: campaign?.redeemCredits ?? 0,
      creditsPerRedeem,
      perAddressRemaining: redeemsRemaining,
      globalRemaining: globalRedeemsRemaining,
      rewardsRemaining,
      maxRedeemQuantity,
    })
    : 1
  const hasRewardAvailable = isCampaignMode
    ? !!campaign && canRedeemInCampaign(campaign.campaignData, new Date(), gracePeriodSeconds)
    : true
  const canBurn = isCampaignMode
    ? !!campaign && canBurnInCampaign(campaign.campaignData, new Date(), gracePeriodSeconds)
    : true
  const canRedeem =
    systemPowered &&
    effectiveRedeemTokens.length > 0 &&
    isCampaignMode &&
    isConnected &&
    hasRedeemCredits &&
    maxRedeemable > 0 &&
    hasRewardAvailable

  const executeRedeem = useCallback(async () => {
    if (!canRedeem) return
    if (campaign?.isPreview) {
      addToDisplay('PREVIEW ONLY — CREATE CAMPAIGN ON-CHAIN TO REDEEM')
      setRedeemStatus('')
      return
    }
    const rewardToken = effectiveRedeemTokens[0]
    const qty = Math.min(Math.max(1, redeemCount), maxRedeemable)
    setRedeemStatus('redeeming')
    const finishRedeem = () => {
      addToDisplay(
        qty > 1
          ? `REDEEM SUCCESS — ${qty} rewards · balances updating`
          : 'REDEEM SUCCESS — balances updating',
      )
      setRedeemCount(1)
      setRedeemStatus('')
    }
    if (isCampaignMode && campaign?.onRedeem) {
      try {
        if (qty > 1) {
          addToDisplay(`STARTING REDEEM ×${qty} (single tx)...`)
        } else {
          addToDisplay('STARTING REDEEM...')
        }
        addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`)
        await campaign.onRedeem(qty)
        addToDisplay('REDEEM CONFIRMED!')
        finishRedeem()
      } catch (err) {
        console.error(err)
        mapTxError(err, 'redeem').forEach((line) => addToDisplay(line))
        setRedeemStatus('')
      }
    } else {
      addToDisplay('ERROR: MODE NOT SUPPORTED')
      setRedeemStatus('')
    }
  }, [canRedeem, redeemCount, maxRedeemable, effectiveRedeemTokens, isCampaignMode, campaign, addToDisplay])

  // Gate the wallet behind a cost-preview dialog. Real campaign redeems charge a
  // tez fee that wallets hide in their summary, so we show it first.
  const doRedeem = useCallback(() => {
    if (!canRedeem) return
    if (!isCampaignMode) return
    const qty = Math.min(Math.max(1, redeemCount), maxRedeemable)
    setRedeemConfirm({ qty })
  }, [canRedeem, isCampaignMode, redeemCount, maxRedeemable, executeRedeem])

  const confirmRedeem = useCallback(() => {
    setRedeemConfirm(null)
    void executeRedeem()
  }, [executeRedeem])

  const cancelRedeem = useCallback(() => {
    setRedeemConfirm(null)
    addToDisplay('REDEEM CANCELLED')
  }, [addToDisplay])

  useEffect(() => {
    if (!systemPowered) return

    if (isConnecting) {
      addToDisplay('REQUESTING CONNECTION...')
      return
    }

    if (error) {
      addToDisplay(`ERROR: ${error}`)
      return
    }

    if (!isConnected || !userAddress) return
    if (adminLoading) return
    if (isPendingAdmin && !isAdmin) return
    if (connectionWelcomeShownRef.current) return

    connectionWelcomeShownRef.current = true

    let cancelled = false
    const timeouts: ReturnType<typeof setTimeout>[] = []

    const queue = (delayMs: number, fn: () => void) => {
      timeouts.push(
        setTimeout(() => {
          if (cancelled || !controlDisplayBootedRef.current) return
          fn()
        }, delayMs),
      )
    }

    const short =
      userAddress.substring(0, 6) + '...' + userAddress.substring(userAddress.length - 4)
    const burnTokensCount = effectiveBurnTokens.length

    let acc = 200
    queue(acc, () => addToDisplay('CONNECTION ESTABLISHED'))

    acc += 1600
    queue(acc, () => addToDisplay(`WALLET: ${short}`))

    if (isCampaignMode) {
      acc += 1600
      queue(acc, () => {
        if (burnTokensCount > 0) {
          addToDisplay(`${burnTokensCount} TOKEN(S) AVAILABLE TO BURN`)
        } else {
          addToDisplay('NO MATCHING TOKENS IN WALLET FOR THIS CAMPAIGN')
        }
      })

      if (!initialHelpShownRef.current) {
        acc += 1400
        queue(acc, () => addToDisplay('READY...'))
        queue(acc + 500, () => {
          addToDisplay('Type at the prompt:\n  HELP — all commands')
          initialHelpShownRef.current = true
        })
        acc += 500
      }

      acc += 1600
      queue(acc, () => addToDisplay('Select tokens on the burn panel.'))
    } else {
      acc += 1600
      queue(acc, () => addToDisplay('WELCOME TO BURN-TO-REDEEM'))

      acc += 1600
      queue(acc, () => addToDisplay(WELCOME_COMMAND_HINT))

      acc += 1400
      if (!initialHelpShownRef.current) {
        queue(acc, () => addToDisplay('READY...'))
        initialHelpShownRef.current = true
      }
    }

    return () => {
      cancelled = true
      timeouts.forEach(clearTimeout)
    }
  }, [
    isConnected,
    isConnecting,
    userAddress,
    error,
    systemPowered,
    isCampaignMode,
    addToDisplay,
    adminLoading,
    isPendingAdmin,
    isAdmin,
  ])

  useEffect(() => {
    if (adminLoading || !isPendingAdmin || isAdmin) return
    if (!systemPowered || !controlDisplayBooted || !isConnected || !userAddress) return
    if (pendingAdminWelcomeShownRef.current) return
    pendingAdminWelcomeShownRef.current = true

    let cancelled = false
    const timeouts: ReturnType<typeof setTimeout>[] = []

    const queue = (delayMs: number, fn: () => void) => {
      timeouts.push(
        setTimeout(() => {
          if (cancelled || !controlDisplayBootedRef.current) return
          fn()
        }, delayMs),
      )
    }

    let acc = 200
    queue(acc, () => addToDisplay('CONNECTION ESTABLISHED'))

    acc += 1600
    queue(acc, () => addToDisplay('ADMIN TRANSFER PENDING'))

    acc += 1600
    queue(acc, () => addToDisplay('WELCOME, NOMINATED OPERATOR'))

    acc += 1600
    queue(acc, () => {
      const short =
        userAddress.substring(0, 6) + '...' + userAddress.substring(userAddress.length - 4)
      addToDisplay(`WALLET: ${short}`)
    })

    acc += 1800
    queue(acc, () => addToDisplay('TAP "ACCEPT ADMIN" ABOVE TO COMPLETE HANDOFF'))

    acc += 2000
    queue(acc, () => addToDisplay('With great power comes great responsibility.'))

    return () => {
      cancelled = true
      timeouts.forEach(clearTimeout)
    }
  }, [
    adminLoading,
    isPendingAdmin,
    isAdmin,
    systemPowered,
    controlDisplayBooted,
    isConnected,
    userAddress,
    addToDisplay,
  ])

  useEffect(() => {
    if (!systemPowered) return
    const glitchInterval = setInterval(() => {
      if (Math.random() < 0.2) {
        setDisplayGlitch(true)
        setTimeout(() => setDisplayGlitch(false), 150 + Math.random() * 200)
      }
    }, 3000)
    return () => clearInterval(glitchInterval)
  }, [systemPowered])

  useEffect(() => {
    if (!systemPowered) return
    const textGlitchInterval = setInterval(() => {
      if (Math.random() < 0.15) {
        setTextGlitchEffect(true)
        setTimeout(() => setTextGlitchEffect(false), 400)
      }
    }, 3000)
    return () => clearInterval(textGlitchInterval)
  }, [systemPowered])

  return {
    systemPowered,
    isBooting,
    isButtonPressed,
    displayLog,
    displayRef,
    controlDisplayBooted,
    burnDisplayBooted,
    redeemDisplayBooted,
    displayGlitch,
    selectedBurnTokens,
    maxBurnBatchItems,
    burnSelectionPhase,
    setBurnSelectionPhase,
    toggleBurnToken,
    updateBurnTokenAmount,
    clearSelectedBurnTokens,
    resetToSelectMore,
    burnedDisplayPhase,
    severeGlitchMode,
    displayFlicker,
    displayShake,
    displayOffset,
    overlayCrescendo,
    textGlitchEffect,
    redeemStatus,
    burnSignatureAccepted,
    isCampaignMode,
    burnAmount,
    burnAmountByTokenId,
    totalCreditsFromSelection,
    creditsPerRedeem,
    effectiveBurnTokens,
    effectiveRedeemTokens,
    hasRedeemCredits,
    hasRewardAvailable,
    canBurn,
    gracePeriodSeconds,
    canRedeem,
    redeemsRemaining,
    rewardsRemaining,
    redeemCount,
    setRedeemCount,
    batchPromptSignal,
    requestBatchPrompt,
    maxRedeemable,
    userAddress,
    isConnected,
    applyTextGlitch,
    addToDisplay,
    clearDisplay,
    toggleSystemPower,
    startProcess,
    doRedeem,
    redeemConfirm,
    confirmRedeem,
    cancelRedeem,
    connectWallet,
    isConnecting,
    error,
    isAdmin,
    isPendingAdmin,
    adminLoading,
  }
}
