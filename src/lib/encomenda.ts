import { ENCOMENDA } from './content'

import type { OrderPayload } from './payload'

/** Converte texto livre em nome de classe em PascalCase ("Cliente App" → "ClienteApp"). */
export function toClassName(raw: string, fallback: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
  if (!clean) return fallback
  const pascal = clean
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
  return /^[0-9]/.test(pascal) ? `_${pascal}` : pascal
}

/** Limpa o nome do evento para uso seguro dentro de aspas no esqueleto. */
function toEventName(raw: string): string {
  const clean = raw.replace(/[\r\n"\\]+/g, ' ').trim()
  return clean || 'evento'
}

export function generateObserverSkeleton(input: Partial<OrderPayload>): string {
  const cenario = (input.cenario ?? '').trim()
  const pubClass = toClassName(input.publicadora ?? '', 'Publicadora')
  const eventName = toEventName(input.evento ?? '')
  const subs = (input.assinantes ?? []).map((a) => a.trim()).filter(Boolean)
  const subClasses = subs.length > 0 ? subs.map((s, i) => toClassName(s, `Assinante${i + 1}`)) : ['Assinante']

  const lines: string[] = []
  if (cenario) lines.push(`// Cenário: ${cenario}`)
  lines.push(`publicadora = new ${pubClass}()`)
  for (const cls of subClasses) {
    lines.push(`publicadora.events.subscribe("${eventName}", new ${cls}())`)
  }
  lines.push('')
  lines.push('// quando o evento acontecer:')
  lines.push(`publicadora.events.notify("${eventName}", dados)`)
  return lines.join('\n')
}

export function validateOrder(input: OrderPayload): { ok: true; clean: OrderPayload } | { ok: false; message: string } {
  const cenario = input.cenario.trim()
  const publicadora = input.publicadora.trim()
  const evento = input.evento.trim()
  const assinantes = input.assinantes.map((a) => a.trim()).filter(Boolean)
  const L = ENCOMENDA.limites

  if (!cenario) return { ok: false, message: 'Descreva o cenário antes de publicar.' }
  if (cenario.length > L.cenario) return { ok: false, message: `Cenário deve ter até ${L.cenario} caracteres.` }
  if (!publicadora) return { ok: false, message: 'Informe quem é a publicadora.' }
  if (publicadora.length > L.publicadora)
    return { ok: false, message: `Publicadora deve ter até ${L.publicadora} caracteres.` }
  if (!evento) return { ok: false, message: 'Informe qual é o evento.' }
  if (evento.length > L.evento) return { ok: false, message: `Evento deve ter até ${L.evento} caracteres.` }
  if (assinantes.length < 1 || assinantes.length > L.maxAssinantes)
    return { ok: false, message: `Informe de 1 a ${L.maxAssinantes} assinantes.` }
  if (assinantes.some((a) => a.length > L.assinante))
    return { ok: false, message: `Cada assinante deve ter até ${L.assinante} caracteres.` }

  return { ok: true, clean: { cenario, publicadora, evento, assinantes } }
}
