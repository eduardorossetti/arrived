-- Translate client-visible raise exception messages to English.
-- Replaces only the trigger functions that raise exceptions; 20261202000000_chegou.sql stays untouched.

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

  -- Unknown steps fall through to the submissions_step_valid constraint (23514).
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
    raise exception 'Room "%" not found.', new.room_code
      using errcode = '23503';
  end if;

  if not public.step_allowed_in_phase(new.step, v_room.phase) then
    raise exception 'Submitting step "%" is not allowed in the current phase "%".', new.step, v_room.phase
      using errcode = 'P0001';
  end if;

  -- Invalid payloads fall through intact to NOT NULL (23502) and payload_valid (23514).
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

create or replace function public.guard_feira_subscription() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.subscriber_id is distinct from (select auth.uid()) then
      raise exception 'You can only cancel your own subscription.'
        using errcode = 'P0001';
    end if;
    if not public.room_phase_is(old.room_code, 'mural') then
      raise exception 'Fair subscriptions are only allowed during the mural phase.'
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  if new.subscriber_id is distinct from (select auth.uid()) then
    raise exception 'You can only subscribe on your own behalf.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'mural') then
    raise exception 'Fair subscriptions are only allowed during the mural phase.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_encomenda(new.room_code, new.publisher_id) then
    raise exception 'You can only subscribe to participants who published an Observer model.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.guard_feira_event() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_evento text;
  v_last   timestamptz;
  v_count  integer;
begin
  if new.publisher_id is distinct from (select auth.uid()) then
    raise exception 'You can only trigger your own event.'
      using errcode = 'P0001';
  end if;
  if not public.room_phase_is(new.room_code, 'mural') then
    raise exception 'Fair triggers are only allowed during the mural phase.'
      using errcode = 'P0001';
  end if;
  if not public.has_published_encomenda(new.room_code, new.publisher_id) then
    raise exception 'Publish your Observer model before triggering an event.'
      using errcode = 'P0001';
  end if;

  select btrim(s.payload->>'evento') into v_evento
  from public.submissions s
  where s.room_code = new.room_code
    and s.user_id = new.publisher_id
    and s.step = 'encomenda';

  if v_evento is null or btrim(new.evento) is distinct from v_evento then
    raise exception 'Triggered event must match your published Observer model.'
      using errcode = 'P0001';
  end if;

  new.evento := v_evento;

  -- Serialize triggers per student in the room so rate limits (1 per 3 s, max 15) cannot be bypassed concurrently.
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
