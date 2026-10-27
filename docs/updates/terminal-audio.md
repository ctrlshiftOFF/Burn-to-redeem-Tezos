# Terminal audio

**Status:** In progress (listening pass open)
**Scope:** app — procedural ambience for the burn/redeem terminal
**Depends on:** — 
**Related:** [burn-redeem-structure.md](../reference/burn-redeem-structure.md)
**Last updated:** 2026-10-27

The powered terminal plays a layered room: radioactive air, unstable background lights, unsynced server fans, a dirty electrical hum, cable fluid on desktop, and short glitch bursts on some visual glitches. Nothing is a sample loop. Burn/redeem state stays in `use-burn-redeem-state.ts`; audio only watches rising edges.

## 1. Goals

| Goal | Approach |
| --- | --- |
| Depth while the system is on | Room bus (air, lights, fans, hum) under a fluid bus and an event bus |
| Avoid a repeating loop | Random-walk parameters, incommensurate fan rates, irregular light clock |
| Match the radioactive / glitch look | Light layer follows `overlayFlicker` and `overlayBlackout` during burn; only some glitch flags make sound |
| Same server on mobile | Mobile skips the fluid bus (no cable canvas). Room, power, and glitch still run |
| No surprise audio before a gesture | `AudioContext.resume()` runs inside the ON/OFF click |

**Out of scope:** sample files, a click per typewriter letter, sound on `useIdleGlitchPulse`, a fluid whoosh on mobile, a regular Geiger tick, retuning the visual 3s glitch timers, tying mute to `prefers-reduced-motion`, and the v1 build order.

## 2. Modules

| Module | Role |
| --- | --- |
| `src/lib/terminal-audio/engine.ts` | Singleton context, three buses, master gain ~0.15, mute in `localStorage` (`btr-terminal-audio-muted`) |
| `src/lib/terminal-audio/drift.ts` | Slew-limited random walk, irregular clock, glitch variant pick |
| `src/lib/terminal-audio/lights-pattern.ts` | Flicker brightness and blackout windows copied from the background CSS |
| `src/lib/terminal-audio/cues.ts` | `diffAudioCues(prev, next)` — pure rising-edge list |
| `src/lib/terminal-audio/voices/*` | Hum, fans, room (air + lights), fluid, glitch, power |
| `src/hooks/use-terminal-audio.ts` | Called from `CampaignInterface` |
| `src/components/campaign-interface/terminal-audio-mute.tsx` | Mute control. Desktop next to ON/OFF; mobile under the power pill |

`CablesCanvas` pushes a pulse sample each frame and a center-cross callback. Those refs do not go through React state. The canvas remains the fluid clock.

## 3. What sounds

- **Power click** on the button press (this also unlocks audio). About one second later, when `systemPowered` rises: a 500ms sweep and the bed fades in (air, lights, fans, hum on different attacks). Each booted panel gets a short phosphor pop. Power off is a descending sweep and the bed stops.
- **Idle lights** dip rarely (about 6–18s, one to three quick drops). The background art itself stays steady in this mode.
- **Burn** (`severeGlitchMode`): the same light voice follows the 2.4s flicker and cuts air + lights on the four blackout windows inside 6s. Fans speed up over 500ms and keep running through blackouts. A quiet corruption bed sits underneath. `overlayCrescendo` closes the light and raises a low rumble for 2.5s, then releases.
- **Fluid** (desktop only): each cable's filter and level follow the pulse position. Center crossings are a very quiet tick while idle, and a thud plus a glitch variant during severe mode.
- **Glitches that sound:** rising `displayGlitch`, about half of rising `textGlitchEffect` edges, the start of `severeGlitchMode`, and severe center-crosses (700ms cooldown, and the hum ducks). Per-letter `applyTextGlitch`, the scanline, and the cursor do not.

## 4. Open

Listening pass on desktop (power, three panel pops, cable motion, mute) and on a phone-width viewport (room without fluid). A real burn is the check for flicker, blackout, and crescendo.

---

*Burn-to-Redeem Tezos documentation · 2026-10-27*
