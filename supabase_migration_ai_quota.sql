-- =====================================================================
-- Mi Sazón – daily limit for AI features (smart paste for ingredients)
-- Each signed-in user gets 15 AI pastes per UTC day. The app's server function
-- (api/parse-ingredients.js) calls use_ai_quota() before every AI request and
-- refund_ai_quota() if the AI request fails, so errors don't use up the allowance.
-- Safe to re-run. Run it once in the Supabase SQL editor.
-- =====================================================================

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  feature text not null,
  uses    int  not null default 0,
  primary key (user_id, day, feature)
);
alter table public.ai_usage enable row level security;   -- no policies: only the functions below touch it

-- Use one of today's allowance. Returns allowed = false (and the count so far) once p_limit is reached.
create or replace function public.use_ai_quota(p_limit int)
returns table(allowed boolean, used int)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  n int;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  insert into public.ai_usage (user_id, day, feature, uses)
  values (uid, today, 'paste_ingredients', 0)
  on conflict do nothing;

  update public.ai_usage u
     set uses = u.uses + 1
   where u.user_id = uid and u.day = today and u.feature = 'paste_ingredients' and u.uses < p_limit
  returning u.uses into n;

  if n is null then
    select u.uses into n from public.ai_usage u
     where u.user_id = uid and u.day = today and u.feature = 'paste_ingredients';
    return query select false, coalesce(n, 0);
  else
    return query select true, n;
  end if;
end;
$$;

-- Give one back (the AI request failed on our side).
create or replace function public.refund_ai_quota()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  update public.ai_usage u
     set uses = greatest(u.uses - 1, 0)
   where u.user_id = uid and u.day = (now() at time zone 'utc')::date and u.feature = 'paste_ingredients';
end;
$$;

revoke all on function public.use_ai_quota(int)  from public, anon;
revoke all on function public.refund_ai_quota()  from public, anon;
grant execute on function public.use_ai_quota(int)  to authenticated;
grant execute on function public.refund_ai_quota()  to authenticated;
