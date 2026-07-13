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
import { getObjktGraphqlUrl, getRpcUrl } from '@/lib/objkt-endpoint'
import { FALLBACK_REWARD_IMAGE } from '@/lib/reward-media-url'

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
    imageCandidates: token.image ? [token.image, FALLBACK_REWARD_IMAGE] : [FALLBACK_REWARD_IMAGE],
  }
}

function parseTabParam(value: string | null): CampaignsTab {
  return value === 'yours' ? 'yours' : 'active'
}

export default function CampaignsPageContent() {
  const searchParams = useSearchParams()
  const { tezos, userAddress, isConnected, isConnecting, connectWallet } = useTezos()

  const [tab, setTab] = useState<CampaignsTab>(() => parseTabParam(searchParams.get('tab')))
  const [activeCampaigns, setActiveCampaigns] = useState<CampaignRow[]>([])
  const [creatorCampaigns, setCreatorCampaigns] = useState<CampaignRow[]>([])
  const [rewardPreviews, setRewardPreviews] = useState<Record<number, RewardPreview>>({})
  const [loadingActive, setLoadingActive] = useState(true)
  const [loadingCreator, setLoadingCreator] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null)
  const [withdrawModeOpen, setWithdrawModeOpen] = useState<number | null>(null)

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
              imageCandidates: [FALLBACK_REWARD_IMAGE],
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

  return (
    <AppChrome>
      <CampaignsPageToolbar
        tab={tab}
        onTabChange={setTab}
        yoursCount={creatorCampaigns.length}
        isConnected={isConnected}
        isConnecting={isConnecting}
        userAddress={userAddress}
        onConnect={() => connectWallet()}
      />

      <div className="mx-auto max-w-4xl p-6 font-mono text-[#65ff63]">
        {error && (
          <div className="mb-4 rounded border border-red-500/50 bg-red-950/30 p-4 text-red-300">
            {error}
          </div>
        )}

        {tab === 'active' ? (
          <section
            id="campaigns-panel-active"
            role="tabpanel"
            aria-labelledby="campaigns-tab-active"
          >
            <p className="mb-6 text-[11px] leading-snug text-[#3d9b3d]">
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
                      onToggleWithdrawMenu={() =>
                        setWithdrawModeOpen(id => (id === campaignId ? null : campaignId))
                      }
                      onCloseMenu={() => setWithdrawModeOpen(null)}
                      onWithdraw={handleWithdraw}
                    />
                  ))}
                </ul>
                <div className="mt-6">
                  <Link
                    href="/create"
                    className="inline-block rounded-lg border-2 border-[#65ff63] bg-[#0a290a] px-4 py-2 text-sm font-semibold text-[#65ff63] transition-colors hover:bg-[#14532d]"
                  >
                    New campaign
                  </Link>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-[#14532d] bg-[#061806]/80 py-12 text-center">
                <p className="text-sm text-[#9be79b]">You have not created any campaigns yet.</p>
                <Link
                  href="/create"
                  className="mt-5 inline-block rounded-lg border border-[#1f7a1f] bg-[#0a290a]/80 px-6 py-3 text-sm font-semibold text-[#65ff63] transition-colors hover:bg-[#14532d]/60"
                >
                  Create campaign
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </AppChrome>
  )
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#65ff63] border-t-transparent" />
      <p className="text-sm text-[#9be79b]">{label}</p>
    </div>
  )
}

function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-[#14532d] bg-[#061806]/80 py-12 text-center">
      <p className="px-4 text-sm leading-relaxed text-[#9be79b]">{children}</p>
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
    <li className="flex flex-wrap items-center gap-4 rounded-lg border border-[#1f7a1f]/50 bg-[#061806]/80 p-4">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded border border-[#14532d] bg-[#0a290a]">
        <MediaImage
          candidates={imageCandidates}
          alt={preview?.name ?? `Campaign ${campaignId}`}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-bold">#{campaignId}</span>
          <StatusBadge status={status} />
        </div>
        <p className="mt-1 truncate text-sm text-[#9be79b]">
          {preview?.name ?? `Reward #${data.reward_token_id}`}
        </p>
        <p className="text-[11px] text-[#3d9b3d]">
          Stock: {data.reward_balance} · Redeems: {data.total_redeems}
        </p>
      </div>
      <Link
        href={`/burn/${campaignId}`}
        className="shrink-0 rounded border border-[#14532d] px-4 py-2 text-sm text-[#65ff63] transition-colors hover:border-[#3d9b3d] hover:bg-[#0a290a]/60"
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
  onToggleWithdrawMenu,
  onCloseMenu,
  onWithdraw,
}: {
  campaignId: number
  data: CampaignData
  userAddress: string | null
  preview?: RewardPreview
  isWithdrawing: boolean
  showModeDropdown: boolean
  onToggleWithdrawMenu: () => void
  onCloseMenu: () => void
  onWithdraw: (campaignId: number, mode: 0 | 1 | 2) => void
}) {
  const status = getCampaignLifecycleStatus(data)
  const isClosed = isCampaignClosed(data)
  const canWithdraw =
    !isClosed && data.reward_balance > 0 && data.creator === userAddress

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-[#1f7a1f]/50 bg-[#061806]/80 p-4">
      <span className="text-lg font-bold">#{campaignId}</span>
      <StatusBadge status={status} />
      <span className="truncate text-sm text-[#9be79b]">
        {preview?.name ?? `Reward #${data.reward_token_id}`}
      </span>
      <span className="text-[11px] text-[#3d9b3d]">
        Balance: {data.reward_balance} · Redeems: {data.total_redeems}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <Link
          href={`/burn/${campaignId}`}
          className="rounded border border-[#14532d] px-3 py-1.5 text-sm text-[#65ff63] transition-colors hover:border-[#3d9b3d] hover:bg-[#0a290a]/60"
        >
          Open
        </Link>
        {canWithdraw && (
          <div className="relative">
            <button
              type="button"
              disabled={isWithdrawing}
              onClick={onToggleWithdrawMenu}
              className="rounded border border-amber-500 px-3 py-1.5 text-sm text-amber-400 transition-colors hover:bg-amber-500/10 disabled:opacity-50"
            >
              {isWithdrawing ? 'Closing…' : 'Close campaign'}
            </button>
            {showModeDropdown && (
              <>
                <div className="fixed inset-0 z-10" aria-hidden onClick={onCloseMenu} />
                <div className="absolute right-0 top-full z-20 mt-1 min-w-[200px] rounded-lg border border-[#14532d] bg-[#061806] py-2 shadow-lg">
                  <p className="px-3 py-1 text-xs text-[#3d9b3d]">Send balance to:</p>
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
    </li>
  )
}

function StatusBadge({ status }: { status: CampaignLifecycleStatus }) {
  const isMuted = status === 'closed' || status === 'depleted'
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${
        isMuted ? 'bg-zinc-600 text-zinc-300' : 'bg-[#65ff63]/20 text-[#65ff63]'
      }`}
    >
      {campaignLifecycleLabel(status)}
    </span>
  )
}
