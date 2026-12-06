import { describe, expect, it } from 'vitest'

import { translate } from '../i18n'
import { localizedCrib, localizedStation2 } from '../i18n/lesson'

const STATION2_COPY = localizedStation2()
const CRIB = localizedCrib()
const cue = (phase: string) => translate(`host:cues.${phase}`)

describe('Station 2 unabridged Section 2', () => {
  it('exposes the Section 2 reading prompt and JCR source label', () => {
    expect(STATION2_COPY.prompt).toBe('Read Section 2 of the paper and answer below.')
    expect(STATION2_COPY.paper.sourceLabel).toBe('Source (ACM Computing Surveys, JCR)')
  })

  it('includes all 9 paragraphs of Section 2 and flags the decoupling ones', () => {
    expect(STATION2_COPY.excerpt.local).toBe(
      'Section 2 — The Basic Interaction Scheme (pp. 2–4 of the authors’ version), unabridged',
    )
    expect(STATION2_COPY.excerpt.paragraphs).toHaveLength(9)
    expect(STATION2_COPY.excerpt.paragraphs[0].text).toMatch(/^The publish\/subscribe interaction paradigm/)
    expect(STATION2_COPY.excerpt.paragraphs[4].text).toMatch(/^— Space decoupling/)
    expect(STATION2_COPY.excerpt.paragraphs[5].text).toMatch(/^— Time decoupling/)
    expect(STATION2_COPY.excerpt.paragraphs[6].text).toMatch(/^— Synchronization decoupling/)
    expect(STATION2_COPY.excerpt.paragraphs[8].text).toMatch(/^Complementary classifications/)
    expect(STATION2_COPY.excerpt.paragraphs.filter((p) => p.highlight).map((p) => p.text.slice(0, 8))).toEqual([
      '— Space ',
      '— Time d',
      '— Synchr',
    ])
  })

  it('keeps the single research question, options, and answer key', () => {
    expect(STATION2_COPY.question).toBe(
      'According to the definitions in Section 2, which forms of decoupling did the Round 3 subscription guarantee in practice?',
    )
    expect(STATION2_COPY.answerKey).toEqual(['space', 'synchronization'])
    expect(STATION2_COPY.options.map((o) => o.id)).toEqual([
      'space',
      'time',
      'synchronization',
      'performance',
      'security',
    ])
  })

  it('matches the instructor cue to Section 2 in full and the single question', () => {
    expect(cue('e2')).toMatch(/section 2/i)
    expect(cue('e2')).toMatch(/in full/i)
    expect(cue('e2')).toMatch(/forms of decoupling did the Round 3 subscription guarantee in practice/i)
  })

  it('provides the instructor with a code example per round during theory', () => {
    const blocks = CRIB.diagnosis ?? []
    expect(blocks.map((b) => b.title)).toEqual([
      'Mechanism — list, subscription, and notification',
      'Round 1 — keep asking',
      'Round 2 — notify everyone',
      'Round 3 — subscribe and get called',
    ])
    expect(blocks[0]?.note).toMatch(/subscribe and unsubscribe/)
    expect(blocks[0]?.code).toMatch(/notify\(\)/)
    expect(blocks[1]?.code).toMatch(/checkStatus/)
    expect(blocks[2]?.code).toMatch(/allCustomers/)
    expect(blocks[3]?.code).toMatch(/subscriber\.update/)
    expect(cue('e2_result')).toMatch(/not stored/)
    expect(cue('e2_result')).toMatch(/forms of decoupling/)
  })
})

describe('platform reveal in instructor console', () => {
  it('summarizes the code roles for the explanation', () => {
    const note = CRIB.fair?.[0]?.note ?? ''
    expect(note).toMatch(/subscribe/)
    expect(note).toMatch(/setRoom/)
    expect(note).toMatch(/publisher/)
  })
})
