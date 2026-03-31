# Tasks: Rich Text Highlighting

## Phase 1: Core Component Structure

### 1.1 Create HighlightedTextarea Component
- [x] Create `components/HighlightedTextarea.vue`
- [x] Set up basic template with wrapper div
- [x] Add highlight layer div
- [x] Add textarea element
- [x] Define props interface (modelValue)
- [x] Define emits interface (update:modelValue)
- [x] Set up refs (highlightRef, textareaRef)

### 1.2 Basic Styling
- [x] Add `.highlighted-textarea` wrapper styles
- [x] Add `.highlight-layer` positioning (absolute, z-index 1)
- [x] Add `.textarea-layer` positioning (relative, z-index 2)
- [x] Make textarea transparent (`color: transparent`)
- [x] Keep caret visible (`caret-color: var(--color-text)`)
- [x] Set `pointer-events: none` on highlight layer
- [x] Match font properties between layers (font-size, line-height, padding)

### 1.3 Test Basic Structure
- [x] Mount component with simple text
- [x] Verify textarea is interactive
- [x] Verify cursor is visible
- [x] Verify text can be typed

## Phase 2: Highlighting Logic

### 2.1 Define Regular Expressions
- [x] Add `URL_REGEX` at module scope
- [x] Pattern: `/https?:\/\/[^\s<]+(?<![.,;:!?)])/g`
- [x] Add `HASHTAG_REGEX` at module scope
- [x] Pattern: `/#[\w\u4e00-\u9fa5]+/g`
- [x] Add unit tests for regex patterns

### 2.2 Implement highlightedHtml Computed
- [x] Create computed property `highlightedHtml`
- [x] Escape HTML entities (`&`, `<`, `>`)
- [x] Apply URL_REGEX with `<span class="highlight-url">`
- [x] Apply HASHTAG_REGEX with `<span class="highlight-hashtag">`
- [x] Convert `\n` to `<br>` for line breaks
- [x] Handle empty string case

### 2.3 Unit Test Highlighting
- [x] Test HTML escaping (prevent injection)
- [x] Test URL highlighting with basic URLs
- [x] Test URL highlighting with query params
- [x] Test URL highlighting with trailing punctuation
- [x] Test hashtag highlighting (ASCII)
- [x] Test hashtag highlighting (CJK characters)
- [x] Test combined URLs and hashtags

## Phase 3: Interaction & Synchronization

### 3.1 Input Handling
- [x] Implement `handleInput` function
- [x] Emit `update:modelValue` with textarea value
- [x] Test two-way binding works

### 3.2 Scroll Synchronization
- [x] ~~Implement `syncScroll` function~~ — N/A: CSS Grid wrapper approach eliminated need for manual sync; both layers share the same scrollable wrapper, so scroll position stays in sync automatically
- [x] ~~Sync `scrollTop` from textarea to highlight layer~~ — handled by shared wrapper
- [x] ~~Sync `scrollLeft` from textarea to highlight layer~~ — handled by shared wrapper
- [x] ~~Add `@scroll` listener on textarea~~ — not needed with CSS Grid approach
- [x] Test scroll sync with long text (MANUAL)

### 3.3 Event Forwarding
- [x] Forward all textarea events using `v-on="$attrs"`
- [x] Test `@focus` event works
- [x] Test `@blur` event works
- [x] Test `@input` event works (in addition to v-model)

### 3.4 Expose Textarea Ref
- [x] Use `defineExpose` to expose `textareaRef`
- [x] Test parent component can access inner textarea
- [x] Test parent can call `.focus()` on ref

## Phase 4: Styling & Polish

### 4.1 Highlight Colors
- [x] Add `.highlight-url` styles (color, underline)
- [x] Add `.highlight-hashtag` styles (color, no underline)
- [x] Use `var(--color-accent)` (project's gold theme)
- [x] Test in light mode

### 4.2 Dark Mode Support
- [x] Use `var(--color-accent)` (automatically adapts to dark/light)
- [x] Test in dark mode
- [x] Verify contrast is sufficient

### 4.3 Text Selection Styling
- [x] Style `::selection` pseudo-element on textarea
- [x] Keep text transparent during selection
- [x] Add subtle background color
- [x] Test selection looks natural

### 4.4 Font Rendering
- [x] Add `-webkit-font-smoothing: antialiased`
- [x] Add `-moz-osx-font-smoothing: grayscale`
- [x] Verify no visual misalignment — Firefox overlay fix committed (e7d6b78)
- [ ] Test on Chrome (macOS, Windows, Linux if possible)
- [ ] Test on Firefox (macOS, Windows, Linux if possible)

## Phase 5: PostView Integration

### 5.1 Import Component
- [x] Import `HighlightedTextarea` in PostView
- [x] Replace `<textarea>` with `<HighlightedTextarea>`
- [x] Keep all existing props and events
- [ ] Verify component renders

### 5.2 Update autoResize Function
- [x] Handle component ref vs raw textarea ref
- [x] Access inner textarea via `textareaRef.value?.textareaRef`
- [ ] Test autoResize still works

### 5.3 Update focusTextarea Function
- [x] Handle component ref vs raw textarea ref
- [x] Access inner textarea for `.focus()` call
- [ ] Test focus management still works

### 5.4 Verify All Existing Features
- [ ] Test text input works normally
- [ ] Test v-model binding works
- [ ] Test char count updates correctly
- [ ] Test post submission works
- [ ] Test draft autosave works
- [ ] Test clear button works
- [ ] Test "insert page link" works

## Phase 6: Feature Interaction Testing

### 6.1 Focus Mode
- [ ] Enter focus mode
- [ ] Verify highlight layer visible during transitions
- [ ] Verify highlighting works while focused
- [ ] Exit focus mode
- [ ] Verify no visual glitches

### 6.2 Slash Commands
- [ ] Type `/vp` and verify command palette appears
- [ ] Execute command and verify text cleared
- [ ] Verify highlighting re-renders after clear
- [ ] Test multiple commands in sequence

### 6.3 Draft Management
- [ ] Save a draft with URLs and hashtags
- [ ] Reload page
- [ ] Load draft from DraftView
- [ ] Verify highlighting appears immediately
- [ ] Test with multiple drafts

### 6.4 Insert Page Link
- [ ] Use content script to insert page link
- [ ] Verify URL is highlighted immediately
- [ ] Verify scroll position correct if text is long
- [ ] Test with both title+URL and URL-only

### 6.5 Long Text & Scrolling
- [ ] Type or paste >1000 character text with multiple URLs
- [ ] Scroll up and down
- [ ] Verify highlight layer scrolls in sync
- [ ] Verify no performance issues
- [ ] Test autoResize with very long text

## Phase 7: Edge Cases

### 7.1 Special Characters
- [x] Test URLs with query parameters (`?`, `&`, `=`)
- [x] Test URLs with fragments (`#section`)
- [x] Test URLs with ports (`:8080`)
- [x] Test hashtags with underscores (`#tag_name`)
- [x] Test hashtags with numbers (`#vue3`)

### 7.2 Punctuation Handling
- [x] Test URL followed by period: `https://example.com.`
- [x] Test URL in parentheses: `(https://example.com)`
- [x] Test URL followed by comma: `https://example.com,`
- [x] Verify punctuation excluded from highlight

### 7.3 Edge Positions
- [x] Test URL at start of text
- [x] Test URL at end of text
- [x] Test hashtag at start of text
- [x] Test hashtag at end of text
- [x] Test multiple URLs in same line
- [x] Test multiple hashtags in same line

### 7.4 Mixed Content
- [x] Test URL immediately followed by hashtag: `https://example.com#tag`
- [x] Test hashtag with URL in it: `#https` (should match just `#https`)
- [x] Test emoji mixed with URLs/hashtags
- [x] Test CJK characters mixed with URLs/hashtags

### 7.5 HTML Injection Prevention
- [x] Test input: `<script>alert(1)</script>`
- [x] Verify it's escaped in highlight layer
- [x] Test input: `<img src=x onerror=alert(1)>`
- [x] Verify no script execution

## Phase 8: Testing & Validation

### 8.1 Unit Tests
- [x] Write regex test suite
- [x] Write highlighting logic test suite
- [x] Achieve >90% code coverage for component
- [x] Run tests: `pnpm test`

### 8.2 Component Tests
- [ ] Test component mounting with various props
- [ ] Test scroll sync behavior
- [ ] Test v-model updates
- [ ] Test event emissions
- [ ] Test exposed refs

### 8.3 Integration Tests
- [ ] Test full flow: type text → see highlighting
- [ ] Test with slash commands
- [ ] Test with draft load
- [ ] Test with focus mode
- [ ] Test with insert page link

### 8.4 Cross-Browser Testing
- [ ] Chrome: Basic functionality
- [ ] Chrome: Visual alignment
- [ ] Chrome: Dark mode
- [ ] Firefox: Basic functionality
- [ ] Firefox: Visual alignment
- [ ] Firefox: Dark mode

### 8.5 Linting & Type Checking
- [x] Run ESLint: `pnpm lint`
- [x] Fix any linting errors
- [x] Run TypeScript compiler: `pnpm run compile`
- [x] Fix any type errors

## Phase 9: Documentation & Cleanup

### 9.1 Code Comments
- [x] Document regex patterns with examples
- [x] Add JSDoc to exported functions
- [x] Comment tricky CSS (transparent textarea trick)
- [x] Explain scroll sync mechanism

### 9.2 Component Documentation
- [x] Add props documentation
- [x] Add emits documentation
- [x] Add usage example in component
- [x] Document exposed refs

### 9.3 Update README (Optional)
- [ ] Add "Syntax Highlighting" to features list
- [ ] Add screenshot or GIF showing highlighting
- [ ] Mention zero dependencies

### 9.4 Cleanup
- [x] Remove any console.log statements
- [x] Remove commented-out code
- [x] Verify no dead code
- [x] Check for unused imports

## Phase 10: Final Verification

### 10.1 Build & Deploy Test
- [x] Run dev server: `pnpm run dev`
- [ ] Test all features in dev mode (MANUAL)
- [x] Run production build: `pnpm run build`
- [ ] Load extension in Chrome from build (MANUAL)
- [ ] Test all features in production build
- [ ] Run Firefox build: `pnpm run build:firefox`
- [ ] Load extension in Firefox from build
- [ ] Test all features in Firefox build

### 10.2 Performance Check
- [ ] Profile highlighting performance in DevTools
- [ ] Verify no jank during typing
- [ ] Check memory usage (no leaks)
- [ ] Test with very long posts (>2000 chars)

### 10.3 Accessibility Check
- [ ] Verify textarea still keyboard-navigable
- [ ] Verify aria-hidden on highlight layer
- [ ] Test with screen reader (basic check)
- [ ] Verify focus indicators visible

### 10.4 Final Smoke Test
- [ ] Fresh install in Chrome
- [ ] Authorize with Mastodon instance
- [ ] Compose post with URLs and hashtags
- [ ] Verify highlighting works
- [ ] Post successfully
- [ ] Repeat in Firefox

## Phase 11: Deployment Readiness

### 11.1 Version Bump (if needed)
- [ ] Update version in `package.json`
- [ ] Update version in `wxt.config.ts` manifest

### 11.2 Git Commit
- [ ] Stage all changes
- [ ] Review diff for any unintended changes
- [ ] Create commit with descriptive message
- [ ] Include co-authorship if applicable

### 11.3 Testing Confirmation
- [ ] All unit tests pass
- [ ] All integration tests pass
- [ ] Manual testing checklist complete
- [ ] Cross-browser testing complete
- [ ] No ESLint errors
- [ ] No TypeScript errors
