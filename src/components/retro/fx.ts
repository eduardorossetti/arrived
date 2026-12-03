// Efeitos retrô sem assets: WebAudio (osciladores quadrados curtos) e vibração.
// Som toca apenas no celular, após gesto do usuário, respeitando o botão de mudo.

export type SoundKind = 'step' | 'nope' | 'plim' | 'alert' | 'buy' | 'win'

export type ToneNote = {
  freq: number
  durationMs: number
  delayMs: number
  gain?: number
  wave?: OscillatorType
}

const MUTE_STORAGE_KEY = 'chegou:retro:muted'

/** Padrões sonoros originais de 8 bits (curtos e com volume baixo). */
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

/** Padrão LIGADO (muted = false) quando ausente ou inválido. */
export function parseMutedFlag(raw: string | null | undefined): boolean {
  return raw === '1' || raw === 'true'
}

export function serializeMutedFlag(muted: boolean): string {
  return muted ? '1' : '0'
}

export function canPlaySound(opts: { muted: boolean; unlocked: boolean; studentAudioEnabled: boolean }): boolean {
  return opts.studentAudioEnabled && opts.unlocked && !opts.muted
}

/* ---------- estado de execução no navegador ---------- */

let audioCtx: AudioContext | null = null
let audioUnlocked = false
let studentAudioEnabled = false

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

/** Ativa a permissão de som somente na visão do aluno (nunca chamada no telão). */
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
    /* localStorage indisponível */
  }
}

/** Deve ser chamada a partir de um gesto do usuário para respeitar autoplay. */
export function unlockAudio(): boolean {
  if (!studentAudioEnabled) return false
  const Ctor = getAudioContextCtor()
  if (!Ctor) return false
  try {
    if (!audioCtx) audioCtx = new Ctor()
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        /* aguarda próximo gesto */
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
        /* ignora se bloqueado */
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
