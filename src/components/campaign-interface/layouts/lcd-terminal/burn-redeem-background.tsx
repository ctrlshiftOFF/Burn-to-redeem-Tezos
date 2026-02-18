"use client"

interface BurnRedeemBackgroundProps {
  systemPowered: boolean
  overlayCrescendo: boolean
  severeGlitchMode: boolean
}

export function BurnRedeemBackground({
  systemPowered,
  overlayCrescendo,
  severeGlitchMode,
}: BurnRedeemBackgroundProps) {
  return (
    <div className="absolute inset-0 z-0">
      <div
        className={`absolute inset-0 bg-[#03622c] z-0 transition-opacity duration-500 ${systemPowered ? 'opacity-80' : 'opacity-20'}`}
        aria-hidden
      />
      <div
        className={`absolute inset-0 z-10 bg-cover bg-center bg-no-repeat transition-opacity duration-500 ${systemPowered ? 'opacity-100' : 'opacity-15'}`}
        style={{
          backgroundImage: 'url("/toxic-img.jpg")',
          backgroundAttachment: 'fixed',
        }}
        aria-hidden
      />
      {!systemPowered && (
        <div className="absolute inset-0 z-[25] bg-black opacity-90 pointer-events-none" aria-hidden />
      )}
      <div
        className={`absolute inset-0 z-20 pointer-events-none ${overlayCrescendo ? 'animate-overlay-crescendo' : severeGlitchMode ? 'animate-overlay-flicker' : ''}`}
        aria-hidden
        style={
          overlayCrescendo || severeGlitchMode
            ? undefined
            : {
                background:
                  'radial-gradient(ellipse 80% 60% at 50% 90%, transparent 0%, rgba(0,0,0,0.4) 60%, rgba(0,0,0,0.7) 100%)',
              }
        }
      />
      {severeGlitchMode && !overlayCrescendo && (
        <div
          className="absolute inset-0 z-30 pointer-events-none bg-black animate-overlay-blackout"
          aria-hidden
        />
      )}
      {!systemPowered && (
        <div className="absolute inset-0 z-[60] pointer-events-none bg-black opacity-40" aria-hidden />
      )}
    </div>
  )
}
