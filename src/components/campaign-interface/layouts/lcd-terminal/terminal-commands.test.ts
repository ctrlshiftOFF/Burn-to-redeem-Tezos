import { describe, it, expect, vi } from 'vitest'
import {
  validateBatchValue,
  redeemUnavailableReason,
  canUseBatch,
  batchUnavailableLines,
  tryOpenBatchPrompt,
  redeemGuideAfterBatch,
  type TerminalSession,
  type TerminalActions,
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

describe('canUseBatch', () => {
  it('allows batch when 2+ redeems are possible', () => {
    expect(canUseBatch(makeSession({ maxRedeemable: 2 }))).toBe(true)
  })

  it('blocks batch when only 1 redeem is possible', () => {
    expect(canUseBatch(makeSession({ maxRedeemable: 1 }))).toBe(false)
  })

  it('blocks batch with no credits at all', () => {
    expect(canUseBatch(makeSession({ maxRedeemable: 0, redeemCredits: 0 }))).toBe(false)
  })

  it('blocks batch when not connected', () => {
    expect(canUseBatch(makeSession({ isConnected: false }))).toBe(false)
  })

  it('blocks batch while a redeem is in progress', () => {
    expect(canUseBatch(makeSession({ redeemStatus: 'redeeming' }))).toBe(false)
  })
})

describe('batchUnavailableLines', () => {
  it('tells the user to burn for more credits below 2 credits', () => {
    const lines = batchUnavailableLines(
      makeSession({ maxRedeemable: 1, redeemCredits: 1, creditsPerRedeem: 1 }),
    )
    expect(lines[0]).toContain('AT LEAST 2 CREDITS')
  })

  it('reports a limit/stock cap when credits suffice but redeems do not', () => {
    const lines = batchUnavailableLines(
      makeSession({ maxRedeemable: 1, redeemCredits: 10, creditsPerRedeem: 1 }),
    )
    expect(lines[0]).toContain('LIMIT OR STOCK')
  })
})

describe('redeemGuideAfterBatch', () => {
  it('points at REDEEM with the batch size', () => {
    const hint = redeemGuideAfterBatch(makeSession({ redeemCount: 1, maxRedeemable: 5 }), 5)
    expect(hint).toBe('NEXT: Tap REDEEM to claim 5 rewards.')
  })
})

describe('tryOpenBatchPrompt', () => {
  function makeActions(): TerminalActions {
    return {
      print: vi.fn(),
      setPendingConfirm: vi.fn(),
      setAwaitingBatch: vi.fn(),
      setTerminalInput: vi.fn(),
      focusInput: vi.fn(),
      setRedeemCount: vi.fn(),
      navigate: vi.fn(),
      startProcess: vi.fn(),
      doRedeem: vi.fn(),
      toggleSystemPower: vi.fn(),
      connectWallet: vi.fn().mockResolvedValue(undefined),
      refreshOnChain: vi.fn(),
    }
  }

  it('opens batch mode when allowed', () => {
    const actions = makeActions()
    const opened = tryOpenBatchPrompt(makeSession({ maxRedeemable: 3 }), actions)
    expect(opened).toBe(true)
    expect(actions.setAwaitingBatch).toHaveBeenCalledWith(true)
  })

  it('does not enter batch mode when blocked, and prints a reason', () => {
    const actions = makeActions()
    const opened = tryOpenBatchPrompt(makeSession({ maxRedeemable: 1 }), actions)
    expect(opened).toBe(false)
    expect(actions.setAwaitingBatch).not.toHaveBeenCalled()
    expect(actions.print).toHaveBeenCalled()
  })
})
