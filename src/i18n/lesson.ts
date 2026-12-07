import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import {
  type CribBlock,
  type E1Question,
  type E2OptionId,
  ORDER,
  REVEAL,
  ROUNDS,
  STATION1,
  STATION2,
  STATION3,
  VOTE,
} from '../lib/content'
import { translate } from './index'

import type { StoreProduct } from '../lib/game'

export type TFunc = (key: string, options?: Record<string, unknown>) => string

function tLesson(key: string, options?: Record<string, unknown>): string {
  return translate(`lesson:${key}`, options)
}

export function localizedProduct(product: StoreProduct, t: TFunc = translate): StoreProduct {
  return {
    ...product,
    name: t(`game:products.${product.id}.name`, { defaultValue: product.name }),
    detail: t(`game:products.${product.id}.detail`, { defaultValue: product.detail }),
  }
}

export function formatOrdinal(n: number, t: TFunc = translate): string {
  if (n % 100 >= 11 && n % 100 <= 13) return t('common:ordinal_other', { n })
  if (n % 10 === 1) return t('common:ordinal_1', { n })
  if (n % 10 === 2) return t('common:ordinal_2', { n })
  if (n % 10 === 3) return t('common:ordinal_3', { n })
  return t('common:ordinal_other', { n })
}

export function localizedRounds(t: TFunc = tLesson) {
  return ROUNDS.map((r) => ({
    ...r,
    name: t(`rounds.${r.id}_name`),
    instructions: t(`rounds.${r.id}_help`),
  }))
}

export function localizedVote(t: TFunc = tLesson) {
  return {
    question: t('vote.question'),
    justificationLabel: t('vote.justification'),
    options: VOTE.options.map((o) => ({
      ...o,
      name: t(`vote.o${o.id}_name`),
      feedback: t(`vote.o${o.id}_feedback`),
    })),
  }
}

export function localizedStation1(t: TFunc = tLesson) {
  const labelKey: Record<string, string> = {
    publisher: 'q_publisher',
    subscriber: 'q_subscriber',
    event: 'q_event',
    subscribe: 'q_subscribe',
  }
  const whyKey: Record<string, Record<string, string>> = {
    publisher: {
      subscribers: 'why_publisher_subscribers',
      video: 'why_publisher_video',
      button: 'why_publisher_button',
    },
    subscriber: {
      channel: 'why_subscriber_channel',
      video: 'why_subscriber_video',
      platform: 'why_subscriber_platform',
    },
    event: {
      subscribe_action: 'why_event_subscribe_action',
      watch: 'why_event_watch',
      create_channel: 'why_event_create_channel',
    },
    subscribe: {
      publish: 'why_subscribe_publish',
      notification: 'why_subscribe_notification',
      unsubscribe: 'why_subscribe_unsubscribe',
    },
  }
  const optKey: Record<string, string> = {
    channel: 'opt_channel',
    subscribers: 'opt_subscribers',
    video: 'opt_video',
    button: 'opt_button',
    platform: 'opt_platform',
    subscribe_action: 'opt_subscribe_action',
    video_published: 'opt_video_published',
    watch: 'opt_watch',
    create_channel: 'opt_create_channel',
    publish: 'opt_publish',
    notification: 'opt_notification',
    subscribe_button: 'opt_subscribe_button',
    unsubscribe: 'opt_unsubscribe',
  }

  const questions: E1Question[] = STATION1.questions.map((q) => ({
    ...q,
    label: t(`station1.${labelKey[q.id]}`),
    options: q.options.map((o) => {
      const why = whyKey[q.id]?.[o.id]
      return {
        ...o,
        text: t(`station1.${optKey[o.id]}`),
        ...(why ? { why: t(`station1.${why}`) } : {}),
      }
    }),
  }))

  return {
    title: t('station1.title'),
    prompt: t('station1.prompt'),
    explanation: t('station1.explain'),
    questions,
    resultHits: (hits: number, total: number) => t('station1.result_hits', { hits, total }),
    noSubmission: t('station1.no_submission'),
  }
}

export function localizedStation2(t: TFunc = tLesson) {
  const nameKey: Record<E2OptionId, string> = {
    space: 'opt_space',
    time: 'opt_time',
    synchronization: 'opt_synchronization',
    performance: 'opt_performance',
    security: 'opt_security',
  }
  return {
    title: t('station2.title'),
    prompt: t('station2.prompt'),
    hostHint: t('station2.host_hint'),
    question: t('station2.question'),
    explanation: t('station2.explain'),
    explanationNote: t('station2.note'),
    paper: {
      ...STATION2.paper,
      sourceLabel: t('station2.source_label'),
      citation: t('station2.citation'),
      pdfLabel: t('station2.pdf_label'),
    },
    excerpt: {
      local: t('station2.excerpt_local'),
      paragraphs: Array.from({ length: STATION2.excerpt.paragraphCount }, (_, i) => ({
        text: t(`station2.excerpt_p${i + 1}`),
        highlight: STATION2.excerpt.highlight.includes(i),
      })),
    },
    options: STATION2.options.map((o) => ({
      ...o,
      name: t(`station2.${nameKey[o.id]}`),
    })),
    explanationItems: [
      {
        guaranteed: true,
        name: t('station2.opt_space'),
        definition: t('station2.space_def'),
        round3: t('station2.space_r3'),
      },
      {
        guaranteed: true,
        name: t('station2.opt_synchronization'),
        definition: t('station2.sync_def'),
        round3: t('station2.sync_r3'),
      },
      {
        guaranteed: false,
        name: t('station2.opt_time'),
        definition: t('station2.time_def'),
        round3: t('station2.time_r3'),
      },
    ],
    answerKey: STATION2.answerKey,
  }
}

export function localizedStation3(t: TFunc = tLesson) {
  return {
    title: t('station3.title'),
    prompt: t('station3.prompt'),
    question: t('station3.question'),
    explanation: t('station3.explain'),
    answerKey: STATION3.answerKey,
    proposals: STATION3.proposals.map((o) => ({
      ...o,
      title: o.id === 'A' ? t('station3.proposal_a') : t('station3.proposal_b'),
    })),
  }
}

export function localizedOrder(t: TFunc = tLesson) {
  const L = ORDER.limits
  return {
    title: t('order.title'),
    prompt: t('order.prompt'),
    limits: L,
    labels: {
      scenario: t('order.label_scenario', { max: L.scenario }),
      publisher: t('order.label_publisher', { max: L.publisher }),
      event: t('order.label_event', { max: L.event }),
      subscriber: (n: number) => t('order.label_subscriber', { n, max: L.subscriber }),
    },
    placeholders: {
      scenario: t('order.ph_scenario'),
      publisher: t('order.ph_publisher'),
      event: t('order.ph_event'),
      subscribers: [t('order.ph_sub1'), t('order.ph_sub2'), t('order.ph_sub3')],
    },
  }
}

export function localizedOpening(t: TFunc = tLesson) {
  return {
    subject: t('meta.subject'),
    courseObjectives: [t('opening.obj1'), t('opening.obj2')],
    objectivesBloom: [
      { level: 'Remember' as const, text: t('opening.bloom_remember') },
      { level: 'Understand' as const, text: t('opening.bloom_understand') },
      { level: 'Apply' as const, text: t('opening.bloom_apply') },
      { level: 'Analyze' as const, text: t('opening.bloom_analyze') },
      { level: 'Evaluate' as const, text: t('opening.bloom_evaluate') },
      { level: 'Create' as const, text: t('opening.bloom_create') },
    ],
    topic: t('opening.topic'),
    story: t('opening.story'),
    call: t('opening.call'),
  }
}

export function localizedDiagnosis(t: TFunc = tLesson) {
  return {
    title: t('diagnosis.title'),
    purpose: t('diagnosis.purpose'),
    rounds: [
      { round: t('diagnosis.r1_round'), name: t('diagnosis.r1_name'), text: t('diagnosis.r1_text') },
      { round: t('diagnosis.r2_round'), name: t('diagnosis.r2_name'), text: t('diagnosis.r2_text') },
      { round: t('diagnosis.r3_round'), name: t('diagnosis.r3_name'), text: t('diagnosis.r3_text') },
    ],
    mechanism: [t('diagnosis.m1'), t('diagnosis.m2'), t('diagnosis.m3')],
    analogy: t('diagnosis.analogy'),
    extraSource: t('diagnosis.extra_source'),
  }
}

export function localizedReveal(t: TFunc = tLesson) {
  return {
    kicker: t('reveal.kicker'),
    title: t('reveal.title'),
    line: t('reveal.line'),
    code: [t('reveal.code_comment'), ...REVEAL.codeLines].join('\n'),
    roles: [
      { role: t('reveal.role_publisher'), value: t('reveal.val_publisher') },
      { role: t('reveal.role_subscribers'), value: t('reveal.val_subscribers') },
      { role: t('reveal.role_event'), value: t('reveal.val_event') },
    ],
  }
}

export function localizedReport(t: TFunc = tLesson) {
  return {
    title: t('report.title'),
    word: (text: string) => t('report.word', { text }),
    vote: (round: number) => {
      const feedback = t(`vote.o${round}_feedback`)
      if (round === 3) {
        return feedback ? t('report.vote_ok', { feedback }) : t('report.vote_ok_short')
      }
      return feedback ? t('report.vote_bad', { round, feedback }) : t('report.vote_bad_default', { round })
    },
    e1: (hits: number, total: number) =>
      hits === total ? t('report.e1_all', { total }) : t('report.e1_partial', { hits, total }),
    e2: (ok: boolean) => (ok ? t('report.e2_ok') : t('report.e2_bad')),
    e3: (choice: string, ok: boolean, justified: boolean) => {
      const base = ok ? t('report.e3_ok', { choice }) : t('report.e3_bad', { choice: choice || '—' })
      return `${base}${justified ? '' : t('report.e3_no_just')}`
    },
    order: (scenario: string, count: number) =>
      t('report.order', {
        scenario,
        count,
        subscriberWord: count === 1 ? t('report.subscriber_one') : t('report.subscriber_other'),
      }),
    missing: t('report.missing'),
    closing: t('report.closing'),
  }
}

export function orderValidationMessage(
  key:
    | 'err_scenario_empty'
    | 'err_scenario_len'
    | 'err_publisher_empty'
    | 'err_publisher_len'
    | 'err_event_empty'
    | 'err_event_len'
    | 'err_subscribers_count'
    | 'err_subscriber_len',
  max?: number,
): string {
  return tLesson(`order.${key}`, max !== undefined ? { max } : undefined)
}

function cribBlock(t: TFunc, titleKey: string, noteKey: string, code?: string): CribBlock {
  return {
    title: t(`crib.${titleKey}`),
    note: t(`crib.${noteKey}`),
    ...(code ? { code } : {}),
  }
}

/** Localized instructor crib (code samples stay English). */
export function localizedCrib(t: TFunc = tLesson): Partial<Record<string, CribBlock[]>> {
  const r1 = cribBlock(
    t,
    'r1_title',
    'r1_note',
    [
      'every 2 seconds:',
      '    status = order.checkStatus()',
      '    if status != lastStatus:',
      '        lastStatus = status',
      '        refresh screen',
    ].join('\n'),
  )
  const r2 = cribBlock(
    t,
    'r2_title',
    'r2_note',
    ['for each customer in allCustomers:', '    customer.notify("your order shipped")'].join('\n'),
  )
  const mech = cribBlock(
    t,
    'mech_title',
    'mech_note',
    [
      'subscribers = []',
      '',
      'subscribe(subscriber):',
      '    subscribers.add(subscriber)',
      '',
      'unsubscribe(subscriber):',
      '    subscribers.remove(subscriber)',
      '',
      'notify():',
      '    for each subscriber in subscribers:',
      '        subscriber.update(this)',
    ].join('\n'),
  )
  const r3 = cribBlock(
    t,
    'r3_title',
    'r3_note',
    [
      'order.subscribe(customerScreen)',
      'order.subscribe(emailService)',
      '',
      '# when the status changes:',
      'for each subscriber in order.subscribers:',
      '    subscriber.update(order)',
    ].join('\n'),
  )
  return {
    r1_result: [r1],
    r2_result: [r2],
    r3_result: [r3],
    diagnosis: [mech, r1, r2, r3],
    e1_result: [
      cribBlock(
        t,
        'e1_title',
        'e1_note',
        [
          'channel.subscribe(follower)',
          '',
          '# when a new video is uploaded:',
          'channel.notify()  # follower.update(video)',
        ].join('\n'),
      ),
    ],
    e2_result: [cribBlock(t, 'e2_title', 'e2_note')],
    e3: [cribBlock(t, 'e3_title', 'e3_note')],
    fair: [cribBlock(t, 'fair_title', 'fair_note')],
  }
}

export function localizedDocs(t: TFunc = tLesson) {
  return {
    frame1Kicker: t('docs.frame1_kicker'),
    frame2Kicker: t('docs.frame2_kicker'),
    nextFrame: t('docs.next_frame'),
    prevFrame: t('docs.prev_frame'),
    openingAria: t('docs.opening_aria'),
    storefrontTitle: t('docs.storefront_title'),
    nebulaTitle: t('docs.nebula_title'),
    nebulaName: t('docs.nebula_name'),
    comingSoonBadge: t('docs.coming_soon_badge'),
    storeSpeaker: t('docs.store_speaker'),
    storeLine: t('docs.store_line'),
    capR1: t('docs.cap_r1'),
    capR2: t('docs.cap_r2'),
    capAnalogy: t('docs.cap_analogy'),
    capMechanism: t('docs.cap_mechanism'),
    capNotify: t('docs.cap_notify'),
    capObserver: t('docs.cap_observer'),
    altR1: t('docs.alt_r1'),
    altR2: t('docs.alt_r2'),
    altAnalogy: t('docs.alt_analogy'),
    altMechanism: t('docs.alt_mechanism'),
    altNotify: t('docs.alt_notify'),
    altObserver: t('docs.alt_observer'),
    objectiveKicker: t('docs.objective_kicker'),
    courseObjectivesHeading: (subject: string) => t('docs.course_objectives_heading', { subject }),
    rgCreditPrefix: t('docs.rg_credit_prefix'),
    rgUrl: t('docs.rg_url'),
    rgLabel: t('docs.rg_label'),
    doiLabel: t('docs.doi_label'),
  }
}

function localizedUi(t: TFunc) {
  return {
    submit: t('common_ui.submit'),
    publish: t('common_ui.publish'),
    buy: t('common_ui.buy'),
    classKicker: t('common_ui.class_kicker'),
    liveKicker: t('common_ui.live_kicker'),
    wordCloud: t('common_ui.word_cloud'),
    classGuesses: t('common_ui.class_guesses'),
    yourResult: t('common_ui.your_result'),
    yourPerformance: t('common_ui.your_performance'),
    yourFinal: t('common_ui.your_final'),
    talkingPoints: t('common_ui.talking_points'),
    noSubmission: t('common_ui.no_submission'),
    courseObjectives: t('common_ui.course_objectives'),
    lessonLevels: t('common_ui.lesson_levels'),
    courseAndLessonGoals: t('common_ui.course_and_lesson_goals'),
    comingSoon: t('common_ui.coming_soon'),
    inStock: t('common_ui.in_stock'),
    soldOut: t('common_ui.sold_out'),
    classJustifications: t('common_ui.class_justifications'),
    customers: (n: number) => (n === 1 ? t('common_ui.customers_one') : t('common_ui.customers_other')),
    customersInStore: t('common_ui.customers_in_store'),
    openConsole: t('common_ui.open_console'),
    enterStore: t('common_ui.enter_store'),
    scanLink: t('common_ui.scan_link'),
    room: (code: string) => t('common_ui.room', { code }),
    subscribersLegend: t('common_ui.subscribers_legend'),
    subscriberN: (n: number) => t('common_ui.subscriber_n', { n }),
    roleN: (n: number) => t('common_ui.role_n', { n }),
    examplesTabs: t('common_ui.examples_tabs'),
    votedOf: (voted: number, total: number) => t('common_ui.voted_of', { voted, total }),
    classChoices: (total: number) =>
      t('common_ui.class_choices', {
        total,
        responseWord: total === 1 ? t('common_ui.response_one') : t('common_ui.response_other'),
      }),
    phaseKeys: t('common_ui.phase_keys'),
  }
}

/** React hook: rebuilds localized lesson copy when the locale changes. */
export function useLesson() {
  const { t, i18n: activeI18n } = useTranslation('lesson')
  return useMemo(() => {
    const tt = (key: string, options?: Record<string, unknown>) => (options ? t(key, options) : t(key))
    return {
      meta: {
        title: tt('meta.title'),
        fullTitle: tt('meta.fullTitle'),
        subject: tt('meta.subject'),
        course: tt('meta.course'),
      },
      opening: localizedOpening(tt),
      word: {
        title: tt('word.title'),
        help: tt('word.help'),
        feedback: tt('word.feedback'),
        singleWord: tt('word.single_word'),
      },
      guess: {
        title: tt('guess.title'),
        help: tt('guess.help'),
      },
      objective: {
        title: tt('objective.title'),
        lesson: tt('objective.lesson'),
      },
      rounds: localizedRounds(tt),
      vote: localizedVote(tt),
      diagnosis: localizedDiagnosis(tt),
      station1: localizedStation1(tt),
      station2: localizedStation2(tt),
      station3: localizedStation3(tt),
      order: localizedOrder(tt),
      reveal: localizedReveal(tt),
      report: localizedReport(tt),
      crib: localizedCrib(tt),
      docs: localizedDocs(tt),
      ui: localizedUi(tt),
    }
  }, [t, activeI18n.language])
}
