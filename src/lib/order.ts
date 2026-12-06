import i18n from '../i18n'
import { orderValidationMessage } from '../i18n/lesson'
import { ORDER } from './content'

import type { OrderPayload } from './payload'

/** Converts free text into a PascalCase class name ("Mobile App" → "MobileApp"). */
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

/** Sanitizes the event name for safe use inside quotes in the skeleton. */
function toEventName(raw: string): string {
  const clean = raw.replace(/[\r\n"\\]+/g, ' ').trim()
  return clean || 'event'
}

export function generateObserverSkeleton(input: Partial<OrderPayload>): string {
  const scenario = (input.scenario ?? '').trim()
  const pubClass = toClassName(input.publisher ?? '', 'Publisher')
  const eventName = toEventName(input.event ?? '')
  const subs = (input.subscribers ?? []).map((a) => a.trim()).filter(Boolean)
  const subClasses = subs.length > 0 ? subs.map((s, i) => toClassName(s, `Subscriber${i + 1}`)) : ['Subscriber']

  const lines: string[] = []
  if (scenario) lines.push(`// ${i18n.t('lesson:order.skeleton_scenario')}: ${scenario}`)
  lines.push(`publisher = new ${pubClass}()`)
  for (const cls of subClasses) {
    lines.push(`publisher.events.subscribe("${eventName}", new ${cls}())`)
  }
  lines.push('')
  lines.push(`// ${i18n.t('lesson:order.skeleton_when')}`)
  lines.push(`publisher.events.notify("${eventName}", data)`)
  return lines.join('\n')
}

export function validateOrder(input: OrderPayload): { ok: true; clean: OrderPayload } | { ok: false; message: string } {
  const scenario = input.scenario.trim()
  const publisher = input.publisher.trim()
  const event = input.event.trim()
  const subscribers = input.subscribers.map((a) => a.trim()).filter(Boolean)
  const L = ORDER.limits

  if (!scenario) return { ok: false, message: orderValidationMessage('err_scenario_empty') }
  if (scenario.length > L.scenario)
    return { ok: false, message: orderValidationMessage('err_scenario_len', L.scenario) }
  if (!publisher) return { ok: false, message: orderValidationMessage('err_publisher_empty') }
  if (publisher.length > L.publisher)
    return { ok: false, message: orderValidationMessage('err_publisher_len', L.publisher) }
  if (!event) return { ok: false, message: orderValidationMessage('err_event_empty') }
  if (event.length > L.event) return { ok: false, message: orderValidationMessage('err_event_len', L.event) }
  if (subscribers.length < 1 || subscribers.length > L.maxSubscribers)
    return { ok: false, message: orderValidationMessage('err_subscribers_count', L.maxSubscribers) }
  if (subscribers.some((a) => a.length > L.subscriber))
    return { ok: false, message: orderValidationMessage('err_subscriber_len', L.subscriber) }

  return { ok: true, clean: { scenario, publisher, event, subscribers } }
}
