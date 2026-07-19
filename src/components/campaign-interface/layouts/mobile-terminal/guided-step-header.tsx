"use client"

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
 * Mobile step indicator — two steps only (BURN / REDEEM).
 * Select vs confirm is handled by the primary CTA, not by tab labels.
 * `burnSubPhase` is accepted for call-site compatibility; unused in the label.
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

  return (
    <nav
      className="flex items-center justify-center gap-3 py-2"
      aria-label="Burn and redeem steps"
      aria-disabled={!lit}
    >
      <button
        type="button"
        onClick={() => lit && onStepChange('burn')}
        disabled={!lit}
        className={`font-mono text-xs uppercase tracking-[0.2em] transition-colors ${
          !lit
            ? 'cursor-default text-[#65ff63]/45'
            : burnActive
              ? 'text-[#65ff63]'
              : 'text-[#65ff63]/50 hover:text-[#65ff63]/80'
        }`}
      >
        Burn
      </button>

      <span className="select-none text-[#65ff63]/30" aria-hidden>
        ──
      </span>

      <button
        type="button"
        onClick={() => lit && canJumpToRedeem && onStepChange('redeem')}
        disabled={!lit || !canJumpToRedeem}
        className={`font-mono text-xs uppercase tracking-[0.2em] transition-colors ${
          !lit
            ? 'cursor-default text-[#65ff63]/35'
            : redeemActive
              ? 'text-[#65ff63]'
              : canJumpToRedeem
                ? 'text-[#65ff63]/50 hover:text-[#65ff63]/80'
                : 'cursor-not-allowed text-[#65ff63]/25'
        }`}
      >
        Redeem
      </button>
    </nav>
  )
}
