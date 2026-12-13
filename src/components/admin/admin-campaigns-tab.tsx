import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AdminButtonPrimary,
  AdminButtonSecondary,
  adminCard,
  adminHint,
  adminLabel,
  AdminTabHeader,
  truncateAddress,
} from '@/components/admin/admin-ui'
import {
  campaignLifecycleLabel,
  getCampaignLifecycleStatus,
  GRACE_PERIOD_SECONDS,
  isCampaignClosed,
  type CampaignLifecycleStatus,
} from '@/lib/campaign-lifecycle'
import type { CampaignData } from '@/lib/factory'
import { formatTezFromMutez } from '@/lib/format-tez'
import type {
  AdminRevenueResponse,
  CampaignRevenueResponse,
} from '@/lib/campaign-revenue-types'

export type CampaignFilter = 'all' | 'active' | 'closed'

function statusBadgeClass(status: CampaignLifecycleStatus): string {
  switch (status) {
    case 'live':
      return 'text-[#65ff63] bg-[#65ff63]/15 border-[#65ff63]/60 font-semibold'
    case 'scheduled':
      return 'text-sky-200 bg-sky-950/60 border-sky-400/60 font-semibold'
    case 'creator-grace':
      return 'text-[#65ff63] bg-[#65ff63]/15 border-[#65ff63]/60 font-semibold'
    case 'ended-grace':
      return 'text-amber-200 bg-amber-950/50 border-amber-400/60 font-semibold'
    case 'depleted':
      return 'text-orange-200 bg-orange-950/50 border-orange-400/60 font-semibold'
    case 'closed':
      return 'text-zinc-200 bg-zinc-800/80 border-zinc-500/60 font-semibold'
  }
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

function formatLimit(n: number): string {
  if (n === 0) return '∞'
  return String(n)
}

interface AdminCampaignsTabProps {
  campaigns: { campaignId: number; data: CampaignData }[]
  filter: CampaignFilter
  gracePeriodSeconds?: number
  onFilter: (f: CampaignFilter) => void
}

export function AdminCampaignsTab({
  campaigns,
  filter,
  gracePeriodSeconds = GRACE_PERIOD_SECONDS,
  onFilter,
}: AdminCampaignsTabProps) {
  const statusOf = (data: CampaignData) =>
    getCampaignLifecycleStatus(data, new Date(), gracePeriodSeconds)
  const liveCampaigns = campaigns.filter((c) => statusOf(c.data) === 'live')
  const filtered =
    filter === 'active'
      ? campaigns.filter((c) => !isCampaignClosed(c.data, new Date(), gracePeriodSeconds))
      : filter === 'closed'
        ? campaigns.filter((c) => isCampaignClosed(c.data, new Date(), gracePeriodSeconds))
        : campaigns
  const campaignIdKey = useMemo(
    () => campaigns.map(({ campaignId }) => campaignId).join(','),
    [campaigns],
  )
  const [revenueByCampaignId, setRevenueByCampaignId] = useState<Record<number, CampaignRevenueResponse>>({})
  const [revenueTotals, setRevenueTotals] = useState<AdminRevenueResponse['totals'] | null>(null)
  const [revenueLoading, setRevenueLoading] = useState(false)
  const [revenueError, setRevenueError] = useState<string | null>(null)

  useEffect(() => {
    if (campaigns.length === 0) {
      setRevenueByCampaignId({})
      setRevenueTotals(null)
      setRevenueError(null)
      return
    }

    let cancelled = false
    const controller = new AbortController()

    async function loadRevenue() {
      setRevenueLoading(true)
      setRevenueError(null)
      try {
        const response = await fetch('/api/admin/revenue', {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(payload?.error ?? 'Failed to load admin revenue')
        }

        const payload = (await response.json()) as AdminRevenueResponse
        if (cancelled) return
        const nextByCampaignId = payload.campaigns.reduce<Record<number, CampaignRevenueResponse>>(
          (map, campaign) => {
            map[campaign.campaignId] = campaign
            return map
          },
          {},
        )
        setRevenueByCampaignId(nextByCampaignId)
        setRevenueTotals(payload.totals)
      } catch (err: unknown) {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Failed to load admin revenue'
        setRevenueError(message)
      } finally {
        if (!cancelled) setRevenueLoading(false)
      }
    }

    void loadRevenue()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [campaignIdKey, campaigns])

  return (
    <section className="flex flex-col gap-6">
      <AdminTabHeader
        title="Campaigns"
        description="Browse and open campaigns. Quick links show live campaigns only."
      />

      {campaigns.length === 0 ? (
        <p className={`text-sm ${adminHint}`}>No campaigns yet.</p>
      ) : (
        <>
          <div className={`${adminCard} p-4`}>
            <p className={`${adminLabel} mb-3`}>Live campaigns</p>
            {liveCampaigns.length === 0 ? (
              <p className={`text-sm ${adminHint}`}>None right now.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {liveCampaigns.map(({ campaignId, data }) => (
                  <Link
                    key={campaignId}
                    href={`/burn/${data.slug || campaignId}`}
                    className="border border-[#65ff63]/45 px-3 py-1.5 text-sm font-medium text-[#65ff63] transition-colors hover:border-[#65ff63] hover:bg-[#65ff63]/10"
                  >
                    {data.name?.trim() || `#${campaignId}`}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'active', 'closed'] as const).map((f) => (
              filter === f ? (
                <AdminButtonPrimary
                  key={f}
                  type="button"
                  onClick={() => onFilter(f)}
                  className="px-3 py-1.5 text-sm capitalize"
                >
                  {f}
                </AdminButtonPrimary>
              ) : (
                <AdminButtonSecondary
                  key={f}
                  type="button"
                  onClick={() => onFilter(f)}
                  className="px-3 py-1.5 text-sm capitalize"
                >
                  {f}
                </AdminButtonSecondary>
              )
            ))}
          </div>

          {(revenueLoading || revenueError) && (
            <p className={`text-xs ${revenueError ? 'text-red-300' : adminHint}`}>
              {revenueError ? `Revenue unavailable: ${revenueError}` : 'Loading revenue metrics…'}
            </p>
          )}

          <div className={`${adminCard} overflow-x-auto`}>
            <table className="w-full min-w-[1450px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#65ff63]/20 bg-black/35">
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>ID</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Status</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Creator</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Burn</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Reward</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Burn amt</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Reward</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Balance</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Redeems</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Redeem txs</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Fees total</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Creator</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Community</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Platform</th>
                  <th className={`px-4 py-3 text-right ${adminLabel}`}>Create fee</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Limits</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Start</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>End</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Open</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ campaignId, data }) => {
                  const status = statusOf(data)
                  const revenue = revenueByCampaignId[campaignId]
                  return (
                    <tr
                      key={campaignId}
                      className="border-b border-[#65ff63]/15 text-zinc-300 transition-colors hover:bg-[#65ff63]/5"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/burn/${data.slug || campaignId}`}
                          className="font-bold text-[#65ff63] hover:text-white"
                        >
                          {data.name?.trim() || `#${campaignId}`}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block border px-2 py-0.5 text-xs ${statusBadgeClass(status)}`}
                        >
                          {campaignLifecycleLabel(status)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-zinc-400" title={data.creator}>
                        {truncateAddress(data.creator)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-zinc-400" title={data.burn_token_contract}>
                        {truncateAddress(data.burn_token_contract, 6, 4)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-zinc-400" title={data.reward_token_contract}>
                        {truncateAddress(data.reward_token_contract, 6, 4)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-zinc-400">
                        {Object.keys(data.burn_amount_by_token_id ?? {}).length > 0
                          ? Object.entries(data.burn_amount_by_token_id ?? {})
                              .map(([k, v]) => `${k}:${v}`)
                              .join(', ')
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{data.reward_amount}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{data.reward_balance}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{data.total_redeems}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? revenue.redeemTxCount : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? formatTezFromMutez(revenue.fees.totalMutez) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? formatTezFromMutez(revenue.fees.creatorMutez) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? formatTezFromMutez(revenue.fees.communityMutez) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? formatTezFromMutez(revenue.fees.platformMutez) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {revenue ? formatTezFromMutez(revenue.creationFeeMutez) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-400">
                        {formatLimit(data.total_max)} / {formatLimit(data.per_address_max)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-400">{formatTimestamp(data.start_time)}</td>
                      <td className="px-4 py-2.5 text-xs text-zinc-400">{formatTimestamp(data.end_time)}</td>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/burn/${data.slug || campaignId}`}
                          className="text-xs font-semibold text-[#65ff63] underline hover:text-white"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  )
                })}
                {revenueTotals && (
                  <tr className="border-t border-[#65ff63]/30 bg-black/35 text-[#9be79b]">
                    <td className="px-4 py-2.5 font-semibold" colSpan={9}>
                      Revenue totals
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{revenueTotals.redeemTxCount}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTezFromMutez(revenueTotals.feesTotalMutez)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTezFromMutez(revenueTotals.feesCreatorMutez)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTezFromMutez(revenueTotals.feesCommunityMutez)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTezFromMutez(revenueTotals.feesPlatformMutez)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatTezFromMutez(revenueTotals.creationFeesMutez)}
                    </td>
                    <td colSpan={4} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
