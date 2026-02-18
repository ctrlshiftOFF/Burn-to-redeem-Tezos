"use client"

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useTezos } from '@/context/tezos-context'
import {
  getPlatformFee,
  getNextCampaignId,
  getContractBalance,
  getCampaigns,
  setPlatformFee,
  setPlatformWallet,
  setCommunityWallet,
  withdrawExcessTez,
  type CampaignData,
} from '@/lib/factory'

const PLATFORM_WALLET = process.env.NEXT_PUBLIC_PLATFORM_WALLET ?? ''

type TabId = 'overview' | 'campaigns' | 'settings'
type CampaignFilter = 'all' | 'active' | 'closed'

function mutezToTez(mutez: number): string {
  return (mutez / 1_000_000).toFixed(6)
}

function formatTimestamp(ts: string | null): string {
  if (!ts) return '—'
  try {
    const d = new Date(ts)
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
  } catch {
    return '—'
  }
}

function truncateAddress(addr: string, head = 8, tail = 4): string {
  if (!addr || addr.length <= head + tail) return addr
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`
}

function formatLimit(n: number): string {
  if (n === 0) return '∞'
  return String(n)
}

// ---------------------------------------------------------------------------
// Dashboard layout: sidebar + main
// ---------------------------------------------------------------------------

interface DashboardLayoutProps {
  activeTab: TabId
  onTab: (tab: TabId) => void
  error: string | null
  loading: boolean
  children: React.ReactNode
}

function DashboardLayout({ activeTab, onTab, error, loading, children }: DashboardLayoutProps) {
  return (
    <div className="flex min-h-screen bg-[#03622c] text-[#65ff63] font-mono">
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-[#65ff63]/30 bg-[#0a290a]/70">
        <div className="p-4 border-b border-[#65ff63]/20">
          <h1 className="text-lg font-bold">Admin</h1>
          <p className="text-xs opacity-80 mt-1">Dashboard</p>
        </div>
        <nav className="flex-1 p-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onTab('overview')}
            className={`text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
              activeTab === 'overview'
                ? 'bg-[#65ff63]/20 text-[#65ff63] border border-[#65ff63]/50'
                : 'text-[#65ff63]/80 hover:bg-[#65ff63]/10'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => onTab('campaigns')}
            className={`text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
              activeTab === 'campaigns'
                ? 'bg-[#65ff63]/20 text-[#65ff63] border border-[#65ff63]/50'
                : 'text-[#65ff63]/80 hover:bg-[#65ff63]/10'
            }`}
          >
            Campaigns
          </button>
          <button
            type="button"
            onClick={() => onTab('settings')}
            className={`text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
              activeTab === 'settings'
                ? 'bg-[#65ff63]/20 text-[#65ff63] border border-[#65ff63]/50'
                : 'text-[#65ff63]/80 hover:bg-[#65ff63]/10'
            }`}
          >
            Settings
          </button>
        </nav>
        <div className="p-3 border-t border-[#65ff63]/20">
          <Link
            href="/"
            className="block text-sm text-[#65ff63]/90 hover:text-white transition-colors"
          >
            Back to home
          </Link>
        </div>
      </aside>
      <main className="flex-1 min-w-0 overflow-auto">
        <div className="p-6 max-w-6xl">
          {error && (
            <div className="mb-4 p-4 rounded-lg border border-red-500/50 bg-red-950/30 text-red-300 text-sm">
              {error}
            </div>
          )}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
              <p>Loading...</p>
            </div>
          ) : (
            children
          )}
        </div>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Overview tab: KPI cards
// ---------------------------------------------------------------------------

interface OverviewTabProps {
  platformFee: number | null
  contractBalance: number | null
  totalCampaigns: number
  activeCount: number
  closedCount: number
  totalRedeems: number
  totalRewardBalanceLocked: number
}

function OverviewTab({
  platformFee,
  contractBalance,
  totalCampaigns,
  activeCount,
  closedCount,
  totalRedeems,
  totalRewardBalanceLocked,
}: OverviewTabProps) {
  const cards = [
    { label: 'Platform fee (tez)', value: platformFee != null ? mutezToTez(platformFee) : '—' },
    { label: 'Factory contract balance (tez)', value: contractBalance != null ? mutezToTez(contractBalance) : '—' },
    { label: 'Total campaigns created', value: totalCampaigns },
    { label: 'Active campaigns', value: activeCount },
    { label: 'Closed campaigns', value: closedCount },
    { label: 'Total redeems (all time)', value: totalRedeems },
    { label: 'Total reward balance locked', value: totalRewardBalanceLocked, sub: 'tokens still in factory' },
  ]
  return (
    <section>
      <h2 className="text-xl font-bold mb-6">Overview</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50"
          >
            <p className="text-xs opacity-80 uppercase tracking-wide mb-1">{c.label}</p>
            <p className="text-lg font-semibold">{c.value}</p>
            {c.sub && <p className="text-xs opacity-70 mt-1">{c.sub}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Campaigns tab: quick links + filter + full table
// ---------------------------------------------------------------------------

interface CampaignsTabProps {
  campaigns: { campaignId: number; data: CampaignData }[]
  filter: CampaignFilter
  onFilter: (f: CampaignFilter) => void
}

function CampaignsTab({ campaigns, filter, onFilter }: CampaignsTabProps) {
  const activeCampaigns = campaigns.filter((c) => !c.data.ended_at)
  const filtered =
    filter === 'active'
      ? activeCampaigns
      : filter === 'closed'
        ? campaigns.filter((c) => c.data.ended_at)
        : campaigns

  return (
    <section>
      <h2 className="text-xl font-bold mb-4">Campaigns</h2>
      {campaigns.length === 0 ? (
        <p className="text-sm opacity-80">No campaigns yet.</p>
      ) : (
        <>
          <div className="mb-4">
            <p className="text-sm font-medium mb-2">Active campaigns</p>
            {activeCampaigns.length === 0 ? (
              <p className="text-sm opacity-80">None.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeCampaigns.map(({ campaignId }) => (
                  <Link
                    key={campaignId}
                    href={`/burn/${campaignId}`}
                    className="px-3 py-1.5 rounded border border-[#65ff63]/60 text-[#65ff63] text-sm hover:bg-[#65ff63]/10"
                  >
                    #{campaignId}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2 mb-4">
            {(['all', 'active', 'closed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFilter(f)}
                className={`px-3 py-1.5 rounded text-sm capitalize ${
                  filter === f
                    ? 'bg-[#65ff63]/20 border border-[#65ff63]/60'
                    : 'border border-[#65ff63]/30 text-[#65ff63]/80 hover:bg-[#65ff63]/10'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50">
            <table className="w-full text-sm border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[#65ff63]/30">
                  <th className="text-left py-2 px-3">ID</th>
                  <th className="text-left py-2 px-3">Status</th>
                  <th className="text-left py-2 px-3">Creator</th>
                  <th className="text-left py-2 px-3">Burn contract</th>
                  <th className="text-left py-2 px-3">Reward contract</th>
                  <th className="text-right py-2 px-3">Burn (token:amt)</th>
                  <th className="text-right py-2 px-3">Reward amt</th>
                  <th className="text-right py-2 px-3">Balance</th>
                  <th className="text-right py-2 px-3">Redeems</th>
                  <th className="text-left py-2 px-3">Limits</th>
                  <th className="text-left py-2 px-3">Start</th>
                  <th className="text-left py-2 px-3">End</th>
                  <th className="text-left py-2 px-3">Open</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ campaignId, data }) => (
                  <tr key={campaignId} className="border-b border-[#65ff63]/20">
                    <td className="py-1.5 px-3">
                      <Link href={`/burn/${campaignId}`} className="text-[#65ff63] underline hover:text-white">
                        #{campaignId}
                      </Link>
                    </td>
                    <td className="py-1.5 px-3">
                      {data.ended_at ? <span className="text-zinc-400">Closed</span> : <span className="text-[#65ff63]">Active</span>}
                    </td>
                    <td className="py-1.5 px-3 font-mono text-xs" title={data.creator}>
                      {truncateAddress(data.creator)}
                    </td>
                    <td className="py-1.5 px-3 font-mono text-xs" title={data.burn_token_contract}>
                      {truncateAddress(data.burn_token_contract, 6, 4)}
                    </td>
                    <td className="py-1.5 px-3 font-mono text-xs" title={data.reward_token_contract}>
                      {truncateAddress(data.reward_token_contract, 6, 4)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono text-xs" title={Object.entries(data.burn_amount_by_token_id ?? {}).map(([k, v]) => `#${k}: ${v}/credit`).join(', ')}>
                      {Object.keys(data.burn_amount_by_token_id ?? {}).length > 0
                        ? Object.entries(data.burn_amount_by_token_id ?? {}).map(([k, v]) => `${k}:${v}`).join(', ')
                        : '—'}
                    </td>
                    <td className="py-1.5 px-3 text-right">{data.reward_amount}</td>
                    <td className="py-1.5 px-3 text-right">{data.reward_balance}</td>
                    <td className="py-1.5 px-3 text-right">{data.total_redeems}</td>
                    <td className="py-1.5 px-3 text-xs">
                      {formatLimit(data.total_max)} / {formatLimit(data.per_address_max)}
                    </td>
                    <td className="py-1.5 px-3 text-xs">{formatTimestamp(data.start_time)}</td>
                    <td className="py-1.5 px-3 text-xs">{formatTimestamp(data.end_time)}</td>
                    <td className="py-1.5 px-3">
                      <Link href={`/burn/${campaignId}`} className="text-[#65ff63] underline hover:text-white text-xs">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Settings tab: fee, withdraw, platform wallet, community wallet
// ---------------------------------------------------------------------------

interface SettingsTabProps {
  platformFee: number | null
  contractBalance: number | null
  newFeeInput: string
  setNewFeeInput: (v: string) => void
  newPlatformWalletInput: string
  setNewPlatformWalletInput: (v: string) => void
  newCommunityWalletInput: string
  setNewCommunityWalletInput: (v: string) => void
  pendingOp: string | null
  onSetFee: () => void
  onWithdrawExcess: () => void
  onSetPlatformWallet: () => void
  onSetCommunityWallet: () => void
}

function SettingsTab({
  platformFee,
  contractBalance,
  newFeeInput,
  setNewFeeInput,
  newPlatformWalletInput,
  setNewPlatformWalletInput,
  newCommunityWalletInput,
  setNewCommunityWalletInput,
  pendingOp,
  onSetFee,
  onWithdrawExcess,
  onSetPlatformWallet,
  onSetCommunityWallet,
}: SettingsTabProps) {
  return (
    <section>
      <h2 className="text-xl font-bold mb-6">Settings</h2>
      <div className="space-y-6">
        <div className="p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50">
          <h3 className="font-semibold mb-2">Set platform fee</h3>
          <p className="text-sm opacity-80 mb-3">New fee in mutez (1 tez = 1_000_000 mutez). Current: {platformFee != null ? `${platformFee} mutez` : '—'}</p>
          <div className="flex gap-2 flex-wrap">
            <input
              type="text"
              value={newFeeInput}
              onChange={(e) => setNewFeeInput(e.target.value)}
              placeholder="e.g. 1000000"
              className="flex-1 min-w-[120px] px-3 py-2 rounded bg-[#0a290a] border border-[#65ff63]/50 text-[#65ff63] font-mono text-sm"
            />
            <button
              type="button"
              onClick={onSetFee}
              disabled={pendingOp !== null || newFeeInput === ''}
              className="px-4 py-2 rounded border border-[#65ff63] text-[#65ff63] text-sm hover:bg-[#65ff63]/10 disabled:opacity-50"
            >
              {pendingOp === 'set_fee' ? 'Setting...' : 'Set fee'}
            </button>
          </div>
        </div>
        <div className="p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50">
          <h3 className="font-semibold mb-2">Withdraw excess tez</h3>
          <p className="text-sm opacity-80 mb-3">
            Send the entire Factory contract balance to the platform wallet. Current balance: {contractBalance != null ? `${mutezToTez(contractBalance)} tez` : '—'}
          </p>
          <button
            type="button"
            onClick={onWithdrawExcess}
            disabled={pendingOp !== null || (contractBalance != null && contractBalance === 0)}
            className="px-4 py-2 rounded border border-amber-500/70 text-amber-400 text-sm hover:bg-amber-500/10 disabled:opacity-50"
          >
            {pendingOp === 'withdraw' ? 'Withdrawing...' : 'Withdraw excess tez'}
          </button>
        </div>
        <div className="p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50">
          <h3 className="font-semibold mb-2">Set platform wallet</h3>
          <p className="text-sm opacity-80 mb-3">Transfer admin role to another address (e.g. tz1...).</p>
          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={newPlatformWalletInput}
              onChange={(e) => setNewPlatformWalletInput(e.target.value)}
              placeholder="tz1..."
              className="w-full max-w-md px-3 py-2 rounded bg-[#0a290a] border border-[#65ff63]/50 text-[#65ff63] font-mono text-sm"
            />
            <button
              type="button"
              onClick={onSetPlatformWallet}
              disabled={pendingOp !== null || !newPlatformWalletInput.trim()}
              className="self-start px-4 py-2 rounded border border-[#65ff63] text-[#65ff63] text-sm hover:bg-[#65ff63]/10 disabled:opacity-50"
            >
              {pendingOp === 'set_platform_wallet' ? 'Setting...' : 'Set platform wallet'}
            </button>
          </div>
        </div>
        <div className="p-4 rounded-lg border border-[#65ff63]/40 bg-[#0a290a]/50">
          <h3 className="font-semibold mb-2">Set community wallet</h3>
          <p className="text-sm opacity-80 mb-3">Address that receives unclaimed rewards after the grace period.</p>
          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={newCommunityWalletInput}
              onChange={(e) => setNewCommunityWalletInput(e.target.value)}
              placeholder="tz1..."
              className="w-full max-w-md px-3 py-2 rounded bg-[#0a290a] border border-[#65ff63]/50 text-[#65ff63] font-mono text-sm"
            />
            <button
              type="button"
              onClick={onSetCommunityWallet}
              disabled={pendingOp !== null || !newCommunityWalletInput.trim()}
              className="self-start px-4 py-2 rounded border border-[#65ff63] text-[#65ff63] text-sm hover:bg-[#65ff63]/10 disabled:opacity-50"
            >
              {pendingOp === 'set_community_wallet' ? 'Setting...' : 'Set community wallet'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function AdminPage() {
  const { tezos, userAddress, isConnected, connectWallet } = useTezos()
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [campaignFilter, setCampaignFilter] = useState<CampaignFilter>('all')
  const [platformFee, setPlatformFeeState] = useState<number | null>(null)
  const [contractBalance, setContractBalanceState] = useState<number | null>(null)
  const [nextCampaignId, setNextCampaignIdState] = useState<number | null>(null)
  const [campaigns, setCampaigns] = useState<{ campaignId: number; data: CampaignData }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newFeeInput, setNewFeeInput] = useState('')
  const [newPlatformWalletInput, setNewPlatformWalletInput] = useState('')
  const [newCommunityWalletInput, setNewCommunityWalletInput] = useState('')
  const [pendingOp, setPendingOp] = useState<string | null>(null)

  const isAdmin =
    PLATFORM_WALLET.length > 0 && userAddress !== null && userAddress === PLATFORM_WALLET

  const load = useCallback(async () => {
    if (!tezos) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [fee, balance, nextId, campaignsList] = await Promise.all([
        getPlatformFee(tezos),
        getContractBalance(tezos),
        getNextCampaignId(tezos),
        getCampaigns(tezos),
      ])
      setPlatformFeeState(fee)
      setContractBalanceState(balance)
      setNextCampaignIdState(nextId)
      setCampaigns(campaignsList)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data')
    } finally {
      setLoading(false)
    }
  }, [tezos])

  useEffect(() => {
    load()
  }, [load])

  const handleSetFee = async () => {
    if (!tezos || newFeeInput === '') return
    const mutez = Number(newFeeInput)
    if (Number.isNaN(mutez) || mutez < 0) {
      setError('Invalid fee (must be a non-negative number in mutez)')
      return
    }
    setPendingOp('set_fee')
    setError(null)
    try {
      await setPlatformFee(tezos, mutez)
      setPlatformFeeState(mutez)
      setNewFeeInput('')
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set platform fee')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetPlatformWallet = async () => {
    if (!tezos || !newPlatformWalletInput.trim()) return
    setPendingOp('set_platform_wallet')
    setError(null)
    try {
      await setPlatformWallet(tezos, newPlatformWalletInput.trim())
      setNewPlatformWalletInput('')
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set platform wallet')
    } finally {
      setPendingOp(null)
    }
  }

  const handleSetCommunityWallet = async () => {
    if (!tezos || !newCommunityWalletInput.trim()) return
    setPendingOp('set_community_wallet')
    setError(null)
    try {
      await setCommunityWallet(tezos, newCommunityWalletInput.trim())
      setNewCommunityWalletInput('')
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to set community wallet')
    } finally {
      setPendingOp(null)
    }
  }

  const handleWithdrawExcess = async () => {
    if (!tezos) return
    setPendingOp('withdraw')
    setError(null)
    try {
      await withdrawExcessTez(tezos)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw excess tez')
    } finally {
      setPendingOp(null)
    }
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#03622c] text-[#65ff63] font-mono p-6">
        <h1 className="text-2xl font-bold mb-4">Admin</h1>
        <p className="text-center mb-6 opacity-90">Connect your wallet to access the admin panel.</p>
        <button
          type="button"
          onClick={() => connectWallet()}
          className="px-6 py-3 rounded-lg border-2 border-[#65ff63] bg-[#0a290a] text-[#65ff63] font-semibold hover:bg-[#14532d] transition-colors"
        >
          Connect wallet
        </button>
        <Link href="/" className="mt-6 text-[#65ff63] underline hover:text-white">
          Back to home
        </Link>
      </main>
    )
  }

  if (PLATFORM_WALLET.length === 0) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#03622c] text-[#65ff63] font-mono p-6">
        <h1 className="text-2xl font-bold mb-4">Admin</h1>
        <p className="text-center mb-6 opacity-90">
          Admin panel is not configured (NEXT_PUBLIC_PLATFORM_WALLET is not set).
        </p>
        <Link href="/" className="text-[#65ff63] underline hover:text-white">
          Back to home
        </Link>
      </main>
    )
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#03622c] text-[#65ff63] font-mono p-6">
        <h1 className="text-2xl font-bold mb-4">Admin</h1>
        <p className="text-center mb-6 opacity-90">Access denied. You are not the platform admin.</p>
        <Link href="/" className="text-[#65ff63] underline hover:text-white">
          Back to home
        </Link>
      </main>
    )
  }

  const activeCount = campaigns.filter((c) => !c.data.ended_at).length
  const closedCount = campaigns.filter((c) => c.data.ended_at).length
  const totalRedeems = campaigns.reduce((s, c) => s + c.data.total_redeems, 0)
  const totalRewardBalanceLocked = campaigns.reduce((s, c) => s + c.data.reward_balance, 0)

  return (
    <DashboardLayout activeTab={activeTab} onTab={setActiveTab} error={error} loading={loading}>
      {activeTab === 'overview' && (
        <OverviewTab
          platformFee={platformFee}
          contractBalance={contractBalance}
          totalCampaigns={nextCampaignId ?? 0}
          activeCount={activeCount}
          closedCount={closedCount}
          totalRedeems={totalRedeems}
          totalRewardBalanceLocked={totalRewardBalanceLocked}
        />
      )}
      {activeTab === 'campaigns' && (
        <CampaignsTab
          campaigns={campaigns}
          filter={campaignFilter}
          onFilter={setCampaignFilter}
        />
      )}
      {activeTab === 'settings' && (
        <SettingsTab
          platformFee={platformFee}
          contractBalance={contractBalance}
          newFeeInput={newFeeInput}
          setNewFeeInput={setNewFeeInput}
          newPlatformWalletInput={newPlatformWalletInput}
          setNewPlatformWalletInput={setNewPlatformWalletInput}
          newCommunityWalletInput={newCommunityWalletInput}
          setNewCommunityWalletInput={setNewCommunityWalletInput}
          pendingOp={pendingOp}
          onSetFee={handleSetFee}
          onWithdrawExcess={handleWithdrawExcess}
          onSetPlatformWallet={handleSetPlatformWallet}
          onSetCommunityWallet={handleSetCommunityWallet}
        />
      )}
    </DashboardLayout>
  )
}
