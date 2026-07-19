import { describe, expect, it } from 'vitest'
import { getNextStepHint, type GuideState } from './terminal-guide'

function base(overrides: Partial<GuideState> = {}): GuideState {
  return {
    systemPowered: true,
    isConnected: true,
    isConnecting: false,
    isCampaignMode: true,
    selectedBurnCount: 0,
    burnSelectionPhase: 'select',
    burnedDisplayPhase: 'idle',
    redeemCount: 1,
    maxRedeemable: 0,
    effectiveBurnTokensCount: 2,
    hasRewardAvailable: true,
    ...overrides,
  }
}

describe('getNextStepHint', () => {
  it('typed surface asks to type CONNECT when disconnected', () => {
    expect(getNextStepHint(base({ isConnected: false }), 'typed')).toContain('Type CONNECT')
  })

  it('tap surface asks to tap Connect wallet when disconnected', () => {
    expect(getNextStepHint(base({ isConnected: false }), 'tap')).toContain('Tap Connect wallet')
    expect(getNextStepHint(base({ isConnected: false }), 'tap')).not.toContain('Type')
  })

  it('tap surface points at BATCH chip instead of typing batch N', () => {
    const hint = getNextStepHint(base({ maxRedeemable: 3 }), 'tap')
    expect(hint).toContain('BATCH')
    expect(hint).not.toContain('type a number')
  })
})
