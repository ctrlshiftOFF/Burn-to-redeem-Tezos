'use client'

import { useEffect, useState } from 'react'

/**
 * Random brief pulses for LCD preview titles — occasional letter glitch, not constant.
 */
export function useIdleGlitchPulse(active: boolean): boolean {
  const [pulse, setPulse] = useState(false)

  useEffect(() => {
    if (!active) {
      setPulse(false)
      return
    }

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout>

    function scheduleNext() {
      const waitMs = 4800 + Math.random() * 5200
      timeoutId = setTimeout(() => {
        if (cancelled) return
        setPulse(true)
        const pulseMs = 260 + Math.random() * 280
        setTimeout(() => {
          if (!cancelled) setPulse(false)
        }, pulseMs)
        scheduleNext()
      }, waitMs)
    }

    scheduleNext()
    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [active])

  return pulse
}
