import { expect, it } from 'vitest'

import { isLocalOrigin } from './origin'

it('reconhece endereços que só existem neste computador', () => {
  for (const host of [
    'localhost',
    'LOCALHOST',
    'localhost.',
    'app.localhost',
    '127.0.0.1',
    '127.1.2.3',
    '[::1]',
    '::1',
    '0.0.0.0',
  ]) {
    expect(isLocalOrigin(host), host).toBe(true)
  }
})

it('não avisa quando o telão está no túnel ou em outro host', () => {
  for (const host of [
    'abc-def-ghi.trycloudflare.com',
    '192.168.3.217',
    '10.0.0.5',
    'localhost.example.com',
    'mylocalhost',
    '127.0.0.1.nip.io',
    '[2001:db8::1]',
    '',
  ]) {
    expect(isLocalOrigin(host), host).toBe(false)
  }
})
