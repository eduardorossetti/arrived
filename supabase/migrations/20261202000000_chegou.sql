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
    if payload->'esgotado' is not null and jsonb_typeof(payload->'esgotado') is distinct from 'boolean' then return false; end if;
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
    'encomenda', 'mural', 'podio', 'relatorio'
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

-- Mapeamento passo -> fase atual da sala (espelha src/lib/phases.ts).
-- Não bloqueia por timer esgotado porque o auto-envio ocorre na mesma fase logo após o fim do tempo.
create function public.step_allowed_in_phase(p_step text, p_phase text) returns boolean
language sql immutable set search_path = '' as $$
  select case p_step
    when 'palavra'   then p_phase = 'palavra'
    when 'r1'        then p_phase = 'r1'
    when 'r2'        then p_phase = 'r2'
    when 'r3'        then p_phase = 'r3'
    when 'voto'      then p_phase = 'r3_resultado'
    when 'palpite'   then p_phase = 'palpite'
    when 'e1'        then p_phase = 'e1'
    when 'e2'        then p_phase = 'e2'
    when 'e3'        then p_phase = 'e3'
    when 'encomenda' then p_phase = 'encomenda'
    else false
  end;
$$;

-- Garante envio apenas na fase certa e calcula atraso_ms no servidor para r1/r2/r3.
-- Regras para compras (r1/r2/r3):
--   * decorrido_servidor_ms = coalesce(timer_paused_at, now()) - timer_started_at
--   * atraso_ms = clamp(0..600000, decorrido_servidor_ms - chegada_alvo_ms)
--   * Em UPDATE, se o envio anterior já tinha compra carimbada, mantém o atraso_ms carimbado.
--   * Se a sala não tiver chegadaAlvoMs gravada (ou esgotaAlvoMs na r1), o timer não estiver
--     iniciado (nulo ou aguardando ▶ Iniciar com timer_paused_at <= timer_started_at), o envio
--     chegar mais de 500 ms antes de chegada_alvo_ms, ou (na r1) mais de 500 ms depois de
--     esgota_alvo_ms, a compra é rejeitada (atraso_ms := null; na r1 esgotado := true se passou do
--     esgotamento; na r2 certo := false).
create function public.guard_submission() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_room         record;
  v_arrival_raw  jsonb;
  v_arrival_ms   numeric;
  v_sold_out_raw jsonb;
  v_sold_out_ms  numeric;
  v_elapsed_ms   numeric;
  v_delay_ms     integer;
  v_is_purchase  boolean := false;
  v_old_stamped  jsonb;
  v_valid_clock  boolean := false;
begin
  if tg_op = 'UPDATE' then
    if new.room_code is distinct from old.room_code or new.step is distinct from old.step then
      raise exception 'Não é permitido alterar sala ou passo de um envio existente.'
        using errcode = 'P0001';
    end if;
  end if;

  -- Passos desconhecidos seguem para a constraint submissions_step_valid (23514).
  if new.step is null or new.step not in (
    'palavra', 'r1', 'r2', 'r3', 'voto', 'palpite', 'e1', 'e2', 'e3', 'encomenda'
  ) then
    return new;
  end if;

  select r.phase, r.timer_started_at, r.timer_paused_at, r.data
    into v_room
  from public.rooms r
  where r.code = new.room_code;

  if not found then
    raise exception 'Sala "%" não encontrada.', new.room_code
      using errcode = '23503';
  end if;

  if not public.step_allowed_in_phase(new.step, v_room.phase) then
    raise exception 'Envio do passo "%" não é permitido na fase atual "%".', new.step, v_room.phase
      using errcode = 'P0001';
  end if;

  -- Payloads inválidos seguem intactos para as constraints NOT NULL (23502) e payload_valid (23514).
  if new.payload is null or public.payload_valid(new.step, new.payload) is not true then
    return new;
  end if;

  if new.step not in ('r1', 'r2', 'r3') then
    return new;
  end if;

  if new.step = 'r1' then
    v_is_purchase := jsonb_typeof(new.payload->'atraso_ms') = 'number';
  elsif new.step = 'r2' then
    if (new.payload->>'certo')::boolean is true then
      v_is_purchase := true;
    else
      new.payload := jsonb_set(new.payload, '{atraso_ms}', 'null'::jsonb);
      return new;
    end if;
  elsif new.step = 'r3' then
    if jsonb_typeof(new.payload->'atraso_ms') = 'number' then
      if new.payload->>'assinou' = 'nebula' then
        v_is_purchase := true;
      else
        new.payload := jsonb_set(new.payload, '{atraso_ms}', 'null'::jsonb);
        return new;
      end if;
    end if;
  end if;

  if not v_is_purchase then
    if new.step = 'r1' and new.payload->>'esgotado' = 'true' then
      v_sold_out_raw := v_room.data->'esgotaAlvoMs'->'r1';
      if jsonb_typeof(v_sold_out_raw) = 'number' then
        v_sold_out_ms := (v_sold_out_raw::text)::numeric;
      end if;
      if v_sold_out_ms is not null
         and v_sold_out_ms between -600000 and 600000
         and v_room.timer_started_at is not null
         and (v_room.timer_paused_at is null or v_room.timer_paused_at > v_room.timer_started_at) then
        v_elapsed_ms := extract(epoch from (coalesce(v_room.timer_paused_at, now()) - v_room.timer_started_at)) * 1000;
        if v_elapsed_ms < v_sold_out_ms - 500 then
          new.payload := jsonb_set(new.payload, '{esgotado}', 'false'::jsonb);
        end if;
      else
        new.payload := jsonb_set(new.payload, '{esgotado}', 'false'::jsonb);
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.step = 'r2' then
      if (old.payload->>'certo')::boolean is true and jsonb_typeof(old.payload->'atraso_ms') = 'number' then
        v_old_stamped := old.payload->'atraso_ms';
      end if;
    elsif new.step = 'r3' then
      if old.payload->>'assinou' = 'nebula' and jsonb_typeof(old.payload->'atraso_ms') = 'number' then
        v_old_stamped := old.payload->'atraso_ms';
      end if;
    else
      if jsonb_typeof(old.payload->'atraso_ms') = 'number' then
        v_old_stamped := old.payload->'atraso_ms';
      end if;
    end if;

    if v_old_stamped is not null then
      new.payload := jsonb_set(new.payload, '{atraso_ms}', v_old_stamped);
      if new.step = 'r1' and new.payload ? 'esgotado' then
        new.payload := jsonb_set(new.payload, '{esgotado}', 'false'::jsonb);
      end if;
      return new;
    end if;
  end if;

  v_arrival_raw := v_room.data->'chegadaAlvoMs'->new.step;
  if jsonb_typeof(v_arrival_raw) = 'number' then
    v_arrival_ms := (v_arrival_raw::text)::numeric;
  end if;

  if new.step = 'r1' then
    v_sold_out_raw := v_room.data->'esgotaAlvoMs'->'r1';
    if jsonb_typeof(v_sold_out_raw) = 'number' then
      v_sold_out_ms := (v_sold_out_raw::text)::numeric;
    end if;
  end if;

  if v_arrival_ms is not null
     and v_arrival_ms between -600000 and 600000
     and (new.step <> 'r1' or (v_sold_out_ms is not null and v_sold_out_ms between -600000 and 600000))
     and v_room.timer_started_at is not null
     and (v_room.timer_paused_at is null or v_room.timer_paused_at > v_room.timer_started_at) then
    v_elapsed_ms := extract(epoch from (coalesce(v_room.timer_paused_at, now()) - v_room.timer_started_at)) * 1000;
    if v_elapsed_ms >= v_arrival_ms - 500
       and (new.step <> 'r1' or v_elapsed_ms <= v_sold_out_ms + 500) then
      v_valid_clock := true;
      v_delay_ms := least(600000::numeric, greatest(0::numeric, round(v_elapsed_ms - v_arrival_ms)))::integer;
    end if;
  end if;

  if v_valid_clock then
    new.payload := jsonb_set(new.payload, '{atraso_ms}', to_jsonb(v_delay_ms));
    if new.step = 'r1' and new.payload ? 'esgotado' then
      new.payload := jsonb_set(new.payload, '{esgotado}', 'false'::jsonb);
    end if;
  else
    new.payload := jsonb_set(new.payload, '{atraso_ms}', 'null'::jsonb);
    if new.step = 'r1' then
      if v_elapsed_ms is not null and v_sold_out_ms is not null and v_elapsed_ms > v_sold_out_ms + 500 then
        new.payload := jsonb_set(new.payload, '{esgotado}', 'true'::jsonb);
      elsif new.payload ? 'esgotado' then
        new.payload := jsonb_set(new.payload, '{esgotado}', 'false'::jsonb);
      end if;
    elsif new.step = 'r2' then
      new.payload := jsonb_set(new.payload, '{certo}', 'false'::jsonb);
      if new.payload ? 'comprou' then
        new.payload := jsonb_set(new.payload, '{comprou}', 'false'::jsonb);
      end if;
    end if;
  end if;

  return new;
end $$;

create trigger submissions_guard before insert or update on public.submissions
for each row execute function public.guard_submission();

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

-- Verifica se o usuário autenticado é professor ou aluno da sala.
-- security definer evita recursão ao ser usada na política de SELECT da tabela players.
create function public.is_room_member(p_room_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.rooms r
    where r.code = p_room_code
      and r.host_id = (select auth.uid())
  ) or exists (
    select 1
    from public.players p
    where p.room_code = p_room_code
      and p.user_id = (select auth.uid())
  );
$$;

-- RLS e políticas de acesso.
alter table public.rooms       enable row level security;
alter table public.players     enable row level security;
alter table public.submissions enable row level security;

-- Salas só guardam estado público da aula (fase, timer e metadados sem dados pessoais);
-- qualquer autenticado pode ler para validar o código da sala antes de entrar.
create policy "salas visíveis" on public.rooms
  for select to authenticated using (true);
create policy "professor cria sala" on public.rooms
  for insert to authenticated with check (host_id = (select auth.uid()));
create policy "professor controla sala" on public.rooms
  for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));

-- Permite ler a própria linha (necessário no upsert de entrada em players) ou colegas/alunos da sala.
create policy "jogadores visíveis na sala" on public.players
  for select to authenticated using (user_id = (select auth.uid()) or public.is_room_member(room_code));
create policy "aluno entra" on public.players
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "aluno renomeia" on public.players
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "envios visíveis na sala" on public.submissions
  for select to authenticated using (public.is_room_member(room_code));
create policy "aluno envia" on public.submissions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "aluno reenvia" on public.submissions
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.rooms, public.players, public.submissions to authenticated;
grant execute on function public.server_now() to authenticated, anon;
revoke all on function public.is_room_member(text) from public;
grant execute on function public.is_room_member(text) to authenticated;

-- ---------- Feira de Observers (fase mural) ----------
-- Assinaturas ao vivo: aluno assina a publicadora (encomenda) de um colega.
create table public.feira_subscriptions (
  room_code     text not null references public.rooms (code) on delete cascade,
  subscriber_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  publisher_id  uuid not null references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (room_code, subscriber_id, publisher_id),
  constraint feira_subscriptions_not_self check (subscriber_id <> publisher_id),
  foreign key (room_code, subscriber_id) references public.players (room_code, user_id) on delete cascade,
  foreign key (room_code, publisher_id)  references public.players (room_code, user_id) on delete cascade
);

create index feira_subscriptions_publisher_idx
  on public.feira_subscriptions (room_code, publisher_id);

-- Disparos de evento: só quem tem encomenda publicada e só na fase mural.
create table public.feira_events (
  id           uuid primary key default gen_random_uuid(),
  room_code    text not null references public.rooms (code) on delete cascade,
  publisher_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  evento       text not null check (char_length(btrim(evento)) between 1 and 60),
  created_at   timestamptz not null default now(),
  foreign key (room_code, publisher_id) references public.players (room_code, user_id) on delete cascade
);

create index feira_events_room_created_idx
  on public.feira_events (room_code, created_at desc);

create function public.has_published_encomenda(p_room_code text, p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.submissions s
    where s.room_code = p_room_code
      and s.user_id = p_user_id
      and s.step = 'encomenda'
  );
$$;

create function public.room_phase_is(p_room_code text, p_phase text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rooms r where r.code = p_room_code and r.phase = p_phase
  );
$$;

-- Valida assinatura: fase mural, membro, publisher com encomenda, subscriber = auth.uid().
create function public.guard_feira_subscription() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.subscriber_id is distinct from (select auth.uid()) then
      raise exception 'Só é permitido cancelar a própria assinatura.'
        using errcode = 'P0001';
    end if;
    if not public.room_phase_is(old.room_code, 'mural') then
      raise exception 'Assinaturas da Feira só na fase mural.'
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  if new.subscriber_id is distinct from (select auth.uid()) then
    raise exception 'Só é permitido assinar em nome próprio.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'mural') then
    raise exception 'Assinaturas da Feira só na fase mural.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_encomenda(new.room_code, new.publisher_id) then
    raise exception 'Só é possível assinar quem publicou a encomenda.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger feira_subscriptions_guard
  before insert or delete on public.feira_subscriptions
  for each row execute function public.guard_feira_subscription();

-- Valida disparo: fase mural, publisher = auth, encomenda própria, evento igual, anti-spam.
create function public.guard_feira_event() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_evento text;
  v_last   timestamptz;
  v_count  integer;
begin
  if new.publisher_id is distinct from (select auth.uid()) then
    raise exception 'Só é permitido disparar o próprio evento.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'mural') then
    raise exception 'Disparos da Feira só na fase mural.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_encomenda(new.room_code, new.publisher_id) then
    raise exception 'Publique a encomenda antes de disparar.'
      using errcode = 'P0001';
  end if;

  select btrim(s.payload->>'evento') into v_evento
  from public.submissions s
  where s.room_code = new.room_code
    and s.user_id = new.publisher_id
    and s.step = 'encomenda';

  if v_evento is null or btrim(new.evento) is distinct from v_evento then
    raise exception 'O evento disparado deve ser o da própria encomenda.'
      using errcode = 'P0001';
  end if;

  new.evento := v_evento;

  -- Serializa disparos do mesmo aluno na sala para o limite (1 a cada 3 s, máx. 15) não ser burlado em paralelo.
  perform pg_advisory_xact_lock(hashtext(new.room_code || ':' || new.publisher_id::text));

  select max(e.created_at), count(*)::integer
    into v_last, v_count
  from public.feira_events e
  where e.room_code = new.room_code
    and e.publisher_id = new.publisher_id;

  if v_count >= 15 then
    raise exception 'Limite de 15 disparos por aluno nesta sala.'
      using errcode = 'P0001';
  end if;
  if v_last is not null and v_last > now() - interval '3 seconds' then
    raise exception 'Aguarde 3 segundos entre disparos.'
      using errcode = 'P0001';
  end if;

  return new;
end $$;

create trigger feira_events_guard
  before insert on public.feira_events
  for each row execute function public.guard_feira_event();

alter table public.feira_subscriptions enable row level security;
alter table public.feira_events enable row level security;

create policy "feira assinaturas visíveis" on public.feira_subscriptions
  for select to authenticated using (public.is_room_member(room_code));
create policy "feira aluno assina" on public.feira_subscriptions
  for insert to authenticated
  with check (
    subscriber_id = (select auth.uid())
    and public.is_room_member(room_code)
  );
create policy "feira aluno cancela assinatura" on public.feira_subscriptions
  for delete to authenticated
  using (
    subscriber_id = (select auth.uid())
    and public.is_room_member(room_code)
  );

create policy "feira eventos visíveis" on public.feira_events
  for select to authenticated using (public.is_room_member(room_code));
create policy "feira aluno dispara" on public.feira_events
  for insert to authenticated
  with check (
    publisher_id = (select auth.uid())
    and public.is_room_member(room_code)
  );

grant select, insert, delete on public.feira_subscriptions to authenticated;
grant select, insert on public.feira_events to authenticated;
revoke all on function public.has_published_encomenda(text, uuid) from public;
revoke all on function public.room_phase_is(text, text) from public;
grant execute on function public.has_published_encomenda(text, uuid) to authenticated;
grant execute on function public.room_phase_is(text, text) to authenticated;

-- Publicação Realtime para sincronizar salas, jogadores, envios e a Feira.
alter publication supabase_realtime add table
  public.rooms, public.players, public.submissions,
  public.feira_subscriptions, public.feira_events;
