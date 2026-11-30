create function public.can_read_game_activity()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select nenem_private.is_panel_admin(); $$;
revoke execute on function public.can_read_game_activity() from public, anon, authenticated;
grant execute on function public.can_read_game_activity() to authenticated;
