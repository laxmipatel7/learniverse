-- Non-destructive hardening migration. Preserves all existing production data.
-- 1. Ensure follows can only target public profiles (matching read privacy & UI rules).
drop policy if exists "users manage their follows" on public.follows;
create policy "users manage their follows" on public.follows
for insert with check (
  follower_id = (select auth.uid())
  and following_id <> (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = following_id
      and p.public_profile
  )
);

-- 2. Helper functions for safe parsing during local-store migration.
create or replace function public.safe_owned_media_path(path_input text, owner_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when path_input is null or path_input = '' then null
    when length(path_input) > 512 then null
    when path_input ~ '[:?#\\]' then null
    when path_input ~ '(^|/)\.\.?(/|$)' then null
    when split_part(path_input, '/', 1) <> owner_id::text then null
    when path_input ~* '\.(jpg|png|webp|gif|avif)$' then path_input
    else null
  end;
$$;

create or replace function public.safe_timestamptz(value_input text)
returns timestamptz
language plpgsql
immutable
set search_path = ''
as $$
begin
  if value_input is null or trim(value_input) = '' then
    return now();
  end if;
  return value_input::timestamptz;
exception when others then
  return now();
end;
$$;

create or replace function public.safe_object_size(value_input text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  parsed numeric;
begin
  if value_input is null or trim(value_input) = '' then
    return 1;
  end if;
  parsed := value_input::numeric;
  if parsed > 0 and parsed <= 10 then
    return parsed;
  end if;
  return 1;
exception when others then
  return 1;
end;
$$;

revoke all on function public.safe_owned_media_path(text, uuid) from public, anon, authenticated;
revoke all on function public.safe_timestamptz(text) from public, anon, authenticated;
revoke all on function public.safe_object_size(text) from public, anon, authenticated;

-- 3. Hardened migrate_local_store RPC:
--    - validates storage path ownership prefixes
--    - guards jsonb array/object types and malformed numbers/timestamps
--    - handles missing source profile id safely
--    - ensures allow_remix is false for non-public universes
--    - ensures migrated follows only target public profiles
create or replace function public.migrate_local_store(payload jsonb, fingerprint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  migration_user uuid := auth.uid();
  source_profile jsonb := case when jsonb_typeof(payload -> 'profile') = 'object' then payload -> 'profile' else '{}'::jsonb end;
  source_profile_id text := nullif(source_profile ->> 'id', '');
  raw_universes jsonb := case when jsonb_typeof(payload -> 'universes') = 'array' then payload -> 'universes' else '[]'::jsonb end;
  raw_collections jsonb := case when jsonb_typeof(payload -> 'collections') = 'array' then payload -> 'collections' else '[]'::jsonb end;
  raw_library jsonb := case when jsonb_typeof(payload -> 'library') = 'array' then payload -> 'library' else '[]'::jsonb end;
  raw_bookmarks jsonb := case when jsonb_typeof(payload -> 'bookmarks') = 'array' then payload -> 'bookmarks' else '[]'::jsonb end;
  raw_likes jsonb := case when jsonb_typeof(payload -> 'likes') = 'array' then payload -> 'likes' else '[]'::jsonb end;
  raw_recent jsonb := case when jsonb_typeof(payload -> 'recentlyViewed') = 'array' then payload -> 'recentlyViewed' else '[]'::jsonb end;
  raw_follows jsonb := case when jsonb_typeof(payload -> 'follows') = 'array' then payload -> 'follows' else '[]'::jsonb end;
  imported_universes integer := 0;
  imported_objects integer := 0;
  imported_library integer := 0;
  item jsonb;
  object_item jsonb;
  target_id text;
  item_visibility text;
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
    from jsonb_array_elements(raw_universes) u
    join public.universes existing on existing.id = u ->> 'id'
  ) or exists (
    select 1
    from jsonb_array_elements(raw_universes) u
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(u.value -> 'objects') = 'array' then u.value -> 'objects' else '[]'::jsonb end
    ) o(value)
    join public.celestial_objects existing on existing.id = o.value ->> 'id'
  ) or exists (
    select 1
    from jsonb_array_elements(raw_library) entry
    join public.library_items existing on existing.id = entry ->> 'id'
  ) then
    raise exception 'A record ID conflicts with existing cloud data. Local data was not imported.' using errcode = '23505';
  end if;

  update public.profiles
  set display_name = left(coalesce(nullif(trim(source_profile ->> 'name'), ''), display_name), 60),
      bio = left(coalesce(source_profile ->> 'bio', bio), 500),
      avatar_mark = coalesce(nullif(source_profile ->> 'avatar', ''), avatar_mark),
      avatar_path = coalesce(public.safe_owned_media_path(source_profile ->> 'avatarPath', migration_user), avatar_path),
      avatar_color = coalesce(nullif(source_profile ->> 'avatarColor', ''), avatar_color),
      public_profile = coalesce(
        case when jsonb_typeof(source_profile -> 'publicProfile') = 'boolean' then (source_profile ->> 'publicProfile')::boolean else null end,
        public_profile
      ),
      preferences = case
        when jsonb_typeof(payload -> 'preferences') = 'object' then payload -> 'preferences'
        else preferences
      end
  where id = migration_user;

  for item in
    select value from jsonb_array_elements(raw_collections)
    where jsonb_typeof(value) = 'object' and nullif(value ->> 'id', '') is not null
  loop
    insert into public.collections (id, owner_id, name, description, color)
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(trim(item ->> 'name'), ''), 'Imported collection'), 80),
      left(coalesce(item ->> 'description', ''), 500),
      coalesce(nullif(item ->> 'color', ''), '#91b6d6')
    )
    on conflict (owner_id, id) do nothing;
  end loop;

  for item in
    select value from jsonb_array_elements(raw_universes)
    where jsonb_typeof(value) = 'object'
      and nullif(value ->> 'id', '') is not null
      and (
        source_profile_id is null
        or nullif(value ->> 'ownerId', '') is null
        or value ->> 'ownerId' = source_profile_id
      )
  loop
    item_visibility := case
      when item ->> 'visibility' in ('private', 'unlisted', 'public') then item ->> 'visibility'
      else 'private'
    end;

    insert into public.universes (
      id, owner_id, name, description, category, theme_id, background_color,
      cover_image_path, visibility, allow_remix, remix_from, created_at, updated_at
    )
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(trim(item ->> 'name'), ''), 'Imported universe'), 100),
      left(coalesce(item ->> 'description', ''), 2000),
      left(coalesce(nullif(trim(item ->> 'category'), ''), 'Personal Collections'), 80),
      coalesce(nullif(item ->> 'themeId', ''), 'deepfield'),
      coalesce(nullif(item ->> 'backgroundColor', ''), '#050911'),
      public.safe_owned_media_path(item ->> 'coverImagePath', migration_user),
      item_visibility,
      item_visibility = 'public' and case when jsonb_typeof(item -> 'allowRemix') = 'boolean' then (item ->> 'allowRemix')::boolean else false end,
      case when jsonb_typeof(item -> 'remixFrom') = 'object' then item -> 'remixFrom' else null end,
      public.safe_timestamptz(item ->> 'createdAt'),
      public.safe_timestamptz(item ->> 'updatedAt')
    );
    imported_universes := imported_universes + 1;

    for object_item in
      select value from jsonb_array_elements(
        case when jsonb_typeof(item -> 'objects') = 'array' then item -> 'objects' else '[]'::jsonb end
      )
      where jsonb_typeof(value) = 'object' and nullif(value ->> 'id', '') is not null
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
        left(coalesce(nullif(trim(object_item ->> 'name'), ''), 'Imported object'), 80),
        left(coalesce(object_item ->> 'description', ''), 2000),
        left(coalesce(object_item ->> 'notes', ''), 10000),
        coalesce(nullif(object_item ->> 'color', ''), '#91b6d6'),
        public.safe_object_size(object_item ->> 'size'),
        case when jsonb_typeof(object_item -> 'position') = 'object' then object_item -> 'position' else '{"x":0,"y":0,"z":0}'::jsonb end,
        case when jsonb_typeof(object_item -> 'hasAtmosphere') = 'boolean' then (object_item ->> 'hasAtmosphere')::boolean else false end,
        public.safe_owned_media_path(object_item ->> 'imagePath', migration_user),
        array(
          select jsonb_array_elements_text(
            case when jsonb_typeof(object_item -> 'tags') = 'array' then object_item -> 'tags' else '[]'::jsonb end
          )
        ),
        array(
          select jsonb_array_elements_text(
            case when jsonb_typeof(object_item -> 'links') = 'array' then object_item -> 'links' else '[]'::jsonb end
          )
        ),
        public.safe_timestamptz(object_item ->> 'createdAt'),
        public.safe_timestamptz(object_item ->> 'updatedAt')
      );
      imported_objects := imported_objects + 1;
    end loop;

    update public.celestial_objects o
    set parent_id = source_object.value ->> 'parentId'
    from jsonb_array_elements(
      case when jsonb_typeof(item -> 'objects') = 'array' then item -> 'objects' else '[]'::jsonb end
    ) source_object(value)
    where o.universe_id = item ->> 'id'
      and o.id = source_object.value ->> 'id'
      and nullif(source_object.value ->> 'parentId', '') is not null
      and exists (
        select 1 from public.celestial_objects parent_obj
        where parent_obj.universe_id = item ->> 'id'
          and parent_obj.id = source_object.value ->> 'parentId'
      );

    for target_id in
      select jsonb_array_elements_text(
        case when jsonb_typeof(item -> 'collectionIds') = 'array' then item -> 'collectionIds' else '[]'::jsonb end
      )
    loop
      insert into public.universe_collections (owner_id, universe_id, collection_id)
      select migration_user, item ->> 'id', c.id
      from public.collections c
      where c.id = target_id and c.owner_id = migration_user
      on conflict do nothing;
    end loop;
  end loop;

  for item in
    select value from jsonb_array_elements(raw_library)
    where jsonb_typeof(value) = 'object' and nullif(value ->> 'id', '') is not null
  loop
    insert into public.library_items (
      id, owner_id, title, kind, category, description, content, tags,
      object_id, attachment_path, links, favorite, created_at, updated_at
    )
    values (
      item ->> 'id',
      migration_user,
      left(coalesce(nullif(trim(item ->> 'title'), ''), 'Imported item'), 100),
      case when item ->> 'kind' in ('idea', 'note', 'memory', 'project', 'research', 'story', 'collection') then item ->> 'kind' else 'note' end,
      left(coalesce(item ->> 'category', 'Unsorted'), 80),
      left(coalesce(item ->> 'description', ''), 1000),
      left(coalesce(item ->> 'content', ''), 20000),
      array(
        select jsonb_array_elements_text(
          case when jsonb_typeof(item -> 'tags') = 'array' then item -> 'tags' else '[]'::jsonb end
        )
      ),
      case when exists (
        select 1 from public.celestial_objects o
        join public.universes u on u.id = o.universe_id
        where o.id = item ->> 'objectId' and u.owner_id = migration_user
      ) then item ->> 'objectId' else null end,
      public.safe_owned_media_path(item ->> 'attachmentPath', migration_user),
      array(
        select jsonb_array_elements_text(
          case when jsonb_typeof(item -> 'links') = 'array' then item -> 'links' else '[]'::jsonb end
        )
      ),
      case when jsonb_typeof(item -> 'favorite') = 'boolean' then (item ->> 'favorite')::boolean else false end,
      public.safe_timestamptz(item ->> 'createdAt'),
      public.safe_timestamptz(item ->> 'updatedAt')
    );
    imported_library := imported_library + 1;
  end loop;

  insert into public.bookmarks (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(raw_bookmarks) source(value)
  join public.universes u on u.id = source.value
  where u.owner_id = migration_user or u.visibility = 'public'
  on conflict do nothing;

  insert into public.likes (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(raw_likes) source(value)
  join public.universes u on u.id = source.value
  where u.visibility = 'public'
  on conflict do nothing;

  insert into public.universe_visits (user_id, universe_id)
  select migration_user, source.value
  from jsonb_array_elements_text(raw_recent) source(value)
  join public.universes u on u.id = source.value
  where u.owner_id = migration_user or u.visibility = 'public'
  on conflict (user_id, universe_id) do update set visited_at = now();

  insert into public.follows (follower_id, following_id)
  select migration_user, p.id
  from jsonb_array_elements_text(raw_follows) source(value)
  join public.profiles p on p.id::text = source.value
  where p.id <> migration_user
    and p.public_profile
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

revoke all on function public.migrate_local_store(jsonb, text) from public;
grant execute on function public.migrate_local_store(jsonb, text) to authenticated;
