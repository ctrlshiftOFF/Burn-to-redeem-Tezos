"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { BeaconWallet } from '@taquito/beacon-wallet'
import { NetworkType, BeaconEvent, getDAppClientInstance } from '@airgap/beacon-dapp'
import { PostMessageTransport } from '@airgap/beacon-transport-postmessage'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import {
  clearWalletConnecting,
  clearWalletSession,
  hasWalletSession,
  isWalletConnecting,
  markWalletConnecting,
  markWalletSessionActive,
} from '@/lib/wallet-session'

let sharedTezos: TezosToolkit | null = null
let sharedWallet: BeaconWallet | null = null
let sharedRpcUrl: string | null = null
let sharedAppOrigin: string | null = null
/** Avoid clearing Beacon twice on React Strict Mode remount before connect. */
let didClearStaleBeaconSession = false

const DEFAULT_RPC = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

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

/**
 * Desktop extension-only Beacon options.
 *
 * WalletConnect / Matrix mobile pairing is intentionally disabled while we
 * stabilize desktop Temple extension connect. Mobile UI shell stays; mobile
 * wallet deep-link is out of scope until re-enabled.
 *
 * `getDAppClientInstance` ignores config after the first create unless `reset` is true —
 * always reset when we intentionally rebuild.
 */
function createBeaconWallet(rpcUrl: string): BeaconWallet {
  const origin = window.location.origin

  const options = {
    name: walletAppName(rpcUrl),
    description: 'Burn-to-Redeem campaigns on Tezos',
    appUrl: origin,
    iconUrl: `${origin}/tezos-logo.svg`,
    network: beaconNetwork(rpcUrl),
    featuredWallets: ['temple'],
  }

  getDAppClientInstance(options as any, true)
  return new BeaconWallet(options as any)
}

async function clearBeaconAccount(wallet: BeaconWallet): Promise<void> {
  try {
    await wallet.clearActiveAccount()
  } catch (err) {
    console.warn('Could not clear Beacon account:', err)
  }
}

interface BeaconClientWithPostMessage {
  initInternalTransports: () => Promise<void>
  init: (transport?: unknown, displayQRCode?: boolean) => Promise<unknown>
  postMessageTransport?: unknown
}

/**
 * Bind Beacon to the browser-extension transport only.
 * Avoids Matrix / WalletConnect racing in parallel with Temple PostMessage.
 */
async function initExtensionTransportOnly(wallet: BeaconWallet): Promise<void> {
  const availableExtensions = await PostMessageTransport.getAvailableExtensions()
  if (!availableExtensions?.length) {
    throw new Error('NO_BROWSER_EXTENSION')
  }

  const client = wallet.client as unknown as BeaconClientWithPostMessage
  await client.initInternalTransports()
  if (!client.postMessageTransport) {
    throw new Error('NO_BROWSER_EXTENSION')
  }

  await client.init(client.postMessageTransport)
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
        const origin = window.location.origin
        let tezosInstance = sharedTezos
        let walletInstance = sharedWallet
        const needsNewWallet =
          !walletInstance || sharedRpcUrl !== rpcUrl || sharedAppOrigin !== origin

        if (needsNewWallet) {
          tezosInstance = new TezosToolkit(rpcUrl)
          walletInstance = createBeaconWallet(rpcUrl)
          tezosInstance.setWalletProvider(walletInstance)
          sharedTezos = tezosInstance
          sharedWallet = walletInstance
          sharedRpcUrl = rpcUrl
          sharedAppOrigin = origin
          didClearStaleBeaconSession = false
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
            if (hasWalletSession() || isWalletConnecting()) {
              markWalletSessionActive()
              setUserAddress(account.address)
              setIsConnected(true)
              setIsConnecting(false)
            }
          }
        )

        // In-flight connect — do not wipe Beacon pairing mid-handshake (Strict Mode remount).
        if (isWalletConnecting()) {
          setIsConnecting(true)
          try {
            const activeAccount = await walletInstance.client.getActiveAccount()
            if (activeAccount) {
              markWalletSessionActive()
              setUserAddress(activeAccount.address)
              setIsConnected(true)
              setIsConnecting(false)
            }
          } catch (initErr) {
            console.warn('Could not restore account while connecting:', initErr)
          }
          return
        }

        // Fresh tab visit: drop Beacon's persisted account once (not on every remount).
        if (!hasWalletSession()) {
          if (!didClearStaleBeaconSession) {
            didClearStaleBeaconSession = true
            await clearBeaconAccount(walletInstance)
          }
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
      markWalletConnecting()

      // Extension-only: do not start Matrix / WalletConnect in parallel.
      await initExtensionTransportOnly(wallet)
      await wallet.requestPermissions({ network: beaconNetwork(rpcUrl) as any })

      const activeAccount = await wallet.client.getActiveAccount()
      const userAddr = activeAccount?.address ?? (await wallet.getPKH())
      markWalletSessionActive()
      setUserAddress(userAddr)
      setIsConnected(true)
    } catch (err: unknown) {
      console.error('Wallet connection error:', err)
      // Extension approval may still land after a timed-out Beacon UI path.
      try {
        const activeAccount = await wallet.client.getActiveAccount()
        if (activeAccount?.address) {
          markWalletSessionActive()
          setUserAddress(activeAccount.address)
          setIsConnected(true)
          setError(null)
          return
        }
      } catch (restoreErr) {
        console.warn('Could not restore active account after connect error:', restoreErr)
      }
      const msg = err instanceof Error ? err.message : String(err)
      clearWalletConnecting()
      if (msg.includes('NO_BROWSER_EXTENSION')) {
        setError(
          'Browser extension wallet required (e.g. Temple). Mobile WalletConnect is temporarily disabled.'
        )
      } else if (msg.includes('Proposal expired') || msg.includes('expired')) {
        setError('Connection expired. Close the wallet popup and try connecting again.')
      } else if (/aborted|rejected|closed/i.test(msg)) {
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
