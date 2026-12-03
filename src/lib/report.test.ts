import { expect, it } from 'vitest'

import { classReport, correctE1, correctE2, correctE3, gradeE2, scoreE1, studentReport } from './report'

const s = (step: string, payload: unknown) => ({ step, payload })

const E1_CERTA = {
  publicadora: 'canal',
  assinante: 'inscritos',
  evento: 'video_publicado',
  subscribe: 'botao_inscrever',
}

const E2_CERTA = {
  dimensoes: ['espaco', 'tempo', 'sincronizacao'],
  rodada3: ['espaco', 'sincronizacao'],
  justificativa: 'Quem não estava online na hora não recebeu.',
}

it('gabarita corretamente as estações 1, 2 e 3', () => {
  expect(scoreE1(E1_CERTA)).toBe(4)
  expect(correctE1(E1_CERTA)).toBe(true)
  expect(scoreE1({ ...E1_CERTA, evento: 'assistir' })).toBe(3)
  expect(correctE1({ ...E1_CERTA, evento: 'assistir' })).toBe(false)

  expect(gradeE2(E2_CERTA)).toEqual({ dimensoesOk: true, rodada3Ok: true, ok: true })
  expect(correctE2(E2_CERTA)).toBe(true)
  // Marcar "tempo" na rodada 3 é incorreto
  expect(gradeE2({ ...E2_CERTA, rodada3: ['espaco', 'tempo', 'sincronizacao'] })).toEqual({
    dimensoesOk: true,
    rodada3Ok: false,
    ok: false,
  })
  // Marcar distrator nas dimensões é incorreto
  expect(gradeE2({ ...E2_CERTA, dimensoes: ['espaco', 'tempo', 'desempenho'] })).toEqual({
    dimensoesOk: false,
    rodada3Ok: true,
    ok: false,
  })

  expect(correctE3({ escolha: 'B', justificativa: 'Evita polling' })).toBe(true)
  expect(correctE3({ escolha: 'A', justificativa: 'Mais simples' })).toBe(false)
})

it('distingue ausências de zero e não inventa atividades concluídas', () => {
  const r = studentReport([])
  expect(r.r1).toBeNull()
  expect(r.r2).toBeNull()
  expect(r.r3).toBeNull()
  expect(r.e1).toBeNull()
  expect(r.e2).toBeNull()
  expect(r.e3).toBeNull()
  expect(r.order).toBeNull()
  expect(r.bloom.every((b) => !b.done)).toBe(true)

  const c = classReport([])
  expect(c.r1.total).toBe(0)
  expect(c.r1.mediaVisitas).toBeNull()
  expect(c.e1).toEqual({ count: 0, mean: null, correct: null })
})

it('monta relatório individual com dados reais, correções e níveis de Bloom', () => {
  const r = studentReport([
    s('palavra', { texto: 'alerta' }),
    s('r1', { visitas: 9, atraso_ms: 2100 }),
    s('r2', { inuteis: 6, atraso_ms: 1400, certo: true, comprou: true }),
    s('r3', { assinou: 'nebula', atraso_ms: 700 }),
    s('voto', { rodada: 3, justificativa: 'Sem spam e sem viagens perdidas.' }),
    s('palpite', { texto: 'Aprender o padrão Observer.' }),
    s('e1', E1_CERTA),
    s('e2', E2_CERTA),
    s('e3', { escolha: 'A', justificativa: '' }),
    s('encomenda', {
      cenario: 'Alerta de boleto vencendo',
      publicadora: 'SistemaFinanceiro',
      evento: 'vencimento_proximo',
      assinantes: ['App', 'Email'],
    }),
  ])

  expect(r.word).toBe('alerta')
  expect(r.guess).toBe('Aprender o padrão Observer.')
  expect(r.e1).toEqual({ hits: 4, total: 4, ratio: 1 })
  expect(r.e2).toBe(true)
  expect(r.e3).toBe(false)
  expect(r.order?.assinantes).toEqual(['App', 'Email'])
  // Pontos do jogo:
  // R1: 100 + round(50*(1 - 2.1/10)) - 5*9 = 100 + 40 - 45 = 95
  // R2: 100 + round(50*(1 - 1.4/10)) - 5*6 = 100 + 43 - 30 = 113
  // R3: 100 + round(50*(1 - 0.7/10)) = 100 + 47 = 147
  // Total: 355
  expect(r.gameScore).toEqual({ r1: 95, r2: 113, r3: 147, total: 355 })
  expect(r.bloom.every((b) => b.done)).toBe(true)
  expect(r.bloom[0].text).toContain('alerta')
  expect(r.bloom[1].text).toContain('355 pts')
  expect(r.bloom[1].text).toContain('solução 3 (Assinatura) para a loja ✔')
  expect(r.bloom[2].text).toContain('4/4')
  expect(r.bloom[3].text).toContain('✔')
  expect(r.bloom[4].text).toContain('✘')
  expect(r.bloom[4].text).toContain('sem justificativa registrada')
  expect(r.bloom[5].text).toContain('Alerta de boleto vencendo')
})

it('agrega relatório da turma com denominadores e tolera payloads malformados', () => {
  const c = classReport([
    s('r1', { visitas: 10, atraso_ms: 2000 }),
    s('r1', { visitas: 6, atraso_ms: null }),
    s('r2', { inuteis: 5, atraso_ms: 1000, certo: true, comprou: true }),
    s('r2', { inuteis: 3, atraso_ms: null, certo: false, comprou: true }),
    s('r3', { assinou: 'nebula', atraso_ms: 800 }),
    s('voto', { rodada: 3, justificativa: 'Melhor' }),
    s('voto', { rodada: 2, justificativa: 'Mais simples' }),
    s('e1', E1_CERTA),
    s('e1', { publicadora: 'canal', assinante: 'canal', evento: 'assistir', subscribe: 'publicar' }),
    s('e2', E2_CERTA),
    s('e2', null),
    s('e3', { escolha: 'B', justificativa: 'Desacoplado' }),
    s('encomenda', { cenario: 'X', publicadora: 'P', evento: 'ev', assinantes: ['A'] }),
  ])

  expect(c.r1.mediaVisitas).toBe(8)
  expect(c.r1.compraram).toBe(1)
  expect(c.r2.compraramErrado).toBe(1)
  expect(c.r3.mediaAtrasoMs).toBe(800)
  expect(c.votes).toEqual({ total: 2, counts: [0, 1, 1] })
  expect(c.e1).toEqual({ count: 2, mean: 0.625, correct: 0.5 })
  expect(c.e2).toEqual({ count: 2, correct: 0.5 })
  expect(c.e3).toEqual({ count: 1, correct: 1 })
  expect(c.orders).toBe(1)
  // Médias de pontos do jogo:
  // R1: (100+40-50=90 e 0) -> média 45
  // R2: (100+45-25=120 e 0) -> média 60
  // R3: (100+46=146) -> média 146
  expect(c.gameScores.r1Mean).toBe(45)
  expect(c.gameScores.r2Mean).toBe(60)
  expect(c.gameScores.r3Mean).toBe(146)

  const withUsers = classReport(
    [
      { user_id: 'u1', step: 'r1', payload: { visitas: 2, atraso_ms: 0 } },
      { user_id: 'u1', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 0 } },
      { user_id: 'u2', step: 'r1', payload: { visitas: 4, atraso_ms: 2000 } },
    ],
    new Map([
      ['u1', 'Ana'],
      ['u2', 'Bia'],
    ]),
  )
  expect(withUsers.gameScores.leaderboard.map((e) => [e.name, e.total])).toEqual([
    ['Ana', 290],
    ['Bia', 120],
  ])
})
