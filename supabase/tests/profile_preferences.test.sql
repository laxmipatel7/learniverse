begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    'e0a80123-4567-489a-8abc-123456789abc',
    'authenticated',
    'authenticated',
    'profile-owner@example.test',
    'not-a-real-password',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"username":"profile-owner","display_name":"Profile Owner"}'::jsonb,
    now(),
    now()
  ),
  (
    'f0a80123-4567-489a-8abc-123456789abc',
    'authenticated',
    'authenticated',
    'profile-other@example.test',
    'not-a-real-password',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"username":"profile-other","display_name":"Profile Other"}'::jsonb,
    now(),
    now()
  );

update public.profiles
set preferences = '{"defaultVisibility":"unlisted","reducedMotion":true,"onboardingStatus":"completed"}'::jsonb
where id = 'e0a80123-4567-489a-8abc-123456789abc';
update public.profiles
set preferences = '{"defaultVisibility":"public","reducedMotion":false,"onboardingStatus":"new"}'::jsonb
where id = 'f0a80123-4567-489a-8abc-123456789abc';
update public.profiles
set public_profile = false
where id = 'f0a80123-4567-489a-8abc-123456789abc';

set local role anon;
select extensions.ok(
  not has_table_privilege('anon', 'public.profiles', 'select'),
  'anonymous users do not have table-wide profile read access'
);
select extensions.ok(
  has_column_privilege('anon', 'public.profiles', 'username', 'select'),
  'anonymous users retain access to public profile fields'
);
select extensions.ok(
  not has_column_privilege('anon', 'public.profiles', 'preferences', 'select'),
  'anonymous users cannot select profile preferences'
);
select extensions.is(
  (select display_name from public.profiles where id = 'e0a80123-4567-489a-8abc-123456789abc'),
  'Profile Owner',
  'public creator discovery can read an allowed profile field'
);
select extensions.is(
  (select count(*) from public.profiles where id = 'f0a80123-4567-489a-8abc-123456789abc'),
  0::bigint,
  'anonymous users cannot read a private profile'
);
select extensions.throws_ok(
  $$select preferences from public.profiles where id = 'e0a80123-4567-489a-8abc-123456789abc'$$,
  '42501',
  'permission denied for table profiles',
  'anonymous users cannot query private preferences directly'
);
select extensions.ok(
  not has_function_privilege('anon', 'public.get_own_profile_preferences()', 'execute'),
  'anonymous users cannot call the owner preferences function'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'f0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
set local role authenticated;
select extensions.ok(
  not has_column_privilege('authenticated', 'public.profiles', 'preferences', 'select'),
  'authenticated users cannot select preferences from profile rows'
);
select extensions.throws_ok(
  $$
    insert into public.profiles (id, username, display_name, preferences)
    values (
      'e0a80123-4567-489a-8abc-123456789abc',
      'profile-owner',
      'Profile Owner',
      '{"defaultVisibility":"private"}'::jsonb
    )
    on conflict (id) do update set preferences = excluded.preferences
  $$,
  '42501',
  'permission denied for table profiles',
  'profile preferences cannot be written through an upsert that reads the protected column'
);
select extensions.is(
  public.get_own_profile_preferences() ->> 'defaultVisibility',
  'public',
  'the owner preferences function returns only the signed-in user preferences'
);
select extensions.throws_ok(
  $$select preferences from public.profiles where id = 'e0a80123-4567-489a-8abc-123456789abc'$$,
  '42501',
  'permission denied for table profiles',
  'authenticated users cannot query another profile preferences directly'
);
select extensions.is(
  (with changed as (
    update public.profiles
    set preferences = '{"defaultVisibility":"public"}'::jsonb
    where id = 'e0a80123-4567-489a-8abc-123456789abc'
    returning id
  ) select count(*) from changed),
  0::bigint,
  'authenticated users cannot update another profile preferences'
);

do $$
begin
  perform set_config('request.jwt.claim.sub', 'e0a80123-4567-489a-8abc-123456789abc', true);
end;
$$;
select extensions.is(
  public.get_own_profile_preferences() ->> 'defaultVisibility',
  'unlisted',
  'another user preferences remain unchanged'
);
select extensions.is(
  (with changed as (
    update public.profiles
    set preferences = '{"defaultVisibility":"private","reducedMotion":false,"onboardingStatus":"new"}'::jsonb
    where id = 'e0a80123-4567-489a-8abc-123456789abc'
    returning id
  ) select count(*) from changed),
  1::bigint,
  'profile owners can still update their own preferences'
);
select extensions.is(
  public.get_own_profile_preferences() ->> 'defaultVisibility',
  'private',
  'the owner can read back updated preferences'
);

select * from extensions.finish();
rollback;
