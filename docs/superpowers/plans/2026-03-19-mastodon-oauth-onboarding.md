# Mastodon OAuth Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Mastodon OAuth login, logout, and onboarding side panel UI from scratch on a clean WXT + Vue 3 starter.

**Architecture:** A `services/authService.ts` module owns all OAuth logic and runs exclusively in the background service worker via `browser.runtime.onMessage`. The side panel (`entrypoints/sidepanel/`) is a Vue 3 app with five views controlled by a reactive `currentView` ref in `App.vue`; it never calls `browser.identity` or the Mastodon API directly.

**Tech Stack:** WXT 0.20, Vue 3 (Composition API + `<script setup>`), TypeScript, Vitest (unit tests for pure logic only — browser APIs are tested manually).

---

## File Map

| File                                              | Status | Responsibility                                                                                           |
| ------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| `types/auth.ts`                                   | Create | Shared TS interfaces: `Account`, `StoredAuth`, message request/response types                            |
| `services/authService.ts`                         | Create | All OAuth logic: normalize URL, register app, launch OAuth, exchange token, fetch account, store, logout |
| `services/__tests__/authService.test.ts`          | Create | Unit tests for `normalizeInstanceUrl` (only pure-function logic)                                         |
| `vitest.config.ts`                                | Create | Vitest configuration                                                                                     |
| `entrypoints/background.ts`                       | Modify | `onMessage` router for `auth:start`, `auth:cancel`, `auth:logout`                                        |
| `wxt.config.ts`                                   | Modify | Add `identity`, `storage`, `sidePanel` permissions                                                       |
| `entrypoints/sidepanel/index.html`                | Create | Side panel HTML entrypoint                                                                               |
| `entrypoints/sidepanel/main.ts`                   | Create | Mount Vue app                                                                                            |
| `entrypoints/sidepanel/App.vue`                   | Create | View router + storage-based initial view detection                                                       |
| `entrypoints/sidepanel/style.css`                 | Create | Global side panel styles (CSS custom properties)                                                         |
| `entrypoints/sidepanel/views/PostView.vue`        | Create | Placeholder for future posting UI                                                                        |
| `entrypoints/sidepanel/views/WelcomeView.vue`     | Create | Screen ①: logo, description, "Get started"                                                               |
| `entrypoints/sidepanel/views/ConnectView.vue`     | Create | Screen ②: instance URL input, inline error, Authorize button                                             |
| `entrypoints/sidepanel/views/AuthorizingView.vue` | Create | Screen ③: spinner / error state, Cancel / Try again                                                      |
| `entrypoints/sidepanel/views/SettingsView.vue`    | Create | Screen ④: account card, Log out, Start Posting                                                           |

---

## Task 1: Install Vitest and write a failing test for `normalizeInstanceUrl`

**Files:**

- Create: `vitest.config.ts`
- Create: `services/__tests__/authService.test.ts`
- Modify: `package.json` (add `test` script + devDependency)

- [ ] **Step 1: Install Vitest**

```bash
npm install -D vitest
```

- [ ] **Step 2: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['**/__tests__/**/*.test.ts'],
    exclude: ['node_modules', '.output', '.wxt'],
  },
})
```

- [ ] **Step 3: Add test script to `package.json`**

In the `"scripts"` block, add:

```json
"test": "vitest run"
```

- [ ] **Step 4: Create `services/__tests__/authService.test.ts` with failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { normalizeInstanceUrl } from '../authService'

describe('normalizeInstanceUrl', () => {
  it('strips https scheme', () => {
    expect(normalizeInstanceUrl('https://mastodon.social')).toBe('mastodon.social')
  })
  it('strips http scheme', () => {
    expect(normalizeInstanceUrl('http://mastodon.social')).toBe('mastodon.social')
  })
  it('strips trailing slash', () => {
    expect(normalizeInstanceUrl('mastodon.social/')).toBe('mastodon.social')
  })
  it('handles https with trailing slash', () => {
    expect(normalizeInstanceUrl('https://mastodon.social/')).toBe('mastodon.social')
  })
  it('passes through a clean url unchanged', () => {
    expect(normalizeInstanceUrl('mastodon.social')).toBe('mastodon.social')
  })
})
```

- [ ] **Step 5: Run tests — expect FAIL (module not found)**

```bash
npm test
```

Expected: `Cannot find module '../authService'`

---

## Task 2: Define shared types

**Files:**

- Create: `types/auth.ts`

- [ ] **Step 1: Create `types/auth.ts`**

```ts
export interface Account {
  id: string
  username: string
  displayName: string
  avatarUrl: string
}

export interface StoredAuth {
  instanceUrl: string // normalized: no scheme, no trailing slash
  clientId: string
  clientSecret: string
  accessToken: string
  account: Account
}

// Messages from side panel → background
export interface AuthStartMessage {
  type: 'auth:start'
  instanceUrl: string
}

export interface AuthCancelMessage {
  type: 'auth:cancel'
}

export interface AuthLogoutMessage {
  type: 'auth:logout'
}

export type AuthMessage = AuthStartMessage | AuthCancelMessage | AuthLogoutMessage

// Responses from background → side panel
export type AuthStartResponse
  = | { success: true, account: Account }
    | { success: false, error: string }
    | { cancelled: true }

export interface AuthLogoutResponse {
  success: true
}
```

- [ ] **Step 2: Commit**

```bash
git add types/auth.ts
git commit -m "feat: add shared auth types"
```

---

## Task 3: Implement `normalizeInstanceUrl` and make tests pass

**Files:**

- Create: `services/authService.ts`

- [ ] **Step 1: Create `services/authService.ts` with the normalize function only**

```ts
import type { Account, AuthStartResponse, StoredAuth } from '@/types/auth'

const STORAGE_KEY = 'auth'
const authCancelled = false

export function normalizeInstanceUrl(url: string): string {
  return url
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
}
```

- [ ] **Step 2: Run tests — expect PASS**

```bash
npm test
```

Expected: all 5 tests pass.

- [ ] **Step 3: Commit**

```bash
git add services/authService.ts services/__tests__/authService.test.ts vitest.config.ts package.json
git commit -m "feat: add normalizeInstanceUrl with tests"
```

---

## Task 4: Implement `authService` — full OAuth flow

**Files:**

- Modify: `services/authService.ts`

Add the following functions below `normalizeInstanceUrl`. All functions use `browser.*` APIs and call the Mastodon REST API.

- [ ] **Step 1: Add storage helpers and `cancelAuth`**

Append to `services/authService.ts`:

```ts
export async function getStoredAuth(): Promise<StoredAuth | null> {
  const result = await browser.storage.local.get(STORAGE_KEY)
  return (result[STORAGE_KEY] as StoredAuth) ?? null
}

async function storeAuth(data: StoredAuth): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: data })
}

export async function logout(): Promise<void> {
  await browser.storage.local.clear()
}

export function cancelAuth(): void {
  authCancelled = true
}
```

- [ ] **Step 2: Add `startAuth`**

Append to `services/authService.ts`:

```ts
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
        scopes: 'read write',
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
  authUrl.searchParams.set('scope', 'read write')

  let callbackUrl: string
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
  const code = new URL(callbackUrl).searchParams.get('code')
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
```

- [ ] **Step 3: Run tests to confirm they still pass (no regression)**

```bash
npm test
```

Expected: 5 tests pass.

- [ ] **Step 4: Commit**

```bash
git add services/authService.ts
git commit -m "feat: implement authService OAuth flow"
```

---

## Task 5: Wire background service worker

**Files:**

- Modify: `entrypoints/background.ts`

- [ ] **Step 1: Replace the stub with the message router**

```ts
import type { AuthMessage } from '@/types/auth'
import { cancelAuth, logout, startAuth } from '@/services/authService'

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: AuthMessage, _sender, sendResponse) => {
      if (message.type === 'auth:start') {
        startAuth(message.instanceUrl).then(sendResponse)
        return true // keep message channel open for async response
      }

      if (message.type === 'auth:cancel') {
        cancelAuth()
        sendResponse({ cancelled: true })
        return false
      }

      if (message.type === 'auth:logout') {
        logout().then(() => sendResponse({ success: true }))
        return true
      }
    }
  )
})
```

- [ ] **Step 2: Run tests (confirm no regression)**

```bash
npm test
```

- [ ] **Step 3: Commit**

```bash
git add entrypoints/background.ts
git commit -m "feat: wire background message router for auth"
```

---

## Task 6: Scaffold side panel entrypoint

**Files:**

- Modify: `wxt.config.ts`
- Create: `entrypoints/sidepanel/index.html`
- Create: `entrypoints/sidepanel/main.ts`
- Create: `entrypoints/sidepanel/App.vue`
- Create: `entrypoints/sidepanel/style.css`
- Create: `entrypoints/sidepanel/views/PostView.vue`

- [ ] **Step 1: Update `wxt.config.ts` to add permissions**

```ts
import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    permissions: ['identity', 'storage', 'sidePanel'],
  },
})
```

- [ ] **Step 2: Create `entrypoints/sidepanel/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Soloposting</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
```

- [ ] **Step 3: Create `entrypoints/sidepanel/main.ts`**

```ts
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')
```

- [ ] **Step 4: Create `entrypoints/sidepanel/style.css`**

```css
:root {
  --color-bg: #1a1a2e;
  --color-surface: rgba(255, 255, 255, 0.05);
  --color-border: rgba(255, 255, 255, 0.1);
  --color-text: #ffffff;
  --color-text-muted: rgba(255, 255, 255, 0.45);
  --color-accent: #6364ff;
  --color-accent-end: #a78bfa;
  --color-success: #4ade80;
  --color-danger: #f87171;
  --radius: 8px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background: var(--color-bg);
  color: var(--color-text);
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  font-size: 14px;
  min-width: 320px;
}

#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
```

- [ ] **Step 5: Create placeholder `entrypoints/sidepanel/views/PostView.vue`**

```vue
<template>
  <div class="post-view">
    <p>Posting coming soon.</p>
  </div>
</template>

<style scoped>
.post-view {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  color: var(--color-text-muted);
}
</style>
```

- [ ] **Step 6: Create minimal `entrypoints/sidepanel/App.vue` (scaffold only)**

```vue
<script lang="ts" setup>
import { ref } from 'vue'

const ready = ref(true)
</script>

<template>
  <div v-if="ready">
    Sidepanel scaffold — views coming next.
  </div>
</template>
```

- [ ] **Step 7: Start dev server and verify side panel loads**

```bash
npm run dev
```

Load the extension in Chrome (`chrome://extensions` → Load unpacked → select `.output/chrome-mv3/`). Open the side panel via the browser's side panel button (⊞ in the toolbar). Confirm you see "Sidepanel scaffold — views coming next."

- [ ] **Step 8: Commit**

```bash
git add wxt.config.ts entrypoints/sidepanel/
git commit -m "feat: scaffold side panel entrypoint"
```

---

## Task 7: Implement WelcomeView (screen ①)

**Files:**

- Create: `entrypoints/sidepanel/views/WelcomeView.vue`

WelcomeView shows the extension logo, name, description, and a "Get started" button. It emits a `navigate` event with `'connect'` when the button is clicked.

- [ ] **Step 1: Create `entrypoints/sidepanel/views/WelcomeView.vue`**

```vue
<script lang="ts" setup>
defineEmits<{ navigate: [view: string] }>()
</script>

<template>
  <div class="welcome">
    <div class="icon">
      🐘
    </div>
    <h1>Soloposting</h1>
    <p class="desc">
      Post to Mastodon directly from your browser sidebar.
    </p>
    <button class="btn-primary" @click="$emit('navigate', 'connect')">
      Get started
    </button>
  </div>
</template>

<style scoped>
.welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 32px 24px;
  gap: 12px;
  text-align: center;
}
.icon {
  font-size: 48px;
  margin-bottom: 4px;
}
h1 {
  font-size: 20px;
  font-weight: 700;
}
.desc {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 24px;
}
.btn-primary {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
```

- [ ] **Step 2: Commit**

```bash
git add entrypoints/sidepanel/views/WelcomeView.vue
git commit -m "feat: add WelcomeView"
```

---

## Task 8: Implement ConnectView (screen ②)

**Files:**

- Create: `entrypoints/sidepanel/views/ConnectView.vue`

ConnectView lets the user enter their instance URL. On "Authorize", it emits `navigate` with `{ view: 'authorizing', instanceUrl }`. On "Back", it emits `navigate` with `'welcome'`.

Per the spec, the instance-unreachable error belongs on **this screen** (② Connect), not on screen ③. To achieve this, AuthorizingView detects instance-unreachable errors and emits `navigate` back to `{ view: 'connect', error: '...' }`. ConnectView accepts an optional `instanceError` prop and shows it inline below the input.

- [ ] **Step 1: Create `entrypoints/sidepanel/views/ConnectView.vue`**

```vue
<script lang="ts" setup>
import { ref } from 'vue'

const props = defineProps<{ instanceError?: string }>()

const emit = defineEmits<{
  navigate: [payload: string | { view: string, instanceUrl: string }]
}>()

const instanceUrl = ref('')
const localError = ref('')

// Show prop error on mount (set when redirected back from AuthorizingView)
const displayError = () => props.instanceError || localError.value

function authorize() {
  localError.value = ''
  if (!instanceUrl.value.trim()) {
    localError.value = 'Please enter an instance URL.'
    return
  }
  emit('navigate', { view: 'authorizing', instanceUrl: instanceUrl.value.trim() })
}
</script>

<template>
  <div class="connect">
    <button class="back" @click="$emit('navigate', 'welcome')">
      ← Back
    </button>
    <h2>Connect account</h2>
    <p class="sub">
      Enter your Mastodon server address to begin.
    </p>
    <label class="field">
      <span class="label">Instance URL</span>
      <input
        v-model="instanceUrl"
        type="text"
        placeholder="mastodon.social"
        @keydown.enter="authorize"
      >
      <span v-if="displayError()" class="error">{{ displayError() }}</span>
    </label>
    <button class="btn-primary" @click="authorize">
      Authorize →
    </button>
  </div>
</template>

<style scoped>
.connect {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  gap: 8px;
}
.back {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  margin-bottom: 16px;
  padding: 0;
}
h2 {
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 4px;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--color-text-muted);
}
input {
  padding: 10px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: 13px;
  font-family: monospace;
  outline: none;
}
input:focus {
  border-color: var(--color-accent);
}
.error {
  color: var(--color-danger);
  font-size: 12px;
}
.btn-primary {
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  margin-top: auto;
}
</style>
```

- [ ] **Step 2: Commit**

```bash
git add entrypoints/sidepanel/views/ConnectView.vue
git commit -m "feat: add ConnectView"
```

---

## Task 9: Implement AuthorizingView (screen ③)

**Files:**

- Create: `entrypoints/sidepanel/views/AuthorizingView.vue`

AuthorizingView sends `auth:start` to the background on mount. It shows a spinner while waiting. On success it emits `navigate` with `'settings'`. On cancel it emits `navigate` with `'connect'`. On error it shows the error state with a "Try again" button (re-sends `auth:start`) and a "Cancel" button.

The `instanceUrl` prop is the raw value from ConnectView — normalization happens in `authService`.

**Instance-unreachable errors route back to ConnectView (screen ②)**, not shown on this screen. All other errors (token exchange, `verify_credentials`) show the error state on this screen (③).

- [ ] **Step 1: Create `entrypoints/sidepanel/views/AuthorizingView.vue`**

```vue
<script lang="ts" setup>
import type { AuthStartResponse } from '@/types/auth'
import { onMounted, ref } from 'vue'

const props = defineProps<{ instanceUrl: string }>()

const emit = defineEmits<{
  navigate: [payload: string | { view: string, error: string }]
}>()

const INSTANCE_ERROR = 'Couldn\'t reach this instance. Check the URL and try again.'

const errorMsg = ref('')
const isError = ref(false)

async function startAuth() {
  isError.value = false
  errorMsg.value = ''

  let response: AuthStartResponse
  try {
    response = await browser.runtime.sendMessage({
      type: 'auth:start',
      instanceUrl: props.instanceUrl,
    })
  }
  catch {
    // Message port closed (e.g. background was terminated) — treat as error
    isError.value = true
    errorMsg.value = 'Something went wrong. Please try again.'
    return
  }

  if ('cancelled' in response)
    return // user already navigated away via Cancel

  if (response.success) {
    emit('navigate', 'settings')
    return
  }

  // Empty error string = user closed OAuth popup without authorizing
  if (!response.error) {
    emit('navigate', 'connect')
    return
  }

  // Instance-unreachable error → route back to ConnectView to show inline
  if (response.error === INSTANCE_ERROR) {
    emit('navigate', { view: 'connect', error: response.error })
    return
  }

  // All other errors (token exchange, verify_credentials) → show on this screen
  isError.value = true
  errorMsg.value = response.error
}

function cancel() {
  browser.runtime.sendMessage({ type: 'auth:cancel' }).catch(() => {})
  emit('navigate', 'connect')
}

onMounted(startAuth)
</script>

<template>
  <div class="authorizing">
    <!-- Spinner state -->
    <template v-if="!isError">
      <div class="spinner" />
      <h2>Connecting…</h2>
      <p class="sub">
        A window opened for you to authorize Soloposting on
        <strong>{{ instanceUrl }}</strong>.
      </p>
      <button class="btn-ghost" @click="cancel">
        Cancel
      </button>
    </template>

    <!-- Error state -->
    <template v-else>
      <div class="error-icon">
        ✕
      </div>
      <h2>Connection failed</h2>
      <p class="sub">
        {{ errorMsg }}
      </p>
      <button class="btn-primary" @click="startAuth">
        Try again
      </button>
      <button class="btn-ghost" @click="cancel">
        Cancel
      </button>
    </template>
  </div>
</template>

<style scoped>
.authorizing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 32px 24px;
  gap: 12px;
  text-align: center;
}
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 8px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.error-icon {
  font-size: 32px;
  color: var(--color-danger);
  margin-bottom: 8px;
}
h2 {
  font-size: 18px;
  font-weight: 700;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: 16px;
}
.btn-primary {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.btn-ghost {
  width: 100%;
  max-width: 240px;
  padding: 12px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: 13px;
  cursor: pointer;
}
</style>
```

- [ ] **Step 2: Commit**

```bash
git add entrypoints/sidepanel/views/AuthorizingView.vue
git commit -m "feat: add AuthorizingView"
```

---

## Task 10: Implement SettingsView (screen ④)

**Files:**

- Create: `entrypoints/sidepanel/views/SettingsView.vue`

SettingsView reads the stored account from `browser.storage.local` on mount. Shows the account card with avatar, display name, handle, and a "Log out" row. A "Start Posting" button navigates to `PostView`.

- [ ] **Step 1: Create `entrypoints/sidepanel/views/SettingsView.vue`**

```vue
<script lang="ts" setup>
import type { Account } from '@/types/auth'
import { onMounted, ref } from 'vue'

const emit = defineEmits<{ navigate: [view: string] }>()

const account = ref<Account | null>(null)

const instanceUrl = ref('')

onMounted(async () => {
  const result = await browser.storage.local.get('auth')
  account.value = result.auth?.account ?? null
  instanceUrl.value = result.auth?.instanceUrl ?? ''
})

async function logout() {
  await browser.runtime.sendMessage({ type: 'auth:logout' })
  emit('navigate', 'welcome')
}
</script>

<template>
  <div class="settings">
    <h2>Account</h2>

    <div v-if="account" class="account-section">
      <!-- Connected badge -->
      <div class="badge">
        <span class="dot" />
        Connected
      </div>

      <!-- Account card -->
      <div class="card">
        <div class="card-main">
          <img
            v-if="account.avatarUrl"
            :src="account.avatarUrl"
            class="avatar"
            alt="avatar"
          >
          <div v-else class="avatar-placeholder">
            🐘
          </div>
          <div class="info">
            <div class="name">
              {{ account.displayName }}
            </div>
            <div class="handle">
              @{{ account.username }}@{{ instanceUrl }}
            </div>
          </div>
        </div>
        <div class="divider" />
        <button class="logout-row" @click="logout">
          <span>✕</span>
          Log out
        </button>
      </div>
    </div>

    <div v-else class="loading">
      Loading…
    </div>

    <button class="btn-primary" @click="$emit('navigate', 'post')">
      ✦ Start Posting
    </button>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px;
  gap: 16px;
}
h2 {
  font-size: 18px;
  font-weight: 700;
}
.account-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-success);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-success);
}
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
}
.card-main {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
}
.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.avatar-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}
.info {
  min-width: 0;
}
.name {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.handle {
  font-size: 11px;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.divider {
  height: 1px;
  background: var(--color-border);
}
.logout-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 14px;
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}
.loading {
  color: var(--color-text-muted);
  font-size: 13px;
}
.btn-primary {
  margin-top: auto;
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, var(--color-accent), var(--color-accent-end));
  border: none;
  border-radius: var(--radius);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
</style>
```

- [ ] **Step 2: Commit**

```bash
git add entrypoints/sidepanel/views/SettingsView.vue
git commit -m "feat: add SettingsView"
```

---

## Task 11: Wire App.vue — view routing and initial state

**Files:**

- Modify: `entrypoints/sidepanel/App.vue`

App.vue reads `browser.storage.local` on mount to pick the initial view (`welcome` or `settings`). It routes between views by listening to `navigate` events from children and maintaining `currentView`, `instanceUrl`, and `connectError` refs.

`connectError` carries an error string back to ConnectView when AuthorizingView detects an instance-unreachable error (spec: that error belongs on screen ②).

- [ ] **Step 1: Replace `App.vue` with the full implementation**

```vue
<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import AuthorizingView from './views/AuthorizingView.vue'
import ConnectView from './views/ConnectView.vue'
import PostView from './views/PostView.vue'
import SettingsView from './views/SettingsView.vue'
import WelcomeView from './views/WelcomeView.vue'

type ViewName = 'welcome' | 'connect' | 'authorizing' | 'settings' | 'post'

const currentView = ref<ViewName>('welcome')
const instanceUrl = ref('')
const connectError = ref('')
const ready = ref(false)

onMounted(async () => {
  const result = await browser.storage.local.get('auth')
  currentView.value = result.auth ? 'settings' : 'welcome'
  ready.value = true
})

function navigate(payload: string | { view: string, instanceUrl?: string, error?: string }) {
  if (typeof payload === 'string') {
    if (payload !== 'connect')
      connectError.value = ''
    currentView.value = payload as ViewName
  }
  else {
    if (payload.instanceUrl)
      instanceUrl.value = payload.instanceUrl
    connectError.value = payload.error ?? ''
    currentView.value = payload.view as ViewName
  }
}
</script>

<template>
  <template v-if="ready">
    <WelcomeView
      v-if="currentView === 'welcome'"
      @navigate="navigate"
    />
    <ConnectView
      v-else-if="currentView === 'connect'"
      :instance-error="connectError"
      @navigate="navigate"
    />
    <AuthorizingView
      v-else-if="currentView === 'authorizing'"
      :instance-url="instanceUrl"
      @navigate="navigate"
    />
    <SettingsView
      v-else-if="currentView === 'settings'"
      @navigate="navigate"
    />
    <PostView
      v-else-if="currentView === 'post'"
    />
  </template>
</template>
```

- [ ] **Step 2: Run tests to confirm no regression**

```bash
npm test
```

Expected: 5 tests pass.

- [ ] **Step 3: Build and do a full manual test in Chrome**

```bash
npm run build
```

Load `.output/chrome-mv3/` in Chrome. Open the side panel. Walk through:

1. First open → Welcome screen visible
2. Click "Get started" → ConnectView visible
3. Click "Back" → Welcome screen visible
4. Click "Get started" → ConnectView visible
5. Enter `mastodon.social`, click "Authorize" → Authorizing screen (spinner visible, instance URL shown)
6. OAuth popup opens in Chrome → authorize with your Mastodon account
7. After authorization → Settings screen visible, account name and handle shown
8. Click "Start Posting" → PostView placeholder visible
9. Reload extension → Settings screen loads immediately (no Welcome screen)
10. Click "Log out" → Welcome screen visible
11. Reload extension → Welcome screen (storage cleared)

- [ ] **Step 4: Test error path — invalid instance**

1. Open side panel, click "Get started"
2. Enter `not-a-real-instance-xyz.example`
3. Click "Authorize" → Authorizing screen (spinner briefly visible)
4. Should route **back to ConnectView** with inline error below the input: "Couldn't reach this instance. Check the URL and try again."

- [ ] **Step 5: Test cancel path**

1. Open side panel, click "Get started"
2. Enter `mastodon.social`, click "Authorize" → OAuth popup opens
3. Click "Cancel" in the extension (not in the OAuth popup) → ConnectView immediately
4. (Optional) Close the OAuth popup → no crash, no error shown

- [ ] **Step 6: Commit**

```bash
git add entrypoints/sidepanel/App.vue
git commit -m "feat: wire App.vue view router with storage-based initial state"
```

---

## Done

All five views are implemented and wired. The OAuth flow is handled entirely in the background service worker via `authService`. The side panel never directly calls `browser.identity` or the Mastodon API.

Next feature: implement `PostView` (posting statuses to Mastodon).
