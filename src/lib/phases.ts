import { BLOOM_LEVELS } from './content'

type Step = 'word' | 'r1' | 'r2' | 'r3' | 'vote' | 'guess' | 'e1' | 'e2' | 'e3' | 'order'

export type PhaseId =
  | 'opening'
  | 'word'
  | 'r1'
  | 'r1_result'
  | 'r2'
  | 'r2_result'
  | 'r3'
  | 'r3_result'
  | 'diagnosis'
  | 'guess'
  | 'objective'
  | 'e1'
  | 'e1_result'
  | 'e2'
  | 'e2_result'
  | 'e3'
  | 'e3_result'
  | 'order'
  | 'fair'
  | 'podium'
  | 'report'

export type Phase = {
  id: PhaseId
  bloom?: (typeof BLOOM_LEVELS)[number]
  timer?: number
  step?: Step
}

export const PHASES: Phase[] = [
  { id: 'opening' },
  { id: 'word', bloom: 'Remember', timer: 30, step: 'word' },
  { id: 'r1', bloom: 'Understand', timer: 60, step: 'r1' },
  { id: 'r1_result', bloom: 'Understand' },
  { id: 'r2', bloom: 'Understand', timer: 40, step: 'r2' },
  { id: 'r2_result', bloom: 'Understand' },
  { id: 'r3', bloom: 'Understand', timer: 40, step: 'r3' },
  { id: 'r3_result', bloom: 'Understand', step: 'vote' },
  { id: 'diagnosis' },
  { id: 'guess', step: 'guess' },
  { id: 'objective' },
  { id: 'e1', bloom: 'Apply', timer: 60, step: 'e1' },
  { id: 'e1_result', bloom: 'Apply' },
  { id: 'e2', bloom: 'Analyze', timer: 120, step: 'e2' },
  { id: 'e2_result', bloom: 'Analyze' },
  { id: 'e3', bloom: 'Evaluate', timer: 60, step: 'e3' },
  { id: 'e3_result', bloom: 'Evaluate' },
  { id: 'order', bloom: 'Create', timer: 120, step: 'order' },
  { id: 'fair', bloom: 'Create' },
  { id: 'podium' },
  { id: 'report' },
]

export const phaseIndex = (id: string) =>
  Math.max(
    0,
    PHASES.findIndex((p) => p.id === id),
  )

export const phaseOf = (id: string) => PHASES[phaseIndex(id)]

export function bloomProgress(id: string) {
  const phase = phaseOf(id)
  const past = PHASES.slice(0, phaseIndex(id)).flatMap((p) => (p.bloom ? [BLOOM_LEVELS.indexOf(p.bloom)] : []))
  const current = phase.bloom ? BLOOM_LEVELS.indexOf(phase.bloom) : -1
  const reached = Math.max(-1, ...past)
  return BLOOM_LEVELS.map((level, i) => ({
    level,
    state:
      id === 'report'
        ? 'done'
        : i === current
          ? 'current'
          : i < current || (current === -1 && i <= reached)
            ? 'done'
            : 'future',
  }))
}
