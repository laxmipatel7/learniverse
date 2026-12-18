# Database and Supabase

This guide documents the Supabase implementation present in the repository. Review the ordered SQL files in supabase/migrations/ as the source of truth before changing the schema.

## Services

- **PostgreSQL:** relational workspace data.
- **Supabase Auth:** account identity and browser session.
- **Supabase Storage:** private universe-media bucket.
- **Row Level Security:** owner/public visibility boundaries.
- **RPCs:** profile preferences, local migration, and share-link operations.
- **Edge Function:** secure unlisted-universe payload resolution.

## Schema overview

| Table | Purpose |
|---|---|
| profiles | One profile row associated with an Auth user; public profile fields and owner preferences |
| universes | Universe metadata, owner, visibility, remix metadata |
| universe_share_links | Owner-scoped bearer share tokens, separate from public universe rows |
| celestial_objects | Objects belonging to a universe, with same-universe parent relationships |
| library_items | User-owned library content; optional celestial-object attachment |
| collections | User-owned collections |
| universe_collections | Join records between universes and collections |
| bookmarks | User-to-universe bookmark relationship |
| likes | User-to-universe like relationship |
| follows | Follower/following relationship |
| migration_runs | Idempotency/source record for local workspace migration |
| universe_visits | User-scoped recently viewed activity |

Important relationships:
- profiles.id references auth.users.id.
- universes.owner_id references profiles.id.
- celestial_objects.universe_id references universes; composite parent constraints keep parent objects in the same universe.
- library_items.object_id may reference a celestial object; validation prevents attaching another owner's object.
- Collections and join rows are owner-scoped.
- Social records use user-scoped composite keys.

## Migration history

Apply files in timestamp order:

1. 20261218000000_initial_schema.sql — core schema, constraints, indexes, triggers, RLS, RPCs, and private Storage bucket.
2. 20261218110000_respect_private_profiles_in_unlisted_shares.sql — privacy hardening for creator metadata in unlisted share responses.
3. 20261218112000_secure_share_links_and_unlisted_media.sql — owner-only share-link table/RPCs, internal share lookup, and removal of the public universe share-token field.
4. 20261218125500_restrict_profile_preferences.sql — column-level profile grants and owner-only preferences RPC.
5. 20261218142000_qualify_public_media_storage_paths.sql — qualify Storage object paths in public-media policy logic.

Do not assume a migration is applied to every Supabase project merely because it exists in Git. Check the target project's migration history before applying it.

## Local Supabase configuration

1. Create or select a Supabase project.
2. Copy .env.example to .env.local.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY using the project URL and publishable/anon client key.
4. Never put a database password or service-role key in frontend variables.
5. Configure Auth Site URL and allowed redirect URLs for local development, including the password-reset route.
6. Apply reviewed SQL migrations in timestamp order using the Supabase CLI or SQL Editor.
7. Deploy get-shared-universe separately and set its server-side secrets, including the service-role key and allowed application origins.
8. Test with disposable accounts and non-production data before relying on the integration.

For CLI commands and additional safety notes, see the existing [SUPABASE_SETUP.md](../SUPABASE_SETUP.md).

## Cloud persistence behavior

The browser uses the typed client in src/lib/supabase/client.ts and data-access functions in src/lib/supabase/workspace.ts. The workspace provider loads the signed-in user's data and debounces cloud saves.

The local-to-cloud migration:
- Starts from the browser's learniverse-cosmos-v1 workspace.
- Uploads eligible local media and invokes the migration RPC.
- Retains the source local browser data.
- Uses a per-user/source record to prevent duplicate imports.
- Does not include the separate dormant learniverse-demo-progress-v1 learning-progress key.

### Known persistence limitations

Workspace persistence is snapshot-oriented and spans multiple requests. It is not one transaction. Concurrent clients and partial failures need further handling. Treat cloud sync as requiring verification rather than assuming atomic, conflict-free behavior.

## Storage and unlisted sharing

The universe-media bucket is private. Owner access is controlled by Storage policies. Publicly visible media paths are permitted only under policy constraints. Unlisted cover/object images are signed by the Edge Function for a short duration after the share token and universe are validated. Library attachments remain owner-private.

## Type definitions

src/lib/supabase/database.types.ts is maintained in the repository. Keep it synchronized with migrations; generating it from the actual target schema is a recommended improvement.

## Safe database workflow

- Prefer a disposable staging project for schema and RLS changes.
- Read the full migration and identify affected tables/policies before applying.
- Never use db reset against production.
- Never disable RLS to make a query succeed.
- Never commit credentials or paste secrets into issues, chat, or documentation.
- Verify migration history before applying a migration.
- Test owner, anonymous, and second-user access separately.
