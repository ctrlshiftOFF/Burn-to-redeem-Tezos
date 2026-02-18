/**
 * Scheme data used to drive the burn-to-redeem page in simulation mode.
 * Token images/names are real (from objkt); rest is mock until contract exists.
 */

export interface SimulationToken {
  id: string
  name: string
  image: string
  /** Edições que o usuário possui (campaign mode) */
  quantity?: number
  /** Total de edições do token */
  supply?: number
  /** Nome da coleção */
  collectionName?: string | null
}

export interface SimulationScheme {
  /** Metadata shown on the burn-to-redeem page */
  metadata: {
    name: string
    description: string
    /** URL for scheme banner (real upload or mock placeholder) */
    schemeImageUrl: string
  }
  /** Time window (ISO strings from datetime-local) */
  startTime: string
  endTime: string
  /** Total max: max number of redeems allowed for the whole scheme (0 = unlimited) */
  totalMax: number
  /** Per address max: max redeems per wallet (0 = unlimited) */
  perAddressMax: number
  /** Burn: tokens the user can select to burn (real images) */
  burnTokens: SimulationToken[]
  /** Reward token shown in redeem panel (real image) */
  rewardToken: SimulationToken
  /** Allow all tokens in collection vs specific list */
  allowAll: boolean
  burnAmount: number
  /** Per-token burn amount (tokenId -> amount for 1 credit). When absent, use burnAmount for all. */
  burnAmountByTokenId?: Record<string, number>
  rewardAmount: number
}

const STORAGE_KEY = 'burn-to-redeem-simulation-scheme'

export function saveSimulationScheme(scheme: SimulationScheme): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scheme))
  } catch (e) {
    console.warn('Failed to save simulation scheme', e)
  }
}

export function getSimulationScheme(): SimulationScheme | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SimulationScheme
  } catch {
    return null
  }
}

export function clearSimulationScheme(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {}
}
