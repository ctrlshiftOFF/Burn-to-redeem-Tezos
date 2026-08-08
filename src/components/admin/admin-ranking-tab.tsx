import { useEffect, useMemo, useState } from 'react'
import {
  AdminButtonPrimary,
  AdminButtonSecondary,
  adminCard,
  adminHint,
  adminInput,
  adminLabel,
  AdminTabHeader,
  truncateAddress,
} from '@/components/admin/admin-ui'
import type { AdminLeaderboardResponse } from '@/lib/campaign-leaderboard-types'
import type { CampaignData } from '@/lib/factory'

type ParticipantSort = 'activity' | 'burns' | 'redeems' | 'quantity'
type CreatorSort = 'redeems' | 'campaigns' | 'open-campaigns'

interface AdminRankingTabProps {
  campaigns: { campaignId: number; data: CampaignData }[]
}

function compareParticipants(sort: ParticipantSort) {
  return (
    a: AdminLeaderboardResponse['participants'][number],
    b: AdminLeaderboardResponse['participants'][number],
  ): number => {
    if (sort === 'burns') {
      if (b.burnTxCount !== a.burnTxCount) return b.burnTxCount - a.burnTxCount
      if (b.activityScore !== a.activityScore) return b.activityScore - a.activityScore
      return b.redeemQuantity - a.redeemQuantity
    }
    if (sort === 'redeems') {
      if (b.redeemTxCount !== a.redeemTxCount) return b.redeemTxCount - a.redeemTxCount
      if (b.redeemQuantity !== a.redeemQuantity) return b.redeemQuantity - a.redeemQuantity
      return b.activityScore - a.activityScore
    }
    if (sort === 'quantity') {
      if (b.redeemQuantity !== a.redeemQuantity) return b.redeemQuantity - a.redeemQuantity
      if (b.redeemTxCount !== a.redeemTxCount) return b.redeemTxCount - a.redeemTxCount
      return b.activityScore - a.activityScore
    }

    if (b.activityScore !== a.activityScore) return b.activityScore - a.activityScore
    if (b.redeemQuantity !== a.redeemQuantity) return b.redeemQuantity - a.redeemQuantity
    return b.campaignCount - a.campaignCount
  }
}

function compareCreators(
  sort: CreatorSort,
): (
  a: AdminLeaderboardResponse['creators'][number],
  b: AdminLeaderboardResponse['creators'][number],
) => number {
  return (a, b) => {
    if (sort === 'campaigns') {
      if (b.campaignCount !== a.campaignCount) return b.campaignCount - a.campaignCount
      return b.totalRedeems - a.totalRedeems
    }
    if (sort === 'open-campaigns') {
      if (b.activeCampaignCount !== a.activeCampaignCount)
        return b.activeCampaignCount - a.activeCampaignCount
      return b.totalRedeems - a.totalRedeems
    }

    if (b.totalRedeems !== a.totalRedeems) return b.totalRedeems - a.totalRedeems
    return b.campaignCount - a.campaignCount
  }
}

export function AdminRankingTab({ campaigns }: AdminRankingTabProps) {
  const campaignOptions = useMemo(
    () =>
      campaigns
        .map(({ campaignId, data }) => ({
          campaignId,
          label: data.name?.trim() || `#${campaignId}`,
        }))
        .sort((a, b) => a.campaignId - b.campaignId),
    [campaigns],
  )
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('all')
  const [participantSort, setParticipantSort] = useState<ParticipantSort>('activity')
  const [creatorSort, setCreatorSort] = useState<CreatorSort>('redeems')
  const [payload, setPayload] = useState<AdminLeaderboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function loadLeaderboard() {
      setLoading(true)
      setError(null)
      try {
        const campaignScope =
          selectedCampaignId === 'all' ? '' : `?campaignId=${encodeURIComponent(selectedCampaignId)}`
        const response = await fetch(`/api/admin/leaderboard${campaignScope}`, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) {
          const responsePayload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(responsePayload?.error ?? 'Failed to load admin leaderboard')
        }
        const responsePayload = (await response.json()) as AdminLeaderboardResponse
        if (cancelled) return
        setPayload(responsePayload)
      } catch (err: unknown) {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Failed to load admin leaderboard'
        setError(message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadLeaderboard()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [selectedCampaignId])

  const participants = useMemo(() => {
    if (!payload) return []
    return [...payload.participants].sort(compareParticipants(participantSort))
  }, [payload, participantSort])

  const creators = useMemo(() => {
    if (!payload) return []
    return [...payload.creators].sort(compareCreators(creatorSort))
  }, [payload, creatorSort])

  return (
    <section className="flex flex-col gap-6">
      <AdminTabHeader
        title="Ranking"
        description="Global activity ranking from TzKT operations. Scope can be filtered by campaign."
      />

      <div className={`${adminCard} p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end`}>
        <label className="flex flex-col gap-2">
          <span className={adminLabel}>Campaign scope</span>
          <select
            value={selectedCampaignId}
            onChange={(event) => setSelectedCampaignId(event.target.value)}
            className={`${adminInput} max-w-sm`}
          >
            <option value="all">All campaigns</option>
            {campaignOptions.map((campaign) => (
              <option key={campaign.campaignId} value={String(campaign.campaignId)}>
                #{campaign.campaignId} — {campaign.label}
              </option>
            ))}
          </select>
        </label>
        <p className={`${adminHint} text-right`}>
          {payload?.scope.campaignId != null
            ? `Scoped to campaign #${payload.scope.campaignId}${payload.scope.campaignName ? ` (${payload.scope.campaignName})` : ''}`
            : 'Scoped to all campaigns'}
        </p>
      </div>

      {(loading || error) && (
        <p className={`text-xs ${error ? 'text-red-300' : adminHint}`}>
          {error ? `Leaderboard unavailable: ${error}` : 'Loading leaderboard metrics…'}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className={`${adminCard} p-4`}>
          <p className={adminLabel}>Burn txs</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-zinc-200">{payload?.totals.burnTxCount ?? '—'}</p>
        </div>
        <div className={`${adminCard} p-4`}>
          <p className={adminLabel}>Redeem txs</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-zinc-200">{payload?.totals.redeemTxCount ?? '—'}</p>
        </div>
        <div className={`${adminCard} p-4`}>
          <p className={adminLabel}>Redeem quantity</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-zinc-200">{payload?.totals.redeemQuantity ?? '—'}</p>
        </div>
        <div className={`${adminCard} p-4`}>
          <p className={adminLabel}>Participants</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-zinc-200">
            {payload?.totals.participantCount ?? '—'}
          </p>
        </div>
        <div className={`${adminCard} p-4`}>
          <p className={adminLabel}>Creators</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-zinc-200">{payload?.totals.creatorCount ?? '—'}</p>
        </div>
      </div>

      <div className={`${adminCard} overflow-x-auto`}>
        <div className="px-4 py-3 border-b border-[#65ff63]/20 bg-black/35 flex flex-wrap items-center gap-2">
          <p className={`${adminLabel} mr-2`}>Top participants</p>
          {(['activity', 'burns', 'redeems', 'quantity'] as const).map((sort) =>
            participantSort === sort ? (
              <AdminButtonPrimary key={sort} onClick={() => setParticipantSort(sort)} className="px-3 py-1.5 text-xs">
                {sort}
              </AdminButtonPrimary>
            ) : (
              <AdminButtonSecondary key={sort} onClick={() => setParticipantSort(sort)} className="px-3 py-1.5 text-xs">
                {sort}
              </AdminButtonSecondary>
            ),
          )}
        </div>
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#65ff63]/20 bg-black/20">
              <th className={`px-4 py-3 text-left ${adminLabel}`}>#</th>
              <th className={`px-4 py-3 text-left ${adminLabel}`}>Wallet</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Activity</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Burn txs</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Redeem txs</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Redeem qty</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Campaigns</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((row, index) => (
              <tr key={row.address} className="border-b border-[#65ff63]/15 hover:bg-[#65ff63]/5">
                <td className="px-4 py-2.5 text-zinc-400 tabular-nums">{index + 1}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-zinc-300" title={row.address}>
                  {truncateAddress(row.address)}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.activityScore}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.burnTxCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.redeemTxCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.redeemQuantity}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.campaignCount}</td>
              </tr>
            ))}
            {participants.length === 0 && (
              <tr>
                <td className={`px-4 py-4 ${adminHint}`} colSpan={7}>
                  No participant activity found for this scope.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={`${adminCard} overflow-x-auto`}>
        <div className="px-4 py-3 border-b border-[#65ff63]/20 bg-black/35 flex flex-wrap items-center gap-2">
          <p className={`${adminLabel} mr-2`}>Top creators</p>
          {(['redeems', 'campaigns', 'open-campaigns'] as const).map((sort) =>
            creatorSort === sort ? (
              <AdminButtonPrimary key={sort} onClick={() => setCreatorSort(sort)} className="px-3 py-1.5 text-xs">
                {sort}
              </AdminButtonPrimary>
            ) : (
              <AdminButtonSecondary key={sort} onClick={() => setCreatorSort(sort)} className="px-3 py-1.5 text-xs">
                {sort}
              </AdminButtonSecondary>
            ),
          )}
        </div>
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#65ff63]/20 bg-black/20">
              <th className={`px-4 py-3 text-left ${adminLabel}`}>#</th>
              <th className={`px-4 py-3 text-left ${adminLabel}`}>Creator</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Total redeems</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Campaigns</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Open</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Closed</th>
              <th className={`px-4 py-3 text-right ${adminLabel}`}>Reward balance</th>
            </tr>
          </thead>
          <tbody>
            {creators.map((row, index) => (
              <tr key={row.address} className="border-b border-[#65ff63]/15 hover:bg-[#65ff63]/5">
                <td className="px-4 py-2.5 text-zinc-400 tabular-nums">{index + 1}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-zinc-300" title={row.address}>
                  {truncateAddress(row.address)}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.totalRedeems}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.campaignCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.activeCampaignCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.closedCampaignCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{row.totalRewardBalance}</td>
              </tr>
            ))}
            {creators.length === 0 && (
              <tr>
                <td className={`px-4 py-4 ${adminHint}`} colSpan={7}>
                  No creator activity found for this scope.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
