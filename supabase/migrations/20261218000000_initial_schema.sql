create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_-]{2,32}$'),
  display_name text not null default 'Curious Explorer' check (char_length(display_name) between 2 and 60),
  bio text not null default '' check (char_length(bio) <= 500),
  avatar_mark text not null default 'CE',
  avatar_path text,
  avatar_color text not null default '#9e91b4',
  public_profile boolean not null default true,
  preferences jsonb not null default '{"defaultVisibility":"private","reducedMotion":false,"onboardingStatus":"new"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.universes (
  id text primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null default 'Personal Collections' check (char_length(category) between 1 and 80),
  theme_id text not null default 'deepfield',
  background_color text not null default '#050911',
  cover_image_path text,
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  allow_remix boolean not null default false,
  share_token uuid not null default gen_random_uuid() unique,
  remix_from jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id)
);

create table if not exists public.celestial_objects (
  id text primary key,
  universe_id text not null references public.universes (id) on delete cascade,
  parent_id text,
  type text not null check (type in ('star', 'planet', 'moon', 'ring', 'nebula')),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 2000),
  notes text not null default '' check (char_length(notes) <= 10000),
  color text not null default '#91b6d6',
  size numeric not null default 1 check (size > 0 and size <= 10),
  position jsonb not null default '{"x":0,"y":0,"z":0}'::jsonb,
  has_atmosphere boolean not null default false,
  image_path text,
  tags text[] not null default '{}',
  links text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (universe_id, id),
  constraint celestial_objects_parent_same_universe
    foreign key (universe_id, parent_id)
    references public.celestial_objects (universe_id, id)
    on delete cascade,
  constraint celestial_objects_not_own_parent check (parent_id is null or parent_id <> id)
);

create table if not exists public.library_items (
  id text primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  kind text not null check (kind in ('idea', 'note', 'memory', 'project', 'research', 'story', 'collection')),
  category text not null default 'Unsorted' check (char_length(category) <= 80),
  description text not null default '' check (char_length(description) <= 1000),
  content text not null default '' check (char_length(content) <= 20000),
  tags text[] not null default '{}',
  object_id text references public.celestial_objects (id) on delete set null,
  attachment_path text,
  links text[] not null default '{}',
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collections (
  id text not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  color text not null default '#91b6d6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

create table if not exists public.universe_collections (
  owner_id uuid not null,
  universe_id text not null,
  collection_id text not null,
  created_at timestamptz not null default now(),
  primary key (universe_id, collection_id),
  foreign key (owner_id, universe_id) references public.universes (owner_id, id) on delete cascade,
  foreign key (owner_id, collection_id) references public.collections (owner_id, id) on delete cascade
);

create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  universe_id text not null references public.universes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, universe_id)
);

create table if not exists public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  universe_id text not null references public.universes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, universe_id)
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);

create table if not exists public.migration_runs (
  user_id uuid not null references public.profiles (id) on delete cascade,
  source_key text not null,
  fingerprint text not null,
  migrated_at timestamptz not null default now(),
  primary key (user_id, source_key)
);

create table if not exists public.universe_visits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  universe_id text not null references public.universes (id) on delete cascade,
  visited_at timestamptz not null default now(),
  primary key (user_id, universe_id)
);

create index if not exists universes_owner_updated_idx on public.universes (owner_id, updated_at desc);
create index if not exists universes_public_updated_idx on public.universes (updated_at desc) where visibility = 'public';
create index if not exists universes_visibility_category_idx on public.universes (visibility, category);
create index if not exists celestial_objects_universe_idx on public.celestial_objects (universe_id);
create index if not exists celestial_objects_parent_idx on public.celestial_objects (parent_id) where parent_id is not null;
create index if not exists library_items_owner_updated_idx on public.library_items (owner_id, updated_at desc);
create index if not exists library_items_object_idx on public.library_items (object_id) where object_id is not null;
create index if not exists universe_collections_collection_idx on public.universe_collections (collection_id);
create index if not exists bookmarks_user_idx on public.bookmarks (user_id, created_at desc);
create index if not exists likes_universe_idx on public.likes (universe_id);
create index if not exists follows_following_idx on public.follows (following_id);
create index if not exists universe_visits_user_idx on public.universe_visits (user_id, visited_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
drop trigger if exists universes_set_updated_at on public.universes;
create trigger universes_set_updated_at before update on public.universes
for each row execute function public.set_updated_at();
drop trigger if exists celestial_objects_set_updated_at on public.celestial_objects;
create trigger celestial_objects_set_updated_at before update on public.celestial_objects
for each row execute function public.set_updated_at();
drop trigger if exists library_items_set_updated_at on public.library_items;
create trigger library_items_set_updated_at before update on public.library_items
for each row execute function public.set_updated_at();
drop trigger if exists collections_set_updated_at on public.collections;
create trigger collections_set_updated_at before update on public.collections
for each row execute function public.set_updated_at();

create or replace function public.validate_celestial_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_type text;
begin
  if new.parent_id is null then
    return new;
  end if;
  select type into parent_type
  from public.celestial_objects
  where universe_id = new.universe_id and id = new.parent_id;
  if parent_type is null then
    raise exception 'Parent object must exist in the same universe.' using errcode = '23503';
  end if;
  if new.type in ('moon', 'ring') and parent_type <> 'planet' then
    raise exception 'Moons and rings must orbit a planet.' using errcode = '23514';
  end if;
  if new.type in ('planet', 'nebula') and parent_type <> 'star' then
    raise exception 'Planets and nebulae must orbit a star.' using errcode = '23514';
  end if;
  if new.type = 'star' then
    raise exception 'A star cannot orbit another object.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists celestial_objects_validate_parent on public.celestial_objects;
create trigger celestial_objects_validate_parent
before insert or update of universe_id, parent_id, type on public.celestial_objects
for each row execute function public.validate_celestial_parent();

create or replace function public.validate_library_object_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.object_id is not null and not exists (
    select 1
    from public.celestial_objects o
    join public.universes u on u.id = o.universe_id
    where o.id = new.object_id and u.owner_id = new.owner_id
  ) then
    raise exception 'Library items can only attach to your own celestial objects.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists library_items_validate_object_owner on public.library_items;
create trigger library_items_validate_object_owner
before insert or update of owner_id, object_id on public.library_items
for each row execute function public.validate_library_object_owner();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_name text;
  safe_username text;
  display_name text;
begin
  display_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Curious Explorer');
  base_name := lower(regexp_replace(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(coalesce(new.email, ''), '@', 1), 'explorer'), '[^a-zA-Z0-9_-]+', '-', 'g'));
  safe_username := left(trim(both '-' from base_name), 20) || '-' || left(new.id::text, 8);

  insert into public.profiles (id, username, display_name)
  values (new.id, safe_username, left(display_name, 60))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.create_profile_for_new_user();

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
    'owner', jsonb_build_object('username', p.username, 'display_name', p.display_name)
  )
  from public.universes u
  join public.profiles p on p.id = u.owner_id
  where u.visibility = 'unlisted' and u.share_token::text = share_token_input
  limit 1;
$$;

create or replace function public.get_public_universe_like_counts(universe_ids_input text[])
returns table (universe_id text, like_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select l.universe_id, count(*)::bigint
  from public.likes l
  join public.universes u on u.id = l.universe_id
  where u.visibility = 'public'
    and l.universe_id = any(coalesce(universe_ids_input, array[]::text[]))
  group by l.universe_id;
$$;

create or replace function public.migrate_local_store(payload jsonb, fingerprint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  migration_user uuid := auth.uid();
  source_profile jsonb := coalesce(payload -> 'profile', '{}'::jsonb);
  imported_universes integer := 0;
  imported_objects integer := 0;
  imported_library integer := 0;
  item jsonb;
  object_item jsonb;
  target_id text;
begin
  if migration_user is null then
    raise exception 'Authentication is required to migrate local data.' using errcode = '28000';
  end if;
  if jsonb_typeof(payload) <> 'object' or length(fingerprint) < 16 then
    raise exception 'Migration payload or fingerprint is invalid.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.migration_runs
    where user_id = migration_user and source_key = 'learniverse-cosmos-v1'
  ) then
    return jsonb_build_object('status', 'already_migrated');
  end if;
  if exists (
    select 1
    from jsonb_array_elements(coalesce(payload -> 'universes', '[]'::jsonb)) u
    join public.universes existing on existing.id = u ->> 'id'
  ) or exists (
    select 1
    from jsonb_array_elements(coalesce(payload -> 'universes', '[]'::jsonb)) u
    cross join lateral jsonb_array_elements(coalesce(u.value -> 'objects', '[]'::jsonb)) o(value)
    join public.celestial_objects existing on existing.id = o.value ->> 'id'
  ) or exists (
    select 1
    from jsonb_array_elements(coalesce(payload -> 'library', '[]'::jsonb)) entry
    join public.library_items existing on existing.id = entry ->> 'id'
  ) then
    raise exception 'A record ID conflicts with existing cloud data. Local data was not imported.' using errcode = '23505';
  end if;

  update public.profiles
  set display_name = left(coalesce(nullif(source_profile ->> 'name', ''), display_name), 60),
      bio = left(coalesce(source_profile ->> 'bio', bio), 500),
      avatar_mark = coalesce(source_profile ->> 'avatar', avatar_mark),
      avatar_path = coalesce(nullif(source_profile ->> 'avatarPath', ''), avatar_path),
      avatar_color = coalesce(source_profile ->> 'avatarColor', avatar_color),
      public_profile = coalesce((source_profile ->> 'publicProfile')::boolean, public_profile),
      preferences = coalesce(payload -> 'preferences', preferences)
  where id = migration_user;

  for item in
    select value from jsonb_array_elements(coalesce(payload -> 'collections', '[]'::jsonb))
  loop
    insert into public.collections (id, owner_id, name, description, color)
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(item ->> 'name', ''), 'Imported collection'), 80),
      left(coalesce(item ->> 'description', ''), 500),
      coalesce(item ->> 'color', '#91b6d6')
    );
  end loop;

  for item in
    select value from jsonb_array_elements(coalesce(payload -> 'universes', '[]'::jsonb))
    where value ->> 'ownerId' = source_profile ->> 'id'
  loop
    insert into public.universes (
      id, owner_id, name, description, category, theme_id, background_color,
      cover_image_path, visibility, allow_remix, remix_from, created_at, updated_at
    )
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(item ->> 'name', ''), 'Imported universe'), 100),
      left(coalesce(item ->> 'description', ''), 2000),
      left(coalesce(nullif(item ->> 'category', ''), 'Personal Collections'), 80),
      coalesce(item ->> 'themeId', 'deepfield'),
      coalesce(item ->> 'backgroundColor', '#050911'),
      nullif(item ->> 'coverImagePath', ''),
      case when item ->> 'visibility' in ('private', 'unlisted', 'public') then item ->> 'visibility' else 'private' end,
      coalesce((item ->> 'allowRemix')::boolean, false),
      item -> 'remixFrom',
      coalesce((item ->> 'createdAt')::timestamptz, now()),
      coalesce((item ->> 'updatedAt')::timestamptz, now())
    );
    imported_universes := imported_universes + 1;

    for object_item in
      select value from jsonb_array_elements(coalesce(item -> 'objects', '[]'::jsonb))
    loop
      insert into public.celestial_objects (
        id, universe_id, parent_id, type, name, description, notes, color,
        size, position, has_atmosphere, image_path, tags, links, created_at, updated_at
      )
      values (
        object_item ->> 'id',
        item ->> 'id',
        null,
        case when object_item ->> 'type' in ('star', 'planet', 'moon', 'ring', 'nebula') then object_item ->> 'type' else 'planet' end,
        left(coalesce(nullif(object_item ->> 'name', ''), 'Imported object'), 80),
        left(coalesce(object_item ->> 'description', ''), 2000),
        left(coalesce(object_item ->> 'notes', ''), 10000),
        coalesce(object_item ->> 'color', '#91b6d6'),
        coalesce((object_item ->> 'size')::numeric, 1),
        coalesce(object_item -> 'position', '{"x":0,"y":0,"z":0}'::jsonb),
        coalesce((object_item ->> 'hasAtmosphere')::boolean, false),
        nullif(object_item ->> 'imagePath', ''),
        array(select jsonb_array_elements_text(coalesce(object_item -> 'tags', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(object_item -> 'links', '[]'::jsonb))),
        coalesce((object_item ->> 'createdAt')::timestamptz, now()),
        coalesce((object_item ->> 'updatedAt')::timestamptz, now())
      );
      imported_objects := imported_objects + 1;
    end loop;

    update public.celestial_objects o
    set parent_id = source_object.value ->> 'parentId'
    from jsonb_array_elements(coalesce(item -> 'objects', '[]'::jsonb)) source_object(value)
    where o.universe_id = item ->> 'id'
      and o.id = source_object.value ->> 'id'
      and nullif(source_object.value ->> 'parentId', '') is not null;

    for target_id in
      select jsonb_array_elements_text(coalesce(item -> 'collectionIds', '[]'::jsonb))
    loop
      insert into public.universe_collections (owner_id, universe_id, collection_id)
      select migration_user, item ->> 'id', c.id
      from public.collections c
      where c.id = target_id and c.owner_id = migration_user
      on conflict do nothing;
    end loop;
  end loop;

  for item in
    select value from jsonb_array_elements(coalesce(payload -> 'library', '[]'::jsonb))
  loop
    insert into public.library_items (
      id, owner_id, title, kind, category, description, content, tags,
      object_id, attachment_path, links, favorite, created_at, updated_at
    )
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(item ->> 'title', ''), 'Imported item'), 100),
      case when item ->> 'kind' in ('idea', 'note', 'memory', 'project', 'research', 'story', 'collection') then item ->> 'kind' else 'note' end,
      left(coalesce(item ->> 'category', 'Unsorted'), 80),
      left(coalesce(item ->> 'description', ''), 1000),
      left(coalesce(item ->> 'content', ''), 20000),
      array(select jsonb_array_elements_text(coalesce(item -> 'tags', '[]'::jsonb))),
      case when exists (select 1 from public.celestial_objects o join public.universes u on u.id = o.universe_id where o.id = item ->> 'objectId' and u.owner_id = migration_user) then item ->> 'objectId' else null end,
      nullif(item ->> 'attachmentPath', ''),
      array(select jsonb_array_elements_text(coalesce(item -> 'links', '[]'::jsonb))),
      coalesce((item ->> 'favorite')::boolean, false),
      coalesce((item ->> 'createdAt')::timestamptz, now()),
      coalesce((item ->> 'updatedAt')::timestamptz, now())
    );
    imported_library := imported_library + 1;
  end loop;

  insert into public.bookmarks (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(coalesce(payload -> 'bookmarks', '[]'::jsonb)) source(value)
  join public.universes u on u.id = source.value
  where u.owner_id = migration_user or u.visibility = 'public'
  on conflict do nothing;

  insert into public.likes (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(coalesce(payload -> 'likes', '[]'::jsonb)) source(value)
  join public.universes u on u.id = source.value
  where u.visibility = 'public'
  on conflict do nothing;

  insert into public.universe_visits (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(coalesce(payload -> 'recentlyViewed', '[]'::jsonb)) source(value)
  join public.universes u on u.id = source.value
  where u.owner_id = migration_user or u.visibility = 'public'
  on conflict (user_id, universe_id) do update set visited_at = now();

  insert into public.follows (follower_id, following_id)
  select migration_user, p.id
  from jsonb_array_elements_text(coalesce(payload -> 'follows', '[]'::jsonb)) source(value)
  join public.profiles p on p.id::text = source.value
  where p.id <> migration_user
  on conflict do nothing;

  insert into public.migration_runs (user_id, source_key, fingerprint)
  values (migration_user, 'learniverse-cosmos-v1', fingerprint);

  return jsonb_build_object(
    'status', 'migrated',
    'universes', imported_universes,
    'objects', imported_objects,
    'libraryItems', imported_library
  );
end;
$$;

alter table public.profiles enable row level security;
alter table public.universes enable row level security;
alter table public.celestial_objects enable row level security;
alter table public.library_items enable row level security;
alter table public.bookmarks enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.collections enable row level security;
alter table public.universe_collections enable row level security;
alter table public.migration_runs enable row level security;
alter table public.universe_visits enable row level security;

grant select on public.profiles, public.universes, public.celestial_objects to anon;
grant select, insert, update, delete on
  public.profiles,
  public.universes,
  public.celestial_objects,
  public.library_items,
  public.bookmarks,
  public.likes,
  public.follows,
  public.collections,
  public.universe_collections,
  public.universe_visits
to authenticated;
grant select on public.migration_runs to authenticated;

drop policy if exists "profiles are visible to their owner or public" on public.profiles;
create policy "profiles are visible to their owner or public" on public.profiles
for select using (id = (select auth.uid()) or public_profile);
drop policy if exists "profiles can be inserted by their owner" on public.profiles;
create policy "profiles can be inserted by their owner" on public.profiles
for insert with check (id = (select auth.uid()));
drop policy if exists "profiles can be updated by their owner" on public.profiles;
create policy "profiles can be updated by their owner" on public.profiles
for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "universes are visible to owners and the public" on public.universes;
create policy "universes are visible to owners and the public" on public.universes
for select using (owner_id = (select auth.uid()) or visibility = 'public');
drop policy if exists "owners create universes" on public.universes;
create policy "owners create universes" on public.universes
for insert with check (owner_id = (select auth.uid()));
drop policy if exists "owners update universes" on public.universes;
create policy "owners update universes" on public.universes
for update using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "owners delete universes" on public.universes;
create policy "owners delete universes" on public.universes
for delete using (owner_id = (select auth.uid()));

drop policy if exists "objects follow universe visibility" on public.celestial_objects;
create policy "objects follow universe visibility" on public.celestial_objects
for select using (
  exists (
    select 1 from public.universes u
    where u.id = universe_id
      and (u.owner_id = (select auth.uid()) or u.visibility = 'public')
  )
);
drop policy if exists "owners manage celestial objects" on public.celestial_objects;
create policy "owners manage celestial objects" on public.celestial_objects
for all using (
  exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = (select auth.uid()))
) with check (
  exists (select 1 from public.universes u where u.id = universe_id and u.owner_id = (select auth.uid()))
);

drop policy if exists "owners manage library items" on public.library_items;
create policy "owners manage library items" on public.library_items
for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "users manage their bookmarks" on public.bookmarks;
create policy "users manage their bookmarks" on public.bookmarks
for all using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.universes u where u.id = universe_id and (u.visibility = 'public' or u.owner_id = user_id))
);
drop policy if exists "users manage their likes" on public.likes;
create policy "users manage their likes" on public.likes
for all using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.universes u where u.id = universe_id and u.visibility = 'public')
);

drop policy if exists "users can view permitted follows" on public.follows;
create policy "users can view permitted follows" on public.follows
for select using (
  follower_id = (select auth.uid())
  or exists (select 1 from public.profiles p where p.id = following_id and p.public_profile)
);
drop policy if exists "users manage their follows" on public.follows;
create policy "users manage their follows" on public.follows
for insert with check (follower_id = (select auth.uid()) and following_id <> (select auth.uid()));
drop policy if exists "users remove their follows" on public.follows;
create policy "users remove their follows" on public.follows
for delete using (follower_id = (select auth.uid()));

drop policy if exists "owners manage collections" on public.collections;
create policy "owners manage collections" on public.collections
for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "owners manage collection memberships" on public.universe_collections;
create policy "owners manage collection memberships" on public.universe_collections
for all using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "users view their migration records" on public.migration_runs;
create policy "users view their migration records" on public.migration_runs
for select using (user_id = (select auth.uid()));
drop policy if exists "users manage their universe visits" on public.universe_visits;
create policy "users manage their universe visits" on public.universe_visits
for all using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.universes u where u.id = universe_id and (u.owner_id = user_id or u.visibility = 'public'))
);

revoke all on function public.get_shared_universe(text) from public;
grant execute on function public.get_shared_universe(text) to anon, authenticated;
revoke all on function public.get_public_universe_like_counts(text[]) from public;
grant execute on function public.get_public_universe_like_counts(text[]) to anon, authenticated;
revoke all on function public.migrate_local_store(jsonb, text) from public;
grant execute on function public.migrate_local_store(jsonb, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'universe-media',
  'universe-media',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

grant select, insert, update, delete on storage.objects to authenticated;
grant select on storage.objects to anon;

drop policy if exists "owners upload universe media" on storage.objects;
create policy "owners upload universe media" on storage.objects
for insert to authenticated with check (
  bucket_id = 'universe-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "owners and public universe visitors read media" on storage.objects;
create policy "owners and public universe visitors read media" on storage.objects
for select to authenticated using (
  bucket_id = 'universe-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.universes u
      where u.owner_id::text = (storage.foldername(name))[1]
        and u.id = (storage.foldername(name))[2]
        and u.visibility = 'public'
    )
    or exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(name))[1]
        and p.avatar_path = name
        and p.public_profile
    )
  )
);
drop policy if exists "anonymous visitors read public universe media" on storage.objects;
create policy "anonymous visitors read public universe media" on storage.objects
for select to anon using (
  bucket_id = 'universe-media'
  and (
    exists (
      select 1 from public.universes u
      where u.owner_id::text = (storage.foldername(name))[1]
        and u.id = (storage.foldername(name))[2]
        and u.visibility = 'public'
    )
    or exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(name))[1]
        and p.avatar_path = name
        and p.public_profile
    )
  )
);
drop policy if exists "owners update universe media" on storage.objects;
create policy "owners update universe media" on storage.objects
for update to authenticated using (
  bucket_id = 'universe-media' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'universe-media' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "owners delete universe media" on storage.objects;
create policy "owners delete universe media" on storage.objects
for delete to authenticated using (
  bucket_id = 'universe-media' and (storage.foldername(name))[1] = (select auth.uid())::text
);
