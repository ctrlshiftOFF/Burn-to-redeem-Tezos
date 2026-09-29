'use client'

import { useLayoutEffect, useState, type RefObject } from 'react'

/** Ideal LCD machine proportions (legacy Tailwind `w-[52vh]` / `h-[75vh]` / `gap-[8vh]`). */
const IDEAL_W_VH = 0.52
const IDEAL_H_VH = 0.75
const IDEAL_GAP_VH = 0.08

export interface LcdPanelFit {
  panelWidthPx: number
  panelHeightPx: number
  gapPx: number
  scale: number
}

/**
 * Scale the three LCD panels uniformly so `3×width + 2×gap` fits the row.
 * Prevents horizontal clip on laptop viewports (e.g. 1280×900).
 */
export function useLcdPanelFit(rowRef: RefObject<HTMLElement | null>): LcdPanelFit {
  const [fit, setFit] = useState<LcdPanelFit>(() => {
    if (typeof window === 'undefined') {
      return { panelWidthPx: 0, panelHeightPx: 0, gapPx: 0, scale: 1 }
    }
    return computeFit(window.innerWidth, window.innerHeight)
  })

  useLayoutEffect(() => {
    function measure() {
      const vh = window.innerHeight
      const available =
        rowRef.current?.clientWidth ??
        Math.max(0, window.innerWidth - 24)
      const next = computeFit(available, vh)
      setFit(next)
      // #region agent log
      fetch('http://127.0.0.1:7477/ingest/de49f23b-592b-4b96-b520-f80f087f445a', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Debug-Session-Id': '236fe6',
        },
        body: JSON.stringify({
          sessionId: '236fe6',
          runId: 'post-fix',
          hypothesisId: 'P1',
          location: 'use-lcd-panel-fit.ts:measure',
          message: 'LCD panel fit',
          data: {
            available,
            vh,
            ...next,
            totalSpan: 3 * next.panelWidthPx + 2 * next.gapPx,
            clipped: 3 * next.panelWidthPx + 2 * next.gapPx > available + 1,
          },
          timestamp: Date.now(),
        }),
      }).catch(() => {})
      // #endregion
    }

    measure()
    window.addEventListener('resize', measure)
    const ro =
      rowRef.current && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null
    if (rowRef.current && ro) ro.observe(rowRef.current)
    return () => {
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [rowRef])

  return fit
}

function computeFit(availableWidth: number, viewportHeight: number): LcdPanelFit {
  const idealW = IDEAL_W_VH * viewportHeight
  const idealH = IDEAL_H_VH * viewportHeight
  const idealGap = IDEAL_GAP_VH * viewportHeight
  const totalIdeal = 3 * idealW + 2 * idealGap
  const scale =
    availableWidth > 0 && totalIdeal > availableWidth
      ? availableWidth / totalIdeal
      : 1
  return {
    panelWidthPx: Math.floor(idealW * scale),
    panelHeightPx: Math.floor(idealH * scale),
    gapPx: Math.floor(idealGap * scale),
    scale,
  }
}
