import { describe, expect, it } from 'vitest'

import {
  orderPayload,
  payloadString,
  round1,
  round2,
  round3,
  station1,
  station2,
  station3,
  votePayload,
} from './payload'

describe('payload defensivo', () => {
  it.each([null, undefined, 42, 'texto', [], {}])('tolera %j em todos os leitores', (value) => {
    expect(payloadString(value, 'texto', 'fallback')).toBe('fallback')
    expect(round1(value)).toEqual({ visitas: 0, atraso_ms: null, esgotado: false })
    expect(round2(value)).toEqual({ inuteis: 0, atraso_ms: null, certo: false, comprou: false })
    expect(round3(value)).toEqual({ assinou: '', atraso_ms: null })
    expect(votePayload(value)).toEqual({ rodada: 0, justificativa: '' })
    expect(station1(value)).toEqual({ publicadora: '', assinante: '', evento: '', subscribe: '' })
    expect(station2(value)).toEqual({ dimensoes: [], rodada3: [], justificativa: '' })
    expect(station3(value)).toEqual({ escolha: '', justificativa: '' })
    expect(orderPayload(value)).toEqual({ cenario: '', publicadora: '', evento: '', assinantes: [] })
  })

  it('valida limites e tipos das rodadas do jogo', () => {
    expect(round1({ visitas: 7, atraso_ms: 1450 })).toEqual({ visitas: 7, atraso_ms: 1450, esgotado: false })
    expect(round1({ visitas: 3, atraso_ms: null, esgotado: true })).toEqual({
      visitas: 3,
      atraso_ms: null,
      esgotado: true,
    })
    expect(round1({ visitas: 3, atraso_ms: 500, esgotado: true })).toEqual({
      visitas: 3,
      atraso_ms: 500,
      esgotado: false,
    })
    expect(round1({ visitas: -1, atraso_ms: 12.5 })).toEqual({ visitas: 0, atraso_ms: null, esgotado: false })
    expect(round2({ inuteis: 5, atraso_ms: 900, certo: true })).toEqual({
      inuteis: 5,
      atraso_ms: 900,
      certo: true,
      comprou: true,
    })
    expect(round2({ inuteis: 4, atraso_ms: 900, certo: false, comprou: true })).toEqual({
      inuteis: 4,
      atraso_ms: null,
      certo: false,
      comprou: true,
    })
    expect(round3({ assinou: ' nebula ', atraso_ms: 700 })).toEqual({ assinou: 'nebula', atraso_ms: 700 })
  })

  it('descarta valores fora do domínio nas estações e voto', () => {
    expect(votePayload({ rodada: 4, justificativa: 'ok' })).toEqual({ rodada: 0, justificativa: 'ok' })
    expect(votePayload({ rodada: 3, justificativa: 'sem spam' })).toEqual({ rodada: 3, justificativa: 'sem spam' })
    expect(
      station1({
        publicadora: 'canal',
        assinante: 'invalido',
        evento: 'video_publicado',
        subscribe: 'botao_inscrever',
      }),
    ).toEqual({
      publicadora: 'canal',
      assinante: '',
      evento: 'video_publicado',
      subscribe: 'botao_inscrever',
    })
    expect(
      station2({
        dimensoes: ['tempo', 'espaco', 'espaco', 'inventada', 42],
        rodada3: ['sincronizacao', 'espaco'],
        justificativa: 'sem tempo',
      }),
    ).toEqual({
      dimensoes: ['espaco', 'tempo'],
      rodada3: ['espaco', 'sincronizacao'],
      justificativa: 'sem tempo',
    })
    expect(station3({ escolha: 'C', justificativa: 42 })).toEqual({ escolha: '', justificativa: '' })
  })

  it('normaliza encomenda filtrando assinantes vazios e truncando ao limite', () => {
    expect(
      orderPayload({
        cenario: '  Alerta de chuva  ',
        publicadora: 'Estacao',
        evento: 'chuva_forte',
        assinantes: [' App ', '', 123, 'Sirene', 'Painel', 'Quarto'],
      }),
    ).toEqual({
      cenario: 'Alerta de chuva',
      publicadora: 'Estacao',
      evento: 'chuva_forte',
      assinantes: ['App', 'Sirene', 'Painel'],
    })
  })
})
