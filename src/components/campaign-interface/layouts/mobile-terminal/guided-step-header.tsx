'use client'

export type GuidedStep = 'burn' | 'redeem'

interface GuidedStepHeaderProps {
  step: GuidedStep
  burnSubPhase: 'select' | 'confirm'
  canJumpToRedeem: boolean
  onStepChange: (step: GuidedStep) => void
  /** When false, steps stay in the shell but are non-interactive. */
  systemPowered?: boolean
}

/**
 * Browser-style Burn / Redeem tabs that sit above the module bezel.
 * Active tab shares the panel fill and merges into the top border.
 * Select vs confirm stays on the primary CTA, not in these labels.
 */
export function GuidedStepHeader({
  step,
  burnSubPhase: _burnSubPhase,
  canJumpToRedeem,
  onStepChange,
  systemPowered = true,
}: GuidedStepHeaderProps) {
  void _burnSubPhase
  const burnActive = step === 'burn'
  const redeemActive = step === 'redeem'
  const lit = systemPowered

  const tabBase =
    'relative z-10 -mb-px flex min-h-8 items-center justify-center px-3 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors'

  function tabClass(active: boolean, enabled: boolean): string {
    if (!lit) {
      return `${tabBase} cursor-default border border-b-0 border-[#65ff63]/15 text-[#65ff63]/20`
    }
    if (active) {
      return `${tabBase} border border-b-0 border-[#65ff63]/20 bg-[#0a290a]/55 text-[#65ff63]`
    }
    if (enabled) {
      return `${tabBase} border border-[#65ff63]/20 bg-black/30 text-[#65ff63]/55 hover:text-[#65ff63]/85`
    }
    return `${tabBase} cursor-not-allowed border border-[#65ff63]/15 bg-transparent text-[#65ff63]/25`
  }

  return (
    <nav
      className="flex shrink-0 items-end justify-start gap-0.5 px-0"
      aria-label="Burn and redeem steps"
      aria-disabled={!lit}
      role="tablist"
    >
      <button
        type="button"
        role="tab"
        aria-selected={burnActive}
        onClick={() => lit && onStepChange('burn')}
        disabled={!lit}
        className={tabClass(burnActive, true)}
      >
        Burn
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={redeemActive}
        onClick={() => lit && canJumpToRedeem && onStepChange('redeem')}
        disabled={!lit || !canJumpToRedeem}
        className={tabClass(redeemActive, canJumpToRedeem)}
      >
        Redeem
      </button>
    </nav>
  )
}
