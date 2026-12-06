-- English protocol tokens: phases, steps, payload keys, option ids, helpers.
-- Does not edit 20261202000000_chegou.sql or 20261204000000_english_exceptions.sql.

-- ---------- Drop old constraints and disable interfering triggers before data rewrite ----------
alter table public.rooms drop constraint if exists rooms_phase_valid;
alter table public.submissions drop constraint if exists submissions_payload_format;
alter table public.submissions drop constraint if exists submissions_step_valid;

alter table public.rooms disable trigger rooms_clock;
alter table public.submissions disable trigger submissions_guard;
alter table public.submissions disable trigger submissions_touch;

-- ---------- Migrate existing row data (best-effort for local DBs) ----------
update public.rooms set phase = case phase
  when 'abertura' then 'opening'
  when 'palavra' then 'word'
  when 'r1_resultado' then 'r1_result'
  when 'r2_resultado' then 'r2_result'
  when 'r3_resultado' then 'r3_result'
  when 'diagnostico' then 'diagnosis'
  when 'palpite' then 'guess'
  when 'objetivo' then 'objective'
  when 'e1_resultado' then 'e1_result'
  when 'e2_resultado' then 'e2_result'
  when 'e3_resultado' then 'e3_result'
  when 'encomenda' then 'order'
  when 'mural' then 'fair'
  when 'podio' then 'podium'
  when 'relatorio' then 'report'
  else phase
end;

update public.rooms
set data = (
  coalesce(data, '{}'::jsonb)
  - 'chegadaAlvoMs'
  - 'esgotaAlvoMs'
  - 'mural'
  - 'diagnosticoQuadro'
) || (
  -- Copy only the keys that exist; nested JSON nulls (e.g. mural.id) are kept as-is.
  select coalesce(jsonb_object_agg(m.k, m.v), '{}'::jsonb)
  from (values
    ('arrivalTargetMs', data->'chegadaAlvoMs'),
    ('soldOutTargetMs', data->'esgotaAlvoMs'),
    ('fair', data->'mural'),
    ('diagnosisFrame', data->'diagnosticoQuadro')
  ) as m(k, v)
  where m.v is not null
);

update public.submissions set step = case step
  when 'palavra' then 'word'
  when 'voto' then 'vote'
  when 'palpite' then 'guess'
  when 'encomenda' then 'order'
  else step
end;

-- Rewrite known payload keys (leaves unknown keys alone).
update public.submissions set payload = (
  select coalesce(jsonb_object_agg(
    case key
      when 'atraso_ms' then 'delay_ms'
      when 'visitas' then 'visits'
      when 'esgotado' then 'sold_out'
      when 'inuteis' then 'wasted'
      when 'certo' then 'correct'
      when 'comprou' then 'bought'
      when 'assinou' then 'subscribed'
      when 'rodada' then 'round'
      when 'justificativa' then 'justification'
      when 'publicadora' then 'publisher'
      when 'assinante' then 'subscriber'
      when 'evento' then 'event'
      when 'dimensoes' then 'dimensions'
      when 'rodada3' then 'round3'
      when 'escolha' then 'choice'
      when 'cenario' then 'scenario'
      when 'assinantes' then 'subscribers'
      when 'texto' then 'text'
      else key
    end,
    case
      when step = 'e1' and key in ('publicadora', 'assinante', 'evento', 'subscribe') and jsonb_typeof(value) = 'string' then to_jsonb(
        case value #>> '{}'
          when 'canal' then 'channel'
          when 'inscritos' then 'subscribers'
          when 'botao' then 'button'
          when 'plataforma' then 'platform'
          when 'video_publicado' then 'video_published'
          when 'inscrever' then 'subscribe_action'
          when 'assistir' then 'watch'
          when 'criar_canal' then 'create_channel'
          when 'publicar' then 'publish'
          when 'notificacao' then 'notification'
          when 'botao_inscrever' then 'subscribe_button'
          when 'desinscrever' then 'unsubscribe'
          else value #>> '{}'
        end
      )
      when step = 'e2' and key in ('dimensoes', 'rodada3') and jsonb_typeof(value) = 'array' then (
        select coalesce(jsonb_agg(to_jsonb(
          case elem #>> '{}'
            when 'espaco' then 'space'
            when 'tempo' then 'time'
            when 'sincronizacao' then 'synchronization'
            when 'desempenho' then 'performance'
            when 'seguranca' then 'security'
            else elem #>> '{}'
          end
        )), '[]'::jsonb)
        from jsonb_array_elements(value) elem
      )
      when step = 'r3' and key = 'assinou' and jsonb_typeof(value) = 'string' then to_jsonb(
        case value #>> '{}'
          when 'orbita' then 'orbit'
          when 'estrela' then 'star'
          when 'vertice' then 'vertex'
          when 'pulso' then 'pulse'
          when 'zenite' then 'zenith'
          when 'cometa' then 'comet'
          when 'eco' then 'echo'
          else value #>> '{}'
        end
      )
      else value
    end
  ), '{}'::jsonb)
  from jsonb_each(payload)
);

alter table public.feira_events rename column evento to event;

-- ---------- Constraints ----------
alter table public.rooms alter column phase set default 'opening';

alter table public.rooms add constraint rooms_phase_valid check (phase in (
  'opening', 'word',
  'r1', 'r1_result', 'r2', 'r2_result', 'r3', 'r3_result',
  'diagnosis', 'guess', 'objective',
  'e1', 'e1_result', 'e2', 'e2_result', 'e3', 'e3_result',
  'order', 'fair', 'podium', 'report'
));

alter table public.submissions add constraint submissions_step_valid check (step in (
  'word', 'r1', 'r2', 'r3', 'vote', 'guess', 'e1', 'e2', 'e3', 'order'
));

-- ---------- payload_valid ----------
create or replace function public.payload_valid(step text, payload jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  n numeric;
  e1_pub text;
  e1_subr text;
  e1_ev  text;
  e1_sub text;
begin
  if jsonb_typeof(payload) is distinct from 'object' then return false; end if;

  if step in ('word', 'guess') then
    if jsonb_typeof(payload->'text') is distinct from 'string' then return false; end if;
    if (payload->>'text') !~ '[^[:space:]]' then return false; end if;
    if step = 'word' then
      return char_length(payload->>'text') <= 30 and btrim(payload->>'text') !~ '[[:space:]]';
    end if;
    return char_length(payload->>'text') <= 200;

  elsif step = 'r1' then
    if jsonb_typeof(payload->'visits') is distinct from 'number' then return false; end if;
    n := ((payload->'visits')::text)::numeric;
    if n < 0 or n > 1000 or trunc(n) <> n then return false; end if;
    if payload->'sold_out' is not null and jsonb_typeof(payload->'sold_out') is distinct from 'boolean' then return false; end if;
    if jsonb_typeof(payload->'delay_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'delay_ms') = 'number' then
      n := ((payload->'delay_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'r2' then
    if jsonb_typeof(payload->'wasted') is distinct from 'number' then return false; end if;
    n := ((payload->'wasted')::text)::numeric;
    if n < 0 or n > 100 or trunc(n) <> n then return false; end if;
    if jsonb_typeof(payload->'correct') is distinct from 'boolean' then return false; end if;
    if payload->'bought' is not null and jsonb_typeof(payload->'bought') is distinct from 'boolean' then return false; end if;
    if jsonb_typeof(payload->'delay_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'delay_ms') = 'number' then
      n := ((payload->'delay_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'r3' then
    if jsonb_typeof(payload->'subscribed') is distinct from 'string' then return false; end if;
    if char_length(payload->>'subscribed') > 60 then return false; end if;
    if jsonb_typeof(payload->'delay_ms') = 'null' then
      return true;
    elsif jsonb_typeof(payload->'delay_ms') = 'number' then
      n := ((payload->'delay_ms')::text)::numeric;
      return n >= 0 and n <= 600000 and trunc(n) = n;
    end if;
    return false;

  elsif step = 'vote' then
    if jsonb_typeof(payload->'justification') is distinct from 'string' then return false; end if;
    if char_length(payload->>'justification') > 280 then return false; end if;
    return (payload->'round' in ('1'::jsonb, '2'::jsonb, '3'::jsonb)
      and (payload->>'justification') ~ '[^[:space:]]') is true;

  elsif step = 'e1' then
    if jsonb_typeof(payload->'publisher') is distinct from 'string'
      or jsonb_typeof(payload->'subscriber') is distinct from 'string'
      or jsonb_typeof(payload->'event') is distinct from 'string'
      or jsonb_typeof(payload->'subscribe') is distinct from 'string' then
      return false;
    end if;
    e1_pub := payload->>'publisher';
    e1_subr := payload->>'subscriber';
    e1_ev  := payload->>'event';
    e1_sub := payload->>'subscribe';
    if e1_pub not in ('channel', 'subscribers', 'video', 'button', '') then return false; end if;
    if e1_subr not in ('channel', 'subscribers', 'video', 'platform', '') then return false; end if;
    if e1_ev  not in ('subscribe_action', 'video_published', 'watch', 'create_channel', '') then return false; end if;
    if e1_sub not in ('publish', 'notification', 'subscribe_button', 'unsubscribe', '') then return false; end if;
    return (e1_pub <> '' or e1_subr <> '' or e1_ev <> '' or e1_sub <> '');

  elsif step = 'e2' then
    if jsonb_typeof(payload->'dimensions') is distinct from 'array'
      or jsonb_typeof(payload->'round3') is distinct from 'array'
      or jsonb_typeof(payload->'justification') is distinct from 'string' then
      return false;
    end if;
    if jsonb_array_length(payload->'dimensions') > 5
      or jsonb_array_length(payload->'round3') > 5
      or (jsonb_array_length(payload->'dimensions') + jsonb_array_length(payload->'round3')) < 1
      or char_length(payload->>'justification') > 280 then
      return false;
    end if;
    for item in select value from jsonb_array_elements(payload->'dimensions') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') not in ('space', 'time', 'synchronization', 'performance', 'security') then return false; end if;
    end loop;
    for item in select value from jsonb_array_elements(payload->'round3') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') not in ('space', 'time', 'synchronization', 'performance', 'security') then return false; end if;
    end loop;
    return true;

  elsif step = 'e3' then
    if jsonb_typeof(payload->'justification') is distinct from 'string' then return false; end if;
    if char_length(payload->>'justification') > 280 then return false; end if;
    return (jsonb_typeof(payload->'choice') = 'string' and payload->>'choice' in ('A', 'B')) is true;

  elsif step = 'order' then
    if jsonb_typeof(payload->'scenario') is distinct from 'string'
      or jsonb_typeof(payload->'publisher') is distinct from 'string'
      or jsonb_typeof(payload->'event') is distinct from 'string'
      or jsonb_typeof(payload->'subscribers') is distinct from 'array' then
      return false;
    end if;
    if (payload->>'scenario') !~ '[^[:space:]]' or char_length(payload->>'scenario') > 120 then return false; end if;
    if (payload->>'publisher') !~ '[^[:space:]]' or char_length(payload->>'publisher') > 60 then return false; end if;
    if (payload->>'event') !~ '[^[:space:]]' or char_length(payload->>'event') > 60 then return false; end if;
    if jsonb_array_length(payload->'subscribers') not between 1 and 3 then return false; end if;
    for item in select value from jsonb_array_elements(payload->'subscribers') loop
      if jsonb_typeof(item) is distinct from 'string' then return false; end if;
      if (item #>> '{}') !~ '[^[:space:]]' or char_length(item #>> '{}') > 60 then return false; end if;
    end loop;
    return true;
  end if;

  return false;
end $$;

alter table public.submissions add constraint submissions_payload_format check (
  public.payload_valid(step, payload) is true
);

create or replace function public.step_allowed_in_phase(p_step text, p_phase text) returns boolean
language sql immutable set search_path = '' as $$
  select case p_step
    when 'word'  then p_phase = 'word'
    when 'r1'    then p_phase = 'r1'
    when 'r2'    then p_phase = 'r2'
    when 'r3'    then p_phase = 'r3'
    when 'vote'  then p_phase = 'r3_result'
    when 'guess' then p_phase = 'guess'
    when 'e1'    then p_phase = 'e1'
    when 'e2'    then p_phase = 'e2'
    when 'e3'    then p_phase = 'e3'
    when 'order' then p_phase = 'order'
    else false
  end;
$$;

create or replace function public.has_published_order(p_room_code text, p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.submissions s
    where s.room_code = p_room_code
      and s.user_id = p_user_id
      and s.step = 'order'
  );
$$;

revoke all on function public.has_published_order(text, uuid) from public;
grant execute on function public.has_published_order(text, uuid) to authenticated;

-- Drop old helper name if present (keep alias-free English API).
drop function if exists public.has_published_encomenda(text, uuid);

create or replace function public.guard_submission() returns trigger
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
      raise exception 'Cannot change the room or step of an existing submission.'
        using errcode = 'P0001';
    end if;
  end if;

  if new.step is null or new.step not in (
    'word', 'r1', 'r2', 'r3', 'vote', 'guess', 'e1', 'e2', 'e3', 'order'
  ) then
    return new;
  end if;

  select r.phase, r.timer_started_at, r.timer_paused_at, r.data
    into v_room
  from public.rooms r
  where r.code = new.room_code;

  if not found then
    raise exception 'Room "%" not found.', new.room_code
      using errcode = '23503';
  end if;

  if not public.step_allowed_in_phase(new.step, v_room.phase) then
    raise exception 'Submitting step "%" is not allowed in the current phase "%".', new.step, v_room.phase
      using errcode = 'P0001';
  end if;

  if new.payload is null or public.payload_valid(new.step, new.payload) is not true then
    return new;
  end if;

  if new.step not in ('r1', 'r2', 'r3') then
    return new;
  end if;

  if new.step = 'r1' then
    v_is_purchase := jsonb_typeof(new.payload->'delay_ms') = 'number';
  elsif new.step = 'r2' then
    if (new.payload->>'correct')::boolean is true then
      v_is_purchase := true;
    else
      new.payload := jsonb_set(new.payload, '{delay_ms}', 'null'::jsonb);
      return new;
    end if;
  elsif new.step = 'r3' then
    if jsonb_typeof(new.payload->'delay_ms') = 'number' then
      if new.payload->>'subscribed' = 'nebula' then
        v_is_purchase := true;
      else
        new.payload := jsonb_set(new.payload, '{delay_ms}', 'null'::jsonb);
        return new;
      end if;
    end if;
  end if;

  if not v_is_purchase then
    if new.step = 'r1' and new.payload->>'sold_out' = 'true' then
      v_sold_out_raw := v_room.data->'soldOutTargetMs'->'r1';
      if jsonb_typeof(v_sold_out_raw) = 'number' then
        v_sold_out_ms := (v_sold_out_raw::text)::numeric;
      end if;
      if v_sold_out_ms is not null
         and v_sold_out_ms between -600000 and 600000
         and v_room.timer_started_at is not null
         and (v_room.timer_paused_at is null or v_room.timer_paused_at > v_room.timer_started_at) then
        v_elapsed_ms := extract(epoch from (coalesce(v_room.timer_paused_at, now()) - v_room.timer_started_at)) * 1000;
        if v_elapsed_ms < v_sold_out_ms - 500 then
          new.payload := jsonb_set(new.payload, '{sold_out}', 'false'::jsonb);
        end if;
      else
        new.payload := jsonb_set(new.payload, '{sold_out}', 'false'::jsonb);
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.step = 'r2' then
      if (old.payload->>'correct')::boolean is true and jsonb_typeof(old.payload->'delay_ms') = 'number' then
        v_old_stamped := old.payload->'delay_ms';
      end if;
    elsif new.step = 'r3' then
      if old.payload->>'subscribed' = 'nebula' and jsonb_typeof(old.payload->'delay_ms') = 'number' then
        v_old_stamped := old.payload->'delay_ms';
      end if;
    else
      if jsonb_typeof(old.payload->'delay_ms') = 'number' then
        v_old_stamped := old.payload->'delay_ms';
      end if;
    end if;

    if v_old_stamped is not null then
      new.payload := jsonb_set(new.payload, '{delay_ms}', v_old_stamped);
      if new.step = 'r1' and new.payload ? 'sold_out' then
        new.payload := jsonb_set(new.payload, '{sold_out}', 'false'::jsonb);
      end if;
      return new;
    end if;
  end if;

  v_arrival_raw := v_room.data->'arrivalTargetMs'->new.step;
  if jsonb_typeof(v_arrival_raw) = 'number' then
    v_arrival_ms := (v_arrival_raw::text)::numeric;
  end if;

  if new.step = 'r1' then
    v_sold_out_raw := v_room.data->'soldOutTargetMs'->'r1';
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
    new.payload := jsonb_set(new.payload, '{delay_ms}', to_jsonb(v_delay_ms));
    if new.step = 'r1' and new.payload ? 'sold_out' then
      new.payload := jsonb_set(new.payload, '{sold_out}', 'false'::jsonb);
    end if;
  else
    new.payload := jsonb_set(new.payload, '{delay_ms}', 'null'::jsonb);
    if new.step = 'r1' then
      if v_elapsed_ms is not null and v_sold_out_ms is not null and v_elapsed_ms > v_sold_out_ms + 500 then
        new.payload := jsonb_set(new.payload, '{sold_out}', 'true'::jsonb);
      elsif new.payload ? 'sold_out' then
        new.payload := jsonb_set(new.payload, '{sold_out}', 'false'::jsonb);
      end if;
    elsif new.step = 'r2' then
      new.payload := jsonb_set(new.payload, '{correct}', 'false'::jsonb);
      if new.payload ? 'bought' then
        new.payload := jsonb_set(new.payload, '{bought}', 'false'::jsonb);
      end if;
    end if;
  end if;

  return new;
end $$;

create or replace function public.guard_feira_subscription() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.subscriber_id is distinct from (select auth.uid()) then
      raise exception 'You can only cancel your own subscription.'
        using errcode = 'P0001';
    end if;
    if not public.room_phase_is(old.room_code, 'fair') then
      raise exception 'Fair subscriptions are only allowed during the fair phase.'
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  if new.subscriber_id is distinct from (select auth.uid()) then
    raise exception 'You can only subscribe on your own behalf.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'fair') then
    raise exception 'Fair subscriptions are only allowed during the fair phase.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_order(new.room_code, new.publisher_id) then
    raise exception 'You can only subscribe to participants who published an Observer model.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.guard_feira_event() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_event text;
  v_last  timestamptz;
  v_count integer;
begin
  if new.publisher_id is distinct from (select auth.uid()) then
    raise exception 'You can only trigger your own event.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'fair') then
    raise exception 'Fair triggers are only allowed during the fair phase.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_order(new.room_code, new.publisher_id) then
    raise exception 'Publish your Observer model before triggering an event.'
      using errcode = 'P0001';
  end if;

  select btrim(s.payload->>'event') into v_event
  from public.submissions s
  where s.room_code = new.room_code
    and s.user_id = new.publisher_id
    and s.step = 'order';

  if v_event is null or btrim(new.event) is distinct from v_event then
    raise exception 'Triggered event must match your published Observer model.'
      using errcode = 'P0001';
  end if;

  new.event := v_event;

  perform pg_advisory_xact_lock(hashtext(new.room_code || ':' || new.publisher_id::text));

  select max(e.created_at), count(*)::integer
    into v_last, v_count
  from public.feira_events e
  where e.room_code = new.room_code
    and e.publisher_id = new.publisher_id;

  if v_count >= 15 then
    raise exception 'Limit of 15 triggers per student in this room.'
      using errcode = 'P0001';
  end if;
  if v_last is not null and v_last > now() - interval '3 seconds' then
    raise exception 'Wait 3 seconds between triggers.'
      using errcode = 'P0001';
  end if;

  return new;
end $$;

-- ---------- Re-enable triggers after data rewrite and function updates ----------
alter table public.rooms enable trigger rooms_clock;
alter table public.submissions enable trigger submissions_guard;
alter table public.submissions enable trigger submissions_touch;
