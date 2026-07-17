"use client"

export type GuidedStep = 'burn' | 'redeem'

interface GuidedStepHeaderProps {
  step: GuidedStep
  burnSubPhase: 'select' | 'confirm'
  canJumpToRedeem: boolean
  onStepChange: (step: GuidedStep) => void
}

export function GuidedStepHeader({
  step,
  burnSubPhase,
  canJumpToRedeem,
  onStepChange,
}: GuidedStepHeaderProps) {
  const burnActive = step === 'burn'
  const redeemActive = step === 'redeem'
  const burnLabel = burnSubPhase === 'confirm' ? 'BURN · CONFIRM' : 'BURN · SELECT'

  return (
    <nav
      className="flex items-center justify-center gap-3 py-2"
      aria-label="Burn and redeem steps"
    >
      <button
        type="button"
        onClick={() => onStepChange('burn')}
        className={`font-mono text-xs uppercase tracking-widest transition-colors ${
          burnActive ? 'text-[#65ff63]' : 'text-[#65ff63]/50 hover:text-[#65ff63]/80'
        }`}
      >
        {burnLabel}
        {burnActive && <span className="ml-1 text-[#39ff14]">●</span>}
      </button>

      <span className="text-[#65ff63]/30" aria-hidden>
        ─
      </span>

      <button
        type="button"
        onClick={() => canJumpToRedeem && onStepChange('redeem')}
        disabled={!canJumpToRedeem}
        className={`font-mono text-xs uppercase tracking-widest transition-colors ${
          redeemActive
            ? 'text-[#65ff63]'
            : canJumpToRedeem
              ? 'text-[#65ff63]/50 hover:text-[#65ff63]/80'
              : 'text-[#65ff63]/25 cursor-not-allowed'
        }`}
      >
        REDEEM
        {redeemActive && <span className="ml-1 text-[#39ff14]">●</span>}
      </button>
    </nav>
  )
}
