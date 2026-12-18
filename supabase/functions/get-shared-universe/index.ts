import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  isAllowedUniverseMediaPath,
  isShareToken,
  sharePayload,
} from './security.mjs'

const bucket = 'universe-media'
const signedUrlLifetimeSeconds = 300

type JsonRecord = Record<string, unknown>

function allowedOrigins() {
  return new Set(
    (Deno.env.get('LEARNIVERSE_ALLOWED_ORIGINS') ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function responseHeaders(origin: string | null) {
  const headers = new Headers({
    'cache-control': 'no-store',
    'content-type': 'application/json',
    'vary': 'Origin',
  })
  if (origin && allowedOrigins().has(origin)) {
    headers.set('access-control-allow-origin', origin)
    headers.set('access-control-allow-headers', 'authorization, apikey, content-type, x-client-info')
    headers.set('access-control-allow-methods', 'POST, OPTIONS')
  }
  return headers
}

function jsonResponse(body: JsonRecord, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) })
}

async function handleRequest(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && !allowedOrigins().has(origin)) {
    return jsonResponse({ error: 'Shared universe unavailable.' }, 403, null)
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: responseHeaders(origin) })
  if (request.method !== 'POST') return jsonResponse({ error: 'Shared universe unavailable.' }, 405, origin)

  let token: unknown
  try {
    const body: unknown = await request.json()
    token = isRecord(body) ? body.shareToken : undefined
  } catch {
    return jsonResponse({ error: 'Shared universe unavailable.' }, 400, origin)
  }
  if (!isShareToken(token)) return jsonResponse({ error: 'Shared universe unavailable.' }, 404, origin)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Shared universe unavailable.' }, 503, origin)
  }

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const sharedResult = await admin.rpc('get_shared_universe', { share_token_input: token })
    if (sharedResult.error || !isRecord(sharedResult.data)) {
      return jsonResponse({ error: 'Shared universe unavailable.' }, 404, origin)
    }

    const universe = isRecord(sharedResult.data.universe) ? sharedResult.data.universe : null
    const objectRows = Array.isArray(sharedResult.data.objects)
      ? sharedResult.data.objects.filter(isRecord)
      : []
    const universeId = universe && typeof universe.id === 'string' ? universe.id : null
    if (!universe || !universeId) {
      return jsonResponse({ error: 'Shared universe unavailable.' }, 404, origin)
    }

    const ownerResult = await admin
      .from('universes')
      .select('id,owner_id,visibility')
      .eq('id', universeId)
      .eq('visibility', 'unlisted')
      .maybeSingle()
    if (ownerResult.error || !ownerResult.data || ownerResult.data.visibility !== 'unlisted') {
      return jsonResponse({ error: 'Shared universe unavailable.' }, 404, origin)
    }

    const objectIds = new Set(objectRows.flatMap((object) => typeof object.id === 'string' ? [object.id] : []))
    const mediaPaths = [
      ...(typeof universe.cover_image_path === 'string' ? [universe.cover_image_path] : []),
      ...objectRows.flatMap((object) => typeof object.image_path === 'string' ? [object.image_path] : []),
    ]
    const uniquePaths = [...new Set(mediaPaths)]
    if (uniquePaths.some((path) => !isAllowedUniverseMediaPath(path, ownerResult.data.owner_id, universeId, objectIds))) {
      return jsonResponse({ error: 'Shared universe unavailable.' }, 503, origin)
    }

    const signedUrls = new Map<string, string>()
    if (uniquePaths.length) {
      const signedResult = await admin.storage.from(bucket).createSignedUrls(uniquePaths, signedUrlLifetimeSeconds)
      if (signedResult.error) {
        console.warn('Could not sign shared universe media batch; returning universe without media.', signedResult.error.message)
      } else if (signedResult.data) {
        for (const item of signedResult.data) {
          if (item.error) {
            console.warn(`Skipping unavailable shared media asset (${item.path ?? 'unknown'}):`, item.error)
            continue
          }
          if (item.path && item.signedUrl) signedUrls.set(item.path, item.signedUrl)
        }
      }
    }

    return jsonResponse(sharePayload(sharedResult.data, signedUrls), 200, origin)
  } catch {
    return jsonResponse({ error: 'Shared universe unavailable.' }, 503, origin)
  }
}

if (import.meta.main) Deno.serve(handleRequest)
