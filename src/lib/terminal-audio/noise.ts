/** Procedural noise buffers. Loop length differs per voice so seams do not line up. */

export function createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

export function startLoop(ctx: AudioContext, buffer: AudioBuffer, rate = 1): AudioBufferSourceNode {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.playbackRate.value = rate
  source.start()
  return source
}

export function softClipCurve(amount = 6): Float32Array {
  const samples = 256
  const curve = new Float32Array(samples)
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1
    curve[i] = Math.tanh(x * amount)
  }
  return curve
}

export function rampParam(param: AudioParam, value: number, seconds: number, at = 0): void {
  const start = at
  param.cancelScheduledValues(start)
  param.setValueAtTime(param.value, start)
  param.linearRampToValueAtTime(value, start + Math.max(0.01, seconds))
}
