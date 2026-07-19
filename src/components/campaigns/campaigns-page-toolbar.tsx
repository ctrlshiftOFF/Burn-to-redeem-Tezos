'use client'

import {
  LCD_CHROME_HEADER_TEXT,
  LCD_SURFACE_BORDER,
} from '@/lib/lcd-chrome'
import { SubpageToolbar } from '@/components/layout/subpage-toolbar'

export type CampaignsTab = 'active' | 'yours'

interface CampaignsPageToolbarProps {
  tab: CampaignsTab
  onTabChange: (tab: CampaignsTab) => void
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
  yoursCount,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: CampaignsPageToolbarProps) {
  return (
    <SubpageToolbar
      isConnected={isConnected}
      isConnecting={isConnecting}
      userAddress={userAddress}
      onConnect={onConnect}
      onDisconnect={onDisconnect}
      center={
        <div
          className={`flex items-center gap-1 border ${LCD_SURFACE_BORDER} bg-black/40 p-1`}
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
      }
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
      className={`px-3 py-1.5 font-mono ${LCD_CHROME_HEADER_TEXT} transition-colors ${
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
