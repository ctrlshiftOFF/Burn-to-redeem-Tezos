/**
 * Glitch text effects for the burn-redeem LCD terminal aesthetic.
 * Leet speak substitution and random error messages.
 */

const LEET_MAP: Record<string, string> = {
  a: '4', A: '4',
  e: '3', E: '3',
  i: '1', I: '1',
  o: '0', O: '0',
  s: '5', S: '5',
  t: '7', T: '7',
  g: '9', G: '9',
  l: '1', L: '1',
  z: '2', Z: '2',
  b: '8', B: '8',
  c: '(', C: '(',
  h: '#', H: '#',
}

export const ERROR_MESSAGES = [
  'ERR0R',
  'S0CC0RR0',
  '4JUD4',
  'S15T3M4_C0RRUPT0',
  'KILL_PR0C355',
  'F4T4L_3RR0R',
  'N40_C0NF14V3L',
  'M3M0RY_L34K',
  'D4T4_C0RRUPT',
  'R3B00T_N0W',
  'W4RN1NG',
  'F1L3_N0T_F0UND',
  '15_TH1S_R34L?',
  '5Y5T3M_F41LUR3',
  'C0MM4ND_F41L3D',
]

export interface ApplyTextGlitchOptions {
  severe?: boolean
  textGlitch?: boolean
}

/**
 * Apply glitch effect to text: leet speak substitution and optional error messages.
 * Returns empty string for empty input; otherwise applies glitch when options indicate.
 */
export function applyTextGlitch(
  text: string,
  options: ApplyTextGlitchOptions = {}
): string {
  if (!text) return ''
  const { severe = false, textGlitch = false } = options
  if (!textGlitch && !severe) return text

  if (severe && Math.random() < 0.4) {
    const randomError = ERROR_MESSAGES[Math.floor(Math.random() * ERROR_MESSAGES.length)]
    return text.substring(0, text.length / 2) + ' ' + randomError + ' ' + text.substring(text.length / 2)
  }

  let glitchedText = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (LEET_MAP[char] && Math.random() < (severe ? 0.9 : 0.5)) {
      glitchedText += LEET_MAP[char]
    } else if (severe && Math.random() < 0.15) {
      const extras = ['#', '$', '%', '!', '@', '*', '^', '&', '<', '>', '|', '~']
      glitchedText += extras[Math.floor(Math.random() * extras.length)]
      glitchedText += char
    } else {
      glitchedText += char
    }
  }
  return glitchedText.replace(/undefined$/, '')
}
