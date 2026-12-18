# Deployment

This guide covers the Vite frontend on Vercel and the separate Supabase backend services.

## Production frontend

Live application: https://learniverse-rust.vercel.app/

The repository contains vercel.json with an SPA rewrite to /index.html, so client-side React Router paths can be served by the Vite application.

### Vercel project settings

| Setting | Value |
|---|---|
| Framework preset | Vite |
| Install command | npm install (or Vercel default) |
| Build command | npm run build |
| Output directory | dist |
| Production branch | main |
| Environment variables | VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY |

Environment variables are embedded into the frontend build. After changing them, create a new deployment.

### Deploy from GitHub

1. Connect the private laxmipatel7/learniverse repository to the Vercel project.
2. Confirm the production branch is main.
3. Configure the build settings above.
4. Add the two frontend-safe Supabase values to the intended Vercel environments.
5. Deploy and wait for the deployment to report Ready.
6. Open the production domain and test root and nested routes directly.
7. Check browser console and Network requests for runtime errors.

## Supabase backend deployment

The frontend deployment does not apply database migrations or deploy Edge Functions automatically.

1. Verify the target Supabase project and environment.
2. Compare its migration history with supabase/migrations/.
3. Apply only reviewed migrations that are not already applied.
4. Configure Auth Site URL and redirect allowlist for the production domain and password-reset path.
5. Deploy get-shared-universe as a separate Edge Function.
6. Configure function secrets through Supabase secret management; never commit or paste their values.
7. Set LEARNIVERSE_ALLOWED_ORIGINS to the exact allowed frontend origins.
8. Test Auth, cloud reads/writes, Storage, public discovery, unlisted sharing, and two-user access.

The Edge Function is designed to use server-side SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Neither belongs in the browser bundle.

## Pre-deployment checks

~~~bash
npm ci
npm run lint
npm run build
~~~

Then verify:
- Root page and direct nested route loading.
- Signup/login/logout and session restore.
- Password reset redirect.
- Create/edit/delete universe and celestial objects.
- Cloud workspace load/save/retry.
- Local workspace migration using disposable data.
- Public discovery and visibility boundaries.
- Unlisted share links and signed media.
- Mobile layout and keyboard navigation.

## Rollback

For frontend regressions, use Vercel deployment history to promote a known-good deployment. For database changes, use a reviewed forward-fix or a tested rollback migration; do not blindly reset production or reverse schema changes that may have received writes.

## Troubleshooting

### A nested route returns 404
Check that the active deployment includes the repository's vercel.json SPA rewrite and that the domain points to the expected project/deployment.

### Cloud workspace fails to load or save
Inspect the browser Network response and Supabase logs. Verify environment variables, signed-in session, applied migrations, RLS grants/policies, and schema compatibility. Do not disable RLS as a workaround.

### Unlisted media does not load
Verify the Edge Function is deployed, its server-side secrets are configured, and the request origin is included in the allowlist. Signed URLs expire and must be refreshed through the supported flow.

### Environment changes appear ignored
Vite variables are build-time values. Confirm they are configured for the correct Vercel environment and redeploy.
