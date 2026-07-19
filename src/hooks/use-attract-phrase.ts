'use client'

import { useEffect, useState } from 'react'
import { ATTRACT_ROTATE_MS } from '@/components/campaign-interface/layouts/lcd-terminal/landing-attract'

/**
 * Cycles through attract-mode phrases on a fixed interval (arcade "attract screen").
 */
export function useAttractPhrase(
  phrases: readonly string[],
  active: boolean,
  indexOffset = 0,
): string {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!active || phrases.length === 0) {
      setIndex(0)
      return
    }

    setIndex(indexOffset % phrases.length)

    const intervalId = setInterval(() => {
      setIndex(prev => (prev + 1) % phrases.length)
    }, ATTRACT_ROTATE_MS)

    return () => clearInterval(intervalId)
  }, [active, phrases, indexOffset])

  if (!active || phrases.length === 0) return ''
  return phrases[index] ?? phrases[0]
}
