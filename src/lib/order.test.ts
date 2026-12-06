import { expect, it } from 'vitest'

import { generateObserverSkeleton, toClassName, validateOrder } from './order'

it('generates a readable Observer skeleton with 1 to 3 subscribers and safe PascalCase', () => {
  expect(toClassName('mobile app', 'Subscriber')).toBe('MobileApp')
  expect(toClassName('Weather Station', 'Pub')).toBe('WeatherStation')
  expect(toClassName('123Test', 'Pub')).toBe('_123Test')

  const code = generateObserverSkeleton({
    scenario: 'Flight ticket price drop alert',
    publisher: 'Flight Monitor',
    event: 'price_dropped',
    subscribers: ['Mobile App', 'Email Service'],
  })
  expect(code).toContain('// Scenario: Flight ticket price drop alert')
  expect(code).toContain('publisher = new FlightMonitor()')
  expect(code).toContain('publisher.events.subscribe("price_dropped", new MobileApp())')
  expect(code).toContain('publisher.events.subscribe("price_dropped", new EmailService())')
  expect(code).toContain('// when the event happens:')
  expect(code).toContain('publisher.events.notify("price_dropped", data)')
})

it('validates required fields and length limits for the Observer model', () => {
  expect(
    validateOrder({
      scenario: 'Store launches console',
      publisher: 'Store',
      event: 'arrived',
      subscribers: ['CustomerApp', '  ', ''],
    }),
  ).toEqual({
    ok: true,
    clean: {
      scenario: 'Store launches console',
      publisher: 'Store',
      event: 'arrived',
      subscribers: ['CustomerApp'],
    },
  })

  expect(validateOrder({ scenario: ' ', publisher: 'Store', event: 'arrived', subscribers: ['A'] }).ok).toBe(false)
  expect(
    validateOrder({ scenario: 'x'.repeat(121), publisher: 'Store', event: 'arrived', subscribers: ['A'] }).ok,
  ).toBe(false)
  expect(validateOrder({ scenario: 'Ok', publisher: '', event: 'arrived', subscribers: ['A'] }).ok).toBe(false)
  expect(validateOrder({ scenario: 'Ok', publisher: 'Store', event: '', subscribers: ['A'] }).ok).toBe(false)
  expect(validateOrder({ scenario: 'Ok', publisher: 'Store', event: 'arrived', subscribers: ['', ' '] }).ok).toBe(false)
  expect(
    validateOrder({ scenario: 'Ok', publisher: 'Store', event: 'arrived', subscribers: ['A', 'B', 'C', 'D'] }).ok,
  ).toBe(false)
})
