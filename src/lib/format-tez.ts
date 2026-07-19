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

/** Format mutez as tez string for UI. */
export function formatTezFromMutez(mutez: number): string {
  return formatTez(mutezToTez(mutez))
}

/** Format mutez as "X TEZ" label. */
export function formatTezLabelFromMutez(mutez: number): string {
  return `${formatTezFromMutez(mutez)} TEZ`
}

/** Parse user tez input to mutez for on-chain calls. */
export function tezInputToMutez(tez: number): number {
  return Math.round(tez * 1_000_000)
}
