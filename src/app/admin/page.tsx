'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useTezos } from '@/context/tezos-context'
import { usePlatformAdmin } from '@/hooks/use-platform-admin'
import { AdminCampaignsTab, type CampaignFilter } from '@/components/admin/admin-campaigns-tab'
import { AdminOverviewTab } from '@/components/admin/admin-overview-tab'
import { AdminRankingTab } from '@/components/admin/admin-ranking-tab'
import { AdminSettingsTab } from '@/components/admin/admin-settings-tab'
import {
  AdminBackLink,
  AdminButtonPrimary,
  AdminErrorBanner,
  AdminGateCard,
  AdminLoadingState,
  adminCard,
  adminHint,
  adminPageBg,
  truncateAddress,
} from '@/components/admin/admin-ui'
import { isCampaignClosed, GRACE_PERIOD_SECONDS } from '@/lib/campaign-lifecycle'
import { TEZ_SIGN, tezInputToMutez } from '@/lib/format-tez'
import { isValidKt1Address, isValidTezosAddress } from '@/lib/tezos-address'
import {
  FACTORY_ADDRESS,
  getPlatformFee,
  getNextCampaignId,
  getContractBalance,
  getCampaigns,
  getRedeemFeeSplit,
  getRedeemFeeDefault,
  getRedeemMinFeeSplit,
  getRedeemPlatformSurcharge,
  getMaxCreateBurnItems,
  getMaxBurnBatchItems,
  getMaxRedeemQuantity,
  getGracePeriod,
  MAX_BURN_ITEMS_HARD_CAP,
  MAX_REDEEM_QUANTITY_HARD_CAP,
  GRACE_PERIOD_MIN_DAYS,
  GRACE_PERIOD_MAX_DAYS,
  gracePeriodDaysToSeconds,
  setPlatformFee,
  proposePlatformWallet,
  acceptPlatformWallet,
  setCommunityWallet,
  setRedeemFeeSplit,
  setRedeemFeeDefault,
  setRedeemMinFeeSplit,
  setRedeemPlatformSurcharge,
  setMaxCreateBurnItems,
  setMaxBurnBatchItems,
  setMaxRedeemQuantity,
  setGracePeriod,
  recoverTez,
  recoverTokens,
  type CampaignData,
} from '@/lib/factory'

type TabId = 'overview' | 'campaigns' | 'ranking' | 'settings'

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'campaigns', label: 'Campaigns' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'settings', label: 'Settings' },
]

function parsePercentToPerThousand(
  input: string,
  label: string,
  maxPercent: number = 100,
): { value: number | null; error: string | null } {
  const percent = Number(input)
  if (!Number.isFinite(percent))
    return { value: null, error: `${label} must be a number between 0 and ${maxPercent}` }
  if (percent < 0 || percent > maxPercent)
    return { value: null, error: `${label} must be between 0 and ${maxPercent}` }

  const perThousand = Math.round(percent * 10)
  if (Math.abs(percent * 10 - perThousand) > Number.EPSILON)
    return { value: null, error: `${label} supports up to one decimal place (0.1%)` }

  return { value: perThousand, error: null }
}

function parseNatInt(
  input: number,
  label: string,
  options: { allowZero: boolean },
): { value: number | null; error: string | null } {
  if (!Number.isFinite(input) || !Number.isInteger(input))
    return { value: null, error: `${label} must be an integer` }

  if (options.allowZero) {
    if (input < 0) return { value: null, error: `${label} must be 0 or greater` }
    return { value: input, error: null }
  }

  if (input <= 0) return { value: null, error: `${label} must be greater than 0` }
  return { value: input, error: null }
}

interface DashboardLayoutProps {
  activeTab: TabId
  onTab: (tab: TabId) => void
  error: string | null
  loading: boolean
  userAddress: string | null
  children: React.ReactNode
}

function DashboardLayout({
  activeTab,
  onTab,
  error,
  loading,
  userAddress,
  children,
}: DashboardLayoutProps) {
  return (
    <div className={`${adminPageBg} flex h-screen overflow-hidden`}>
      <aside className="flex h-full w-56 shrink-0 flex-col border-r border-[#65ff63]/20 bg-black/45 backdrop-blur-sm">
        <div className="shrink-0 px-4 py-4 border-b border-[#65ff63]/20">
          <h1 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#65ff63]">
            Admin
          </h1>
          <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            Factory dashboard
          </p>
          {userAddress && (
            <p
              className="mt-2 text-[11px] text-[#65ff63] font-mono break-all"
              title={userAddress}
            >
              {truncateAddress(userAddress, 6, 6)}
            </p>
          )}
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTab(id)}
              className={`text-left px-3 py-2.5 border text-sm font-semibold uppercase tracking-wide transition-colors ${
                activeTab === id
                  ? 'border-[#65ff63]/60 bg-[#65ff63]/10 text-[#65ff63]'
                  : 'border-transparent text-zinc-400 hover:border-[#65ff63]/30 hover:bg-[#65ff63]/5 hover:text-[#65ff63]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="shrink-0 p-3 border-t border-[#65ff63]/20">
          <Link
            href="/"
            className="block text-sm font-medium text-zinc-400 hover:text-[#65ff63] transition-colors"
          >
            ← Back to home
          </Link>
        </div>
      </aside>
      <main className="flex-1 min-w-0 overflow-auto bg-black">
        <div className="p-6 lg:p-8 max-w-6xl">
          {error && <AdminErrorBanner message={error} />}
          {loading ? <AdminLoadingState message="Loading factory data…" /> : children}
        </div>
      </main>
    </div>
  )
}

function AcceptAdminScreen({
  pendingAddress,
  loading,
  error,
  onAccept,
}: {
  pendingAddress: string
  loading: boolean
  error: string | null
  onAccept: () => void
}) {
  return (
    <AdminGateCard
      title="Accept admin transfer"
      footer={<AdminBackLink />}
    >
      <p className={`text-[11px] leading-snug ${adminHint}`}>
        You have been proposed as the new platform admin. Accept to complete the
        two-step transfer.
      </p>
      <div className={`${adminCard} px-3 py-3 font-mono text-xs text-[#b8ffc0] break-all border-[#4ade80]/40`}>
        {pendingAddress}
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <AdminButtonPrimary onClick={onAccept} disabled={loading} className="w-full">
        {loading ? 'Opening wallet…' : 'Accept admin role'}
      </AdminButtonPrimary>
    </AdminGateCard>
  )
}

export default function AdminPage() {
  const { tezos, userAddress, isConnected, connectWallet } = useTezos()
  const {
    wallets: factoryWallets,
    isAdmin,
    isPendingAdmin,
    loading: authLoading,
    error: authError,
    reload: reloadAuth,
  } = usePlatformAdmin()

  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [campaignFilter, setCampaignFilter] = useState<CampaignFilter>('all')
  const [platformFee, setPlatformFeeState] = useState<number | null>(null)
  const [contractBalance, setContractBalanceState] = useState<number | null>(null)
  const [nextCampaignId, setNextCampaignIdState] = useState<number | null>(null)
  const [campaigns, setCampaigns] = useState<{ campaignId: number; data: CampaignData }[]>([])
  const [redeemFeeSplit, setRedeemFeeSplitState] = useState<{
    community: number
    creator: number
    platform: number
  } | null>(null)
  const [redeemFeeDefault, setRedeemFeeDefaultState] = useState<number | null>(null)
  const [redeemPlatformOnlyCommunity, setRedeemPlatformOnlyCommunityState] = useState<
    number | null
  >(null)
  const [redeemPlatformSurcharge, setRedeemPlatformSurchargeState] = useState<number | null>(
    null,
  )
  const [maxCreateBurnItems, setMaxCreateBurnItemsState] = useState<number | null>(null)
  const [maxBurnBatchItems, setMaxBurnBatchItemsState] = useState<number | null>(null)
  const [maxRedeemQuantity, setMaxRedeemQuantityState] = useState<number | null>(null)
  const [gracePeriodSeconds, setGracePeriodSecondsState] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [newFeeInput, setNewFeeInput] = useState('')
  const [newPlatformWalletInput, setNewPlatformWalletInput] = useState('')
  const [newCommunityWalletInput, setNewCommunityWalletInput] = useState('')
  const [redeemFeeDefaultInput, setRedeemFeeDefaultInput] = useState('')
  const [redeemSplitCommunityInput, setRedeemSplitCommunityInput] = useState('')
  const [redeemSplitCreatorInput, setRedeemSplitCreatorInput] = useState('')
  const [redeemSplitPlatformInput, setRedeemSplitPlatformInput] = useState('')
  const [redeemPlatformOnlyCommunityInput, setRedeemPlatformOnlyCommunityInput] = useState('')
  const [redeemPlatformSurchargeInput, setRedeemPlatformSurchargeInput] = useState('')
  const [maxCreateBurnItemsInput, setMaxCreateBurnItemsInput] = useState('')
  const [maxBurnBatchItemsInput, setMaxBurnBatchItemsInput] = useState('')
  const [maxRedeemQuantityInput, setMaxRedeemQuantityInput] = useState('')
  const [gracePeriodInput, setGracePeriodInput] = useState('')
  const [stuckTokensContractInput, setStuckTokensContractInput] = useState('')
  const [stuckTokensTokenIdInput, setStuckTokensTokenIdInput] = useState('')
  const [stuckTokensAmountInput, setStuckTokensAmountInput] = useState('')
  const [stuckTokensDestinationInput, setStuckTokensDestinationInput] = useState('')
  const [pendingOp, setPendingOp] = useState<string | null>(null)
  const [acceptLoading, setAcceptLoading] = useState(false)
  const [acceptError, setAcceptError] = useState<string | null>(null)

  const loadDashboard = useCallback(async () => {
    if (!tezos || !isAdmin) return
    setLoading(true)
    setError(null)
    try {
      const [
        fee,
        balance,
        nextId,
        campaignsList,
        split,
        min,
        platformOnly,
        platformSurcharge,
        createCap,
        burnCap,
        redeemCap,
        gracePeriod,
      ] = await Promise.all([
          getPlatformFee(tezos),
          getContractBalance(tezos),
          getNextCampaignId(tezos),
          getCampaigns(tezos),
          getRedeemFeeSplit(tezos).catch(() => null),
          getRedeemFeeDefault(tezos).catch(() => null),
          getRedeemMinFeeSplit(tezos).catch(() => null),
          getRedeemPlatformSurcharge(tezos).catch(() => null),
          getMaxCreateBurnItems(tezos).catch(() => null),
          getMaxBurnBatchItems(tezos).catch(() => null),
          getMaxRedeemQuantity(tezos).catch(() => null),
          getGracePeriod(tezos).catch(() => null),
        ])
      setPlatformFeeState(fee)
      setContractBalanceState(balance)
      setNextCampaignIdState(nextId)
      setCampaigns(campaignsList)
      setRedeemFeeSplitState(split)
      setRedeemFeeDefaultState(min)
      setRedeemPlatformOnlyCommunityState(platformOnly)
      setRedeemPlatformSurchargeState(platformSurcharge)
      setMaxCreateBurnItemsState(createCap)
      setMaxBurnBatchItemsState(burnCap)
      setMaxRedeemQuantityState(redeemCap)
      setGracePeriodSecondsState(gracePeriod)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data')
    } finally {
      setLoading(false)
    }
  }, [tezos, isAdmin])

  useEffect(() => {
    if (isAdmin) loadDashboard()
  }, [isAdmin, loadDashboard])

  const refreshAll = useCallback(async () => {
    await reloadAuth()
    await loadDashboard()
  }, [reloadAuth, loadDashboard])

  const handleSetFee = async () => {
    if (!tezos || newFeeInput === '') return
    const tez = Number(newFeeInput)
    if (Number.isNaN(tez) || tez < 0) {
      setError(`Invalid fee — enter a non-negative number in ${TEZ_SIGN}`)
      return
    }
    setPendingOp('set_fee')
    setError(null)
    try {
      const mutez = tezInputToMutez(tez)
      await setPlatformFee(tezos, mutez)
      setNewFeeInput('')
      await refreshAll()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set platform fee')
    } finally {
      setPendingOp(null)
    }
  }

  const handleProposeAdmin = async () => {
    if (!tezos || !newPlatformWalletInput.trim()) return
    const nextAdmin = newPlatformWalletInput.trim()
    if (!isValidTezosAddress(nextAdmin)) {
      setError('Invalid admin wallet address. Use a valid tz1/tz2/tz3/tz4/KT1 address.')
      return
    }
    setPendingOp('propose_admin')
    setError(null)
    try {
      await proposePlatformWallet(tezos, nextAdmin)
      setNewPlatformWalletInput('')
      await refreshAll()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to propose admin')
    } finally {
      setPendingOp(null)
    }
  }

  const handleAcceptAdmin = async () => {
    if (!tezos) return
    setAcceptLoading(true)
    setAcceptError(null)
    try {
      await acceptPlatformWallet(tezos)
      await reloadAuth()
    } catch (err: unknown) {
      setAcceptError(err instanceof Error ? err.message : 'Failed to accept admin role')
    } finally {
      setAcceptLoading(false)
    }
  }

  const handleSetCommunityWallet = async () => {
    if (!tezos || !newCommunityWalletInput.trim()) return
    const nextCommunityWallet = newCommunityWalletInput.trim()
    if (!isValidTezosAddress(nextCommunityWallet)) {
      setError('Invalid community wallet address. Use a valid tz1/tz2/tz3/tz4/KT1 address.')
      return
    }
    setPendingOp('set_community_wallet')
    setError(null)
    try {
      await setCommunityWallet(tezos, nextCommunityWallet)
      setNewCommunityWalletInput('')
      await refreshAll()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set community wallet')
    } finally {
      setPendingOp(null)
    }
  }

  const handleWithdrawExcess = async () => {
    if (!tezos) return
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(
        `Withdraw all available ${TEZ_SIGN} from the factory to the platform wallet? This action impacts live treasury balances.`,
      )
    if (!confirmed) return
    setPendingOp('withdraw')
    setError(null)
    try {
      await recoverTez(tezos)
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to withdraw ${TEZ_SIGN}`)
    } finally {
      setPendingOp(null)
    }
  }

  const handleWithdrawStuckTokens = async (params: {
    contract_address: string
    token_id: number
    amount: number
    destination: string
  }) => {
    if (!tezos) return
    if (!isValidKt1Address(params.contract_address)) {
      setError('Invalid FA2 contract address. Use a valid KT1 address.')
      return
    }
    if (!isValidTezosAddress(params.destination)) {
      setError('Invalid destination address. Use a valid tz1/tz2/tz3/tz4/KT1 address.')
      return
    }
    const tokenIdCheck = parseNatInt(params.token_id, 'Token ID', { allowZero: true })
    if (tokenIdCheck.error || tokenIdCheck.value == null) {
      setError(tokenIdCheck.error)
      return
    }
    const amountCheck = parseNatInt(params.amount, 'Amount', { allowZero: false })
    if (amountCheck.error || amountCheck.value == null) {
      setError(amountCheck.error)
      return
    }

    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(
        `Recover ${amountCheck.value} token(s) from ${params.contract_address} (token #${tokenIdCheck.value}) to ${params.destination}? Ensure these tokens are not needed by active campaigns.`,
      )
    if (!confirmed) return
    setPendingOp('withdraw_stuck_tokens')
    setError(null)
    try {
      await recoverTokens(tezos, {
        contract_address: params.contract_address,
        token_id: tokenIdCheck.value,
        amount: amountCheck.value,
        destination: params.destination,
      })
      setStuckTokensContractInput('')
      setStuckTokensTokenIdInput('')
      setStuckTokensAmountInput('')
      setStuckTokensDestinationInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to recover tokens')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetRedeemFeeMin = async () => {
    if (!tezos || redeemFeeDefaultInput === '') return
    const tez = Number(redeemFeeDefaultInput)
    if (Number.isNaN(tez) || tez < 0) {
      setError(`Invalid fee — enter a non-negative number in ${TEZ_SIGN}`)
      return
    }
    setPendingOp('set_redeem_fee_default')
    setError(null)
    try {
      await setRedeemFeeDefault(tezos, tezInputToMutez(tez))
      setRedeemFeeDefaultInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set redeem fee minimum')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetRedeemFeeSplit = async () => {
    if (!tezos) return
    const communityCheck = parsePercentToPerThousand(redeemSplitCommunityInput, 'Community share')
    if (communityCheck.error || communityCheck.value == null) {
      setError(communityCheck.error)
      return
    }
    const creatorCheck = parsePercentToPerThousand(redeemSplitCreatorInput, 'Creator share')
    if (creatorCheck.error || creatorCheck.value == null) {
      setError(creatorCheck.error)
      return
    }
    const platformCheck = parsePercentToPerThousand(redeemSplitPlatformInput, 'Platform share')
    if (platformCheck.error || platformCheck.value == null) {
      setError(platformCheck.error)
      return
    }

    if (communityCheck.value + creatorCheck.value + platformCheck.value !== 1000) {
      setError('Split must sum to 100%')
      return
    }
    setPendingOp('set_redeem_fee_split')
    setError(null)
    try {
      await setRedeemFeeSplit(
        tezos,
        communityCheck.value,
        creatorCheck.value,
        platformCheck.value,
      )
      setRedeemSplitCommunityInput('')
      setRedeemSplitCreatorInput('')
      setRedeemSplitPlatformInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set redeem fee split')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetRedeemPlatformOnlySplit = async () => {
    if (!tezos || redeemPlatformOnlyCommunityInput === '') return
    const communityCheck = parsePercentToPerThousand(
      redeemPlatformOnlyCommunityInput,
      'Community share',
    )
    if (communityCheck.error || communityCheck.value == null) {
      setError(communityCheck.error)
      return
    }
    setPendingOp('set_default_fee_split')
    setError(null)
    try {
      await setRedeemMinFeeSplit(tezos, communityCheck.value)
      setRedeemPlatformOnlyCommunityInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set platform-only split')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetRedeemPlatformSurcharge = async () => {
    if (!tezos || redeemPlatformSurchargeInput === '') return
    const surchargeCheck = parsePercentToPerThousand(
      redeemPlatformSurchargeInput,
      'Platform surcharge',
      25,
    )
    if (surchargeCheck.error || surchargeCheck.value == null) {
      setError(surchargeCheck.error)
      return
    }
    setPendingOp('set_platform_surcharge')
    setError(null)
    try {
      await setRedeemPlatformSurcharge(tezos, surchargeCheck.value)
      setRedeemPlatformSurchargeInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set platform surcharge')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetMaxCreateBurnItems = async () => {
    if (!tezos || maxCreateBurnItemsInput === '') return
    const n = Number(maxCreateBurnItemsInput)
    if (!Number.isInteger(n) || n < 1 || n > MAX_BURN_ITEMS_HARD_CAP) {
      setError(`Create burn cap must be an integer from 1 to ${MAX_BURN_ITEMS_HARD_CAP}`)
      return
    }
    setPendingOp('set_max_create_burn_items')
    setError(null)
    try {
      await setMaxCreateBurnItems(tezos, n)
      setMaxCreateBurnItemsInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set create burn cap')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetMaxBurnBatchItems = async () => {
    if (!tezos || maxBurnBatchItemsInput === '') return
    const n = Number(maxBurnBatchItemsInput)
    if (!Number.isInteger(n) || n < 1 || n > MAX_BURN_ITEMS_HARD_CAP) {
      setError(`Burn batch cap must be an integer from 1 to ${MAX_BURN_ITEMS_HARD_CAP}`)
      return
    }
    setPendingOp('set_max_burn_batch_items')
    setError(null)
    try {
      await setMaxBurnBatchItems(tezos, n)
      setMaxBurnBatchItemsInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set burn batch cap')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetMaxRedeemQuantity = async () => {
    if (!tezos || maxRedeemQuantityInput === '') return
    const n = Number(maxRedeemQuantityInput)
    if (!Number.isInteger(n) || n < 1 || n > MAX_REDEEM_QUANTITY_HARD_CAP) {
      setError(`Redeem quantity cap must be an integer from 1 to ${MAX_REDEEM_QUANTITY_HARD_CAP}`)
      return
    }
    setPendingOp('set_max_redeem_quantity')
    setError(null)
    try {
      await setMaxRedeemQuantity(tezos, n)
      setMaxRedeemQuantityInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set redeem quantity cap')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetGracePeriod = async () => {
    if (!tezos || gracePeriodInput === '') return
    const days = Number(gracePeriodInput)
    if (
      !Number.isInteger(days) ||
      days < GRACE_PERIOD_MIN_DAYS ||
      days > GRACE_PERIOD_MAX_DAYS
    ) {
      setError(
        `Grace period must be a whole number of days from ${GRACE_PERIOD_MIN_DAYS} to ${GRACE_PERIOD_MAX_DAYS}`,
      )
      return
    }
    setPendingOp('set_grace_period')
    setError(null)
    try {
      await setGracePeriod(tezos, gracePeriodDaysToSeconds(days))
      setGracePeriodInput('')
      await loadDashboard()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set grace period')
    } finally {
      setPendingOp(null)
    }
  }

  if (!isConnected) {
    return (
      <AdminGateCard title="Admin" footer={<AdminBackLink />}>
        <p className={`text-[11px] leading-snug ${adminHint}`}>
          Connect your wallet to access the factory admin panel.
        </p>
        <AdminButtonPrimary onClick={() => connectWallet()} className="w-full">
          Connect wallet
        </AdminButtonPrimary>
      </AdminGateCard>
    )
  }

  if (!FACTORY_ADDRESS) {
    return (
      <AdminGateCard title="Admin" footer={<AdminBackLink />}>
        <p className={`text-[11px] leading-snug ${adminHint}`}>
          Factory is not configured. Set NEXT_PUBLIC_FACTORY_ADDRESS in your environment.
        </p>
      </AdminGateCard>
    )
  }

  if (authLoading) {
    return (
      <main className={`${adminPageBg} flex items-center justify-center min-h-screen`}>
        <AdminLoadingState message="Verifying admin access…" />
      </main>
    )
  }

  if (authError) {
    return (
      <AdminGateCard title="Admin" footer={<AdminBackLink />}>
        <p className="text-sm text-red-300">{authError}</p>
      </AdminGateCard>
    )
  }

  if (isPendingAdmin && !isAdmin && factoryWallets?.pendingAdmin) {
    return (
      <AcceptAdminScreen
        pendingAddress={factoryWallets.pendingAdmin}
        loading={acceptLoading}
        error={acceptError}
        onAccept={handleAcceptAdmin}
      />
    )
  }

  if (!isAdmin) {
    return (
      <AdminGateCard title="Access denied" footer={<AdminBackLink />}>
        <p className={`text-[11px] leading-snug ${adminHint}`}>
          Your wallet is not the platform admin for this factory.
        </p>
        {factoryWallets?.platformWallet && (
          <p className="text-xs text-[#9be79b] font-mono">
            Admin: {truncateAddress(factoryWallets.platformWallet)}
          </p>
        )}
      </AdminGateCard>
    )
  }

  const graceSeconds = gracePeriodSeconds ?? GRACE_PERIOD_SECONDS
  const openCount = campaigns.filter(
    (c) => !isCampaignClosed(c.data, new Date(), graceSeconds),
  ).length
  const closedCount = campaigns.filter(
    (c) => isCampaignClosed(c.data, new Date(), graceSeconds),
  ).length
  const totalRedeems = campaigns.reduce((s, c) => s + c.data.total_redeems, 0)
  const totalRewardBalanceLocked = campaigns.reduce((s, c) => s + c.data.reward_balance, 0)

  const settingsProps = {
    platformFee,
    contractBalance,
    factoryWallets,
    redeemFeeSplit,
    redeemFeeDefault,
    redeemPlatformOnlyCommunity,
    redeemPlatformSurcharge,
    maxCreateBurnItems,
    maxBurnBatchItems,
    maxRedeemQuantity,
    gracePeriodSeconds,
    newFeeInput,
    setNewFeeInput,
    newPlatformWalletInput,
    setNewPlatformWalletInput,
    newCommunityWalletInput,
    setNewCommunityWalletInput,
    redeemFeeDefaultInput,
    setRedeemFeeDefaultInput,
    redeemSplitCommunityInput,
    redeemSplitCreatorInput,
    redeemSplitPlatformInput,
    setRedeemSplitCommunityInput,
    setRedeemSplitCreatorInput,
    setRedeemSplitPlatformInput,
    redeemPlatformOnlyCommunityInput,
    setRedeemPlatformOnlyCommunityInput,
    redeemPlatformSurchargeInput,
    setRedeemPlatformSurchargeInput,
    maxCreateBurnItemsInput,
    setMaxCreateBurnItemsInput,
    maxBurnBatchItemsInput,
    setMaxBurnBatchItemsInput,
    maxRedeemQuantityInput,
    setMaxRedeemQuantityInput,
    gracePeriodInput,
    setGracePeriodInput,
    pendingOp,
    onSetFee: handleSetFee,
    onWithdrawExcess: handleWithdrawExcess,
    onWithdrawStuckTokens: handleWithdrawStuckTokens,
    stuckTokensContractInput,
    stuckTokensTokenIdInput,
    stuckTokensAmountInput,
    stuckTokensDestinationInput,
    setStuckTokensContractInput,
    setStuckTokensTokenIdInput,
    setStuckTokensAmountInput,
    setStuckTokensDestinationInput,
    onProposeAdmin: handleProposeAdmin,
    onSetCommunityWallet: handleSetCommunityWallet,
    onSetRedeemFeeMin: handleSetRedeemFeeMin,
    onSetRedeemFeeSplit: handleSetRedeemFeeSplit,
    onSetRedeemPlatformOnlySplit: handleSetRedeemPlatformOnlySplit,
    onSetRedeemPlatformSurcharge: handleSetRedeemPlatformSurcharge,
    onSetMaxCreateBurnItems: handleSetMaxCreateBurnItems,
    onSetMaxBurnBatchItems: handleSetMaxBurnBatchItems,
    onSetMaxRedeemQuantity: handleSetMaxRedeemQuantity,
    onSetGracePeriod: handleSetGracePeriod,
  }

  return (
    <DashboardLayout
      activeTab={activeTab}
      onTab={setActiveTab}
      error={error}
      loading={loading}
      userAddress={userAddress}
    >
      {activeTab === 'overview' && (
        <AdminOverviewTab
          platformFee={platformFee}
          contractBalance={contractBalance}
          totalCampaigns={nextCampaignId ?? 0}
          activeCount={openCount}
          closedCount={closedCount}
          totalRedeems={totalRedeems}
          totalRewardBalanceLocked={totalRewardBalanceLocked}
        />
      )}
      {activeTab === 'campaigns' && (
        <AdminCampaignsTab
          campaigns={campaigns}
          filter={campaignFilter}
          gracePeriodSeconds={graceSeconds}
          onFilter={setCampaignFilter}
        />
      )}
      {activeTab === 'ranking' && <AdminRankingTab campaigns={campaigns} />}
      {activeTab === 'settings' && <AdminSettingsTab {...settingsProps} />}
    </DashboardLayout>
  )
}
