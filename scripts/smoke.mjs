// Teste de fumaça + segurança contra um Supabase local (http://127.0.0.1:55421 por padrão):
// professor + 3 alunos na sala A, outra sala B (isolamento), validação de fase e atraso_ms no servidor.
// Uso: node scripts/smoke.mjs   (lê VITE_SUPABASE_URL/ANON_KEY de .env.local)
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
    const timeout = setTimeout(() => reject(new Error(`Realtime ${name} não conectou em 10 s`)), 10000)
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
check(!(await host.from('rooms').insert({ code })).error, `professor cria sala ${code}`)

// Cria sala B e aguarda o leitor de WAL do Realtime estar pronto (útil logo após `supabase db reset`).
const hostB = mk()
await hostB.auth.signInAnonymously()
const codeB = randCode('B')
check(!(await hostB.from('rooms').insert({ code: codeB })).error, `professor B cria sala ${codeB}`)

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

// Realtime no host para players e submissions sob RLS restrita à sala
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

// Intruso em outra sala escuta Realtime de players/submissions da sala A (não deve receber nada)
const outsider = mk()
await outsider.auth.signInAnonymously()
check(
  !(await outsider.from('players').insert({ room_code: codeB, name: 'Intruso' })).error,
  'aluno Intruso entra na sala B',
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
  if (error || !data.user) throw error ?? new Error('Login sem usuário')
  check(!(await c.from('players').upsert({ room_code: code, name })).error, `${name} entra`)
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
  'professor recebe entrada dos 3 alunos via Realtime (com RLS)',
)

// (b) Envio fora da fase (ainda em abertura) deve ser rejeitado
const earlySend = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 1, atraso_ms: null } },
    { onConflict: 'room_code,user_id,step' },
  )
check(
  Boolean(earlySend.error) && earlySend.error.message.includes('não é permitido na fase'),
  '(b) recusa envio de r1 durante abertura com mensagem clara',
)

// Professor entra em r1 no estado aguardando ▶ Iniciar (timer_paused_at == timer_started_at)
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
        data: { seed: waitingIso, chegadaAlvoMs: { r1: 500 }, esgotaAlvoMs: { r1: 15000 } },
      })
      .eq('code', code)
  ).error,
  'professor entra em r1 aguardando ▶ Iniciar com chegadaAlvoMs e esgotaAlvoMs',
)
await waitFor(() => students.every((s) => s.seen.includes('r1')))
for (const s of students) check(s.seen.includes('r1'), `${s.name} recebeu a fase r1 em tempo real`)

// Tentativa de compra antes de ▶ Iniciar tem compra rejeitada (atraso_ms := null)
const beforeStart = await students[2].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 0, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !beforeStart.error && beforeStart.data.payload.atraso_ms === null,
  'compra enviada antes de ▶ Iniciar tem atraso_ms zerado para null',
)

// Professor inicia o timer (retoma da espera inicial)
const t0 = Date.now()
check(
  !(await host.from('rooms').update({ timer_paused_at: null }).eq('code', code)).error,
  'professor inicia timer de r1',
)
const { data: room } = await host.from('rooms').select('*').eq('code', code).single()
check(
  room.timer_seconds === 60 && Math.abs(new Date(room.timer_started_at).getTime() - t0) < 5000,
  'timer carimbado pelo servidor',
)

// Pausa e retomada
const restante = (r) =>
  r.timer_seconds -
  ((r.timer_paused_at ? Date.parse(r.timer_paused_at) : Date.now()) - Date.parse(r.timer_started_at)) / 1000
await host.from('rooms').update({ timer_paused_at: new Date().toISOString() }).eq('code', code)
const { data: p1 } = await host.from('rooms').select('*').eq('code', code).single()
await sleep(1500)
const { data: p2 } = await host.from('rooms').select('*').eq('code', code).single()
check(Boolean(p1.timer_paused_at) && Math.abs(restante(p1) - restante(p2)) < 0.01, 'timer pausado congela o restante')
await students[0].c.from('rooms').update({ timer_paused_at: null }).eq('code', code)
const { data: p3 } = await host.from('rooms').select('timer_paused_at').eq('code', code).single()
check(Boolean(p3.timer_paused_at), 'aluno NÃO consegue retomar o timer (RLS)')
await host.from('rooms').update({ timer_paused_at: null }).eq('code', code)
const { data: p4 } = await host.from('rooms').select('*').eq('code', code).single()
check(!p4.timer_paused_at && Math.abs(restante(p4) - restante(p1)) < 1, 'timer retomado continua de onde parou')

// RLS de troca de fase
const intruder = students[0].c
await intruder.from('rooms').update({ phase: 'relatorio' }).eq('code', code)
const { data: after } = await host.from('rooms').select('phase').eq('code', code).single()
check(after.phase === 'r1', 'aluno NÃO consegue mudar a fase (RLS)')

// Aguarda passar de chegadaAlvoMs.r1 (500 ms) para testar (c) atraso_ms calculado no servidor
await sleep(1800)

// (c) Ana envia atraso_ms: 0 tentando burlar -> servidor sobrescreve com atraso real (> 0)
const anaR1 = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 4, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !anaR1.error &&
    typeof anaR1.data.payload.atraso_ms === 'number' &&
    anaR1.data.payload.atraso_ms >= 500 &&
    anaR1.data.payload.atraso_ms <= 10000,
  `(c) atraso_ms: 0 enviado pelo aluno é sobrescrito pelo servidor (${anaR1.data?.payload?.atraso_ms} ms)`,
)

// Reenvio (UPDATE) mantém o atraso_ms já carimbado na compra anterior
const firstStamped = anaR1.data.payload.atraso_ms
await sleep(600)
const anaR1Again = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 5, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !anaR1Again.error && anaR1Again.data.payload.atraso_ms === firstStamped && anaR1Again.data.payload.visitas === 5,
  'reenvio (upsert) mantém atraso_ms já carimbado da compra anterior',
)

// Bia e Caio enviam r1 também (Caio tinha atraso_ms: null antes de iniciar, agora compra de verdade)
for (const [i, s] of students.slice(1).entries()) {
  const r = await s.c
    .from('submissions')
    .upsert(
      { room_code: code, step: 'r1', payload: { visitas: 5 + i, atraso_ms: 0 } },
      { onConflict: 'room_code,user_id,step' },
    )
    .select()
    .single()
  check(
    !r.error && typeof r.data.payload.atraso_ms === 'number' && r.data.payload.atraso_ms > 0,
    `${s.name} envia r1 (atraso carimbado)`,
  )
}

const forged = await students[1].c
  .from('submissions')
  .insert({ room_code: code, step: 'r1', user_id: students[2].uid, payload: { visitas: 0, atraso_ms: null } })
check(Boolean(forged.error), 'aluno NÃO consegue enviar em nome de outro (RLS)')

check(
  await waitFor(() => students.every((s) => hostSeenSubs.includes(`r1:${s.uid}`))),
  'professor recebe envios via Realtime (com RLS)',
)

// (a) Isolamento entre salas: aluno de outra sala (e usuário sem sala) NÃO leem players nem submissions da sala A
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

check(!leakPlayersB.error && leakPlayersB.data.length === 0, '(a) aluno da sala B NÃO lê players da sala A')
check(!leakSubsB.error && leakSubsB.data.length === 0, '(a) aluno da sala B NÃO lê submissions da sala A')
check(!leakSubByIdB.error && leakSubByIdB.data.length === 0, '(a) aluno da sala B NÃO lê submission da sala A por id')
check(outsiderRealtimeEvents.length === 0, '(a) aluno da sala B NÃO recebe Realtime de players/submissions da sala A')
check(!leakPlayersHostB.error && leakPlayersHostB.data.length === 0, '(a) professor da sala B NÃO lê players da sala A')
check(!leakSubsHostB.error && leakSubsHostB.data.length === 0, '(a) professor da sala B NÃO lê submissions da sala A')
check(!leakPlayersNone.error && leakPlayersNone.data.length === 0, '(a) autenticado sem sala NÃO lê players da sala A')
check(!leakSubsNone.error && leakSubsNone.data.length === 0, '(a) autenticado sem sala NÃO lê submissions da sala A')
check(
  !roomLookupNone.error && roomLookupNone.data?.code === code,
  'autenticado ainda consulta rooms pelo código para entrar',
)

// Aluno da própria sala A continua lendo players e submissions da sala A (placar + mural)
const sameRoomPlayers = await students[0].c.from('players').select('*').eq('room_code', code)
const sameRoomSubs = await students[0].c.from('submissions').select('*').eq('room_code', code)
check(sameRoomPlayers.data?.length === 3, 'aluno da sala A lê os 3 players da própria sala')
check(sameRoomSubs.data?.length === 3, 'aluno da sala A lê os envios da própria sala')

// Na r1: compra antes da chegada e depois do esgotado são neutralizadas no servidor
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
await earlyClient.from('players').insert({ room_code: winCode, name: 'Antes' })
await lateClient.from('players').insert({ room_code: winCode, name: 'Depois' })
await earlyFlagClient.from('players').insert({ room_code: winCode, name: 'FalsoEsgotado' })

const r1StartIso = new Date().toISOString()
await hostWin
  .from('rooms')
  .update({
    phase: 'r1',
    timer_seconds: 60,
    timer_started_at: r1StartIso,
    timer_paused_at: null,
    data: { seed: r1StartIso, chegadaAlvoMs: { r1: 20000 }, esgotaAlvoMs: { r1: 30000 } },
  })
  .eq('code', winCode)
const earlyR1 = await earlyClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visitas: 0, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !earlyR1.error && earlyR1.data.payload.atraso_ms === null,
  'compra na r1 antes de chegadaAlvoMs é neutralizada (atraso_ms null)',
)
const spoofSoldOutR1 = await earlyFlagClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visitas: 1, atraso_ms: null, esgotado: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !spoofSoldOutR1.error && spoofSoldOutR1.data.payload.esgotado === false,
  'esgotado: true enviado antes de esgotaAlvoMs é neutralizado para false',
)

const r1SoldIso = new Date().toISOString()
await hostWin
  .from('rooms')
  .update({
    phase: 'r1',
    timer_seconds: 60,
    timer_started_at: r1SoldIso,
    timer_paused_at: null,
    data: { seed: r1SoldIso, chegadaAlvoMs: { r1: 100 }, esgotaAlvoMs: { r1: 300 } },
  })
  .eq('code', winCode)
await sleep(950)
const lateSoldOutR1 = await lateClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visitas: 2, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !lateSoldOutR1.error && lateSoldOutR1.data.payload.atraso_ms === null && lateSoldOutR1.data.payload.esgotado === true,
  'compra na r1 depois de esgotaAlvoMs + 500 ms é neutralizada (atraso_ms null, esgotado true)',
)
const legitSoldOutR1 = await earlyClient
  .from('submissions')
  .upsert(
    { room_code: winCode, step: 'r1', payload: { visitas: 1, atraso_ms: null, esgotado: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !legitSoldOutR1.error &&
    legitSoldOutR1.data.payload.atraso_ms === null &&
    legitSoldOutR1.data.payload.esgotado === true,
  'envio legítimo com esgotado: true após esgotaAlvoMs é preservado',
)

// Compra antes da chegada (chegadaAlvoMs no futuro) é rejeitada (atraso_ms := null)
const nowFuture = new Date().toISOString()
await host
  .from('rooms')
  .update({
    phase: 'r2',
    timer_seconds: 40,
    timer_started_at: nowFuture,
    timer_paused_at: null,
    data: { seed: nowFuture, chegadaAlvoMs: { r2: 20000 } },
  })
  .eq('code', code)
const earlyR2 = await students[1].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r2', payload: { inuteis: 0, atraso_ms: 0, certo: true, comprou: true } },
    { onConflict: 'room_code,user_id,step' },
  )
  .select()
  .single()
check(
  !earlyR2.error && earlyR2.data.payload.atraso_ms === null && earlyR2.data.payload.certo === false,
  'compra na r2 antes de chegadaAlvoMs é rejeitada (atraso_ms null e certo false)',
)

// (b) Na fase r2, tentar reenviar r1 (fase já encerrada) é rejeitado
const lateR1 = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 1, atraso_ms: 0 } },
    { onConflict: 'room_code,user_id,step' },
  )
check(
  Boolean(lateR1.error) && lateR1.error.message.includes('não é permitido na fase'),
  '(b) envio de r1 durante r2 (fase já encerrada) é rejeitado',
)

// Todos os passos válidos da aula na fase correspondente + envio automático após timer esgotado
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
  palavra: 'palavra',
  r1: 'r1',
  r2: 'r2',
  r3: 'r3',
  voto: 'r3_resultado',
  palpite: 'palpite',
  e1: 'e1',
  e2: 'e2',
  e3: 'e3',
  encomenda: 'encomenda',
}

const valid = {
  palavra: { texto: 'notificação' },
  r1: { visitas: 7, atraso_ms: null },
  r2: { inuteis: 6, atraso_ms: 0, certo: true, comprou: true },
  r3: { assinou: 'nebula', atraso_ms: 0 },
  voto: { rodada: 3, justificativa: 'Evita viagens perdidas e spam.' },
  palpite: { texto: 'Aprender o padrão Observer.' },
  e1: { publicadora: 'canal', assinante: 'inscritos', evento: 'video_publicado', subscribe: 'botao_inscrever' },
  e2: {
    dimensoes: [],
    rodada3: ['espaco', 'sincronizacao'],
    justificativa: 'Sem tempo porque quem não estava conectado não recebeu.',
  },
  e3: { escolha: 'B', justificativa: 'Elimina polling e desacopla assinantes.' },
  encomenda: {
    cenario: 'Alerta de promoção de livro',
    publicadora: 'Livraria',
    evento: 'preco_caiu',
    assinantes: ['AppLeitor', 'EmailLeitor'],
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
        chegadaAlvoMs: { [step]: 200 },
        ...(step === 'r1' ? { esgotaAlvoMs: { r1: 15000 } } : {}),
      },
    })
    await sleep(700)
  } else {
    await enterPhase(targetPhase, { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
  }
  const res = await upsert(step, payload)
  check(!res.error, `aceita ${step} na fase ${targetPhase}`)
  if (step === 'r2' || step === 'r3') {
    check(
      !res.error && typeof res.data.payload.atraso_ms === 'number' && res.data.payload.atraso_ms >= 200,
      `(c) ${step} com atraso_ms: 0 também é sobrescrito pelo servidor (${res.data?.payload?.atraso_ms} ms)`,
    )
  }
}

// Sala sem chegadaAlvoMs gravada rejeita compra (atraso_ms := null)
await enterPhase('r3', {
  timer_seconds: 40,
  timer_started_at: new Date().toISOString(),
  timer_paused_at: null,
  data: {},
})
await sleep(400)
const noArrivalR3 = await upsert('r3', { assinou: 'nebula', atraso_ms: 0 }, students[1])
check(
  !noArrivalR3.error && noArrivalR3.data.payload.atraso_ms === null,
  'sem chegadaAlvoMs na sala, compra em r3 é rejeitada (atraso_ms null)',
)

// (b) Voto só é aceito em r3_resultado (recusado em r3)
const wrongVote = await upsert('voto', valid.voto)
check(Boolean(wrongVote.error), '(b) voto é recusado durante r3')

// Auto-envios parciais válidos mesmo com timer esgotado (timer_seconds = 0)
await enterPhase('e1', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e1', { publicadora: 'canal', assinante: '', evento: '', subscribe: '' })).error,
  'aceita e1 parcial no auto-envio após timer esgotado',
)
await enterPhase('e2', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e2', { dimensoes: [], rodada3: ['espaco'], justificativa: '' })).error,
  'aceita e2 com dimensoes vazia, rodada3 marcada e justificativa vazia (pergunta única)',
)
check(
  !(await upsert('e2', { dimensoes: ['espaco'], rodada3: [], justificativa: '' }, students[1])).error,
  'aceita e2 parcial sem texto no auto-envio após timer esgotado',
)
await enterPhase('e3', { timer_seconds: 0, timer_started_at: new Date().toISOString(), timer_paused_at: null })
check(
  !(await upsert('e3', { escolha: 'B', justificativa: '' })).error,
  'aceita e3 sem texto no auto-envio após timer esgotado',
)

// Payloads e steps inválidos rejeitados pelas constraints do banco (testados na fase correspondente)
const invalid = [
  ['invalido', { rodada: 3, justificativa: 'teste' }],
  ['hack', {}],
  ['palavra', { texto: 'duas palavras' }],
  ['palavra', { texto: 'x'.repeat(31) }],
  ['r1', { visitas: -1, atraso_ms: 100 }],
  ['r1', { visitas: 2, atraso_ms: 1.5 }],
  ['r1', { visitas: 2 }],
  ['r2', { inuteis: 101, atraso_ms: 100, certo: true }],
  ['r2', { inuteis: 3, atraso_ms: 100, certo: 'sim' }],
  ['r3', { assinou: 123, atraso_ms: 100 }],
  ['voto', { rodada: 4, justificativa: 'ok' }],
  ['voto', { rodada: 3, justificativa: '   ' }],
  ['e1', { publicadora: '', assinante: '', evento: '', subscribe: '' }],
  ['e1', { publicadora: 'invalido', assinante: 'inscritos', evento: 'video_publicado', subscribe: 'botao_inscrever' }],
  ['e2', { dimensoes: [], rodada3: [], justificativa: 'vazio' }],
  ['e2', { dimensoes: ['inventada'], rodada3: ['espaco'], justificativa: '' }],
  ['e3', { escolha: 'C', justificativa: '' }],
  ['encomenda', { cenario: ' ', publicadora: 'Loja', evento: 'chegou', assinantes: ['App'] }],
  ['encomenda', { cenario: 'Ok', publicadora: 'Loja', evento: 'chegou', assinantes: [] }],
  ['encomenda', { cenario: 'Ok', publicadora: 'Loja', evento: 'chegou', assinantes: ['A', 'B', 'C', 'D'] }],
  ['palpite', { texto: 'x', extra: 'y'.repeat(20000) }],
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
  check(['23514', '23502'].includes(result.error?.code), `banco recusa payload/step inválido ${i + 1} (${step})`)
}

// ---------- Feira de Observers (fase mural) ----------
const encomendaBia = {
  cenario: 'Alerta de chuva no campus',
  publicadora: 'EstacaoMeteo',
  evento: 'vai_chover',
  assinantes: ['AppAluno', 'Painel'],
}
const encomendaCaio = {
  cenario: 'Fila do RU',
  publicadora: 'SensorRU',
  evento: 'fila_curta',
  assinantes: ['AppAluno'],
}
await enterPhase('encomenda', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
check(!(await upsert('encomenda', encomendaBia, students[1])).error, 'Bia publica encomenda para a Feira')
check(!(await upsert('encomenda', encomendaCaio, students[2])).error, 'Caio publica encomenda para a Feira')

await enterPhase('mural', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })

const anaEventsSeen = []
const biaEventsSeen = []
await subscribe(
  students[0].c,
  `feira:ana:${code}`,
  { event: 'INSERT', schema: 'public', table: 'feira_events', filter: `room_code=eq.${code}` },
  (p) => anaEventsSeen.push(p.new),
)
await subscribe(
  students[1].c,
  `feira:bia:${code}`,
  { event: 'INSERT', schema: 'public', table: 'feira_events', filter: `room_code=eq.${code}` },
  (p) => biaEventsSeen.push(p.new),
)

check(
  !(await students[0].c.from('feira_subscriptions').insert({ room_code: code, publisher_id: students[1].uid })).error,
  'Ana assina o Observer da Bia',
)
check(
  !(await students[1].c.from('feira_subscriptions').insert({ room_code: code, publisher_id: students[0].uid })).error,
  'Bia assina o Observer da Ana',
)

const forgeSub = await students[0].c.from('feira_subscriptions').insert({
  room_code: code,
  subscriber_id: students[1].uid,
  publisher_id: students[2].uid,
})
check(Boolean(forgeSub.error), 'aluno não consegue criar assinatura em nome de outro')

const fire1 = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, evento: valid.encomenda.evento })
  .select()
  .single()
check(!fire1.error, 'Ana dispara o próprio evento na Feira')
check(
  await waitFor(() => biaEventsSeen.some((e) => e.id === fire1.data?.id)),
  'Bia recebe o disparo da Ana via Realtime',
)

const { data: subsAna } = await students[1].c
  .from('feira_subscriptions')
  .select('*')
  .eq('room_code', code)
  .eq('subscriber_id', students[1].uid)
  .eq('publisher_id', students[0].uid)
check((subsAna?.length ?? 0) === 1, 'assinatura Bia→Ana existe no momento do disparo')

check(
  !(
    await students[1].c
      .from('feira_subscriptions')
      .delete()
      .eq('room_code', code)
      .eq('subscriber_id', students[1].uid)
      .eq('publisher_id', students[0].uid)
  ).error,
  'Bia cancela assinatura da Ana',
)

await sleep(3100)
const fire2 = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, evento: valid.encomenda.evento })
  .select()
  .single()
check(!fire2.error, 'Ana dispara de novo após o intervalo de 3 s')

const { data: subsAfterCancel } = await students[1].c
  .from('feira_subscriptions')
  .select('*')
  .eq('room_code', code)
  .eq('subscriber_id', students[1].uid)
  .eq('publisher_id', students[0].uid)
check((subsAfterCancel?.length ?? 0) === 0, 'assinante que cancelou não está mais na lista (não recebe na UI)')

const wrongEvent = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, evento: 'evento_inventado' })
  .select()
  .single()
check(Boolean(wrongEvent.error), 'disparo com evento diferente da encomenda é recusado')

const tooFast = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, evento: valid.encomenda.evento })
  .select()
  .single()
check(Boolean(tooFast.error), 'disparo em sequência < 3 s é recusado')

await enterPhase('podio', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })
const outsideMural = await students[0].c
  .from('feira_events')
  .insert({ room_code: code, evento: valid.encomenda.evento })
  .select()
  .single()
check(Boolean(outsideMural.error), 'disparo fora da fase mural é recusado')

const outsideSub = await students[0].c
  .from('feira_subscriptions')
  .insert({ room_code: code, publisher_id: students[2].uid })
check(Boolean(outsideSub.error), 'assinatura fora da fase mural é recusada')

await enterPhase('mural', { timer_seconds: null, timer_started_at: null, timer_paused_at: null, data: {} })

// Fases válidas (todas as 21 fases) e inválidas
const invalidPhase = await host.from('rooms').update({ phase: 'fase_invalida' }).eq('code', code)
check(invalidPhase.error?.code === '23514', 'banco recusa fase inválida')
const allPhases = [
  'abertura',
  'palavra',
  'r1',
  'r1_resultado',
  'r2',
  'r2_resultado',
  'r3',
  'r3_resultado',
  'diagnostico',
  'palpite',
  'objetivo',
  'e1',
  'e1_resultado',
  'e2',
  'e2_resultado',
  'e3',
  'e3_resultado',
  'encomenda',
  'mural',
  'podio',
  'relatorio',
]
check(allPhases.length === 21, 'lista de fases do smoke tem 21 fases')
for (const phase of allPhases) {
  check(!(await host.from('rooms').update({ phase }).eq('code', code)).error, `aceita fase ${phase}`)
  if (phase === 'podio') {
    const lateInPodio = await upsert('encomenda', valid.encomenda)
    check(Boolean(lateInPodio.error), '(b) envio de encomenda durante podio é rejeitado')
  }
}

// (b) Na fase relatorio, nenhum envio é aceito
const lateEncomenda = await upsert('encomenda', valid.encomenda)
check(Boolean(lateEncomenda.error), '(b) envio de encomenda durante relatorio é rejeitado')

// (d) Professor continua lendo tudo da sala dele (players e todos os envios)
const { data: hostPlayers } = await host.from('players').select('*').eq('room_code', code)
const { data: subsR1 } = await host.from('submissions').select('*').eq('room_code', code).eq('step', 'r1')
const { data: allSubs } = await host.from('submissions').select('*').eq('room_code', code)
check(hostPlayers?.length === 3, '(d) professor lê todos os 3 alunos da sala dele')
check(subsR1?.length === 3 && subsR1.some((s) => s.payload.visitas === 7), '(d) professor lê os 3 envios de r1')
check((allSubs?.length ?? 0) >= 12, `(d) professor lê todos os envios da sala dele (${allSubs?.length})`)

const { data: now } = await host.rpc('server_now')
check(Boolean(now), 'RPC server_now responde')

await host.removeAllChannels()
await outsider.removeAllChannels()
for (const s of students) await s.c.removeAllChannels()
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.')
process.exit(failures ? 1 : 0)
