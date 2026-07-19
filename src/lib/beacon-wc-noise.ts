/**
 * WalletConnect / Beacon background noise.
 *
 * After a successful Temple *extension* connect (PostMessage), Beacon still
 * leaves a WalletConnect pairing proposal open. Minutes later WC rejects with
 * `Proposal expired` (and sometimes an empty `Error`) as an unhandled rejection
 * — Next.js shows a scary overlay even though the dApp session is fine.
 */

function errorMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message || ''
  if (typeof reason === 'string') return reason
  if (reason && typeof reason === 'object' && 'message' in reason) {
    const msg = (reason as { message?: unknown }).message
    return typeof msg === 'string' ? msg : ''
  }
  return String(reason ?? '')
}

function errorStack(reason: unknown): string {
  if (reason instanceof Error && reason.stack) return reason.stack
  return ''
}

/** True for WC/Beacon rejections that must not surface as Next runtime overlays. */
export function isBeaconWalletConnectNoise(reason: unknown): boolean {
  const msg = errorMessage(reason).toLowerCase()
  const stack = errorStack(reason).toLowerCase()
  const fromWc =
    stack.includes('@walletconnect') ||
    stack.includes('walletconnect') ||
    stack.includes('beacon-transport-walletconnect')

  if (msg.includes('proposal expired')) return true
  if (msg.includes('no server responded')) return true
  if (msg.includes('the connection timed out')) return true
  // Second Next overlay: bare `Error` with empty message from the same WC util
  if (fromWc && (msg === '' || msg === 'error')) return true
  if (fromWc && msg.includes('expir')) return true

  return false
}

/**
 * Swallow WC orphan-proposal rejections so they log quietly instead of
 * Unhandled Runtime Error overlays. Returns cleanup.
 */
export function installBeaconWalletConnectNoiseGuard(): () => void {
  if (typeof window === 'undefined') return () => {}

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    if (!isBeaconWalletConnectNoise(event.reason)) return
    event.preventDefault()
    event.stopImmediatePropagation?.()
    console.warn('[beacon-wc] suppressed background rejection:', errorMessage(event.reason) || '(empty Error)')
  }

  const onError = (event: ErrorEvent) => {
    if (!isBeaconWalletConnectNoise(event.error ?? event.message)) return
    event.preventDefault()
    event.stopImmediatePropagation?.()
    console.warn('[beacon-wc] suppressed background error:', event.message || '(empty Error)')
  }

  window.addEventListener('unhandledrejection', onUnhandledRejection)
  window.addEventListener('error', onError)

  return () => {
    window.removeEventListener('unhandledrejection', onUnhandledRejection)
    window.removeEventListener('error', onError)
  }
}
