// Structural definitions, answer keys, limits, code samples, and bibliographic references.

export type RoundInfo = {
  id: 'r1' | 'r2' | 'r3'
}

export const ROUNDS: RoundInfo[] = [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }]

export const VOTE = {
  options: [{ id: 1 as const }, { id: 2 as const }, { id: 3 as const }],
}

export type E1QuestionId = 'publisher' | 'subscriber' | 'event' | 'subscribe'

export type E1QuestionSpec = {
  id: E1QuestionId
  answerKey: string
  options: readonly { id: string }[]
}

export type E1Option = {
  id: string
  text: string
  why?: string
}

export type E1Question = {
  id: E1QuestionId
  label: string
  answerKey: string
  options: E1Option[]
}

export const STATION1 = {
  questions: [
    {
      id: 'publisher',
      answerKey: 'channel',
      options: [{ id: 'channel' }, { id: 'subscribers' }, { id: 'video' }, { id: 'button' }],
    },
    {
      id: 'subscriber',
      answerKey: 'subscribers',
      options: [{ id: 'channel' }, { id: 'subscribers' }, { id: 'video' }, { id: 'platform' }],
    },
    {
      id: 'event',
      answerKey: 'video_published',
      options: [{ id: 'subscribe_action' }, { id: 'video_published' }, { id: 'watch' }, { id: 'create_channel' }],
    },
    {
      id: 'subscribe',
      answerKey: 'subscribe_button',
      options: [{ id: 'publish' }, { id: 'notification' }, { id: 'subscribe_button' }, { id: 'unsubscribe' }],
    },
  ] satisfies E1QuestionSpec[],
}

export type E2OptionId = 'space' | 'time' | 'synchronization' | 'performance' | 'security'

export const STATION2 = {
  paper: {
    pdfUrl: 'https://www.eurecom.edu/publication/1211/download/ce-felbpa-030601.pdf',
    doiUrl: 'https://doi.org/10.1145/857076.857078',
  },
  excerpt: {
    /** Section 2 paragraphs live in the catalogs as lesson:station2.excerpt_p1..p9. */
    paragraphCount: 9,
    /** Zero-based indices of the three decoupling-dimension paragraphs (highlighted on screen). */
    highlight: [4, 5, 6] as readonly number[],
  },
  options: [
    { id: 'space' as const },
    { id: 'time' as const },
    { id: 'synchronization' as const },
    { id: 'performance' as const },
    { id: 'security' as const },
  ],
  answerKey: ['space', 'synchronization'] as E2OptionId[],
}

export const STATION3 = {
  proposals: [
    {
      id: 'A' as const,
      code: [
        'while order.status != "out_for_delivery":',
        '    wait(5 seconds)',
        '    status = order.checkStatus()',
        'notifyCustomer("Your order is out for delivery!")',
      ].join('\n'),
    },
    {
      id: 'B' as const,
      code: [
        'order.subscribe(customerApp)',
        '',
        '# when the order status changes:',
        'order.setStatus("out_for_delivery")',
        '  → order.notify()  # calls subscriber.update(order)',
      ].join('\n'),
    },
  ],
  answerKey: 'B' as const,
}

export const ORDER = {
  limits: {
    scenario: 120,
    publisher: 60,
    event: 60,
    subscriber: 60,
    maxSubscribers: 3,
  },
}

export const REVEAL = {
  codeLines: [
    'supabase',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: literal snippet displayed in the reveal
    '  .channel(`room:${code}`)',
    "  .on('postgres_changes', { event: 'UPDATE', table: 'rooms' }, (p) => {",
    '    setRoom(p.new)  // update',
    '  })',
    '  .subscribe()',
  ],
}

export const BLOOM_LEVELS = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'] as const

export const REFERENCES = [
  'Refactoring.Guru — Observer. Available at: https://refactoring.guru/design-patterns/observer',
  'Gamma, E.; Helm, R.; Johnson, R.; Vlissides, J. (1994). Design Patterns: Elements of Reusable Object-Oriented Software. Addison-Wesley.',
  'Eugster, P. T.; Felber, P. A.; Guerraoui, R.; Kermarrec, A.-M. (2003). The Many Faces of Publish/Subscribe. ACM Computing Surveys, 35(2), 114–131. https://doi.org/10.1145/857076.857078',
  'Anderson, L. W.; Krathwohl, D. R. (Eds.) (2001). A Taxonomy for Learning, Teaching, and Assessing: A Revision of Bloom’s Taxonomy of Educational Objectives. Longman.',
]

export type CribBlock = {
  title: string
  note: string
  code?: string
}
