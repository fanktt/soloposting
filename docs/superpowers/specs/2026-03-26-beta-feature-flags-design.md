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
  vite: () => ({
    define: {
      __BETA__: JSON.stringify(process.env.NODE_ENV !== 'production'),
    },
  }),
  // ... existing config
})
```

A `env.d.ts` file declares the global `__BETA__` constant for TypeScript.

Vite replaces `__BETA__` with a literal `true` or `false` at compile time. Rollup's tree-shaking removes `if (false) { ... }` branches entirely from production output.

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
- DraftView route branch: wrap with `v-if="isBeta('drafts')"`

**draftService.ts:**
- No changes. The service layer is untouched; UI entry points are gated.

### 4. Files to Create

| File | Purpose |
|------|---------|
| `services/betaFeatures.ts` | Beta feature registry |
| `env.d.ts` | TypeScript declaration for `__BETA__` |

### 5. Files to Modify

| File | Change |
|------|--------|
| `wxt.config.ts` | Add `vite.define.__BETA__` |
| `entrypoints/sidepanel/views/SettingsView.vue` | Guard Drafts + Focus Mode toggles |
| `entrypoints/sidepanel/views/PostView.vue` | Guard Save button, Drafts nav, Focus Mode storage reads |
| `entrypoints/sidepanel/App.vue` | Guard DraftView route |
