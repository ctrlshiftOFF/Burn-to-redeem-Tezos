import { describe, expect, it } from 'vitest'
import {
  formatDeployFeeLabel,
  formatTez,
  formatTezFromMutez,
  formatTezLabelFromMutez,
  tezInputToMutez,
} from '@/lib/format-tez'

describe('formatTez', () => {
  it('formats and trims trailing zeros', () => {
    expect(formatTez(5)).toBe('5')
    expect(formatTez(0.5)).toBe('0.5')
    expect(formatTez(1.5)).toBe('1.5')
  })

  it('converts mutez to tez label', () => {
    expect(formatTezFromMutez(5_000_000)).toBe('5')
    expect(formatTezLabelFromMutez(5_000_000)).toBe('5 ꜩ')
  })

  it('labels a zero deploy fee as free', () => {
    expect(formatDeployFeeLabel(0)).toBe('Free')
    expect(formatDeployFeeLabel(5_000_000)).toBe('5 ꜩ')
  })

  it('converts tez input to mutez', () => {
    expect(tezInputToMutez(5)).toBe(5_000_000)
    expect(tezInputToMutez(0.5)).toBe(500_000)
  })
})
