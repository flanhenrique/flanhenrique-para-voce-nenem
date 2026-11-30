create schema nenem_private;
revoke all on schema nenem_private from public, anon, authenticated;
grant usage on schema nenem_private to authenticated;

create table nenem_private.panel_admins (
  email text primary key check (email = lower(email))
);
revoke all on nenem_private.panel_admins from public, anon, authenticated;

create function nenem_private.is_panel_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users as u
    join nenem_private.panel_admins as a on a.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke execute on function nenem_private.is_panel_admin() from public, anon, authenticated;
grant execute on function nenem_private.is_panel_admin() to authenticated;

create table public.game_activity (
  id uuid primary key,
  visitor_id uuid not null,
  visit_id uuid not null,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 32),
  event_type text not null check (event_type in (
    'visit_started', 'garden_started', 'heart_collected', 'letter_opened', 'map_opened',
    'phase_started', 'phase_completed', 'memory_opened', 'video_played', 'album_created', 'time_checkpoint'
  )),
  item text not null default '' check (char_length(item) <= 120),
  visible_seconds integer not null check (visible_seconds between 0 and 86400),
  recorded_at timestamptz not null default now()
);
create index game_activity_recorded_at_idx on public.game_activity (recorded_at desc, id desc);
alter table public.game_activity enable row level security;
revoke all on public.game_activity from public, anon, authenticated;
grant insert (id, visitor_id, visit_id, nickname, event_type, item, visible_seconds)
  on public.game_activity to anon, authenticated;
grant select on public.game_activity to authenticated;
create policy write_game_activity on public.game_activity for insert to anon, authenticated with check (true);
create policy read_game_activity on public.game_activity for select to authenticated
  using ((select nenem_private.is_panel_admin()));
