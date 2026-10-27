import { describe, expect, it } from 'vitest'
import { diffAudioCues, type AudioCueSnapshot } from './cues'

function snap(partial: Partial<AudioCueSnapshot> = {}): AudioCueSnapshot {
  return {
    systemPowered: false,
    controlDisplayBooted: false,
    burnDisplayBooted: false,
    redeemDisplayBooted: false,
    displayGlitch: false,
    textGlitchEffect: false,
    severeGlitchMode: false,
    overlayCrescendo: false,
    ...partial,
  }
}

describe('diffAudioCues', () => {
  it('emits power-on, then a phosphor pop per panel', () => {
    const off = snap()
    const powered = snap({ systemPowered: true })
    expect(diffAudioCues(off, powered).map(cue => cue.type)).toEqual(['powerOn'])

    const control = snap({ systemPowered: true, controlDisplayBooted: true })
    expect(diffAudioCues(powered, control)).toEqual([{ type: 'panelBoot', panel: 'control' }])

    const burn = snap({
      systemPowered: true,
      controlDisplayBooted: true,
      burnDisplayBooted: true,
    })
    expect(diffAudioCues(control, burn)).toEqual([{ type: 'panelBoot', panel: 'burn' }])
  })

  it('sounds display glitches on the rising edge only', () => {
    const idle = snap({ systemPowered: true })
    const glitching = snap({ systemPowered: true, displayGlitch: true })
    expect(diffAudioCues(idle, glitching).map(cue => cue.type)).toEqual(['displayGlitch'])
    expect(diffAudioCues(glitching, glitching)).toEqual([])
    expect(diffAudioCues(glitching, idle)).toEqual([])
  })

  it('sounds about half of text-glitch edges', () => {
    const idle = snap({ systemPowered: true })
    const text = snap({ systemPowered: true, textGlitchEffect: true })
    expect(diffAudioCues(idle, text, () => 0).map(cue => cue.type)).toEqual(['textGlitch'])
    expect(diffAudioCues(idle, text, () => 0.9)).toEqual([])
  })

  it('does not boot a panel or glitch while the system is off', () => {
    const off = snap()
    const bootedOff = snap({ controlDisplayBooted: true, displayGlitch: true })
    expect(diffAudioCues(off, bootedOff)).toEqual([])
  })

  it('ends severe mode and crescendo before the power-off sweep', () => {
    const burning = snap({
      systemPowered: true,
      severeGlitchMode: true,
      overlayCrescendo: true,
    })
    expect(diffAudioCues(burning, snap()).map(cue => cue.type)).toEqual([
      'severeEnd',
      'crescendoEnd',
      'powerOff',
    ])
  })

  it('returns to the severe bed when the crescendo flag drops first', () => {
    const burning = snap({
      systemPowered: true,
      severeGlitchMode: true,
      overlayCrescendo: true,
    })
    const stillSevere = snap({ systemPowered: true, severeGlitchMode: true })
    expect(diffAudioCues(burning, stillSevere).map(cue => cue.type)).toEqual(['crescendoEnd'])
  })
})
