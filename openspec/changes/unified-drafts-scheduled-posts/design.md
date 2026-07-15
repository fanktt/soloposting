## Context

The extension has a draft feature (`draftService.ts`, `DraftView.vue`) that is fully implemented but commented out / hidden in the UI. Drafts are stored locally in `browser.storage.local` as an array of `{ id, text, savedAt }`. The Mastodon API supports scheduling posts via a `scheduled_at` parameter on `POST /api/v1/statuses`.

We want to merge both concepts into a single "saved posts" model: each saved post carries a `scheduledAt` field. `null` means "permanent draft"; a timestamp means "scheduled post." The 5-item cap remains. Scheduling happens from SavedView (not PostView), keeping each screen focused.

## Goals / Non-Goals

**Goals:**
- Unified data model (`SavedPost`) with `scheduledAt: number | null` and full post options
- PostView only creates/updates drafts locally (Save button)
- SavedView handles scheduling actions (Schedule/Reschedule/Cancel buttons with datetime picker)
- Persistent editing sessions: `editingPostId` tracked in storage so users can resume editing after navigating away
- Auto-cleanup of published posts when entering SavedView
- Migration from old `drafts` storage key to `savedPosts`

**Non-Goals:**
- Adding `read:statuses` OAuth scope — all operations use `write:statuses` only
- Fetching scheduled posts from the server (`GET /api/v1/scheduled_statuses`) — we track everything locally
- Surfacing scheduled posts created by other Mastodon clients
- Background alarm/notification system (Mastodon server handles publishing at the scheduled time)
- Media attachments on saved posts

## Decisions

### 1. Use `null` for drafts instead of sentinel date

**Decision**: `scheduledAt: number | null` where `null` = draft.

**Rationale**: Semantic clarity is more important than sorting convenience. `null` clearly means "no schedule set" and is immediately understandable to future maintainers. Sorting requires a few extra lines but is a one-time implementation cost. Using a sentinel date (e.g., year 2126) feels arbitrary and could theoretically conflict with real far-future schedules.

**Alternative considered**: Sentinel date (current year + 100). Rejected because it's less intuitive and adds cognitive overhead when reading the code.

### 2. Store post options alongside saved text

**Decision**: Each `SavedPost` stores `visibility`, `langCode`, and `quotePolicy` alongside the text.

**Rationale**: When a user saves a draft or schedules a post, the options they chose should be preserved and restored when editing. The current draft model only stores text, losing option context.

### 3. Schedule from SavedView, not PostView

**Decision**: PostView only has a "Save" button that creates/updates drafts locally. Scheduling happens in SavedView: user taps "Schedule" on a draft → datetime picker appears → on confirm, call API and update the post.

**Rationale**: Keeps each screen focused and clean. PostView is for composing text; SavedView is for managing saved posts. Scheduling is a management action, not a composition action. This also simplifies PostView's UI — no need for an inline datetime input cluttering the options panel.

**User flow**:
1. PostView: write text → Save (local only, `scheduledAt = null`)
2. SavedView: tap Schedule → select datetime → API call → post becomes scheduled

### 4. Local-first scheduling with `remoteScheduledId` tracking

**Decision**: When the user triggers "Schedule" on a saved post with a near-future date, call `POST /api/v1/statuses` with `scheduled_at`. The API returns a `ScheduledStatus` object — store its `id` locally as `remoteScheduledId` on the `SavedPost`. Use this stored ID for cancel (`DELETE /api/v1/scheduled_statuses/:id`) and reschedule (`PUT /api/v1/scheduled_statuses/:id`). Never call `GET /api/v1/scheduled_statuses`.

**Rationale**:
- Avoids requiring `read:statuses` scope — only `write:statuses` is needed for `POST`, `PUT`, and `DELETE`
- Only tracks posts created by this extension, never surfaces posts from other clients
- Mastodon web UI currently does not display scheduled posts, so there is no cross-client confusion
- Mastodon server handles publishing at the scheduled time — no background alarm needed in the extension

**State transitions for a `SavedPost`**:
- `remoteScheduledId: null` → local-only (draft or not yet sent to server)
- `remoteScheduledId: "3221"` → scheduled on server, awaiting publication
- After cancel/delete: remove from local storage and call `DELETE` if `remoteScheduledId` exists

**Alternative considered**: Using `GET` to sync server state. Rejected because it requires `read:statuses` scope and would surface other clients' scheduled posts.

### 5. Cancel returns to draft state instead of deleting

**Decision**: When the user taps "Cancel" on a scheduled post, call `DELETE /api/v1/scheduled_statuses/:id` to cancel server-side schedule, then reset the post to draft state (`scheduledAt = null`, `remoteScheduledId = null`) instead of deleting it from local storage.

**Rationale**: Allows users to modify or re-schedule the post after cancelling. If they want to delete it entirely, they can use the separate "Delete" button. This is more forgiving and matches user expectations: "Cancel" = undo scheduling, "Delete" = remove entirely.

### 6. Persistent editing sessions with `editingPostId`

**Decision**: Track `editingPostId` in `browser.storage.local` (as part of `postViewState`) so editing sessions persist across navigation and extension reopens. Clear `editingPostId` only when Save/Post succeeds, user explicitly clears the composer, or user starts editing a different draft.

**Rationale**: Users can navigate away from PostView (e.g., to check Settings or review other drafts in SavedView) and return to continue editing without losing context. The editing session represents an active "work in progress" that should survive until explicitly completed or abandoned.

**Editing workflow**:
- SavedView: tap Edit on draft → navigate to PostView with `editingPostId` set
- PostView: load draft content, allow modifications, preserve `editingPostId` across navigation
- Save button: if `editingPostId` exists, update that draft; otherwise create new draft
- Post button: if `editingPostId` exists, delete that draft after posting (it's published, no longer a draft)

### 7. Auto-cleanup published posts on SavedView mount

**Decision**: When entering SavedView, filter out any saved posts where `scheduledAt < now` and `remoteScheduledId` is non-null. These represent posts that Mastodon has already published.

**Rationale**: We don't actively poll for publication status, but when the user opens SavedView, we can infer that posts with past schedule dates have been published. This keeps the list clean without requiring `read:statuses` scope. Edge case: if a user never opens SavedView, old scheduled posts accumulate — acceptable trade-off for scope simplicity.

### 8. Datetime picker validation

**Decision**: Use frontend validation (HTML `min` attribute and JS checks) to prevent users from selecting invalid times. Disable past times and times < 5 minutes in the future. Show inline error messages if validation fails.

**Rationale**: Better UX to prevent mistakes at input time rather than showing API errors after submission. Mastodon API requires `scheduled_at > now + 5 minutes`, so we enforce this in the UI.

### 9. Rename DraftView → SavedView

**Decision**: Rename the view and its navigation route from `'draft'` to `'saved'`.

**Rationale**: Reflects the unified nature. The bottom bar button will read "Saved" instead of "Drafts."

## Risks / Trade-offs

- **[Mastodon API compatibility]** The `scheduled_at` param requires the date to be > 5 minutes in the future. → Frontend datetime picker prevents selection of invalid times; fallback validation before API call.
- **[Storage migration]** Old `drafts` data needs to be migrated to `savedPosts` on first load. → One-time migration in service layer; old key cleaned up after migration; migrated drafts get `scheduledAt = null`, `remoteScheduledId = null`.
- **[5-item cap]** Users might want more. → Keep at 5 for now; cap applies to drafts + scheduled combined; show tooltip "Limit reached (5/5)" when Save button is disabled.
- **[Local-only tracking drift]** If a user cancels a scheduled post from another Mastodon client or the server drops it, the local `remoteScheduledId` becomes stale. → Acceptable: Mastodon web UI currently cannot view or manage scheduled posts, so this scenario is extremely unlikely. If a `DELETE`/`PUT` returns 404, treat post as already published and convert to draft state or remove it.
- **[Editing session conflicts]** If a user edits draft A in one tab and draft B in another, `editingPostId` could get confused. → Acceptable edge case: `editingPostId` stored in `browser.storage.local` (shared across tabs), last edit wins. This matches behavior of `text` and other PostView state.
- **[Published posts accumulation]** If a user never opens SavedView, old scheduled posts (already published by Mastodon) accumulate in storage. → Acceptable: cleanup only happens on SavedView mount; worst case is wasted storage for a few KB; could add periodic cleanup in background script if needed later.
