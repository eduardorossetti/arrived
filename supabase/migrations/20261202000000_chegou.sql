-- Chegou? — o padrão Observer: salas, jogadores, envios, relógio com pausa e validação de payloads.
-- Todos os clientes (professor e alunos) usam login anônimo do Supabase Auth,
-- então auth.uid() identifica cada navegador.

-- Validação completa de payload por passo da aula (recusa campos ausentes ou JSON null).
create function public.payload_valid(step text, payload jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  n numeric;
  e1_pub text;
  e1_ass text;
  e1_ev  text;
  e1_sub text;
begin
  if jsonb_typeof(payload) is distinct from 'object' then return false; end if;

  if step in ('palavra', 'palpite') then
    if jsonb_typeof(payload->'texto') is distinct from 'string' then return false; end if;
    if (payload->>'texto') !~ '[^[:space:]]' then return false; end if;
    if step = 'palavra' then
      return char_length(payload->>'texto') <= 30 and btrim(payload->>'texto') !~ '[[:space:]]';
    end if;
    return char_length(payload->>'texto') <= 200;

  elsif step = 'r1' then
    if jsonb_typeof(payload->'visitas') is distinct from 'number' then return false; end if;
    n := ((payload->'visitas')::text)::numeric;
    if n < 0 or n > 1000 or trunc(n) <> n then return false; end if;
    if jsonb_typeof(payload->'atraso_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'atraso_ms') = 'number' then
      n := ((payload->'atraso_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'r2' then
    if jsonb_typeof(payload->'inuteis') is distinct from 'number' then return false; end if;
    n := ((payload->'inuteis')::text)::numeric;
    if n < 0 or n > 100 or trunc(n) <> n then return false; end if;
    if jsonb_typeof(payload->'certo') is distinct from 'boolean' then return false; end if;
    if payload->'comprou' is not null and jsonb_typeof(payload->'comprou') is distinct from 'boolean' then return false; end if;
    if jsonb_typeof(payload->'atraso_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'atraso_ms') = 'number' then
      n := ((payload->'atraso_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'r3' then
    if jsonb_typeof(payload->'assinou') is distinct from 'string' then return false; end if;
    if char_length(payload->>'assinou') > 60 then return false; end if;
    if jsonb_typeof(payload->'atraso_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'atraso_ms') = 'number' then
      n := ((payload->'atraso_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'voto' then
    if jsonb_typeof(payload->'justificativa') is distinct from 'string' then return false; end if;
    if char_length(payload->>'justificativa') > 280 then return false; end if;
    return (payload->'rodada' in ('1'::jsonb, '2'::jsonb, '3'::jsonb)
      and (payload->>'justificativa') ~ '[^[:space:]]') is true;

  elsif step = 'e1' then
    if jsonb_typeof(payload->'publicadora') is distinct from 'string'
      or jsonb_typeof(payload->'assinante') is distinct from 'string'
      or jsonb_typeof(payload->'evento') is distinct from 'string'
      or jsonb_typeof(payload->'subscribe') is distinct from 'string' then
      return false;
    end if;
    e1_pub := payload->>'publicadora';
    e1_ass := payload->>'assinante';
    e1_ev  := payload->>'evento';
    e1_sub := payload->>'subscribe';
    if e1_pub not in ('canal', 'inscritos', 'video', 'botao', '') then return false; end if;
    if e1_ass not in ('canal', 'inscritos', 'video', 'plataforma', '') then return false; end if;
    if e1_ev  not in ('inscrever', 'video_publicado', 'assistir', 'criar_canal', '') then return false; end if;
    if e1_sub not in ('publicar', 'notificacao', 'botao_inscrever', 'desinscrever', '') then return false; end if;
    return (e1_pub <> '' or e1_ass <> '' or e1_ev <> '' or e1_sub <> '');

  elsif step = 'e2' then
    if jsonb_typeof(payload->'dimensoes') is distinct from 'array'
      or jsonb_typeof(payload->'rodada3') is distinct from 'array'
      or jsonb_typeof(payload->'justificativa') is distinct from 'string' then
      return false;
    end if;
    if jsonb_array_length(payload->'dimensoes') > 5
      or jsonb_array_length(payload->'rodada3') > 5
      or (jsonb_array_length(payload->'dimensoes') + jsonb_array_length(payload->'rodada3')) < 1
      or char_length(payload->>'justificativa') > 280 then
      return false;
    end if;
    for item in select value from jsonb_array_elements(payload->'dimensoes') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') not in ('espaco', 'tempo', 'sincronizacao', 'desempenho', 'seguranca') then return false; end if;
    end loop;
    for item in select value from jsonb_array_elements(payload->'rodada3') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') not in ('espaco', 'tempo', 'sincronizacao', 'desempenho', 'seguranca') then return false; end if;
    end loop;
    return true;

  elsif step = 'e3' then
    if jsonb_typeof(payload->'justificativa') is distinct from 'string' then return false; end if;
    if char_length(payload->>'justificativa') > 280 then return false; end if;
    return (jsonb_typeof(payload->'escolha') = 'string' and payload->>'escolha' in ('A', 'B')) is true;

  elsif step = 'encomenda' then
    if jsonb_typeof(payload->'cenario') is distinct from 'string'
      or jsonb_typeof(payload->'publicadora') is distinct from 'string'
      or jsonb_typeof(payload->'evento') is distinct from 'string'
      or jsonb_typeof(payload->'assinantes') is distinct from 'array' then
      return false;
    end if;
    if (payload->>'cenario') !~ '[^[:space:]]' or char_length(payload->>'cenario') > 120 then return false; end if;
    if (payload->>'publicadora') !~ '[^[:space:]]' or char_length(payload->>'publicadora') > 60 then return false; end if;
    if (payload->>'evento') !~ '[^[:space:]]' or char_length(payload->>'evento') > 60 then return false; end if;
    if jsonb_array_length(payload->'assinantes') not between 1 and 3 then return false; end if;
    for item in select value from jsonb_array_elements(payload->'assinantes') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') !~ '[^[:space:]]' or char_length(item #>> '{}') > 60 then return false; end if;
    end loop;
    return true;
  end if;

  return false;
end $$;

-- Salas de aula (o relógio e a pausa do timer são carimbados no servidor).
create table public.rooms (
  code             text primary key check (code ~ '^[A-Z0-9]{4,8}$'),
  host_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  phase            text not null default 'abertura',
  phase_started_at timestamptz not null default now(),
  timer_seconds    integer check (timer_seconds is null or timer_seconds between 0 and 3600),
  timer_started_at timestamptz,
  data             jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  timer_paused_at  timestamptz,
  timer_changed_at timestamptz not null default now(),
  constraint rooms_phase_valid check (phase in (
    'abertura', 'palavra',
    'r1', 'r1_resultado', 'r2', 'r2_resultado', 'r3', 'r3_resultado',
    'diagnostico', 'palpite', 'objetivo',
    'e1', 'e1_resultado', 'e2', 'e2_resultado', 'e3', 'e3_resultado',
    'encomenda', 'mural', 'relatorio'
  ))
);

-- Alunos conectados em cada sala.
create table public.players (
  room_code text not null references public.rooms (code) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name      text not null check (char_length(name) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id)
);

-- Envios por aluno e passo da aula (upsert em room_code, user_id, step).
create table public.submissions (
  id         uuid primary key default gen_random_uuid(),
  room_code  text not null references public.rooms (code) on delete cascade,
  user_id    uuid not null default auth.uid(),
  step       text not null,
  payload    jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_code, user_id, step),
  foreign key (room_code, user_id) references public.players (room_code, user_id) on delete cascade,
  constraint submissions_step_valid check (step in (
    'palavra', 'r1', 'r2', 'r3', 'voto', 'palpite', 'e1', 'e2', 'e3', 'encomenda'
  )),
  constraint submissions_payload_size check (
    pg_column_size(payload) < 8192 and octet_length(payload::text) < 8192
  ),
  constraint submissions_payload_format check (public.payload_valid(step, payload) is true)
);

create index submissions_room_step_idx on public.submissions (room_code, step);

-- Mantém updated_at nos envios.
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger submissions_touch before update on public.submissions
for each row execute function public.touch_updated_at();

-- Carimba início de fase, timer e pausa usando o relógio do servidor.
-- Ao retomar, adianta timer_started_at pelo tempo pausado para continuar de onde parou.
create function public.stamp_room_clock() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.phase is distinct from old.phase then
    new.phase_started_at := now();
  end if;

  if new.timer_seconds is not null
     and (new.timer_seconds is distinct from old.timer_seconds
          or new.timer_started_at is distinct from old.timer_started_at) then
    -- Novo timer (fase, reiniciar, +15 s, encerrar); mantém pausa se solicitada.
    new.timer_started_at := now();
    if new.timer_paused_at is not null then
      new.timer_paused_at := now();
    end if;
  elsif old.timer_paused_at is null and new.timer_paused_at is not null then
    new.timer_paused_at := now();                                                 -- pausar
  elsif old.timer_paused_at is not null and new.timer_paused_at is null then
    new.timer_started_at := old.timer_started_at + (now() - old.timer_paused_at); -- retomar
  elsif old.timer_paused_at is not null then
    new.timer_paused_at := old.timer_paused_at;                                   -- pausa não se move
  end if;

  if new.timer_seconds is null then
    new.timer_started_at := null;
    new.timer_paused_at := null;
  end if;

  if new.phase is distinct from old.phase
     or new.timer_seconds is distinct from old.timer_seconds
     or new.timer_started_at is distinct from old.timer_started_at
     or new.timer_paused_at is distinct from old.timer_paused_at then
    new.timer_changed_at := now();
  end if;
  return new;
end $$;

create trigger rooms_clock before update on public.rooms
for each row execute function public.stamp_room_clock();

-- Relógio do servidor para os clientes calcularem o deslocamento do timer.
create function public.server_now() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

-- RLS e políticas de acesso.
alter table public.rooms       enable row level security;
alter table public.players     enable row level security;
alter table public.submissions enable row level security;

create policy "salas visíveis" on public.rooms
  for select to authenticated using (true);
create policy "professor cria sala" on public.rooms
  for insert to authenticated with check (host_id = (select auth.uid()));
create policy "professor controla sala" on public.rooms
  for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));

create policy "jogadores visíveis" on public.players
  for select to authenticated using (true);
create policy "aluno entra" on public.players
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "aluno renomeia" on public.players
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "envios visíveis" on public.submissions
  for select to authenticated using (true);
create policy "aluno envia" on public.submissions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "aluno reenvia" on public.submissions
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.rooms, public.players, public.submissions to authenticated;
grant execute on function public.server_now() to authenticated, anon;

-- Publicação Realtime para sincronizar salas, jogadores e envios.
alter publication supabase_realtime add table public.rooms, public.players, public.submissions;
