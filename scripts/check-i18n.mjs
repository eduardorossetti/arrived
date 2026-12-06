#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const en = JSON.parse(readFileSync(join(root, 'src/i18n/messages/en.json'), 'utf8'))
const pt = JSON.parse(readFileSync(join(root, 'src/i18n/messages/pt-BR.json'), 'utf8'))

/** @param {unknown} value @param {string} prefix */
function keys(value, prefix = '') {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }
  /** @type {string[]} */
  const out = []
  for (const [k, v] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) out.push(...keys(v, path))
    else out.push(path)
  }
  return out
}

const enKeys = new Set(keys(en))
const ptKeys = new Set(keys(pt))
const missingInPt = [...enKeys].filter((k) => !ptKeys.has(k)).sort()
const missingInEn = [...ptKeys].filter((k) => !enKeys.has(k)).sort()

if (missingInPt.length || missingInEn.length) {
  if (missingInPt.length) console.error('Missing in pt-BR.json:\n', missingInPt.join('\n'))
  if (missingInEn.length) console.error('Missing in en.json:\n', missingInEn.join('\n'))
  process.exit(1)
}

console.log(`i18n key parity OK (${enKeys.size} keys)`)
