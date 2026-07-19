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
 * Mobile step nav — pill chips (Burn / Redeem). HUD bezel stays rectangular.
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

  const chipBase =
    'min-h-9 shrink-0 rounded-full border px-3 font-mono text-[10px] uppercase tracking-wider transition-colors'

  return (
    <nav
      className="flex items-center justify-center gap-2 py-2"
      aria-label="Burn and redeem steps"
      aria-disabled={!lit}
    >
      <button
        type="button"
        onClick={() => lit && onStepChange('burn')}
        disabled={!lit}
        className={`${chipBase} ${
          !lit
            ? 'cursor-default border-[#65ff63]/15 text-[#65ff63]/20'
            : burnActive
              ? 'border-[#65ff63] bg-[#1a5f1a]/40 text-[#65ff63]'
              : 'border-[#65ff63]/50 text-[#65ff63]/70 hover:border-[#65ff63] hover:bg-[#1a5f1a]/30'
        }`}
      >
        Burn
      </button>

      <button
        type="button"
        onClick={() => lit && canJumpToRedeem && onStepChange('redeem')}
        disabled={!lit || !canJumpToRedeem}
        className={`${chipBase} ${
          !lit
            ? 'cursor-default border-[#65ff63]/15 text-[#65ff63]/20'
            : redeemActive
              ? 'border-[#65ff63] bg-[#1a5f1a]/40 text-[#65ff63]'
              : canJumpToRedeem
                ? 'border-[#65ff63]/50 text-[#65ff63]/70 hover:border-[#65ff63] hover:bg-[#1a5f1a]/30'
                : 'cursor-not-allowed border-[#65ff63]/20 text-[#65ff63]/25'
        }`}
      >
        Redeem
      </button>
    </nav>
  )
}
