import Link from 'next/link'
import {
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
      return 'text-[#b8ffc0] bg-[#14532d] border-[#65ff63]/70 font-semibold'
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
                {liveCampaigns.map(({ campaignId }) => (
                  <Link
                    key={campaignId}
                    href={`/burn/${campaignId}`}
                    className="px-3 py-1.5 rounded-lg border-2 border-[#4ade80]/45 text-[#b8ffc0] text-sm font-medium hover:border-[#65ff63] hover:bg-[#14532d]/60 transition-colors"
                  >
                    #{campaignId}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'active', 'closed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
                  filter === f
                    ? 'bg-green-700/60 border-2 border-[#65ff63] text-[#b8ffc0] shadow-[0_0_12px_rgba(101,255,99,0.15)]'
                    : 'border-2 border-[#4ade80]/35 text-[#9be79b] hover:border-[#65ff63] hover:text-[#b8ffc0]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className={`${adminCard} overflow-x-auto`}>
            <table className="w-full text-sm border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[#3d9b3d] bg-[#071507]/50">
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>ID</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Status</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Creator</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Burn</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Reward</th>
                  <th className={`text-right py-3 px-4 ${adminLabel}`}>Burn amt</th>
                  <th className={`text-right py-3 px-4 ${adminLabel}`}>Reward</th>
                  <th className={`text-right py-3 px-4 ${adminLabel}`}>Balance</th>
                  <th className={`text-right py-3 px-4 ${adminLabel}`}>Redeems</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Limits</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Start</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>End</th>
                  <th className={`text-left py-3 px-4 ${adminLabel}`}>Open</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ campaignId, data }) => {
                  const status = getCampaignLifecycleStatus(data)
                  return (
                    <tr
                      key={campaignId}
                      className="border-b border-[#3d9b3d]/50 hover:bg-[#14532d]/30 transition-colors text-[#d6ffd6]"
                    >
                      <td className="py-2.5 px-4">
                        <Link
                          href={`/burn/${campaignId}`}
                          className="text-[#b8ffc0] hover:text-white font-bold"
                        >
                          #{campaignId}
                        </Link>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-xs ${statusBadgeClass(status)}`}
                        >
                          {campaignLifecycleLabel(status)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#b8ffc0]" title={data.creator}>
                        {truncateAddress(data.creator)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#b8ffc0]" title={data.burn_token_contract}>
                        {truncateAddress(data.burn_token_contract, 6, 4)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#b8ffc0]" title={data.reward_token_contract}>
                        {truncateAddress(data.reward_token_contract, 6, 4)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-[#b8ffc0]">
                        {Object.keys(data.burn_amount_by_token_id ?? {}).length > 0
                          ? Object.entries(data.burn_amount_by_token_id ?? {})
                              .map(([k, v]) => `${k}:${v}`)
                              .join(', ')
                          : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{data.reward_amount}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{data.reward_balance}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{data.total_redeems}</td>
                      <td className="py-2.5 px-4 text-xs text-[#9be79b]">
                        {formatLimit(data.total_max)} / {formatLimit(data.per_address_max)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#9be79b]">{formatTimestamp(data.start_time)}</td>
                      <td className="py-2.5 px-4 text-xs text-[#9be79b]">{formatTimestamp(data.end_time)}</td>
                      <td className="py-2.5 px-4">
                        <Link
                          href={`/burn/${campaignId}`}
                          className="text-xs font-semibold text-[#b8ffc0] hover:text-white underline"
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
