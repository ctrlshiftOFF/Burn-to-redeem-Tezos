'use client'

import { useEffect, useState } from 'react'

interface MediaImageProps {
  /** Ordered list of candidate URLs, best first. Falls through on load error. */
  candidates: string[]
  alt: string
  className?: string
}

/**
 * Renders an img for the first candidate and steps forward only when that
 * source fails. Each candidate is its own img so a mobile WebKit error on
 * one src cannot replay onto the next. The last candidate is the placeholder.
 */
export function MediaImage({ candidates, alt, className }: MediaImageProps) {
  const candidateKey = candidates.join('\n')
  const [index, setIndex] = useState(0)

  useEffect(() => {
    setIndex(0)
  }, [candidateKey])

  const src = candidates[index]
  if (!src) return null

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      className={className}
      decoding="async"
      onError={() => setIndex(current => (current < candidates.length - 1 ? current + 1 : current))}
    />
  )
}
