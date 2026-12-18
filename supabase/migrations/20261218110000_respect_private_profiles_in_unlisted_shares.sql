create or replace function public.get_shared_universe(share_token_input text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'universe', to_jsonb(u) - 'share_token' - 'owner_id',
    'objects', coalesce((
      select jsonb_agg(to_jsonb(o) order by o.created_at, o.id)
      from public.celestial_objects o
      where o.universe_id = u.id
    ), '[]'::jsonb),
    'owner', case
      when p.public_profile then jsonb_build_object(
        'username', p.username,
        'display_name', p.display_name
      )
      else jsonb_build_object(
        'username', null,
        'display_name', 'Learniverse Creator'
      )
    end
  )
  from public.universes u
  join public.profiles p on p.id = u.owner_id
  where u.visibility = 'unlisted'
    and u.share_token::text = share_token_input
  limit 1;
$$;

revoke all on function public.get_shared_universe(text) from public;
grant execute on function public.get_shared_universe(text) to anon, authenticated;

drop policy if exists "users can view permitted follows" on public.follows;
create policy "users can view permitted follows" on public.follows
for select using (
  follower_id = (select auth.uid())
  or exists (
    select 1
    from public.profiles follower
    join public.profiles following on following.id = follows.following_id
    where follower.id = follows.follower_id
      and follower.public_profile
      and following.public_profile
  )
);
