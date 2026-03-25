# Dark / Light Mode Implementation Plan

## Goal

Add a theme toggle (dark / light) in the Settings view, persisted across sessions.

## Current State

- `style.css` defines all design tokens as CSS variables under `:root` (dark theme only).
- All views reference these variables (`--color-bg`, `--color-surface`, `--color-text`, etc.).
- Some scoped styles hardcode `rgba(255, 255, 255, ...)` — these must be replaced with CSS variables so the light theme works.

## Design

### 1. CSS Variables — Two Themes

In `style.css`, keep `:root` as the **dark** theme (default). Add a `:root.light` selector with light-mode overrides.

**Dark (default — current values):**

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
```

**Light:**

```css
:root.light {
  --color-bg: #f5f5f7;
  --color-surface: rgba(0, 0, 0, 0.04);
  --color-border: rgba(0, 0, 0, 0.1);
  --color-text: #1a1a2e;
  --color-text-muted: rgba(0, 0, 0, 0.5);
  --color-accent: #5b5cee;
  --color-accent-end: #7c5cbf;
  --color-success: #16a34a;
  --color-danger: #dc2626;
}
```

### 2. New CSS Variables for Hardcoded Values

Add to both themes:

| Variable                  | Dark value                   | Light value                  | Replaces                           |
|---------------------------|------------------------------|------------------------------|------------------------------------|
| `--color-placeholder`     | `rgba(255, 255, 255, 0.2)`  | `rgba(0, 0, 0, 0.25)`       | textarea placeholder, instance label |
| `--color-text-subtle`     | `rgba(255, 255, 255, 0.15)` | `rgba(0, 0, 0, 0.15)`       | bottom-bar labels, settings btn    |
| `--color-border-hover`    | `rgba(255, 255, 255, 0.3)`  | `rgba(0, 0, 0, 0.25)`       | button hover borders               |
| `--color-select-bg`       | `rgba(255, 255, 255, 0.06)` | `rgba(0, 0, 0, 0.05)`       | `<select>` background              |

### 3. Theme Persistence — `browser.storage.local`

Store `{ theme: 'dark' | 'light' }`.

- On app mount (`main.ts`), read stored theme and apply class to `<html>`.
- Default to `'dark'` if nothing stored.

### 4. Settings View — Toggle UI

Add an "Appearance" section in `SettingsView.vue` between the account card and the "Start Posting" button:

```
┌───────────────────────────┐
│ ☀ Light       ◉ ● ○  Dark│  ← segmented toggle
└───────────────────────────┘
```

Simple two-segment button. On click, toggle `<html>` class and write to storage.

### 5. Theme Service — `services/themeService.ts`

```ts
const THEME_KEY = 'theme'
type Theme = 'dark' | 'light'

async function getTheme(): Promise<Theme>
async function setTheme(theme: Theme): Promise<void>
function applyTheme(theme: Theme): void   // toggles class on <html>
```

## Files Changed

| File | Change |
|------|--------|
| `entrypoints/sidepanel/style.css` | Add `:root.light` block + new variables |
| `services/themeService.ts` | **New** — get/set/apply helpers |
| `entrypoints/sidepanel/main.ts` | Apply stored theme on startup |
| `entrypoints/sidepanel/views/SettingsView.vue` | Add Appearance section with toggle |
| `entrypoints/sidepanel/views/PostView.vue` | Replace hardcoded rgba with new vars |
| `entrypoints/sidepanel/views/WelcomeView.vue` | Replace hardcoded rgba with new vars |
| `entrypoints/sidepanel/views/ConnectView.vue` | Replace hardcoded rgba with new vars |
| `entrypoints/sidepanel/views/AuthorizingView.vue` | Replace hardcoded rgba with new vars |
