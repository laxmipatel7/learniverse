# Learniverse

Learniverse is a universe-creation platform for building, exploring, and sharing personal cosmic worlds.

## Development

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

`npm run lint` runs Oxlint.

See [BACKEND_INTEGRATION_PREPARATION.md](./BACKEND_INTEGRATION_PREPARATION.md) for the codebase audit, persistence inventory, existing Supabase schema/RLS design, known gaps, and staged verification plan.
See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for the database migrations, table relationships, RLS policy verification, and safe development reset guidance.

## Optional Supabase backend

The application stays in its browser-local demo mode until both Supabase environment variables are set. No credentials are committed or required to build the app.

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and publishable/anon key from **Project Settings → API**. Never use a `service_role` or secret key in this frontend.
3. Apply the versioned SQL migrations in timestamp order. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for CLI and SQL Editor instructions.
4. Deploy the `get-shared-universe` Edge Function with JWT verification disabled and configure its allowed application origins. The function uses server-side Supabase service-role access to mint five-minute media URLs; never add a service-role key to Vite variables.
5. In **Authentication → URL Configuration**, set the local site URL to `http://localhost:5173` and add `http://localhost:5173/reset-password` to the redirect URLs. Add your production origin and its `/reset-password` path when deploying.
6. Restart `npm run dev`, then sign up or log in. Existing local universes and library items are retained in the browser; after signing in, use the migration prompt to copy them to the account. The source copy is not deleted.

Supabase Auth, profile/workspace storage, RLS-protected universe and library data, and private media storage are implemented in the client and migration. Live backend behavior requires a configured project and is not claimed to be connected until those setup steps are completed. Public Explore data comes from public database records when configured; without configuration, the app continues to use its clearly local demo experience.
