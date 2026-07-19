import { describe, expect, it, beforeEach, vi } from 'vitest'
import {
  WALLET_CONNECTING_KEY,
  WALLET_SESSION_KEY,
  clearWalletConnecting,
  clearWalletSession,
  hasWalletSession,
  isWalletConnecting,
  markWalletConnecting,
  markWalletSessionActive,
} from './wallet-session'

describe('wallet-session', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    const session = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
      clear: () => {
        store.clear()
      },
    }
    vi.stubGlobal('window', { sessionStorage: session })
    vi.stubGlobal('sessionStorage', session)
  })

  it('starts without an active session', () => {
    expect(hasWalletSession()).toBe(false)
    expect(isWalletConnecting()).toBe(false)
  })

  it('marks and clears tab session', () => {
    markWalletSessionActive()
    expect(hasWalletSession()).toBe(true)
    expect(sessionStorage.getItem(WALLET_SESSION_KEY)).toBe('1')

    clearWalletSession()
    expect(hasWalletSession()).toBe(false)
  })

  it('tracks in-flight connect and clears it when session becomes active', () => {
    markWalletConnecting()
    expect(isWalletConnecting()).toBe(true)
    expect(sessionStorage.getItem(WALLET_CONNECTING_KEY)).toBe('1')

    markWalletSessionActive()
    expect(hasWalletSession()).toBe(true)
    expect(isWalletConnecting()).toBe(false)
  })

  it('clearWalletConnecting leaves an active session alone', () => {
    markWalletSessionActive()
    markWalletConnecting()
    clearWalletConnecting()
    expect(hasWalletSession()).toBe(true)
    expect(isWalletConnecting()).toBe(false)
  })
})
