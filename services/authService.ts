import type { Account, AuthStartResponse, StoredAuth } from '../types/auth'
import type { EncryptedField } from './cryptoService'
import { clearKey, decrypt, encrypt } from './cryptoService'

const STORAGE_KEY = 'auth'
const BASE_OAUTH_SCOPES = 'read:accounts write:statuses'
const MEDIA_OAUTH_SCOPE = 'write:media'
let authCancelled = false

const RE_PROTO = /^https?:\/\//i
const RE_TRAILING_SLASH = /\/+$/
const RE_VALID_HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i

export function normalizeInstanceUrl(url: string): string {
  return url
    .replace(RE_PROTO, '')
    .replace(RE_TRAILING_SLASH, '')
}

export function isValidInstanceUrl(url: string): boolean {
  const normalized = normalizeInstanceUrl(url)
  return RE_VALID_HOSTNAME.test(normalized)
}

// Internal encrypted storage shape (transparent to consumers)
interface StoredAuthEncrypted {
  instanceUrl: string
  clientId: string
  scopes?: string
  encryptedSecret: EncryptedField
  encryptedToken: EncryptedField
  account: Account
}

function scopesFor(includeMedia = false): string {
  return includeMedia ? `${BASE_OAUTH_SCOPES} ${MEDIA_OAUTH_SCOPE}` : BASE_OAUTH_SCOPES
}

function scopeSet(scopes: string): Set<string> {
  return new Set(scopes.split(/\s+/).filter(Boolean))
}

function hasRequiredScopes(scopes: string | undefined, required: string): boolean {
  const granted = scopeSet(scopes ?? BASE_OAUTH_SCOPES)
  return [...scopeSet(required)].every(scope => granted.has(scope))
}

export function hasMediaUploadScope(auth: StoredAuth): boolean {
  return hasRequiredScopes(auth.scopes, MEDIA_OAUTH_SCOPE)
}

export async function getStoredAuth(): Promise<StoredAuth | null> {
  const raw = await getStoredAuthEncrypted()
  if (!raw)
    return null
  if (!hasRequiredScopes(raw.scopes, BASE_OAUTH_SCOPES))
    return null

  const stored = raw
  return {
    instanceUrl: stored.instanceUrl,
    clientId: stored.clientId,
    clientSecret: await decrypt(stored.encryptedSecret),
    accessToken: await decrypt(stored.encryptedToken),
    scopes: stored.scopes ?? BASE_OAUTH_SCOPES,
    account: stored.account,
  }
}

async function getStoredAuthEncrypted(): Promise<StoredAuthEncrypted | undefined> {
  const result = await browser.storage.local.get(STORAGE_KEY)
  return result[STORAGE_KEY] as StoredAuthEncrypted | undefined
}

export async function cleanupInvalidStoredAuth(): Promise<void> {
  const raw = await getStoredAuthEncrypted()
  if (!raw || hasRequiredScopes(raw.scopes, BASE_OAUTH_SCOPES))
    return

  await revokeAndClearStoredAuth(raw)
}

async function storeAuth(data: StoredAuth, scopes: string): Promise<void> {
  const encrypted: StoredAuthEncrypted = {
    instanceUrl: data.instanceUrl,
    clientId: data.clientId,
    scopes,
    encryptedSecret: await encrypt(data.clientSecret),
    encryptedToken: await encrypt(data.accessToken),
    account: data.account,
  }
  await browser.storage.local.set({ [STORAGE_KEY]: encrypted })
}

export async function logout(): Promise<void> {
  const raw = await getStoredAuthEncrypted()
  await revokeAndClearStoredAuth(raw)
}

async function decryptStoredAuth(raw: StoredAuthEncrypted): Promise<StoredAuth> {
  return {
    instanceUrl: raw.instanceUrl,
    clientId: raw.clientId,
    clientSecret: await decrypt(raw.encryptedSecret),
    accessToken: await decrypt(raw.encryptedToken),
    scopes: raw.scopes ?? BASE_OAUTH_SCOPES,
    account: raw.account,
  }
}

function revokeStoredAuth(stored: StoredAuth): void {
  // Best-effort: revoke token on the server. Clear or replace storage regardless.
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

async function revokeAndClearStoredAuth(raw: StoredAuthEncrypted | undefined): Promise<void> {
  let stored: StoredAuth | null = null
  if (raw) {
    try {
      stored = await decryptStoredAuth(raw)
    }
    catch {
      stored = null
    }
  }

  await Promise.all([browser.storage.local.remove(STORAGE_KEY), clearKey()])
  if (stored)
    revokeStoredAuth(stored)
}

export function cancelAuth(): void {
  authCancelled = true
}

export async function startAuth(rawInstanceUrl: string, options: { includeMedia?: boolean } = {}): Promise<AuthStartResponse> {
  authCancelled = false
  const instanceUrl = normalizeInstanceUrl(rawInstanceUrl)
  const redirectUri = browser.identity.getRedirectURL()
  const requestedScopes = scopesFor(options.includeMedia)
  const previousRaw = await getStoredAuthEncrypted()

  // 1. Register app with the Mastodon instance
  let clientId: string
  let clientSecret: string
  try {
    const res = await fetch(`https://${instanceUrl}/api/v1/apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Solo Posting',
        redirect_uris: redirectUri,
        scopes: requestedScopes,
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
  authUrl.searchParams.set('scope', requestedScopes)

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

  // 6. Persist credentials (encrypted)
  await storeAuth({ instanceUrl, clientId, clientSecret, accessToken, scopes: requestedScopes, account }, requestedScopes)
  if (previousRaw) {
    decryptStoredAuth(previousRaw)
      .then((previous) => {
        if (previous.accessToken !== accessToken)
          revokeStoredAuth(previous)
      })
      .catch(() => {})
  }
  return { success: true, account }
}
