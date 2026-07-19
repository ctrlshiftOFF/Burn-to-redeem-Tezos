"use client"

import React, { useState, useEffect, useRef } from 'react'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import { applyTextGlitch as applyLetterGlitch } from '@/lib/glitch-utils'

export interface TypewriterTextProps {
  text: string
  delay?: number
  speed?: 'normal' | 'slow' | 'fast'
  /** Heavy corruption (burn / severe system glitch). Light LCD pulses use idle glitch after typing completes. */
  severeGlitch?: boolean
  className?: string
  onComplete?: () => void
}

function getCharTime(speed: 'normal' | 'slow' | 'fast'): number {
  if (speed === 'slow') return 80
  if (speed === 'fast') return 25
  return 40
}

export function TypewriterText({
  text,
  delay = 0,
  speed = 'normal',
  severeGlitch = false,
  className = '',
  onComplete,
}: TypewriterTextProps) {
  const [displayedText, setDisplayedText] = useState('')
  const [isAnimating, setIsAnimating] = useState(true)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  const isComplete = Boolean(text) && !isAnimating
  const idlePulse = useIdleGlitchPulse(isComplete && !severeGlitch)

  useEffect(() => {
    if (!text) {
      setDisplayedText('')
      setIsAnimating(false)
      return
    }

    setDisplayedText('')
    setIsAnimating(true)
    const timeoutIds: ReturnType<typeof setTimeout>[] = []
    let cancelled = false

    const delayTimeout = setTimeout(() => {
      if (cancelled) return
      const charTime = getCharTime(speed)
      let index = 0
      const textArray = text.split('')
      const typeCharacter = () => {
        if (cancelled) return
        if (index < textArray.length) {
          setDisplayedText(prev => prev + textArray[index])
          index++
          timeoutIds.push(setTimeout(typeCharacter, charTime))
        } else {
          setIsAnimating(false)
          onCompleteRef.current?.()
        }
      }
      typeCharacter()
    }, delay)
    timeoutIds.push(delayTimeout)

    return () => {
      cancelled = true
      timeoutIds.forEach(clearTimeout)
    }
  }, [text, delay, speed])

  let visibleText: string
  if (isAnimating) {
    visibleText = displayedText
  } else if (text) {
    if (severeGlitch) {
      visibleText = applyLetterGlitch(text, { severe: true, textGlitch: false })
    } else if (idlePulse) {
      visibleText = applyLetterGlitch(text, { severe: false, textGlitch: true })
    } else {
      visibleText = text
    }
  } else {
    visibleText = ''
  }

  const spanClass =
    severeGlitch && isComplete
      ? `typewriter-container ${className} animate-glitch-severe`
      : idlePulse && isComplete && !severeGlitch
        ? `typewriter-container ${className} animate-glitch`
        : `typewriter-container ${className}`

  return (
    <span className={spanClass}>
      {visibleText.replace(/undefined$/, '')}
      {isAnimating ? <span className="typewriter-cursor" /> : null}
    </span>
  )
}
