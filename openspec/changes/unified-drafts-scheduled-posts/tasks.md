## 1. Data Model & Service Layer

- [ ] 1.1 Create `services/savedPostService.ts` with `SavedPost` interface (`id`, `text`, `scheduledAt: number | null`, `savedAt`, `visibility`, `langCode`, `quotePolicy`, `remoteScheduledId: string | null`) and `isDraft(post)` function (returns `post.scheduledAt === null`)
- [ ] 1.2 Implement CRUD functions: `getSavedPosts()` (sorted: scheduled posts by `scheduledAt` asc, then drafts), `savePost()` (creates draft with `scheduledAt = null`), `updateSavedPost(id, updates)`, `deleteSavedPost()`, `loadSavedPost()`, `canSavePost()`
- [ ] 1.3 Implement migration logic: detect old `drafts` key, convert to `SavedPost` entries with `scheduledAt = null`, `remoteScheduledId = null`, default options, remove old key
- [ ] 1.4 Implement `cleanupPublished(posts)` helper: filter out posts where `scheduledAt < now` and `remoteScheduledId` is not null
- [ ] 1.5 Write unit tests for `isDraft()`, sorted retrieval with null handling, migration, cleanup, and 5-item cap enforcement

## 2. Posting Service Update

- [ ] 2.1 Add `schedulePost(post, accessToken, instanceUrl)` function — calls `POST /api/v1/statuses` with `scheduled_at` (ISO 8601), `status`, `visibility`, `language`; returns `ScheduledStatus.id` for storing as `remoteScheduledId`
- [ ] 2.2 Add schedule date validation helper: `validateScheduleTime(timestamp)` — must be > 5 minutes in the future; return error message if invalid
- [ ] 2.3 Add `cancelScheduledPost(remoteScheduledId, accessToken, instanceUrl)` — calls `DELETE /api/v1/scheduled_statuses/:id`; treat 404 as success (no error)
- [ ] 2.4 Add `reschedulePost(remoteScheduledId, newScheduledAt, accessToken, instanceUrl)` — calls `PUT /api/v1/scheduled_statuses/:id` with new `scheduled_at`; return null if 404 (post already published)
- [ ] 2.5 Update `postStatus()` — if `editingPostId` is set, return that ID so PostView can delete the draft after posting

## 3. PostView Changes

- [ ] 3.1 Add `editingPostId` to `postViewState` in storage (alongside `text`, `visibility`, etc.) so editing sessions persist across navigation
- [ ] 3.2 Update Save button handler: if `editingPostId` exists, call `updateSavedPost(editingPostId, ...)` instead of `savePost()`; clear `editingPostId` after success
- [ ] 3.3 Update Post button handler: if `editingPostId` exists, delete that draft from storage after successful posting
- [ ] 3.4 Update Clear button handler: clear `editingPostId` when user clears the composer
- [ ] 3.5 Add tooltip to Save button when disabled (at 5/5 capacity): "Limit reached (5/5)"
- [ ] 3.6 Unhide the "Saved" navigation button in the bottom bar (previously "Drafts", now "Saved")

## 4. SavedView (Renamed from DraftView)

- [ ] 4.1 Rename `DraftView.vue` → `SavedView.vue`; update import in `App.vue`
- [ ] 4.2 On mount, call `cleanupPublished()` to remove posts where `scheduledAt < now` and `remoteScheduledId` exists
- [ ] 4.3 Update view title to "Saved (N/5)"
- [ ] 4.4 Display drafts with "Draft" label; scheduled posts with "Scheduled at {datetime}" formatted label
- [ ] 4.5 Implement Edit action for drafts only: load text + options into PostView and set `editingPostId` in storage; show "Replace current text?" confirmation if PostView has unsaved content
- [ ] 4.6 Implement Schedule action for drafts: show datetime picker (min = now + 5 min), on confirm call `schedulePost()`, update local post with `scheduledAt` and `remoteScheduledId`
- [ ] 4.7 Implement Reschedule action for scheduled posts: show datetime picker pre-filled with current `scheduledAt`, on confirm call `reschedulePost()`, handle 404 by converting to draft and showing "Post already published, converted to draft"
- [ ] 4.8 Implement Cancel action for scheduled posts: call `cancelScheduledPost()`, set `scheduledAt = null` and `remoteScheduledId = null` (convert to draft), handle 404 gracefully
- [ ] 4.9 Update Delete action: for drafts, just remove locally; for scheduled posts, call `cancelScheduledPost()` then remove locally; keep "Sure?" confirmation flow (3s timeout)

## 5. Navigation & Settings Cleanup

- [ ] 5.1 Update `types/navigation.ts`: change `'draft'` to `'saved'` in `ViewName`
- [ ] 5.2 Update `App.vue` routing to use `'saved'` view name and `SavedView` component
- [ ] 5.3 Remove `getDraftsEnabled`/`setDraftsEnabled` from `draftService.ts` and Settings toggle references
- [ ] 5.4 Remove or deprecate old `draftService.ts` (keep only focus-mode helpers if still used)

## 6. Verification

- [ ] 6.1 Run `pnpm run compile` — fix any type errors
- [ ] 6.2 Run `pnpm lint` — fix any lint issues
- [ ] 6.3 Run `pnpm test` — ensure all unit tests pass
