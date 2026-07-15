# Design System Token Migration

**Date:** 2026-03-31
**Scope:** Add spacing and typography token scales to `style.css`; migrate all values in all 7 Vue components.

---

## Goals

- Eliminate magic numbers for font-size and spacing across the entire codebase
- Establish a base-4 spacing rhythm and a 6-step typography scale
- All values expressed via CSS custom properties; zero literal px exceptions

---

## Typography Scale

Defined on `:root` in `style.css`. 6 tokens, no overrides needed for light mode (sizes are theme-agnostic).

| Token | Value | Usage |
|---|---|---|
| `--text-sm` | 14px | body default (inherited) |
| `--text-base` | 15px | most UI text: labels, muted text, nav buttons |
| `--text-md` | 17px | buttons, form controls, content previews |
| `--text-lg` | 19px | primary textarea |
| `--text-xl` | 20px | section headings |
| `--text-2xl` | 24px | hero heading |

### Convergence (visual changes)

| Original | Element(s) | Token | Δ |
|---|---|---|---|
| 16px | error messages, empty-state text | `--text-base` (15px) | −1px |
| 16px | `.select` dropdown | `--text-md` (17px) | +1px |
| 18px | `.btn-primary` | `--text-md` (17px) | −1px |
| 22px | AuthorizingView `.section-heading` | `--text-xl` (20px) | −2px |

---

## Spacing Scale

Base-4 rhythm. Defined on `:root` in `style.css`.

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

### Convergence (visual changes)

| Original | Element(s) | Token | Δ |
|---|---|---|---|
| 6px | small gaps (info-row, field, options-grid), select padding | `--space-2` (8px) | +2px |
| 10px | compose gap, input padding, bottom-bar vertical padding, account-actions padding | `--space-3` (12px) | +2px |
| 14px | card-main padding, account-actions horizontal padding | `--space-4` (16px) | +2px |

---

## Files Modified

| File | Changes |
|---|---|
| `entrypoints/sidepanel/style.css` | Add 6 typography tokens + 8 spacing tokens |
| `components/HighlightedTextarea.vue` | `font-size` → `--text-lg` |
| `entrypoints/sidepanel/views/PostView.vue` | All font-size + spacing → tokens |
| `entrypoints/sidepanel/views/WelcomeView.vue` | All font-size + spacing → tokens |
| `entrypoints/sidepanel/views/SettingsView.vue` | All font-size + spacing → tokens |
| `entrypoints/sidepanel/views/AuthorizingView.vue` | All font-size + spacing → tokens |
| `entrypoints/sidepanel/views/DraftView.vue` | All font-size + spacing → tokens |

---

## Out of Scope

- Semantic token second layer (e.g. `--color-cta-text`) — not needed at this scale
- `.btn-bare` global base class — deferred; buttons already use tokens after this change
- `line-height`, `border-radius`, `border-width` — only `--radius` exists and is sufficient
