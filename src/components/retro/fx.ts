// Asset-free retro effects: WebAudio (short square oscillators) and vibration.
// Audio plays only on the student view, after a user gesture, respecting the mute toggle.

export type SoundKind = 'step' | 'nope' | 'plim' | 'alert' | 'buy' | 'win'

export type ToneNote = {
  freq: number
  durationMs: number
  delayMs: number
  gain?: number
  wave?: OscillatorType
}

const MUTE_STORAGE_KEY = 'chegou:retro:muted'

/** Original 8-bit sound patterns (short and low volume). */
export const SOUND_PATTERNS: Record<SoundKind, readonly ToneNote[]> = {
  step: [
    { freq: 240, durationMs: 35, delayMs: 0, gain: 0.05, wave: 'square' },
    { freq: 310, durationMs: 35, delayMs: 40, gain: 0.045, wave: 'square' },
  ],
  nope: [
    { freq: 290, durationMs: 70, delayMs: 0, gain: 0.06, wave: 'square' },
    { freq: 185, durationMs: 110, delayMs: 75, gain: 0.06, wave: 'square' },
  ],
  plim: [
    { freq: 620, durationMs: 50, delayMs: 0, gain: 0.05, wave: 'square' },
    { freq: 860, durationMs: 65, delayMs: 55, gain: 0.045, wave: 'square' },
  ],
  alert: [
    { freq: 740, durationMs: 65, delayMs: 0, gain: 0.065, wave: 'square' },
    { freq: 960, durationMs: 65, delayMs: 75, gain: 0.065, wave: 'square' },
    { freq: 1180, durationMs: 95, delayMs: 150, gain: 0.07, wave: 'square' },
  ],
  buy: [
    { freq: 520, durationMs: 60, delayMs: 0, gain: 0.06, wave: 'square' },
    { freq: 660, durationMs: 60, delayMs: 65, gain: 0.06, wave: 'square' },
    { freq: 820, durationMs: 65, delayMs: 130, gain: 0.065, wave: 'square' },
    { freq: 1040, durationMs: 110, delayMs: 200, gain: 0.07, wave: 'square' },
  ],
  win: [
    { freq: 520, durationMs: 70, delayMs: 0, gain: 0.055, wave: 'square' },
    { freq: 660, durationMs: 70, delayMs: 80, gain: 0.055, wave: 'square' },
    { freq: 780, durationMs: 70, delayMs: 160, gain: 0.06, wave: 'square' },
    { freq: 1040, durationMs: 140, delayMs: 240, gain: 0.065, wave: 'square' },
  ],
}

export function getSoundPattern(kind: SoundKind): readonly ToneNote[] {
  return SOUND_PATTERNS[kind]
}

export function totalPatternDurationMs(kind: SoundKind): number {
  const notes = SOUND_PATTERNS[kind]
  let end = 0
  for (const n of notes) {
    const t = n.delayMs + n.durationMs
    if (t > end) end = t
  }
  return end
}

export function normalizeBuzzPattern(pattern: number | readonly number[]): number[] {
  const raw = typeof pattern === 'number' ? [pattern] : [...pattern]
  const out: number[] = []
  for (const value of raw) {
    if (!Number.isFinite(value)) continue
    const clamped = Math.round(Math.min(1000, Math.max(0, value)))
    if (clamped > 0 || out.length > 0) out.push(clamped)
  }
  return out
}

/** Defaults to ON (muted = false) when missing or invalid. */
export function parseMutedFlag(raw: string | null | undefined): boolean {
  return raw === '1' || raw === 'true'
}

export function serializeMutedFlag(muted: boolean): string {
  return muted ? '1' : '0'
}

export function canPlaySound(opts: { muted: boolean; unlocked: boolean; studentAudioEnabled: boolean }): boolean {
  return opts.studentAudioEnabled && opts.unlocked && !opts.muted
}

/* ---------- browser runtime state ---------- */

let audioCtx: AudioContext | null = null
let audioUnlocked = false
let studentAudioEnabled = false

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

/** Enables sound permission only on the student view (never called on the host projector). */
export function setStudentAudioEnabled(enabled: boolean): void {
  studentAudioEnabled = enabled
}

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return parseMutedFlag(window.localStorage.getItem(MUTE_STORAGE_KEY))
  } catch {
    return false
  }
}

export function setMuted(muted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, serializeMutedFlag(muted))
  } catch {
    /* localStorage unavailable */
  }
}

/** Must be invoked from a user gesture to satisfy autoplay policies. */
export function unlockAudio(): boolean {
  if (!studentAudioEnabled) return false
  const Ctor = getAudioContextCtor()
  if (!Ctor) return false
  try {
    if (!audioCtx) audioCtx = new Ctor()
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        /* wait for next gesture */
      })
    }
    audioUnlocked = true
    return true
  } catch {
    return false
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function beep(kind: SoundKind): boolean {
  if (!canPlaySound({ muted: isMuted(), unlocked: audioUnlocked, studentAudioEnabled })) return false
  if (!audioCtx) return false
  try {
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        /* ignore if blocked */
      })
    }
    const base = audioCtx.currentTime
    for (const note of getSoundPattern(kind)) {
      const osc = audioCtx.createOscillator()
      const gainNode = audioCtx.createGain()
      const start = base + note.delayMs / 1000
      const dur = note.durationMs / 1000
      const level = note.gain ?? 0.055

      osc.type = note.wave ?? 'square'
      osc.frequency.setValueAtTime(note.freq, start)

      gainNode.gain.setValueAtTime(0.0001, start)
      gainNode.gain.linearRampToValueAtTime(level, start + Math.min(0.008, dur * 0.25))
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + dur)

      osc.connect(gainNode)
      gainNode.connect(audioCtx.destination)
      osc.start(start)
      osc.stop(start + dur + 0.01)
    }
    return true
  } catch {
    return false
  }
}

export function buzz(pattern: number | readonly number[]): boolean {
  if (!studentAudioEnabled) return false
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false
  const normalized = normalizeBuzzPattern(pattern)
  if (normalized.length === 0) return false
  try {
    return navigator.vibrate(normalized)
  } catch {
    return false
  }
}
