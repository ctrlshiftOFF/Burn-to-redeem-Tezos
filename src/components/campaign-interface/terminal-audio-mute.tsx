'use client'

import { useSyncExternalStore } from 'react'
import {
  getTerminalAudioMuted,
  setTerminalAudioMuted,
  subscribeTerminalAudio,
  unlockTerminalAudio,
} from '@/lib/terminal-audio/engine'

interface TerminalAudioMuteProps {
  compact?: boolean
  className?: string
}

export function TerminalAudioMute({ compact = false, className = '' }: TerminalAudioMuteProps) {
  const muted = useSyncExternalStore(subscribeTerminalAudio, getTerminalAudioMuted, () => false)

  return (
    <button
      type="button"
      aria-label={muted ? 'Sound off' : 'Sound on'}
      aria-pressed={!muted}
      onClick={() => {
        unlockTerminalAudio()
        setTerminalAudioMuted(!muted)
      }}
      className={className}
    >
      {compact ? (muted ? 'Mute' : 'Snd') : muted ? 'Muted' : 'Sound'}
    </button>
  )
}
