# Architecture

This document describes the active routed application. The older learning-course prototype is documented separately as dormant code, not as an active production subsystem.

## System overview

~~~mermaid
flowchart TB
  Browser[Browser]
  UI[React UI and React Router]
  Auth[AuthProvider]
  Store[UniverseProvider / CosmicStore]
  Canvas[Three.js UniverseCanvas]
  Local[(Browser localStorage)]
  Supa[Supabase JS client]
  AuthSvc[Supabase Auth]
  DB[(Supabase PostgreSQL + RLS)]
  Storage[(Private Storage bucket)]
  Edge[get-shared-universe Edge Function]
  Browser --> UI
  UI --> Auth
  UI --> Store
  UI --> Canvas
  Store --> Local
  Store --> Supa
  Supa --> AuthSvc
  Supa --> DB
  Supa --> Storage
  Browser --> Edge
  Edge --> DB
  Edge --> Storage
~~~

## Application bootstrap

- src/main.tsx creates the React root and mounts BrowserRouter.
- AuthProvider wraps UniverseProvider so workspace state can react to authentication state.
- src/App.tsx declares routes and protected-route behavior.
- PlatformShell provides the shared application shell for the main product routes.

## Frontend responsibilities

| Area | Location | Responsibility |
|---|---|---|
| Route composition | src/App.tsx | Route table, auth pages, protected pages, not-found route |
| Shared shell | src/components/PlatformShell.tsx | Shared navigation/layout |
| Page experiences | src/pages/ | Home, discovery, editor, library, profile, settings, guidance |
| Auth state | src/state/AuthContext.tsx | Session restore and auth actions |
| Workspace state | src/state/UniverseContext.tsx | CosmicStore, local/cloud loading and persistence |
| Supabase access | src/lib/supabase/ | Typed client and data-access operations |
| 3D scene | src/components/UniverseCanvas.tsx | Three.js renderer and scene interaction |

## 3D rendering

The active universe canvas uses Three.js. It creates a scene, perspective camera, WebGL renderer, ambient and hemisphere lighting, a star field, and generated celestial geometry/materials. It supports orbit controls, pointer selection through raycasting, and optional reduced motion. The component disposes renderer resources and event listeners during cleanup.

The scene is generated from the universe's celestial-object data. It is not a separate 3D server or hosted rendering service.

## Workspace state and persistence

The main workspace is a CosmicStore managed by UniverseContext. It contains profile/workspace metadata, universes and nested celestial objects, library entries, collections, social IDs, recently viewed IDs, and preferences.

Two modes exist:

- **Local/demo mode:** the active workspace is stored under learniverse-cosmos-v1 in browser localStorage.
- **Configured cloud mode:** Supabase Auth and workspace services load and persist the signed-in user's records. The original local snapshot is retained as a migration source rather than silently deleted.

The local migration is user-initiated and uses the migrate_local_store database operation. It retains the browser source data. It is not continuous offline-first synchronization.

### Current sync design caveats

Cloud saves currently use a debounced workspace snapshot and several table operations. This is not a single database transaction. Concurrent tabs/devices, stale snapshots, or mid-flight failures can lead to conflicts or partial persistence. Do not describe this as conflict-free or atomic synchronization.

## Authentication

AuthContext wraps Supabase Auth and exposes session/user state plus sign-up, sign-in, sign-out, password-reset email, and password-update actions. The active app uses protected routes when Supabase is configured. Auth session persistence is handled by the Supabase client SDK.

## Backend boundaries

- Browser-safe Supabase client configuration: src/lib/supabase/client.ts
- Database operations and row mapping: src/lib/supabase/workspace.ts
- SQL schema and security changes: supabase/migrations/
- Unlisted share resolution: supabase/functions/get-shared-universe/index.ts
- The Edge Function uses server-side environment variables; its service-role credential must never reach the browser.

## Active routes

The route table includes login/signup/password flows, home, explore, community, universe detail/edit/create, share, planet detail, library, bookmarks, creator profile, profile, settings, and guidance/onboarding routes. Some routes are protected when cloud configuration is active.

## Dormant code

src/pages/PlatformPages.tsx, src/state/ProgressContext.tsx, and src/data/learning.ts contain an earlier learning-course prototype. The current App.tsx does not route to those pages and main.tsx does not mount ProgressProvider. Its progress model is not part of the active Supabase workspace.

## Key architecture decisions

1. **Supabase as a consolidated backend:** PostgreSQL, Auth, Storage, RLS, and Edge Functions provide the active backend services.
2. **Relational data model:** universe ownership, object hierarchy, library attachments, collections, and social relationships benefit from explicit foreign keys and constraints.
3. **Private media bucket:** media access is mediated through owner policies or signed URLs.
4. **Separate unlisted-share resolver:** bearer share tokens are kept out of public universe rows and validated server-side.
5. **Local fallback:** the app can run without backend credentials for a browser-local demo experience.

## Architecture follow-ups

- Replace broad snapshot sync with transaction-safe or operation-based persistence.
- Add conflict detection, idempotent retries, and recovery for partial writes.
- Generate database types from the actual applied schema.
- Add integration and end-to-end tests for the full backend boundary.
