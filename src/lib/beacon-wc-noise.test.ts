import { describe, expect, it } from 'vitest'
import { isBeaconWalletConnectNoise } from './beacon-wc-noise'

describe('isBeaconWalletConnectNoise', () => {
  it('matches Proposal expired', () => {
    expect(isBeaconWalletConnectNoise(new Error('Proposal expired'))).toBe(true)
  })

  it('matches No server responded', () => {
    expect(isBeaconWalletConnectNoise(new Error('No server responded.'))).toBe(true)
  })

  it('matches empty Error from WalletConnect stack', () => {
    const err = new Error('')
    err.stack = 'Error\n    at eval (node_modules/@walletconnect/utils/dist/index.es.js:1:4867)'
    expect(isBeaconWalletConnectNoise(err)).toBe(true)
  })

  it('does not match unrelated errors', () => {
    expect(isBeaconWalletConnectNoise(new Error('Failed to fetch campaign'))).toBe(false)
    expect(isBeaconWalletConnectNoise(new Error('Network request failed'))).toBe(false)
  })
})
