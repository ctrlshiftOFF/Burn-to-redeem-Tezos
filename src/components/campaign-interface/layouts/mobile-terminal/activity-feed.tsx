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

  return (
    <div className="shrink-0 border border-[#65ff63]/20 bg-[#0a290a]/55">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5">
        <span
          className={`font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/70 ${
            systemPowered ? '' : 'invisible'
          }`}
        >
          Activity
        </span>
      </div>
      <div ref={displayRef} className={FEED_BODY_CLASS}>
        {!systemPowered ? null : displayLog.length === 0 ? (
          <p className="text-[#65ff63]/40">Awaiting activity…</p>
        ) : (
          displayLog.map((line) =>
            line.kind === 'section' ? (
              <p
                key={line.id}
                className="mt-1.5 mb-0.5 tracking-widest text-[#65ff63]/70 first:mt-0"
              >
                — {line.text} —
              </p>
            ) : (
              <p key={line.id} className="whitespace-pre-wrap break-words">
                {line.text}
              </p>
            ),
          )
        )}
      </div>
    </div>
  )
}
