"use client"

interface CablesSvgProps {
  systemPowered: boolean
  severeGlitchMode: boolean
}

export function CablesSvg({ systemPowered, severeGlitchMode }: CablesSvgProps) {
  const durGreen = severeGlitchMode ? '1.2s' : '3s'
  const durDark = severeGlitchMode ? '2.5s' : '6s'
  const beginDark = severeGlitchMode ? '0.625s' : '1.5s'
  const beginGreen2 = severeGlitchMode ? '0.3s' : '0.5s'

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      style={{ zIndex: 5 }}
      viewBox="-3000 0 8000 1000"
      preserveAspectRatio="none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {systemPowered ? (
          <>
            <linearGradient id="cableGradGreen" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#001a00" />
              <stop offset="0.5%" stopColor="#00ff00">
                <animate attributeName="offset" values="0.005;0.5" dur={durGreen} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="5%" stopColor="#001a00">
                <animate attributeName="offset" values="0.05;0.48" dur={durGreen} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="6%" stopColor="#00ff00">
                <animate attributeName="offset" values="0.005;0.5" dur={durGreen} repeatCount="indefinite" begin={severeGlitchMode ? '0.3s' : '0.75s'} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="10%" stopColor="#001a00">
                <animate attributeName="offset" values="0.05;0.48" dur={durGreen} repeatCount="indefinite" begin={severeGlitchMode ? '0.3s' : '0.75s'} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="50%" stopColor="#001a00" />
              <stop offset="94%" stopColor="#001a00">
                <animate attributeName="offset" values="1;0.52" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="95%" stopColor="#001a00">
                <animate attributeName="offset" values="0.99;0.518" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="96%" stopColor="#003300">
                <animate attributeName="offset" values="0.98;0.515" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="97%" stopColor="#006600">
                <animate attributeName="offset" values="0.97;0.508" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="98%" stopColor="#00aa00">
                <animate attributeName="offset" values="0.96;0.505" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99%" stopColor="#00ff00">
                <animate attributeName="offset" values="0.95;0.5" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99.3%" stopColor="#006600">
                <animate attributeName="offset" values="0.953;0.502" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99.6%" stopColor="#003300">
                <animate attributeName="offset" values="0.956;0.504" dur={durGreen} repeatCount="indefinite" begin={beginGreen2} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="100%" stopColor="#001a00" />
            </linearGradient>
            <linearGradient id="cableGradDarkGreen" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#001a08" />
              <stop offset="0.5%" stopColor="#016815">
                <animate attributeName="offset" values="0.008;0.5" dur={durDark} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="5%" stopColor="#001a08">
                <animate attributeName="offset" values="0.05;0.48" dur={durDark} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="6%" stopColor="#016815">
                <animate attributeName="offset" values="0.008;0.5" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="10%" stopColor="#001a08">
                <animate attributeName="offset" values="0.05;0.48" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="50%" stopColor="#001a08" />
              <stop offset="94%" stopColor="#001a08">
                <animate attributeName="offset" values="1;0.52" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="95%" stopColor="#001a08">
                <animate attributeName="offset" values="0.99;0.518" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="96%" stopColor="#002a10">
                <animate attributeName="offset" values="0.98;0.515" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="97%" stopColor="#014d18">
                <animate attributeName="offset" values="0.97;0.508" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="98%" stopColor="#016815">
                <animate attributeName="offset" values="0.96;0.505" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99%" stopColor="#028a1a">
                <animate attributeName="offset" values="0.95;0.5" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99.3%" stopColor="#014d18">
                <animate attributeName="offset" values="0.953;0.502" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99.6%" stopColor="#002a10">
                <animate attributeName="offset" values="0.956;0.504" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="100%" stopColor="#001a08" />
            </linearGradient>
            <linearGradient id="cableGradDark" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#000" />
              <stop offset="0.5%" stopColor="#222">
                <animate attributeName="offset" values="0.01;0.5" dur={durDark} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="5%" stopColor="#000">
                <animate attributeName="offset" values="0.05;0.48" dur={durDark} repeatCount="indefinite" keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="6%" stopColor="#222">
                <animate attributeName="offset" values="0.01;0.5" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="10%" stopColor="#000">
                <animate attributeName="offset" values="0.05;0.48" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.25 0.1 0.25 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="50%" stopColor="#000" />
              <stop offset="94%" stopColor="#000">
                <animate attributeName="offset" values="1;0.52" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="95%" stopColor="#000">
                <animate attributeName="offset" values="0.99;0.518" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="96%" stopColor="#0a0a0a">
                <animate attributeName="offset" values="0.98;0.515" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="97%" stopColor="#111">
                <animate attributeName="offset" values="0.97;0.508" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="98%" stopColor="#222">
                <animate attributeName="offset" values="0.96;0.505" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="99%" stopColor="#333">
                <animate attributeName="offset" values="0.95;0.5" dur={durDark} repeatCount="indefinite" begin={beginDark} keySplines="0.42 0 0.58 1" keyTimes="0;1" calcMode="spline" />
              </stop>
              <stop offset="100%" stopColor="#000" />
            </linearGradient>
          </>
        ) : (
          <>
            <linearGradient id="cableGradGreen" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#001a00" />
              <stop offset="100%" stopColor="#001a00" />
            </linearGradient>
            <linearGradient id="cableGradDarkGreen" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#001a08" />
              <stop offset="100%" stopColor="#001a08" />
            </linearGradient>
            <linearGradient id="cableGradDark" x1="-3500" y1="0" x2="5500" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#000" />
              <stop offset="100%" stopColor="#000" />
            </linearGradient>
          </>
        )}
        <filter id="cableGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="cableGlowBurn" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {severeGlitchMode && systemPowered && (
        <>
          <path
            d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
            stroke="url(#cableGradGreen)" strokeWidth="42" strokeLinecap="round" opacity="0.5" filter="url(#cableGlowBurn)"
          />
          <path
            d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
            stroke="url(#cableGradDarkGreen)" strokeWidth="95" strokeLinecap="round" opacity="0.45" filter="url(#cableGlowBurn)"
          />
          <path
            d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
            stroke="url(#cableGradGreen)" strokeWidth="72" strokeLinecap="round" opacity="0.5" filter="url(#cableGlowBurn)"
          />
        </>
      )}
      <path
        d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
        stroke="url(#cableGradDark)" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
      <path
        d="M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320"
        stroke="url(#cableGradGreen)" strokeWidth="21" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
      <path
        d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
        stroke="url(#cableGradDark)" strokeWidth="60" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
      <path
        d="M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530"
        stroke="url(#cableGradDarkGreen)" strokeWidth="58" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
      <path
        d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
        stroke="url(#cableGradDark)" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
      <path
        d="M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700"
        stroke="url(#cableGradGreen)" strokeWidth="41" strokeLinecap="round" opacity={systemPowered ? 1 : 0.5}
        filter={severeGlitchMode ? 'url(#cableGlowBurn)' : undefined}
      />
    </svg>
  )
}
