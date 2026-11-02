"use client"

import { useEffect, useState } from 'react'

interface MediaImageProps {
  /** Ordered list of candidate URLs, best first. Falls through on load error. */
  candidates: string[]
  alt: string
  className?: string
}

/**
 * Renders an <img> that walks an ordered list of candidate URLs, advancing to the
 * next one whenever the current source fails to load. Used for NFT media where the
 * primary gateway/CDN may be unavailable (e.g. Shadownet objkt CDN vs public IPFS).
 * Returns null once every candidate has failed so callers can show their own fallback.
 */
export function MediaImage({ candidates, alt, className }: MediaImageProps) {
  const [index, setIndex] = useState(0)
  const candidateKey = candidates.join('\n')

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
      loading="lazy"
      decoding="async"
      onError={() => {
        setIndex((current) => {
          const failed = candidates[current]
          let next = current + 1
          while (next < candidates.length && candidates[next] === failed) next += 1
          return next
        })
      }}
    />
  )
}
