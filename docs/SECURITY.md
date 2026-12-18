# Security model and review checklist

This document summarizes intended security boundaries visible in the code and SQL migrations. It is not a security certification or proof that the deployed project is configured correctly.

## Trust boundaries

| Component | Trust level | Rule |
|---|---|---|
| Browser application | Untrusted client | Never store server secrets in frontend code or VITE variables |
| Supabase publishable/anon key | Public client credential | Safe to ship only with correct RLS and API configuration |
| Supabase Auth session | User session | Use SDK-managed session handling; do not log tokens |
| PostgreSQL | Data authority | Enforce access with constraints, grants, and RLS |
| Storage | Private by default | Use owner policies and narrowly scoped signed URLs |
| Edge Function | Server-side boundary | Keep service-role key in function secrets only |
| Unlisted share URL | Bearer capability | Anyone with the link may be able to access that shared universe |

## Data access principles

- Private universe rows and their objects are intended to be owner-only.
- Public universe rows are available for discovery under public policies.
- Unlisted universes are not intended to appear in public table discovery. The share token is stored separately and resolved through the server-side Edge Function.
- Library records and collections are owner-scoped.
- Profile preferences are excluded from public profile reads and returned to the authenticated owner through a dedicated RPC.
- Media is stored in a private bucket. Unlisted cover/object images receive short-lived signed URLs only after validation.

## Secret handling

Frontend variables:
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

These are public client configuration values, not server secrets.

Never expose:
- SUPABASE_SERVICE_ROLE_KEY
- Database passwords or connection strings
- Private API keys
- Access/refresh tokens in logs, screenshots, issues, or documentation

The get-shared-universe function reads its service-role credential from server-side environment variables. Do not move that value into the frontend.

## Unlisted share links

An unlisted share token is a bearer credential: treat the URL as private. The Edge Function:
1. Checks request origin against its configured allowlist.
2. Accepts POST requests and validates token shape.
3. Resolves the token through the internal database RPC.
4. Confirms the universe is still unlisted.
5. Validates media paths against the owner, universe, and object IDs.
6. Creates short-lived signed URLs for permitted cover/object media.
7. Returns a sanitized response with no share token or raw storage paths.

Changing visibility away from unlisted is intended to invalidate the associated share link through database logic. Verify this behavior against staging before release.

## Security verification matrix

Before treating a deployment as ready, test with at least two independent accounts plus an anonymous session:

| Scenario | Expected result |
|---|---|
| Anonymous user reads a private universe | Denied |
| User B reads User A's private library | Denied |
| User B updates/deletes User A's universe | Denied |
| Anonymous/user B discovers public universe | Allowed according to public policy |
| Public discovery returns an unlisted universe | Denied |
| Valid unlisted link resolves while visibility remains unlisted | Allowed through Edge Function |
| Invalid/rotated unlisted token resolves | Denied |
| Unlisted link returns library attachments | Denied |
| User reads another user's profile preferences | Denied |
| Owner reads own profile preferences | Allowed through owner-only path |

## Operational checklist

- [ ] Confirm RLS is enabled on every user-owned table.
- [ ] Review grants as well as policies; RLS does not replace SQL privileges.
- [ ] Verify deployed migration history matches the reviewed migration set.
- [ ] Verify Edge Function secrets exist without printing their values.
- [ ] Verify allowed origins include only intended app origins.
- [ ] Confirm no service-role or database secret appears in Vite build output.
- [ ] Test access with separate users and anonymous requests.
- [ ] Test share-token rotation and visibility changes.
- [ ] Test media path validation and signed URL expiry.
- [ ] Review logs for accidental token or personal-data exposure.

## Known verification gaps

Repository code and SQL tests provide evidence of intended controls, but do not prove deployed configuration or end-to-end isolation. Live multi-user RLS, Storage, Auth, share-link, and secret-configuration tests remain release requirements.
