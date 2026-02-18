"use client"

import React, { useState, useEffect } from 'react'

export interface TypewriterTextProps {
  text: string
  delay?: number
  speed?: 'normal' | 'slow' | 'fast'
  glitched?: boolean
  applyGlitch?: (text: string) => string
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
  glitched = false,
  applyGlitch,
  className = '',
  onComplete,
}: TypewriterTextProps) {
  const [displayedText, setDisplayedText] = useState('')
  const [isAnimating, setIsAnimating] = useState(true)

  useEffect(() => {
    if (!text) return
    setDisplayedText('')
    setIsAnimating(true)
    const delayTimeout = setTimeout(() => {
      const charTime = getCharTime(speed)
      let index = 0
      const textArray = text.split('')
      const typeCharacter = () => {
        if (index < textArray.length) {
          setDisplayedText(prev => prev + textArray[index])
          index++
          setTimeout(typeCharacter, charTime)
        } else {
          setIsAnimating(false)
          onComplete?.()
        }
      }
      typeCharacter()
    }, delay)
    return () => clearTimeout(delayTimeout)
  }, [text, delay, speed, onComplete])

  const finalText =
    glitched && applyGlitch && displayedText ? applyGlitch(displayedText) : displayedText || ''
  const safeText = finalText.replace(/undefined$/, '')

  return (
    <span className={`typewriter-container ${className} ${glitched ? 'animate-glitch' : ''}`}>
      {safeText}
      {isAnimating ? <span className="typewriter-cursor" /> : null}
    </span>
  )
}
