# Draft Feature Specification

## Overview

Expand the existing auto-save draft into a multi-draft management system (max 5 drafts) with manual save/load UI.

## Current State

- PostView auto-saves `text` to `browser.storage.local.draft` on every change.
- On mount, restores `draft` into `text`.
- After successful post, clears `draft`.

## Data Model

### Storage Schema

```ts
// browser.storage.local
{
  // Keep existing auto-save for "current work" (not counted as a named draft)
  draft: string,

  // Named drafts array (max 5)
  drafts: Draft[],

  // Post options (existing)
  postOptions: { langCode, visibility, quotePolicy, showOptions }
}

interface Draft {
  id: string           // UUID or timestamp
  text: string         // Content
  savedAt: number      // Unix timestamp
  preview?: string     // First 50 chars for display (derived)
}
```

### Draft Service (`services/draftService.ts`)

```ts
const MAX_DRAFTS = 5

interface Draft { id: string, text: string, savedAt: number }

async function getDrafts(): Promise<Draft[]>
async function saveDraft(text: string): Promise<Draft[]>       // Returns updated array
async function deleteDraft(id: string): Promise<Draft[]>
async function loadDraft(id: string): Promise<string | null>
```

## UI Changes

### 1. PostView — Post Button Dropdown

Convert the "Post" button into a split button with dropdown:

```
┌─────────────────────────────┐
│  [Post ▼]                   │   ← Click to post (default action)
│   ─────────────────────     │
│   Save as draft…            │   ← Opens confirmation modal
└─────────────────────────────┘
```

**Interaction:**
- Click "Post" → posts immediately (existing behavior)
- Click dropdown arrow → shows menu with "Save as draft…"
- Select "Save as draft…" → shows confirmation dialog
  - "Save draft?" → "This will save the current content as a new draft."
  - [Cancel] [Save]
- On confirm:
  - Save draft and show toast "Draft saved"
- "Save as draft" button disabled when drafts.length >= 5

### 2. PostView — Bottom Bar

Add a "Drafts" button next to Settings:

```
┌─────────────────────────────────────────────┐
│ Post to instance.social      [📋] [⚙]     │
│                               ▲    ▲       │
│                          Drafts  Settings  │
└─────────────────────────────────────────────┘
```

- Icon: `📋` or similar
- Click → navigate to `draft` view

### 3. New DraftView Component

```
┌─────────────────────────────────────────┐
│ ← Back                                  │
│                                         │
│ Drafts (3/5)                            │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ This is a preview of the first...   │ │
│ │ Saved: Mar 24, 10:30                │ │
│ │              [Load] [🗑]            │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ Another draft content preview...    │ │
│ │ Saved: Mar 23, 15:45               │ │
│ │              [Load] [🗑]            │ │
│ └─────────────────────────────────────┘ │
│                                         │
└─────────────────────────────────────────┘
```

**Interactions:**

- **Load button:**
  - If current `text` is empty → load immediately
  - If current `text` has content → show confirmation:
    - "Replace current content?" → "This will overwrite your current draft."
    - [Cancel] [Replace]
  - On confirm → set `text` in storage, navigate to `post` view

- **Delete button:**
  - Show confirmation: "Delete this draft?"
  - [Cancel] [Delete]

- **Back button:**
  - Navigate to `post` view

### 4. App.vue — Add Draft View

Add `DraftView` to the view routing in `App.vue`:

```ts
type ViewName = 'welcome' | 'connect' | 'authorizing' | 'settings' | 'post' | 'draft'
```

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| Save draft when empty text | Disabled or show warning "Nothing to save" |
| Load draft when empty | Load immediately, no confirmation |
| Load draft with existing text | Confirm before overwriting |
| Drafts full (5) | Disable "Save as draft" menu item |
| Delete last draft | Normal delete, list shows "No drafts yet" |
| No drafts | DraftView shows empty state message |

## Files Changed

| File | Change |
|------|--------|
| `services/draftService.ts` | **New** — get/save/delete/load drafts |
| `entrypoints/sidepanel/views/DraftView.vue` | **New** — draft list UI |
| `entrypoints/sidepanel/views/PostView.vue` | Add dropdown, drafts button, confirmation modals |
| `entrypoints/sidepanel/App.vue` | Add `draft` to ViewName, render DraftView |
| `entrypoints/sidepanel/style.css` | Add modal CSS (if needed) |

## Implementation Order

1. Create `draftService.ts`
2. Add `DraftView.vue` with list/load/delete
3. Update `App.vue` routing
4. Update `PostView.vue`:
   - Add drafts button to bottom bar
   - Add dropdown to Post button
   - Add confirmation modal component

## Future Considerations

- Draft preview: first 50 chars, or generate preview on load
- Draft title: currently no title, could add in future
- Sync across devices: would require backend storage
