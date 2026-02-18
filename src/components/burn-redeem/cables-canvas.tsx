"use client"

import { useRef, useEffect } from "react"

interface CablesCanvasProps {
  systemPowered: boolean
  severeGlitchMode: boolean
}

const CABLE_PATHS = [
  "M -3200,350 C -2700,400 -2200,280 -1700,340 S -700,260 -200,320 S 1300,380 1800,300 S 2800,360 3300,280 S 4300,340 4800,300 S 5800,350 6200,320",
  "M -3400,530 C -2000,470 -2400,590 -1900,520 S -900,450 -400,530 S 1100,610 1600,540 S 2600,470 3100,550 S 4100,630 4600,560 S 5600,490 6100,530",
  "M -3300,700 C -2800,640 -2300,760 -1800,690 S -800,620 -300,700 S 1200,780 1700,710 S 2700,640 3200,720 S 4200,800 4700,730 S 5700,660 6200,700",
] as const

const CABLE_STROKES = [
  { dark: 20, green: 21 },
  { dark: 60, green: 58 },
  { dark: 40, green: 41 },
] as const

const VIEWBOX = { x: -3000, y: 0, w: 8000, h: 1000 }

interface FlowState {
  trailBuffer: Float32Array
  pulsePosition: number
  direction: "left" | "right"
}

export function CablesCanvas({ systemPowered, severeGlitchMode }: CablesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const TRAIL_SIZE = 150
    const PULSE_SPEEDS = [0.0018, 0.0011, 0.0015] as const
    const TRAIL_DECAY = 0.995
    const TRAIL_ADD = 0.35
    const TRAIL_SPREAD = 6

    const flowStates: FlowState[][] = CABLE_PATHS.map(() => [
      {
        trailBuffer: new Float32Array(TRAIL_SIZE),
        pulsePosition: 0,
        direction: "left",
      },
      {
        trailBuffer: new Float32Array(TRAIL_SIZE),
        pulsePosition: 1,
        direction: "right",
      },
    ])

    function resize() {
      const dpr = window.devicePixelRatio ?? 1
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }

    function draw() {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio ?? 1
      const scaleX = (rect.width * dpr) / VIEWBOX.w
      const scaleY = (rect.height * dpr) / VIEWBOX.h

      ctx.save()
      ctx.scale(scaleX, scaleY)
      ctx.translate(-VIEWBOX.x, -VIEWBOX.y)

      CABLE_PATHS.forEach((pathD, cableIdx) => {
        const { dark: darkW, green: greenW } = CABLE_STROKES[cableIdx]

        const path = new Path2D(pathD)
        ctx.strokeStyle = "#000"
        ctx.lineWidth = darkW
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.stroke(path)

        const green = severeGlitchMode ? "#00ff00" : "#00ff00"
        const dark = "#001a00"
        if (!systemPowered) {
          ctx.strokeStyle = dark
          ctx.lineWidth = greenW
          ctx.globalAlpha = 0.6
          ctx.stroke(path)
          ctx.globalAlpha = 1
        } else {
          const flows = flowStates[cableIdx]

          flows.forEach(flow => {
            const { trailBuffer, pulsePosition, direction } = flow

            for (let i = 0; i < TRAIL_SIZE; i++) {
              trailBuffer[i] *= TRAIL_DECAY
            }

            if (direction === "left") {
              const slot = Math.min(
                Math.floor((pulsePosition / 0.5) * (TRAIL_SIZE - 1)),
                TRAIL_SIZE - 1
              )
              for (let offset = -TRAIL_SPREAD; offset <= TRAIL_SPREAD; offset++) {
                const s = slot + offset
                if (s >= 0 && s < TRAIL_SIZE) {
                  const falloff = 1 - Math.abs(offset) / (TRAIL_SPREAD + 1)
                  trailBuffer[s] = Math.min(1, trailBuffer[s] + TRAIL_ADD * falloff)
                }
              }
            } else {
              const slot = Math.min(
                Math.floor(((pulsePosition - 0.5) / 0.5) * (TRAIL_SIZE - 1)),
                TRAIL_SIZE - 1
              )
              for (let offset = -TRAIL_SPREAD; offset <= TRAIL_SPREAD; offset++) {
                const s = slot + offset
                if (s >= 0 && s < TRAIL_SIZE) {
                  const falloff = 1 - Math.abs(offset) / (TRAIL_SPREAD + 1)
                  trailBuffer[s] = Math.min(1, trailBuffer[s] + TRAIL_ADD * falloff)
                }
              }
            }
          })

          const grad = ctx.createLinearGradient(
            VIEWBOX.x,
            VIEWBOX.h / 2,
            VIEWBOX.x + VIEWBOX.w,
            VIEWBOX.h / 2
          )

          const GRADIENT_SAMPLES = 120
          const PULSE_WIDTH = 0.015
          const dr = parseInt(dark.slice(1, 3), 16)
          const dg = parseInt(dark.slice(3, 5), 16)
          const db = parseInt(dark.slice(5, 7), 16)
          const gr = parseInt(green.slice(1, 3), 16)
          const gg = parseInt(green.slice(3, 5), 16)
          const gb = parseInt(green.slice(5, 7), 16)

          for (let i = 0; i <= GRADIENT_SAMPLES; i++) {
            const t = i / GRADIENT_SAMPLES
            let brightness = 0

            for (const flow of flows) {
              const { trailBuffer, pulsePosition, direction } = flow
              const inRange = direction === "left" ? t <= 0.5 : t >= 0.5
              if (!inRange) continue

              const rangeT = direction === "left" ? t / 0.5 : (t - 0.5) / 0.5
              const slot = Math.floor(rangeT * (TRAIL_SIZE - 1))
              const trail = slot >= 0 && slot < TRAIL_SIZE ? trailBuffer[slot] : 0

              const pulseT = pulsePosition
              const nearPulse = Math.abs(t - pulseT) < PULSE_WIDTH

              brightness = Math.max(brightness, nearPulse ? 1 : trail)
            }
            const r = Math.round(dr + brightness * (gr - dr))
            const g = Math.round(dg + brightness * (gg - dg))
            const b = Math.round(db + brightness * (gb - db))
            const hex = (n: number) => Math.min(255, Math.max(0, n)).toString(16).padStart(2, "0")
            const color = `#${hex(r)}${hex(g)}${hex(b)}`
            grad.addColorStop(t, color)
          }

          if (severeGlitchMode) {
            ctx.filter = "blur(5px)"
            ctx.strokeStyle = grad
            ctx.lineWidth = greenW * 1.5
            ctx.lineCap = "round"
            ctx.lineJoin = "round"
            ctx.globalAlpha = 0.65
            ctx.stroke(path)
            ctx.filter = "none"
            ctx.globalAlpha = 1
          }

          ctx.strokeStyle = grad
          ctx.lineWidth = greenW
          ctx.lineCap = "round"
          ctx.lineJoin = "round"
          ctx.globalAlpha = 1
          ctx.stroke(path)
        }
      })

      ctx.restore()
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    let rafId: number
    function loop() {
      rafId = requestAnimationFrame(loop)
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (systemPowered) {
        const speedMultiplier = severeGlitchMode ? 8 : 1
        flowStates.forEach((flows, cableIdx) => {
          const speed = PULSE_SPEEDS[cableIdx] * speedMultiplier
          flows.forEach(flow => {
            if (flow.direction === "left") {
              flow.pulsePosition += speed
              if (flow.pulsePosition >= 0.5) flow.pulsePosition = 0
            } else {
              flow.pulsePosition -= speed
              if (flow.pulsePosition <= 0.5) flow.pulsePosition = 1
            }
          })
        })
      }

      draw()
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(rafId)
    }
  }, [systemPowered, severeGlitchMode])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 5 }}
    />
  )
}
