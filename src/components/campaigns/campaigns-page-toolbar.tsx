'use client'

import {
  LCD_CHROME_HEADER_TEXT,
  LCD_SURFACE_BORDER,
} from '@/lib/lcd-chrome'
import { SubpageToolbar } from '@/components/layout/subpage-toolbar'

export type CampaignsTab = 'active' | 'history' | 'yours'

interface CampaignsPageToolbarProps {
  tab: CampaignsTab
  onTabChange: (tab: CampaignsTab) => void
  historyCount: number
  yoursCount: number
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  onConnect: () => void
  onDisconnect: () => void
}

export function CampaignsPageToolbar({
  tab,
  onTabChange,
  historyCount,
  yoursCount,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: CampaignsPageToolbarProps) {
  const tablist = (
    <div
      className={`flex w-full items-center gap-1 border ${LCD_SURFACE_BORDER} bg-black/40 p-1 sm:w-auto`}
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
        id="history"
        label="History"
        badge={historyCount > 0 ? historyCount : undefined}
        selected={tab === 'history'}
        onSelect={() => onTabChange('history')}
      />
      <TabButton
        id="yours"
        label="Yours"
        badge={isConnected && yoursCount > 0 ? yoursCount : undefined}
        selected={tab === 'yours'}
        onSelect={() => onTabChange('yours')}
      />
    </div>
  )

  return (
    <SubpageToolbar
      title="Campaigns"
      secondary={tablist}
      isConnected={isConnected}
      isConnecting={isConnecting}
      userAddress={userAddress}
      onConnect={onConnect}
      onDisconnect={onDisconnect}
    />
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
      className={`min-h-11 flex-1 px-3 py-1.5 font-mono sm:min-h-0 sm:flex-none ${LCD_CHROME_HEADER_TEXT} transition-colors ${
        selected
          ? 'border border-[#65ff63]/60 bg-[#65ff63]/10 text-[#65ff63]'
          : 'border border-transparent text-zinc-500 hover:text-[#65ff63]/80'
      }`}
    >
      {label}
      {badge !== undefined ? (
        <span className="ml-1.5 text-zinc-400">({badge})</span>
      ) : null}
    </button>
  )
}
