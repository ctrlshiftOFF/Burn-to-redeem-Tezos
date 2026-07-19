const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]+$/

const SUPPORTED_PREFIXES = ['tz1', 'tz2', 'tz3', 'tz4', 'KT1']

/**
 * Lightweight Tezos address validation for request parameters.
 * This checks prefix, length, and Base58 charset.
 */
export function isValidTezosAddress(value: string | null | undefined): boolean {
  if (!value) return false
  const address = value.trim()
  if (address.length !== 36) return false
  if (!BASE58_REGEX.test(address)) return false
  return SUPPORTED_PREFIXES.some(prefix => address.startsWith(prefix))
}

/** True only for FA2 contract addresses (KT1...). */
export function isValidKt1Address(value: string | null | undefined): boolean {
  if (!value) return false
  return isValidTezosAddress(value) && value.trim().startsWith('KT1')
}
