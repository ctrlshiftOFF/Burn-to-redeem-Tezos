/**
 * Bridges mobile terminal power state to AppChrome's MobileChromeMenu.
 * MobileTerminalLayout registers on mount; menu reads via useSyncExternalStore.
 */

export interface MobileTerminalPowerApi {
  systemPowered: boolean
  toggleSystemPower: () => void
}

let current: MobileTerminalPowerApi | null = null
const listeners = new Set<() => void>()

export function registerMobileTerminalPower(api: MobileTerminalPowerApi | null) {
  current = api
  listeners.forEach((listener) => listener())
}

export function subscribeMobileTerminalPower(onStoreChange: () => void) {
  listeners.add(onStoreChange)
  return () => {
    listeners.delete(onStoreChange)
  }
}

export function getMobileTerminalPowerSnapshot() {
  return current
}
