"use client"

import { useEffect, useState } from 'react'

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
 * Initial state resolves on the client immediately (not after a desktop flash).
 */
export function useLayoutVariant(): LayoutVariant {
  const [variant, setVariant] = useState<LayoutVariant>(resolveLayoutVariant)

  useEffect(() => {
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
