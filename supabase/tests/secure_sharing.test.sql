begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(21);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    'c0a80123-4567-489a-8abc-123456789abc',
    'authenticated',
    'authenticated',
    'sharing-owner@example.test',
    'not-a-real-password',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"username":"sharing-owner","display_name":"Sharing Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    'd0a80123-4567-489a-8abc-123456789abc',
    'authenticated',
    'authenticated',
    'sharing-other@example.test',
    'not-a-real-password',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"username":"sharing-other","display_name":"Sharing Other"}'::jsonb,
    now(),
    now()
  );

insert into public.universes (id, owner_id, name, visibility)
values
  ('sharing-public-test', 'c0a80123-4567-489a-8abc-123456789abc', 'Public Test', 'public'),
  ('sharing-unlisted-test', 'c0a80123-4567-489a-8abc-123456789abc', 'Unlisted Test', 'unlisted'),
  ('sharing-private-test', 'c0a80123-4567-489a-8abc-123456789abc', 'Private Test', 'private');

insert into public.celestial_objects (
  id, universe_id, type, name, image_path
) values (
  'sharing-unlisted-star',
  'sharing-unlisted-test',
  'star',
  'Unlisted Star',
  'c0a80123-4567-489a-8abc-123456789abc/sharing-unlisted-test/sharing-unlisted-star/object.webp'
);

insert into storage.objects (bucket_id, name)
values (
  'universe-media',
  'c0a80123-4567-489a-8abc-123456789abc/sharing-unlisted-test/cover.webp'
)
on conflict (bucket_id, name) do nothing;
insert into storage.objects (bucket_id, name)
values (
  'universe-media',
  'c0a80123-4567-489a-8abc-123456789abc/sharing-public-test/cover.webp'
)
on conflict (bucket_id, name) do nothing;

select extensions.ok(
  not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'universes'
      and column_name = 'share_token'
  ),
  'share tokens are not columns on discoverable universe rows'
);
select extensions.ok(
  not has_table_privilege('anon', 'public.universe_share_links', 'select'),
  'anonymous users have no table privilege for share links'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'c0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
set local role authenticated;
select extensions.ok(
  public.get_or_create_universe_share_token('sharing-unlisted-test')::text
    ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
  'owner can retrieve a UUID share token for an unlisted universe'
);
do $$
begin
  perform set_config(
    'learniverse.test_share_token',
    public.get_or_create_universe_share_token('sharing-unlisted-test')::text,
    true
  );
end;
$$;
select extensions.is(
  (select count(*) from public.universe_share_links where universe_id = 'sharing-unlisted-test'),
  1::bigint,
  'owner can read their own share-link row'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'd0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
select extensions.is(
  (select count(*) from public.universe_share_links where universe_id = 'sharing-unlisted-test'),
  0::bigint,
  'another authenticated user cannot enumerate the owner share-link row'
);
select extensions.throws_ok(
  $$select public.get_or_create_universe_share_token('sharing-unlisted-test')$$,
  '42501',
  'Share link unavailable.',
  'another authenticated user cannot retrieve the owner share token'
);
select extensions.is(
  (select count(*) from public.universes where id = 'sharing-private-test'),
  0::bigint,
  'another authenticated user cannot read a private universe'
);
select extensions.is(
  (select count(*) from storage.objects
   where bucket_id = 'universe-media'
     and name = 'c0a80123-4567-489a-8abc-123456789abc/sharing-unlisted-test/cover.webp'),
  0::bigint,
  'another authenticated user cannot read unlisted universe media directly'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
end;
$$;
set local role anon;
select extensions.is(
  (select count(*) from public.universes where id = 'sharing-public-test'),
  1::bigint,
  'anonymous users can discover public universes'
);
select extensions.is(
  (select count(*) from public.universes where id = 'sharing-private-test'),
  0::bigint,
  'anonymous users cannot read private universes'
);
select extensions.is(
  (select count(*) from public.universes where id = 'sharing-unlisted-test'),
  0::bigint,
  'anonymous discovery does not return unlisted universes'
);
select extensions.is(
  (select count(*) from storage.objects
   where bucket_id = 'universe-media'
     and name = 'c0a80123-4567-489a-8abc-123456789abc/sharing-public-test/cover.webp'),
  1::bigint,
  'anonymous users can read media belonging to public universes'
);
select extensions.ok(
  not has_function_privilege('anon', 'public.get_shared_universe(text)', 'execute'),
  'anonymous clients cannot call the internal shared-universe RPC directly'
);
select extensions.is(
  (select count(*) from storage.objects
   where bucket_id = 'universe-media'
     and name = 'c0a80123-4567-489a-8abc-123456789abc/sharing-unlisted-test/cover.webp'),
  0::bigint,
  'anonymous clients cannot read unlisted universe media directly from Storage'
);

set local role service_role;
select extensions.ok(
  public.get_shared_universe(current_setting('learniverse.test_share_token', true)) -> 'universe' ->> 'id'
    = 'sharing-unlisted-test',
  'the internal share path resolves a valid unlisted token'
);
select extensions.ok(
  not (
    public.get_shared_universe(current_setting('learniverse.test_share_token', true)) ? 'share_token'
    or public.get_shared_universe(current_setting('learniverse.test_share_token', true)) -> 'universe' ? 'share_token'
  ),
  'shared-universe responses do not include a share token'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'c0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
set local role authenticated;
select extensions.ok(
  public.regenerate_universe_share_token('sharing-unlisted-test')::text
    <> current_setting('learniverse.test_share_token', true),
  'owner can regenerate a token and invalidate the previous token'
);
do $$
begin
  perform set_config(
    'learniverse.test_rotated_share_token',
    public.get_or_create_universe_share_token('sharing-unlisted-test')::text,
    true
  );
end;
$$;
set local role service_role;
select extensions.is(
  public.get_shared_universe(current_setting('learniverse.test_share_token', true)),
  null::jsonb,
  'the previous token stops resolving after regeneration'
);
select extensions.ok(
  public.get_shared_universe(current_setting('learniverse.test_rotated_share_token', true)) -> 'universe' ->> 'id'
    = 'sharing-unlisted-test',
  'the regenerated token resolves the unlisted universe'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'c0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
set local role authenticated;
update public.universes
set visibility = 'public'
where id = 'sharing-unlisted-test';
select extensions.is(
  (select count(*) from public.universe_share_links where universe_id = 'sharing-unlisted-test'),
  0::bigint,
  'leaving unlisted visibility removes the owner share-link row'
);
set local role service_role;
select extensions.is(
  public.get_shared_universe(current_setting('learniverse.test_rotated_share_token', true)),
  null::jsonb,
  'a share token stops resolving when its universe is no longer unlisted'
);

select * from extensions.finish();
rollback;
