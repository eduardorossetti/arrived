import { expect, it } from 'vitest'

import { generateObserverSkeleton, toClassName, validateOrder } from './encomenda'

it('gera esqueleto Observer legível com 1 a 3 assinantes e PascalCase seguro', () => {
  expect(toClassName('cliente app', 'Assinante')).toBe('ClienteApp')
  expect(toClassName('Estação Meteorológica', 'Pub')).toBe('EstacaoMeteorologica')
  expect(toClassName('123Teste', 'Pub')).toBe('_123Teste')

  const code = generateObserverSkeleton({
    cenario: 'Aviso de queda de preço',
    publicadora: 'Monitor de Voos',
    evento: 'preco_baixou',
    assinantes: ['Cliente App', 'Serviço E-mail'],
  })
  expect(code).toContain('// Cenário: Aviso de queda de preço')
  expect(code).toContain('publicadora = new MonitorDeVoos()')
  expect(code).toContain('publicadora.events.subscribe("preco_baixou", new ClienteApp())')
  expect(code).toContain('publicadora.events.subscribe("preco_baixou", new ServicoEMail())')
  expect(code).toContain('publicadora.events.notify("preco_baixou", dados)')
})

it('valida campos obrigatórios e limites de tamanho da encomenda', () => {
  expect(
    validateOrder({
      cenario: 'Loja lança console',
      publicadora: 'Loja',
      evento: 'chegou',
      assinantes: ['ClienteApp', '  ', ''],
    }),
  ).toEqual({
    ok: true,
    clean: {
      cenario: 'Loja lança console',
      publicadora: 'Loja',
      evento: 'chegou',
      assinantes: ['ClienteApp'],
    },
  })

  expect(validateOrder({ cenario: ' ', publicadora: 'Loja', evento: 'chegou', assinantes: ['A'] }).ok).toBe(false)
  expect(validateOrder({ cenario: 'x'.repeat(121), publicadora: 'Loja', evento: 'chegou', assinantes: ['A'] }).ok).toBe(
    false,
  )
  expect(validateOrder({ cenario: 'Ok', publicadora: '', evento: 'chegou', assinantes: ['A'] }).ok).toBe(false)
  expect(validateOrder({ cenario: 'Ok', publicadora: 'Loja', evento: '', assinantes: ['A'] }).ok).toBe(false)
  expect(validateOrder({ cenario: 'Ok', publicadora: 'Loja', evento: 'chegou', assinantes: ['', ' '] }).ok).toBe(false)
  expect(
    validateOrder({ cenario: 'Ok', publicadora: 'Loja', evento: 'chegou', assinantes: ['A', 'B', 'C', 'D'] }).ok,
  ).toBe(false)
})
