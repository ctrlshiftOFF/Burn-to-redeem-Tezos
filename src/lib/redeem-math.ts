/**
 * Pure redeem-quantity math, shared by the state hook and the terminal.
 *
 * Extracted so the limits that gate a redeem (credits, per-address cap, global
 * cap, reward stock, on-chain max) can be unit-tested without React or Taquito.
 */

/** Hard ceiling for admin-configurable redeem quantity (matches Factory.MAX_REDEEM_QUANTITY_HARD_CAP). */
export const MAX_REDEEM_QUANTITY_HARD_CAP = 20

/**
 * Default / fallback per-tx redeem cap when the on-chain view is unavailable.
 * Prefer `getMaxRedeemQuantity` at runtime.
 */
export const MAX_REDEEM_QUANTITY = MAX_REDEEM_QUANTITY_HARD_CAP

/** Remaining redeems for one wallet (Infinity when the campaign sets no cap). */
export function computePerAddressRemaining(perAddressMax: number, userRedeems: number): number {
  return perAddressMax > 0 ? Math.max(0, perAddressMax - userRedeems) : Infinity
}

/** Remaining redeems across the whole campaign (Infinity when no global cap). */
export function computeGlobalRemaining(totalMax: number, totalRedeems: number): number {
  return totalMax > 0 ? Math.max(0, totalMax - totalRedeems) : Infinity
}

/** How many full rewards the contract can still pay out. */
export function computeRewardsRemaining(rewardBalance: number, rewardAmount: number): number {
  return Math.floor(rewardBalance / (rewardAmount || 1))
}

export interface MaxRedeemableInput {
  redeemCredits: number
  creditsPerRedeem: number
  perAddressRemaining: number
  globalRemaining: number
  rewardsRemaining: number
  /** On-chain admin cap (defaults to hard ceiling). */
  maxRedeemQuantity?: number
}

/** The most a wallet may redeem right now, capped by every relevant limit. */
export function computeMaxRedeemable(input: MaxRedeemableInput): number {
  const byCredits = Math.max(
    0,
    Math.floor(input.redeemCredits / (input.creditsPerRedeem || 1)),
  )
  const perTxCap = input.maxRedeemQuantity ?? MAX_REDEEM_QUANTITY
  return Math.min(
    byCredits,
    Number.isFinite(input.perAddressRemaining) ? input.perAddressRemaining : Infinity,
    Number.isFinite(input.globalRemaining) ? input.globalRemaining : Infinity,
    input.rewardsRemaining,
    perTxCap,
  )
}
