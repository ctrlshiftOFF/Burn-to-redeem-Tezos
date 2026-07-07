/**
 * Landing-page attract mode copy — arcade-style rotating hints on idle burn/redeem panels.
 */

export const BURN_ATTRACT_PHRASES = [
  'BURN TOKENS. EARN CREDITS. CLAIM REWARDS.',
  'EACH CAMPAIGN IS A SELF-CONTAINED CHAMBER.',
  'CREATE ON TEZOS. DEPLOY ON FACTORY.',
] as const

/** Complementary output-side lines; staggered vs burn via index offset in the hook. */
export const REDEEM_ATTRACT_PHRASES = [
  'BURN TOKENS. EARN CREDITS. CLAIM REWARDS.',
  'CREDITS UNLOCK THE REWARD VAULT.',
  'OPEN A CAMPAIGN TO ARM THE CYCLE.',
] as const

export const ATTRACT_ROTATE_MS = 8000
