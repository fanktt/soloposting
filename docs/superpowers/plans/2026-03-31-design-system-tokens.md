# Design System Token Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add spacing (`--space-*`) and typography (`--text-*`) token scales to `style.css` and replace every magic-number `font-size` and spacing value across all 7 source files.

**Architecture:** Pure CSS custom property migration. No logic changes, no new components. All tokens defined once in `style.css :root`; components reference via `var()`. Values that don't fit the scale are converged to the nearest token (see spec for Δ table).

**Tech Stack:** CSS custom properties, Vue 3 scoped CSS, WXT

---

## Token Reference

Use this table throughout all tasks.

### Typography
| Token | Value |
|---|---|
| `--text-sm` | 14px |
| `--text-base` | 15px |
| `--text-md` | 17px |
| `--text-lg` | 19px |
| `--text-xl` | 20px |
| `--text-2xl` | 24px |

Convergence: 16px (error/label) → `--text-base` · 16px (form control) → `--text-md` · 18px → `--text-md` · 22px → `--text-xl`

### Spacing
| Token | Value |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-12` | 48px |

Convergence: 6px → `--space-2` · 10px → `--space-3` · 14px → `--space-4`

### NOT tokenized (leave as literals)
- Dimension sizes: `width`, `height`, `max-width`, `min-height`, `border-width`
- Icon/emoji font-size (e.g. `.error-icon { font-size: 36px }`)
- `line-height` values
- `opacity` values
- `--radius` (already a token, unchanged)

---

## Task 1: Add tokens to `style.css`

**Files:** Modify `entrypoints/sidepanel/style.css`

- [ ] **Step 1: Add typography and spacing tokens to `:root`**

Replace the current `:root` block with:

```css
:root {
  --color-bg: #1c1c1e;
  --color-surface: rgba(255, 255, 255, 0.05);
  --color-border: rgba(255, 255, 255, 0.1);
  --color-text: #ffffff;
  --color-text-muted: rgba(255, 255, 255, 0.45);
  --color-accent: #e8a317;
  --color-accent-end: #f0c050;
  --color-accent-glow: rgba(232, 163, 23, 0.4);
  --color-success: #4ade80;
  --color-warning: #f59e0b;
  --color-danger: #f87171;
  --color-text-subtle: rgba(255, 255, 255, 0.15);
  --color-select-bg: rgba(255, 255, 255, 0.06);
  --color-scrollbar-thumb: rgba(255, 255, 255, 0.3);
  --radius: 6px;

  /* Typography scale */
  --text-sm:   14px;
  --text-base: 15px;
  --text-md:   17px;
  --text-lg:   19px;
  --text-xl:   20px;
  --text-2xl:  24px;

  /* Spacing scale (base-4) */
  --space-1:  4px;
  --space-2:  8px;
  --space-3:  12px;
  --space-4:  16px;
  --space-5:  20px;
  --space-6:  24px;
  --space-8:  32px;
  --space-12: 48px;
}
```

- [ ] **Step 2: Migrate global utility classes in `style.css`**

Replace `.btn-primary` and `.back`:

```css
.btn-primary {
  width: 100%;
  padding: var(--space-3);
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: var(--text-md);
  font-weight: 400;
  cursor: pointer;
  text-align: center;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.btn-primary:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.back {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-base);
  cursor: pointer;
  text-align: left;
  padding: 0;
}
```

Replace `.settings-btn`:

```css
.settings-btn {
  background: none;
  border: none;
  color: var(--color-text-subtle);
  font-size: var(--text-base);
  cursor: pointer;
  padding: var(--space-1);
  transition: color 0.15s;
}

.settings-btn:hover {
  color: var(--color-text-muted);
}
```

- [ ] **Step 3: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 4: Commit**

```bash
git add entrypoints/sidepanel/style.css
git commit -m "feat(tokens): add typography and spacing scale to style.css"
```

---

## Task 2: Migrate `HighlightedTextarea.vue`

**Files:** Modify `components/HighlightedTextarea.vue`

- [ ] **Step 1: Replace font-size in shared layer rule**

Find `.ht-textarea, .ht-highlight { ... font-size: 19px ... }` and replace `font-size: 19px` with `font-size: var(--text-lg)`.

Full updated rule:

```css
.ht-textarea,
.ht-highlight {
  grid-area: 1 / 1 / 2 / 2;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-size: var(--text-lg);
  font-family: inherit;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add components/HighlightedTextarea.vue
git commit -m "feat(tokens): migrate HighlightedTextarea to design tokens"
```

---

## Task 3: Migrate `PostView.vue`

**Files:** Modify `entrypoints/sidepanel/views/PostView.vue`

- [ ] **Step 1: Replace all font-size and spacing values**

Replace the entire `<style scoped>` block with:

```css
<style scoped>
.post-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: var(--space-12);
}
.compose {
  flex: 1;
  padding: var(--space-5) var(--space-3) var(--space-3) var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.instance-label {
  font-size: var(--text-base);
  color: var(--color-text-subtle);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.6s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.controls-zone {
  min-height: 56px;
  margin-right: var(--space-3);
}
.ui-reveal {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-3);
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.options-toggle {
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-base);
  cursor: pointer;
  padding: 0;
  text-align: left;
  opacity: 0.6;
}
.options-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--space-2) var(--space-3);
  align-items: center;
}
.option-label {
  font-size: var(--text-base);
  color: var(--color-text-muted);
  white-space: nowrap;
}
.select {
  background: var(--color-select-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  padding: var(--space-1) var(--space-2);
  cursor: pointer;
  width: 100%;
}
.select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.post-error {
  font-size: var(--text-base);
  color: var(--color-danger);
  margin: 0;
}
.post-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.post-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-left: auto;
  margin-right: 0;
}
.char-count {
  font-size: var(--text-base);
  color: var(--color-text-muted);
}
.char-count.warn {
  color: var(--color-warning);
}
.char-count.over {
  color: var(--color-danger);
}
.post-success {
  font-size: var(--text-base);
  color: var(--color-success);
  white-space: nowrap;
}
.btn-clear {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}
.btn-clear:not(:disabled):hover {
  color: var(--color-danger);
}
.btn-clear:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.btn-post,
.btn-save {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  font-weight: 400;
  cursor: pointer;
  transition: color 0.15s;
}
.btn-post:not(:disabled):hover,
.btn-save:not(:disabled):hover {
  color: var(--color-accent);
}
.btn-post:disabled,
.btn-save:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
.bottom-actions {
  display: flex;
  gap: var(--space-1);
}
</style>
```

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/sidepanel/views/PostView.vue
git commit -m "feat(tokens): migrate PostView to design tokens"
```

---

## Task 4: Migrate `WelcomeView.vue`

**Files:** Modify `entrypoints/sidepanel/views/WelcomeView.vue`

- [ ] **Step 1: Replace all font-size and spacing values**

Replace the entire `<style scoped>` block with:

```css
<style scoped>
.welcome {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: var(--space-8) var(--space-6);
  gap: var(--space-3);
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-3);
}
.icon {
  width: 64px;
  height: 64px;
  filter: drop-shadow(0 0 12px var(--color-accent-glow));
}
.page-heading {
  font-size: var(--text-2xl);
  font-weight: 700;
}
.desc {
  color: var(--color-text-muted);
  line-height: 1.5;
}
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}
.spacer {
  flex: 1;
}
.label {
  font-size: var(--text-base);
  color: var(--color-text-muted);
}
.input-url {
  padding: var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  font-family: monospace;
}
.input-url:focus-visible {
  border-color: var(--color-accent);
}
.error {
  color: var(--color-danger);
  font-size: var(--text-base);
}
.btn-primary {
  margin-top: auto;
}
</style>
```

Note: `.input-url { padding: var(--space-3) }` — both 10px and 12px in the original map to `--space-3` (12px), so the shorthand works cleanly.

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/sidepanel/views/WelcomeView.vue
git commit -m "feat(tokens): migrate WelcomeView to design tokens"
```

---

## Task 5: Migrate `SettingsView.vue`

**Files:** Modify `entrypoints/sidepanel/views/SettingsView.vue`

- [ ] **Step 1: Replace all font-size and spacing values**

Replace the entire `<style scoped>` block with:

```css
<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: var(--space-6);
  gap: var(--space-4);
}
.section-heading {
  font-size: var(--text-xl);
  font-weight: 700;
}
.account-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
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
  gap: var(--space-3);
  padding: var(--space-4);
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
  font-size: var(--text-xl);
  flex-shrink: 0;
}
.info {
  min-width: 0;
}
.name {
  font-size: var(--text-base);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.handle {
  font-size: var(--text-base);
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.profile-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-base);
  color: var(--color-accent);
  text-decoration: none;
}
.account-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--color-border);
}
.logout-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0;
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: var(--text-base);
  cursor: pointer;
  text-align: right;
}
.loading {
  color: var(--color-text-muted);
  font-size: var(--text-base);
}
.settings-bottom {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.btn-primary {
  margin-top: var(--space-6);
}
.feature-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.feature-label {
  font-size: var(--text-base);
  color: var(--color-text);
}
.feature-row .theme-toggle {
  flex: 0 0 auto;
  width: 120px;
}
.theme-toggle {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
}
.theme-btn {
  flex: 1;
  padding: var(--space-2) 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-base);
  cursor: pointer;
  text-align: center;
  transition:
    background 0.2s,
    color 0.2s;
}
.theme-btn.active {
  background: var(--color-border);
  color: var(--color-text);
  font-weight: 600;
}
</style>
```

Note: `.avatar-placeholder { font-size: var(--text-xl) }` — the original 22px converges to `--text-xl` (20px) per the spec.

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/sidepanel/views/SettingsView.vue
git commit -m "feat(tokens): migrate SettingsView to design tokens"
```

---

## Task 6: Migrate `AuthorizingView.vue`

**Files:** Modify `entrypoints/sidepanel/views/AuthorizingView.vue`

- [ ] **Step 1: Replace all font-size and spacing values**

Replace the entire `<style scoped>` block with:

```css
<style scoped>
.authorizing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: var(--space-8) var(--space-6);
  gap: var(--space-3);
  text-align: center;
}
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: var(--space-2);
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.error-icon {
  font-size: 36px;
  color: var(--color-danger);
  margin-bottom: var(--space-2);
}
.section-heading {
  font-size: var(--text-xl);
  font-weight: 700;
}
.sub {
  color: var(--color-text-muted);
  line-height: 1.5;
  margin-bottom: var(--space-4);
}
.btn-primary {
  max-width: 240px;
}
.btn-ghost {
  width: 100%;
  max-width: 240px;
  padding: var(--space-3);
  background: transparent;
  border: none;
  color: var(--color-text-subtle);
  font-size: var(--text-base);
  cursor: pointer;
  transition: color 0.2s;
}
.btn-ghost:hover {
  color: var(--color-text-muted);
}
</style>
```

Note: `.error-icon { font-size: 36px }` stays as a literal — it's a decorative emoji/icon size, not body text, so outside the typography scale.

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/sidepanel/views/AuthorizingView.vue
git commit -m "feat(tokens): migrate AuthorizingView to design tokens"
```

---

## Task 7: Migrate `DraftView.vue`

**Files:** Modify `entrypoints/sidepanel/views/DraftView.vue`

- [ ] **Step 1: Replace all font-size and spacing values**

Replace the entire `<style scoped>` block with:

```css
<style scoped>
.draft-view {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: var(--space-6);
  padding-bottom: var(--space-12);
  gap: var(--space-4);
}

.draft-title {
  font-size: var(--text-xl);
  font-weight: 700;
}

.empty-state {
  color: var(--color-text-muted);
  font-size: var(--text-base);
  text-align: center;
  margin-top: var(--space-6);
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.bottom-actions {
  display: flex;
  gap: var(--space-1);
}

.draft-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: var(--space-3);
}

.draft-preview {
  font-size: var(--text-md);
  color: var(--color-text);
  margin-bottom: var(--space-2);
  line-height: 1.4;
}

.draft-meta {
  font-size: var(--text-base);
  color: var(--color-text-muted);
  margin-bottom: var(--space-3);
}

.draft-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.btn-load {
  padding: var(--space-1);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}

.btn-load:hover {
  color: var(--color-accent);
}

.btn-delete {
  padding: var(--space-1);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}

.btn-delete:hover {
  color: var(--color-danger);
}

.btn-delete.confirming {
  color: var(--color-danger);
}

.btn-load.confirming {
  color: var(--color-text);
}
</style>
```

Note: `.btn-load` / `.btn-delete` original `padding: 3px 5px` → `var(--space-1)` (4px). Minor visual change, consistent with method C full convergence.

- [ ] **Step 2: Run lint**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/sidepanel/views/DraftView.vue
git commit -m "feat(tokens): migrate DraftView to design tokens"
```

---

## Task 8: Final verification

- [ ] **Step 1: Run lint one final time across everything**

```bash
pnpm lint
```

Expected: no errors or warnings.

- [ ] **Step 2: Run tests**

```bash
pnpm test
```

Expected: all tests pass (token migration touches no logic).

- [ ] **Step 3: Verify no magic font-size or spacing px remain**

```bash
grep -rn "font-size: [0-9]" entrypoints/ components/ --include="*.vue" --include="*.css"
```

The only expected match is `.error-icon { font-size: 36px }` in `AuthorizingView.vue`. Any other match is a missed migration.

```bash
grep -rn "padding: [0-9]\|gap: [0-9]\|margin: [0-9]\|margin-top: [0-9]\|margin-bottom: [0-9]\|margin-right: [0-9]" entrypoints/ components/ --include="*.vue" --include="*.css"
```

Expected matches that are intentional literals (dimensions, not spacing rhythm):
- `min-height: 56px` in PostView (controls-zone height constraint)
- `width: 40px`, `height: 40px` in SettingsView (avatar dimensions)
- `width: 32px`, `height: 32px` in App.vue (spinner dimensions)
- `width: 40px`, `height: 40px` in AuthorizingView (spinner dimensions)
- `width: 64px`, `height: 64px` in WelcomeView (icon dimensions)
- `max-width: 240px` in AuthorizingView (button constraint)
- `width: 120px` in SettingsView (toggle group width)

Any other match is a missed migration.
