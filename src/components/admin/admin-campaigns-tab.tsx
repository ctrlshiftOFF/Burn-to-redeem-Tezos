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
  isCampaignClosed,
  type CampaignLifecycleStatus,
} from '@/lib/campaign-lifecycle'
import type { CampaignData } from '@/lib/factory'

export type CampaignFilter = 'all' | 'active' | 'closed'

function statusBadgeClass(status: CampaignLifecycleStatus): string {
  switch (status) {
    case 'live':
      return 'text-[#65ff63] bg-[#65ff63]/15 border-[#65ff63]/60 font-semibold'
    case 'scheduled':
      return 'text-sky-200 bg-sky-950/60 border-sky-400/60 font-semibold'
    case 'grace':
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
  onFilter: (f: CampaignFilter) => void
}

export function AdminCampaignsTab({ campaigns, filter, onFilter }: AdminCampaignsTabProps) {
  const liveCampaigns = campaigns.filter(
    (c) => getCampaignLifecycleStatus(c.data) === 'live',
  )
  const filtered =
    filter === 'active'
      ? campaigns.filter((c) => !isCampaignClosed(c.data))
      : filter === 'closed'
        ? campaigns.filter((c) => isCampaignClosed(c.data))
        : campaigns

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

          <div className={`${adminCard} overflow-x-auto`}>
            <table className="w-full min-w-[900px] border-collapse text-sm">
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
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Limits</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Start</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>End</th>
                  <th className={`px-4 py-3 text-left ${adminLabel}`}>Open</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ campaignId, data }) => {
                  const status = getCampaignLifecycleStatus(data)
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
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
