"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { TezosToolkit } from '@taquito/taquito'
import { BeaconWallet } from '@taquito/beacon-wallet'
import { NetworkType, BeaconEvent, getDAppClientInstance } from '@airgap/beacon-dapp'
import { Origin, Regions } from '@airgap/beacon-types'
import { getRpcUrl } from '@/lib/objkt-endpoint'
import { installBeaconWalletConnectNoiseGuard } from '@/lib/beacon-wc-noise'
import {
  clearWalletConnecting,
  clearWalletSession,
  hasWalletSession,
  isWalletConnecting,
  markWalletConnecting,
  markWalletSessionActive,
} from '@/lib/wallet-session'

/**
 * Some default Beacon Matrix hosts no longer resolve (beacon-server-{1..4}),
 * causing `ERR_NAME_NOT_RESOLVED` and "No server responded".
 *
 * Beacon merges custom `matrixNodes` with defaults per region. To fully avoid
 * dead defaults, override every region with a known-good relay list.
 */
const ACTIVE_BEACON_RELAYS = [
  'beacon-node-1.diamond.papers.tech',
  'beacon-node-1.sky.papers.tech',
  'beacon-node-2.sky.papers.tech',
  'beacon-node-1.hope.papers.tech',
  'beacon-node-1.hope-2.papers.tech',
  'beacon-node-1.hope-3.papers.tech',
  'beacon-node-1.hope-4.papers.tech',
  'beacon-node-1.hope-5.papers.tech',
]

const BEACON_MATRIX_NODES: Record<Regions, string[]> = {
  [Regions.EUROPE_EAST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.EUROPE_WEST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.NORTH_AMERICA_EAST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.NORTH_AMERICA_WEST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.CENTRAL_AMERICA]: [...ACTIVE_BEACON_RELAYS],
  [Regions.SOUTH_AMERICA]: [...ACTIVE_BEACON_RELAYS],
  [Regions.ASIA_EAST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.ASIA_WEST]: [...ACTIVE_BEACON_RELAYS],
  [Regions.AFRICA]: [...ACTIVE_BEACON_RELAYS],
  [Regions.AUSTRALIA]: [...ACTIVE_BEACON_RELAYS],
}

let sharedTezos: TezosToolkit | null = null
let sharedWallet: BeaconWallet | null = null
let sharedRpcUrl: string | null = null
let sharedAppOrigin: string | null = null
/** Avoid clearing Beacon twice on React Strict Mode remount before connect. */
let didClearStaleBeaconSession = false

/** Beacon default WC projectId (also overridable via env). */
const DEFAULT_WC_PROJECT_ID = '24469fd0a06df227b6e5f7dc7de0ff4f'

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
 * Build Beacon options the way production dApps (e.g. Objkt) do:
 * absolute appUrl + iconUrl so WalletConnect / deep links have a real origin.
 *
 * `getDAppClientInstance` ignores config after the first create unless `reset` is true —
 * always reset when we intentionally rebuild.
 */
function createBeaconWallet(rpcUrl: string): BeaconWallet {
  const origin = window.location.origin
  const projectId =
    process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || DEFAULT_WC_PROJECT_ID

  const options = {
    name: walletAppName(rpcUrl),
    description: 'Burn-to-Redeem campaigns on Tezos',
    appUrl: origin,
    iconUrl: `${origin}/tezos-logo.svg`,
    network: beaconNetwork(rpcUrl),
    featuredWallets: ['temple'],
    matrixNodes: BEACON_MATRIX_NODES,
    walletConnectOptions: { projectId },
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

/**
 * After Temple *extension* (or other non-WC) success, Beacon often still has an
 * open WalletConnect pairing proposal. Disconnect that transport so it cannot
 * later throw unhandled `Proposal expired`.
 */
async function abortOrphanWalletConnectTransport(wallet: BeaconWallet): Promise<void> {
  try {
    const account = await wallet.client.getActiveAccount()
    if (!account) return
    if (account.origin?.type === Origin.WALLETCONNECT) return

    const transport = (
      wallet.client as unknown as {
        walletConnectTransport?: { disconnect?: () => Promise<void> }
      }
    ).walletConnectTransport
    if (transport?.disconnect) {
      await transport.disconnect()
    }
  } catch (err) {
    console.warn('[beacon-wc] could not abort orphan WC transport:', err)
  }
}

async function waitForActiveAccount(
  wallet: BeaconWallet,
  timeoutMs: number,
  intervalMs: number = 250,
): Promise<string | null> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const account = await wallet.client.getActiveAccount()
      if (account?.address) return account.address
    } catch {
      // Ignore transient relay/storage reads during the wait window.
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs))
  }
  return null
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

  useEffect(() => installBeaconWalletConnectNoiseGuard(), [])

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
            // Accept accounts during connect handshake (mobile Temple return) or restored session.
            if (hasWalletSession() || isWalletConnecting()) {
              markWalletSessionActive()
              setUserAddress(account.address)
              setIsConnected(true)
              setIsConnecting(false)
              void abortOrphanWalletConnectTransport(walletInstance!)
            }
          }
        )

        // In-flight mobile connect — do not wipe Beacon pairing mid-handshake.
        if (isWalletConnecting()) {
          setIsConnecting(true)
          try {
            const activeAccount = await walletInstance.client.getActiveAccount()
            if (activeAccount) {
              markWalletSessionActive()
              setUserAddress(activeAccount.address)
              setIsConnected(true)
              setIsConnecting(false)
              void abortOrphanWalletConnectTransport(walletInstance)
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
            void abortOrphanWalletConnectTransport(walletInstance)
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

      // Best-effort transport bootstrap. Some relays may reject origins (CORS)
      // in production while extension pairing can still succeed.
      try {
        await wallet.client.init()
      } catch (initErr) {
        console.warn('Wallet transport init failed; continuing with permission request:', initErr)
      }

      await wallet.requestPermissions({ network: beaconNetwork(rpcUrl) as any })

      const activeAccount = await wallet.client.getActiveAccount()
      const userAddr = activeAccount?.address ?? (await wallet.getPKH())
      markWalletSessionActive()
      setUserAddress(userAddr)
      setIsConnected(true)
      // Extension path: kill orphan WC proposal so it cannot expire minutes later.
      void abortOrphanWalletConnectTransport(wallet)
    } catch (err: unknown) {
      console.error('Wallet connection error:', err)
      // Extension approval may have succeeded while relay polling fails.
      // If Beacon already has an active account, treat as connected.
      try {
        const activeAccount = await wallet.client.getActiveAccount()
        if (activeAccount?.address) {
          markWalletSessionActive()
          setUserAddress(activeAccount.address)
          setIsConnected(true)
          setError(null)
          void abortOrphanWalletConnectTransport(wallet)
          return
        }
      } catch (restoreErr) {
        console.warn('Could not restore active account after connect error:', restoreErr)
      }
      const msg = err instanceof Error ? err.message : String(err)
      const looksLikeRelayRace =
        /no server responded/i.test(msg) ||
        /network error/i.test(msg) ||
        /relayer|walletconnect/i.test(msg)

      if (looksLikeRelayRace) {
        // Temple extension can approve first while Beacon relay checks fail right after.
        // Keep the "connecting" flag briefly and wait for a late ACTIVE_ACCOUNT_SET.
        const recoveredAddress = await waitForActiveAccount(wallet, 5000)
        if (recoveredAddress) {
          markWalletSessionActive()
          setUserAddress(recoveredAddress)
          setIsConnected(true)
          setError(null)
          void abortOrphanWalletConnectTransport(wallet)
          return
        }
      }

      clearWalletConnecting()
      if (msg.includes('Proposal expired') || msg.includes('expired')) {
        setError('Connection expired. Close the wallet popup and try connecting again.')
      } else if (/no server responded/i.test(msg)) {
        setError(
          'Beacon relay timed out. Close the alert, hard-refresh the HTTPS tunnel tab, then CONNECT again and pick Temple (keep the browser tab open).'
        )
      } else if (/relayer|walletconnect/i.test(msg)) {
        setError(
          'WalletConnect relay failed. Check network, hard-refresh, and try CONNECT again.'
        )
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
