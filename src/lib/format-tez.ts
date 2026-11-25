/** Tezos currency sign. Always render it after the amount. */
export const TEZ_SIGN = 'ꜩ'

/** Convert on-chain mutez to tez. */
export function mutezToTez(mutez: number): number {
  return mutez / 1_000_000
}

/** Format tez for display (trims trailing zeros). */
export function formatTez(tez: number): string {
  if (!Number.isFinite(tez) || tez < 0) return '0'
  if (tez === 0) return '0'
  return tez.toFixed(6).replace(/\.?0+$/, '')
}

/** Format a tez number with the currency sign after it. */
export function formatTezAmount(tez: number): string {
  return `${formatTez(tez)} ${TEZ_SIGN}`
}

/** Format mutez as tez string for UI. */
export function formatTezFromMutez(mutez: number): string {
  return formatTez(mutezToTez(mutez))
}

/** Format mutez as "X ꜩ". */
export function formatTezLabelFromMutez(mutez: number): string {
  return formatTezAmount(mutezToTez(mutez))
}

/** Deploy fee label. A zero platform fee reads as free. */
export function formatDeployFeeLabel(mutez: number): string {
  if (!Number.isFinite(mutez) || mutez <= 0) return 'Free'
  return formatTezLabelFromMutez(mutez)
}

/** Parse user tez input to mutez for on-chain calls. */
export function tezInputToMutez(tez: number): number {
  return Math.round(tez * 1_000_000)
}
