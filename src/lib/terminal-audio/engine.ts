import { diffAudioCues as diffCues, type AudioCue, type CableFlowSample } from './cues'
import { createFans } from './voices/fans'
import { createFluid } from './voices/fluid'
import { createGlitch } from './voices/glitch'
import { createHum } from './voices/hum'
import { createPower } from './voices/power'
import { createRoom, type RoomMode } from './voices/room'

const STORAGE_KEY = 'btr-terminal-audio-muted'
const MASTER_GAIN = 0.15
const IDLE_TICK_GAP_MS = 450

type AudioCtor = typeof AudioContext

interface Graph {
  hum: ReturnType<typeof createHum>
  fans: ReturnType<typeof createFans>
  room: ReturnType<typeof createRoom>
  fluid: ReturnType<typeof createFluid>
  glitch: ReturnType<typeof createGlitch>
  power: ReturnType<typeof createPower>
}

let ctx: AudioContext | null = null
let master: GainNode | null = null
let graph: Graph | null = null
let muted = false
let clientReady = false
let bedOn = false
let severe = false
let lastIdleTickMs = -IDLE_TICK_GAP_MS
let raf = 0
let lastFrame = 0

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach(listener => listener())
}

function readStoredMute(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeStoredMute(next: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
  } catch {
    // Private mode can reject storage; the in-memory mute still applies.
  }
}

function audioCtor(): AudioCtor {
  const webkit = window as Window & { webkitAudioContext?: AudioCtor }
  return window.AudioContext || webkit.webkitAudioContext || AudioContext
}

function applyMaster() {
  if (!master || !ctx) return
  master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime, 0.02)
}

function ensureContext(): AudioContext | null {
  if (ctx) return ctx
  if (typeof window === 'undefined') return null
  try {
    ctx = new (audioCtor())()
  } catch {
    return null
  }
  return ctx
}

function ensureGraph(): Graph | null {
  if (graph) return graph
  const context = ensureContext()
  if (!context) return null
  const roomBus = context.createGain()
  const fluidBus = context.createGain()
  const eventBus = context.createGain()
  roomBus.gain.value = 1
  fluidBus.gain.value = 0.7
  eventBus.gain.value = 0.85
  master = context.createGain()
  master.gain.value = muted ? 0 : MASTER_GAIN
  roomBus.connect(master)
  fluidBus.connect(master)
  eventBus.connect(master)
  master.connect(context.destination)
  const hum = createHum(context, roomBus)
  graph = {
    hum,
    fans: createFans(context, roomBus),
    room: createRoom(context, roomBus),
    fluid: createFluid(context, fluidBus),
    glitch: createGlitch(context, eventBus, at => hum.duck(at)),
    power: createPower(context, eventBus),
  }
  return graph
}

function startLoop() {
  if (raf) return
  lastFrame = performance.now()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    if (!bedOn || !graph || !ctx) return
    const dt = Math.min(0.1, (now - lastFrame) / 1000)
    lastFrame = now
    const at = ctx.currentTime
    graph.hum.tick(dt, at)
    graph.fans.tick(dt, at)
    graph.room.tick(dt, at)
    graph.glitch.tick(dt, at)
  }
  raf = requestAnimationFrame(frame)
}

function stopLoop() {
  if (!raf) return
  cancelAnimationFrame(raf)
  raf = 0
}

export function unlockTerminalAudio(): void {
  if (typeof window === 'undefined') return
  if (!clientReady) {
    clientReady = true
    muted = readStoredMute()
  }
  const context = ensureContext()
  if (!context) return
  void context.resume()
  ensureGraph()
  applyMaster()
}

export function playPowerClick(): void {
  if (!ctx) return
  const live = ensureGraph()
  if (!live) return
  live.power.click(ctx.currentTime)
}

export function applyAudioCues(cues: AudioCue[]): void {
  if (!cues.length || !ctx) return
  const live = ensureGraph()
  if (!live) return
  const at = ctx.currentTime
  for (const cue of cues) {
    if (cue.type === 'powerOn') {
      bedOn = true
      severe = false
      live.room.start(at)
      live.fans.start(at)
      live.hum.start(at)
      live.power.sweepUp(at)
      startLoop()
    } else if (cue.type === 'panelBoot') {
      live.power.phosphor(cue.panel, at)
    } else if (cue.type === 'displayGlitch') {
      live.glitch.play('display', at, performance.now())
    } else if (cue.type === 'textGlitch') {
      live.glitch.play('text', at, performance.now())
    } else if (cue.type === 'severeStart') {
      severe = true
      live.fans.setSevere(true)
      live.room.setMode('severe', at)
      live.glitch.setBed(true, at)
      live.glitch.play('severe', at, performance.now())
    } else if (cue.type === 'severeEnd') {
      severe = false
      live.fans.setSevere(false)
      live.glitch.setBed(false, at)
      if (bedOn) live.room.setMode('idle', at)
    } else if (cue.type === 'crescendo') {
      live.room.setMode('crescendo', at)
    } else if (cue.type === 'crescendoEnd') {
      if (!bedOn) continue
      const next: RoomMode = severe ? 'severe' : 'idle'
      live.room.setMode(next, at)
    } else if (cue.type === 'powerOff') {
      bedOn = false
      severe = false
      live.power.sweepDown(at)
      live.room.stop(at, 0.5)
      live.fans.setSevere(false)
      live.fans.stop(at, 0.5)
      live.hum.stop(at, 0.5)
      live.fluid.stop(at)
      live.glitch.stop(at)
      stopLoop()
    }
  }
}

export function pushCableFlowSample(sample: CableFlowSample): void {
  if (!bedOn || !graph || !ctx) return
  graph.fluid.sync(sample, ctx.currentTime)
}

export function noteCableCross(): void {
  if (!bedOn || !graph || !ctx) return
  const at = ctx.currentTime
  const now = performance.now()
  if (severe) {
    if (graph.glitch.play('impact', at, now)) graph.power.thud(at)
    return
  }
  if (now - lastIdleTickMs < IDLE_TICK_GAP_MS) return
  lastIdleTickMs = now
  graph.power.tick(at)
}

export function setTerminalAudioMuted(next: boolean): void {
  clientReady = true
  muted = next
  if (typeof window !== 'undefined') writeStoredMute(next)
  applyMaster()
  emit()
}

export function getTerminalAudioMuted(): boolean {
  return clientReady ? muted : false
}

export function subscribeTerminalAudio(listener: () => void): () => void {
  listeners.add(listener)
  queueMicrotask(() => {
    if (clientReady || typeof window === 'undefined') return
    const stored = readStoredMute()
    clientReady = true
    muted = stored
    applyMaster()
    if (stored) emit()
  })
  return () => {
    listeners.delete(listener)
  }
}

export { diffCues as diffAudioCues }
