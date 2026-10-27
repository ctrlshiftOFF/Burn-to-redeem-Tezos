"use client"

import { useRef, useEffect } from "react"
import type { CableFlowSample } from "@/lib/terminal-audio/cues"

interface CablesCanvasProps {
  systemPowered: boolean
  severeGlitchMode: boolean
  onImpact?: () => void
  onFlowSample?: (sample: CableFlowSample) => void
  onPulseCross?: () => void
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

function createPathElement(d: string): SVGPathElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path")
  el.setAttribute("d", d)
  return el
}

interface FlowState {
  trailBuffer: Float32Array
  pulsePosition: number
  direction: "left" | "right"
}

export function CablesCanvas({
  systemPowered,
  severeGlitchMode,
  onImpact,
  onFlowSample,
  onPulseCross,
}: CablesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const severeGlitchModeRef = useRef(severeGlitchMode)
  const systemPoweredRef = useRef(systemPowered)
  const onImpactRef = useRef(onImpact)
  const onFlowSampleRef = useRef(onFlowSample)
  const onPulseCrossRef = useRef(onPulseCross)

  severeGlitchModeRef.current = severeGlitchMode
  systemPoweredRef.current = systemPowered
  onImpactRef.current = onImpact
  onFlowSampleRef.current = onFlowSample
  onPulseCrossRef.current = onPulseCross

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const TRAIL_SIZE = 600
    const PULSE_SPEEDS = [0.0018, 0.0011, 0.0015] as const
    const TRAIL_DECAY = 0.995
    const TRAIL_ADD = 0.35
    const TRAIL_SPREAD = 6
    const TRAIL_SPREAD_GLITCH = 600

    const pathElements = CABLE_PATHS.map(d => createPathElement(d))

    const SEGMENTS = 500
    const cachedPoints: { x: number; y: number }[][] = pathElements.map(pathEl => {
      const len = pathEl.getTotalLength()
      const pts: { x: number; y: number }[] = []
      for (let i = 0; i <= SEGMENTS; i++) {
        const p = pathEl.getPointAtLength((i / SEGMENTS) * len)
        pts.push({ x: p.x, y: p.y })
      }
      return pts
    })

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

    const RAMP_DURATION_MS = 500
    let glitchStartTime: number | null = null
    let prevSevereGlitchMode = false

    function resize() {
      const dpr = window.devicePixelRatio ?? 1
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }

    function draw(rampProgress: number) {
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

        const green = severeGlitchModeRef.current ? "#00ff00" : "#00ff00"
        const dark = "#001a00"
        if (!systemPoweredRef.current) {
          ctx.strokeStyle = dark
          ctx.lineWidth = greenW
          ctx.globalAlpha = 0.6
          ctx.stroke(path)
          ctx.globalAlpha = 1
        } else {
          const flows = flowStates[cableIdx]

          const trailSpread = severeGlitchModeRef.current
            ? 80 + (TRAIL_SPREAD_GLITCH - 80) * rampProgress
            : TRAIL_SPREAD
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
              for (let offset = -trailSpread; offset <= trailSpread; offset++) {
                const s = slot + offset
                if (s >= 0 && s < TRAIL_SIZE) {
                  const falloff = 1 - Math.abs(offset) / (trailSpread + 1)
                  trailBuffer[s] = Math.min(1, trailBuffer[s] + TRAIL_ADD * falloff)
                }
              }
            } else {
              const slot = Math.min(
                Math.floor(((pulsePosition - 0.5) / 0.5) * (TRAIL_SIZE - 1)),
                TRAIL_SIZE - 1
              )
              for (let offset = -trailSpread; offset <= trailSpread; offset++) {
                const s = slot + offset
                if (s >= 0 && s < TRAIL_SIZE) {
                  const falloff = 1 - Math.abs(offset) / (trailSpread + 1)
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
          const WIDTH_BOOST = 28
          const dr = parseInt(dark.slice(1, 3), 16)
          const dg = parseInt(dark.slice(3, 5), 16)
          const db = parseInt(dark.slice(5, 7), 16)
          const gr = parseInt(green.slice(1, 3), 16)
          const gg = parseInt(green.slice(3, 5), 16)
          const gb = parseInt(green.slice(5, 7), 16)

          const getBrightness = (t: number): number => {
            let brightness = 0
            for (const flow of flows) {
              const { trailBuffer, pulsePosition, direction } = flow
              const inRange = direction === "left" ? t <= 0.5 : t >= 0.5
              if (!inRange) continue
              const rangeT = direction === "left" ? t / 0.5 : (t - 0.5) / 0.5
              const slot = Math.floor(rangeT * (TRAIL_SIZE - 1))
              const trail = slot >= 0 && slot < TRAIL_SIZE ? trailBuffer[slot] : 0
              const nearPulse = Math.abs(t - pulsePosition) < PULSE_WIDTH
              brightness = Math.max(brightness, nearPulse ? 1 : trail)
            }
            return brightness
          }

          const BALL_SIGMA = 0.06
          const getBallWidthBoost = (t: number): number => {
            let boost = 0
            for (const flow of flows) {
              const dist = Math.abs(t - flow.pulsePosition)
              boost = Math.max(boost, Math.exp(-(dist * dist) / (2 * BALL_SIGMA * BALL_SIGMA)))
            }
            return boost
          }

          for (let i = 0; i <= GRADIENT_SAMPLES; i++) {
            const t = i / GRADIENT_SAMPLES
            const brightness = getBrightness(t)
            const r = Math.round(dr + brightness * (gr - dr))
            const g = Math.round(dg + brightness * (gg - dg))
            const b = Math.round(db + brightness * (gb - db))
            const hex = (n: number) => Math.min(255, Math.max(0, n)).toString(16).padStart(2, "0")
            grad.addColorStop(t, `#${hex(r)}${hex(g)}${hex(b)}`)
          }

          if (severeGlitchModeRef.current) {
            const points = cachedPoints[cableIdx]
            if (points) {
              const effectiveWidthBoost = WIDTH_BOOST
              for (let i = 0; i < SEGMENTS; i++) {
                const t = i / SEGMENTS
                const brightness = getBrightness(t)
                const ballBoost = getBallWidthBoost(t)
                const width = greenW + ballBoost * effectiveWidthBoost
                const r = Math.round(dr + brightness * (gr - dr))
                const g = Math.round(dg + brightness * (gg - dg))
                const b = Math.round(db + brightness * (gb - db))
                const hex = (n: number) => Math.min(255, Math.max(0, n)).toString(16).padStart(2, "0")
                ctx.strokeStyle = `#${hex(r)}${hex(g)}${hex(b)}`
                ctx.lineWidth = width
                ctx.lineCap = "round"
                ctx.lineJoin = "round"
                ctx.beginPath()
                const p1 = points[i]
                const p2 = points[i + 1]
                ctx.moveTo(p1.x, p1.y)
                ctx.lineTo(p2.x, p2.y)
                ctx.stroke()
              }
            }
          } else {
            ctx.strokeStyle = grad
            ctx.lineWidth = greenW
            ctx.lineCap = "round"
            ctx.lineJoin = "round"
            ctx.stroke(path)
          }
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

      const glitchMode = severeGlitchModeRef.current
      if (glitchMode && !prevSevereGlitchMode) {
        glitchStartTime = performance.now()
      }
      prevSevereGlitchMode = glitchMode
      if (!glitchMode) glitchStartTime = null

      const rampProgress = glitchMode && glitchStartTime != null
        ? Math.min(1, (performance.now() - glitchStartTime) / RAMP_DURATION_MS)
        : 0

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (systemPoweredRef.current) {
        const speedMultiplier = glitchMode ? 1 + 7 * rampProgress : 1
        flowStates.forEach((flows, cableIdx) => {
          const speed = PULSE_SPEEDS[cableIdx] * speedMultiplier
          flows.forEach(flow => {
            if (flow.direction === "left") {
              const oldPos = flow.pulsePosition
              flow.pulsePosition += speed
              if (oldPos < 0.5 && flow.pulsePosition >= 0.5) {
                onImpactRef.current?.()
                onPulseCrossRef.current?.()
              }
              if (flow.pulsePosition >= 0.5) flow.pulsePosition = 0
            } else {
              const oldPos = flow.pulsePosition
              flow.pulsePosition -= speed
              if (oldPos > 0.5 && flow.pulsePosition <= 0.5) {
                onImpactRef.current?.()
                onPulseCrossRef.current?.()
              }
              if (flow.pulsePosition <= 0.5) flow.pulsePosition = 1
            }
          })
        })
        onFlowSampleRef.current?.({
          cables: flowStates.map(flows => ({
            positions: flows.map(flow => flow.pulsePosition),
          })),
        })
      }

      draw(rampProgress)
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 5 }}
    />
  )
}
