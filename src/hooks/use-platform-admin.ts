'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTezos } from '@/context/tezos-context'
import {
  FACTORY_ADDRESS,
  getFactoryWallets,
  type FactoryWallets,
} from '@/lib/factory'

interface UsePlatformAdminResult {
  wallets: FactoryWallets | null
  isAdmin: boolean
  isPendingAdmin: boolean
  loading: boolean
  error: string | null
  reload: () => Promise<void>
}

export function usePlatformAdmin(): UsePlatformAdminResult {
  const { tezos, userAddress, isConnected } = useTezos()
  const [wallets, setWallets] = useState<FactoryWallets | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!tezos) {
      setWallets(null)
      setLoading(false)
      return
    }
    if (!FACTORY_ADDRESS) {
      setWallets(null)
      setError('Factory address not configured (NEXT_PUBLIC_FACTORY_ADDRESS)')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const next = await getFactoryWallets(tezos)
      setWallets(next)
    } catch (err: unknown) {
      setWallets(null)
      setError(err instanceof Error ? err.message : 'Failed to load factory admin data')
    } finally {
      setLoading(false)
    }
  }, [tezos])

  useEffect(() => {
    reload()
  }, [reload])

  const isAdmin =
    isConnected &&
    userAddress != null &&
    wallets != null &&
    userAddress === wallets.platformWallet

  const isPendingAdmin =
    isConnected &&
    userAddress != null &&
    wallets?.pendingAdmin != null &&
    userAddress === wallets.pendingAdmin

  return { wallets, isAdmin, isPendingAdmin, loading, error, reload }
}
