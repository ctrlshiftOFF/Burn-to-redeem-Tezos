/**
 * Terminal copy (the "screenplay" of the MS-DOS layer).
 *
 * Pure string builders only — no React, no side effects. Keeping all user-facing
 * terminal text in one place makes copy review, i18n and tests trivial, and lets
 * the future mobile (single-panel) layout reuse the exact same wording.
 */

/** Multi-line HELP text (split into lines by addToDisplay). */
export function buildHelpText(): string {
  const line = (cmd: string, desc: string) => `${cmd}: ${desc}`
  return [
    'HELP',
    line('CONNECT', 'Wallet pairing'),
    line('GUIDE', 'Suggest your next step'),
    line('CREATE', 'Create a new campaign (Y/N)'),
    line('CAMPAIGNS', 'Active campaigns directory (Y/N)'),
    line('BURN', 'Burn flow (Y/N)'),
    line('REDEEM', 'Redeem flow (Y/N)'),
    line('STATUS', 'Session snapshot (STATUS REFRESH reloads on-chain)'),
    line('BATCH', 'Set redeem batch size'),
    line('TUTORIAL', 'How it works'),
    line('EXIT', 'Power off (Y/N)'),
  ].join('\n')
}

/** Multi-line TUTORIAL text. */
export function buildTutorialText(): string {
  const line = (step: string, desc: string) => `${step}: ${desc}`
  return [
    'TUTORIAL',
    line('1', 'Power on (switch below).'),
    line('2', 'CONNECT links your wallet.'),
    line('3', 'CREATE or CAMPAIGNS opens pages (Y/N).'),
    line('4', 'Burn: pick tokens, CONTINUE, sign in wallet.'),
    line('5', 'Credits show on the redeem bar.'),
    line('6', 'Batch redeem: tap BATCH on the redeem panel, then type a number here (e.g. batch 3).'),
    line('7', 'Redeem: tap REDEEM, sign in wallet.'),
  ].join('\n')
}

/** Y/N confirmation prompts per action command. */
export const PROMPT_CONFIRM: Record<string, string> = {
  create: 'Navigate to /create? (Y/N)',
  campaigns: 'Navigate to /campaigns? (Y/N)',
  burn: 'Execute burn? (Y/N)',
  redeem: 'Execute redeem? (Y/N)',
  exit: 'Shutdown system? (Y/N)',
}

export const BATCH_PROMPT_INTRO = 'Enter how many credits to use below.'
export const BATCH_HELP = 'Add a number of credits to use after batch. Example: batch 3.'
export const BATCH_GUARD_HINT = "Use 'batch' to open guided input."
export const BATCH_EXIT = 'EXITING BATCH ENTRY MODE'

/** Batch only makes sense for 2+ redeems; below that, a single REDEEM is enough. */
export const BATCH_NEEDS_CREDITS_LINES = [
  'ERROR: BATCH NEEDS AT LEAST 2 CREDITS',
  'ACTION: BURN TOKENS TO EARN MORE CREDITS',
]

/** Batch blocked by per-address/global limit or reward stock (credits are fine). */
export const BATCH_LIMITED_LINES = [
  'ERROR: BATCH UNAVAILABLE (LIMIT OR STOCK)',
  'ACTION: ONLY 1 REDEEM POSSIBLE NOW — USE REDEEM',
]

export function formatWalletRedeemsLeft(redeemsRemaining: number): string {
  return Number.isFinite(redeemsRemaining)
    ? `WALLET REDEEMS LEFT: ${redeemsRemaining}`
    : 'WALLET REDEEMS LEFT: NO CAP'
}

/** Block shown when the user lacks credits to batch-redeem. */
export function insufficientCreditsBatchLines(
  redeemCredits: number,
  redeemsRemaining: number,
  maxRedeemable: number,
): string {
  return [
    'ERROR: INSUFFICIENT CREDITS',
    'ACTION REQUIRED: BURN TOKENS TO EARN CREDITS',
    `YOUR CREDITS: ${redeemCredits}`,
    formatWalletRedeemsLeft(redeemsRemaining),
    `MAX REDEEMS NOW: ${maxRedeemable}`,
  ].join('\n')
}

/** Block shown when a batch request exceeds what the wallet may redeem now. */
export function redeemLimitExceededLines(
  requested: number,
  redeemCredits: number,
  redeemsRemaining: number,
  maxRedeemable: number,
): string {
  return [
    'ERROR: REDEEM LIMIT EXCEEDED',
    `REQUESTED: ${requested}`,
    `YOUR CREDITS: ${redeemCredits}`,
    formatWalletRedeemsLeft(redeemsRemaining),
    `MAX REDEEMS NOW: ${maxRedeemable}`,
  ].join('\n')
}
