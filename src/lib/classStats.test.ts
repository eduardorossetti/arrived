import { describe, expect, it } from 'vitest'

import {
  buildNamesMap,
  extractTextAnswers,
  listPublishedOrders,
  mergeRoomSubmissions,
  namedSubs,
  summarizeE1,
  summarizeE2,
  summarizeE3,
  summarizeVotes,
} from './classStats'

import type { Submission } from './room'

const makeSub = (
  overrides: Partial<Submission> & Pick<Submission, 'id' | 'user_id' | 'step' | 'payload'>,
): Submission => ({
  room_code: 'ABCDE',
  created_at: '2026-12-03T10:00:00.000Z',
  updated_at: '2026-12-03T10:00:00.000Z',
  ...overrides,
})

describe('mesclagem de envios e nomes da sala', () => {
  it('inclui o próprio aluno no mapa de nomes e prioriza lista da sala', () => {
    const names = buildNamesMap(
      [
        { user_id: 'u1', name: 'Ana Silva' },
        { user_id: 'u2', name: 'Bia' },
      ],
      { user_id: 'u1', name: 'Ana' },
    )
    expect(names.get('u1')).toBe('Ana Silva')
    expect(names.get('u2')).toBe('Bia')

    const onlyMe = buildNamesMap([], { user_id: 'u3', name: 'Caio' })
    expect(onlyMe.get('u3')).toBe('Caio')
  })

  it('mescla envios da sala com mine preservando o mais recente e filtrando por room_code', () => {
    const oldAna = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'palavra',
      payload: { texto: 'rastreio' },
      updated_at: '2026-12-03T10:00:01.000Z',
    })
    const newAna = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'palavra',
      payload: { texto: 'alerta' },
      updated_at: '2026-12-03T10:00:05.000Z',
    })
    const bia = makeSub({
      id: 's2',
      user_id: 'u2',
      step: 'palavra',
      payload: { texto: 'sino' },
    })
    const otherRoom = makeSub({
      id: 's3',
      room_code: 'ZZZZZ',
      user_id: 'u9',
      step: 'palavra',
      payload: { texto: 'intruso' },
    })
    const myVote = makeSub({
      id: 's4',
      user_id: 'u1',
      step: 'voto',
      payload: { rodada: 3, justificativa: 'Sem spam.' },
    })

    const merged = mergeRoomSubmissions([oldAna, bia, otherRoom], { palavra: newAna, voto: myVote }, 'ABCDE')
    expect(merged).toHaveLength(3)
    expect(merged.find((s) => s.user_id === 'u1' && s.step === 'palavra')?.payload).toEqual({ texto: 'alerta' })
    expect(merged.find((s) => s.user_id === 'u1' && s.step === 'voto')?.id).toBe('s4')
    expect(merged.find((s) => s.room_code === 'ZZZZZ')).toBeUndefined()
  })

  it('não sobrescreve envio mais novo do servidor com cópia antiga de mine', () => {
    const serverRow = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'palpite',
      payload: { texto: 'versão nova' },
      updated_at: '2026-12-03T10:05:00.000Z',
    })
    const staleMine = makeSub({
      id: 's1',
      user_id: 'u1',
      step: 'palpite',
      payload: { texto: 'versão antiga' },
      updated_at: '2026-12-03T10:01:00.000Z',
    })
    const merged = mergeRoomSubmissions([serverRow], { palpite: staleMine }, 'ABCDE')
    expect(merged[0].payload).toEqual({ texto: 'versão nova' })
  })
})

describe('agregações da turma compartilhadas (telão e celular)', () => {
  const names = new Map([
    ['u1', 'Ana'],
    ['u2', 'Bia'],
    ['u3', 'Caio'],
  ])

  it('extrai namedSubs e respostas textuais ignorando vazias', () => {
    const subs = [
      makeSub({ id: '1', user_id: 'u1', step: 'palpite', payload: { texto: 'Padrão Observer' } }),
      makeSub({ id: '2', user_id: 'u2', step: 'palpite', payload: { texto: '   ' } }),
      makeSub({ id: '3', user_id: 'u9', step: 'palpite', payload: { texto: 'Avisos sem spam' } }),
      makeSub({ id: '4', user_id: 'u1', step: 'r1', payload: { visitas: 3, atraso_ms: 1000 } }),
    ]
    expect(namedSubs(subs, 'r1', names)).toEqual([
      { userId: 'u1', name: 'Ana', payload: { visitas: 3, atraso_ms: 1000 } },
    ])
    expect(extractTextAnswers(subs, 'palpite', names, 'texto')).toEqual([
      { id: '1', who: 'Ana', text: 'Padrão Observer' },
      { id: '3', who: 'Cliente', text: 'Avisos sem spam' },
    ])
  })

  it('agrega votação da rodada 3', () => {
    const empty = summarizeVotes([])
    expect(empty.total).toBe(0)
    expect(empty.options.every((o) => o.count === 0 && o.ratio === 0)).toBe(true)

    const summary = summarizeVotes([
      makeSub({ id: 'v1', user_id: 'u1', step: 'voto', payload: { rodada: 3, justificativa: 'Melhor' } }),
      makeSub({ id: 'v2', user_id: 'u2', step: 'voto', payload: { rodada: 3, justificativa: 'Sem spam' } }),
      makeSub({ id: 'v3', user_id: 'u3', step: 'voto', payload: { rodada: 1, justificativa: 'Simples' } }),
      makeSub({ id: 'x1', user_id: 'u1', step: 'palavra', payload: { texto: 'alerta' } }),
    ])
    expect(summary.total).toBe(3)
    expect(summary.options.map((o) => [o.id, o.count, o.correct])).toEqual([
      [1, 1, false],
      [2, 0, false],
      [3, 2, true],
    ])
    expect(summary.options[2].ratio).toBeCloseTo(2 / 3)
  })

  it('agrega Estação 1 (acertos totais e distribuição por pergunta)', () => {
    const subs = [
      makeSub({
        id: 'e1-1',
        user_id: 'u1',
        step: 'e1',
        payload: {
          publicadora: 'canal',
          assinante: 'inscritos',
          evento: 'video_publicado',
          subscribe: 'botao_inscrever',
        },
      }),
      makeSub({
        id: 'e1-2',
        user_id: 'u2',
        step: 'e1',
        payload: {
          publicadora: 'canal',
          assinante: 'canal',
          evento: 'video_publicado',
          subscribe: 'publicar',
        },
      }),
    ]
    const s = summarizeE1(subs)
    expect(s.total).toBe(2)
    expect(s.allCorrect).toBe(1)
    expect(s.allCorrectRatio).toBe(0.5)
    expect(s.questions[0].correctCount).toBe(2)
    expect(s.questions[0].correctRatio).toBe(1)
    expect(s.questions[1].correctCount).toBe(1)
    expect(s.questions[1].correctRatio).toBe(0.5)
    expect(s.questions[3].options.find((o) => o.id === 'publicar')?.count).toBe(1)
  })

  it('agrega Estação 2 (dimensões do artigo e rodada 3)', () => {
    const subs = [
      makeSub({
        id: 'e2-1',
        user_id: 'u1',
        step: 'e2',
        payload: {
          dimensoes: ['espaco', 'tempo', 'sincronizacao'],
          rodada3: ['espaco', 'sincronizacao'],
          justificativa: 'Sem tempo',
        },
      }),
      makeSub({
        id: 'e2-2',
        user_id: 'u2',
        step: 'e2',
        payload: {
          dimensoes: ['espaco', 'desempenho'],
          rodada3: ['espaco', 'tempo'],
          justificativa: 'Acho que tempo',
        },
      }),
    ]
    const s = summarizeE2(subs)
    expect(s.total).toBe(2)
    expect(s.allCorrect).toBe(1)
    expect(s.dimensoes.find((o) => o.id === 'espaco')).toMatchObject({ count: 2, ratio: 1, correct: true })
    expect(s.dimensoes.find((o) => o.id === 'desempenho')).toMatchObject({ count: 1, ratio: 0.5, correct: false })
    expect(s.rodada3.find((o) => o.id === 'tempo')).toMatchObject({ count: 1, ratio: 0.5, correct: false })
    expect(s.rodada3.find((o) => o.id === 'sincronizacao')).toMatchObject({ count: 1, ratio: 0.5, correct: true })
  })

  it('agrega Estação 3 (Proposta A vs B)', () => {
    const subs = [
      makeSub({ id: 'e3-1', user_id: 'u1', step: 'e3', payload: { escolha: 'B', justificativa: 'Desacoplado' } }),
      makeSub({ id: 'e3-2', user_id: 'u2', step: 'e3', payload: { escolha: 'B', justificativa: 'Sem polling' } }),
      makeSub({ id: 'e3-3', user_id: 'u3', step: 'e3', payload: { escolha: 'A', justificativa: 'Mais curto' } }),
    ]
    const s = summarizeE3(subs)
    expect(s.total).toBe(3)
    expect(s.options.map((o) => [o.id, o.count, o.correct])).toEqual([
      ['A', 1, false],
      ['B', 2, true],
    ])
    expect(s.options[1].ratio).toBeCloseTo(2 / 3)
  })

  it('ordena modelos publicados do mural por created_at com nomes dos autores', () => {
    const subs = [
      makeSub({
        id: 'm2',
        user_id: 'u2',
        step: 'encomenda',
        created_at: '2026-12-03T10:15:00.000Z',
        payload: { cenario: 'Preço do voo', publicadora: 'Voos', evento: 'caiu', assinantes: ['App'] },
      }),
      makeSub({
        id: 'm1',
        user_id: 'u1',
        step: 'encomenda',
        created_at: '2026-12-03T10:10:00.000Z',
        payload: { cenario: 'Estoque de livro', publicadora: 'Livraria', evento: 'chegou', assinantes: ['Email'] },
      }),
    ]
    const list = listPublishedOrders(subs, names)
    expect(list.map((item) => [item.id, item.author, item.order.cenario])).toEqual([
      ['m1', 'Ana', 'Estoque de livro'],
      ['m2', 'Bia', 'Preço do voo'],
    ])
  })
})
