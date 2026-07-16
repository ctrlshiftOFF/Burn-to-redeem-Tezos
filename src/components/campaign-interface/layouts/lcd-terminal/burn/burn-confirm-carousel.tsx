"use client"

import React from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { MediaImage } from '@/components/ui/media-image'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'
import { applyTextGlitch } from '@/lib/glitch-utils'

interface BurnConfirmCarouselProps {
  items: SelectedBurnItem[]
  isFragmenting: boolean
  severeGlitchMode: boolean
  displayShake: boolean
  displayOffset: boolean
}

const SWIPE_OFFSET_THRESHOLD = 50
const SWIPE_VELOCITY_THRESHOLD = 500

function FragmentParticles() {
  return (
    <>
      {Array.from({ length: 12 }, (_, index) => {
        const angle = (index / 12) * 2 * Math.PI
        const style = {
          left: '50%',
          top: '50%',
          marginLeft: -6,
          marginTop: -6,
          animation: 'particleFly 1.5s ease-out forwards',
          '--px': `${Math.cos(angle) * 120}px`,
          '--py': `${Math.sin(angle) * 120}px`,
          animationDelay: `${index * 0.05}s`,
        } as React.CSSProperties

        return (
          <span
            key={index}
            className="absolute z-20 h-3 w-3 rounded-sm bg-[#65ff63] opacity-80 mix-blend-screen"
            style={style}
          />
        )
      })}
    </>
  )
}

export function BurnConfirmCarousel({
  items,
  isFragmenting,
  severeGlitchMode,
  displayShake,
  displayOffset,
}: BurnConfirmCarouselProps) {
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [direction, setDirection] = React.useState(0)
  const itemIds = items.map(item => item.token.id).join('|')
  const isTitleGlitching = useIdleGlitchPulse(!isFragmenting && items.length > 0)

  React.useEffect(() => {
    setCurrentIndex(0)
    setDirection(0)
  }, [itemIds])

  const currentItem = items[currentIndex] ?? items[0]
  if (!currentItem) return null

  const hasMultipleItems = items.length > 1
  const canGoPrevious = currentIndex > 0
  const canGoNext = currentIndex < items.length - 1
  const rawTitle = currentItem.token.name || `TOKEN #${currentItem.token.id}`
  const title =
    severeGlitchMode || isTitleGlitching
      ? applyTextGlitch(rawTitle, {
          severe: severeGlitchMode,
          textGlitch: isTitleGlitching && !severeGlitchMode,
        })
      : rawTitle

  function moveTo(nextIndex: number) {
    const boundedIndex = Math.max(0, Math.min(items.length - 1, nextIndex))
    if (boundedIndex === currentIndex) return
    setDirection(boundedIndex > currentIndex ? 1 : -1)
    setCurrentIndex(boundedIndex)
  }

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (
      info.offset.x <= -SWIPE_OFFSET_THRESHOLD ||
      info.velocity.x <= -SWIPE_VELOCITY_THRESHOLD
    ) {
      moveTo(currentIndex + 1)
      return
    }
    if (
      info.offset.x >= SWIPE_OFFSET_THRESHOLD ||
      info.velocity.x >= SWIPE_VELOCITY_THRESHOLD
    ) {
      moveTo(currentIndex - 1)
    }
  }

  return (
    <div
      className={`flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-2 ${
        displayShake ? 'animate-shake' : ''
      } ${displayOffset ? 'animate-offset' : ''} ${
        severeGlitchMode ? 'animate-distortion-wave' : ''
      }`}
    >
      {!isFragmenting && (
        <p
          className={`max-w-full break-words px-2 text-center font-mono text-xs text-[#65ff63] ${
            severeGlitchMode || isTitleGlitching ? 'animate-glitch' : ''
          }`}
        >
          {title}
        </p>
      )}

      <div className="flex min-h-0 w-full items-center justify-center gap-1">
        {hasMultipleItems && !isFragmenting && (
          <button
            type="button"
            onClick={() => moveTo(currentIndex - 1)}
            disabled={!canGoPrevious}
            aria-label="Previous burn token"
            className="flex h-8 w-7 flex-shrink-0 items-center justify-center border border-[#65ff63] font-mono text-lg text-[#65ff63] transition-colors enabled:hover:bg-[#1a5f1a] disabled:opacity-25"
          >
            ‹
          </button>
        )}

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={currentItem.token.id}
              custom={direction}
              variants={{
                enter: (slideDirection: number) => ({
                  x: slideDirection >= 0 ? 80 : -80,
                  opacity: 0,
                }),
                center: { x: 0, opacity: 1 },
                exit: (slideDirection: number) => ({
                  x: slideDirection >= 0 ? -80 : 80,
                  opacity: 0,
                }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: 'easeOut' }}
              drag={hasMultipleItems && !isFragmenting ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={handleDragEnd}
              className={`relative inline-flex max-w-full cursor-grab items-center justify-center overflow-hidden rounded active:cursor-grabbing ${
                isFragmenting ? 'animate-fragment-out' : ''
              } ${severeGlitchMode ? 'animate-glitch' : ''}`}
            >
              <MediaImage
                candidates={currentItem.token.imageCandidates ?? [currentItem.token.image]}
                alt={currentItem.token.name || `NFT #${currentItem.token.id}`}
                className="block h-auto max-h-[min(34vh,260px)] w-auto max-w-[min(34vh,260px)] rounded object-contain mix-blend-screen"
              />
              {currentItem.amount > 1 && (
                <span className="pointer-events-none absolute right-1 top-1 z-10 rounded border border-[#65ff63] bg-[#0a290a] px-1.5 py-0.5 font-mono text-[10px] text-[#65ff63]">
                  x{currentItem.amount}
                </span>
              )}
              <div className="pointer-events-none absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
              {isFragmenting && <FragmentParticles />}
              {severeGlitchMode && (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-[#ff0000] opacity-5 mix-blend-overlay" />
                  <div className="pointer-events-none absolute inset-0 left-[2px] bg-[#00ff00] opacity-5 mix-blend-overlay" />
                  <div className="pointer-events-none absolute inset-0 left-[-2px] bg-[#0000ff] opacity-5 mix-blend-overlay" />
                  <div className="pointer-events-none absolute left-0 top-[25%] h-[3px] w-full animate-glitchLine bg-[#65ff63]/20" />
                  <div className="pointer-events-none absolute left-0 top-[75%] h-[2px] w-full animate-glitchLine bg-[#ff2222]/20" />
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {hasMultipleItems && !isFragmenting && (
          <button
            type="button"
            onClick={() => moveTo(currentIndex + 1)}
            disabled={!canGoNext}
            aria-label="Next burn token"
            className="flex h-8 w-7 flex-shrink-0 items-center justify-center border border-[#65ff63] font-mono text-lg text-[#65ff63] transition-colors enabled:hover:bg-[#1a5f1a] disabled:opacity-25"
          >
            ›
          </button>
        )}
      </div>

      {hasMultipleItems && !isFragmenting && (
        <p className="font-mono text-[10px] tabular-nums text-[#65ff63]">
          {currentIndex + 1} / {items.length}
        </p>
      )}
    </div>
  )
}
