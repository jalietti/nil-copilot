-- Public launch: open signup, spend limits that hold under concurrency, and
-- size limits on everything a signed-in user can write directly.
--
-- Who can see it: usage_claims is service-role only (RLS on, no policies, no
-- grants). No existing table becomes more readable than it was.

-- 1. Open signup ------------------------------------------------------------
-- Replaces 0003's invite check. Bots are kept out by Supabase Auth's CAPTCHA
-- and email confirmation; "Allow new users to sign up" in the Supabase
-- dashboard is the off switch. invite_codes and profiles.invite_code stay as a
-- record of the pilot.
create or replace function public.handle_new_user () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Spend limits -----------------------------------------------------------
-- One row per paid action (a draft, an interview, a discovery run), claimed
-- BEFORE the call. Counting api_usage afterwards let simultaneous requests all
-- pass the check, and had no limit across accounts.
create table public.usage_claims (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source text not null check (source in ('draft', 'interview', 'discovery')),
  -- Kept (unlinked) when an account is deleted, so deleting and signing up
  -- again doesn't free up the site-wide budget.
  athlete_id uuid references public.profiles (id) on delete set null
);

create index usage_claims_source_created_idx on public.usage_claims (source, created_at desc);
create index usage_claims_athlete_idx on public.usage_claims (athlete_id);

alter table public.usage_claims enable row level security;
revoke all on public.usage_claims from anon, authenticated;
grant all on public.usage_claims to service_role;

-- Atomically takes one unit of the last-24-hours allowance. Returns 'ok',
-- 'athlete_cap' or 'global_cap'. The lock serializes claims per source, so
-- parallel requests can't overshoot either limit.
create function public.claim_usage (
  p_athlete_id uuid,
  p_source text,
  p_athlete_cap integer,
  p_global_cap integer
) returns text
language plpgsql
set search_path = ''
as $$
declare
  since timestamptz := now() - interval '24 hours';
begin
  perform pg_advisory_xact_lock(hashtext('claim_usage:' || p_source));

  if (select count(*) from public.usage_claims
       where source = p_source and athlete_id = p_athlete_id and created_at >= since) >= p_athlete_cap then
    return 'athlete_cap';
  end if;
  if (select count(*) from public.usage_claims
       where source = p_source and created_at >= since) >= p_global_cap then
    return 'global_cap';
  end if;

  insert into public.usage_claims (source, athlete_id) values (p_source, p_athlete_id);
  return 'ok';
end;
$$;

revoke execute on function public.claim_usage (uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_usage (uuid, text, integer, integer) to service_role;

-- 3. Size limits ------------------------------------------------------------
-- The browser can write these tables directly, so the app's own validation
-- isn't enough. Limits sit above what the app's forms allow.
alter table public.profiles
  add constraint profiles_text_size check (
    length(full_name) <= 200
    and length(coalesce(school, '')) <= 200
    and length(coalesce(sport, '')) <= 100
    and length(coalesce(division, '')) <= 50
  );

alter table public.interviews
  add constraint interviews_text_size check (
    length(interests::text) <= 10000
    and length(brands_used::text) <= 10000
    and length(deal_preferences::text) <= 3000
    and length(coalesce(raw_answers::text, '')) <= 6000
    and length(coalesce(voice_profile, '')) <= 4000
    and length(category_tags::text) <= 6000
    and length("values"::text) <= 1500
    and length(target_industries::text) <= 1500
  );

alter table public.messages
  add constraint messages_text_size check (
    length(content) <= 20000
    and length(coalesce(subject, '')) <= 300
    and length(coalesce(original_content, '')) <= 20000
    and length(coalesce(original_subject, '')) <= 300
    and length(previous_versions::text) <= 200000
  );

-- One interview per athlete, which the app already assumed.
drop index public.interviews_athlete_id_idx;
create unique index interviews_athlete_id_key on public.interviews (athlete_id);

-- 4. Row limits -------------------------------------------------------------
-- Far above real use; they stop a script from filling the database.
create function public.enforce_deal_limit () returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.deals where athlete_id = new.athlete_id) >= 500 then
    raise exception 'deal_limit_reached';
  end if;
  return new;
end;
$$;

create trigger deals_limit before insert on public.deals
  for each row execute function public.enforce_deal_limit ();

-- Also runs on updates: rewriting a message, or moving it to another deal,
-- mustn't get around the limits. The 20 MB is everything one person's threads
-- take up. The lock makes parallel writes by one person take turns.
create function public.enforce_message_limit () returns trigger
language plpgsql set search_path = '' as $$
declare
  owner uuid;
  used bigint;
begin
  select athlete_id into owner from public.deals where id = new.deal_id;
  perform pg_advisory_xact_lock(hashtext('messages:' || coalesce(owner::text, '')));

  if (select count(*) from public.messages where deal_id = new.deal_id and id <> new.id) >= 200 then
    raise exception 'message_limit_reached';
  end if;

  select coalesce(sum(
      pg_column_size(m.content) + coalesce(pg_column_size(m.original_content), 0)
      + pg_column_size(m.previous_versions)), 0)
    into used
    from public.messages m
    join public.deals d on d.id = m.deal_id
   where d.athlete_id = owner and m.id <> new.id;
  if used + octet_length(new.content) + octet_length(coalesce(new.original_content, ''))
     + octet_length(new.previous_versions::text) > 20 * 1024 * 1024 then
    raise exception 'message_storage_limit_reached';
  end if;
  return new;
end;
$$;

create trigger messages_limit before insert or update on public.messages
  for each row execute function public.enforce_message_limit ();
