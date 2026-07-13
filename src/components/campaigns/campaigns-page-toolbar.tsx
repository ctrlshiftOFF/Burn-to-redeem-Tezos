'use client'

export type CampaignsTab = 'active' | 'yours'

interface CampaignsPageToolbarProps {
  tab: CampaignsTab
  onTabChange: (tab: CampaignsTab) => void
  yoursCount: number
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  onConnect: () => void
}

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function CampaignsPageToolbar({
  tab,
  onTabChange,
  yoursCount,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
}: CampaignsPageToolbarProps) {
  return (
    <div className="border-b border-[#14532d] bg-black/60 px-4 py-3 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 rounded-lg border border-[#14532d] bg-[#061806]/80 p-1"
          role="tablist"
          aria-label="Campaign views"
        >
          <TabButton
            id="active"
            label="Active"
            selected={tab === 'active'}
            onSelect={() => onTabChange('active')}
          />
          <TabButton
            id="yours"
            label="Yours"
            badge={isConnected && yoursCount > 0 ? yoursCount : undefined}
            selected={tab === 'yours'}
            onSelect={() => onTabChange('yours')}
          />
        </div>

        <div className="shrink-0">
          {isConnected && userAddress ? (
            <span
              className="inline-block rounded border border-[#14532d] bg-[#0a290a]/60 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wide text-[#9be79b] sm:text-[11px]"
              title={userAddress}
            >
              {shortenAddress(userAddress)}
            </span>
          ) : (
            <button
              type="button"
              disabled={isConnecting}
              onClick={onConnect}
              className="rounded border border-[#14532d] bg-[#0a290a]/60 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#65ff63] transition-colors hover:border-[#3d9b3d] hover:bg-[#14532d]/40 disabled:opacity-50 sm:text-[11px]"
            >
              {isConnecting ? 'Connecting…' : 'Connect'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function TabButton({
  id,
  label,
  badge,
  selected,
  onSelect,
}: {
  id: string
  label: string
  badge?: number
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      id={`campaigns-tab-${id}`}
      role="tab"
      aria-selected={selected}
      aria-controls={`campaigns-panel-${id}`}
      onClick={onSelect}
      className={`rounded px-3 py-1.5 font-mono text-[10px] uppercase tracking-wide transition-colors sm:text-[11px] ${
        selected
          ? 'border border-[#1f7a1f] bg-[#0a290a]/80 text-[#65ff63] shadow-[0_0_8px_rgba(101,255,99,0.15)]'
          : 'border border-transparent text-[#3d9b3d] hover:text-[#65ff63]/80'
      }`}
    >
      {label}
      {badge !== undefined ? (
        <span className="ml-1.5 text-[#9be79b]">({badge})</span>
      ) : null}
    </button>
  )
}
