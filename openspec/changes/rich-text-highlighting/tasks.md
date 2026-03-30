# Tasks: Rich Text Highlighting

## Phase 1: Core Component Structure

### 1.1 Create HighlightedTextarea Component
- [ ] Create `components/HighlightedTextarea.vue`
- [ ] Set up basic template with wrapper div
- [ ] Add highlight layer div
- [ ] Add textarea element
- [ ] Define props interface (modelValue)
- [ ] Define emits interface (update:modelValue)
- [ ] Set up refs (highlightRef, textareaRef)

### 1.2 Basic Styling
- [ ] Add `.highlighted-textarea` wrapper styles
- [ ] Add `.highlight-layer` positioning (absolute, z-index 1)
- [ ] Add `.textarea-layer` positioning (relative, z-index 2)
- [ ] Make textarea transparent (`color: transparent`)
- [ ] Keep caret visible (`caret-color: var(--color-text)`)
- [ ] Set `pointer-events: none` on highlight layer
- [ ] Match font properties between layers (font-size, line-height, padding)

### 1.3 Test Basic Structure
- [ ] Mount component with simple text
- [ ] Verify textarea is interactive
- [ ] Verify cursor is visible
- [ ] Verify text can be typed

## Phase 2: Highlighting Logic

### 2.1 Define Regular Expressions
- [ ] Add `URL_REGEX` at module scope
- [ ] Pattern: `/https?:\/\/[^\s<]+(?<![.,;:!?)])/g`
- [ ] Add `HASHTAG_REGEX` at module scope
- [ ] Pattern: `/#[\w\u4e00-\u9fa5]+/g`
- [ ] Add unit tests for regex patterns

### 2.2 Implement highlightedHtml Computed
- [ ] Create computed property `highlightedHtml`
- [ ] Escape HTML entities (`&`, `<`, `>`)
- [ ] Apply URL_REGEX with `<span class="highlight-url">`
- [ ] Apply HASHTAG_REGEX with `<span class="highlight-hashtag">`
- [ ] Convert `\n` to `<br>` for line breaks
- [ ] Handle empty string case

### 2.3 Unit Test Highlighting
- [ ] Test HTML escaping (prevent injection)
- [ ] Test URL highlighting with basic URLs
- [ ] Test URL highlighting with query params
- [ ] Test URL highlighting with trailing punctuation
- [ ] Test hashtag highlighting (ASCII)
- [ ] Test hashtag highlighting (CJK characters)
- [ ] Test combined URLs and hashtags

## Phase 3: Interaction & Synchronization

### 3.1 Input Handling
- [ ] Implement `handleInput` function
- [ ] Emit `update:modelValue` with textarea value
- [ ] Test two-way binding works

### 3.2 Scroll Synchronization
- [ ] Implement `syncScroll` function
- [ ] Sync `scrollTop` from textarea to highlight layer
- [ ] Sync `scrollLeft` from textarea to highlight layer
- [ ] Add `@scroll` listener on textarea
- [ ] Test scroll sync with long text

### 3.3 Event Forwarding
- [ ] Forward all textarea events using `v-on="$attrs"`
- [ ] Test `@focus` event works
- [ ] Test `@blur` event works
- [ ] Test `@input` event works (in addition to v-model)

### 3.4 Expose Textarea Ref
- [ ] Use `defineExpose` to expose `textareaRef`
- [ ] Test parent component can access inner textarea
- [ ] Test parent can call `.focus()` on ref

## Phase 4: Styling & Polish

### 4.1 Highlight Colors
- [ ] Add `.highlight-url` styles (color, underline)
- [ ] Add `.highlight-hashtag` styles (color, no underline)
- [ ] Use `#1d9bf0` (Twitter/Mastodon blue)
- [ ] Test in light mode

### 4.2 Dark Mode Support
- [ ] Add dark mode color override (prefers-color-scheme)
- [ ] Use `#58a6ff` or keep `#1d9bf0` for dark mode
- [ ] Test in dark mode
- [ ] Verify contrast is sufficient

### 4.3 Text Selection Styling
- [ ] Style `::selection` pseudo-element on textarea
- [ ] Keep text transparent during selection
- [ ] Add subtle background color
- [ ] Test selection looks natural

### 4.4 Font Rendering
- [ ] Add `-webkit-font-smoothing: antialiased`
- [ ] Add `-moz-osx-font-smoothing: grayscale`
- [ ] Verify no visual misalignment
- [ ] Test on Chrome (macOS, Windows, Linux if possible)
- [ ] Test on Firefox (macOS, Windows, Linux if possible)

## Phase 5: PostView Integration

### 5.1 Import Component
- [ ] Import `HighlightedTextarea` in PostView
- [ ] Replace `<textarea>` with `<HighlightedTextarea>`
- [ ] Keep all existing props and events
- [ ] Verify component renders

### 5.2 Update autoResize Function
- [ ] Handle component ref vs raw textarea ref
- [ ] Access inner textarea via `textareaRef.value?.$el?.querySelector('textarea')`
- [ ] Fallback to direct ref if not component
- [ ] Test autoResize still works

### 5.3 Update focusTextarea Function
- [ ] Handle component ref vs raw textarea ref
- [ ] Access inner textarea for `.focus()` call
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
- [ ] Test URLs with query parameters (`?`, `&`, `=`)
- [ ] Test URLs with fragments (`#section`)
- [ ] Test URLs with ports (`:8080`)
- [ ] Test hashtags with underscores (`#tag_name`)
- [ ] Test hashtags with numbers (`#vue3`)

### 7.2 Punctuation Handling
- [ ] Test URL followed by period: `https://example.com.`
- [ ] Test URL in parentheses: `(https://example.com)`
- [ ] Test URL followed by comma: `https://example.com,`
- [ ] Verify punctuation excluded from highlight

### 7.3 Edge Positions
- [ ] Test URL at start of text
- [ ] Test URL at end of text
- [ ] Test hashtag at start of text
- [ ] Test hashtag at end of text
- [ ] Test multiple URLs in same line
- [ ] Test multiple hashtags in same line

### 7.4 Mixed Content
- [ ] Test URL immediately followed by hashtag: `https://example.com#tag`
- [ ] Test hashtag with URL in it: `#https` (should match just `#https`)
- [ ] Test emoji mixed with URLs/hashtags
- [ ] Test CJK characters mixed with URLs/hashtags

### 7.5 HTML Injection Prevention
- [ ] Test input: `<script>alert(1)</script>`
- [ ] Verify it's escaped in highlight layer
- [ ] Test input: `<img src=x onerror=alert(1)>`
- [ ] Verify no script execution

## Phase 8: Testing & Validation

### 8.1 Unit Tests
- [ ] Write regex test suite
- [ ] Write highlighting logic test suite
- [ ] Achieve >90% code coverage for component
- [ ] Run tests: `pnpm test`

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
- [ ] Run ESLint: `pnpm lint`
- [ ] Fix any linting errors
- [ ] Run TypeScript compiler: `pnpm run compile`
- [ ] Fix any type errors

## Phase 9: Documentation & Cleanup

### 9.1 Code Comments
- [ ] Document regex patterns with examples
- [ ] Add JSDoc to exported functions
- [ ] Comment tricky CSS (transparent textarea trick)
- [ ] Explain scroll sync mechanism

### 9.2 Component Documentation
- [ ] Add props documentation
- [ ] Add emits documentation
- [ ] Add usage example in component
- [ ] Document exposed refs

### 9.3 Update README (Optional)
- [ ] Add "Syntax Highlighting" to features list
- [ ] Add screenshot or GIF showing highlighting
- [ ] Mention zero dependencies

### 9.4 Cleanup
- [ ] Remove any console.log statements
- [ ] Remove commented-out code
- [ ] Verify no dead code
- [ ] Check for unused imports

## Phase 10: Final Verification

### 10.1 Build & Deploy Test
- [ ] Run dev server: `pnpm run dev`
- [ ] Test all features in dev mode
- [ ] Run production build: `pnpm run build`
- [ ] Load extension in Chrome from build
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
