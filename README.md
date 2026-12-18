# LEARNIVERSE

### Your Universe. Your Imagination. Your World.

**A friendly creative workspace to build, organize, explore, and share your own worlds.**

LEARNIVERSE is a web-based world-building and creative workspace. Create a space for your ideas, arrange interactive 3D objects, attach notes and links, organize related content, and decide what you want to keep private or share with others.

The experience is designed around a simple, approachable interface: clear navigation, friendly language, soft visual styling, and tools that are easy to understand. The 3D editor remains the place to create and customize worlds; the rest of the product focuses on helping people organize and discover ideas without unnecessary visual complexity.

<p align="center">
  <a href="https://learniverse-rust.vercel.app/"><strong>✨ Open LEARNIVERSE</strong></a>
  · <a href="https://github.com/laxmipatel7/learniverse"><strong>Source repository</strong></a>
  · <a href="./docs/ARCHITECTURE.md">Architecture</a>
  · <a href="./docs/DEVELOPMENT.md">Development guide</a>
</p>

> The GitHub repository is private. The live application is hosted separately on Vercel.

---

## At a glance

| | |
|---|---|
| Product | 3D world creation and creative discovery |
| Frontend | React 19, TypeScript, Vite |
| 3D rendering | Three.js |
| Routing | React Router |
| Styling | Tailwind CSS 4 and project CSS |
| Backend | Supabase (PostgreSQL, Auth, Storage, Edge Functions) |
| Hosting | Vercel |
| Package manager | npm |

## What you can do

LEARNIVERSE brings creation, organization, and discovery into one workspace.

- **Create your own worlds** — start a workspace, give it a name and description, and shape it around your ideas.
- **Build in 3D** — add and arrange interactive objects in the 3D editor, then customize their appearance and relationships.
- **Keep useful context nearby** — attach descriptions, notes, tags, and links to objects.
- **Organize your ideas** — save notes, projects, links, and related entries in your personal library; group worlds into collections.
- **Explore community creations** — browse public worlds and creator profiles, with social actions such as bookmarks, likes, and follows where available.
- **Choose what to share** — keep a world private, share it through an unlisted link, or make it public.

## Product principles

- **Simple first:** clear labels, predictable navigation, and an interface that is easy to understand.
- **Friendly by design:** approachable visual styling, readable content, and helpful empty and error states.
- **Creation without clutter:** the 3D editor supports expressive creation while the surrounding workspace stays focused and calm.
- **Your content, your choice:** privacy and sharing controls are part of the creation workflow.
- **Useful, not overwhelming:** learning, planning, collecting, and personal projects are possible uses—not requirements or the product's only purpose.

## Feature status

This table describes code present in the repository, not a claim that every production flow has passed live testing.

| Area | Current implementation |
|---|---|
| 3D world viewer | Three.js scene, interactive objects, orbit controls, selection, and lighting |
| World editor | Create/edit world details and object hierarchy |
| Personal library | Workspace library entries and collections |
| Explore | Community pages with cloud public-data queries when configured and demo data in local mode |
| Creator profiles | Profile UI and data model; cross-user privacy needs live testing |
| Social features | Bookmarks, likes, follows, and recently viewed state in the workspace model |
| Visibility | Private, unlisted, and public world states |
| Authentication | Supabase Auth client integration |
| Cloud workspace | Supabase persistence and local-workspace migration code |
| Media | Private Supabase Storage bucket and signed media access |
| Unlisted sharing | Edge Function validates share links and signs eligible world media |
| Learning prototype | Older learning-course code remains but is not routed in the active app |

**Implementation note:** Cloud persistence is present in code, but full live reliability, multi-user isolation, and all production journeys still require end-to-end verification. See [feature status and known limitations](./docs/FEATURES.md).

## Screenshots

Only genuine application captures belong here. The repository currently contains a decorative asset, not a verified set of product screenshots. No fabricated UI images are included.

See [the screenshot capture guide](./docs/screenshots/README.md) for the captures to add after checking the live app.

## How it works

1. React mounts the application inside BrowserRouter, AuthProvider, and UniverseProvider.
2. App.tsx defines routes and protected-route checks when Supabase is configured.
3. UniverseContext manages the creative workspace and selects browser-local or Supabase-backed persistence.
4. The 3D canvas builds the interactive scene with Three.js.
5. Supabase Auth supplies the user session. The browser uses only the project URL and publishable/anon key.
6. SQL migrations define relational tables, constraints, indexes, RLS policies, RPCs, and the private Storage bucket.
7. The get-shared-universe Edge Function validates an unlisted share token and returns a sanitized payload with short-lived signed URLs for allowed world media.

Read [Architecture](./docs/ARCHITECTURE.md), [Database](./docs/DATABASE.md), and [Security](./docs/SECURITY.md).

## Technology stack

| Layer | Technology | Role |
|---|---|---|
| UI | React 19 | Component-based interface |
| Language | TypeScript | Typed application code |
| Build tooling | Vite 8 | Development server and production bundling |
| Navigation | React Router 7 | Client-side routes |
| 3D | Three.js | WebGL scene, geometry, materials, lights, raycasting, orbit controls |
| Styling | Tailwind CSS 4, CSS | Utility and application styling |
| Icons and motion | lucide-react, motion | Interface icons and motion components |
| Backend client | Supabase JS | Auth, database, and Storage requests |
| Database | Supabase PostgreSQL | Profiles, worlds, objects, library, collections, social records |
| Server-side sharing | Supabase Edge Functions (Deno) | Token-validated unlisted-world access |
| Hosting | Vercel | Production frontend hosting |
| Lint | Oxlint | Static lint checks |

## Repository structure

~~~text
.
├── public/                  # Static assets and icons
├── src/
│   ├── components/          # Shared shell, cards, and 3D canvas
│   ├── data/                # Domain models and demo/sample data
│   ├── lib/supabase/        # Typed client and workspace data access
│   ├── pages/               # Routed page implementations
│   ├── state/               # Auth and workspace providers
│   ├── assets/              # Imported visual assets
│   ├── App.tsx              # Route definitions
│   └── main.tsx             # Application bootstrap
├── supabase/
│   ├── functions/           # Edge Functions
│   ├── migrations/          # Ordered SQL migrations
│   └── tests/               # SQL security tests
├── docs/                    # Project documentation
├── .env.example             # Safe frontend environment template
├── vercel.json              # SPA route rewrite
├── package.json
└── vite.config.ts
~~~

## Run locally

### Requirements

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project only for cloud-backed development

### Install and start

~~~bash
git clone https://github.com/laxmipatel7/learniverse.git
cd learniverse
npm install
npm run dev
~~~

Open the local URL printed by Vite (normally http://localhost:5173).

Without Supabase environment values, the app uses its browser-local demo experience. For cloud mode, follow [Database and Supabase setup](./docs/DATABASE.md).

### Available scripts

| Command | Purpose |
|---|---|
| npm run dev | Start Vite development server |
| npm run build | Run TypeScript project builds and create the production bundle |
| npm run preview | Preview the built bundle locally |
| npm run lint | Run Oxlint |

## Environment configuration

Copy .env.example to .env.local and provide the frontend-safe Supabase values:

~~~dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
~~~

These are public client configuration values. Never put a Supabase service_role key, database password, or other server secret in a VITE_ variable. Local environment files are ignored by Git; only the placeholder template is tracked.

## Database and security

- Schema and policy changes are versioned in supabase/migrations/.
- Row Level Security scopes private workspace records to their owner.
- Public discovery is intended to expose public records only; unlisted content is resolved through a token-authorized Edge Function.
- Media is stored in the private universe-media bucket.
- The browser client uses the publishable/anon key. Server-side service-role access belongs only in Edge Function secrets.

Read [Database](./docs/DATABASE.md) and [Security](./docs/SECURITY.md) before changing schema, access policies, or sharing behavior.

## Deployment

Production frontend: **[learniverse-rust.vercel.app](https://learniverse-rust.vercel.app/)**

High-level deployment steps:

1. Connect the private repository to the Vercel project.
2. Use npm run build as the build command and dist as the output directory.
3. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the intended Vercel environments.
4. Configure Supabase Auth redirect URLs for the deployed origin.
5. Apply reviewed migrations and deploy/configure the Edge Function separately.
6. Verify the production build and critical user journeys after deployment.

See [Deployment](./docs/DEPLOYMENT.md). A successful frontend build alone does not prove that Auth, RLS, Storage, or cloud synchronization works against the live project.

## Current limitations

- Cloud workspace saves currently synchronize a workspace snapshot through multiple database operations; this is not a single atomic transaction and concurrent edits can conflict.
- Live two-user RLS isolation and all Auth, media, migration, and sharing flows need a repeatable staging test matrix.
- The learning-course prototype is dormant and does not share active cloud workspace persistence.
- Some behavior depends on Supabase configuration and deployed Edge Function secrets.
- Large 3D bundles can produce Vite's chunk-size advisory.
- Database TypeScript types are maintained in the repository and must stay aligned with SQL migrations.

See [the full limitations and verification list](./docs/FEATURES.md#known-limitations-and-verification).

## Roadmap

- [ ] Finish and verify the simplified, friendly visual redesign across all active screens.
- [ ] Add automated component and route tests.
- [ ] Add browser end-to-end tests for core creation, editing, sharing, and account journeys.
- [ ] Verify cloud sync and RLS using separate test accounts in staging.
- [ ] Improve conflict handling and make workspace persistence transactional or operation-based.
- [ ] Add reliable refresh/retry behavior for expiring signed media URLs.
- [ ] Generate Supabase database types from the applied schema.
- [ ] Capture genuine product screenshots.
- [ ] Review accessibility and responsive behavior across key workflows.

## Contributing

This repository is currently private. Before proposing a change:

1. Read [Development](./docs/DEVELOPMENT.md) and the relevant architecture/security docs.
2. Keep secrets and local environment files out of commits.
3. Add or update tests when behavior changes.
4. Keep SQL migrations ordered and reviewable.
5. Run npm run build and npm run lint.
6. Never change production database policies or data as part of an unreviewed local experiment.

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Feature catalogue and status](./docs/FEATURES.md)
- [Database and Supabase setup](./docs/DATABASE.md)
- [Security model and review checklist](./docs/SECURITY.md)
- [Deployment guide](./docs/DEPLOYMENT.md)
- [Development guide](./docs/DEVELOPMENT.md)
- [Screenshot capture guide](./docs/screenshots/README.md)

---

<p align="center"><strong>LEARNIVERSE</strong><br/>Your Universe. Your Imagination. Your World.</p>
