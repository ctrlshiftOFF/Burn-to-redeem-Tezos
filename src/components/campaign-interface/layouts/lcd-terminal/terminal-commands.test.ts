import { describe, it, expect } from 'vitest'
import {
  validateBatchValue,
  redeemUnavailableReason,
  type TerminalSession,
} from './terminal-commands'
import type { CampaignProps } from '@/lib/burn-redeem-types'

// Minimal campaign stand-in: validateBatchValue only checks for truthiness.
const fakeCampaign = {} as CampaignProps

function makeSession(overrides: Partial<TerminalSession> = {}): TerminalSession {
  return {
    isCampaignMode: true,
    campaign: fakeCampaign,
    simulationScheme: null,
    isConnected: true,
    isConnecting: false,
    userAddress: 'tz1example',
    redeemCredits: 10,
    creditsPerRedeem: 1,
    maxRedeemable: 5,
    redeemsRemaining: 5,
    redeemStatus: '',
    redeemCount: 1,
    effectiveRedeemTokensCount: 1,
    effectiveBurnTokensCount: 2,
    hasRewardAvailable: true,
    canRedeem: true,
    burnedDisplayPhase: 'idle',
    selectedBurnCount: 0,
    burnSelectionPhase: 'select',
    ...overrides,
  }
}

describe('validateBatchValue', () => {
  it('accepts a value within the allowed maximum', () => {
    const result = validateBatchValue(3, makeSession())
    expect(result.ok).toBe(true)
    expect(result.count).toBe(3)
    expect(result.lines[0]).toContain('REDEEM BATCH = 3')
  })

  it('rejects when not in campaign mode', () => {
    const result = validateBatchValue(1, makeSession({ isCampaignMode: false, campaign: null }))
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toContain('only works on a campaign')
  })

  it('rejects when the wallet is not connected', () => {
    const result = validateBatchValue(1, makeSession({ isConnected: false }))
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toBe('ERROR: CONNECT WALLET FIRST')
  })

  it('rejects when a redeem is already in progress', () => {
    const result = validateBatchValue(1, makeSession({ redeemStatus: 'redeeming' }))
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toBe('ERROR: REDEEM ALREADY IN PROGRESS')
  })

  it('rejects when the request exceeds the maximum', () => {
    const result = validateBatchValue(9, makeSession({ maxRedeemable: 5 }))
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toContain('REDEEM LIMIT EXCEEDED')
  })

  it('reports insufficient credits when nothing can be redeemed', () => {
    const result = validateBatchValue(1, makeSession({ maxRedeemable: 0, redeemCredits: 0 }))
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toContain('INSUFFICIENT CREDITS')
  })

  it('rejects a zero or negative batch', () => {
    const result = validateBatchValue(0, makeSession())
    expect(result.ok).toBe(false)
    expect(result.lines[0]).toContain('AT LEAST 1')
  })
})

describe('redeemUnavailableReason', () => {
  it('asks to connect first when disconnected', () => {
    expect(redeemUnavailableReason(makeSession({ isConnected: false }))).toBe(
      'ERROR: CONNECT WALLET FIRST',
    )
  })

  it('reports insufficient credits when below the per-redeem cost', () => {
    expect(
      redeemUnavailableReason(makeSession({ redeemCredits: 0, creditsPerRedeem: 1 })),
    ).toContain('INSUFFICIENT CREDITS')
  })

  it('reports the per-wallet limit when no redeems remain', () => {
    expect(redeemUnavailableReason(makeSession({ redeemsRemaining: 0 }))).toContain(
      'LIMIT REACHED',
    )
  })
})
