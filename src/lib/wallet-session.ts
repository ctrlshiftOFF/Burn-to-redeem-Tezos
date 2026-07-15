/** Tab-scoped wallet session — survives in-app navigation, cleared on tab close or explicit disconnect. */

export const WALLET_SESSION_KEY = 'btr-wallet-session'

export function hasWalletSession(): boolean {
  if (typeof window === 'undefined') return false
  return sessionStorage.getItem(WALLET_SESSION_KEY) === '1'
}

export function markWalletSessionActive(): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(WALLET_SESSION_KEY, '1')
}

export function clearWalletSession(): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(WALLET_SESSION_KEY)
}
