drop policy if exists "owners and public universe visitors read media" on storage.objects;
create policy "owners and public universe visitors read media" on storage.objects
for select to authenticated using (
  bucket_id = 'universe-media'
  and (
    (storage.foldername(objects.name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.universes u
      where u.owner_id::text = (storage.foldername(objects.name))[1]
        and u.id = (storage.foldername(objects.name))[2]
        and u.visibility = 'public'
    )
    or exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(objects.name))[1]
        and p.avatar_path = objects.name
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
      where u.owner_id::text = (storage.foldername(objects.name))[1]
        and u.id = (storage.foldername(objects.name))[2]
        and u.visibility = 'public'
    )
    or exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(objects.name))[1]
        and p.avatar_path = objects.name
        and p.public_profile
    )
  )
);
