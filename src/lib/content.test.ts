import { describe, expect, it } from 'vitest'

import { APOIO_PROFESSOR, ESTACAO2, FALAS } from './content'

describe('ESTACAO2 seção 2 na íntegra', () => {
  it('expõe enunciado de leitura da seção e fonte JCR', () => {
    expect(ESTACAO2.enunciado).toBe(
      'Leia a seção 2 do artigo (texto original; use o botão para traduzir, se precisar) e responda.',
    )
    expect(ESTACAO2.artigo.fonteRotulo).toBe('Fonte (ACM Computing Surveys, JCR)')
  })

  it('traz a seção 2 inteira em 9 parágrafos com tradução livre', () => {
    expect(ESTACAO2.trecho.local).toBe(
      'Seção 2 — The Basic Interaction Scheme (p. 2–4 da versão dos autores), na íntegra',
    )
    expect(ESTACAO2.trecho.paragrafos).toHaveLength(9)
    expect(ESTACAO2.trecho.paragrafos[0]?.original).toMatch(/^The publish\/subscribe interaction paradigm/)
    expect(ESTACAO2.trecho.paragrafos[0]?.traducao).toMatch(/^O paradigma de interação publish\/subscribe/)
    expect(ESTACAO2.trecho.paragrafos[4]?.original).toMatch(/^— Space decoupling/)
    expect(ESTACAO2.trecho.paragrafos[5]?.original).toMatch(/^— Time decoupling/)
    expect(ESTACAO2.trecho.paragrafos[6]?.original).toMatch(/^— Synchronization decoupling/)
    expect(ESTACAO2.trecho.paragrafos[8]?.traducao).toMatch(/^Classificações complementares/)
  })

  it('mantém pergunta única, opções e gabarito da pesquisa', () => {
    expect(ESTACAO2.pergunta).toBe(
      'Segundo as definições do artigo, quais formas de desacoplamento a assinatura da rodada 3 garantiu?',
    )
    expect(ESTACAO2.gabarito).toEqual(['espaco', 'sincronizacao'])
    expect(ESTACAO2.opcoes.map((o) => o.id)).toEqual(['espaco', 'tempo', 'sincronizacao', 'desempenho', 'seguranca'])
  })

  it('atualiza a fala do professor para a seção 2 na íntegra e pergunta única', () => {
    expect(FALAS.e2).toMatch(/seção 2/i)
    expect(FALAS.e2).toMatch(/íntegra|integra/i)
    expect(FALAS.e2).toMatch(/formas de desacoplamento a assinatura da rodada 3/i)
    expect(FALAS.e2).not.toMatch(/três formas de desacoplamento do artigo e quais delas/i)
    expect(FALAS.e2).not.toMatch(/vejam o resumo e a seção 2/i)
  })

  it('dá ao professor um exemplo de código por rodada no diagnóstico', () => {
    const blocos = APOIO_PROFESSOR.diagnostico ?? []
    expect(blocos.map((b) => b.titulo)).toEqual([
      'Rodada 1 — ficar perguntando',
      'Rodada 2 — avisar todo mundo',
      'Rodada 3 — assinar e ser chamado',
    ])
    expect(blocos[0]?.codigo).toMatch(/consultarStatus/)
    expect(blocos[1]?.codigo).toMatch(/todosOsClientes/)
    expect(blocos[2]?.codigo).toMatch(/assinante\.update/)
    expect(FALAS.e2_resultado).toMatch(/não ficou guardado/)
    expect(FALAS.e2_resultado).toMatch(/formas de desacoplamento/)
  })
})
