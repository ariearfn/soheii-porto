import { createError } from 'h3'

// Shared Strava API access for the running routes. Tokens are kept in memory
// and refreshed a minute before they expire.

export const STRAVA_API = 'https://www.strava.com/api/v3'
export const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun'])

interface TokenResponse {
  access_token: string
  refresh_token: string
  expires_at: number
}

let token: TokenResponse | null = null

async function getStravaAccessToken(): Promise<string> {
  const { stravaClientId, stravaClientSecret, stravaRefreshToken } = useRuntimeConfig()
  if (!stravaClientId || !stravaClientSecret || !stravaRefreshToken) {
    throw createError({ statusCode: 503, message: 'Strava is not configured' })
  }

  if (token && token.expires_at * 1000 > Date.now() + 60_000) return token.access_token

  token = await $fetch<TokenResponse>('https://www.strava.com/oauth/token', {
    method: 'POST',
    body: {
      client_id: stravaClientId,
      client_secret: stravaClientSecret,
      grant_type: 'refresh_token',
      // Strava can rotate refresh tokens; prefer the newest one we have seen.
      refresh_token: token?.refresh_token ?? stravaRefreshToken,
    },
  })
  return token.access_token
}

/** GET a Strava API path (e.g. `/athlete`) with a fresh access token. */
export async function stravaGet<T>(path: string, query?: Record<string, string | number>): Promise<T> {
  const accessToken = await getStravaAccessToken()
  return $fetch<T>(`${STRAVA_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    query,
  })
}

let athleteId: number | null = null

export async function getStravaAthleteId(): Promise<number> {
  athleteId ??= (await stravaGet<{ id: number }>('/athlete')).id
  return athleteId
}
