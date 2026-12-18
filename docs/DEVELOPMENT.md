# Development guide

## Prerequisites

- Node.js 20+
- npm 10+
- Git
- Optional: a Supabase project for cloud-backed development

## Setup

~~~bash
git clone https://github.com/laxmipatel7/learniverse.git
cd learniverse
npm install
npm run dev
~~~

The Vite development server normally runs at http://localhost:5173.

For local/demo mode, no Supabase environment values are required. For cloud mode, copy .env.example to .env.local and configure the project URL and publishable/anon key. Never use a service-role key in the browser.

## Scripts

| Script | Description |
|---|---|
| npm run dev | Start Vite |
| npm run build | TypeScript build followed by Vite production build |
| npm run preview | Serve the production build locally |
| npm run lint | Run Oxlint |

## Code map

- src/App.tsx — route definitions and protected-route logic.
- src/main.tsx — provider composition and application bootstrap.
- src/components/ — shared layout, cards, and Three.js canvas.
- src/pages/ — active page components.
- src/state/AuthContext.tsx — Supabase authentication state/actions.
- src/state/UniverseContext.tsx — active workspace model and persistence.
- src/lib/supabase/client.ts — optional typed Supabase client.
- src/lib/supabase/workspace.ts — cloud data access and migration.
- supabase/migrations/ — versioned schema and policy changes.
- supabase/functions/ — server-side Edge Functions.

## Development workflow

1. Identify the relevant route, component, state action, and backend operation before editing.
2. Keep UI state and persistence behavior consistent; show meaningful loading, empty, success, and error states.
3. For schema changes, add a new ordered migration rather than editing an already-applied migration.
4. Review RLS, grants, Storage policies, and Edge Function behavior alongside data-model changes.
5. Add regression tests for serialization, security helpers, and database policies where practical.
6. Run npm run lint and npm run build.
7. Exercise the changed user journey in a browser before declaring it fixed.

## Tests currently present

- src/lib/workspaceBackup.test.mjs — workspace backup sanitization/restore tests.
- supabase/functions/get-shared-universe/security.test.mjs — share-token/media-path security helper tests.
- supabase/tests/ — SQL tests for profile preference access and secure sharing.

These tests do not replace live integration testing against a configured Supabase project.

## Safe backend development

- Prefer a dedicated staging Supabase project for schema and RLS changes.
- Use disposable test accounts and data.
- Never paste credentials into source files, issues, chat, or logs.
- Never run destructive reset commands against production.
- Do not disable RLS to get a failing query to pass.
- Check migration history before applying SQL.
- Test an owner, a second authenticated user, and an anonymous visitor.

## Known implementation caveats

The active cloud workspace persistence is snapshot-oriented and consists of multiple operations rather than one transaction. Avoid assuming concurrent edits are merged safely. A successful build does not prove cloud persistence or access control works in production.

## Pull request checklist

- [ ] Scope is focused and unrelated files are untouched.
- [ ] UI states and navigation have been exercised.
- [ ] Data persistence and authorization behavior have been considered.
- [ ] Tests added/updated where appropriate.
- [ ] npm run lint passes.
- [ ] npm run build passes.
- [ ] No secrets or private user data are included.
- [ ] Documentation matches actual behavior.
