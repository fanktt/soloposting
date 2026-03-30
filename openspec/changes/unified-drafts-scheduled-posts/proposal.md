## Why

The draft feature exists but is entirely hidden (commented out in the UI). Instead of shipping drafts as a standalone feature, we want to unify drafts and scheduled posts into a single concept: every saved post has a `scheduledAt` field. `null` means "keep as draft indefinitely"; a future timestamp means "scheduled post." This gives users one intuitive list for both use cases while keeping the 5-item cap.

## What Changes

- Replace the current `Draft` data model with a unified `SavedPost` model that includes `scheduledAt: number | null` and `remoteScheduledId: string | null`
- `scheduledAt = null` means draft; `scheduledAt = timestamp` means scheduled post
- PostView only has a "Save" button that creates/updates drafts locally (no API call)
- SavedView displays all saved posts (max 5 total) with actions: Edit / Delete / Schedule (for drafts), Reschedule / Cancel (for scheduled posts)
- Schedule action in SavedView: select datetime → call `POST /api/v1/statuses` with `scheduled_at` → store returned `remoteScheduledId`
- Cancel action returns scheduled post back to draft state (clears `remoteScheduledId` and `scheduledAt`)
- On entering SavedView, auto-cleanup published posts (where `scheduledAt < now` and `remoteScheduledId` exists)
- Edit workflow: loads draft into PostView with persistent `editingPostId` state; Save updates that draft
- Remove the drafts on/off toggle from Settings (feature always on)
- Rename `'draft'` view to `'saved'` in navigation

## Capabilities

### New Capabilities
- `saved-posts-model`: Unified data model replacing `Draft` — includes `scheduledAt`, post options (visibility, language, quotePolicy), and migration from old drafts
- `schedule-posting`: Scheduling logic — date/time picker in UI, Mastodon `scheduled_at` API integration, validation (must be > 5 min in future per Mastodon API)
- `saved-posts-view`: Redesigned list view showing drafts and scheduled posts together, sorted by schedule date, with edit/delete/reschedule actions

### Modified Capabilities

(none — no existing specs)

## Impact

- **Services**: `draftService.ts` rewritten/renamed to `savedPostService.ts`; new functions for cancel/reschedule via Mastodon API
- **Views**: `DraftView.vue` renamed to `SavedView.vue`; schedule/reschedule actions added; `PostView.vue` updated with `editingPostId` state for update workflow
- **Types**: `Draft` replaced by `SavedPost` with `scheduledAt: number | null` and `remoteScheduledId: string | null`; `navigation.ts` view name changed from `'draft'` to `'saved'`
- **Settings**: Draft toggle removed from `SettingsView.vue`
- **Storage**: Migration from old `drafts` to `savedPosts`; `postViewState` extended to include `editingPostId` for persistent editing sessions
- **API**: New functions in `postingService.ts`: `cancelScheduledPost()`, `reschedulePost()`; only `write:statuses` scope needed
- **OAuth**: No new scopes required — all scheduled post operations (`POST`, `PUT`, `DELETE`) only need `write:statuses`; `GET /api/v1/scheduled_statuses` intentionally not used
- **Cleanup**: Auto-remove published posts on SavedView mount (where `scheduledAt < now` and `remoteScheduledId` exists)
