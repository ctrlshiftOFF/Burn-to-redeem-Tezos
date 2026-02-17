"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { BeaconWallet } from '@taquito/beacon-wallet'
import { NetworkType, BeaconEvent } from '@airgap/beacon-sdk'

let sharedTezos: TezosToolkit | null = null
let sharedWallet: BeaconWallet | null = null
let sharedRpcUrl: string | null = null

const DEFAULT_RPC = process.env.NEXT_PUBLIC_TEZOS_RPC_URL ?? 'https://mainnet.api.tez.ie'

function isCustomNetwork(rpcUrl: string): boolean {
  return rpcUrl.includes('shadownet') || rpcUrl.includes('teztnets')
}

function networkName(rpcUrl: string): string {
  if (rpcUrl.includes('shadownet')) return 'shadownet'
  return 'custom'
}

/** Nome do app por rede para que o Beacon não reutilize conexão de outra rede (ex. mainnet). */
function walletAppName(rpcUrl: string): string {
  const base = 'Burn-to-Redeem App'
  if (rpcUrl.includes('shadownet')) return `${base} (Shadownet)`
  if (isCustomNetwork(rpcUrl)) return `${base} (Testnet)`
  return base
}

/** Config de rede para o Beacon: deve ser passada no construtor e no requestPermissions. */
function beaconNetwork(rpcUrl: string) {
  return isCustomNetwork(rpcUrl)
    ? { type: NetworkType.CUSTOM as const, name: networkName(rpcUrl), rpcUrl }
    : { type: NetworkType.MAINNET as const }
}

export interface NFTToken {
  id: string
  name: string
  image: string
}

interface TezosContextType {
  tezos: TezosToolkit | null
  wallet: BeaconWallet | null
  userAddress: string | null
  isConnected: boolean
  isConnecting: boolean
  connectWallet: () => Promise<void>
  disconnectWallet: () => Promise<void>
  error: string | null
}

interface TezosProviderProps {
  children: ReactNode
  rpcUrl?: string
}

const TezosContext = createContext<TezosContextType | null>(null)

export function useTezos() {
  const context = useContext(TezosContext)
  if (!context) {
    throw new Error('useTezos deve ser usado dentro de um TezosProvider')
  }
  return context
}

export function TezosProvider({
  children,
  rpcUrl = DEFAULT_RPC,
}: TezosProviderProps) {
  const [tezos, setTezos] = useState<TezosToolkit | null>(null)
  const [wallet, setWallet] = useState<BeaconWallet | null>(null)
  const [userAddress, setUserAddress] = useState<string | null>(null)
  const [isConnected, setIsConnected] = useState<boolean>(false)
  const [isConnecting, setIsConnecting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const initTezos = async () => {
      try {
        let tezosInstance = sharedTezos
        let walletInstance = sharedWallet
        if (!walletInstance || sharedRpcUrl !== rpcUrl) {
          tezosInstance = new TezosToolkit(rpcUrl)
          walletInstance = new BeaconWallet({
            name: walletAppName(rpcUrl),
            network: beaconNetwork(rpcUrl),
          })
          tezosInstance.setWalletProvider(walletInstance)
          sharedTezos = tezosInstance
          sharedWallet = walletInstance
          sharedRpcUrl = rpcUrl
        }
        setTezos(tezosInstance)
        setWallet(walletInstance)

        // Subscrição obrigatória desde Beacon 4.2: reagir a troca/desconexão de conta
        await walletInstance.client.subscribeToEvent(
          BeaconEvent.ACTIVE_ACCOUNT_SET,
          (account) => {
            setUserAddress(account?.address ?? null)
            setIsConnected(!!account)
          }
        )

        // Estado inicial: conta já conectada ao carregar a página
        const activeAccount = await walletInstance.client.getActiveAccount()
        if (activeAccount) {
          setUserAddress(activeAccount.address)
          setIsConnected(true)
        }
      } catch (err) {
        console.error("Erro ao inicializar Tezos:", err)
        setError("Falha ao inicializar a conexão com Tezos")
      }
    }
    initTezos()
  }, [rpcUrl])

  const connectWallet = async () => {
    if (!wallet || !tezos) {
      setError("Tezos não inicializado")
      return
    }

    try {
      setIsConnecting(true)
      setError(null)
      await wallet.requestPermissions({ network: beaconNetwork(rpcUrl) })

      const userAddr = await wallet.getPKH()
      setUserAddress(userAddr)
      setIsConnected(true)
    } catch (err) {
      console.error("Erro ao conectar wallet:", err)
      setError("Falha ao conectar com a wallet")
    } finally {
      setIsConnecting(false)
    }
  }

  const disconnectWallet = async () => {
    if (!wallet) return

    try {
      await wallet.clearActiveAccount()
      setUserAddress(null)
      setIsConnected(false)
    } catch (err) {
      console.error("Erro ao desconectar wallet:", err)
      setError("Falha ao desconectar wallet")
    }
  }

  const value = {
    tezos,
    wallet,
    userAddress,
    isConnected,
    isConnecting,
    connectWallet,
    disconnectWallet,
    error,
  }

  return <TezosContext.Provider value={value}>{children}</TezosContext.Provider>
}
