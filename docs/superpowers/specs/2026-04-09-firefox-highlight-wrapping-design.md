# Design: Preserve Native Editing While Reducing Firefox Highlight Reflow

## Overview

Keep the current `contenteditable="plaintext-only"` editor and avoid any return to HTML-based newline handling, overlay mirrors, or custom caret management. The goal is narrower: reduce the visible layout instability that appears in Firefox when URLs and hashtags are highlighted, while preserving native editing behavior.

This design explicitly does **not** try to force Chrome and Firefox to produce identical line breaks for all text. That is not realistic with native browser layout engines, system fonts, and a fixed-width side panel. Instead, it removes or weakens the styling most likely to amplify Firefox-specific inline reflow.

## Problem Statement

Current symptoms observed in Firefox:

1. URLs wrap at different positions than Chrome, even with the same underlying text.
2. Adding a hashtag can cause surrounding text to reflow earlier than expected.
3. The effect appears stronger after a range becomes highlighted.

The text model itself is correct. The issue is visual layout divergence during editing.

## Constraints

1. Preserve native `plaintext-only` editing.
2. Do not insert hidden characters, soft breaks, or HTML wrappers into the editor content.
3. Do not introduce an overlay editor or mirrored rendering layer.
4. Keep the change localized to highlight presentation.
5. Accept minor cross-browser wrap differences if the text content and editing behavior remain correct.

## Recommended Approach

Use a two-state highlight presentation model:

1. **While focused / actively editing**
   - URL highlight uses color only.
   - Hashtag highlight uses color only.
   - Avoid `text-decoration` and other effects that may alter inline metrics or line box behavior in Firefox.

2. **While blurred / not actively editing**
   - URL highlight may restore underline styling for readability.
   - Hashtag highlight remains color-only unless a stronger style is proven harmless.

If Firefox still shows obvious reflow after this reduction, add a browser-specific fallback that keeps Firefox in the conservative presentation even when blurred.

## Why This Approach

This keeps the editor architecture stable:

- No DOM shape changes
- No selection synchronization work
- No scroll synchronization layer
- No regression risk around IME, paste, or newline handling

It also targets the part most likely to be responsible for the visible jump: the styling applied through `::highlight(...)`, especially URL underline decoration.

## Alternatives Considered

### 1. Accept all native differences and change nothing

Pros:
- Zero code change
- Maximum simplicity

Cons:
- Does not address the user-visible jump when highlighted text appears
- Leaves Firefox editing experience feeling less stable

### 2. Overlay or mirrored display layer

Pros:
- Greater visual control over wrapping and highlighting

Cons:
- High complexity
- Requires caret, selection, and scroll synchronization
- Reintroduces exactly the kind of custom editor behavior the recent refactor removed

### 3. Inject explicit visual break hints into URLs or hashtags

Pros:
- More control over wrapping points

Cons:
- Risks changing copied text or selection behavior
- Conflicts with the goal of preserving native plain-text editing

## Component Changes

Changes stay in `components/HighlightedTextarea.vue`.

### State

Track whether the editor is focused so highlight presentation can switch between editing and display modes.

### Highlight Application

`applyHighlights()` continues to build URL and hashtag ranges exactly as it does now. No changes are required in `highlightService.ts` or in the text node mapping logic.

### Styling

Replace the current always-on underline for URL highlights with mode-dependent styling.

Desired style policy:

- Focused editor:
  - `::highlight(highlight-url)` => accent color only
  - `::highlight(highlight-hashtag)` => accent color only
- Blurred editor:
  - `::highlight(highlight-url)` => accent color plus underline if visually safe
  - `::highlight(highlight-hashtag)` => accent color only

If CSS highlight pseudo-elements cannot be scoped directly enough by focus state, the component should expose a small attribute or class on the root element and switch the registered highlight names or stylesheet strategy accordingly.

## Browser-Specific Fallback

If testing shows Firefox still reflows aggressively even after underline removal during editing, apply a Firefox-only fallback:

- Firefox always uses the conservative style for URL highlights
- Chrome and other browsers may keep the stronger blurred-state underline

This fallback is acceptable because the requirement is stable native editing, not identical decoration across browsers.

## Data Flow

No data-flow changes:

1. User types
2. `onInput()` reads `textContent`
3. Component emits `update:modelValue`
4. Parent updates `text`
5. Highlight ranges are recalculated from the same plain text

Only the visual treatment of those ranges changes.

## Verification Plan

Manual verification:

1. Insert `title + url` into an empty editor in Chrome and Firefox.
2. Add a hashtag inside the title.
3. Confirm that Firefox no longer shows an obvious extra reflow caused by highlight styling.
4. Confirm that text content remains unchanged when copied or posted.
5. Confirm that caret movement, IME, paste, and multi-line text still behave natively.

Automated verification:

1. Existing unit tests remain green.
2. Type-check remains green.
3. Lint remains green.

## Non-Goals

This design does not attempt to:

1. Make Chrome and Firefox produce pixel-identical wraps.
2. Replace the native editor with a custom rendering system.
3. Reintroduce HTML newline conversion or `<br>` normalization.
4. Modify URL or hashtag text content for visual control.

## Success Criteria

The change is successful if:

1. The editor remains native and plain-text based.
2. Firefox no longer shows a strong layout jump when URL or hashtag highlighting appears.
3. Underlying text content remains identical before and after highlighting.
4. Existing editor behavior does not regress.
