import type { Account, AuthStartResponse, StoredAuth } from '../types/auth'

const STORAGE_KEY = 'auth'
let authCancelled = false

const RE_PROTO = /^https?:\/\//i
const RE_TRAILING_SLASH = /\/+$/

export function normalizeInstanceUrl(url: string): string {
  return url
    .replace(RE_PROTO, '')
    .replace(RE_TRAILING_SLASH, '')
}

export async function getStoredAuth(): Promise<StoredAuth | null> {
  const result = await browser.storage.local.get(STORAGE_KEY)
  return (result[STORAGE_KEY] as StoredAuth) ?? null
}

async function storeAuth(data: StoredAuth): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: data })
}

export async function logout(): Promise<void> {
  const stored = await getStoredAuth()
  await browser.storage.local.clear()
  if (stored) {
    // Best-effort: revoke token on the server. Clear storage regardless.
    fetch(`https://${stored.instanceUrl}/oauth/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: stored.clientId,
        client_secret: stored.clientSecret,
        token: stored.accessToken,
      }),
    }).catch(() => {})
  }
}

export function cancelAuth(): void {
  authCancelled = true
}

export async function startAuth(rawInstanceUrl: string): Promise<AuthStartResponse> {
  authCancelled = false
  const instanceUrl = normalizeInstanceUrl(rawInstanceUrl)
  const redirectUri = browser.identity.getRedirectURL()

  // 1. Register app with the Mastodon instance
  let clientId: string
  let clientSecret: string
  try {
    const res = await fetch(`https://${instanceUrl}/api/v1/apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Soloposting',
        redirect_uris: redirectUri,
        scopes: 'read:accounts write:statuses',
      }),
    })
    if (!res.ok)
      throw new Error(`${res.status}`)
    const data = await res.json()
    clientId = data.client_id
    clientSecret = data.client_secret
  }
  catch {
    return { success: false, error: 'Couldn\'t reach this instance. Check the URL and try again.' }
  }

  // 2. Launch OAuth popup
  const authUrl = new URL(`https://${instanceUrl}/oauth/authorize`)
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', 'read:accounts write:statuses')

  let callbackUrl: string | undefined
  try {
    callbackUrl = await browser.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true,
    })
  }
  catch {
    // User closed the popup without authorizing
    return authCancelled ? { cancelled: true } : { success: false, error: '' }
  }

  if (authCancelled)
    return { cancelled: true }

  // 3. Extract authorization code
  const code = new URL(callbackUrl!).searchParams.get('code')
  if (!code) {
    return { success: false, error: 'Authorization failed. Please try again.' }
  }

  // 4. Exchange code for access token
  let accessToken: string
  try {
    const res = await fetch(`https://${instanceUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }),
    })
    if (!res.ok)
      throw new Error(`${res.status}`)
    const data = await res.json()
    accessToken = data.access_token
  }
  catch {
    return { success: false, error: 'Something went wrong. Please try again.' }
  }

  if (authCancelled)
    return { cancelled: true }

  // 5. Fetch account info
  let account: Account
  try {
    const res = await fetch(`https://${instanceUrl}/api/v1/accounts/verify_credentials`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!res.ok)
      throw new Error(`${res.status}`)
    const data = await res.json()
    account = {
      id: data.id,
      username: data.username,
      displayName: data.display_name || data.username,
      avatarUrl: data.avatar,
    }
  }
  catch {
    return { success: false, error: 'Something went wrong. Please try again.' }
  }

  if (authCancelled)
    return { cancelled: true }

  // 6. Persist credentials
  await storeAuth({ instanceUrl, clientId, clientSecret, accessToken, account })
  return { success: true, account }
}
