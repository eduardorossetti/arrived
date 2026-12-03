import { expect, it } from 'vitest'

import {
  classReport,
  correctE1,
  correctE2,
  correctE3,
  formatLessonBreakdown,
  gradeE2,
  scoreE1,
  scoreE1Points,
  scoreE2Points,
  scoreE3Points,
  scoreEncomendaPoints,
  scoreLesson,
  scoreStudentLesson,
  studentReport,
} from './report'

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
  // Total no jogo: 355; E1: 100; E2: 100; E3: 0; Encomenda: 50 → Total da aula: 605
  expect(r.gameScore).toEqual({ r1: 95, r2: 113, r3: 147, total: 355 })
  expect(r.lessonScore).toEqual({
    r1: 95,
    r2: 113,
    r3: 147,
    jogo: 355,
    e1: 100,
    e2: 100,
    e3: 0,
    encomenda: 50,
    total: 605,
  })
  expect(r.bloom.every((b) => b.done)).toBe(true)
  expect(r.bloom[0].text).toContain('alerta')
  expect(r.bloom[1].text).toContain('355 pts')
  expect(r.bloom[1].text).toContain('solução 3 (Assinatura) para a loja ✔')
  expect(r.bloom[2].text).toContain('4/4')
  expect(r.bloom[2].text).toContain('100 pts')
  expect(r.bloom[3].text).toContain('✔')
  expect(r.bloom[3].text).toContain('100 pts')
  expect(r.bloom[4].text).toContain('✘')
  expect(r.bloom[4].text).toContain('sem justificativa registrada')
  expect(r.bloom[4].text).toContain('0 pts')
  expect(r.bloom[5].text).toContain('Alerta de boleto vencendo')
  expect(r.bloom[5].text).toContain('50 pts')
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
  expect(withUsers.lessonScores.leaderboard.map((e) => [e.name, e.total])).toEqual([
    ['Ana', 290],
    ['Bia', 120],
  ])
})

it('pontua estações 1, 2, 3 e encomenda conforme a regra da aula inteira', () => {
  // Estação 1: +25 por papel correto (máx. 100)
  expect(scoreE1Points(E1_CERTA)).toBe(100)
  expect(scoreE1Points({ ...E1_CERTA, evento: 'assistir' })).toBe(75)
  expect(scoreE1Points({ ...E1_CERTA, evento: 'assistir', subscribe: 'publicar' })).toBe(50)
  expect(scoreE1Points({ publicadora: 'canal', assinante: '', evento: '', subscribe: '' })).toBe(25)
  expect(scoreE1Points({})).toBe(0)

  // Estação 2: +50 dimensões exatas +50 rodada 3 exata
  expect(scoreE2Points(E2_CERTA)).toBe(100)
  expect(scoreE2Points({ ...E2_CERTA, rodada3: ['espaco', 'tempo', 'sincronizacao'] })).toBe(50)
  expect(scoreE2Points({ ...E2_CERTA, dimensoes: ['espaco', 'tempo'] })).toBe(50)
  expect(scoreE2Points({ dimensoes: ['desempenho'], rodada3: ['seguranca'], justificativa: '' })).toBe(0)
  expect(scoreE2Points(null)).toBe(0)

  // Estação 3: +100 se proposta B
  expect(scoreE3Points({ escolha: 'B', justificativa: 'Desacoplado' })).toBe(100)
  expect(scoreE3Points({ escolha: 'B', justificativa: '' })).toBe(100)
  expect(scoreE3Points({ escolha: 'A', justificativa: 'Polling' })).toBe(0)
  expect(scoreE3Points(null)).toBe(0)

  // Encomenda: +50 se válida com publicadora, evento e >=1 assinante
  expect(
    scoreEncomendaPoints({ cenario: 'Promoção', publicadora: 'Loja', evento: 'desconto', assinantes: ['App'] }),
  ).toBe(50)
  expect(scoreEncomendaPoints({ cenario: '', publicadora: 'Loja', evento: 'desconto', assinantes: ['App'] })).toBe(50)
  expect(scoreEncomendaPoints({ cenario: 'X', publicadora: '', evento: 'ev', assinantes: ['App'] })).toBe(0)
  expect(scoreEncomendaPoints({ cenario: 'X', publicadora: 'Loja', evento: '', assinantes: ['App'] })).toBe(0)
  expect(scoreEncomendaPoints({ cenario: 'X', publicadora: 'Loja', evento: 'ev', assinantes: [] })).toBe(0)
  expect(scoreEncomendaPoints(null)).toBe(0)
})

it('calcula pontuação individual e placar da aula inteira, ignorando palavra, palpite e voto', () => {
  const anaRows = [
    s('palavra', { texto: 'alerta' }),
    s('r1', { visitas: 4, atraso_ms: 2000 }), // 100 + 40 - 20 = 120
    s('r2', { inuteis: 6, atraso_ms: 2000, certo: true, comprou: true }), // 100 + 40 - 30 = 110
    s('r3', { assinou: 'nebula', atraso_ms: 1000 }), // 100 + 45 = 145 -> jogo 375
    s('voto', { rodada: 3, justificativa: 'Melhor' }),
    s('palpite', { texto: 'Observer' }),
    s('e1', { ...E1_CERTA, evento: 'assistir' }), // 75
    s('e2', { ...E2_CERTA, rodada3: ['espaco'] }), // 50
    s('e3', { escolha: 'B', justificativa: 'Observer' }), // 100
    s('encomenda', { cenario: 'Voos', publicadora: 'Monitor', evento: 'caiu', assinantes: ['App'] }), // 50
  ]
  const anaScore = scoreStudentLesson(anaRows)
  expect(anaScore).toEqual({
    r1: 120,
    r2: 110,
    r3: 145,
    jogo: 375,
    e1: 75,
    e2: 50,
    e3: 100,
    encomenda: 50,
    total: 650,
  })
  expect(formatLessonBreakdown(anaScore)).toBe('Jogo 375 (120/110/145) · E1 75 · E2 50 · E3 100 · Encomenda 50')
  // Acumulado parcial até e1 (não inclui e2/e3/encomenda)
  expect(scoreStudentLesson(anaRows, 'e1').total).toBe(450)
  // Só palavra/palpite/voto → 0 pts
  expect(
    scoreStudentLesson([
      s('palavra', { texto: 'sino' }),
      s('palpite', { texto: 'algo' }),
      s('voto', { rodada: 3, justificativa: 'sim' }),
    ]).total,
  ).toBe(0)

  const names = new Map([
    ['u1', 'Ana'],
    ['u2', 'Bia'],
    ['u3', 'Caio'],
    ['u4', 'Duda'],
  ])
  const allRows = [
    ...anaRows.map((r) => ({ user_id: 'u1', ...r })), // Ana: 650
    // Bia: jogo 300 (r1=100, r2=100, r3=100) + e1=100 + e2=100 + e3=100 + encomenda=50 = 650 (empata com Ana!)
    { user_id: 'u2', step: 'r1', payload: { visitas: 0, atraso_ms: 10000 } }, // 100
    { user_id: 'u2', step: 'r2', payload: { inuteis: 0, atraso_ms: 10000, certo: true, comprou: true } }, // 100
    { user_id: 'u2', step: 'r3', payload: { assinou: 'nebula', atraso_ms: 10000 } }, // 100
    { user_id: 'u2', step: 'e1', payload: E1_CERTA }, // 100
    { user_id: 'u2', step: 'e2', payload: E2_CERTA }, // 100
    { user_id: 'u2', step: 'e3', payload: { escolha: 'B', justificativa: 'ok' } }, // 100
    {
      user_id: 'u2',
      step: 'encomenda',
      payload: { cenario: 'Livros', publicadora: 'Livraria', evento: 'chegou', assinantes: ['Email'] },
    }, // 50
    // Caio: só e1=100 + e3=100 = 200
    { user_id: 'u3', step: 'e1', payload: E1_CERTA },
    { user_id: 'u3', step: 'e3', payload: { escolha: 'B', justificativa: 'ok' } },
    // Duda: só palavra (não entra no placar de pontos)
    { user_id: 'u4', step: 'palavra', payload: { texto: 'email' } },
  ]
  const board = scoreLesson(allRows, names)
  expect(board.map((e) => [e.name, e.jogo, e.e1, e.e2, e.e3, e.encomenda, e.total])).toEqual([
    ['Ana', 375, 75, 50, 100, 50, 650],
    ['Bia', 300, 100, 100, 100, 50, 650],
    ['Caio', 0, 100, null, 100, null, 200],
  ])
})

it('inclui feedback formativo de voto, palpite, erros da E1 e encomenda no relatório individual', () => {
  const r = studentReport([
    s('voto', { rodada: 1, justificativa: 'Mais fácil de fazer.' }),
    s('palpite', { texto: 'Aprender sobre notificação de eventos.' }),
    s('e1', {
      publicadora: 'inscritos',
      assinante: 'inscritos',
      evento: 'assistir',
      subscribe: 'botao_inscrever',
    }),
    s('encomenda', {
      cenario: 'Aviso de passagem',
      publicadora: 'MonitorDeVoos',
      evento: 'preco_baixou',
      assinantes: ['AppCelular'],
    }),
  ])

  expect(r.guessFeedback?.matched).toBe(true)
  expect(r.guessFeedback?.text).toContain('✔ Seu palpite chegou perto')
  expect(r.bloom[1].text).toContain('Simples de implementar, mas o cliente gasta viagens (consultas)')
  expect(r.bloom[2].text).toContain('Acertou 2 de 4')
  expect(r.bloom[2].notes).toHaveLength(2)
  expect(r.bloom[2].notes[0]).toContain('Quem publica é o canal')
  expect(r.bloom[2].notes[1]).toContain('Assistir acontece depois do aviso')
  expect(r.bloom[5].notes).toHaveLength(2)
  expect(r.bloom[5].notes[0]).toContain('✔ Papéis bem separados')
  expect(r.bloom[5].notes[1]).toContain('💡 Funciona!')

  const empty = studentReport([])
  expect(empty.guessFeedback).toBeNull()
  expect(empty.orderReview).toEqual([])
  expect(empty.bloom.every((b) => b.notes.length === 0)).toBe(true)

  const soldOutR1 = studentReport([s('r1', { visitas: 2, atraso_ms: null, esgotado: true })])
  expect(soldOutR1.gameScore.r1).toBe(0)
  expect(soldOutR1.bloom[1].text).toContain('esgotado')
})
