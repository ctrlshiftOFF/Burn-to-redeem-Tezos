"use client"

import React from 'react'
import type { DisplayLogItem } from '@/hooks/use-burn-redeem-state'

interface ActivityFeedProps {
  displayLog: DisplayLogItem[]
  displayRef: React.RefObject<HTMLDivElement | null>
  systemPowered: boolean
}

/** Fixed rectangular window. Log is a left-aligned terminal and scrolls only when it overflows. */
const FEED_BODY_CLASS =
  'min-h-0 flex-1 overflow-y-auto px-3 py-2 text-left font-mono text-[10px] leading-relaxed text-[#65ff63]'

export function ActivityFeed({ displayLog, displayRef, systemPowered }: ActivityFeedProps) {
  React.useEffect(() => {
    const el = displayRef.current
    if (!el || !systemPowered) return
    el.scrollTop = el.scrollHeight
  }, [displayLog, displayRef, systemPowered])

  return (
    <div className="flex h-40 shrink-0 flex-col overflow-hidden border border-[#65ff63]/20 bg-[#0a290a]/55">
      <div className={`flex items-center justify-start px-3 py-1.5 ${systemPowered ? 'border-b border-zinc-800' : ''}`}>
        <span
          className={`text-left font-mono text-[10px] uppercase tracking-widest text-[#65ff63]/70 ${
            systemPowered ? '' : 'invisible'
          }`}
        >
          Activity
        </span>
      </div>
      {systemPowered ? (
        <div ref={displayRef} className={FEED_BODY_CLASS}>
          {displayLog.length === 0 ? (
            <p className="text-left text-[#65ff63]/40">Awaiting activity…</p>
          ) : (
            displayLog.map((line) =>
              line.kind === 'section' ? (
                <p
                  key={line.id}
                  className="mt-1.5 mb-0.5 text-left tracking-widest text-[#65ff63]/70 first:mt-0"
                >
                  — {line.text} —
                </p>
              ) : (
                <p key={line.id} className="whitespace-pre-wrap break-words text-left">
                  {line.text}
                </p>
              ),
            )
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1" />
      )}
    </div>
  )
}
