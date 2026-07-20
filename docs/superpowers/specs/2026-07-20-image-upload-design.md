# Image Upload — Design Spec

Date: 2026-07-20
Status: Approved (pending spec review)

## Goal

Let users attach images to a Mastodon post from the side panel, without compromising the minimalist UI. Zero visual footprint when no images are attached.

## Requirements

- **Input method: paste only** (Ctrl/⌘+V into the textarea). No file-picker button, no drag-and-drop in v1.
- **Up to 4 images** per post (Mastodon's limit). Pasting beyond 4 truncates the excess and shows a brief notice.
- **Alt text is mandatory.** Every attached image must have a non-empty description before posting is allowed.
- **Validate on paste.** File type and size are checked at paste time against the instance's limits (`image_size_limit`, `supported_mime_types` from `/api/v2/instance`, cached like `charLimit`; fallback 16 MB). Oversized or unsupported files are rejected with a brief notice and never become attachments.
- **Upload at post time.** Nothing is sent to the server until the user presses Post; this avoids orphaned media on the server. During submit, each thumbnail shows an upload spinner, then a ✓ badge once uploaded.
- **Media-only posts allowed.** With at least one attached image, the text may be empty.
- Images do not count toward the character limit. Alt text limit comes from `configuration.media_attachments.description_limit` when the instance API exposes it (newer Mastodon; e.g. mastodon.social reports 10000), with a fallback of 1500 (the older hard-coded default) when absent.
- **No persistence.** Attachments are lost when the side panel closes (files cannot be stored in `browser.storage`). Draft text keeps its existing behavior.

## UI (Approach A — thumbnail strip + expandable editor)

```
┌──────────────────────┐
│ textarea             │
└──────────────────────┘
 [img][img][img!]        ← strip appears only when images exist
                            ! = missing alt / error marker
 ┌────────────────────┐
 │ Alt text: [______] │  ← click a thumbnail to expand
 │            [移除]  │
 └────────────────────┘
 🔒 ›          -142
         Clear  Post
```

- Thumbnail strip sits between the textarea and the info-row. Absent entirely when there are no attachments.
- Clicking a thumbnail expands an inline editor (alt input + remove button), reusing the collapse/expand pattern of the existing options grid. Only one editor is open at a time; clicking the same thumbnail again (or focusing the textarea) collapses it.
- Thumbnails show a corner `!` badge when alt is missing or an upload failed, an upload spinner while uploading (during submit), and a ✓ badge once uploaded.

## Architecture

| Unit | Role |
| --- | --- |
| `services/mediaService.ts` (new) | Framework-free. `uploadMedia(file, description, { instanceUrl, accessToken })` → `POST /api/v2/media` (multipart `FormData`, alt sent as `description` in the same request), returns media id. On HTTP 202 (still processing), polls `GET /api/v1/media/:id` until ready (30 s timeout). `updateMediaDescription(id, description, auth)` → `PUT /api/v1/media/:id` (used only when re-submitting with an already-uploaded attachment whose alt may have changed). Validation helpers for paste-time checks (type/size against instance limits). |
| `composables/useMediaAttachments.ts` (new) | Owns the attachment array: `{ localId, file, previewUrl, status: 'pending' \| 'uploading' \| 'uploaded' \| 'error', mediaId?, alt, error? }`. Handles add-with-cap-4, paste-time validation, submit-time upload orchestration, remove, objectURL revocation, and derived validity (`allHaveAlt`, `noErrors`). |
| `components/AttachmentStrip.vue` (new) | Thumbnail row + expandable alt editor. Keeps `PostView.vue` small. |
| `components/HighlightedTextarea.vue` (edit) | Intercept `paste` events containing image files; emit `paste-files: [File[]]` to the parent. Text-only pastes unchanged. |
| `services/postingService.ts` (edit) | `PostParams` gains `mediaIds?: string[]`; `postStatus` includes `media_ids` in the request body when present. `fetchCharLimit` generalizes to also return `image_size_limit`, `supported_mime_types` (image/* subset used for paste filtering), and `description_limit` (fallback 1500 when absent) — cached in `browser.storage.local` alongside `charLimit`, same fetch. |
| `entrypoints/sidepanel/views/PostView.vue` (edit) | Wires paste → composable → strip; extends `canPost`; submit flow. |

## Data flow

1. Paste → filter to image files → validate type/size against cached instance limits (reject with brief notice) → cap at 4 total (truncate excess, brief notice) → for each accepted file: create objectURL preview, add attachment in `pending` state. No network activity.
2. `canPost` = existing conditions AND every attachment has non-empty alt AND no attachment in `error` state; text-empty allowed when ≥1 attachment. (Existing rule `text.trim().length > 0` becomes `text.trim().length > 0 || attachments.length > 0`.)
3. Submit → for each `pending` attachment: upload with `description` = alt (spinner → ✓ on the thumbnail); for each already-`uploaded` attachment (left over from a previously failed submit): `PUT` its alt in case it changed → `POST /api/v1/statuses` with `media_ids` → on success clear attachments and revoke objectURLs (alongside existing text-clear/success flow).
4. Remove → delete local state + revoke objectURL only. Media uploaded during a failed submit that the user then removes is garbage-collected by Mastodon.

## Error handling

- Paste-time rejection (too large per `image_size_limit`, unsupported type) → file never becomes an attachment; brief notice explains why.
- Submit-time upload failure (network, server error, 202 polling timeout at 30 s) → that attachment enters `error` state with `!` badge; submit aborts before `POST /statuses`; expanding the thumbnail shows the error message plus Remove. Pressing Post again retries failed uploads; already-`uploaded` attachments are not re-uploaded (their `mediaId` is reused).
- Status `POST` failure → shown via the existing `postError` mechanism; attachments (including their uploaded `mediaId`s) are preserved so the user can retry.
- Non-image clipboard content → ignored by the file path; normal text paste unaffected.

## Testing

Per repo convention: pure logic in Vitest, browser APIs manual.

- `mediaService` (`__tests__`): mocked `fetch` — upload success (description included), 202 → poll → ready, poll timeout, PUT description, error bodies, paste-time validation helpers (size/type limits, fallbacks).
- `useMediaAttachments` pure parts: cap-at-4 truncation, paste validation, alt validation, `canPost` gating (all-alt, no-error, media-only-post), submit orchestration state transitions (pending → uploading → uploaded, reuse of `mediaId` on retry).
- Manual (Chrome + Firefox): paste interception, objectURL previews, spinner/badge rendering, full post round-trip.
