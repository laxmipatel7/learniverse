# Features and implementation status

This catalogue distinguishes code present in the active app from behavior that still needs production verification.

Status meanings:
- **Implemented in code** — a corresponding UI/data path exists in the repository.
- **Partial / verification required** — code exists, but the complete live journey or reliability has not been verified.
- **Dormant** — code exists but is not part of the currently routed application.
- **Planned** — a follow-up, not a current feature claim.

## Active product

| Feature | Status | Notes |
|---|---|---|
| Home and navigation | Implemented in code | React Router and shared PlatformShell |
| Universe creation/editing | Implemented in code | Universe data and celestial-object hierarchy in CosmicStore |
| Interactive 3D scene | Implemented in code | Three.js canvas, object selection, orbit controls, lighting |
| Celestial object types | Implemented in code | Star, planet, moon, ring, and nebula |
| Object metadata | Implemented in code | Descriptions/notes, tags/links, color, size, position, atmosphere and parent relationship |
| Cosmic Library | Implemented in code | Library entries and object attachment model |
| Collections | Implemented in code | User collections and universe collection IDs |
| Explore/community | Partial / verification required | Local sample data and configured cloud public-data queries |
| Creator profiles | Partial / verification required | Profile UI/data model; cross-user privacy needs live testing |
| Bookmarks and likes | Implemented in code | Workspace social state and cloud data operations |
| Following | Implemented in code | Follow relationship model and cloud operations |
| Private/public/unlisted visibility | Implemented in code | Visibility model and database policies; live isolation needs testing |
| Unlisted share links | Partial / verification required | Share-link table/RPC and Edge Function; full journey needs verification |
| Authentication | Partial / verification required | Supabase Auth methods exist; live signup/reset/session tests required |
| Cloud workspace | Partial / verification required | Snapshot persistence exists; concurrency and failure recovery are known gaps |
| Local-to-cloud migration | Partial / verification required | User-invoked migration exists; test idempotency, media failures and collisions |
| Media upload/signed access | Partial / verification required | Private bucket and signed URL logic exist; expiry behavior needs verification |
| Help and onboarding | Implemented in code | Guidance routes and onboarding components |

## Main user journey

1. Open the home page.
2. Create a universe.
3. Add celestial objects and customize their properties.
4. Attach notes, links, or related content.
5. Organize supporting entries in the Cosmic Library and universes in collections.
6. Set universe visibility.
7. Explore public worlds or share an unlisted universe using its generated share link.

The exact controls and permission boundaries should be verified in the running app before each release.

## Visibility model

- **Private:** intended for the owner only.
- **Unlisted:** excluded from public discovery and available through a share link. The URL acts as a bearer credential; anyone who receives it may be able to view that universe.
- **Public:** intended to be discoverable through public Explore/community queries.

The database policies and Edge Function implement these boundaries, but a full two-user staging test remains required.

## Workspace data

The active CosmicStore contains profile fields and preferences, universes and nested celestial objects, library entries, collections, bookmarks, likes, follows, and recently viewed identifiers.

The separate learning-progress model is not included in this cloud workspace.

## Known limitations and verification

1. **Cloud sync consistency:** saves are debounced workspace snapshots composed of multiple database operations. They are not atomic; stale clients and concurrent edits can conflict.
2. **Partial failure:** a failure can occur after earlier workspace operations have succeeded. Retry UI does not make the multi-step write transactional.
3. **Cross-device behavior:** requires deliberate multi-session testing; no conflict-free merge guarantee is documented.
4. **Signed URL expiry:** media URLs are temporary and need refresh behavior to remain reliable after expiry.
5. **Migration scope:** active migration concerns learniverse-cosmos-v1; dormant learning progress is not migrated.
6. **Live backend verification:** signup, reset redirects, session restore, two-user RLS, media upload/delete, public discovery, unlisted sharing, and migration failure recovery need staging tests.
7. **Learning prototype:** learning dashboard, missions, quizzes, XP and creator drafts are dormant and should not be advertised as active routes or cloud features.
8. **Automated UI coverage:** build and lint are not substitutes for browser-based end-to-end tests.
9. **Bundle size:** Three.js contributes to a large client bundle; inspect build output for current chunk advisories.
10. **Responsive/accessibility review:** complete device and keyboard testing remains a release task.

## Roadmap

- [ ] Add route/component tests and browser end-to-end coverage.
- [ ] Create a repeatable staging test plan using two separate user accounts.
- [ ] Make cloud writes transactional or operation-based and conflict-aware.
- [ ] Add reliable signed-media URL refresh and upload/delete recovery.
- [ ] Generate Supabase types from the applied schema.
- [ ] Add robust pagination for growing discovery and library collections.
- [ ] Capture real application screenshots for the README.
- [ ] Review accessibility and responsive behavior across key workflows.
- [ ] Revisit dormant learning features only with a clear product scope.
