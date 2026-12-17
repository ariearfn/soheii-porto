// One-time helper to get a Strava refresh token that can read activities.
// The token shown on strava.com/settings/api only has the "read" scope, which
// cannot list activities, so authorize once with activity:read_all instead.
//
// 1. node --env-file=.env scripts/strava-auth.mjs
//    Open the printed URL, click Authorize, and copy the `code` from the
//    address bar of the page it redirects to (the page itself won't load).
// 2. node --env-file=.env scripts/strava-auth.mjs <code>
//    Put the printed refresh token in .env (and Vercel) as STRAVA_REFRESH_TOKEN.

const { STRAVA_CLIENT_ID: clientId, STRAVA_CLIENT_SECRET: clientSecret } = process.env
if (!clientId || !clientSecret) {
  console.error('Set STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in .env first.')
  process.exit(1)
}

const code = process.argv[2]

if (!code) {
  const url = new URL('https://www.strava.com/oauth/authorize')
  url.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: 'http://localhost/exchange_token',
    approval_prompt: 'force',
    scope: 'read,activity:read_all',
  }).toString()
  console.log(`Open this URL and authorize:\n\n${url}\n`)
  console.log('Then run: node --env-file=.env scripts/strava-auth.mjs <code>')
  process.exit(0)
}

const res = await fetch('https://www.strava.com/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, grant_type: 'authorization_code' }),
})
const data = await res.json()
if (!res.ok) {
  console.error('Strava refused the code:', data)
  process.exit(1)
}
console.log(`Scope granted: ${data.scope ?? '(not reported)'}`)
console.log(`STRAVA_REFRESH_TOKEN=${data.refresh_token}`)
