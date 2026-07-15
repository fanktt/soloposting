## ADDED Requirements

### Requirement: SavedPost data model
The system SHALL store saved posts using a `SavedPost` interface with fields: `id` (string), `text` (string), `scheduledAt` (number | null, Unix timestamp ms), `savedAt` (number, Unix timestamp ms), `visibility` ('public' | 'unlisted' | 'private' | 'direct'), `langCode` (string), `quotePolicy` ('anyone' | 'followers' | 'nobody'), and `remoteScheduledId` (string | null). `scheduledAt = null` means draft; a timestamp means scheduled post. `remoteScheduledId` stores the server-side `ScheduledStatus` ID returned by Mastodon after scheduling.

#### Scenario: Saving a draft
- **WHEN** a user saves a post from PostView (Save button)
- **THEN** `scheduledAt` SHALL be set to `null` and `remoteScheduledId` SHALL be `null`

#### Scenario: Scheduling a draft from SavedView
- **WHEN** a user selects Schedule on a draft and picks a datetime
- **THEN** `scheduledAt` SHALL be set to the selected timestamp and `remoteScheduledId` SHALL be set to the API response ID

### Requirement: Saved posts cap
The system SHALL enforce a maximum of 5 saved posts (drafts + scheduled combined). Attempting to save beyond this limit SHALL be rejected.

#### Scenario: At capacity
- **WHEN** there are already 5 saved posts and the user attempts to save another
- **THEN** the system SHALL not create the new saved post and SHALL return the existing list unchanged

### Requirement: Draft detection helper
The system SHALL provide an `isDraft(post)` function that returns `true` when a saved post's `scheduledAt` is `null`.

#### Scenario: Draft post
- **WHEN** `isDraft()` is called on a post with `scheduledAt = null`
- **THEN** it SHALL return `true`

#### Scenario: Scheduled post
- **WHEN** `isDraft()` is called on a post with `scheduledAt` set to a future timestamp
- **THEN** it SHALL return `false`

### Requirement: Migration from legacy drafts
On first access, the system SHALL check for data under the old `drafts` storage key. If found, it SHALL migrate each `Draft` entry to a `SavedPost` with `scheduledAt = null`, `remoteScheduledId = null`, default post options (`visibility: 'public'`, `langCode: 'en'`, `quotePolicy: 'anyone'`), and then remove the old `drafts` key.

#### Scenario: Legacy drafts exist
- **WHEN** the service loads and the `drafts` key contains entries but `savedPosts` key does not exist
- **THEN** the system SHALL create equivalent `SavedPost` entries with `scheduledAt = null` and `remoteScheduledId = null`, and remove the `drafts` key

#### Scenario: No legacy drafts
- **WHEN** the service loads and neither `drafts` nor `savedPosts` keys exist
- **THEN** the system SHALL return an empty array with no migration side effects

### Requirement: CRUD operations
The system SHALL provide `getSavedPosts()`, `savePost(text, options)`, `updateSavedPost(id, updates)`, `deleteSavedPost(id)`, `loadSavedPost(id)`, and `canSavePost()` functions. `savePost` creates new drafts with `scheduledAt = null`. `updateSavedPost` can modify any field including `scheduledAt` and `remoteScheduledId`.

#### Scenario: Delete a saved post
- **WHEN** `deleteSavedPost(id)` is called with a valid ID
- **THEN** the post SHALL be removed from storage and the updated list returned

#### Scenario: Load a saved post for editing
- **WHEN** `loadSavedPost(id)` is called with a valid ID
- **THEN** the system SHALL return the full `SavedPost` object including text and all options

### Requirement: Sorted retrieval
`getSavedPosts()` SHALL return posts sorted with scheduled posts (by `scheduledAt` ascending) appearing first, followed by drafts (`scheduledAt = null`).

#### Scenario: Mixed drafts and scheduled posts
- **WHEN** there are 2 scheduled posts (tomorrow at 10am, next week at 2pm) and 2 drafts
- **THEN** `getSavedPosts()` SHALL return them in order: tomorrow 10am, next week 2pm, then the 2 drafts in any order
