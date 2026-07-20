"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { BeaconWallet } from '@taquito/beacon-wallet'
import { NetworkType, BeaconEvent } from '@airgap/beacon-dapp'
import { Regions } from '@airgap/beacon-types'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import {
  clearWalletSession,
  hasWalletSession,
  markWalletSessionActive,
} from '@/lib/wallet-session'

let sharedTezos: TezosToolkit | null = null
let sharedWallet: BeaconWallet | null = null
let sharedRpcUrl: string | null = null

const DEFAULT_RPC = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
const BEACON_SELECTED_NODE_KEY = 'beacon:matrix-selected-node'
const OCTEZ_RELAYS = [
  'beacon-node-1.octez.io',
  'beacon-node-2.octez.io',
  'beacon-node-3.octez.io',
  'beacon-node-4.octez.io',
  'beacon-node-5.octez.io',
  'beacon-node-6.octez.io',
  'beacon-node-7.octez.io',
  'beacon-node-8.octez.io',
]
const OCTEZ_MATRIX_NODES: Partial<Record<Regions, string[]>> = {
  [Regions.EUROPE_WEST]: OCTEZ_RELAYS,
  [Regions.NORTH_AMERICA_EAST]: [],
  [Regions.NORTH_AMERICA_WEST]: [],
  [Regions.ASIA_EAST]: [],
  [Regions.AUSTRALIA]: [],
}

function clearStaleBeaconMatrixNode(): void {
  if (typeof window === 'undefined') return

  const selectedNode = localStorage.getItem(BEACON_SELECTED_NODE_KEY)
  if (!selectedNode) return

  let nodeHost = selectedNode.toLowerCase()
  try {
    nodeHost = new URL(selectedNode).hostname.toLowerCase()
  } catch {
    // Keep raw value if it's already a bare hostname.
  }

  if (!nodeHost.endsWith('.octez.io')) {
    localStorage.removeItem(BEACON_SELECTED_NODE_KEY)
  }
}

function isCustomNetwork(rpcUrl: string): boolean {
  return rpcUrl.includes('shadownet') || rpcUrl.includes('teztnets')
}

function networkName(rpcUrl: string): string {
  if (rpcUrl.includes('shadownet')) return 'shadownet'
  return 'custom'
}

/** App name per network so Beacon does not reuse connection from another network (e.g. mainnet). */
function walletAppName(rpcUrl: string): string {
  const base = 'Burn-to-Redeem App'
  if (rpcUrl.includes('shadownet')) return `${base} (Shadownet)`
  if (isCustomNetwork(rpcUrl)) return `${base} (Testnet)`
  return base
}

/** Beacon network config; pass it in constructor and requestPermissions. */
function beaconNetwork(rpcUrl: string) {
  return isCustomNetwork(rpcUrl)
    ? { type: NetworkType.CUSTOM as const, name: networkName(rpcUrl), rpcUrl }
    : { type: NetworkType.MAINNET as const }
}

async function clearBeaconAccount(wallet: BeaconWallet): Promise<void> {
  try {
    await wallet.clearActiveAccount()
  } catch (err) {
    console.warn('Could not clear Beacon account:', err)
  }
}

export interface NFTToken {
  id: string
  name: string
  image: string
  /** Ordered image URL fallbacks (objkt CDN, IPFS gateways, placeholder). */
  imageCandidates?: string[]
  /** Editions owned by the user (campaign mode). */
  quantity?: number
  /** Total token editions. */
  supply?: number
  /** Collection name. */
  collectionName?: string | null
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
    throw new Error('useTezos must be used within a TezosProvider')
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
          // Follow Taquito curated relays: octez.io in EUROPE_WEST, empty non-EU regions.
          clearStaleBeaconMatrixNode()
          walletInstance = new BeaconWallet({
            name: walletAppName(rpcUrl),
            network: beaconNetwork(rpcUrl) as any,
            matrixNodes: OCTEZ_MATRIX_NODES as any,
          })
          tezosInstance.setWalletProvider(walletInstance)
          sharedTezos = tezosInstance
          sharedWallet = walletInstance
          sharedRpcUrl = rpcUrl
        }
        setTezos(tezosInstance)
        setWallet(walletInstance)

        // Required subscription since Beacon 4.2: react to account change/disconnect
        await walletInstance.client.subscribeToEvent(
          BeaconEvent.ACTIVE_ACCOUNT_SET,
          (account) => {
            if (!account) {
              setUserAddress(null)
              setIsConnected(false)
              return
            }
            if (hasWalletSession()) {
              markWalletSessionActive()
              setUserAddress(account.address)
              setIsConnected(true)
            }
          }
        )

        if (!hasWalletSession()) {
          await clearBeaconAccount(walletInstance)
          setUserAddress(null)
          setIsConnected(false)
          return
        }

        try {
          const activeAccount = await walletInstance.client.getActiveAccount()
          if (activeAccount) {
            setUserAddress(activeAccount.address)
            setIsConnected(true)
          }
        } catch (initErr) {
          console.warn('Could not restore active account:', initErr)
          clearWalletSession()
          await clearBeaconAccount(walletInstance)
          setUserAddress(null)
          setIsConnected(false)
        }
      } catch (err) {
        console.error('Error initializing Tezos:', err)
        setError('Failed to initialize Tezos connection')
      }
    }
    initTezos()
  }, [rpcUrl])

  const connectWallet = async () => {
    if (!wallet || !tezos) {
      setError('Tezos not initialized')
      return
    }

    try {
      setIsConnecting(true)
      setError(null)

      await wallet.requestPermissions({ network: beaconNetwork(rpcUrl) as any })

      const userAddr = await wallet.getPKH()
      markWalletSessionActive()
      setUserAddress(userAddr)
      setIsConnected(true)
    } catch (err: unknown) {
      console.error('Wallet connection error:', err)
      const msg = err instanceof Error ? err.message : String(err)
      if (/aborted|rejected|closed/i.test(msg)) {
        setError('Wallet connection was cancelled.')
      } else {
        setError('Failed to connect wallet. Please try again.')
      }
    } finally {
      setIsConnecting(false)
    }
  }

  const disconnectWallet = async () => {
    if (!wallet) return

    try {
      clearWalletSession()
      await wallet.clearActiveAccount()
      setUserAddress(null)
      setIsConnected(false)
    } catch (err) {
      console.error('Wallet disconnect error:', err)
      setError('Failed to disconnect wallet')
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
