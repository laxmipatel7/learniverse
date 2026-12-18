create table public.universe_share_links (
  universe_id text primary key,
  owner_id uuid not null,
  share_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint universe_share_links_owner_universe_fk
    foreign key (owner_id, universe_id)
    references public.universes (owner_id, id)
    on delete cascade
);

create index universe_share_links_owner_idx
  on public.universe_share_links (owner_id, universe_id);

insert into public.universe_share_links (universe_id, owner_id)
select id, owner_id
from public.universes
where visibility = 'unlisted'
on conflict (universe_id) do nothing;

alter table public.universe_share_links enable row level security;
revoke all on table public.universe_share_links from public, anon, authenticated;
grant select on table public.universe_share_links to authenticated;

drop policy if exists "owners can read their universe share links" on public.universe_share_links;
create policy "owners can read their universe share links" on public.universe_share_links
for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.get_or_create_universe_share_token(universe_id_input text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  requesting_user uuid := auth.uid();
  result_token uuid;
begin
  if requesting_user is null then
    raise exception 'Share link unavailable.' using errcode = '42501';
  end if;

  insert into public.universe_share_links (universe_id, owner_id)
  select u.id, requesting_user
  from public.universes u
  where u.id = universe_id_input
    and u.owner_id = requesting_user
    and u.visibility = 'unlisted'
  on conflict (universe_id) do nothing;

  select share_link.share_token into result_token
  from public.universe_share_links share_link
  where share_link.universe_id = universe_id_input
    and share_link.owner_id = requesting_user
    and exists (
      select 1
      from public.universes u
      where u.id = share_link.universe_id
        and u.owner_id = requesting_user
        and u.visibility = 'unlisted'
    );

  if result_token is null then
    raise exception 'Share link unavailable.' using errcode = '42501';
  end if;

  return result_token;
end;
$$;

create or replace function public.regenerate_universe_share_token(universe_id_input text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  requesting_user uuid := auth.uid();
  result_token uuid;
begin
  if requesting_user is null then
    raise exception 'Share link unavailable.' using errcode = '42501';
  end if;

  insert into public.universe_share_links (universe_id, owner_id)
  select u.id, requesting_user
  from public.universes u
  where u.id = universe_id_input
    and u.owner_id = requesting_user
    and u.visibility = 'unlisted'
  on conflict (universe_id) do update
    set share_token = gen_random_uuid(),
        updated_at = now()
  returning share_token into result_token;

  if result_token is null then
    raise exception 'Share link unavailable.' using errcode = '42501';
  end if;

  return result_token;
end;
$$;

revoke all on function public.get_or_create_universe_share_token(text) from public, anon, authenticated;
grant execute on function public.get_or_create_universe_share_token(text) to authenticated;
revoke all on function public.regenerate_universe_share_token(text) from public, anon, authenticated;
grant execute on function public.regenerate_universe_share_token(text) to authenticated;

create or replace function public.get_shared_universe(share_token_input text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'universe', to_jsonb(u) - 'owner_id',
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
  join public.universe_share_links share_link
    on share_link.universe_id = u.id
   and share_link.owner_id = u.owner_id
  join public.profiles p on p.id = u.owner_id
  where u.visibility = 'unlisted'
    and share_link.share_token::text = share_token_input
  limit 1;
$$;

revoke all on function public.get_shared_universe(text) from public, anon, authenticated;
grant execute on function public.get_shared_universe(text) to service_role;

create or replace function public.invalidate_universe_share_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.visibility = 'unlisted' and new.visibility <> 'unlisted' then
    delete from public.universe_share_links
    where universe_id = new.id
      and owner_id = new.owner_id;
  end if;
  return new;
end;
$$;

revoke all on function public.invalidate_universe_share_link() from public, anon, authenticated;
drop trigger if exists universes_invalidate_share_link on public.universes;
create trigger universes_invalidate_share_link
after update of visibility on public.universes
for each row execute function public.invalidate_universe_share_link();

alter table public.universes drop column share_token;
