-- =====================================================================
-- Mi Sazón – separate daily AI allowance per feature
-- Run AFTER supabase_migration_ai_quota.sql. Each signed-in user now gets their own daily count for
-- 'paste_ingredients' and for 'paste_steps' (15 each, set in the api/ functions).
-- The new p_feature argument defaults to 'paste_ingredients', so the already-deployed ingredients function
-- keeps working whether you run this before or after the deploy. Safe to re-run.
-- =====================================================================

drop function if exists public.use_ai_quota(int);
drop function if exists public.refund_ai_quota();

create or replace function public.use_ai_quota(p_limit int, p_feature text default 'paste_ingredients')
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
  if p_feature not in ('paste_ingredients', 'paste_steps') then
    raise exception 'unknown feature' using errcode = '22023';
  end if;

  insert into public.ai_usage (user_id, day, feature, uses)
  values (uid, today, p_feature, 0)
  on conflict do nothing;

  update public.ai_usage u
     set uses = u.uses + 1
   where u.user_id = uid and u.day = today and u.feature = p_feature and u.uses < p_limit
  returning u.uses into n;

  if n is null then
    select u.uses into n from public.ai_usage u
     where u.user_id = uid and u.day = today and u.feature = p_feature;
    return query select false, coalesce(n, 0);
  else
    return query select true, n;
  end if;
end;
$$;

create or replace function public.refund_ai_quota(p_feature text default 'paste_ingredients')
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
   where u.user_id = uid and u.day = (now() at time zone 'utc')::date and u.feature = p_feature;
end;
$$;

revoke all on function public.use_ai_quota(int, text) from public, anon;
revoke all on function public.refund_ai_quota(text)   from public, anon;
grant execute on function public.use_ai_quota(int, text) to authenticated;
grant execute on function public.refund_ai_quota(text)   to authenticated;
