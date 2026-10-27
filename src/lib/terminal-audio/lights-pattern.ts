/**
 * Brightness and blackout phases copied from the background CSS.
 * overlayFlicker is 2.4s steps(1); overlayBlackout is 6s steps(1).
 * The audio clock divides elapsed time by those durations and reads these tables.
 */

/** [phase 0..1, brightness] — hold the latest key at or before the phase. */
export const FLICKER_KEYS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0.03, 0.95],
  [0.07, 1.02],
  [0.11, 0.9],
  [0.16, 0.97],
  [0.21, 1.01],
  [0.26, 0.88],
  [0.32, 1],
  [0.38, 0.93],
  [0.44, 0.98],
  [0.51, 0.91],
  [0.58, 1.03],
  [0.65, 0.95],
  [0.72, 0.85],
  [0.79, 0.99],
  [0.86, 0.96],
  [0.93, 0.89],
  [1, 1],
]

/** Opacity-1 windows of overlayBlackout (19–21%, 39–41%, 59–61%, 79–81%). */
export const BLACKOUT_WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [0.19, 0.22],
  [0.39, 0.42],
  [0.59, 0.62],
  [0.79, 0.82],
]

export const FLICKER_PERIOD_SEC = 2.4
export const BLACKOUT_PERIOD_SEC = 6
export const CRESCENDO_SEC = 2.5
export const SEVERE_RAMP_SEC = 0.5

function wrap01(phase: number): number {
  const t = phase % 1
  return t < 0 ? t + 1 : t
}

export function flickerBrightness(phase: number): number {
  const t = wrap01(phase)
  let brightness = FLICKER_KEYS[0][1]
  for (const [at, value] of FLICKER_KEYS) {
    if (at <= t) brightness = value
    else break
  }
  return brightness
}

export function isBlackout(phase: number): boolean {
  const t = wrap01(phase)
  return BLACKOUT_WINDOWS.some(([start, end]) => t >= start && t < end)
}
