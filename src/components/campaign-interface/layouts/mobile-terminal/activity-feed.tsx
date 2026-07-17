"use client"

import React from 'react'
import type { DisplayLogItem } from '@/hooks/use-burn-redeem-state'

interface ActivityFeedProps {
  displayLog: DisplayLogItem[]
  displayRef: React.RefObject<HTMLDivElement | null>
  systemPowered: boolean
}

const VISIBLE_LINES = 4

export function ActivityFeed({ displayLog, displayRef, systemPowered }: ActivityFeedProps) {
  const [expanded, setExpanded] = React.useState(false)
  const lines = displayLog.slice(-(expanded ? 12 : VISIBLE_LINES))

  if (!systemPowered) {
    return (
      <div className="rounded border border-zinc-700/80 bg-[#0a290a]/90 px-3 py-2">
        <p className="font-mono text-[10px] uppercase tracking-wide text-[#65ff63]/50">
          System offline — power on to begin
        </p>
      </div>
    )
  }

  return (
    <div className="rounded border border-zinc-700/80 bg-[#0a290a]/90">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/70">
          Activity
        </span>
        {displayLog.length > VISIBLE_LINES && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="font-mono text-[10px] uppercase text-[#65ff63]/70 hover:text-[#65ff63]"
          >
            {expanded ? 'Less' : 'More'}
          </button>
        )}
      </div>
      <div
        ref={displayRef}
        className={`overflow-y-auto px-3 py-2 font-mono text-[10px] leading-relaxed text-[#65ff63] ${
          expanded ? 'max-h-36' : 'max-h-20'
        }`}
      >
        {lines.length === 0 ? (
          <p className="text-[#65ff63]/40">Awaiting activity…</p>
        ) : (
          lines.map((line) => (
            <p key={line.id} className="whitespace-pre-wrap break-words">
              {line.text}
            </p>
          ))
        )}
      </div>
    </div>
  )
}
