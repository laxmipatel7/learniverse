revoke select on table public.profiles from public, anon, authenticated;

grant select (
  id,
  username,
  display_name,
  bio,
  avatar_mark,
  avatar_path,
  avatar_color,
  public_profile,
  created_at,
  updated_at
)
on table public.profiles to anon, authenticated;

create or replace function public.get_own_profile_preferences()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select p.preferences
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke all on function public.get_own_profile_preferences() from public, anon, authenticated;
grant execute on function public.get_own_profile_preferences() to authenticated;
