"use client"

import { useLayoutEffect, useState } from 'react'

export type LayoutVariant = 'desktop' | 'mobile'

function resolveLayoutVariant(): LayoutVariant {
  if (typeof window === 'undefined') return 'desktop'

  const desktop = window.matchMedia('(min-width: 1024px)')
  const tabletLandscape = window.matchMedia('(min-width: 768px) and (orientation: landscape)')

  if (desktop.matches || tabletLandscape.matches) return 'desktop'
  return 'mobile'
}

/**
 * Chooses between the 3-panel desktop layout and the guided mobile shell.
 * Breakpoints follow docs/updates/mobile-strategy.md §4.
 *
 * Returns `null` until after mount so SSR and the first client paint match
 * (no hydration mismatch, no desktop→mobile flash). Resolved in
 * `useLayoutEffect` before the browser paints.
 */
export function useLayoutVariant(): LayoutVariant | null {
  const [variant, setVariant] = useState<LayoutVariant | null>(null)

  useLayoutEffect(() => {
    const update = () => setVariant(resolveLayoutVariant())
    update()

    const desktop = window.matchMedia('(min-width: 1024px)')
    const tabletLandscape = window.matchMedia('(min-width: 768px) and (orientation: landscape)')

    desktop.addEventListener('change', update)
    tabletLandscape.addEventListener('change', update)
    return () => {
      desktop.removeEventListener('change', update)
      tabletLandscape.removeEventListener('change', update)
    }
  }, [])

  return variant
}
