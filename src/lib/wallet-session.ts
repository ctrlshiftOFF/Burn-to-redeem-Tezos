/**
 * Tab-scoped wallet session — survives in-app navigation and mobile app switches
 * (Beacon → Temple). Cleared on explicit disconnect, or when the tab is gone
 * (`sessionStorage` does not carry to a new tab). Do not clear on `pagehide`.
 *
 * `btr-wallet-connecting` marks an in-flight Beacon permission request so a
 * remount (common when returning from Temple) does not call `clearActiveAccount`
 * and abort the handshake.
 */

export const WALLET_SESSION_KEY = 'btr-wallet-session'
export const WALLET_CONNECTING_KEY = 'btr-wallet-connecting'

export function hasWalletSession(): boolean {
  if (typeof window === 'undefined') return false
  return sessionStorage.getItem(WALLET_SESSION_KEY) === '1'
}

export function markWalletSessionActive(): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(WALLET_SESSION_KEY, '1')
  sessionStorage.removeItem(WALLET_CONNECTING_KEY)
}

export function clearWalletSession(): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(WALLET_SESSION_KEY)
  sessionStorage.removeItem(WALLET_CONNECTING_KEY)
}

export function isWalletConnecting(): boolean {
  if (typeof window === 'undefined') return false
  return sessionStorage.getItem(WALLET_CONNECTING_KEY) === '1'
}

export function markWalletConnecting(): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(WALLET_CONNECTING_KEY, '1')
}

export function clearWalletConnecting(): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(WALLET_CONNECTING_KEY)
}
