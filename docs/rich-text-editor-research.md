# Rich Text Editor Research

## Goal
Display URLs as blue, clickable links in the post editor (similar to Mastodon web interface) while maintaining a textarea-like experience.

## Options Evaluated

### 1. Tiptap (Recommended)
**Pros:**
- Vue 3 native support
- Modular design - only install needed extensions
- Link extension handles URL auto-detection
- Provides clean API: `editor.getText()` for plain text extraction
- Handles all contenteditable edge cases (cursor management, paste handling, undo/redo)
- ~50-60KB gzipped (core + Link extension)

**Cons:**
- Adds external dependency
- Slight learning curve for API

**Installation:**
```bash
pnpm add @tiptap/vue-3 @tiptap/starter-kit @tiptap/extension-link
```

### 2. ContentEditable DIV (Not Recommended)
**Pros:**
- Zero dependencies
- Most lightweight option
- Native browser support

**Cons:**
- Must handle all editing logic manually:
  - Cursor position when inserting text around `<a>` tags
  - Paste event sanitization (strip external HTML)
  - Undo/Redo implementation
  - Cross-browser behavior differences (Chrome vs Firefox)
  - Extract plain text for Mastodon API
- URL detection timing (on space? real-time?)
- Risk of broken HTML structure if user partially deletes tags

### 3. Other Libraries
- **Quill**: Stable but heavier, less modular than Tiptap
- **ProseMirror**: Tiptap is built on this, but lower-level API

## Decision Pending
User will decide between Tiptap integration or keeping current textarea.

## Firefox Publishing Process (WXT)

Based on WXT documentation for Firefox Addon Store publishing:

### 1. Build Firefox-specific ZIP
```bash
pnpm run zip:firefox
# or
wxt zip -b firefox
```

This creates TWO zips:
- Extension ZIP: `{name}-{version}-firefox.zip`
- Sources ZIP: `{name}-{version}-sources.zip`

### 2. Why Sources ZIP?
Firefox requires source code submission so reviewers can:
- Rebuild the extension to verify authenticity
- Review code in readable format (not minified)

**Important:** Always verify the sources ZIP can rebuild your extension!
```bash
# Inside extracted sources ZIP, these commands should work:
pnpm install
pnpm run build:firefox
```

### 3. First-Time Publishing
1. Create developer account at [Firefox Add-ons Developer Hub](https://addons.mozilla.org/developers/)
2. Manually upload first version through web UI
3. Fill out listing info (name, description, screenshots, etc.)

### 4. Automated Updates (Optional)
Use `wxt submit` for subsequent releases:
```bash
# Setup credentials (one-time)
wxt submit init

# Submit new version
wxt submit \
  --firefox-zip .output/*-firefox.zip \
  --firefox-sources-zip .output/*-sources.zip
```

Requires environment variables:
- `FIREFOX_EXTENSION_ID`
- `FIREFOX_JWT_ISSUER`
- `FIREFOX_JWT_SECRET`

### 5. Important Notes
- Include `README.md` or `SOURCE_CODE_REVIEW.md` with build instructions in sources ZIP
- WXT auto-excludes config files, tests, hidden files from sources
- Check `wxt.config.ts` → `zip` option to customize included/excluded files
- If using `.env` files, be aware they affect chunk hashes - either exclude or include consistently

### Current Project Commands
```bash
pnpm run dev:firefox      # Development with Firefox
pnpm run build:firefox    # Production build for Firefox
pnpm run zip:firefox      # Create distributable ZIPs
```

## Reference
- Mastodon web interface uses similar rich text approach for URL highlighting
- Screenshot showing desired effect: blue underlined URLs in editor
- [WXT Publishing Docs](https://wxt.dev/guide/essentials/publishing.html)
