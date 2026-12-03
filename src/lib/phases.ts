import { BLOOM_LEVELS } from './content'

type Step = 'palavra' | 'r1' | 'r2' | 'r3' | 'voto' | 'palpite' | 'e1' | 'e2' | 'e3' | 'encomenda'

export type PhaseId =
  | 'abertura'
  | 'palavra'
  | 'r1'
  | 'r1_resultado'
  | 'r2'
  | 'r2_resultado'
  | 'r3'
  | 'r3_resultado'
  | 'diagnostico'
  | 'palpite'
  | 'objetivo'
  | 'e1'
  | 'e1_resultado'
  | 'e2'
  | 'e2_resultado'
  | 'e3'
  | 'e3_resultado'
  | 'encomenda'
  | 'mural'
  | 'podio'
  | 'relatorio'

export type Phase = {
  id: PhaseId
  titulo: string
  bloom?: (typeof BLOOM_LEVELS)[number]
  timer?: number
  step?: Step
}

export const PHASES: Phase[] = [
  { id: 'abertura', titulo: 'O Nébula chega hoje' },
  { id: 'palavra', titulo: 'Uma palavra', bloom: 'Lembrar', timer: 30, step: 'palavra' },
  { id: 'r1', titulo: 'Rodada 1 — Ir à loja', bloom: 'Entender', timer: 40, step: 'r1' },
  { id: 'r1_resultado', titulo: 'Resultado — Rodada 1', bloom: 'Entender' },
  { id: 'r2', titulo: 'Rodada 2 — A loja avisa todo mundo', bloom: 'Entender', timer: 40, step: 'r2' },
  { id: 'r2_resultado', titulo: 'Resultado — Rodada 2', bloom: 'Entender' },
  { id: 'r3', titulo: 'Rodada 3 — Assinatura', bloom: 'Entender', timer: 40, step: 'r3' },
  { id: 'r3_resultado', titulo: 'Resultado e decisão', bloom: 'Entender', step: 'voto' },
  { id: 'diagnostico', titulo: 'Por que funcionou?' },
  { id: 'palpite', titulo: 'Palpites sobre a aula', step: 'palpite' },
  { id: 'objetivo', titulo: 'Palpites e objetivo' },
  { id: 'e1', titulo: 'Estação 1 — Papéis', bloom: 'Aplicar', timer: 60, step: 'e1' },
  { id: 'e1_resultado', titulo: 'Resultado — Estação 1', bloom: 'Aplicar' },
  { id: 'e2', titulo: 'Estação 2 — Pesquisa (JCR)', bloom: 'Analisar', timer: 120, step: 'e2' },
  { id: 'e2_resultado', titulo: 'Resultado — Estação 2', bloom: 'Analisar' },
  { id: 'e3', titulo: 'Estação 3 — Avaliar', bloom: 'Avaliar', timer: 60, step: 'e3' },
  { id: 'e3_resultado', titulo: 'Resultado — Estação 3', bloom: 'Avaliar' },
  { id: 'encomenda', titulo: 'Seu Observer', bloom: 'Criar', timer: 120, step: 'encomenda' },
  { id: 'mural', titulo: 'Mural e revelação', bloom: 'Criar' },
  { id: 'podio', titulo: 'Pódio final' },
  { id: 'relatorio', titulo: 'Relatório da aula' },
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
      id === 'relatorio'
        ? 'done'
        : i === current
          ? 'current'
          : i < current || (current === -1 && i <= reached)
            ? 'done'
            : 'future',
  }))
}
