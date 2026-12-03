import { describe, expect, it } from 'vitest'

import { ESTACAO1, VOTO } from './content'
import {
  e1Mistakes,
  e2MistakeNotes,
  formatE1MistakeShort,
  getVoteFeedback,
  looksLikePastEvent,
  reviewGuess,
  reviewObserverModel,
} from './feedback'

describe('reviewObserverModel (Encomenda / Criar)', () => {
  it('não exibe itens quando o formulário está vazio', () => {
    expect(reviewObserverModel({ cenario: '', publicadora: '', evento: '', assinantes: ['', '', ''] })).toEqual([])
    expect(reviewObserverModel(null)).toEqual([])
  })

  it('alerta quando publicadora e assinante são iguais ignorando acento, caixa e espaços', () => {
    const items = reviewObserverModel({
      cenario: 'Aviso de chuva',
      publicadora: 'Estação Meteorológica',
      evento: 'chuva_detectada',
      assinantes: ['estacao meteorologica'],
    })
    expect(items).toHaveLength(1)
    expect(items[0].icon).toBe('💡')
    expect(items[0].text).toContain('não deve ser também assinante dela mesma')
  })

  it('alerta quando há assinantes repetidos (normalizado)', () => {
    const items = reviewObserverModel({
      cenario: 'Queda de preço',
      publicadora: 'MonitorDeVoos',
      evento: 'preco_baixou',
      assinantes: ['App Celular', 'appcelular'],
    })
    expect(items.some((i) => i.icon === '💡' && i.text.includes('repetidos'))).toBe(true)
    expect(items.some((i) => i.kind === 'ok')).toBe(false)
  })

  it('detecta eventos escritos como ação a fazer e aceita passado/particípio ou underscore', () => {
    expect(looksLikePastEvent('preco_baixou')).toBe(true)
    expect(looksLikePastEvent('chegou')).toBe(true)
    expect(looksLikePastEvent('baixou')).toBe(true)
    expect(looksLikePastEvent('subiu')).toBe(true)
    expect(looksLikePastEvent('publicado')).toBe(true)
    expect(looksLikePastEvent('mensagem recebida')).toBe(true)
    expect(looksLikePastEvent('priceChanged')).toBe(true)
    expect(looksLikePastEvent('statusUpdated')).toBe(true)
    expect(looksLikePastEvent('orderCreated')).toBe(true)
    expect(looksLikePastEvent('boleto venceu')).toBe(true)

    expect(looksLikePastEvent('avisar')).toBe(false)
    expect(looksLikePastEvent('notificar cliente')).toBe(false)
    expect(looksLikePastEvent('enviar pedido')).toBe(false)
    expect(looksLikePastEvent('promocao')).toBe(false)
    expect(looksLikePastEvent('___')).toBe(false)

    const items = reviewObserverModel({
      cenario: 'Promoção',
      publicadora: 'Loja',
      evento: 'avisar cliente',
      assinantes: ['App', 'Email'],
    })
    expect(items).toHaveLength(1)
    expect(items[0].icon).toBe('💡')
    expect(items[0].text).toContain('algo que aconteceu')
  })

  it('dá ✔ e dica encorajadora (não erro) quando há apenas 1 assinante válido', () => {
    const items = reviewObserverModel({
      cenario: 'Queda de preço',
      publicadora: 'MonitorDeVoos',
      evento: 'preco_baixou',
      assinantes: ['AppCelular'],
    })
    expect(items).toHaveLength(2)
    expect(items[0].icon).toBe('✔')
    expect(items[0].text).toContain('Papéis bem separados')
    expect(items[1].icon).toBe('💡')
    expect(items[1].text).toContain('Funciona!')
  })

  it('retorna apenas ✔ quando tudo está bem separado com 2 ou mais assinantes', () => {
    const items = reviewObserverModel({
      cenario: 'Queda de preço',
      publicadora: 'MonitorDeVoos',
      evento: 'preco_baixou',
      assinantes: ['AppCelular', 'ServicoEmail'],
    })
    expect(items).toEqual([
      {
        kind: 'ok',
        icon: '✔',
        text: 'Papéis bem separados: a publicadora não precisa conhecer as classes concretas dos assinantes.',
      },
    ])
  })
})

describe('Estação 1 — porquê de cada alternativa errada', () => {
  it('todas as alternativas erradas em ESTACAO1 têm explicação `porque` preenchida e as corretas não', () => {
    for (const q of ESTACAO1.perguntas) {
      for (const opt of q.opcoes) {
        if (opt.id === q.gabarito) {
          expect(opt.porque).toBeUndefined()
        } else {
          expect(opt.porque, `${q.id}/${opt.id} deve ter porque`).toBeTruthy()
        }
      }
    }
  })

  it('lista apenas os erros cometidos com o respectivo porquê e resposta correta', () => {
    expect(
      e1Mistakes({
        publicadora: 'canal',
        assinante: 'inscritos',
        evento: 'video_publicado',
        subscribe: 'botao_inscrever',
      }),
    ).toEqual([])

    const mistakes = e1Mistakes({
      publicadora: 'inscritos',
      assinante: 'inscritos',
      evento: 'assistir',
      subscribe: 'botao_inscrever',
    })
    expect(mistakes).toHaveLength(2)
    expect(mistakes[0]).toMatchObject({
      id: 'publicadora',
      papel: 'Publicadora',
      marcou: 'Os inscritos do canal',
      correta: 'O canal de vídeos',
    })
    expect(mistakes[0].porque).toContain('Quem publica é o canal')
    expect(mistakes[1]).toMatchObject({
      id: 'evento',
      papel: 'Evento',
      marcou: 'Assistir ao vídeo',
      correta: 'Um vídeo novo ser publicado',
    })
    expect(mistakes[1].porque).toContain('Assistir acontece depois do aviso')
    expect(formatE1MistakeShort(mistakes[0])).toContain('Publicadora')
    expect(formatE1MistakeShort(mistakes[0])).toContain('Quem publica é o canal')
  })

  it('trata resposta em branco (envio parcial) sem quebrar', () => {
    const mistakes = e1Mistakes({ publicadora: 'canal', assinante: '', evento: '', subscribe: '' })
    expect(mistakes).toHaveLength(3)
    expect(mistakes[0].marcou).toBeNull()
    expect(mistakes[0].porque).toBeNull()
    expect(formatE1MistakeShort(mistakes[0])).toContain('sem resposta')
  })
})

describe('e2MistakeNotes (Estação 2)', () => {
  it('não gera notas quando o gabarito está exato', () => {
    expect(
      e2MistakeNotes({
        dimensoes: [],
        rodada3: ['espaco', 'sincronizacao'],
        justificativa: '',
      }),
    ).toEqual([])
  })

  it('explica Tempo e distratores quando marcados', () => {
    const notes = e2MistakeNotes({
      dimensoes: [],
      rodada3: ['espaco', 'tempo', 'desempenho'],
      justificativa: '',
    })
    expect(notes).toHaveLength(2)
    expect(notes[0]).toMatch(/não precisam estar conectadas ao mesmo tempo/i)
    expect(notes[0]).toMatch(/não ficou guardado/i)
    expect(notes[0]).not.toMatch(/time decoupling/i)
    expect(notes[1]).toMatch(/não são formas de desacoplamento/i)
  })
})

describe('reviewGuess (Palpite × objetivo)', () => {
  it('retorna null quando não há envio ou apenas espaços', () => {
    expect(reviewGuess('')).toBeNull()
    expect(reviewGuess('   ')).toBeNull()
  })

  it('reconhece palavras-chave normalizadas (acentos e maiúsculas)', () => {
    for (const phrase of [
      'Aprender o padrão Observer na prática',
      'Receber NOTIFICAÇÃO quando chega produto',
      'Mandar aviso para o cliente',
      'Usar assinatura na loja',
      'Reduzir desacoplamento entre classes',
      'Disparar eventos de estoque',
      'Conhecer um padrão de projeto',
    ]) {
      const res = reviewGuess(phrase)
      expect(res?.matched, `esperava match para "${phrase}"`).toBe(true)
      expect(res?.text).toContain('✔ Seu palpite chegou perto')
      expect(res?.text).toContain('sem acoplar quem avisa a quem é avisado')
    }
  })

  it('devolve incentivo padrão quando o palpite não cita palavras-chave', () => {
    const res = reviewGuess('Fazer um jogo de compras mais rápido')
    expect(res).toEqual({
      matched: false,
      term: null,
      text: 'O objetivo era: avisar objetos sobre eventos sem acoplá-los. Guarde seu palpite — vamos ver onde ele aparece nas estações.',
    })
  })
})

describe('getVoteFeedback (Votação r3_resultado)', () => {
  it('retorna a devolutiva de cada opção de voto e null para valor inválido', () => {
    for (const opt of VOTO.opcoes) {
      expect(opt.devolutiva).toBeTruthy()
      const fb = getVoteFeedback(opt.id)
      expect(fb?.text).toBe(opt.devolutiva)
      expect(fb?.correct).toBe(opt.id === 3)
    }
    expect(getVoteFeedback(0)).toBeNull()
    expect(getVoteFeedback(4)).toBeNull()
  })
})
