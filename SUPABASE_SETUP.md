# Supabase database foundation

This guide covers the versioned schema, secure sharing, and policy setup. The first three migrations are applied to the linked production project; the fourth migration below is pending and was not applied as part of this phase.

## What is already in the repository

The schema and sharing foundation is in four ordered migrations:

1. `supabase/migrations/20261218000000_initial_schema.sql` creates the existing workspace schema, indexes, constraints, RLS policies, profile-creation trigger, existing RPCs, and private `universe-media` bucket.
2. `supabase/migrations/20261218110000_respect_private_profiles_in_unlisted_shares.sql` hardens the existing unlisted-share RPC so a private creator profile does not reveal the creator's username or display name through a direct universe share.
3. `supabase/migrations/20261218112000_secure_share_links_and_unlisted_media.sql` moves share tokens into an owner-only table, replaces the public RPC with an internal one, and removes `universes.share_token`.
4. `supabase/migrations/20261218125500_restrict_profile_preferences.sql` revokes table-wide profile reads, grants only intended profile columns, and adds an authenticated owner-only preferences RPC without moving or deleting existing preference data.
The Edge Function at `supabase/functions/get-shared-universe/index.ts` is deployed separately; it is the only public endpoint that can resolve a share token and mint short-lived image URLs.

The first migration predates this phase and includes Auth and local-migration RPC definitions used by the existing application architecture. The linked production project is currently applied through migration `20261218112000`; review and apply the new profile-privacy migration separately.

## Tables and relationships

- `profiles.id` references `auth.users.id` and cascades when an Auth user is removed.
- `universes.owner_id` references `profiles.id`; universe IDs preserve the application's client-generated text IDs. `visibility` is constrained to `private`, `unlisted`, or `public`.
- `celestial_objects.universe_id` references a universe. A composite `(universe_id, parent_id)` foreign key keeps a moon/planet/etc. parent in the same universe; deleting a parent cascades through its descendants.
- `library_items.owner_id` references the owner profile. `object_id` optionally references a celestial object and is set to `NULL` if that object is removed; a trigger prevents attaching another owner's object.
- `collections` uses `(owner_id, id)` as its key. `universe_collections` joins a universe and collection only when both belong to the same owner.
- `bookmarks` and `likes` use `(user_id, universe_id)` keys. `follows` uses `(follower_id, following_id)` and prevents self-following.
- `universe_share_links` associates one private UUID token with an owned universe. Its owner-only read policy plus owner-checked RPCs are the only client access path; public universe rows no longer contain a token column. Remix attribution reuses the app's `remixFrom` metadata in `universes.remix_from` rather than adding a second competing relationship model.
- Supporting tables `migration_runs` and `universe_visits` are user-scoped.

Indexes support owner/update queries, public discovery, object hierarchy, library attachment lookup, collection membership, social lookup, and visit history. Foreign-key deletions cascade only for account-owned data or dependent join/child rows; library attachments are detached rather than deleted.

## RLS behavior

RLS is enabled on every application table in the initial migration:

| Table | Read access | Write access |
|---|---|---|
| `profiles` | Owner or public profile columns only; `preferences` is excluded from direct reads | Owner only |
| `universes` | Owner or `public`; `unlisted` is not discoverable by table query | Owner only |
| `celestial_objects` | Inherits owner/public universe visibility; unlisted access is only through the share RPC | Owner of the containing universe |
| `universe_share_links` | Owner only | No direct client writes; owner-only RPCs create and rotate links |
| `library_items`, `collections`, `universe_collections` | Owner only | Owner only |
| `bookmarks`, `likes` | Owning user only | Owning user; RLS also restricts valid target universes |
| `follows` | Follower, or the relationship when both profiles are public | Follower creates/removes their own follow |
| `migration_runs`, `universe_visits` | Owning user only | Visits are scoped to the owning user; migration records are written only by the existing migration RPC |

`get_or_create_universe_share_token(text)` and `regenerate_universe_share_token(text)` are `SECURITY DEFINER` functions that verify `auth.uid()` owns an unlisted universe. Their errors do not distinguish missing universes from non-owned ones. A visibility change away from `unlisted` deletes its share-link row. The internal `get_shared_universe(text)` RPC accepts a bearer token, only resolves active unlisted links, and is executable only by `service_role`; browser clients cannot call it directly. It omits the token and owner ID and redacts creator identity when the profile is private. The follow-read policy also avoids exposing relationship rows that include a private profile.

The fourth migration removes table-wide `SELECT` from `profiles` for `PUBLIC`, `anon`, and `authenticated`, then grants column-level reads only for profile fields used by discovery and profile display. `preferences` remains in place, preserving existing records, but is available to an authenticated owner through `get_own_profile_preferences()`; profile writes remain owner-scoped by the existing RLS policy.

Existing `share_token` values are intentionally **not** copied during the migration because public rows may have exposed them. Currently unlisted universes receive new tokens; their previous direct links stop working. Owners can copy a new link from the universe page or regenerate it, which invalidates the previous link.

The `universe-media` bucket remains private. Direct Storage policies still only allow owners and permitted public assets. The `get-shared-universe` Edge Function validates the bearer link through the internal database RPC, checks each cover/object media path belongs to that unlisted universe, and returns signed URLs that expire after five minutes. It does not sign library attachments; Cosmic Library items remain private even when attached to a celestial object. The Edge Function reads the platform's server-side `SUPABASE_SERVICE_ROLE_KEY`; that key must never be added to Vite variables or source.

RLS is enforced by PostgreSQL, not just by UI checks. Never add broad policies such as `USING (true)` or put a service-role key in the browser.

## Applying migrations

### Supabase CLI (recommended)

Install the Supabase CLI separately from the frontend dependencies. Initialize the local Supabase project configuration once if this repository does not yet have `supabase/config.toml`, then start the local stack and apply migrations:

```sh
supabase init
supabase start
supabase db reset
```

`supabase db reset` resets the **local** database and reapplies all local migration files in timestamp order. It is destructive to local database contents.

The public share endpoint intentionally disables JWT verification because its UUID link is the bearer credential. Deploy it only after the database migrations are applied:

```sh
supabase functions deploy get-shared-universe --no-verify-jwt
supabase secrets set LEARNIVERSE_ALLOWED_ORIGINS=https://your-app.example
```

Add the local development origin to the allowlist when testing locally. The function uses server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; never copy the service-role key into the frontend environment.

Run the database policy/RPC tests and Edge Function unit tests with:

```sh
supabase test db
node --test supabase/functions/get-shared-universe/security.test.mjs
node --test src/lib/workspaceBackup.test.mjs
```

For a disposable remote development project, link the CLI to that project and push the migrations:

```sh
supabase link --project-ref YOUR_DISPOSABLE_PROJECT_REF
supabase db push
```

Do not run commands against production as part of setup or testing. Review the target project and migration list before applying anything remotely.

### Supabase Dashboard SQL Editor

For a manual disposable-project setup, open that project's SQL Editor and run migration files in timestamp order, from the first line to the last. Do not re-run the initial migration against an existing project as a substitute for tracking migration history; apply only migration files not yet applied. Keep a record of what was applied.

No credentials are required in these SQL files. The app's `.env.example` contains placeholders for the frontend project URL and publishable/anon key only. Do not create or commit a real `.env` file for this database-foundation phase.

## Verifying RLS

Use the SQL Editor for policy inventory only. SQL Editor sessions commonly run with elevated privileges and do **not** prove what an anonymous or signed-in client can access.

Check that RLS is enabled:

```sql
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;
```

Inspect policies and function grants:

```sql
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

select routine_schema, routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in ('get_shared_universe', 'get_public_universe_like_counts', 'migrate_local_store')
order by routine_name, grantee, privilege_type;
```

Then test using the Supabase client/API and separate anonymous, User A, and User B sessions:

1. User A creates private, unlisted, and public universes plus child objects and a private library entry.
2. Anonymous and User B can discover the public universe, but not the private or unlisted universe through `universes`/`celestial_objects` table queries.
3. User B cannot select, insert, update, or delete User A's private universe, objects, library entries, collections, bookmarks, or private profile fields.
4. Only the owner can call the token retrieval/regeneration RPCs; an authenticated user B cannot read A's token row, and anonymous users cannot enumerate share links.
5. The Edge Function resolves a valid unlisted link, returns no token or storage paths, and provides short-lived signed URLs only for that universe's cover/object media. Invalid tokens and private-universe IDs return the same generic response.
6. Try cross-owner collection membership, library-object attachment, like/bookmark targets, and direct Storage paths. Each unauthorized mutation/read must fail or affect zero rows.

Record and review both policy errors and zero-row results. Do not treat successful SQL Editor queries as an RLS test.

Run the local database policy tests after starting the local Supabase stack:

```sh
supabase test db
```

The share-function's token and media-path validation helpers also have standalone Node tests:

```sh
node --test supabase/functions/get-shared-universe/security.test.mjs
```

The Node tests do not replace the database/RLS tests or a deployed Edge Function test.

## Safely resetting development data

- For the local Supabase stack, confirm `supabase status` points to local endpoints, then use `supabase db reset`. This deletes local database contents and reapplies migrations. It does not clear browser `localStorage` unless separately cleared.
- To reset a remote database, use only a clearly disposable development project and its Supabase dashboard reset workflow after confirming the project reference and taking any needed backup. A remote reset is destructive.
- Never run `DROP SCHEMA`, broad `TRUNCATE`, or reset commands on a shared or production project. There is no application migration that deletes user data as a reset shortcut.

## Not yet verified / manual setup still required

- Apply migration `20261218125500` to the linked project after review; it remains pending.
- Run the pgTAP tests against a local Supabase stack and verify profile column permissions and owner RPC behavior.
- Verify RLS with separate signed-in identities and exercise the full Auth/cloud-sync flows.
- Verify the deployed application origin against the Edge Function CORS allowlist.

## Validation performed

- Static review of the profile grants and owner-only preferences function.
- `npm run build` and `npm run lint` — passed; existing chunk-size and lint warnings remain.
- `node --test supabase/functions/get-shared-universe/security.test.mjs src/lib/workspaceBackup.test.mjs` — passed (6 tests).
- pgTAP tests were not executed because the local Supabase stack cannot start without Docker or Podman. No production migration was executed.
