// Teste de fumaça contra um Supabase (local em http://127.0.0.1:55421 por padrão): professor + 3 alunos.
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
let failures = 0
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) failures++
}

const host = mk()
const { error: authError } = await host.auth.signInAnonymously()
if (authError) throw authError
const code =
  'T' +
  Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, 'X')
check(!(await host.from('rooms').insert({ code })).error, `professor cria sala ${code}`)

const students = []
for (const name of ['Ana', 'Bia', 'Caio']) {
  const c = mk()
  const { data, error } = await c.auth.signInAnonymously()
  if (error || !data.user) throw error ?? new Error('Login sem usuário')
  check(!(await c.from('players').insert({ room_code: code, name })).error, `${name} entra`)
  const seen = []
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Realtime não conectou em 10 s')), 10000)
    c.channel(`room:${code}:${name}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, (p) =>
        seen.push(p.new.phase),
      )
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') {
          clearTimeout(timeout)
          resolve()
        }
      })
  })
  students.push({ c, uid: data.user.id, name, seen })
}

const t0 = Date.now()
check(
  !(
    await host
      .from('rooms')
      .update({ phase: 'r1', timer_seconds: 40, timer_started_at: new Date().toISOString() })
      .eq('code', code)
  ).error,
  'professor avança para r1',
)
await sleep(1500)
for (const s of students) check(s.seen.includes('r1'), `${s.name} recebeu a fase r1 em tempo real`)

const { data: room } = await host.from('rooms').select('*').eq('code', code).single()
check(
  room.timer_seconds === 40 && Math.abs(new Date(room.timer_started_at).getTime() - t0) < 5000,
  'timer carimbado pelo servidor',
)

// Pausa e retomada
const restante = (r) =>
  r.timer_seconds -
  ((r.timer_paused_at ? Date.parse(r.timer_paused_at) : Date.now()) - Date.parse(r.timer_started_at)) / 1000
await host.from('rooms').update({ timer_paused_at: new Date().toISOString() }).eq('code', code)
const { data: p1 } = await host.from('rooms').select('*').eq('code', code).single()
await sleep(2000)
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

// Envios r1 dos 3 alunos + upsert + RLS
for (const [i, s] of students.entries()) {
  const r = await s.c
    .from('submissions')
    .upsert(
      { room_code: code, step: 'r1', payload: { visitas: 4 + i, atraso_ms: 900 + i * 300 } },
      { onConflict: 'room_code,user_id,step' },
    )
  check(!r.error, `${s.name} envia r1`)
}
const again = await students[0].c
  .from('submissions')
  .upsert(
    { room_code: code, step: 'r1', payload: { visitas: 5, atraso_ms: 800 } },
    { onConflict: 'room_code,user_id,step' },
  )
check(!again.error, 'reenvio sobrescreve (upsert)')
const forged = await students[1].c
  .from('submissions')
  .insert({ room_code: code, step: 'r1', user_id: students[2].uid, payload: { visitas: 0, atraso_ms: null } })
check(Boolean(forged.error), 'aluno NÃO consegue enviar em nome de outro (RLS)')

// Todos os passos válidos da aula Observer
const upsert = (step, payload) =>
  students[0].c.from('submissions').upsert({ room_code: code, step, payload }, { onConflict: 'room_code,user_id,step' })

const valid = {
  palavra: { texto: 'notificação' },
  r1: { visitas: 7, atraso_ms: null },
  r2: { inuteis: 6, atraso_ms: 1200, certo: true, comprou: true },
  r3: { assinou: 'nebula', atraso_ms: 650 },
  voto: { rodada: 3, justificativa: 'Evita viagens perdidas e spam.' },
  palpite: { texto: 'Aprender o padrão Observer.' },
  e1: { publicadora: 'canal', assinante: 'inscritos', evento: 'video_publicado', subscribe: 'botao_inscrever' },
  e2: {
    dimensoes: ['espaco', 'tempo', 'sincronizacao'],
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
  const res = await upsert(step, payload)
  check(!res.error, `aceita ${step}`)
}

// Auto-envios parciais válidos
check(
  !(await upsert('e1', { publicadora: 'canal', assinante: '', evento: '', subscribe: '' })).error,
  'aceita e1 parcial no auto-envio',
)
check(
  !(await upsert('e2', { dimensoes: ['espaco'], rodada3: [], justificativa: '' })).error,
  'aceita e2 parcial sem texto no auto-envio',
)
check(!(await upsert('e3', { escolha: 'B', justificativa: '' })).error, 'aceita e3 sem texto no auto-envio')

// Payloads e steps inválidos rejeitados pelo banco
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
for (const [i, [step, payload]] of invalid.entries()) {
  const result = await upsert(step, payload)
  check(['23514', '23502'].includes(result.error?.code), `banco recusa payload/step inválido ${i + 1} (${step})`)
}

// Fases válidas e inválidas
const invalidPhase = await host.from('rooms').update({ phase: 'fase_invalida' }).eq('code', code)
check(invalidPhase.error?.code === '23514', 'banco recusa fase inválida')
for (const phase of [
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
  'relatorio',
]) {
  check(!(await host.from('rooms').update({ phase }).eq('code', code)).error, `aceita fase ${phase}`)
}

const { data: subs } = await host.from('submissions').select('*').eq('room_code', code).eq('step', 'r1')
check(subs.length === 3 && subs.some((s) => s.payload.visitas === 7), 'professor lê os 3 envios de r1')

const { data: now } = await host.rpc('server_now')
check(Boolean(now), 'RPC server_now responde')

for (const s of students) await s.c.removeAllChannels()
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.')
process.exit(failures ? 1 : 0)
