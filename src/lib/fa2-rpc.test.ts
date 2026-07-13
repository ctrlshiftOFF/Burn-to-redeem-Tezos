import { describe, expect, it } from 'vitest'
import { isFa2CollectionEmptyFromStorage, resolveFa2MaxTokenId } from './fa2-rpc'

describe('resolveFa2MaxTokenId', () => {
  it('returns 0 when next_token_id is 0 (empty test FA2)', () => {
    expect(resolveFa2MaxTokenId({ next_token_id: 0 })).toBe(0)
  })

  it('does not treat 0 as missing (no fallback scan)', () => {
    expect(resolveFa2MaxTokenId({ next_token_id: 0 })).not.toBe(200)
  })

  it('caps scan at next_token_id when minted tokens exist', () => {
    expect(resolveFa2MaxTokenId({ next_token_id: 12 })).toBe(12)
  })

  it('uses last_token_id + 1 for Objkt-style FA2', () => {
    expect(resolveFa2MaxTokenId({ last_token_id: 4 })).toBe(5)
  })

  it('returns 0 when total_supply is 0', () => {
    expect(resolveFa2MaxTokenId({ total_supply: 0, token_metadata: {} })).toBe(0)
  })

  it('falls back to bounded scan when no id fields exist', () => {
    expect(resolveFa2MaxTokenId({})).toBe(200)
    expect(resolveFa2MaxTokenId({ ledger: {} })).toBe(200)
  })

  it('caps large next_token_id values', () => {
    expect(resolveFa2MaxTokenId({ next_token_id: 999 })).toBe(200)
  })
})

describe('isFa2CollectionEmptyFromStorage', () => {
  it('detects empty test FA2 via next_token_id', async () => {
    await expect(isFa2CollectionEmptyFromStorage({ next_token_id: 0 })).resolves.toBe(true)
    await expect(isFa2CollectionEmptyFromStorage({ next_token_id: 3 })).resolves.toBe(false)
  })

  it('detects empty Objkt FA2 via last_token_id and missing metadata', async () => {
    const storage = {
      last_token_id: 0,
      token_metadata: {
        get: async () => undefined,
      },
    }
    await expect(isFa2CollectionEmptyFromStorage(storage)).resolves.toBe(true)
  })

  it('detects non-empty Objkt FA2 when token 0 metadata exists', async () => {
    const storage = {
      last_token_id: 0,
      token_metadata: {
        get: async (id: number) => (id === 0 ? { token_id: 0 } : undefined),
      },
    }
    await expect(isFa2CollectionEmptyFromStorage(storage)).resolves.toBe(false)
  })

  it('detects empty metadata-only FA2 via total_supply', async () => {
    await expect(
      isFa2CollectionEmptyFromStorage({ total_supply: 0, token_metadata: { get: async () => undefined } }),
    ).resolves.toBe(true)
  })
})
