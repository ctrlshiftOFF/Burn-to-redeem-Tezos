"use client"

import { useState, useEffect, useRef, useCallback } from 'react'
import { useTezos, type NFTToken } from '@/context/tezos-context'
import { getSimulationScheme, clearSimulationScheme, type SimulationScheme } from '@/lib/simulation-scheme'
import { applyTextGlitch as applyTextGlitchUtil } from '@/lib/glitch-utils'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import { MAX_REDEEM_QUANTITY } from '@/lib/factory'

const EXAMPLE_NFTS: NFTToken[] = [
  { id: '1', name: 'Tezos Collectible #1', image: 'https://placekitten.com/400/400?image=1' },
  { id: '2', name: 'Tezos Art Token #2', image: 'https://placekitten.com/400/400?image=2' },
  { id: '3', name: 'Tezos Burn Special #3', image: 'https://placekitten.com/400/400?image=3' },
]

export type DisplayLogItem = { text: string; isTyping: boolean; isComplete: boolean }
export type BurnedDisplayPhase = 'idle' | 'fragmenting' | 'gone'
export type BurnSelectionPhase = 'select' | 'confirm'

export interface SelectedBurnItem {
  token: NFTToken
  amount: number
}

export function useBurnRedeemState(campaign?: CampaignProps | null) {
  const [systemPowered, setSystemPowered] = useState(false)
  const [isButtonPressed, setIsButtonPressed] = useState(false)
  const [processStatus, setProcessStatus] = useState('')
  const [displayLog, setDisplayLog] = useState<DisplayLogItem[]>([])
  const displayRef = useRef<HTMLDivElement>(null)
  const controlDisplayBootedRef = useRef(false)
  const bootTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const burnTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const isBootingRef = useRef(false)
  /** Serializes terminal lines so concurrent addToDisplay calls do not overlap typing. */
  const displayAppendChainRef = useRef(Promise.resolve())
  /** Progressive hints for burn flow (reset when selection cleared or shutdown). */
  const progressiveBurnGuideRef = useRef({ selectionShown: false, previewShown: false })

  const [controlDisplayBooted, setControlDisplayBooted] = useState(false)
  const [burnDisplayBooted, setBurnDisplayBooted] = useState(false)
  const [redeemDisplayBooted, setRedeemDisplayBooted] = useState(false)
  const [displayGlitch, setDisplayGlitch] = useState(false)
  const [selectedBurnTokens, setSelectedBurnTokens] = useState<SelectedBurnItem[]>([])
  const [burnSelectionPhase, setBurnSelectionPhase] = useState<BurnSelectionPhase>('select')
  const [selectedRedeemToken, setSelectedRedeemToken] = useState<NFTToken | null>(null)
  const [burnedDisplayPhase, setBurnedDisplayPhase] = useState<BurnedDisplayPhase>('idle')
  const [simulationScheme, setSimulationSchemeState] = useState<SimulationScheme | null>(null)
  const [severeGlitchMode, setSevereGlitchMode] = useState(false)
  const [displayFlicker, setDisplayFlicker] = useState(false)
  const [displayShake, setDisplayShake] = useState(false)
  const [displayOffset, setDisplayOffset] = useState(false)
  const [overlayCrescendo, setOverlayCrescendo] = useState(false)
  const [textGlitchEffect, setTextGlitchEffect] = useState(false)
  const [redeemStatus, setRedeemStatus] = useState('')
  const [burnSignatureAccepted, setBurnSignatureAccepted] = useState(false)
  const [redeemCount, setRedeemCount] = useState(1)
  const [batchPromptSignal, setBatchPromptSignal] = useState(0)

  const {
    userAddress,
    isConnected,
    isConnecting,
    connectWallet,
    disconnectWallet,
    error,
  } = useTezos()

  controlDisplayBootedRef.current = controlDisplayBooted

  useEffect(() => {
    setSimulationSchemeState(getSimulationScheme())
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

  const clearSimulation = useCallback(() => {
    clearSimulationScheme()
    setSimulationSchemeState(null)
  }, [])

  const requestBatchPrompt = useCallback(() => {
    setBatchPromptSignal(prev => prev + 1)
  }, [])

  const isCampaignMode = !!campaign
  const burnAmountByTokenId: Record<string, number> =
    isCampaignMode
      ? (campaign?.campaignData?.burn_amount_by_token_id ?? {})
      : (simulationScheme?.burnAmountByTokenId ?? {})
  const burnAmount =
    isCampaignMode ? 1 : (simulationScheme?.burnAmount ?? 1)
  const creditsPerRedeem =
    isCampaignMode ? (campaign?.campaignData?.credits_per_redeem ?? 1) : 1

  const totalCreditsFromSelection = selectedBurnTokens.reduce((sum, item) => {
    const amt = item.amount
    const burnAmt = burnAmountByTokenId[item.token.id] ?? burnAmount ?? 1
    return sum + Math.floor(amt / burnAmt)
  }, 0)
  const effectiveBurnTokens: NFTToken[] = campaign?.burnTokens?.length
    ? campaign.burnTokens
    : simulationScheme?.burnTokens?.length
      ? simulationScheme.burnTokens
      : EXAMPLE_NFTS
  const effectiveRedeemTokens: NFTToken[] = campaign?.rewardToken
    ? [campaign.rewardToken]
    : simulationScheme?.rewardToken
      ? [simulationScheme.rewardToken]
      : []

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
  }, [])

  const clearAllBurnTimeouts = useCallback(() => {
    burnTimeoutsRef.current.forEach(clearTimeout)
    burnTimeoutsRef.current = []
  }, [])

  const performShutdown = useCallback(() => {
    controlDisplayBootedRef.current = false
    setSystemPowered(false)
    setSevereGlitchMode(false)
    setOverlayCrescendo(false)
    setDisplayFlicker(false)
    setDisplayShake(false)
    setDisplayOffset(false)
    setDisplayGlitch(false)
    setProcessStatus('')
    setControlDisplayBooted(false)
    setBurnDisplayBooted(false)
    setRedeemDisplayBooted(false)
    setSelectedBurnTokens([])
    setBurnSelectionPhase('select')
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    displayAppendChainRef.current = Promise.resolve()
    setSelectedRedeemToken(null)
    setBurnedDisplayPhase('idle')
    setBurnSignatureAccepted(false)
    setDisplayLog([])
    if (isConnected) disconnectWallet()
  }, [isConnected, disconnectWallet])

  const toggleBurnToken = useCallback((token: NFTToken) => {
    setSelectedBurnTokens(prev => {
      const has = prev.some(item => item.token.id === token.id)
      if (has) return prev.filter(item => item.token.id !== token.id)
      const minForToken = burnAmountByTokenId[token.id] ?? burnAmount ?? 1
      const maxAmount = token.quantity ?? 1
      return [...prev, { token, amount: Math.min(Math.max(minForToken, 1), maxAmount) }]
    })
  }, [burnAmount, burnAmountByTokenId])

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

  /** Reset burn state after a completed burn so the user can select more tokens. */
  const resetToSelectMore = useCallback(() => {
    setBurnedDisplayPhase('idle')
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    setSelectedBurnTokens([])
    setBurnSelectionPhase('select')
  }, [])

  const addToDisplay = useCallback((message: string) => {
    if (!message || !controlDisplayBootedRef.current) return
    const lines = message.split('\n').filter(Boolean)
    let lineIndex = 0
    for (const line of lines) {
      const gapMs = lineIndex === 0 ? 0 : 700
      lineIndex += 1
      displayAppendChainRef.current = displayAppendChainRef.current.then(
        () =>
          new Promise<void>(resolve => {
            setTimeout(() => {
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
                const newLogs = [...prev, { text: line, isTyping: true, isComplete: false }]
                return newLogs.length > 36 ? newLogs.slice(-36) : newLogs
              })
              const typingTime = Math.min(Math.max(line.length * 42, 520), 2600)
              setTimeout(() => {
                setDisplayLog(prev =>
                  prev.map(item =>
                    item.text === line && item.isTyping
                      ? { ...item, isTyping: false, isComplete: true }
                      : item,
                  ),
                )
                if (Math.random() < 0.2) {
                  setTimeout(() => {
                    setDisplayGlitch(true)
                    setTimeout(() => setDisplayGlitch(false), 100)
                  }, 200)
                }
              }, typingTime)
              setTimeout(() => {
                if (displayRef.current) displayRef.current.scrollTop = displayRef.current.scrollHeight
              }, 50)
              setTimeout(resolve, typingTime + 380)
            }, gapMs)
          }),
      )
    }
  }, [systemPowered])

  useEffect(() => {
    if (selectedBurnTokens.length === 0) {
      progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    }
  }, [selectedBurnTokens.length])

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
    setDisplayLog([])
    displayAppendChainRef.current = Promise.resolve()
    progressiveBurnGuideRef.current = { selectionShown: false, previewShown: false }
    setIsButtonPressed(true)

    const scheduleBoot = (cb: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!isBootingRef.current) return
        cb()
      }, ms)
      bootTimeoutsRef.current.push(id)
    }

    scheduleBoot(() => {
      if (!isBootingRef.current) return
      setIsButtonPressed(false)
      setSystemPowered(true)
      scheduleBoot(() => {
        if (!isBootingRef.current) return
        addToDisplay('STARTING SYSTEM...')
        scheduleBoot(() => {
          if (!isBootingRef.current) return
          addToDisplay('VERIFYING HARDWARE...')
          scheduleBoot(() => {
            if (!isBootingRef.current) return
            addToDisplay('OK')
            scheduleBoot(() => {
              if (!isBootingRef.current) return
              addToDisplay('LOADING MODULES...')
              scheduleBoot(() => {
                if (!isBootingRef.current) return
                addToDisplay('CONTROL MODULE: OK')
                scheduleBoot(() => {
                  if (!isBootingRef.current) return
                  setControlDisplayBooted(true)
                  controlDisplayBootedRef.current = true
                  addToDisplay('BURN TO REDEEM SYSTEM READY')
                  scheduleBoot(() => {
                    if (!isBootingRef.current) return
                    setBurnDisplayBooted(true)
                    scheduleBoot(() => {
                      if (!isBootingRef.current) return
                      setRedeemDisplayBooted(true)
                      if (!isConnected) {
                        addToDisplay('INITIALIZING CONNECTION...')
                        scheduleBoot(() => {
                          if (!isBootingRef.current) return
                          addToDisplay('DETECTING WALLETS...')
                          scheduleBoot(() => {
                            if (!isBootingRef.current) return
                            addToDisplay('REQUESTING AUTHORIZATION...')
                            scheduleBoot(() => {
                              if (!isBootingRef.current) return
                              addToDisplay('WARNING: IRREVERSIBLE BURN PROCESS')
                              scheduleBoot(() => {
                                if (!isBootingRef.current) return
                                connectWallet().catch(() => {
                                  if (isBootingRef.current) addToDisplay('WALLET CONNECTION FAILED')
                                })
                              }, 1500)
                            }, 1000)
                          }, 1000)
                        }, 1000)
                      }
                    }, 800)
                  }, 800)
                }, 800)
              }, 800)
            }, 800)
          }, 500)
        }, 1000)
      }, 1000)
    }, 1000)
  }, [
    systemPowered,
    isConnected,
    addToDisplay,
    clearAllBootTimeouts,
    clearAllBurnTimeouts,
    performShutdown,
    connectWallet,
  ])

  const startProcess = useCallback(() => {
    if (!systemPowered || selectedBurnTokens.length === 0) {
      addToDisplay('ERROR: SYSTEM NOT READY')
      return
    }
    if (burnedDisplayPhase !== 'idle') {
      addToDisplay('ERROR: SELECT NEW TOKEN TO BURN')
      return
    }
    const isSimulation = !isCampaignMode && !!simulationScheme
    if (!isSimulation && !isConnected) {
      addToDisplay('ERROR: CONNECT WALLET')
      return
    }
    if (isCampaignMode && campaign?.campaignData) {
      const { reward_balance, reward_amount } = campaign.campaignData
      if (reward_balance < reward_amount) {
        addToDisplay('ERROR: NO REWARD AVAILABLE')
        return
      }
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
    setProcessStatus('burning')
    setSevereGlitchMode(true)
    setDisplayFlicker(true)
    setDisplayShake(true)
    setDisplayOffset(true)
    if (isSimulation) addToDisplay('[SIMULATION] STARTING BURN PROCESS...')
    else addToDisplay('STARTING BURN PROCESS...')

    const scheduleBurn = (cb: () => void, ms: number) => {
      const id = setTimeout(cb, ms)
      burnTimeoutsRef.current.push(id)
    }

    const burns = selectedBurnTokens.map(s => ({ tokenId: s.token.id, amount: s.amount }))
    scheduleBurn(() => {
      addToDisplay(burns.length === 1
        ? `TOKEN: #${burns[0].tokenId} x${burns[0].amount}`
        : `${burns.length} TOKENS (${totalCreditsFromSelection} CREDITS)`)
      scheduleBurn(() => {
        addToDisplay('PREPARING TRANSACTION...')
        try {
          scheduleBurn(() => {
            if (isSimulation) {
              addToDisplay('SIMULATION: MOCK TRANSACTION')
            } else {
              addToDisplay('REQUESTING WALLET SIGNATURE...')
              scheduleBurn(() => addToDisplay('CONFIRM IN WALLET TO BURN'), 2600)
            }
            scheduleBurn(() => {
              if (!isSimulation) addToDisplay('AWAITING WALLET CONFIRMATION')
              scheduleBurn(async () => {
                try {
                  if (isCampaignMode && campaign?.onBurn) {
                    await campaign.onBurn(burns)
                  } else if (!isSimulation) {
                    addToDisplay('ERROR: MODE NOT SUPPORTED')
                    throw new Error('No burn handler available')
                  }
                  addToDisplay('SIGNATURE CONFIRMED!')
                  setBurnSignatureAccepted(true)
                  scheduleBurn(() => {
                    addToDisplay('TRANSMITTING TRANSACTION...')
                    scheduleBurn(() => {
                      addToDisplay('AWAITING CONFIRMATION...')
                      setDisplayGlitch(true)
                      scheduleBurn(() => {
                        addToDisplay('TRANSACTION CONFIRMED!')
                        setDisplayGlitch(false)
                        scheduleBurn(() => {
                          addToDisplay('BURN COMPLETE!')
                          setBurnedDisplayPhase('fragmenting')
                          setOverlayCrescendo(true)
                          setDisplayShake(false)
                          scheduleBurn(() => {
                            setOverlayCrescendo(false)
                            setSevereGlitchMode(false)
                            setDisplayFlicker(false)
                          }, 2500)
                          scheduleBurn(() => setBurnedDisplayPhase('gone'), 2500)
                          scheduleBurn(() => {
                            addToDisplay('RECEIVING REWARD...')
                            setDisplayOffset(false)
                            scheduleBurn(() => {
                              addToDisplay(`BURN SUCCESS — +${creditsEarned} CREDIT(S)`)
                              scheduleBurn(() => {
                                addToDisplay(
                                  'For batch redeem: tap BATCH on redeem panel or type batch here.',
                                )
                                scheduleBurn(() => {
                                  addToDisplay('AWAITING COMMAND')
                                  setSevereGlitchMode(false)
                                  setDisplayFlicker(false)
                                  setProcessStatus('')
                                  setBurnedDisplayPhase('idle')
                                  setSelectedBurnTokens([])
                                  setBurnSelectionPhase('select')
                                  setBurnSignatureAccepted(false)
                                }, 850)
                              }, 850)
                            }, 900)
                          }, 1000)
                        }, 1000)
                      }, 2000)
                    }, 1000)
                  }, 1000)
                } catch (err) {
                  console.error('Transaction error:', err)
                  addToDisplay('ERROR: PROCESS FAILED')
                  scheduleBurn(() => {
                    addToDisplay('TRANSACTION CANCELLED')
                    scheduleBurn(() => {
                      addToDisplay('AWAITING COMMAND')
                      setOverlayCrescendo(false)
                      setSevereGlitchMode(false)
                      setDisplayFlicker(false)
                      setDisplayShake(false)
                      setDisplayOffset(false)
                      setBurnSignatureAccepted(false)
                      setProcessStatus('')
                    }, 1000)
                  }, 1000)
                }
              }, 1000)
            }, 1000)
          }, 1000)
        } catch (err) {
          console.error('Preparation error:', err)
          addToDisplay('ERROR: PREPARATION FAILED')
          setOverlayCrescendo(false)
          setSevereGlitchMode(false)
          setDisplayFlicker(false)
          setDisplayShake(false)
          setDisplayOffset(false)
          setProcessStatus('')
        }
      }, 1000)
    }, 1000)
  }, [
    systemPowered,
    selectedBurnTokens,
    isCampaignMode,
    campaign,
    simulationScheme,
    isConnected,
    addToDisplay,
    burnAmountByTokenId,
    burnAmount,
    totalCreditsFromSelection,
  ])

  const creditsCostForSelection = redeemCount * creditsPerRedeem
  const hasRedeemCredits = isCampaignMode
    ? (campaign?.redeemCredits ?? 0) >= creditsCostForSelection
    : true
  // How many more redeems this address is allowed (Infinity = no cap)
  const redeemsRemaining = isCampaignMode && campaign
    ? (campaign.campaignData.per_address_max > 0
      ? Math.max(0, campaign.campaignData.per_address_max - (campaign.userRedeems ?? 0))
      : Infinity)
    : Infinity
  const globalRedeemsRemaining = isCampaignMode && campaign
    ? (campaign.campaignData.total_max > 0
      ? Math.max(0, campaign.campaignData.total_max - campaign.campaignData.total_redeems)
      : Infinity)
    : Infinity
  // How many rewards are actually left in the contract
  const rewardsRemaining = isCampaignMode && campaign
    ? Math.floor(campaign.campaignData.reward_balance / (campaign.campaignData.reward_amount || 1))
    : Infinity
  const maxRedeemable = isCampaignMode
    ? Math.min(
      Math.max(0, Math.floor((campaign?.redeemCredits ?? 0) / creditsPerRedeem)),
      redeemsRemaining === Infinity ? Infinity : redeemsRemaining,
      globalRedeemsRemaining === Infinity ? Infinity : globalRedeemsRemaining,
      rewardsRemaining, // Hard cap by global supply
      MAX_REDEEM_QUANTITY,
    )
    : 1
  const canRedeem =
    systemPowered &&
    effectiveRedeemTokens.length > 0 &&
    (isCampaignMode
      ? isConnected && hasRedeemCredits && redeemsRemaining > 0
      : hasRedeemCredits && (!!simulationScheme || isConnected) && selectedBurnTokens.length > 0)

  const doRedeem = useCallback(async () => {
    if (!canRedeem) return
    const rewardToken = effectiveRedeemTokens[0]
    const qty = Math.min(Math.max(1, redeemCount), maxRedeemable)
    setRedeemStatus('redeeming')
    const isSimulation = !isCampaignMode && !!simulationScheme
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
        addToDisplay('REDEEM ERROR')
        setRedeemStatus('')
      }
    } else if (isSimulation) {
      addToDisplay('[SIMULATION] REDEEMING REWARD...')
      addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`)
      setTimeout(() => {
        addToDisplay('REDEEM COMPLETE (MOCK)')
        finishRedeem()
      }, 1500)
    } else {
      addToDisplay('ERROR: MODE NOT SUPPORTED')
      setRedeemStatus('')
    }
  }, [canRedeem, redeemCount, maxRedeemable, effectiveRedeemTokens, isCampaignMode, simulationScheme, campaign, addToDisplay])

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
    queue(acc, () => {
      const short =
        userAddress.substring(0, 6) + '...' + userAddress.substring(userAddress.length - 4)
      addToDisplay(`WALLET: ${short}`)
    })

    acc += 1600
    queue(acc, () => {
      if (effectiveBurnTokens.length > 0) {
        addToDisplay(`${effectiveBurnTokens.length} TOKEN(S) AVAILABLE TO BURN`)
      } else {
        addToDisplay('NO MATCHING TOKENS IN WALLET FOR THIS CAMPAIGN')
      }
    })

    acc += 1600
    queue(acc, () =>
      addToDisplay('Select tokens on the burn panel.'),
    )

    acc += 1400
    queue(acc, () =>
      addToDisplay(
        [
          'READY...',
          'For guidance, type one option at the command prompt:',
          '- HELP - View all commands',
          '- TUTORIAL - Learn the basics quickly',
          '- STATUS - Check current session details',
        ].join('\n'),
      ),
    )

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
    effectiveBurnTokens,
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
    isButtonPressed,
    processStatus,
    displayLog,
    displayRef,
    controlDisplayBooted,
    burnDisplayBooted,
    redeemDisplayBooted,
    displayGlitch,
    selectedBurnTokens,
    burnSelectionPhase,
    setBurnSelectionPhase,
    toggleBurnToken,
    updateBurnTokenAmount,
    clearSelectedBurnTokens,
    resetToSelectMore,
    selectedRedeemToken,
    burnedDisplayPhase,
    simulationScheme,
    setSimulationScheme: setSimulationSchemeState,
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
    toggleSystemPower,
    startProcess,
    doRedeem,
    clearSimulation,
    connectWallet,
    isConnecting,
    error,
  }
}
