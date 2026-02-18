"use client"

import { useState, useEffect, useRef, useCallback } from 'react'
import { useTezos, type NFTToken } from '@/context/tezos-context'
import { getSimulationScheme, clearSimulationScheme, type SimulationScheme } from '@/lib/simulation-scheme'
import { applyTextGlitch as applyTextGlitchUtil } from '@/lib/glitch-utils'
import type { CampaignProps } from '@/lib/burn-redeem-types'

const EXAMPLE_NFTS: NFTToken[] = [
  { id: '1', name: 'Tezos Collectible #1', image: 'https://placekitten.com/400/400?image=1' },
  { id: '2', name: 'Tezos Art Token #2', image: 'https://placekitten.com/400/400?image=2' },
  { id: '3', name: 'Tezos Burn Special #3', image: 'https://placekitten.com/400/400?image=3' },
]

export type DisplayLogItem = { text: string; isTyping: boolean; isComplete: boolean }
export type BurnedDisplayPhase = 'idle' | 'fragmenting' | 'gone'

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

  const [controlDisplayBooted, setControlDisplayBooted] = useState(false)
  const [burnDisplayBooted, setBurnDisplayBooted] = useState(false)
  const [redeemDisplayBooted, setRedeemDisplayBooted] = useState(false)
  const [displayGlitch, setDisplayGlitch] = useState(false)
  const [selectedBurnToken, setSelectedBurnToken] = useState<NFTToken | null>(null)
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

  const clearSimulation = useCallback(() => {
    clearSimulationScheme()
    setSimulationSchemeState(null)
  }, [])

  const isCampaignMode = !!campaign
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
    setSelectedBurnToken(null)
    setSelectedRedeemToken(null)
    setBurnedDisplayPhase('idle')
    setDisplayLog([])
    if (isConnected) disconnectWallet()
  }, [isConnected, disconnectWallet])

  const addToDisplay = useCallback((message: string) => {
    if (!message || !controlDisplayBootedRef.current) return
      setDisplayGlitch(false)
      const messages = message.split('\n')
      messages.forEach((line, index) => {
        setTimeout(() => {
          if (typeof window !== 'undefined' && systemPowered) {
            try {
              const beep = new Audio(
                'data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU'
              )
              beep.volume = 0.05
              beep.play().catch(() => {})
            } catch {
              // ignore
            }
          }
          setDisplayLog(prev => {
            const newLogs = [...prev, { text: line, isTyping: true, isComplete: false }]
            return newLogs.length > 20 ? newLogs.slice(-20) : newLogs
          })
          const typingTime = Math.min(Math.max(line.length * 40, 500), 2500)
          setTimeout(() => {
            setDisplayLog(prev =>
              prev.map(item =>
                item.text === line && item.isTyping
                  ? { ...item, isTyping: false, isComplete: true }
                  : item
              )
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
        }, index * 800)
      })
  }, [systemPowered])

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
        addToDisplay('INICIANDO SISTEMA...')
        scheduleBoot(() => {
          if (!isBootingRef.current) return
          addToDisplay('VERIFICANDO HARDWARE...')
          scheduleBoot(() => {
            if (!isBootingRef.current) return
            addToDisplay('OK')
            scheduleBoot(() => {
              if (!isBootingRef.current) return
              addToDisplay('CARREGANDO MÓDULOS...')
              scheduleBoot(() => {
                if (!isBootingRef.current) return
                addToDisplay('MÓDULO DE CONTROLE: OK')
                scheduleBoot(() => {
                  if (!isBootingRef.current) return
                  setControlDisplayBooted(true)
                  controlDisplayBootedRef.current = true
                  addToDisplay('SISTEMA DE CONTROLE PRONTO')
                  scheduleBoot(() => {
                    if (!isBootingRef.current) return
                    setBurnDisplayBooted(true)
                    scheduleBoot(() => {
                      if (!isBootingRef.current) return
                      setRedeemDisplayBooted(true)
                      if (!isConnected) {
                        addToDisplay('INICIALIZANDO CONEXÃO...')
                        scheduleBoot(() => {
                          if (!isBootingRef.current) return
                          addToDisplay('DETECTANDO CARTEIRAS...')
                          scheduleBoot(() => {
                            if (!isBootingRef.current) return
                            addToDisplay('SOLICITANDO AUTORIZAÇÃO...')
                            scheduleBoot(() => {
                              if (!isBootingRef.current) return
                              addToDisplay('AVISO: PROCESSO DE QUEIMA IRREVERSÍVEL')
                              scheduleBoot(() => {
                                if (!isBootingRef.current) return
                                connectWallet().catch(() => {
                                  if (isBootingRef.current) addToDisplay('FALHA NA CONEXÃO COM WALLET')
                                })
                              }, 1500)
                            }, 1000)
                          }, 1000)
                        }, 1000)
                      } else {
                        scheduleBoot(() => {
                          if (!isBootingRef.current) return
                          addToDisplay('WALLET JÁ CONECTADA')
                          scheduleBoot(() => {
                            if (!isBootingRef.current) return
                            addToDisplay('SISTEMA OPERACIONAL')
                            scheduleBoot(() => {
                              if (!isBootingRef.current) return
                              addToDisplay('AGUARDANDO TOKEN...')
                            }, 800)
                          }, 800)
                        }, 800)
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
    if (!systemPowered || !selectedBurnToken) {
      addToDisplay('ERRO: SISTEMA NÃO ESTÁ PRONTO')
      return
    }
    const isSimulation = !isCampaignMode && !!simulationScheme
    if (!isSimulation && !isConnected) {
      addToDisplay('ERRO: CONECTE A WALLET')
      return
    }
    setProcessStatus('burning')
    setSevereGlitchMode(true)
    setDisplayFlicker(true)
    setDisplayShake(true)
    setDisplayOffset(true)
    if (isSimulation) addToDisplay('[SIMULAÇÃO] INICIANDO PROCESSO DE QUEIMA...')
    else addToDisplay('INICIANDO PROCESSO DE QUEIMA...')

    const scheduleBurn = (cb: () => void, ms: number) => {
      const id = setTimeout(cb, ms)
      burnTimeoutsRef.current.push(id)
    }

    const tokenId = selectedBurnToken.id
    scheduleBurn(() => {
      addToDisplay(`TOKEN: #${tokenId}`)
      scheduleBurn(() => {
        addToDisplay('PREPARANDO TRANSAÇÃO...')
        try {
          scheduleBurn(() => {
            if (isSimulation) {
              addToDisplay('SIMULAÇÃO: TRANSAÇÃO MOCK')
            } else {
              addToDisplay('SOLICITANDO ASSINATURA NA CARTEIRA...')
              addToDisplay('CONFIRME NA WALLET PARA QUEIMAR')
            }
            scheduleBurn(() => {
              if (!isSimulation) addToDisplay('AGUARDANDO CONFIRMAÇÃO NA WALLET')
              scheduleBurn(async () => {
                try {
                  if (isCampaignMode && campaign?.onBurn) {
                    await campaign.onBurn(tokenId)
                  } else if (!isSimulation) {
                    addToDisplay('ERRO: MODO NÃO SUPORTADO')
                    throw new Error('No burn handler available')
                  }
                  addToDisplay('ASSINATURA CONFIRMADA!')
                  scheduleBurn(() => {
                    addToDisplay('TRANSMITINDO TRANSAÇÃO...')
                    scheduleBurn(() => {
                      addToDisplay('AGUARDANDO CONFIRMAÇÃO...')
                      setDisplayGlitch(true)
                      scheduleBurn(() => {
                        addToDisplay('TRANSAÇÃO CONFIRMADA!')
                        setDisplayGlitch(false)
                        scheduleBurn(() => {
                          addToDisplay('QUEIMA CONCLUÍDA!')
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
                            addToDisplay('RECEBENDO RECOMPENSA...')
                            setDisplayOffset(false)
                            scheduleBurn(() => {
                              addToDisplay('PROCESSO FINALIZADO')
                              scheduleBurn(() => {
                                addToDisplay('AGUARDANDO COMANDO')
                                setSevereGlitchMode(false)
                                setDisplayFlicker(false)
                                setProcessStatus('')
                              }, 1000)
                            }, 1000)
                          }, 1000)
                        }, 1000)
                      }, 2000)
                    }, 1000)
                  }, 1000)
                } catch (err) {
                  console.error('Transaction error:', err)
                  addToDisplay('ERRO: FALHA NO PROCESSO')
                  scheduleBurn(() => {
                    addToDisplay('TRANSAÇÃO CANCELADA')
                    scheduleBurn(() => {
                      addToDisplay('AGUARDANDO COMANDO')
                      setOverlayCrescendo(false)
                      setSevereGlitchMode(false)
                      setDisplayFlicker(false)
                      setDisplayShake(false)
                      setDisplayOffset(false)
                      setProcessStatus('')
                    }, 1000)
                  }, 1000)
                }
              }, 1000)
            }, 1000)
          }, 1000)
        } catch (err) {
          console.error('Preparation error:', err)
          addToDisplay('ERRO: FALHA NA PREPARAÇÃO')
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
    selectedBurnToken,
    isCampaignMode,
    simulationScheme,
    isConnected,
    campaign,
    addToDisplay,
  ])

  const hasRedeemCredits = isCampaignMode ? (campaign?.redeemCredits ?? 0) > 0 : true
  const canRedeem =
    systemPowered &&
    effectiveRedeemTokens.length > 0 &&
    (isCampaignMode
      ? isConnected && hasRedeemCredits
      : hasRedeemCredits && (!!simulationScheme || isConnected) && !!selectedBurnToken)

  const doRedeem = useCallback(async () => {
    if (!canRedeem) return
    const rewardToken = effectiveRedeemTokens[0]
    setRedeemStatus('redeeming')
    const isSimulation = !isCampaignMode && !!simulationScheme
    const shutdownAfterRedeem = () => {
      addToDisplay('SISTEMA ENCERRADO')
      setTimeout(() => {
        controlDisplayBootedRef.current = false
        setSystemPowered(false)
        if (isConnected) disconnectWallet()
        setControlDisplayBooted(false)
        setBurnDisplayBooted(false)
        setRedeemDisplayBooted(false)
        setSelectedBurnToken(null)
        setSelectedRedeemToken(null)
        setBurnedDisplayPhase('idle')
        setDisplayLog([])
        setRedeemStatus('')
        campaign?.onRefresh?.()
      }, 1500)
    }
    if (isCampaignMode && campaign?.onRedeem) {
      try {
        addToDisplay('INICIANDO RESGATE...')
        addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`)
        await campaign.onRedeem()
        addToDisplay('RESGATE CONFIRMADO!')
        shutdownAfterRedeem()
      } catch (err) {
        console.error(err)
        addToDisplay('ERRO NO RESGATE')
        setRedeemStatus('')
      }
    } else if (isSimulation) {
      addToDisplay('[SIMULAÇÃO] RESGATANDO RECOMPENSA...')
      addToDisplay(`TOKEN #${rewardToken.id}: ${rewardToken.name}`)
      setTimeout(() => {
        addToDisplay('RESGATE CONCLUÍDO (MOCK)')
        setRedeemStatus('')
        shutdownAfterRedeem()
      }, 1500)
    } else {
      addToDisplay('ERRO: MODO NÃO SUPORTADO')
      setRedeemStatus('')
    }
  }, [canRedeem, effectiveRedeemTokens, isCampaignMode, simulationScheme, campaign, addToDisplay, isConnected, disconnectWallet])

  useEffect(() => {
    if (!systemPowered) return
    if (isConnecting) {
      addToDisplay('SOLICITANDO CONEXÃO...')
    } else if (isConnected && userAddress) {
      addToDisplay('CONEXÃO ESTABELECIDA')
      setTimeout(() => {
        const addressShort = userAddress.substring(0, 6) + '...' + userAddress.substring(userAddress.length - 4)
        addToDisplay('WALLET: ' + addressShort)
        setTimeout(() => {
          addToDisplay('VERIFICANDO TOKENS...')
          setTimeout(() => {
            if (effectiveBurnTokens.length > 0) {
              addToDisplay(`${effectiveBurnTokens.length} TOKENS DISPONÍVEIS`)
            } else {
              addToDisplay('NENHUM TOKEN DISPONÍVEL')
            }
            if (isCampaignMode && campaign) {
              addToDisplay(`CAMPANHA #${campaign.campaignId}`)
              if (campaign.redeemCredits > 0) {
                addToDisplay(`CRÉDITOS DE RESGATE: ${campaign.redeemCredits}`)
              }
            }
            setTimeout(() => {
              addToDisplay('SISTEMA OPERACIONAL')
              setTimeout(() => addToDisplay('AGUARDANDO COMANDO'), 800)
            }, 800)
          }, 1000)
        }, 800)
      }, 800)
    } else if (error) {
      addToDisplay(`ERRO: ${error}`)
    }
  }, [isConnected, isConnecting, userAddress, error, systemPowered, effectiveBurnTokens, isCampaignMode, campaign, addToDisplay])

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
    selectedBurnToken,
    setSelectedBurnToken,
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
    isCampaignMode,
    effectiveBurnTokens,
    effectiveRedeemTokens,
    hasRedeemCredits,
    canRedeem,
    userAddress,
    isConnected,
    applyTextGlitch,
    addToDisplay,
    toggleSystemPower,
    startProcess,
    doRedeem,
    clearSimulation,
  }
}
