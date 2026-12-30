-- Two-step login, enforced in the database.
--
-- Supabase gives a session right after the password, before the code from the
-- authenticator app, and the browser talks to this database directly. So the
-- app's own redirect isn't enough: for anyone who turned two-step login on,
-- these policies hide every row until the session has passed the second step.
--
-- Who can see it: nobody sees more than before. Restrictive policies only
-- narrow the existing own-rows policies. Accounts without two-step login are
-- unaffected.

-- Security definer because signed-in users can't read auth.mfa_factors. It
-- takes no arguments and answers only about the caller.
create function public.second_step_done () returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt () ->> 'aal', '') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
       where user_id = auth.uid () and status = 'verified'
    );
$$;

revoke execute on function public.second_step_done () from public, anon;
grant execute on function public.second_step_done () to authenticated;

-- `(select …)` runs the check once per query instead of once per row.
create policy "profiles_second_step" on public.profiles
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));

create policy "interviews_second_step" on public.interviews
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));

create policy "brand_matches_second_step" on public.brand_matches
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));

create policy "deals_second_step" on public.deals
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));

create policy "messages_second_step" on public.messages
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));

create policy "discovery_runs_second_step" on public.discovery_runs
  as restrictive for all to authenticated
  using ((select public.second_step_done ())) with check ((select public.second_step_done ()));
