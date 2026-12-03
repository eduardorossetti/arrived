import { describe, expect, it } from 'vitest'

import { computeStudentRank } from './ArcadeScore'
import {
  canPlaySound,
  getSoundPattern,
  normalizeBuzzPattern,
  parseMutedFlag,
  SOUND_PATTERNS,
  type SoundKind,
  serializeMutedFlag,
  totalPatternDurationMs,
} from './fx'

describe('fx.ts — funções puras de som e vibração', () => {
  const kinds: SoundKind[] = ['step', 'nope', 'plim', 'alert', 'buy', 'win']

  it('define padrões sonoros curtos, audíveis e de volume baixo para todos os tipos', () => {
    expect(Object.keys(SOUND_PATTERNS).sort()).toEqual([...kinds].sort())
    for (const kind of kinds) {
      const notes = getSoundPattern(kind)
      expect(notes.length, `${kind} deve ter notas`).toBeGreaterThan(0)
      for (const n of notes) {
        expect(n.freq).toBeGreaterThanOrEqual(100)
        expect(n.freq).toBeLessThanOrEqual(3000)
        expect(n.durationMs).toBeGreaterThan(0)
        expect(n.durationMs).toBeLessThanOrEqual(300)
        expect(n.delayMs).toBeGreaterThanOrEqual(0)
        expect(n.gain ?? 0.055).toBeLessThanOrEqual(0.1)
      }
      expect(totalPatternDurationMs(kind)).toBeLessThanOrEqual(500)
    }
  })

  it('normaliza padrões de vibração numéricos e em lista', () => {
    expect(normalizeBuzzPattern(80)).toEqual([80])
    expect(normalizeBuzzPattern([100, 50, 100])).toEqual([100, 50, 100])
    expect(normalizeBuzzPattern([0, -10, Number.NaN])).toEqual([])
    expect(normalizeBuzzPattern([1500, 50.6])).toEqual([1000, 51])
  })

  it('interpreta flag de mudo com padrão LIGADO (muted = false)', () => {
    expect(parseMutedFlag(null)).toBe(false)
    expect(parseMutedFlag(undefined)).toBe(false)
    expect(parseMutedFlag('')).toBe(false)
    expect(parseMutedFlag('0')).toBe(false)
    expect(parseMutedFlag('false')).toBe(false)
    expect(parseMutedFlag('1')).toBe(true)
    expect(parseMutedFlag('true')).toBe(true)
    expect(serializeMutedFlag(true)).toBe('1')
    expect(serializeMutedFlag(false)).toBe('0')
  })

  it('só permite som quando visão do aluno está ativa, áudio desbloqueado e não mutado', () => {
    expect(canPlaySound({ studentAudioEnabled: true, unlocked: true, muted: false })).toBe(true)
    expect(canPlaySound({ studentAudioEnabled: false, unlocked: true, muted: false })).toBe(false)
    expect(canPlaySound({ studentAudioEnabled: true, unlocked: false, muted: false })).toBe(false)
    expect(canPlaySound({ studentAudioEnabled: true, unlocked: true, muted: true })).toBe(false)
  })
})

describe('computeStudentRank', () => {
  it('calcula posição com empates e retorna null se aluno não estiver no placar', () => {
    const board = [
      { userId: 'u1', name: 'Ana', r1: 140, r2: 120, r3: null, total: 260 },
      { userId: 'u2', name: 'Bia', r1: 140, r2: 120, r3: null, total: 260 },
      { userId: 'u3', name: 'Caio', r1: 100, r2: 90, r3: null, total: 190 },
    ]
    expect(computeStudentRank(board, 'u1')).toEqual({ rank: 1, total: 3, isLeader: true })
    expect(computeStudentRank(board, 'u2')).toEqual({ rank: 1, total: 3, isLeader: true })
    expect(computeStudentRank(board, 'u3')).toEqual({ rank: 3, total: 3, isLeader: false })
    expect(computeStudentRank(board, 'u9')).toBeNull()
  })
})
