# Mastodon OAuth Login & Onboarding — Design Spec

**Date:** 2026-03-19
**Status:** Approved
**Scope:** Single-account OAuth login, settings view, and first-run onboarding inside the side panel.

---

## Overview

Users connect one Mastodon account to the extension. All login and account management lives inside the side panel as a Settings view. On first open, an onboarding Welcome screen greets the user and guides them through authorization.

---

## Architecture

### Component split

The side panel (`entrypoints/sidepanel/`) hosts two Vue views toggled by a reactive router state:

- **`PostView`** — future posting UI (placeholder for now)
- **`SettingsView`** — onboarding / account management

### Auth module

A plain TypeScript module `services/authService.ts` owns all Mastodon OAuth logic:

- Registering the app with the instance (`POST /api/v1/apps`)
- Launching the OAuth popup via `browser.identity.launchWebAuthFlow`
- Exchanging the authorization code for an access token (`POST /oauth/token`)
- Fetching account info (`GET /api/v1/accounts/verify_credentials`)
- Reading and writing credentials in `browser.storage.local`
- Clearing credentials on logout

The side panel never calls the Mastodon API or `browser.identity` directly. It sends messages to the background service worker (`entrypoints/background.ts`), which imports `authService` and handles them via `browser.runtime.onMessage`.

**Why background?** `browser.identity.launchWebAuthFlow` must be called from a privileged context (background), not a side panel page.

### Message types

| Message (side panel → background)             | Response                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| `{ type: "auth:start", instanceUrl: string }` | `{ success: true, account: Account }` or `{ success: false, error: string }` |
| `{ type: "auth:cancel" }`                     | `{ cancelled: true }`                                                        |
| `{ type: "auth:logout" }`                     | `{ success: true }`                                                          |

### Storage schema

One record in `browser.storage.local`:

```ts
interface StoredAuth {
  instanceUrl: string // normalized: no scheme, no trailing slash, e.g. "mastodon.social"
  clientId: string
  clientSecret: string
  accessToken: string
  account: {
    id: string // stored for future use (e.g. constructing post URLs)
    username: string
    displayName: string
    avatarUrl: string
  }
}
```

On side panel load, the extension reads storage once to determine the initial view (Welcome or Settings-connected).

---

## OAuth Data Flow

### Instance URL normalization

Before any API call, `authService` normalizes the user-supplied instance URL:

- Strip `https://` or `http://` scheme if present
- Strip trailing `/`
- Store the result (e.g. `"mastodon.social"`)
- All API calls use `https://<normalizedUrl>/...`

### OAuth scopes

The extension requests `read write` scopes. `read` is needed for `verify_credentials`; `write` is needed for posting statuses (future).

### Redirect URI

The redirect URI is obtained at runtime via `browser.identity.getRedirectURL()`, which returns the correct platform-specific value automatically:

- Chrome: `https://<extension-id>.chromiumapp.org/`
- Firefox: `https://<extension-id>.extensions.allizom.org/`

This value is passed as `redirect_uris` in the app registration call and as `redirect_uri` in the token exchange call.

### Authorization sequence

1. User enters instance URL and taps **Authorize**
2. Side panel sends the raw user input as `{ type: "auth:start", instanceUrl }` to background (no normalization in the side panel)
3. Background (`authService`) normalizes the URL, then calls `POST https://<instance>/api/v1/apps` with `client_name`, `redirect_uris` (from `getRedirectURL()`), and `scopes: "read write"` → receives `client_id` + `client_secret`, persists them
4. Background constructs the authorization URL and calls `browser.identity.launchWebAuthFlow({ url, interactive: true })`
5. User approves in the managed popup; Mastodon redirects to the extension callback URL with `?code=...`
6. Background checks whether `auth:cancel` has been received (see Cancel flow below); if cancelled, stops here
7. Background extracts the code, calls `POST /oauth/token` → receives `access_token`, persists it
8. Background calls `GET /api/v1/accounts/verify_credentials` → receives account info, persists it
9. Background replies `{ success: true, account }` to the side panel
10. `SettingsView` reactively updates to show the connected account

### Cancel flow

`browser.identity.launchWebAuthFlow` has no native cancellation. The Cancel button works as follows:

1. Side panel sends `{ type: "auth:cancel" }` to background and immediately navigates back to screen ② — it does not wait for the `{ cancelled: true }` response and may ignore it
2. Background sets an internal `cancelled` flag for the active auth request
3. When `launchWebAuthFlow` resolves or rejects, if `cancelled` is true the result is discarded — no storage changes, no reply to the side panel
4. Background replies `{ cancelled: true }` to the `auth:cancel` message immediately

---

## Logout Flow

1. User taps **Log out** in the account card
2. Side panel sends `{ type: "auth:logout" }` to background
3. Background calls `browser.storage.local.clear()` and replies `{ success: true }`
4. Side panel navigates back to the Welcome screen (①)

No confirmation dialog is shown — credentials can be re-added immediately.

---

## UI Screens

The side panel transitions through four states:

### ① Welcome screen _(first open, no account stored)_

- Extension logo/icon
- Name and one-line description: "Post to Mastodon directly from your browser sidebar."
- **Get started** button → navigates to ②

### ② Connect account _(enter instance URL)_

- Back link → returns to ①
- Heading: "Connect account"
- Sub-text: "Enter your Mastodon server address to begin."
- Text input labelled **Instance URL** (placeholder: `mastodon.social`)
- **Authorize →** button → sends `auth:start` to background, transitions to ③
- Inline error area below the input (hidden by default, shown on error)

### ③ Authorizing… _(OAuth in progress)_

**Default state:**

- Spinner animation
- Heading: "Connecting…"
- Sub-text: "A window opened for you to authorize Soloposting on `<instance>`."
- **Cancel** button → sends `auth:cancel`, returns to ②

**Error state** (token exchange failure):

- Error icon
- Heading: "Connection failed"
- Error message (from the response or generic: "Something went wrong. Please try again.")
- **Try again** button → re-runs the full flow from step 3 (re-registers the app and re-launches the OAuth popup; previously stored `client_id`/`client_secret` are overwritten)
- **Cancel** button → returns to ②

### ④ Settings — connected

- Heading: "Account"
- "Connected" badge (green dot + label)
- Account card containing:
  - Avatar, display name, `@username@instance`
  - Divider
  - **Log out** row (red text) → triggers logout flow → returns to ①
- **✦ Start Posting** primary button (bottom) → navigates to `PostView`

---

## Error Handling

All errors are shown inline on the screen where they occur. No modals or toasts.

| Scenario                                          | Screen                      | Behaviour                                                                                                                                                                  |
| ------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instance URL unreachable or not a Mastodon server | ② Connect                   | Inline error below input: "Couldn't reach this instance. Check the URL and try again."                                                                                     |
| User closes or cancels the OAuth popup            | ③ Authorizing               | No error shown — background discards the result; side panel (already on ② via Cancel, or still on ③ if the popup was closed without pressing Cancel) returns to ② silently |
| Token exchange or `verify_credentials` fails      | ③ Authorizing (error state) | Error message + **Try again** button; retry re-runs from step 3                                                                                                            |

Errors clear automatically when the user retries or navigates away.

---

## Known Limitations

- **MV3 service worker lifecycle:** The background service worker may be terminated while `launchWebAuthFlow` is in progress. If this happens, the OAuth popup may close without completing. This is accepted risk for the initial implementation; a keep-alive strategy can be added later if it proves to be a problem in practice.

---

## Out of Scope

- Multiple accounts / instance switching
- Posting preferences or defaults
- Content warning defaults
- Any part of the posting UI (`PostView` is a placeholder)
