import { AdminMetricCard, AdminTabHeader } from '@/components/admin/admin-ui'
import { TEZ_SIGN } from '@/lib/format-tez'

interface AdminOverviewTabProps {
  platformFee: number | null
  contractBalance: number | null
  totalCampaigns: number
  activeCount: number
  closedCount: number
  totalRedeems: number
  totalRewardBalanceLocked: number
}

export function AdminOverviewTab({
  platformFee,
  contractBalance,
  totalCampaigns,
  activeCount,
  closedCount,
  totalRedeems,
  totalRewardBalanceLocked,
}: AdminOverviewTabProps) {
  return (
    <section className="flex flex-col gap-6">
      <AdminTabHeader
        title="Overview"
        description={`Factory metrics at a glance. All monetary values are shown in ${TEZ_SIGN}.`}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <AdminMetricCard label="Platform fee" tezMutez={platformFee} value="—" />
        <AdminMetricCard label="Factory balance" tezMutez={contractBalance} value="—" />
        <AdminMetricCard label="Total campaigns" value={totalCampaigns} />
        <AdminMetricCard
          label="Open campaigns"
          value={activeCount}
          sub="Scheduled, live, grace, or depleted"
        />
        <AdminMetricCard label="Closed campaigns" value={closedCount} />
        <AdminMetricCard label="Total redeems" value={totalRedeems} />
        <AdminMetricCard
          label="Reward balance locked"
          value={totalRewardBalanceLocked}
          sub="Tokens still held in the factory"
        />
      </div>
    </section>
  )
}
