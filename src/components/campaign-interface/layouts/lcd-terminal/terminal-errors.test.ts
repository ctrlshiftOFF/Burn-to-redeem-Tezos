import { describe, it, expect } from 'vitest'
import { mapTxError, extractErrorMessage } from './terminal-errors'

describe('extractErrorMessage', () => {
  it('reads Error.message', () => {
    expect(extractErrorMessage(new Error('boom'))).toBe('boom')
  })
  it('reads a plain string', () => {
    expect(extractErrorMessage('nope')).toBe('nope')
  })
  it('falls back to nested message/description fields', () => {
    expect(extractErrorMessage({ description: 'rpc down' })).toBe('rpc down')
  })
})

describe('mapTxError', () => {
  it('detects a user-rejected signature', () => {
    expect(mapTxError(new Error('User aborted the request'))[0]).toBe('ERROR: SIGNATURE REJECTED')
  })

  it('detects insufficient tez for fees', () => {
    expect(mapTxError(new Error('balance_too_low'))[0]).toBe('ERROR: NOT ENOUGH TEZ FOR FEES')
  })

  it('detects an expired wallet session', () => {
    expect(mapTxError(new Error('Proposal expired'))[0]).toBe('ERROR: WALLET SESSION EXPIRED')
  })

  it('detects a network problem', () => {
    expect(mapTxError(new Error('Failed to fetch'))[0]).toBe('ERROR: NETWORK PROBLEM')
  })

  it('maps a contract redeem-limit guard', () => {
    expect(mapTxError(new Error('PER_ADDRESS_MAX reached'))[0]).toBe('ERROR: REDEEM LIMIT REACHED')
  })

  it('maps per-address max on burn to credits-cannot-redeem copy', () => {
    expect(mapTxError(new Error('PER_ADDRESS_MAX_REACHED'), 'burn')).toEqual([
      'ERROR: REDEEM LIMIT REACHED FOR THIS WALLET',
      'ACTION: BURN WOULD EARN CREDITS YOU CANNOT REDEEM',
    ])
  })

  it('falls back to a context-specific generic message', () => {
    expect(mapTxError(new Error('weird unknown thing'), 'redeem')).toEqual([
      'ERROR: REDEEM FAILED',
      'ACTION: CHECK WALLET AND TRY AGAIN',
    ])
  })

  it('always returns an ERROR line plus an ACTION line', () => {
    const lines = mapTxError(undefined, 'connect')
    expect(lines).toHaveLength(2)
    expect(lines[0].startsWith('ERROR:')).toBe(true)
    expect(lines[1].startsWith('ACTION:')).toBe(true)
  })
})
