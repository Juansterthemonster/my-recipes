-- Mi Sazón — User Pages migration (Option 1)
-- Safe to re-run; additive and backward-compatible.
-- Spec: _handoffs/HANDOFF_user_pages.md (Section 2). Sections 1–5 are the spec verbatim;
-- Section 6 is a small addition so the admin Reports screen can tell profile reports apart.

-- 1. Dedicated user_pages table (keeps public.profiles minimal & enforces true RLS privacy)
create table if not exists public.user_pages (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  is_public    boolean not null default true,
  display_name text check (char_length(display_name) <= 40),
  bio          text check (char_length(bio) <= 160),
  avatar_url   text,
  location     text check (char_length(location) <= 50),
  website_url  text check (char_length(website_url) <= 200),
  updated_at   timestamptz not null default now()
);

alter table public.user_pages enable row level security;

drop policy if exists "Public user pages are readable" on public.user_pages;
create policy "Public user pages are readable"
  on public.user_pages for select
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "Users can insert own user page" on public.user_pages;
create policy "Users can insert own user page"
  on public.user_pages for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own user page" on public.user_pages;
create policy "Users can update own user page"
  on public.user_pages for update
  to authenticated
  using (auth.uid() = user_id);

-- 2. Case-insensitive username lookup index (non-unique so existing data never fails migration)
create index if not exists profiles_lower_username_idx
  on public.profiles (lower(username));

-- 3. Single RPC to resolve a user page by @username (case-insensitive)
-- Returns 0 rows if username not found;
-- Returns is_public = false with nulled optional fields for non-owners when page is hidden.
drop function if exists public.get_user_page(text);
create or replace function public.get_user_page(p_username text)
returns table (
  user_id      uuid,
  username     text,
  is_public    boolean,
  display_name text,
  bio          text,
  avatar_url   text,
  location     text,
  website_url  text
)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_clean text := regexp_replace(coalesce(trim(p_username), ''), '^@+', '');
begin
  if v_clean = '' then
    return;
  end if;

  return query
  select
    p.id as user_id,
    p.username,
    coalesce(up.is_public, true) as is_public,
    case when coalesce(up.is_public, true) or auth.uid() = p.id then up.display_name else null end,
    case when coalesce(up.is_public, true) or auth.uid() = p.id then up.bio          else null end,
    case when coalesce(up.is_public, true) or auth.uid() = p.id then up.avatar_url   else null end,
    case when coalesce(up.is_public, true) or auth.uid() = p.id then up.location     else null end,
    case when coalesce(up.is_public, true) or auth.uid() = p.id then up.website_url  else null end
  from public.profiles p
  left join public.user_pages up on up.user_id = p.id
  where lower(p.username) = lower(v_clean)
  limit 1;
end;
$$;

revoke all on function public.get_user_page(text) from public;
grant execute on function public.get_user_page(text) to anon, authenticated;

-- 4. Additive profile reporting support in public.reports
alter table public.reports
  add column if not exists target_type text not null default 'recipe';

-- Allow recipe_id to be nullable for profile reports (if currently NOT NULL)
do $$
begin
  alter table public.reports alter column recipe_id drop not null;
exception
  when others then null;
end $$;

-- 5. Admin moderation helper: hide an abusive user page
create or replace function public.admin_hide_user_page(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  insert into public.user_pages (user_id, is_public, updated_at)
  values (p_user_id, false, now())
  on conflict (user_id) do update
    set is_public = false, updated_at = now();

  update public.reports
     set status = 'actioned', resolved_at = now(), resolution = 'made_private'
   where author_id = p_user_id and target_type = 'profile' and status = 'open';
end;
$$;

revoke all on function public.admin_hide_user_page(uuid) from public, anon;
grant execute on function public.admin_hide_user_page(uuid) to authenticated;

-- 6. (Addition to the spec) admin_reports() also returns target_type, so the Reports screen can show
--    "User page: @username" + "Hide user page" for profile reports. Same body as
--    supabase_migration_report_resolution.sql, with one extra column at the END (existing readers are unaffected).
drop function if exists public.admin_reports(text);
create or replace function public.admin_reports(p_status text default 'open')
returns table (
  report_id       uuid,
  created_at      timestamptz,
  status          text,
  reason          text,
  note            text,
  recipe_id       uuid,
  recipe_name     text,
  recipe_is_public boolean,
  recipe_exists   boolean,
  author_id       uuid,
  author_username text,
  author_email    text,
  reporter_username text,
  reporter_email  text,
  author_open_reports bigint,
  resolution      text,
  resolved_at     timestamptz,
  target_type     text
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  return query
  select
    rp.id, rp.created_at, rp.status, rp.reason, rp.note,
    rp.recipe_id,
    coalesce(r.name, rp.recipe_name),
    coalesce(r.is_public, false),
    r.id is not null,
    rp.author_id,
    pa.username, ua.email::text,
    pr.username, ur.email::text,
    (select count(*) from public.reports x
       where x.author_id = rp.author_id and x.status = 'open'),
    rp.resolution,
    rp.resolved_at,
    rp.target_type
  from public.reports rp
  left join public.recipes r  on r.id  = rp.recipe_id
  left join public.profiles pa on pa.id = rp.author_id
  left join auth.users ua      on ua.id = rp.author_id
  left join public.profiles pr on pr.id = rp.reporter_id
  left join auth.users ur      on ur.id = rp.reporter_id
  where p_status is null or p_status = 'all' or rp.status = p_status
  order by rp.created_at desc
  limit 200;
end;
$$;

revoke all on function public.admin_reports(text) from public, anon;
grant execute on function public.admin_reports(text) to authenticated;
