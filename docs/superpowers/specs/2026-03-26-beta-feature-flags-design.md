# Beta Feature Flags

## Problem

Drafts and Focus Mode are implemented but not sufficiently tested. They should be hidden from production builds while remaining accessible during local development.

## Solution

Build-time feature flag mechanism using Vite's `define` + a centralized beta feature registry.

## Design

### 1. Build-time Constant

Inject `__BETA__` via Vite `define` in `wxt.config.ts`:

- `pnpm run dev` / `pnpm run dev:firefox` → `__BETA__ = true`
- `pnpm run build` / `pnpm run build:firefox` → `__BETA__ = false`

```ts
// wxt.config.ts
export default defineConfig({
  vite: env => ({
    define: {
      __BETA__: env.mode !== 'production',
    },
  }),
  // ... existing config
})
```

Uses WXT's `ConfigEnv.mode` (which is `'development'` for `wxt dev` and `'production'` for `wxt build`/`wxt zip`) rather than `process.env.NODE_ENV`.

TypeScript declaration at project root:

```ts
// env.d.ts
declare const __BETA__: boolean
```

Vite replaces `__BETA__` with a literal `true` or `false` at compile time.

### 2. Beta Feature Registry

`services/betaFeatures.ts` — single source of truth for all beta features:

```ts
const BETA_FEATURES = {
  drafts: __BETA__,
  focusMode: __BETA__,
} as const

type BetaFeature = keyof typeof BETA_FEATURES

export function isBeta(feature: BetaFeature): boolean {
  return BETA_FEATURES[feature]
}
```

- New beta features: add a key to `BETA_FEATURES`
- Feature graduates: remove the key and all `isBeta()` guards from components

### 3. Component Integration

**SettingsView:**
- Wrap Drafts toggle row with `v-if="isBeta('drafts')"`
- Wrap Focus Mode toggle row with `v-if="isBeta('focusMode')"`

**PostView:**
- Save button: change `v-if="draftsEnabled"` → `v-if="isBeta('drafts') && draftsEnabled"`
- Bottom bar Drafts link: same guard
- Focus Mode storage read: guard with `isBeta('focusMode')` in `onMounted` — if false, `focusModeEnabled` stays at default `false`
- Focus Mode storage change listener: guard the handler so production ignores changes

**App.vue:**
- DraftView: use conditional `defineAsyncComponent` so the entire component is excluded from the production bundle:
  ```ts
  const DraftView = isBeta('drafts')
    ? defineAsyncComponent(() => import('./views/DraftView.vue'))
    : null
  ```
- DraftView route branch: wrap with `v-if="isBeta('drafts')"`

**draftService.ts:**
- No changes. The service layer is untouched; UI entry points are gated.

### 4. What Gets Eliminated vs What Remains

**Eliminated from production bundle:**
- DraftView component (via conditional async import)
- SettingsView toggle rows (via `v-if` on literal `false` → minifier DCE)

**Remains in bundle but inert at runtime:**
- PostView's Focus Mode logic (`scheduleControls`, `updateControlsVisibility`, timers) — these short-circuit immediately because `focusModeEnabled` defaults to `false` and is never set to `true` in production
- PostView's `handleSaveDraft` function and related refs — the Save button is hidden so the function is never called
- PostView's `handleStorageChange` listeners for `draftsEnabled`, `focusModeEnabled`, `loadDraftText`, `drafts` — safe because no UI writes these keys in production

This trade-off is intentional: wrapping every line of Focus Mode logic in `isBeta()` guards would make PostView harder to read for marginal bundle size savings. The runtime cost is zero since all code paths short-circuit.

### 5. Files to Create

| File | Purpose |
|------|---------|
| `services/betaFeatures.ts` | Beta feature registry |
| `env.d.ts` | TypeScript declaration for `__BETA__` |

### 6. Files to Modify

| File | Change |
|------|--------|
| `wxt.config.ts` | Add `vite.define.__BETA__` |
| `entrypoints/sidepanel/views/SettingsView.vue` | Guard Drafts + Focus Mode toggles |
| `entrypoints/sidepanel/views/PostView.vue` | Guard Save button, Drafts nav, Focus Mode storage reads |
| `entrypoints/sidepanel/App.vue` | Conditional async import for DraftView, guard route |

### 7. Verification

- `pnpm run dev` → Drafts and Focus Mode toggles visible in Settings, Save button and Drafts nav visible in PostView, DraftView navigable
- `pnpm run build` → those elements absent from the built extension
- `pnpm run compile` → no TypeScript errors on `__BETA__`
- `pnpm lint` → no ESLint errors on `__BETA__` global
