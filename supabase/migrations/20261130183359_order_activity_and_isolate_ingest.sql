revoke select (id) on public.game_activity from anon;
alter table public.game_activity add column event_order integer not null default 0 check (event_order between 0 and 1000000);
grant insert (event_order) on public.game_activity to anon, authenticated;
