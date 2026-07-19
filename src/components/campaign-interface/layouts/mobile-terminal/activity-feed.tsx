"use client"

import React from 'react'
import type { DisplayLogItem } from '@/hooks/use-burn-redeem-state'

interface ActivityFeedProps {
  displayLog: DisplayLogItem[]
  displayRef: React.RefObject<HTMLDivElement | null>
  systemPowered: boolean
}

/** Fixed viewport for ~4 lines — does not grow with log length. */
const FEED_BODY_CLASS =
  'h-[5.5rem] overflow-y-auto overscroll-contain px-3 py-2 font-mono text-[10px] leading-relaxed text-[#65ff63] [scrollbar-width:thin] [scrollbar-color:rgba(101,255,99,0.35)_transparent]'

export function ActivityFeed({ displayLog, displayRef, systemPowered }: ActivityFeedProps) {
  React.useEffect(() => {
    const el = displayRef.current
    if (!el || !systemPowered) return
    el.scrollTop = el.scrollHeight
  }, [displayLog, displayRef, systemPowered])

  if (!systemPowered) {
    return (
      <div className="rounded border border-zinc-700/80 bg-[#0a290a]/90">
        <div className="flex items-center border-b border-zinc-800 px-3 py-1.5">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/40">
            Activity
          </span>
        </div>
        <div className="flex h-[5.5rem] items-center px-3 py-2">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[#65ff63]/50">
            System offline — power on to begin
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded border border-zinc-700/80 bg-[#0a290a]/90">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/70">
          Activity
        </span>
      </div>
      <div ref={displayRef} className={FEED_BODY_CLASS}>
        {displayLog.length === 0 ? (
          <p className="text-[#65ff63]/40">Awaiting activity…</p>
        ) : (
          displayLog.map((line) => (
            <p key={line.id} className="whitespace-pre-wrap break-words">
              {line.text}
            </p>
          ))
        )}
      </div>
    </div>
  )
}
