"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { TezosToolkit } from '@taquito/taquito'
import { useTezos } from '@/context/tezos-context'
import { AppChrome } from '@/components/layout/app-chrome'
import {
  CampaignsPageToolbar,
  type CampaignsTab,
} from '@/components/campaigns/campaigns-page-toolbar'
import { MediaImage } from '@/components/ui/media-image'
import { fetchRewardTokenDisplay } from '@/lib/campaign-reward-display'
import {
  getCampaigns,
  getCampaignsByCreator,
  withdrawForCampaign,
  type CampaignData,
} from '@/lib/factory'
import {
  campaignLifecycleLabel,
  getCampaignLifecycleStatus,
  isCampaignClosed,
  type CampaignLifecycleStatus,
} from '@/lib/campaign-lifecycle'
import { formatTezLabelFromMutez } from '@/lib/format-tez'
import { getObjktGraphqlUrl, getRpcUrl } from '@/lib/objkt-endpoint'
import { FALLBACK_REWARD_IMAGE } from '@/lib/reward-media-url'
import { LCD_SCROLLBAR } from '@/lib/lcd-chrome'
import { PageLoadingSpinner } from '@/components/layout/page-loading-state'
import type { CampaignRevenueResponse } from '@/lib/campaign-revenue-types'

type CampaignRow = { campaignId: number; data: CampaignData }

type RewardPreview = {
  name: string
  imageCandidates: string[]
}

const RPC_URL = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
const OBJKT_URL = getObjktGraphqlUrl(RPC_URL)

const PUBLIC_STATUSES: CampaignLifecycleStatus[] = ['live', 'scheduled']

function rewardPreviewFromToken(
  tokenId: number,
  token: Awaited<ReturnType<typeof fetchRewardTokenDisplay>>,
): RewardPreview {
  if (!token) {
    return {
      name: `Reward #${tokenId}`,
      imageCandidates: [FALLBACK_REWARD_IMAGE],
    }
  }
  return {
    name: token.name || `Reward #${tokenId}`,
    imageCandidates: token.imageCandidates?.length
      ? token.imageCandidates
      : token.image
        ? [token.image, FALLBACK_REWARD_IMAGE]
        : [FALLBACK_REWARD_IMAGE],
  }
}

function parseTabParam(value: string | null): CampaignsTab {
  return value === 'yours' ? 'yours' : 'active'
}

export default function CampaignsPageContent() {
  const searchParams = useSearchParams()
  const { tezos, userAddress, isConnected, isConnecting, connectWallet, disconnectWallet } = useTezos()

  const [tab, setTab] = useState<CampaignsTab>(() => parseTabParam(searchParams.get('tab')))
  const [activeCampaigns, setActiveCampaigns] = useState<CampaignRow[]>([])
  const [creatorCampaigns, setCreatorCampaigns] = useState<CampaignRow[]>([])
  const [rewardPreviews, setRewardPreviews] = useState<Record<number, RewardPreview>>({})
  const [loadingActive, setLoadingActive] = useState(true)
  const [loadingCreator, setLoadingCreator] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null)
  const [withdrawModeOpen, setWithdrawModeOpen] = useState<number | null>(null)
  const [statusPanelOpen, setStatusPanelOpen] = useState<number | null>(null)
  const [revenueByCampaignId, setRevenueByCampaignId] = useState<Record<number, CampaignRevenueResponse>>({})
  const [revenueLoadingByCampaignId, setRevenueLoadingByCampaignId] = useState<Record<number, boolean>>({})
  const [revenueErrorByCampaignId, setRevenueErrorByCampaignId] = useState<Record<number, string>>({})

  const readTezos = useMemo(
    () => (typeof window !== 'undefined' ? new TezosToolkit(RPC_URL) : null),
    [],
  )

  useEffect(() => {
    setTab(parseTabParam(searchParams.get('tab')))
  }, [searchParams])

  const loadRewardPreviews = useCallback(async (rows: CampaignRow[]) => {
    const entries = await Promise.all(
      rows.map(async ({ campaignId, data }) => {
        try {
          const token = await fetchRewardTokenDisplay(
            data.reward_token_contract,
            data.reward_token_id,
            OBJKT_URL,
          )
          return [campaignId, rewardPreviewFromToken(data.reward_token_id, token)] as const
        } catch {
          return [
            campaignId,
            {
              name: `Reward #${data.reward_token_id}`,
              imageCandidates: [FALLBACK_REWARD_IMAGE] as string[],
            },
          ] as const
        }
      }),
    )
    setRewardPreviews(prev => {
      const next = { ...prev }
      for (const [id, preview] of entries) next[id] = preview
      return next
    })
  }, [])

  const loadActiveCampaigns = useCallback(async () => {
    if (!readTezos) return
    setLoadingActive(true)
    setError(null)
    try {
      const all = await getCampaigns(readTezos)
      const active = all.filter(({ data }) =>
        PUBLIC_STATUSES.includes(getCampaignLifecycleStatus(data)),
      )
      setActiveCampaigns(active)
      void loadRewardPreviews(active)
    } catch (err: unknown) {
      setActiveCampaigns([])
      setError(err instanceof Error ? err.message : 'Failed to load campaigns')
    } finally {
      setLoadingActive(false)
    }
  }, [readTezos, loadRewardPreviews])

  const loadCreatorCampaigns = useCallback(async () => {
    if (!tezos || !userAddress) {
      setCreatorCampaigns([])
      setLoadingCreator(false)
      return
    }
    setLoadingCreator(true)
    try {
      const list = await getCampaignsByCreator(tezos, userAddress)
      setCreatorCampaigns(list)
      void loadRewardPreviews(list)
    } catch (err: unknown) {
      setCreatorCampaigns([])
      setError(err instanceof Error ? err.message : 'Failed to load your campaigns')
    } finally {
      setLoadingCreator(false)
    }
  }, [tezos, userAddress, loadRewardPreviews])

  const loadCampaignRevenue = useCallback(async (campaignId: number) => {
    if (revenueByCampaignId[campaignId] || revenueLoadingByCampaignId[campaignId]) return

    setRevenueLoadingByCampaignId(prev => ({ ...prev, [campaignId]: true }))
    setRevenueErrorByCampaignId(prev => {
      const next = { ...prev }
      delete next[campaignId]
      return next
    })

    try {
      const response = await fetch(`/api/campaigns/${campaignId}/revenue`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(payload?.error ?? 'Failed to load campaign revenue')
      }

      const payload = (await response.json()) as CampaignRevenueResponse
      setRevenueByCampaignId(prev => ({ ...prev, [campaignId]: payload }))
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load campaign revenue'
      setRevenueErrorByCampaignId(prev => ({ ...prev, [campaignId]: message }))
    } finally {
      setRevenueLoadingByCampaignId(prev => ({ ...prev, [campaignId]: false }))
    }
  }, [revenueByCampaignId, revenueLoadingByCampaignId])

  useEffect(() => {
    void loadActiveCampaigns()
  }, [loadActiveCampaigns])

  useEffect(() => {
    void loadCreatorCampaigns()
  }, [loadCreatorCampaigns])

  const handleWithdraw = async (campaignId: number, mode: 0 | 1 | 2) => {
    if (!tezos) return
    if (mode === 2 && typeof window !== 'undefined') {
      const acknowledged = window.confirm(
        'Burn mode is irreversible. Remaining rewards will be sent to the burn address and cannot be recovered. Continue?',
      )
      if (!acknowledged) return

      const phrase = window.prompt('Type BURN to confirm irreversible close:')
      if (phrase !== 'BURN') {
        setError('Close cancelled: confirmation phrase did not match.')
        return
      }
    }

    setWithdrawModeOpen(null)
    setWithdrawingId(campaignId)
    try {
      await withdrawForCampaign(tezos, campaignId, mode)
      await Promise.all([loadActiveCampaigns(), loadCreatorCampaigns()])
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to close campaign')
    } finally {
      setWithdrawingId(null)
    }
  }

  const handleToggleStatusPanel = (campaignId: number) => {
    setWithdrawModeOpen(null)
    setStatusPanelOpen(current => {
      const next = current === campaignId ? null : campaignId
      if (next != null) void loadCampaignRevenue(next)
      return next
    })
  }

  return (
    <AppChrome fillViewport>
      <div className="flex h-full min-h-0 flex-col pt-14 font-mono text-[#65ff63]">
        <CampaignsPageToolbar
          tab={tab}
          onTabChange={setTab}
          yoursCount={creatorCampaigns.length}
          isConnected={isConnected}
          isConnecting={isConnecting}
          userAddress={userAddress}
          onConnect={() => connectWallet()}
          onDisconnect={() => disconnectWallet()}
        />

        <div className={`mx-auto w-full max-w-4xl min-h-0 flex-1 overflow-y-auto px-4 py-6 ${LCD_SCROLLBAR}`}>
        {error && (
          <div className="mb-4 border border-red-500/50 bg-red-950/30 p-4 text-red-300">
            {error}
          </div>
        )}

        {tab === 'active' ? (
          <section
            id="campaigns-panel-active"
            role="tabpanel"
            aria-labelledby="campaigns-tab-active"
          >
            <p className="mb-6 text-[11px] leading-snug text-zinc-500">
              Open a campaign to power on the terminal and connect your wallet.
            </p>

            {loadingActive ? (
              <LoadingBlock label="Loading campaigns…" />
            ) : activeCampaigns.length === 0 ? (
              <EmptyPanel>No active campaigns right now.</EmptyPanel>
            ) : (
              <ul className="space-y-3">
                {activeCampaigns.map(row => (
                  <ActiveCampaignCard
                    key={row.campaignId}
                    row={row}
                    preview={rewardPreviews[row.campaignId]}
                  />
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section
            id="campaigns-panel-yours"
            role="tabpanel"
            aria-labelledby="campaigns-tab-yours"
          >
            {!isConnected ? (
              <EmptyPanel>
                Connect your wallet using the button above to see campaigns you created or
                start a new one.
              </EmptyPanel>
            ) : loadingCreator ? (
              <LoadingBlock label="Loading your campaigns…" />
            ) : creatorCampaigns.length > 0 ? (
              <>
                <ul className="space-y-3">
                  {creatorCampaigns.map(({ campaignId, data }) => (
                    <CreatorCampaignRow
                      key={campaignId}
                      campaignId={campaignId}
                      data={data}
                      userAddress={userAddress}
                      preview={rewardPreviews[campaignId]}
                      isWithdrawing={withdrawingId === campaignId}
                      showModeDropdown={withdrawModeOpen === campaignId}
                      showStatusDropdown={statusPanelOpen === campaignId}
                      revenue={revenueByCampaignId[campaignId]}
                      revenueLoading={revenueLoadingByCampaignId[campaignId] === true}
                      revenueError={revenueErrorByCampaignId[campaignId] ?? null}
                      onToggleWithdrawMenu={() =>
                        setWithdrawModeOpen(id => {
                          const next = id === campaignId ? null : campaignId
                          if (next != null) setStatusPanelOpen(null)
                          return next
                        })
                      }
                      onCloseMenu={() => setWithdrawModeOpen(null)}
                      onToggleStatusMenu={() => handleToggleStatusPanel(campaignId)}
                      onWithdraw={handleWithdraw}
                    />
                  ))}
                </ul>
                <div className="mt-6">
                  <Link
                    href="/create"
                    className="inline-block border border-[#65ff63]/60 bg-black/40 px-4 py-2 text-sm font-semibold uppercase tracking-wide text-[#65ff63] transition-colors hover:bg-[#65ff63]/10"
                  >
                    New campaign
                  </Link>
                </div>
              </>
            ) : (
              <div className="border border-[#65ff63]/20 bg-black/40 py-12 text-center backdrop-blur-sm">
                <p className="text-sm text-zinc-400">You have not created any campaigns yet.</p>
                <Link
                  href="/create"
                  className="mt-5 inline-block border border-[#65ff63]/60 bg-black/40 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-[#65ff63] transition-colors hover:bg-[#65ff63]/10"
                >
                  Create campaign
                </Link>
              </div>
            )}
          </section>
        )}
        </div>
      </div>
    </AppChrome>
  )
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16">
      <PageLoadingSpinner size="lg" />
      <p className="text-sm text-[#9be79b]">{label}</p>
    </div>
  )
}

function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="border border-[#65ff63]/20 bg-black/40 py-12 text-center backdrop-blur-sm">
      <p className="px-4 text-sm leading-relaxed text-zinc-400">{children}</p>
    </div>
  )
}

function ActiveCampaignCard({
  row,
  preview,
}: {
  row: CampaignRow
  preview?: RewardPreview
}) {
  const { campaignId, data } = row
  const status = getCampaignLifecycleStatus(data)
  const imageCandidates = preview?.imageCandidates ?? [FALLBACK_REWARD_IMAGE]

  return (
    <li className="flex flex-wrap items-center gap-4 border border-[#65ff63]/20 bg-black/40 p-4 backdrop-blur-sm">
      <div className="h-16 w-16 shrink-0 overflow-hidden border border-[#65ff63]/15 bg-black/40">
        <MediaImage
          candidates={imageCandidates}
          alt={preview?.name ?? `Campaign ${campaignId}`}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-bold truncate">
            {data.name?.trim() || preview?.name || `Campaign #${campaignId}`}
          </span>
          <StatusBadge status={status} />
        </div>
        <p className="mt-1 truncate text-sm text-[#9be79b]">
          {data.slug || `#${campaignId}`}
          {preview?.name ? ` · ${preview.name}` : ''}
        </p>
        <p className="text-[11px] text-zinc-500">
          Stock: {data.reward_balance} · Redeems: {data.total_redeems}
        </p>
      </div>
      <Link
        href={`/burn/${data.slug || campaignId}`}
        className="shrink-0 border border-[#65ff63]/20 px-4 py-2 text-sm uppercase tracking-wide text-[#65ff63] transition-colors hover:border-[#65ff63]/45 hover:bg-[#65ff63]/5"
      >
        Open
      </Link>
    </li>
  )
}

function CreatorCampaignRow({
  campaignId,
  data,
  userAddress,
  preview,
  isWithdrawing,
  showModeDropdown,
  showStatusDropdown,
  revenue,
  revenueLoading,
  revenueError,
  onToggleWithdrawMenu,
  onCloseMenu,
  onToggleStatusMenu,
  onWithdraw,
}: {
  campaignId: number
  data: CampaignData
  userAddress: string | null
  preview?: RewardPreview
  isWithdrawing: boolean
  showModeDropdown: boolean
  showStatusDropdown: boolean
  revenue?: CampaignRevenueResponse
  revenueLoading: boolean
  revenueError: string | null
  onToggleWithdrawMenu: () => void
  onCloseMenu: () => void
  onToggleStatusMenu: () => void
  onWithdraw: (campaignId: number, mode: 0 | 1 | 2) => void
}) {
  const status = getCampaignLifecycleStatus(data)
  const isClosed = isCampaignClosed(data)
  const canWithdraw =
    !isClosed && data.reward_balance > 0 && data.creator === userAddress

  return (
    <li
      className={`flex flex-wrap items-center gap-3 border border-[#65ff63]/20 bg-black/40 p-4 backdrop-blur-sm ${
        showModeDropdown || showStatusDropdown ? 'relative z-30' : ''
      }`}
    >
      <span className="text-lg font-bold truncate max-w-[12rem]">
        {data.name?.trim() || `#${campaignId}`}
      </span>
      <StatusBadge status={status} />
      <span className="truncate text-sm text-[#9be79b]">
        {data.slug || preview?.name || `Reward #${data.reward_token_id}`}
      </span>
      <span className="text-[11px] text-zinc-500">
        Balance: {data.reward_balance} · Redeems: {data.total_redeems}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleStatusMenu}
          className="flex items-center gap-2 border border-[#65ff63]/45 px-3 py-1.5 text-sm uppercase tracking-wide text-[#9be79b] transition-colors hover:bg-[#65ff63]/10"
          aria-expanded={showStatusDropdown}
        >
          Status
          <span
            className={`inline-block text-[11px] transition-transform duration-150 ${showStatusDropdown ? 'rotate-180' : ''}`}
            aria-hidden
          >
            ▾
          </span>
        </button>
        <Link
          href={`/burn/${data.slug || campaignId}`}
          className="border border-[#65ff63]/20 px-3 py-1.5 text-sm uppercase tracking-wide text-[#65ff63] transition-colors hover:border-[#65ff63]/45 hover:bg-[#65ff63]/5"
        >
          Open
        </Link>
        {canWithdraw && (
          <div className="relative">
            <button
              type="button"
              disabled={isWithdrawing}
              onClick={onToggleWithdrawMenu}
              className="border border-amber-500/70 px-3 py-1.5 text-sm uppercase tracking-wide text-amber-400 transition-colors hover:bg-amber-500/10 disabled:opacity-50"
            >
              {isWithdrawing ? 'Closing…' : 'Close campaign'}
            </button>
            {showModeDropdown && (
              <>
                <div className="fixed inset-0 z-10" aria-hidden onClick={onCloseMenu} />
                <div className="absolute right-0 top-full z-20 mt-1 min-w-[200px] border border-[#65ff63]/20 bg-black/90 py-2 shadow-lg backdrop-blur-sm">
                  <p className="px-3 py-1 text-xs text-zinc-500">Send balance to:</p>
                  <button
                    type="button"
                    onClick={() => onWithdraw(campaignId, 0)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[#65ff63]/10"
                  >
                    Me (creator)
                  </button>
                  <button
                    type="button"
                    onClick={() => onWithdraw(campaignId, 1)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[#65ff63]/10"
                  >
                    Community wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => onWithdraw(campaignId, 2)}
                    className="block w-full px-3 py-2 text-left text-sm text-amber-400 hover:bg-[#65ff63]/10"
                  >
                    Burn (irreversible)
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {showStatusDropdown && (
        <div className="basis-full border border-[#65ff63]/20 bg-black/60 p-3">
          <RevenueStatusPanel
            campaignName={data.name?.trim() || `Campaign #${campaignId}`}
            rewardBalance={data.reward_balance}
            totalRedeems={data.total_redeems}
            revenue={revenue}
            isLoading={revenueLoading}
            error={revenueError}
          />
        </div>
      )}
    </li>
  )
}

function RevenueStatusPanel({
  campaignName,
  rewardBalance,
  totalRedeems,
  revenue,
  isLoading,
  error,
}: {
  campaignName: string
  rewardBalance: number
  totalRedeems: number
  revenue?: CampaignRevenueResponse
  isLoading: boolean
  error: string | null
}) {
  if (isLoading) {
    return (
      <div className="py-4 text-center text-xs text-[#9be79b]">
        Loading revenue…
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-2 text-xs text-red-300">
        Revenue unavailable: {error}
      </div>
    )
  }

  if (!revenue) {
    return (
      <div className="py-2 text-xs text-zinc-400">
        Open this panel again in a few seconds if revenue is still unavailable.
      </div>
    )
  }

  return (
    <div className="space-y-3 text-xs">
      <p className="border-b border-[#65ff63]/20 pb-2 text-[#9be79b]">
        Status — {campaignName}
      </p>

      <div className="space-y-1 text-zinc-300">
        <div className="flex justify-between gap-3">
          <span>Campaign balance</span>
          <span className="font-medium text-[#9be79b]">{rewardBalance} rewards</span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Total redeems</span>
          <span className="font-medium text-[#9be79b]">{totalRedeems}</span>
        </div>
      </div>

      <div className="space-y-1 border-t border-[#65ff63]/10 pt-2 text-zinc-300">
        <p className="text-zinc-500">Redeem activity</p>
        <div className="flex justify-between gap-3">
          <span>Redeem transactions</span>
          <span className="font-medium text-[#9be79b]">{revenue.redeemTxCount}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Creator fee per unit</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.redeemCreatorFeeMutez)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Default fee (when creator fee is 0)</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.redeemDefaultFeeMutez)} per tx
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Platform surcharge</span>
          <span className="font-medium text-[#9be79b]">
            {revenue.redeemPlatformSurchargePerThousand / 10}%
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Collector cost (Q=1)</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.collectorCostAtQuantityOneMutez)} per tx
          </span>
        </div>
      </div>

      <div className="space-y-1 border-t border-[#65ff63]/10 pt-2 text-zinc-300">
        <p className="text-zinc-500">Revenue (redeem fees)</p>
        <div className="flex justify-between gap-3">
          <span>Total collected</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.fees.totalMutez)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>You (creator)</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.fees.creatorMutez)}
          </span>
        </div>
        {!revenue.creatorGetsSplit && (
          <p className="text-[11px] text-zinc-500">
            Creator fee is 0 for this campaign, so collector payments use the default fee path.
          </p>
        )}
        {revenue.creatorGetsSplit && (
          <p className="text-[11px] text-zinc-500">
            Creator fee is active. Collector cost scales with quantity and includes one platform surcharge per transaction.
          </p>
        )}
        <div className="flex justify-between gap-3">
          <span>Community</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.fees.communityMutez)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Platform</span>
          <span className="font-medium text-[#9be79b]">
            {formatTezLabelFromMutez(revenue.fees.platformMutez)}
          </span>
        </div>
      </div>

      <div className="flex justify-between gap-3 border-t border-[#65ff63]/10 pt-2 text-zinc-300">
        <span>Creation fee (platform)</span>
        <span className="font-medium text-[#9be79b]">
          {formatTezLabelFromMutez(revenue.creationFeeMutez)}
        </span>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: CampaignLifecycleStatus }) {
  const isMuted = status === 'closed' || status === 'depleted'
  return (
    <span
      className={`px-2 py-0.5 text-xs font-medium uppercase tracking-wide ${
        isMuted ? 'bg-zinc-600 text-zinc-300' : 'bg-[#65ff63]/20 text-[#65ff63]'
      }`}
    >
      {campaignLifecycleLabel(status)}
    </span>
  )
}
