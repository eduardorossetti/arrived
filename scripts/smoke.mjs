// Smoke + security test against a local Supabase instance (http://127.0.0.1:55421 by default):
// host + 3 students in room A, a second room B (isolation), phase validation, and server-side delay_ms.
// Usage: node scripts/smoke.mjs   (reads VITE_SUPABASE_URL/ANON_KEY from .env.local)
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => l.split(/=(.*)/s).slice(0, 2)),
)
const mk = () => createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const waitFor = async (cond, timeoutMs = 4000) => {
  const deadline = Date.now() + timeoutMs
  while (!cond() && Date.now() < deadline) await sleep(100)
  return cond()
}
const randCode = (prefix) =>
  prefix +
  Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, 'X')

let failures = 0
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) failures++
}

const subscribe = (client, name, filter, onEvent) =>
  new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Realtime ${name} failed to connect within 10 s`)), 10000)
    const ch = client
      .channel(name)
      .on('postgres_changes', filter, onEvent)
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          clearTimeout(timeout)
          resolve(ch)
        }
      })
  })

const host = mk()
const { error: authError } = await host.auth.signInAnonymously()
if (authError) throw authError
const code = randCode('T')
check(!(await host.from('rooms').insert({ code })).error, `host creates room ${code}`)

// Create room B and wait for the Realtime WAL listener to be ready (useful right after `supabase db reset`).
const hostB = mk()
await hostB.auth.signInAnonymously()
const codeB = randCode('B')
check(!(await hostB.from('rooms').insert({ code: codeB })).error, `host B creates room ${codeB}`)

let realtimeReady = false
await subscribe(
  hostB,
  `ready:${codeB}`,
  { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${codeB}` },
  () => {
    realtimeReady = true
  },
)
for (let i = 0; i < 20 && !realtimeReady; i++) {
  await hostB
    .from('rooms')
    .update({ data: { ping: i } })
    .eq('code', codeB)
  await waitFor(() => realtimeReady, 400)
}
await hostB.removeAllChannels()

// Realtime on host for players and submissions under room-scoped RLS
const hostSeenPlayers = []
const hostSeenSubs = []
await subscribe(
  host,
  `host:players:${code}`,
  { event: '*', schema: 'public', table: 'players', filter: `room_code=eq.${code}` },
  (p) => hostSeenPlayers.push(p.new.name),
)
await subscribe(
  host,
  `host:subs:${code}`,
  { event: '*', schema: 'public', table: 'submissions', filter: `room_code=eq.${code}` },
  (p) => hostSeenSubs.push(`${p.new.step}:${p.new.user_id}`),
)

// Outsider in another room listens to Realtime of room A's players/submissions (must receive nothing)
const outsider = mk()
await outsider.auth.signInAnonymously()
check(
  !(await outsider.from('players').insert({ room_code: codeB, name: 'Outsider' })).error,
  'outsider student joins room B',
)
const outsiderRealtimeEvents = []
await subscribe(
  outsider,
  `outsider:players:${code}`,
  { event: '*', schema: 'public', table: 'players', filter: `room_code=eq.${code}` },
  (p) => outsiderRealtimeEvents.push(p),
)
await subscribe(
  outsider,
  `outsider:subs:${code}`,
  { event: '*', schema: 'public', table: 'submissions', filter: `room_code=eq.${code}` },
  (p) => outsiderRealtimeEvents.push(p),
)

const students = []
for (const name of ['Ana', 'Bia', 'Caio']) {
  const c = mk()
  const { data, error } = await c.auth.signInAnonymously()
  if (error || !data.user) throw error ?? new Error('Anonymous login returned no user')
  check(!(await c.from('players').upsert({ room_code: code, name })).error, `${name} joins`)
  const seen = []
  await subscribe(
    c,
    `room:${code}:${name}`,
    { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
    (p) => seen.push(p.new.phase),
  )
  students.push({ c, uid: data.user.id, name, seen })
}

check(
  await waitFor(() => ['Ana', 'Bia', 'Caio'].every((n) => hostSeenPlayers.includes(n))),
  'host receives all 3 student joins via Realtime (with RLS)',
)

// (b) Submitting out of phase (still in opening) must be rejected
const earlySend = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visits: 1, delay_ms: null } },
    { onConflict: 'room_code,user_id,step' },
  )
check(
  Boolean(earlySend.error) && earlySend.error.message.includes('not allowed in the current phase'),
  '(b) rejects r1 submission during opening with a clear message',
)

// Host enters r1 waiting for Start (timer_paused_at == timer_started_at)
const waitingIso = new Date().toISOString()
check(
  !(
    await host
      .from('rooms')
      .update({
        phase: 'r1',
        timer_seconds: 60,
        timer_started_at: waitingIso,
        timer_paused_at: waitingIso,
        data: { seed: waitingIso, arrivalTargetMs: { r1: 500 }, soldOutTargetMs: { r1: 15000 } },
      })
      .eq('code', code)
  ).error,
  'host enters r1 waiting for Start with arrivalTargetMs and soldOutTargetMs',
)
await waitFor(() => students.every((s) => s.seen.includes('r1')))
for (const s of students) check(s.seen.includes('r1'), `${s.name} received r1 phase in realtime`)

// Purchase attempt before Start is neutralized (delay_ms := null)
const beforeStart = await students[2].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visits: 0, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !beforeStart.error && beforeStart.data.payload.delay_ms === null,
  'purchase submitted before Start has delay_ms neutralized to null',
)

// Host starts the timer (resumes from initial wait)
const t0 = Date.now()
check(!(await host.from('rooms').update({ timer_paused_at: null }).eq('code', code)).error, 'host starts r1 timer')
const { data: room } = await host.from('rooms').select('*').eq('code', code).single()
check(
  room.timer_seconds === 60 && Math.abs(new Date(room.timer_started_at).getTime() - t0) < 5000,
  'timer stamped by server',
)

// Pause and resume
const remainingSec = (r) =>
  r.timer_seconds -
  ((r.timer_paused_at ? Date.parse(r.timer_paused_at) : Date.now()) - Date.parse(r.timer_started_at)) / 1000
await host.from('rooms').update({ timer_paused_at: new Date().toISOString() }).eq('code', code)
const { data: p1 } = await host.from('rooms').select('*').eq('code', code).single()
await sleep(1500)
const { data: p2 } = await host.from('rooms').select('*').eq('code', code).single()
check(
  Boolean(p1.timer_paused_at) && Math.abs(remainingSec(p1) - remainingSec(p2)) < 0.01,
  'paused timer freezes remaining time',
)
await students[0].c.from('rooms').update({ timer_paused_at: null }).eq('code', code)
const { data: p3 } = await host.from('rooms').select('timer_paused_at').eq('code', code).single()
check(Boolean(p3.timer_paused_at), 'student CANNOT resume timer (RLS)')
await host.from('rooms').update({ timer_paused_at: null }).eq('code', code)
const { data: p4 } = await host.from('rooms').select('*').eq('code', code).single()
check(
  !p4.timer_paused_at && Math.abs(remainingSec(p4) - remainingSec(p1)) < 1,
  'resumed timer continues from where it paused',
)

// Phase change RLS
const intruder = students[0].c
await intruder.from('rooms').update({ phase: 'report' }).eq('code', code)
const { data: after } = await host.from('rooms').select('phase').eq('code', code).single()
check(after.phase === 'r1', 'student CANNOT change phase (RLS)')

// Wait past arrivalTargetMs.r1 (500 ms) to test (c) server-computed delay_ms
await sleep(1800)

// (c) Ana sends delay_ms: 0 trying to spoof -> server overwrites with real delay (> 0)
const anaR1 = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visits: 4, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !anaR1.error &&
    typeof anaR1.data.payload.delay_ms === 'number' &&
    anaR1.data.payload.delay_ms >= 500 &&
    anaR1.data.payload.delay_ms <= 10000,
  `(c) student-sent delay_ms: 0 is overwritten by server (${anaR1.data?.payload?.delay_ms} ms)`,
)

// Resubmission (UPDATE) preserves the previously stamped delay_ms
const firstStamped = anaR1.data.payload.delay_ms
await sleep(600)
const anaR1Again = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visits: 5, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !anaR1Again.error && anaR1Again.data.payload.delay_ms === firstStamped && anaR1Again.data.payload.visits === 5,
  'resubmission (upsert) preserves previously stamped delay_ms',
)

// Bia and Caio also submit r1 (Caio had delay_ms: null before Start, now buys for real)
for (const [i, s] of students.slice(1).entries()) {
  const r = await s.c
    .from('submissions')
    .upsert(
      { room_code: code, step: 'r1', payload: { visits: 5 + i, delay_ms: 0 } },
      { onConflict: 'room_code,user_id,step' },
    )
    .select()
    .single()
  check(
    !r.error && typeof r.data.payload.delay_ms === 'number' && r.data.payload.delay_ms > 0,
    `${s.name} submits r1 (server-stamped delay)`,
  )
}

const forged = await students[1].c
  .from('submissions')
  .insert({ room_code: code, step: 'r1', user_id: students[2].uid, payload: { visits: 0, delay_ms: null } })
check(Boolean(forged.error), 'student CANNOT submit on behalf of another student (RLS)')

check(
  await waitFor(() => students.every((s) => hostSeenSubs.includes(`r1:${s.uid}`))),
  'host receives submissions via Realtime (with RLS)',
)

// (a) Cross-room isolation: student in another room (and unjoined user) CANNOT read players or submissions from room A
const anonMember = mk()
await anonMember.auth.signInAnonymously()

const leakPlayersB = await outsider.from('players').select('*').eq('room_code', code)
const leakSubsB = await outsider.from('submissions').select('*').eq('room_code', code)
const leakSubByIdB = await outsider.from('submissions').select('*').eq('id', anaR1.data.id)
const leakPlayersHostB = await hostB.from('players').select('*').eq('room_code', code)
const leakSubsHostB = await hostB.from('submissions').select('*').eq('room_code', code)
const leakPlayersNone = await anonMember.from('players').select('*').eq('room_code', code)
const leakSubsNone = await anonMember.from('submissions').select('*').eq('room_code', code)
const roomLookupNone = await anonMember.from('rooms').select('code, phase').eq('code', code).maybeSingle()

check(!leakPlayersB.error && leakPlayersB.data.length === 0, '(a) room B student CANNOT read room A players')
check(!leakSubsB.error && leakSubsB.data.length === 0, '(a) room B student CANNOT read room A submissions')
check(!leakSubByIdB.error && leakSubByIdB.data.length === 0, '(a) room B student CANNOT read room A submission by id')
check(
  outsiderRealtimeEvents.length === 0,
  '(a) room B student receives NO Realtime events for room A players/submissions',
)
check(!leakPlayersHostB.error && leakPlayersHostB.data.length === 0, '(a) room B host CANNOT read room A players')
check(!leakSubsHostB.error && leakSubsHostB.data.length === 0, '(a) room B host CANNOT read room A submissions')
check(
  !leakPlayersNone.error && leakPlayersNone.data.length === 0,
  '(a) authenticated user without a room CANNOT read room A players',
)
check(
  !leakSubsNone.error && leakSubsNone.data.length === 0,
  '(a) authenticated user without a room CANNOT read room A submissions',
)
check(
  !roomLookupNone.error && roomLookupNone.data?.code === code,
  'authenticated user can still look up rooms by code to join',
)

// Room A student can still read room A players and submissions (leaderboard + gallery)
const sameRoomPlayers = await students[0].c.from('players').select('*').eq('room_code', code)
const sameRoomSubs = await students[0].c.from('submissions').select('*').eq('room_code', code)
check(sameRoomPlayers.data?.length === 3, 'room A student reads all 3 players in their room')
check(sameRoomSubs.data?.length === 3, 'room A student reads submissions in their room')

// In r1: purchases before arrival and after sold-out are neutralized by the server
const hostWin = mk()
await hostWin.auth.signInAnonymously()
const winCode = randCode('W')
await hostWin.from('rooms').insert({ code: winCode })
const earlyClient = mk()
await earlyClient.auth.signInAnonymously()
const lateClient = mk()
await lateClient.auth.signInAnonymously()
const earlyFlagClient = mk()
await earlyFlagClient.auth.signInAnonymously()
await earlyClient.from('players').insert({ room_code: winCode, name: 'Early' })
await lateClient.from('players').insert({ room_code: winCode, name: 'Late' })
await earlyFlagClient.from('players').insert({ room_code: winCode, name: 'SpoofSoldOut' })

const r1StartIso = new Date().toISOString()
await hostWin
  .from('rooms')
  .update({
    phase: 'r1',
    timer_seconds: 60,
    timer_started_at: r1StartIso,
    timer_paused_at: null,
    data: { seed: r1StartIso, arrivalTargetMs: { r1: 20000 }, soldOutTargetMs: { r1: 30000 } },
  })
  .eq('code', winCode)
const earlyR1 = await earlyClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visits: 0, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !earlyR1.error && earlyR1.data.payload.delay_ms === null,
  'r1 purchase before arrivalTargetMs is neutralized (delay_ms null)',
)
const spoofSoldOutR1 = await earlyFlagClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visits: 1, delay_ms: null, sold_out: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !spoofSoldOutR1.error && spoofSoldOutR1.data.payload.sold_out === false,
  'sold_out: true sent before soldOutTargetMs is neutralized to false',
)

const r1SoldIso = new Date().toISOString()
await hostWin
  .from('rooms')
  .update({
    phase: 'r1',
    timer_seconds: 60,
    timer_started_at: r1SoldIso,
    timer_paused_at: null,
    data: { seed: r1SoldIso, arrivalTargetMs: { r1: 100 }, soldOutTargetMs: { r1: 300 } },
  })
  .eq('code', winCode)
await sleep(950)
const lateSoldOutR1 = await lateClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visits: 2, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !lateSoldOutR1.error && lateSoldOutR1.data.payload.delay_ms === null && lateSoldOutR1.data.payload.sold_out === true,
  'r1 purchase after soldOutTargetMs + 500 ms is neutralized (delay_ms null, sold_out true)',
)
const legitSoldOutR1 = await earlyClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visits: 1, delay_ms: null, sold_out: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !legitSoldOutR1.error &&
    legitSoldOutR1.data.payload.delay_ms === null &&
    legitSoldOutR1.data.payload.sold_out === true,
  'legitimate submission with sold_out: true after soldOutTargetMs is preserved',
)

// Purchase before arrival (arrivalTargetMs in the future) is rejected (delay_ms := null)
const nowFuture = new Date().toISOString()
await host
  .from('rooms')
  .update({
    phase: 'r2',
    timer_seconds: 40,
    timer_started_at: nowFuture,
    timer_paused_at: null,
    data: { seed: nowFuture, arrivalTargetMs: { r2: 20000 } },
  })
  .eq('code', code)
const earlyR2 = await students[1].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r2', payload: { wasted: 0, delay_ms: 0, correct: true, bought: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !earlyR2.error && earlyR2.data.payload.delay_ms === null && earlyR2.data.payload.correct === false,
  'r2 purchase before arrivalTargetMs is rejected (delay_ms null and correct false)',
)

// (b) In phase r2, trying to resubmit r1 (already closed phase) is rejected
const lateR1 = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visits: 1, delay_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
check(
  Boolean(lateR1.error) && lateR1.error.message.includes('not allowed in the current phase'),
  '(b) submitting r1 during r2 (already closed phase) is rejected',
)

// All valid lesson steps in their matching phase + auto-submit after timer expires
const upsert = (step, payload, student = students[0]) =>
  student.c
    .from('submissions')
    .upsert({ room_code: code, step, payload }, { onConflict: 'room_code,user_id,step' })
    .select()
    .single()

const enterPhase = async (phase, extra = {}) => {
  const res = await host
    .from('rooms')
    .update({ phase, ...extra })
    .eq('code', code)
  if (res.error) throw res.error
}

const stepToPhase = {
  word: 'word',
  r1: 'r1',
  r2: 'r2',
  r3: 'r3',
  vote: 'r3_result',
  guess: 'guess',
  e1: 'e1',
  e2: 'e2',
  e3: 'e3',
  order: 'order',
}

const valid = {
  word: { text: 'notification' },
  r1: { visits: 7, delay_ms: null },
  r2: { wasted: 6, delay_ms: 0, correct: true, bought: true },
  r3: { subscribed: 'nebula', delay_ms: 0 },
  vote: { round: 3, justification: 'Avoids wasted trips and spam.' },
  guess: { text: 'Learn the Observer pattern.' },
  e1: { publisher: 'channel', subscriber: 'subscribers', event: 'video_published', subscribe: 'subscribe_button' },
  e2: {
    dimensions: [],
    round3: ['space', 'synchronization'],
    justification: 'No time decoupling because anyone offline missed it.',
  },
  e3: { choice: 'B', justification: 'Eliminates polling and decouples subscribers.' },
  order: {
    scenario: 'Bookstore discount alert',
    publisher: 'Bookstore',
    event: 'price_dropped',
    subscribers: ['ReaderApp', 'ReaderEmail'],
  },
}

for (const [step, payload] of Object.entries(valid)) {
  const targetPhase = stepToPhase[step]
  if (step === 'r1' || step === 'r2' || step === 'r3') {
    const startIso = new Date().toISOString()
    await enterPhase(targetPhase, {
      timer_seconds: step === 'r1' ? 60 : 40,
      timer_started_at: startIso,
      timer_paused_at: null,
      data: {
        seed: startIso,
        arrivalTargetMs: { [step]: 200 },
        ...(step === 'r1' ? { soldOutTargetMs: { r1: 15000 } } : {}),
      },
    })
    await sleep(700)
  } else {
    await enterPhase(targetPhase, { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
  }
  const res = await upsert(step, payload)
  check(!res.error, `accepts ${step} in phase ${targetPhase}`)
  if (step === 'r2' || step === 'r3') {
    check(
      !res.error && typeof res.data.payload.delay_ms === 'number' && res.data.payload.delay_ms >= 200,
      `(c) ${step} with delay_ms: 0 is also overwritten by server (${res.data?.payload?.delay_ms} ms)`,
    )
  }
}

// Room without stored arrivalTargetMs rejects purchase (delay_ms := null)
await enterPhase('r3', {
  timer_seconds: 40,
  timer_started_at: new Date().toISOString(),
  timer_paused_at: null,
  data: {},
})
await sleep(400)
const noArrivalR3 = await upsert('r3', { subscribed: 'nebula', delay_ms: 0 }, students[1])
check(
  !noArrivalR3.error && noArrivalR3.data.payload.delay_ms === null,
  'without arrivalTargetMs on room, r3 purchase is rejected (delay_ms null)',
)

// (b) Vote is only accepted in r3_result (rejected in r3)
const wrongVote = await upsert('vote', valid.vote)
check(Boolean(wrongVote.error), '(b) vote is rejected during r3')

// Valid partial auto-submissions even after timer expires (timer_seconds = 0)
await enterPhase('e1', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e1', { publisher: 'channel', subscriber: '', event: '', subscribe: '' })).error,
  'accepts partial e1 on auto-submit after timer expires',
)
await enterPhase('e2', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e2', { dimensions: [], round3: ['space'], justification: '' })).error,
  'accepts e2 with empty dimensions, selected round3, and empty justification (single question)',
)
check(
  !(await upsert('e2', { dimensions: ['space'], round3: [], justification: '' }, students[1])).error,
  'accepts partial e2 without text on auto-submit after timer expires',
)
await enterPhase('e3', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e3', { choice: 'B', justification: '' })).error,
  'accepts e3 without text on auto-submit after timer expires',
)

// Invalid payloads and steps rejected by DB constraints (tested in matching phase)
const invalid = [
  ['invalid_step', { round: 3, justification: 'test' }],
  ['hack', {}],
  ['word', { text: 'two words' }],
  ['word', { text: 'x'.repeat(31) }],
  ['r1', { visits: -1, delay_ms: 100 }],
  ['r1', { visits: 2, delay_ms: 1.5 }],
  ['r1', { visits: 2 }],
  ['r2', { wasted: 101, delay_ms: 100, correct: true }],
  ['r2', { wasted: 3, delay_ms: 100, correct: 'yes' }],
  ['r3', { subscribed: 123, delay_ms: 100 }],
  ['vote', { round: 4, justification: 'ok' }],
  ['vote', { round: 3, justification: '   ' }],
  ['e1', { publisher: '', subscriber: '', event: '', subscribe: '' }],
  ['e1', { publisher: 'invalid', subscriber: 'subscribers', event: 'video_published', subscribe: 'subscribe_button' }],
  ['e2', { dimensions: [], round3: [], justification: 'empty' }],
  ['e2', { dimensions: ['unknown'], round3: ['space'], justification: '' }],
  ['e3', { choice: 'C', justification: '' }],
  ['order', { scenario: ' ', publisher: 'Store', event: 'arrived', subscribers: ['App'] }],
  ['order', { scenario: 'Ok', publisher: 'Store', event: 'arrived', subscribers: [] }],
  ['order', { scenario: 'Ok', publisher: 'Store', event: 'arrived', subscribers: ['A', 'B', 'C', 'D'] }],
  ['guess', { text: 'x', extra: 'y'.repeat(20000) }],
  ['e3', null],
  ['e2', []],
]
let currentPhase = 'e3'
for (const [i, [step, payload]] of invalid.entries()) {
  const needed = stepToPhase[step]
  if (needed && needed !== currentPhase) {
    await enterPhase(needed)
    currentPhase = needed
  }
  const result = await upsert(step, payload)
  check(['23514', '23502'].includes(result.error?.code), `database rejects invalid payload/step ${i + 1} (${step})`)
}

// ---------- Observer Fair (fair phase) ----------
const orderBia = {
  scenario: 'Campus rain alert',
  publisher: 'WeatherStation',
  event: 'rain_started',
  subscribers: ['StudentApp', 'Dashboard'],
}
const orderCaio = {
  scenario: 'Cafeteria queue',
  publisher: 'QueueSensor',
  event: 'line_shortened',
  subscribers: ['StudentApp'],
}
await enterPhase('order', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
check(!(await upsert('order', orderBia, students[1])).error, 'Bia publishes Observer model for Fair')
check(!(await upsert('order', orderCaio, students[2])).error, 'Caio publishes Observer model for Fair')

await enterPhase('fair', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })

const anaEventsSeen = []
const biaEventsSeen = []
await subscribe(
  students[0].c,
  `fair:ana:${code}`,
  { event: 'INSERT', schema: 'public', table: 'feira_events', filter: `room_code=eq.${code}` },
  (p) => anaEventsSeen.push(p.new),
)
await subscribe(
  students[1].c,
  `fair:bia:${code}`,
  { event: 'INSERT', schema: 'public', table: 'feira_events', filter: `room_code=eq.${code}` },
  (p) => biaEventsSeen.push(p.new),
)

check(
  !(await students[0].c.from('feira_subscriptions').insert({ room_code: code, publisher_id: students[1].uid })).error,
  'Ana subscribes to Bia’s Observer',
)
check(
  !(await students[1].c.from('feira_subscriptions').insert({ room_code: code, publisher_id: students[0].uid })).error,
  'Bia subscribes to Ana’s Observer',
)

const forgeSub = await students[0].c.from('feira_subscriptions').insert({
  room_code: code,
  subscriber_id: students[1].uid,
  publisher_id: students[2].uid,
})
check(Boolean(forgeSub.error), 'student cannot create a subscription on behalf of another student')

const fire1 = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, event: valid.order.event })
  .select()
  .single()
check(!fire1.error, 'Ana triggers her own event in the Fair')
check(
  await waitFor(() => biaEventsSeen.some((e) => e.id === fire1.data?.id)),
  'Bia receives Ana’s trigger via Realtime',
)

const { data: subsAna } = await students[1].c
  .from('feira_subscriptions')
  .select('*')
  .eq('room_code', code)
  .eq('subscriber_id', students[1].uid)
  .eq('publisher_id', students[0].uid)
check((subsAna?.length ?? 0) === 1, 'Bia->Ana subscription exists at trigger time')

check(
  !(
    await students[1].c
      .from('feira_subscriptions')
      .delete()
      .eq('room_code', code)
      .eq('subscriber_id', students[1].uid)
      .eq('publisher_id', students[0].uid)
  ).error,
  'Bia unsubscribes from Ana',
)

await sleep(3100)
const fire2 = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, event: valid.order.event })
  .select()
  .single()
check(!fire2.error, 'Ana triggers again after the 3 s cooldown')

const { data: subsAfterCancel } = await students[1].c
  .from('feira_subscriptions')
  .select('*')
  .eq('room_code', code)
  .eq('subscriber_id', students[1].uid)
  .eq('publisher_id', students[0].uid)
check((subsAfterCancel?.length ?? 0) === 0, 'unsubscribed student is no longer listed (will not receive in UI)')

const wrongEvent = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, event: 'invented_event' })
  .select()
  .single()
check(Boolean(wrongEvent.error), 'trigger with mismatched event name is rejected')

const tooFast = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, event: valid.order.event })
  .select()
  .single()
check(Boolean(tooFast.error), 'consecutive trigger under 3 s is rejected')

await enterPhase('podium', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
const outsideMural = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, event: valid.order.event })
  .select()
  .single()
check(Boolean(outsideMural.error), 'trigger outside fair phase is rejected')

const outsideSub = await students[0].c
  .from('feira_subscriptions')
  .insert({ room_code: code, publisher_id: students[2].uid })
check(Boolean(outsideSub.error), 'subscription outside fair phase is rejected')

await enterPhase('fair', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })

// Valid phases (all 21 phases) and invalid phase
const invalidPhase = await host.from('rooms').update({ phase: 'invalid_phase' }).eq('code', code)
check(invalidPhase.error?.code === '23514', 'database rejects invalid phase')
const allPhases = [
  'opening',
  'word',
  'r1',
  'r1_result',
  'r2',
  'r2_result',
  'r3',
  'r3_result',
  'diagnosis',
  'guess',
  'objective',
  'e1',
  'e1_result',
  'e2',
  'e2_result',
  'e3',
  'e3_result',
  'order',
  'fair',
  'podium',
  'report',
]
check(allPhases.length === 21, 'smoke phase list has 21 phases')
for (const phase of allPhases) {
  check(!(await host.from('rooms').update({ phase }).eq('code', code)).error, `accepts phase ${phase}`)
  if (phase === 'podium') {
    const lateInPodio = await upsert('order', valid.order)
    check(Boolean(lateInPodio.error), '(b) submitting order during podium is rejected')
  }
}

// (b) In report phase, no submission is accepted
const lateEncomenda = await upsert('order', valid.order)
check(Boolean(lateEncomenda.error), '(b) submitting order during report is rejected')

// (d) Host can still read everything in their room (players and all submissions)
const { data: hostPlayers } = await host.from('players').select('*').eq('room_code', code)
const { data: subsR1 } = await host.from('submissions').select('*').eq('room_code', code).eq('step', 'r1')
const { data: allSubs } = await host.from('submissions').select('*').eq('room_code', code)
check(hostPlayers?.length === 3, '(d) host reads all 3 students in their room')
check(subsR1?.length === 3 && subsR1.some((s) => s.payload.visits === 7), '(d) host reads all 3 r1 submissions')
check((allSubs?.length ?? 0) >= 12, `(d) host reads all submissions in their room (${allSubs?.length})`)

const { data: now } = await host.rpc('server_now')
check(Boolean(now), 'RPC server_now responds')

await host.removeAllChannels()
await outsider.removeAllChannels()
for (const s of students) await s.c.removeAllChannels()
console.log(failures ? `\n${failures} failure(s)` : '\nAll checks passed.')
process.exit(failures ? 1 : 0)
