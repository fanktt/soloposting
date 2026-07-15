# Proposal: Rich Text Highlighting in Post Editor

## Problem

The current post editor uses a plain `<textarea>` where all text appears in the same color. This makes it harder to:
- Quickly scan for URLs in longer posts
- Visually distinguish hashtags from regular text
- Match the visual experience of the Mastodon web interface

Users expect URLs and hashtags to be visually distinct while typing, similar to the experience on Mastodon's web interface.

## Solution

Add **syntax highlighting** to the post editor using an **overlay approach** that maintains the native textarea editing experience while visually highlighting URLs and hashtags.

### Visual Example

```
Before (plain text):
  Check out https://example.com for #vue3 tips!

After (highlighted):
  Check out https://example.com for #vue3 tips!
           ^^^^^^^^^^^^^^^^^^^^^^     ^^^^^
           blue underline             blue
```

### How it Works

**Overlay Architecture:**
```
┌─────────────────────────────────────┐
│ <div class="editor-wrapper">        │
│   <div class="highlight-layer">     │ ← Visible colored text
│     (URLs blue, hashtags blue)      │
│   </div>                            │
│   <textarea>                        │ ← Transparent, but interactive
│     (user types here)               │
│   </textarea>                       │
└─────────────────────────────────────┘
```

- **Highlight layer**: Positioned below, displays text with colored URLs/hashtags
- **Textarea layer**: Positioned above, transparent text but visible cursor, handles all input
- **Sync**: Content, scroll, and resize are synchronized

### What Gets Highlighted

**URLs** (accent color + underline)
- Pattern: `https?://...`
- Examples: `https://example.com`, `http://github.com/user/repo`
- Smart trailing punctuation handling (excludes `.`, `,`, `)`, etc.)
- Color: Uses project's `--color-accent` (gold theme)

**Hashtags** (accent color, no underline)
- Pattern: `#word` (alphanumeric + underscore + CJK characters)
- Examples: `#vue3`, `#OpenSource`, `#中文標籤`
- Color: Uses project's `--color-accent` (gold theme)

### What Doesn't Get Highlighted

- `@mentions` - Too complex for Mastodon's `@user@instance` format, not worth the edge cases
- Markdown syntax - Out of scope
- Emoji - Already rendered with system colors

## Benefits

- **Better UX**: Visual feedback while typing, matching Mastodon web experience
- **No dependency**: Zero external libraries (no Tiptap, no ProseMirror)
- **Native editing**: All textarea features work normally (undo, selection, autocomplete)
- **Lightweight**: Only adds ~50 lines of highlighting logic
- **Non-breaking**: Works with existing focus mode, draft autosave, slash commands

## Scope

### In Scope
- Overlay highlighting component or logic
- URL regex with smart punctuation handling
- Hashtag regex with Unicode support
- Scroll synchronization
- Resize synchronization
- Dark mode support

### Out of Scope
- Clickable URLs (overlay approach doesn't support this)
- @mention highlighting
- Markdown rendering
- Rich text editing (bold, italic, etc.)
- Tiptap integration (future consideration)

## User Impact

- **Casual users**: Improved visual clarity when composing posts
- **Frequent posters**: Easier to scan and verify URLs/hashtags
- **No breaking changes**: Purely additive, all existing features preserved

## Technical Considerations

### Implementation Options

**Option A: Standalone Component** (Recommended)
- Create `components/HighlightedTextarea.vue`
- Encapsulates overlay logic
- Easy to test and reuse
- PostView just replaces `<textarea>` → `<HighlightedTextarea>`

**Option B: Inline in PostView**
- Add overlay structure directly in PostView template
- Less file overhead
- Tightly coupled to PostView

**Recommendation**: Option A for cleaner separation of concerns.

### Integration Points

- **autoResize**: Works unchanged (textarea still controls height)
- **Focus mode**: Highlight layer is part of editor, unaffected
- **Slash commands**: Works unchanged (still watches `text` ref)
- **Draft autosave**: Works unchanged (still uses `text.value`)

### Known Limitations

- URLs are not clickable (textarea is on top)
- Font rendering must be exactly matched between layers (minor risk)
- Scroll sync adds minimal overhead

## Alternatives Considered

**Tiptap / ProseMirror**
- ✓ More powerful (clickable URLs, rich formatting)
- ✗ 50-60KB dependency
- ✗ Learning curve
- ✗ More complex integration
- **Decision**: Not needed for this use case

**ContentEditable DIV**
- ✓ Zero dependencies
- ✓ Clickable URLs
- ✗ Must handle cursor management, paste, undo manually
- ✗ Cross-browser quirks
- **Decision**: Too much complexity for minimal gain

**Overlay Approach** (Chosen)
- ✓ Zero dependencies
- ✓ Native editing experience
- ✓ Simple implementation
- ✗ URLs not clickable
- **Decision**: Best balance of simplicity and UX

## Success Criteria

1. URLs and hashtags are highlighted while typing
2. All existing editor features work unchanged
3. Works in both Chrome and Firefox
4. No visual misalignment between textarea and highlight layer
5. ESLint and TypeScript checks pass
6. No performance degradation (highlighting is fast)
