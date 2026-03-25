# Accessibility Improvement Plan

## Audit Summary

Reviewed all 6 views (PostView, DraftView, SettingsView, WelcomeView, ConnectView, AuthorizingView) and global styles.

---

## P0 — High Severity

### 1. Global: missing focus-visible styles

All interactive elements (buttons, selects, inputs, textarea) lack `:focus-visible` outline. Keyboard users cannot see which element is currently focused.

**Fix:** Add `:focus-visible` outline style in `style.css` for all interactive elements.

### 2. PostView: textarea missing `aria-label`

The compose textarea only has a `placeholder` attribute. Screen readers may not announce its purpose clearly since there is no visible `<label>` element associated with it.

**Fix:** Add `aria-label="Compose status"` to the textarea.

### 3. SettingsView: segmented toggles missing `aria-pressed`

The Light/Dark and On/Off button groups have no ARIA semantics. Screen readers cannot determine which option is currently selected.

**Fix:** Add `role="group"` with `aria-label` on the wrapper, and `:aria-pressed` on each button.

---

## P1 — Medium Severity

### 4. PostView: charCount not accessible

`<span>496</span>` is meaningless to screen readers. Needs an `aria-label` like "496 characters remaining".

### 5. PostView: options-toggle missing `aria-expanded`

The button that expands/collapses the options grid should have `:aria-expanded="showOptions"` so screen readers announce the toggle state.

### 6. PostView: success toasts not announced

"Posted ✓" and "Draft saved ✓" appear dynamically but are not announced. Add `aria-live="polite"` to the container or use `role="status"`.

### 7. PostView: postError not announced

Error messages appear dynamically. Add `role="alert"` so screen readers announce them immediately.

### 8. ConnectView: error not announced

Same as above — validation error should have `role="alert"`.

### 9. ConnectView: input label not properly associated

The input is wrapped in a `<label>` but uses a `<span>` for the label text. Should use a proper `<label for="...">` + `id` pairing, or ensure the wrapping `<label>` directly contains the input (which it does, but the `<span class="label">` breaks the implicit association in some screen readers).

### 10. DraftView: two-click confirm state change not announced

When button text changes from "Delete" to "Sure?", screen readers don't know. Add `aria-live="polite"` on the button text region.

### 11. AuthorizingView: spinner not accessible

The loading spinner `<div>` is purely visual. Add `role="status"` and `aria-label="Loading"`.

---

## P2 — Low Severity

### 12. DraftView: back button `aria-label`

`← Back` uses a text arrow that may be read oddly. Add `aria-label="Back to compose"`.

### 13. DraftView: semantic list structure

Wrap draft list in `role="list"` and each draft in `role="listitem"` for better structure.

### 14. SettingsView: avatar alt text

`alt="avatar"` is generic. Use dynamic alt like `alt="${displayName}'s avatar"`.

### 15. `html lang` attribute

Currently hardcoded `lang="en"`. Low priority since UI is primarily English.

---

## Implementation Order

1. P0 items (3 changes) — critical for keyboard and screen reader users
2. P1 items (8 changes) — improves screen reader experience significantly
3. P2 items (4 changes) — polish
