/**
 * Real transaction error mapping for the terminal HUD.
 *
 * Wallet/contract failures are NOT theatre: the user needs to know what failed
 * and what to do next. This maps raw Taquito / Beacon / contract errors into
 * DOS-style `ERROR:` + `ACTION:` lines. Pure and dependency-free.
 */

export type TxErrorContext = 'burn' | 'redeem' | 'connect' | 'generic'

/** Best-effort extraction of a human-readable message from an unknown error. */
export function extractErrorMessage(err: unknown): string {
  if (!err) return ''
  if (typeof err === 'string') return err
  if (err instanceof Error) return err.message
  const anyErr = err as Record<string, unknown>
  const candidate =
    anyErr.message ?? anyErr.description ?? anyErr.name ?? anyErr.title
  if (typeof candidate === 'string') return candidate
  try {
    return JSON.stringify(err)
  } catch {
    return String(err)
  }
}

const GENERIC: Record<TxErrorContext, string[]> = {
  burn: ['ERROR: BURN FAILED', 'ACTION: CHECK WALLET AND TRY AGAIN'],
  redeem: ['ERROR: REDEEM FAILED', 'ACTION: CHECK WALLET AND TRY AGAIN'],
  connect: ['ERROR: WALLET CONNECTION FAILED', 'ACTION: TYPE CONNECT TO RETRY'],
  generic: ['ERROR: OPERATION FAILED', 'ACTION: TRY AGAIN'],
}

/**
 * Map an arbitrary transaction error to terminal lines.
 * Returns an array of lines (caller decides how to print).
 */
export function mapTxError(err: unknown, context: TxErrorContext = 'generic'): string[] {
  const raw = extractErrorMessage(err).toLowerCase()

  // User declined / aborted the signature in the wallet.
  if (
    raw.includes('abort') ||
    raw.includes('reject') ||
    raw.includes('denied') ||
    raw.includes('user_cancel') ||
    raw.includes('cancelled') ||
    raw.includes('canceled') ||
    raw.includes('user closed') ||
    raw.includes('not granted')
  ) {
    return ['ERROR: SIGNATURE REJECTED', 'ACTION: APPROVE IN WALLET TO CONTINUE']
  }

  // Stale / expired wallet session (Beacon / WalletConnect).
  if (raw.includes('proposal expired') || raw.includes('expired') || raw.includes('no active account')) {
    return ['ERROR: WALLET SESSION EXPIRED', 'ACTION: TYPE CONNECT TO RECONNECT']
  }

  // Not enough tez to cover fees / gas / the redeem fee.
  if (
    raw.includes('balance_too_low') ||
    raw.includes('cannot pay') ||
    raw.includes('subtraction_underflow') ||
    raw.includes('storage_exhausted') ||
    raw.includes('not enough tez') ||
    raw.includes('insufficient balance') ||
    raw.includes('empty_implicit')
  ) {
    return ['ERROR: NOT ENOUGH TEZ FOR FEES', 'ACTION: ADD TEZ TO YOUR WALLET']
  }

  // Contract guards (mirror Factory failwith strings).
  if (raw.includes('campaign_ended') || raw.includes('campaign_closed')) {
    return ['ERROR: CAMPAIGN ENDED', 'ACTION: NOTHING LEFT TO DO HERE']
  }
  if (raw.includes('no_reward') || raw.includes('reward_balance') || raw.includes('sold out') || raw.includes('insufficient_reward')) {
    return ['ERROR: NO REWARD AVAILABLE', 'ACTION: REWARDS MAY BE SOLD OUT']
  }
  if (raw.includes('insufficient_credits') || raw.includes('not enough credits')) {
    return ['ERROR: INSUFFICIENT CREDITS', 'ACTION: BURN TOKENS TO EARN CREDITS']
  }
  if (
    raw.includes('per_address_max') ||
    (raw.includes('limit') && raw.includes('redeem')) ||
    raw.includes('max_redeems')
  ) {
    if (context === 'burn') {
      return [
        'ERROR: REDEEM LIMIT REACHED FOR THIS WALLET',
        'ACTION: BURN WOULD EARN CREDITS YOU CANNOT REDEEM',
      ]
    }
    return ['ERROR: REDEEM LIMIT REACHED', 'ACTION: NO MORE REDEEMS FOR THIS WALLET']
  }
  if (raw.includes('not_operator') || raw.includes('fa2_not_operator')) {
    return ['ERROR: TOKEN APPROVAL MISSING', 'ACTION: RETRY AND APPROVE BOTH STEPS']
  }

  // Network / RPC reachability.
  if (
    raw.includes('network') ||
    raw.includes('timeout') ||
    raw.includes('timed out') ||
    raw.includes('failed to fetch') ||
    raw.includes('econn') ||
    raw.includes('rpc') ||
    raw.includes('gateway')
  ) {
    return ['ERROR: NETWORK PROBLEM', 'ACTION: CHECK CONNECTION AND RETRY']
  }

  return GENERIC[context] ?? GENERIC.generic
}
