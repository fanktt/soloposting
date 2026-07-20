# Accessibility Improvement Plan

> **Status (v1.3.0):** All items resolved except **#15** (html `lang` attribute, low priority, accepted).
> DraftView items (#10, #12, #13) are N/A — DraftView was removed in v1.1.2.
> ConnectView items (#8, #9) were addressed when ConnectView merged into WelcomeView.

## Audit Summary

Originally reviewed 6 views (PostView, DraftView, SettingsView, WelcomeView, ConnectView, AuthorizingView) and global styles.

---

## P0 — High Severity

### 1. Global: missing focus-visible styles

All interactive elements (buttons, selects, inputs, textarea) lack `:focus-visible` outline. Keyboard users cannot see which element is currently focused.

**Fix:** Add `:focus-visible` outline style in `style.css` for all interactive elements.

**Status:** ✅ Resolved in `entrypoints/sidepanel/style.css` — global `:focus-visible` outline (`outline: 2px solid var(--color-accent)`) applies to all interactive elements.

### 2. PostView: textarea missing `aria-label`

The compose textarea only has a `placeholder` attribute. Screen readers may not announce its purpose clearly since there is no visible `<label>` element associated with it.

**Fix:** Add `aria-label="Compose status"` to the textarea.

**Status:** ✅ Resolved in `components/HighlightedTextarea.vue` — root element carries `role="textbox"`, `aria-multiline="true"`, and a configurable `:aria-label` (defaulted to "Compose status" by PostView).

### 3. SettingsView: segmented toggles missing `aria-pressed`

The Light/Dark and On/Off button groups have no ARIA semantics. Screen readers cannot determine which option is currently selected.

**Fix:** Add `role="group"` with `aria-label` on the wrapper, and `:aria-pressed` on each button.

**Status:** ✅ Resolved in `SettingsView.vue` — Appearance toggle uses `role="group"`, `aria-label="Appearance"`, with `:aria-pressed` on each button.

---

## P1 — Medium Severity

### 4. PostView: charCount not accessible

`<span>496</span>` is meaningless to screen readers. Needs an `aria-label` like "496 characters remaining".

**Status:** ✅ Resolved in `PostView.vue` — char count has `:aria-label="`${charsLeft} characters remaining`"`.

### 5. PostView: options-toggle missing `aria-expanded`

The button that expands/collapses the options grid should have `:aria-expanded="showOptions"` so screen readers announce the toggle state.

**Status:** ✅ Resolved in `PostView.vue` — toggle has `:aria-expanded`, `aria-controls="options-grid"`, and `aria-label`/`title`.

### 6. PostView: success toasts not announced

"Posted ✓" and "Draft saved ✓" appear dynamically but are not announced. Add `aria-live="polite"` to the container or use `role="status"`.

**Status:** ✅ Resolved in `PostView.vue` — both the `attachNotice` and `postSuccess` elements use `role="status"`. (Draft-saved toast no longer exists — drafts were removed in v1.1.2.)

### 7. PostView: postError not announced

Error messages appear dynamically. Add `role="alert"` so screen readers announce them immediately.

**Status:** ✅ Resolved in `PostView.vue` — `postError` uses `role="alert"`.

### 8. ConnectView: error not announced

Same as above — validation error should have `role="alert"`.

**Status:** ✅ Resolved — ConnectView merged into `WelcomeView.vue`; the instance-URL error now uses `role="alert"` and `aria-describedby` on the input.

### 9. ConnectView: input label not properly associated

The input is wrapped in a `<label>` but uses a `<span>` for the label text. Should use a proper `<label for="...">` + `id` pairing, or ensure the wrapping `<label>` directly contains the input (which it does, but the `<span class="label">` breaks the implicit association in some screen readers).

**Status:** ✅ Resolved — `WelcomeView.vue` uses `<label for="instance-url">` paired with `<input id="instance-url">`.

### 10. DraftView: two-click confirm state change not announced

When button text changes from "Delete" to "Sure?", screen readers don't know. Add `aria-live="polite"` on the button text region.

**Status:** ➖ N/A — DraftView was removed in v1.1.2 along with the drafts feature.

### 11. AuthorizingView: spinner not accessible

The loading spinner `<div>` is purely visual. Add `role="status"` and `aria-label="Loading"`.

**Status:** ✅ Resolved in `AuthorizingView.vue` — spinner has `role="status"` and `aria-label="Loading"`; the container uses `aria-live="polite"`.

---

## P2 — Low Severity

### 12. DraftView: back button `aria-label`

`← Back` uses a text arrow that may be read oddly. Add `aria-label="Back to compose"`.

**Status:** ➖ N/A — DraftView removed in v1.1.2.

### 13. DraftView: semantic list structure

Wrap draft list in `role="list"` and each draft in `role="listitem"` for better structure.

**Status:** ➖ N/A — DraftView removed in v1.1.2.

### 14. SettingsView: avatar alt text

`alt="avatar"` is generic. Use dynamic alt like `alt="${displayName}'s avatar"`.

**Status:** ✅ Resolved in `SettingsView.vue` — `:alt="${account.displayName}'s avatar"`.

### 15. `html lang` attribute

Currently hardcoded `lang="en"`. Low priority since UI is primarily English.

**Status:** ⏳ Open — `index.html` still has `<html lang="en">`. Accepted for v1.3.0 since the UI is English-only; revisit if localisation is added.

---

## Implementation Order

1. P0 items (3 changes) — critical for keyboard and screen reader users
2. P1 items (8 changes) — improves screen reader experience significantly
3. P2 items (4 changes) — polish
